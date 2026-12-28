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
const defaultV1EvidencePath = path.join(
  repoRoot,
  "docs",
  "features",
  "web-session-safe-replacement",
  "v1-bundle-evidence.json",
);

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

  const sanValue = derSeq([
    derTag(0x82, Buffer.from("localhost", "ascii")),
    derTag(0x87, Buffer.from([127, 0, 0, 1])),
  ]);
  const extensions = derTag(
    0xa3,
    derSeq([derSeq([derOid("2.5.29.17"), derTag(0x04, sanValue)])]),
  );

  const tbs = derSeq([
    derTag(0xa0, derInt(2)),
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

function verifyManifestFiles(manifestPath) {
  if (!fs.existsSync(manifestPath)) {
    throw new Error(`Missing bundle evidence manifest at ${manifestPath}.`);
  }
  const evidence = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const dir = evidence.outputPath;
  if (!dir || !fs.existsSync(dir)) {
    throw new Error(`Bundle directory not found at ${dir}.`);
  }
  if (!Array.isArray(evidence.files) || evidence.files.length === 0) {
    throw new Error(`Bundle manifest at ${manifestPath} contains no asset digests.`);
  }
  for (const entry of evidence.files) {
    const fullPath = path.join(dir, entry.path);
    if (!fs.existsSync(fullPath)) {
      throw new Error(`Bundle asset missing: ${entry.path} (expected under ${dir}).`);
    }
    const actualSha = crypto
      .createHash("sha256")
      .update(fs.readFileSync(fullPath))
      .digest("hex")
      .toUpperCase();
    if (actualSha !== String(entry.sha256).toUpperCase()) {
      throw new Error(
        `Bundle asset digest mismatch for ${entry.path}: expected ${entry.sha256}, got ${actualSha}.`,
      );
    }
  }
  return {
    evidencePath: manifestPath,
    outputPath: dir,
    verifiedCount: evidence.files.length,
    gitBase: evidence.gitBase ?? null,
    bundleChannel: evidence.bundleChannel ?? null,
  };
}

export function verifyV1BundleEvidence(
  evidencePath = process.env.EYM_REPLACEMENT_V1_EVIDENCE || defaultV1EvidencePath,
) {
  return verifyManifestFiles(evidencePath);
}

function walkFilesRelative(rootDir) {
  const results = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else {
        results.push(path.relative(rootDir, full).replaceAll("\\", "/"));
      }
    }
  }
  walk(rootDir);
  return results.sort();
}

function sha256Upper(filePath) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(filePath))
    .digest("hex")
    .toUpperCase();
}

const REQUIRED_PRESERVED_V2_FILES = [
  "src/EYMManagement.Web/src/features/access/browserSessionCoordinator.ts",
  "src/EYMManagement.Web/src/features/access/accessSession.ts",
  "src/EYMManagement.Web/src/features/access/accessService.ts",
  "src/EYMManagement.Web/src/features/access/AccessBoundary.tsx",
  "src/EYMManagement.Web/src/features/access/LoginPage.tsx",
  "src/EYMManagement.Web/src/services/http.ts",
];

const REQUIRED_WEB_BUILD_INPUTS = [
  "src/EYMManagement.Web/package.json",
  "src/EYMManagement.Web/pnpm-lock.yaml",
  "src/EYMManagement.Web/vite.config.ts",
  "src/EYMManagement.Web/tsconfig.json",
];

