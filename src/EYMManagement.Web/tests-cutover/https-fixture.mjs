import crypto from "node:crypto";
import fs from "node:fs";
import https from "node:https";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..", "..");

// Minimal pure-Node DER encoder for an ephemeral self-signed X.509v3 certificate
// covering DNS:localhost and IP:127.0.0.1 (no external openssl or cert-store mutation).
function derLen(len) {
  if (len < 0x80) return Buffer.from([len]);
  const bytes = [];
  let n = len;
  while (n > 0) {
    bytes.unshift(n & 0xff);
    n >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}
function derTag(tag, body) {
  return Buffer.concat([Buffer.from([tag]), derLen(body.length), body]);
}
function derSeq(items) {
  return derTag(0x30, Buffer.concat(items));
}
function derSet(items) {
  return derTag(0x31, Buffer.concat(items));
}
function derInt(buf) {
  const b = Buffer.isBuffer(buf) ? buf : Buffer.from([buf]);
  const padded = b[0] & 0x80 ? Buffer.concat([Buffer.from([0x00]), b]) : b;
  return derTag(0x02, padded);
}
function derOid(oid) {
  const parts = oid.split(".").map(Number);
  const out = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i++) {
    let v = parts[i];
    const tmp = [v & 0x7f];
    v >>= 7;
    while (v > 0) {
      tmp.unshift((v & 0x7f) | 0x80);
      v >>= 7;
    }
    out.push(...tmp);
  }
  return derTag(0x06, Buffer.from(out));
}
function derBitString(buf) {
  return derTag(0x03, Buffer.concat([Buffer.from([0x00]), buf]));
}
function derUtcTime(date) {
  const pad = (n) => String(n).padStart(2, "0");
  const str =
    String(date.getUTCFullYear()).slice(-2) +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z";
  return derTag(0x17, Buffer.from(str, "ascii"));
}

function createSelfSignedCert() {
  const { publicKey, privateKey } = crypto.generateKeyPairSync("rsa", {
    modulusLength: 2048,
  });
  const spki = publicKey.export({ type: "spki", format: "der" });
  const keyPem = privateKey.export({ type: "pkcs8", format: "pem" });

  const sha256WithRsa = derSeq([
    derOid("1.2.840.113549.1.1.11"),
    Buffer.from([0x05, 0x00]),
  ]);
  const cn = derSeq([
    derSet([
      derSeq([derOid("2.5.4.3"), derTag(0x0c, Buffer.from("localhost", "utf8"))]),
    ]),
  ]);
  const now = new Date(Date.now() - 60_000);
  const later = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const serial = crypto.randomBytes(16);
  serial[0] &= 0x7f;
  serial[0] |= 0x01;

  // Subject Alternative Name: DNS:localhost, IP:127.0.0.1
  const sanValue = derSeq([
    derTag(0x82, Buffer.from("localhost", "ascii")),
    derTag(0x87, Buffer.from([127, 0, 0, 1])),
  ]);
  const extensions = derTag(
    0xa3,
    derSeq([
      derSeq([derOid("2.5.29.17"), derTag(0x04, sanValue)]),
    ]),
  );

  const tbs = derSeq([
    derTag(0xa0, derInt(2)), // v3
    derInt(serial),
    sha256WithRsa,
    cn,
    derSeq([derUtcTime(now), derUtcTime(later)]),
    cn,
    spki,
    extensions,
  ]);

  const signer = crypto.createSign("SHA256");
  signer.update(tbs);
  const signature = signer.sign(privateKey);
  const certDer = derSeq([tbs, sha256WithRsa, derBitString(signature)]);
  const certPem =
    "-----BEGIN CERTIFICATE-----\n" +
    certDer.toString("base64").match(/.{1,64}/g).join("\n") +
    "\n-----END CERTIFICATE-----\n";
  return { certPem, keyPem };
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      srv.close(() => resolve(addr.port));
    });
  });
}

function contentTypeFor(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const map = {
    ".html": "text/html; charset=utf-8",
    ".js": "application/javascript; charset=utf-8",
    ".mjs": "application/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".json": "application/json; charset=utf-8",
    ".woff2": "font/woff2",
    ".woff": "font/woff",
    ".ico": "image/x-icon",
  };
  return map[ext] ?? "application/octet-stream";
}