function extractModuleScriptSrcs(html) {
  const srcs = [];
  const tagRe = /<script\b([^>]*)>/gi;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    const attrs = m[1];
    if (!/\btype\s*=\s*["']module["']/i.test(attrs)) continue;
    const srcMatch = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(attrs);
    if (srcMatch) srcs.push(srcMatch[1]);
  }
  return srcs;
}

function collectRollbackSourceEntries(rbSrcRoot, workspaceNodeModulesDir) {
  const actualRelSet = new Set();
  const expectedNodeModulesReal = fs.existsSync(workspaceNodeModulesDir)
    ? fs.realpathSync(workspaceNodeModulesDir)
    : null;

  function walk(dir) {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    if (dir !== rbSrcRoot && entries.length === 0) {
      actualRelSet.add(`${path.relative(rbSrcRoot, dir).replaceAll("\\", "/")}/`);
      return;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      const rel = path.relative(rbSrcRoot, full).replaceAll("\\", "/");
      if (dir === rbSrcRoot && entry.name === "node_modules") {
        if (!expectedNodeModulesReal || fs.realpathSync(full) !== expectedNodeModulesReal) {
          throw new Error(
            "Rollback source tree node_modules does not resolve to the exact workspace dependency tree.",
          );
        }
        continue;
      }
      if (entry.isSymbolicLink()) {
        throw new Error(`Rollback source tree contains unexpected symbolic link: ${rel}`);
      }
      if (entry.isDirectory()) {
        walk(full);
      } else {
        actualRelSet.add(rel);
      }
    }
  }
  walk(rbSrcRoot);
  return actualRelSet;
}

export function verifyRollbackBundleEvidence(v1Bundle, v2DistDir) {
  const manifestPath = process.env.EYM_REPLACEMENT_ROLLBACK_EVIDENCE;
  if (!manifestPath) {
    return null;
  }
  const verified = verifyManifestFiles(manifestPath);
  const rbManifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const v1Manifest = JSON.parse(fs.readFileSync(v1Bundle.evidencePath, "utf8"));

  if (rbManifest.bundleChannel !== "rollback-v2") {
    throw new Error(`Rollback manifest must declare bundleChannel="rollback-v2".`);
  }
  const headSha = spawnSync("git", ["rev-parse", "HEAD"], { cwd: repoRoot, encoding: "utf8" }).stdout?.trim();
  if (!/^[0-9a-f]{40}$/i.test(String(rbManifest.gitBase ?? "")) || (headSha && rbManifest.gitBase.toLowerCase() !== headSha.toLowerCase())) {
    throw new Error(`Rollback manifest gitBase (${rbManifest.gitBase}) must match checkout HEAD (${headSha}).`);
  }
  const prov = rbManifest.sourceProvenance;
  if (
    !prov ||
    prov.buildCommand !== "corepack pnpm exec vite build --outDir <outputPath>" ||
    typeof prov.rollbackSourceDir !== "string" ||
    !fs.existsSync(prov.rollbackSourceDir) ||
    !Array.isArray(prov.revertedScope) ||
    prov.revertedScope.length === 0 ||
    !Array.isArray(prov.preservedV2Files) ||
    !Array.isArray(prov.buildInputs)
  ) {
    throw new Error("Rollback manifest missing required frozen sourceProvenance fields (including rollbackSourceDir).");
  }
  const rbSrcRoot = prov.rollbackSourceDir;
  const approvedPreservedSet = new Set([
    ...REQUIRED_PRESERVED_V2_FILES,
    "src/EYMManagement.Web/src/features/access/AccessProvider.tsx",
    "src/EYMManagement.Web/src/features/access/accessSchema.ts",
    "src/EYMManagement.Web/src/features/access/accessTypes.ts",
    "src/EYMManagement.Web/src/services/generated/access/access.ts",
    "src/EYMManagement.Web/src/services/generated/models/index.ts",
  ]);
  const liveBuildInputsSet = new Set(REQUIRED_WEB_BUILD_INPUTS);

  const isBuildSourceRel = (rel) =>
    rel.startsWith("src/") ||
    rel.startsWith("public/") ||
    rel === "index.html" ||
    rel === "package.json" ||
    rel === "pnpm-lock.yaml" ||
    rel === "vite.config.ts" ||
    rel === ".nvmrc" ||
    /^tsconfig(\.[^/]+)?\.json$/.test(rel);

  const gitTreeRes = spawnSync(
    "git",
    ["ls-tree", "-r", "--name-only", rbManifest.gitBase, "--", "src/EYMManagement.Web"],
    { cwd: repoRoot, encoding: "utf8" },
  );
  if (gitTreeRes.status !== 0) {
    throw new Error(`Unable to enumerate baseline tree at ${rbManifest.gitBase}.`);
  }
  const expectedRelSet = new Set();
  for (const line of gitTreeRes.stdout.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed.startsWith("src/EYMManagement.Web/")) continue;
    const rel = trimmed.slice("src/EYMManagement.Web/".length);
    if (isBuildSourceRel(rel)) expectedRelSet.add(rel);
  }
  for (const preserved of approvedPreservedSet) {
    if (fs.existsSync(path.join(repoRoot, preserved))) {
      expectedRelSet.add(preserved.slice("src/EYMManagement.Web/".length));
    }
  }
  for (const buildInput of liveBuildInputsSet) {
    expectedRelSet.add(buildInput.slice("src/EYMManagement.Web/".length));
  }

  const actualRelSet = collectRollbackSourceEntries(rbSrcRoot, path.join(webRoot, "node_modules"));

  const missingInputs = [...expectedRelSet].filter((r) => !actualRelSet.has(r)).sort();
  const unexpectedInputs = [...actualRelSet].filter((r) => !expectedRelSet.has(r)).sort();
  if (missingInputs.length > 0) {
    throw new Error(`Rollback source tree missing expected build inputs: ${missingInputs.slice(0, 10).join(", ")}`);
  }
  if (unexpectedInputs.length > 0) {
    throw new Error(`Rollback source tree contains unexpected build inputs: ${unexpectedInputs.slice(0, 10).join(", ")}`);
  }

  for (const rel of [...expectedRelSet].sort()) {
    const repoRel = `src/EYMManagement.Web/${rel}`;
    const rbFull = path.join(rbSrcRoot, rel);
    const rbSha = sha256Upper(rbFull);
    if (approvedPreservedSet.has(repoRel) || liveBuildInputsSet.has(repoRel)) {
      const liveFull = path.join(repoRoot, repoRel);
      if (!fs.existsSync(liveFull) || sha256Upper(liveFull) !== rbSha) {
        throw new Error(`Rollback preserved/build-input file ${repoRel} does not match live V2 workspace.`);
      }
    } else {
      const gitBlob = spawnSync("git", ["show", `${rbManifest.gitBase}:${repoRel}`], { cwd: repoRoot });
      if (gitBlob.status !== 0) {
        throw new Error(`Unable to read baseline ${rbManifest.gitBase}:${repoRel}.`);
      }
      const baselineSha = crypto.createHash("sha256").update(gitBlob.stdout).digest("hex").toUpperCase();
      if (rbSha !== baselineSha) {
        throw new Error(`Rollback source ${repoRel} does not match exact ${rbManifest.gitBase} baseline.`);
      }
    }
  }
  for (const [label, requiredList, manifestList] of [
    ["preservedV2Files", REQUIRED_PRESERVED_V2_FILES, prov.preservedV2Files],
    ["buildInputs", REQUIRED_WEB_BUILD_INPUTS, prov.buildInputs],
  ]) {
    const byPath = new Map(manifestList.map((x) => [String(x.path), String(x.sha256).toUpperCase()]));
    for (const reqPath of requiredList) {
      const liveSha = sha256Upper(path.join(repoRoot, reqPath));
      if (byPath.get(reqPath) !== liveSha) {
        throw new Error(`Rollback manifest ${label} digest mismatch for ${reqPath}: manifest=${byPath.get(reqPath)}, live=${liveSha}`);
      }
    }
  }
  if (typeof rbManifest.entryPoint !== "string" || !rbManifest.entryPoint.endsWith(".js")) {
    throw new Error("Rollback manifest must pin a .js entryPoint asset.");
  }

  const diskFiles = walkFilesRelative(verified.outputPath);
  const manifestPaths = rbManifest.files.map((f) => String(f.path)).sort();
  if (diskFiles.length !== manifestPaths.length || diskFiles.some((p, i) => p !== manifestPaths[i])) {
    throw new Error("Rollback manifest inventory is not exhaustive against outputPath on disk.");
  }

  const fileDigests = new Map();
  for (const entry of rbManifest.files) {
    fileDigests.set(String(entry.path), String(entry.sha256).toUpperCase());
  }
  const entrySha = fileDigests.get(rbManifest.entryPoint);
  const indexHtmlSha = fileDigests.get("index.html");
  if (!entrySha || !indexHtmlSha) {
    throw new Error("Rollback manifest must pin both index.html and entryPoint.");
  }
  const indexHtmlPath = path.join(verified.outputPath, "index.html");
  const moduleSrcs = extractModuleScriptSrcs(fs.readFileSync(indexHtmlPath, "utf8"));
  if (!moduleSrcs.includes(`/${rbManifest.entryPoint}`)) {
    throw new Error(`Rollback index.html <script type="module"> does not reference /${rbManifest.entryPoint}.`);
  }

  const v1JsShas = new Set(
    (v1Manifest.files ?? []).filter((f) => f.path.endsWith(".js")).map((f) => String(f.sha256).toUpperCase()),
  );
  const v2JsShas = new Set(
    walkFilesRelative(v2DistDir)
      .filter((p) => p.endsWith(".js"))
      .map((p) => sha256Upper(path.join(v2DistDir, p))),
  );
  if (v1JsShas.has(entrySha) || v2JsShas.has(entrySha)) {
    throw new Error(
      `Rollback entryPoint ${rbManifest.entryPoint} (${entrySha}) is content-identical to a V1 or V2 JS asset.`,
    );
  }
  return {
    ...verified,
    entryPoint: rbManifest.entryPoint,
    entryPointSha256: entrySha,
    indexHtmlSha256: indexHtmlSha,
    sourceProvenance: prov,
    fileDigests,
  };
}

function ensureFreshApiDll() {
  const prebuiltPath = process.env.EYM_REPLACEMENT_API_DLL;
  if (
    process.env.EYM_REPLACEMENT_API_DLL_PREBUILT === "1" &&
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
    throw new Error("Failed to build EYMManagement.Api for HTTPS session replacement fixture.");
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

function parseGrantCapture(status, headers, rawBuf) {
  let json = null;
  try {
    if (rawBuf.length > 0) json = JSON.parse(rawBuf.toString("utf8"));
  } catch {
    json = null;
  }
  const setCookies = Array.isArray(headers["set-cookie"])
    ? headers["set-cookie"]
    : headers["set-cookie"]
      ? [headers["set-cookie"]]
      : [];
  const parsedCookies = setCookies.map((raw) => {
    const first = raw.split(";")[0] ?? "";
    const eq = first.indexOf("=");
    return {
      raw,
      name: eq > 0 ? first.slice(0, eq).trim() : "",
      value: eq > 0 ? first.slice(eq + 1).trim() : "",
    };
  });
  return {
    status,
    headers,
    sessionId: typeof headers["eym-session-id"] === "string" ? headers["eym-session-id"] : null,
    attemptId:
      typeof headers["eym-login-attempt-id"] === "string"
        ? headers["eym-login-attempt-id"]
        : null,
    accessToken: typeof json?.accessToken === "string" ? json.accessToken : null,
    cookies: parsedCookies,
  };
}

export async function startReplacementHttpsFixture() {
  const v2DistDir = path.join(webRoot, "dist");
  if (!fs.existsSync(path.join(v2DistDir, "index.html"))) {
    throw new Error(
      `Built V2 Web bundle not found at ${v2DistDir}. Run pnpm --dir src/EYMManagement.Web build first.`,
    );
  }
  const v1Bundle = verifyV1BundleEvidence();

  const apiDll = ensureFreshApiDll();
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "eym-replacement-tls-"));
  const rollbackBundle = verifyRollbackBundleEvidence(v1Bundle, v2DistDir);
  const { certPem, keyPem } = createSelfSignedCert();
  const certPath = path.join(tempDir, "cert.pem");
  const keyPath = path.join(tempDir, "key.pem");
  fs.writeFileSync(certPath, certPem, "utf8");
  fs.writeFileSync(keyPath, keyPem, "utf8");

  const apiPort = await getFreePort();
  const ingressPort = await getFreePort();
  const apiOrigin = `https://127.0.0.1:${apiPort}`;
  const origin = `https://127.0.0.1:${ingressPort}`;
  const dbName = `EYMCatalogTest_${crypto.randomUUID().replaceAll("-", "")}`;
  const username = "replacement-admin";
  const password = "ReplacementFixturePassword!2026";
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
      AccessJwt__Issuer: "https://access.eymmanagement.test/replacement",
      AccessJwt__Audience: "https://api.eymmanagement.test/replacement",
      AccessJwt__SigningKey: signingKey,
      AccessRenewal__PublicOrigin: origin,
      AccessRenewal__Epoch: "9f83f2f0-4a12-4c9a-9c71-2a3d79d29c22",
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  apiProc.stdout.on("data", (d) => apiLogs.push(String(d)));
  apiProc.stderr.on("data", (d) => apiLogs.push(String(d)));

  let activeBundleMode = "v2";
  const activeFaults = [];
  const recordedRequests = [];
  const servedRollbackAssets = [];
  const heldReleasers = [];

  function matchesFault(fault, pathname, method, headers) {
    if (fault.method && fault.method !== method) return false;
    if (fault.exactPath && pathname !== fault.exactPath) return false;
    if (!fault.exactPath && fault.pathPrefix && !pathname.startsWith(fault.pathPrefix)) return false;
    if (fault.matchHeader) {
      const actual = headers[String(fault.matchHeader.name).toLowerCase()];
      if (String(actual ?? "").toLowerCase() !== String(fault.matchHeader.value).toLowerCase()) {
        return false;
      }
    }
    return Boolean(fault.exactPath || fault.pathPrefix);
  }

  function forwardToApi(req, res, options = {}) {
    const upstreamHeaders = { ...req.headers, host: `127.0.0.1:${apiPort}` };
    const proxyReq = https.request(
      `${apiOrigin}${req.url}`,
      { method: req.method, headers: upstreamHeaders, ca: certPem },
      (upstreamRes) => {
        const status = upstreamRes.statusCode ?? 502;

        if (options.dropAfterUpstream) {
          const bodyChunks = [];
          upstreamRes.on("data", (c) => bodyChunks.push(c));
          upstreamRes.on("end", () => {
            const captured = {
              ...parseGrantCapture(status, upstreamRes.headers, Buffer.concat(bodyChunks)),
              requestAttemptId:
                typeof req.headers["eym-login-attempt-id"] === "string"
                  ? req.headers["eym-login-attempt-id"]
                  : null,
              requestSessionId:
                typeof req.headers["eym-session-id"] === "string"
                  ? req.headers["eym-session-id"]
                  : null,
            };
            const drop = () => {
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
            };
            if (options.holdBeforeDrop) {
              heldReleasers.push(drop);
              if (typeof options.onHeld === "function") {
                options.onHeld({ ...captured, drop });
              }
            } else {
              if (typeof options.onUpstreamCaptured === "function") {
                options.onUpstreamCaptured(captured);
              }
              drop();
            }
          });
          return;
        }

        if (options.headersThenCorruptBody) {
          const bodyChunks = [];
          upstreamRes.on("data", (c) => bodyChunks.push(c));
          upstreamRes.on("end", () => {
            const captured = {
              ...parseGrantCapture(status, upstreamRes.headers, Buffer.concat(bodyChunks)),
              requestAttemptId:
                typeof req.headers["eym-login-attempt-id"] === "string"
                  ? req.headers["eym-login-attempt-id"]
                  : null,
              requestSessionId:
                typeof req.headers["eym-session-id"] === "string"
                  ? req.headers["eym-session-id"]
                  : null,
            };
            const deliver = () => {
              if (!res.destroyed && !res.headersSent) {
                const outHeaders = { ...upstreamRes.headers };
                delete outHeaders["content-length"];
                outHeaders["content-type"] = "application/json";
                res.writeHead(status, outHeaders);
                res.end('{"broken": true');
              }
            };
            if (options.holdBeforeDeliver) {
              heldReleasers.push(deliver);
              if (typeof options.onHeld === "function") {
                options.onHeld({ ...captured, release: deliver });
              }
            } else {
              if (typeof options.onUpstreamCaptured === "function") {
                options.onUpstreamCaptured(captured);
              }
              deliver();
            }
          });
          return;
        }

        if (options.holdBeforeReply) {
          const bodyChunks = [];
          upstreamRes.on("data", (c) => bodyChunks.push(c));
          upstreamRes.on("end", () => {
            const rawBuf = Buffer.concat(bodyChunks);
            const captured = parseGrantCapture(status, upstreamRes.headers, rawBuf);
            const release = () => {
              if (!res.destroyed && !res.headersSent) {
                res.writeHead(status, upstreamRes.headers);
                res.end(rawBuf);
              }
            };
            heldReleasers.push(release);
            if (typeof options.onHeld === "function") {
              options.onHeld({ ...captured, release });
            }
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
        attemptIdHeader: req.headers["eym-login-attempt-id"] ?? null,
      });

      const faultIndex = activeFaults.findIndex((f) =>
        matchesFault(f, reqUrl.pathname, req.method ?? "GET", req.headers),
      );
      if (faultIndex >= 0) {
        const fault = activeFaults[faultIndex];
        if (fault.once) activeFaults.splice(faultIndex, 1);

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
          forwardToApi(req, res, {
            dropAfterUpstream: true,
            holdBeforeDrop: fault.holdBeforeDrop,
            onHeld: fault.onHeld,
            onUpstreamCaptured: fault.onUpstreamCaptured,
          });
          return;
        }

        if (fault.kind === "headers_then_corrupt_body") {
          forwardToApi(req, res, {
            headersThenCorruptBody: true,
            holdBeforeDeliver: fault.holdBeforeDeliver,
            onHeld: fault.onHeld,
            onUpstreamCaptured: fault.onUpstreamCaptured,
          });
          return;
        }

        if (fault.kind === "hold_before_reply") {
          forwardToApi(req, res, {
            holdBeforeReply: true,
            onHeld: fault.onHeld,
          });
          return;
        }
      }

      forwardToApi(req, res);
      return;
    }

    const activeDir =
      activeBundleMode === "v1"
        ? v1Bundle.outputPath
        : activeBundleMode === "rollback-v2"
          ? rollbackBundle?.outputPath
          : v2DistDir;
    if (!activeDir) {
      res.writeHead(500, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
      res.end("Compatible rollback bundle manifest (EYM_REPLACEMENT_ROLLBACK_EVIDENCE) was not provided.");
      return;
    }
    const safeRel = path.normalize(reqUrl.pathname).replace(/^(\.\.[/\\])+/, "");
    let targetFile = path.join(activeDir, safeRel === "/" ? "index.html" : safeRel);
    if (!fs.existsSync(targetFile) || fs.statSync(targetFile).isDirectory()) {
      targetFile = path.join(activeDir, "index.html");
    }
    if (activeBundleMode === "rollback-v2" && rollbackBundle) {
      const relServed = path.relative(rollbackBundle.outputPath, targetFile).replaceAll("\\", "/");
      const expectedSha = rollbackBundle.fileDigests.get(relServed);
      if (!expectedSha || sha256Upper(targetFile) !== expectedSha) {
        res.writeHead(500, { "Content-Type": "text/plain", "Cache-Control": "no-store" });
        res.end(`Served rollback asset failed manifest digest check: ${relServed}`);
        return;
      }
      servedRollbackAssets.push({ path: relServed, sha256: expectedSha });
    }
    res.writeHead(200, {
      "Content-Type": contentTypeFor(targetFile),
      "Cache-Control": "no-store",
    });
    fs.createReadStream(targetFile).pipe(res);
  });

  await new Promise((resolve) => ingressServer.listen(ingressPort, "127.0.0.1", resolve));

  try {
    await waitForApiReady(apiOrigin, certPem);
  } catch (err) {
    ingressServer.close();
    apiProc.kill();
    dropFixtureDatabase(dbName);
    fs.rmSync(tempDir, { recursive: true, force: true });
    throw new Error(`${err.message}\nAPI logs:\n${apiLogs.join("")}`);
  }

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
              // Non-JSON body.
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
    v1Bundle,
    rollbackBundle,
    apiRequest,
    getAdminBearer,
    createScopedUser,
    setActiveBundle(mode) {
      if (mode !== "v1" && mode !== "v2" && mode !== "rollback-v2") {
        throw new Error(`Unsupported bundle mode: ${mode}`);
      }
      activeBundleMode = mode;
    },
    armFault(fault) {
      activeFaults.push(fault);
    },
    clearFault() {
      activeFaults.length = 0;
      while (heldReleasers.length > 0) {
        heldReleasers.shift()?.();
      }
    },
    releaseHeld() {
      while (heldReleasers.length > 0) {
        heldReleasers.shift()?.();
      }
    },
    getRecordedRequests() {
      return [...recordedRequests];
    },
    clearRecordedRequests() {
      recordedRequests.length = 0;
    },
    getServedRollbackAssets() {
      return [...servedRollbackAssets];
    },
    clearServedRollbackAssets() {
      servedRollbackAssets.length = 0;
    },
    async close() {
      while (heldReleasers.length > 0) {
        heldReleasers.shift()?.();
      }
      await new Promise((r) => ingressServer.close(r));
      if (!apiProc.killed) {
        apiProc.kill();
        await new Promise((r) => apiProc.once("exit", r));
      }
      dropFixtureDatabase(dbName);
      fs.rmSync(tempDir, { recursive: true, force: true });
    },
  };
}