// Always build the exact reviewed API candidate unless already built in this exact runner invocation (TQ-01).
function ensureFreshApiDll() {
  const prebuiltPath = process.env.EYM_CUTOVER_API_DLL;
  if (
    process.env.EYM_CUTOVER_API_DLL_PREBUILT === "1" &&
    prebuiltPath &&
    fs.existsSync(prebuiltPath)
  ) {
    return prebuiltPath;
  }

  const artifactsDir = path.join(repoRoot, ".artifacts");
  const expectedDll = path.join(
    artifactsDir,
    "bin",
    "EYMManagement.Api",
    "debug",
    "EYMManagement.Api.dll",
  );
  const build = spawnSync(
    "dotnet",
    [
      "build",
      path.join(repoRoot, "src", "EYMManagement.Api", "EYMManagement.Api.csproj"),
      "--artifacts-path",
      artifactsDir,
    ],
    { stdio: "inherit" },
  );
  if (build.status !== 0) {
    throw new Error("Failed to build EYMManagement.Api for HTTPS cutover fixture.");
  }
  if (!fs.existsSync(expectedDll)) {
    throw new Error(`Expected built API binary at ${expectedDll}`);
  }
  return expectedDll;
}

async function waitForApiReady(apiOrigin, ca) {
  const deadline = Date.now() + 30_000;
  while (Date.now() < deadline) {
    const ready = await new Promise((resolve) => {
      const req = https.request(
        `${apiOrigin}/api/access/me`,
        { method: "GET", ca, timeout: 2000 },
        (res) => {
          res.resume();
          resolve(res.statusCode === 401 || res.statusCode === 200);
        },
      );
      req.on("error", () => resolve(false));
      req.on("timeout", () => {
        req.destroy();
        resolve(false);
      });
      req.end();
    });
    if (ready) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`Timed out waiting for HTTPS API at ${apiOrigin}`);
}

function dropFixtureDatabase(dbName) {
  if (!/^EYMCatalogTest_[0-9a-f]{32}$/i.test(dbName)) return;
  spawnSync(
    "sqlcmd",
    [
      "-S",
      "(localdb)\\MSSQLLocalDB",
      "-d",
      "master",
      "-Q",
      `IF DB_ID(N'${dbName}') IS NOT NULL BEGIN ALTER DATABASE [${dbName}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [${dbName}]; END`,
    ],
    { stdio: "ignore" },
  );
}

export async function startCutoverHttpsFixture() {
  const distDir = path.join(webRoot, "dist");
  if (!fs.existsSync(path.join(distDir, "index.html"))) {
    throw new Error(
      `Built Web bundle not found at ${distDir}. Run pnpm --dir src/EYMManagement.Web build first.`,
    );
  }

  const apiDll = ensureFreshApiDll();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "eym-cutover-tls-"));
  const { certPem, keyPem } = createSelfSignedCert();
  const certPath = path.join(tempDir, "cert.pem");
  const keyPath = path.join(tempDir, "key.pem");
  fs.writeFileSync(certPath, certPem, "utf8");
  fs.writeFileSync(keyPath, keyPem, "utf8");

  const apiPort = await getFreePort();
  const ingressPort = await getFreePort();
  const redirectUpstreamPort = await getFreePort();
  const redirectSinkPort = await getFreePort();
  const apiOrigin = `https://127.0.0.1:${apiPort}`;
  const redirectUpstreamOrigin = `https://127.0.0.1:${redirectUpstreamPort}`;
  const redirectSinkOrigin = `https://127.0.0.1:${redirectSinkPort}`;
  const origin = `https://127.0.0.1:${ingressPort}`;
  const dbName = `EYMCatalogTest_${crypto.randomUUID().replaceAll("-", "")}`;
  const username = "cutover-admin";
  const password = "CutoverFixturePassword!2026";
  const signingKey = crypto.randomBytes(32).toString("base64");

  const apiLogs = [];
  const apiProc = spawn("dotnet", [apiDll], {
    cwd: tempDir,
    env: {
      ...process.env,
      ASPNETCORE_ENVIRONMENT: "Development",
      ASPNETCORE_URLS: apiOrigin,
      ASPNETCORE_Kestrel__Certificates__Default__Path: certPath,
      ASPNETCORE_Kestrel__Certificates__Default__KeyPath: keyPath,
      ConnectionStrings__Catalog: `Server=(localdb)\\MSSQLLocalDB;Database=${dbName};Integrated Security=True;Encrypt=True;TrustServerCertificate=True;Pooling=False;Connection Timeout=30`,
      AccessBootstrap__Username: username,
      AccessBootstrap__Password: password,
      AccessJwt__Issuer: "https://access.eymmanagement.test/cutover",
      AccessJwt__Audience: "https://api.eymmanagement.test/cutover",
      AccessJwt__SigningKey: signingKey,
      AccessRenewal__PublicOrigin: origin,
      AccessRenewal__Epoch: "7f83f2f0-4a12-4c9a-9c71-2a3d79d29c11",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  apiProc.stdout.on("data", (d) => apiLogs.push(String(d)));
  apiProc.stderr.on("data", (d) => apiLogs.push(String(d)));

  // Controlled redirect sink: must NEVER be hit when upstream returns 302 (TQ-02).
  let redirectSinkHits = 0;
  const redirectSinkServer = https.createServer({ key: keyPem, cert: certPem }, (_req, res) => {
    redirectSinkHits += 1;
    res.writeHead(200, { "Content-Type": "text/plain" });
    res.end("redirect-sink");
  });
  await new Promise((resolve) => redirectSinkServer.listen(redirectSinkPort, "127.0.0.1", resolve));

  // Real controlled HTTPS upstream that genuinely emits 302 -> redirectSinkOrigin (TQ-02).
  let upstreamRedirectHits = 0;
  const redirectUpstreamServer = https.createServer({ key: keyPem, cert: certPem }, (_req, res) => {
    upstreamRedirectHits += 1;
    res.writeHead(302, {
      Location: `${redirectSinkOrigin}/leaked-redirect-target`,
      "Cache-Control": "no-store",
    });
    res.end();
  });
  await new Promise((resolve) =>
    redirectUpstreamServer.listen(redirectUpstreamPort, "127.0.0.1", resolve),
  );

  // Controllable fault hooks and request log for browser tests.
  const activeFaults = [];
  const recordedRequests = [];
  const heldReleasers = [];

  // Common real proxy forwarding path used for both normal API traffic and upstream_redirect (TQ-02).
  function forwardToUpstream(targetOrigin, targetPort, req, res, options = {}) {
    const upstreamHeaders = { ...req.headers, host: `127.0.0.1:${targetPort}` };
    const proxyReq = https.request(
      `${targetOrigin}${req.url}`,
      { method: req.method, headers: upstreamHeaders, ca: certPem },
      (upstreamRes) => {
        const status = upstreamRes.statusCode ?? 502;
        if (status >= 300 && status < 400) {
          upstreamRes.resume();
          res.writeHead(502, {
            "Content-Type": "application/problem+json",
            "Cache-Control": "no-store",
          });
          res.end(
            JSON.stringify({
              type: "about:blank",
              title: "Bad Gateway",
              status: 502,
              code: "upstream_redirect_rejected",
            }),
          );
          return;
        }

        if (options.dropAfterUpstream) {
          upstreamRes.resume();
          upstreamRes.on("end", () => {
            if (!res.destroyed && !res.headersSent) {
              res.writeHead(200, {
                "Content-Type": "application/json",
                "Transfer-Encoding": "chunked",
                Connection: "close",
              });
              res.write('{"incomplete":', () => {
                res.socket?.destroy();
              });
              return;
            }
            res.socket?.destroy();
          });
          return;
        }

        if (options.rewriteExpiresIn !== undefined) {
          const bodyChunks = [];
          upstreamRes.on("data", (c) => bodyChunks.push(c));
          upstreamRes.on("end", () => {
            const rawBuf = Buffer.concat(bodyChunks);
            let outBuf = rawBuf;
            const outHeaders = { ...upstreamRes.headers };
            if (status === 200) {
              try {
                const parsed = JSON.parse(rawBuf.toString("utf8"));
                if (typeof parsed.expiresIn === "number") {
                  parsed.expiresIn = options.rewriteExpiresIn;
                  outBuf = Buffer.from(JSON.stringify(parsed), "utf8");
                  outHeaders["content-length"] = String(outBuf.length);
                  delete outHeaders["transfer-encoding"];
                }
              } catch {
                // Leave non-JSON body untouched.
              }
            }
            res.writeHead(status, outHeaders);
            res.end(outBuf);
          });
          return;
        }

        if (options.holdBeforeReply) {
          const bodyChunks = [];
          upstreamRes.on("data", (c) => bodyChunks.push(c));
          upstreamRes.on("end", () => {
            const release = () => {
              if (!res.destroyed && !res.headersSent) {
                res.writeHead(status, upstreamRes.headers);
                res.end(Buffer.concat(bodyChunks));
              }
            };
            heldReleasers.push(release);
            if (typeof options.onHeld === "function") options.onHeld();
          });
          return;
        }

        res.writeHead(status, upstreamRes.headers);
        upstreamRes.pipe(res);
      },
    );
    proxyReq.on("error", () => {
      if (options.dropAfterUpstream) {
        res.socket?.destroy();
        return;
      }
      if (!res.headersSent) {
        res.writeHead(502, {
          "Content-Type": "application/problem+json",
          "Cache-Control": "no-store",
        });
        res.end(JSON.stringify({ status: 502, code: "upstream_unavailable" }));
      }
    });
    req.pipe(proxyReq);
  }

  const ingressServer = https.createServer({ key: keyPem, cert: certPem }, (req, res) => {
    const reqUrl = new URL(req.url ?? "/", origin);

    if (reqUrl.pathname.startsWith("/api/")) {
      recordedRequests.push({
        method: req.method ?? "GET",
        pathname: reqUrl.pathname,
        url: req.url ?? "",
        hasAuthorization: Boolean(req.headers.authorization),
        sessionIdHeader: req.headers["eym-session-id"] ?? null,
      });

      const faultIndex = activeFaults.findIndex(
        (f) =>
          f.pathPrefix &&
          reqUrl.pathname.startsWith(f.pathPrefix) &&
          (!f.method || f.method === req.method),
      );
      if (faultIndex >= 0) {
        const fault = activeFaults[faultIndex];
        if (fault.once) activeFaults.splice(faultIndex, 1);

        if (fault.kind === "upstream_redirect") {
          // Route through the EXACT same common proxy forwarding path to the real 302 upstream (TQ-02).
          forwardToUpstream(redirectUpstreamOrigin, redirectUpstreamPort, req, res);
          return;
        }

        if (fault.kind === "status_override") {
          res.writeHead(fault.status ?? 503, {
            "Content-Type": "application/problem+json",
            "Cache-Control": "no-store",
            ...(fault.headers ?? {}),
          });
          res.end(
            JSON.stringify({
              type: "about:blank",
              title: fault.title ?? "Service Unavailable",
              status: fault.status ?? 503,
              code: fault.code ?? "service_unavailable",
            }),
          );
          return;
        }

        if (fault.kind === "drop_after_upstream") {
          forwardToUpstream(apiOrigin, apiPort, req, res, { dropAfterUpstream: true });
          return;
        }

        if (fault.kind === "rewrite_expires_in") {
          forwardToUpstream(apiOrigin, apiPort, req, res, {
            rewriteExpiresIn: fault.expiresIn,
          });
          return;
        }

        if (fault.kind === "hold_before_reply") {
          forwardToUpstream(apiOrigin, apiPort, req, res, {
            holdBeforeReply: true,
            onHeld: fault.onHeld,
          });
          return;
        }
      }

      forwardToUpstream(apiOrigin, apiPort, req, res);
      return;
    }

    // Serve built static assets from dist/ with SPA fallback to index.html.
    const safeRel = path.normalize(reqUrl.pathname).replace(/^(\.\.[/\\])+/, "");
    let targetFile = path.join(distDir, safeRel === "/" ? "index.html" : safeRel);
    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(distDir, "index.html");
    }
    res.writeHead(200, { "Content-Type": contentTypeFor(targetFile) });
    fs.createReadStream(targetFile).pipe(res);
  });

  await new Promise((resolve) => ingressServer.listen(ingressPort, "127.0.0.1", resolve));

  try {
    await waitForApiReady(apiOrigin, certPem);
  } catch (err) {
    ingressServer.close();
    redirectUpstreamServer.close();
    redirectSinkServer.close();
    apiProc.kill();
    dropFixtureDatabase(dbName);
    fs.rmSync(tempDir, { recursive: true, force: true });
    throw new Error(`${err.message}\nAPI logs:\n${apiLogs.join("")}`);
  }

  // Helper to call the live HTTPS API directly for test data seeding & verification.
  function apiRequest(method, apiPath, options = {}) {
    return new Promise((resolve, reject) => {
      const headers = { ...(options.headers ?? {}) };
      if (options.bearer) {
        headers.Authorization = `Bearer ${options.bearer}`;
      }
      let payload = null;
      if (options.body !== undefined) {
        if (Buffer.isBuffer(options.body)) {
          payload = options.body;
        } else {
          payload = Buffer.from(JSON.stringify(options.body), "utf8");
          headers["Content-Type"] ??= "application/json";
        }
        headers["Content-Length"] = String(payload.length);
      }
      const req = https.request(
        `${apiOrigin}${apiPath}`,
        { method, headers, ca: certPem },
        (res) => {
          const chunks = [];
          res.on("data", (c) => chunks.push(c));
          res.on("end", () => {
            const buffer = Buffer.concat(chunks);
            let json = null;
            try {
              if (buffer.length > 0) json = JSON.parse(buffer.toString("utf8"));
            } catch {
              // Binary or non-JSON body.
            }
            resolve({
              status: res.statusCode ?? 0,
              headers: res.headers,
              buffer,
              json,
            });
          });
        },
      );
      req.on("error", reject);
      if (payload) req.write(payload);
      req.end();
    });
  }

  async function getAdminBearer() {
    const res = await apiRequest("POST", "/api/access/session/login", {
      headers: { Origin: origin },
      body: { username, password },
    });
    if (res.status !== 200 || !res.json?.accessToken) {
      throw new Error(`Admin session login failed with HTTP ${res.status}`);
    }
    return res.json.accessToken;
  }

  async function createScopedUser(scopedUsername, scopedPassword, grants) {
    const bearer = await getAdminBearer();
    const userRes = await apiRequest("POST", "/api/access/users", {
      bearer,
      body: { username: scopedUsername, password: scopedPassword },
    });
    if (userRes.status !== 201) {
      throw new Error(`Create user ${scopedUsername} failed: ${userRes.status}`);
    }
    const userId = userRes.json.id;
    const roleRes = await apiRequest("POST", "/api/access/roles", {
      bearer,
      body: { name: `role-${scopedUsername}-${crypto.randomUUID().slice(0, 8)}` },
    });
    if (roleRes.status !== 201) {
      throw new Error(`Create role failed: ${roleRes.status}`);
    }
    const roleId = roleRes.json.id;
    for (const [fn, action] of grants) {
      const grantRes = await apiRequest(
        "PUT",
        `/api/access/roles/${roleId}/permissions/${fn}/${action}`,
        { bearer },
      );
      if (grantRes.status !== 204) {
        throw new Error(`Grant ${fn}:${action} failed: ${grantRes.status}`);
      }
    }
    const assignRes = await apiRequest(
      "PUT",
      `/api/access/users/${userId}/roles/${roleId}`,
      { bearer },
    );
    if (assignRes.status !== 204) {
      throw new Error(`Assign role failed: ${assignRes.status}`);
    }
    return { username: scopedUsername, password: scopedPassword };
  }

  return {
    origin,
    apiOrigin,
    username,
    password,
    ca: certPem,
    apiRequest,
    getAdminBearer,
    createScopedUser,
    armFault(fault) {
      activeFaults.push(fault);
    },
    clearFault() {
      activeFaults.length = 0;
      while (heldReleasers.length > 0) {
        const fn = heldReleasers.shift();
        fn?.();
      }
    },
    releaseHeld() {
      while (heldReleasers.length > 0) {
        const fn = heldReleasers.shift();
        fn?.();
      }
    },
    getRecordedRequests() {
      return [...recordedRequests];
    },
    clearRecordedRequests() {
      recordedRequests.length = 0;
    },
    getUpstreamRedirectHits() {
      return upstreamRedirectHits;
    },
    getRedirectSinkHits() {
      return redirectSinkHits;
    },
    resetRedirectCounters() {
      upstreamRedirectHits = 0;
      redirectSinkHits = 0;
    },
    async close() {
      while (heldReleasers.length > 0) {
        heldReleasers.shift()?.();
      }
      await new Promise((r) => ingressServer.close(r));
      await new Promise((r) => redirectUpstreamServer.close(r));
      await new Promise((r) => redirectSinkServer.close(r));
      if (!apiProc.killed) {
        apiProc.kill();
        await new Promise((r) => apiProc.once("exit", r));
      }
      dropFixtureDatabase(dbName);
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}
