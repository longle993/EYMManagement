import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "..");
const webDir = path.join(repoRoot, "src", "EYMManagement.Web");
const apiProj = path.join(repoRoot, "src", "EYMManagement.Api", "EYMManagement.Api.csproj");
const artifactsDir = path.join(repoRoot, ".artifacts");
const builtApiDll = path.join(artifactsDir, "bin", "EYMManagement.Api", "debug", "EYMManagement.Api.dll");
const defaultV1EvidencePath = path.join(
  repoRoot,
  "docs",
  "features",
  "web-session-safe-replacement",
  "v1-bundle-evidence.json",
);
const isWin = process.platform === "win32";

const nodeDir = path.dirname(process.execPath);
const baseEnv = { ...process.env };
const pathKey = Object.keys(baseEnv).find((k) => k.toLowerCase() === "path") ?? "PATH";
baseEnv[pathKey] = `${nodeDir}${path.delimiter}${baseEnv[pathKey] ?? ""}`;

function runStep(label, command, args, cwd = repoRoot, extraEnv = {}) {
  console.log(`\n=== [session-replacement] ${label} ===`);
  const result = spawnSync(command, args, {
    cwd,
    stdio: "inherit",
    shell: isWin,
    env: { ...baseEnv, ...extraEnv },
  });
  const code = result.status ?? 1;
  console.log(`=== [session-replacement] ${label} exited with code ${code} ===`);
  return code;
}

function verifyV1Bundle(evidencePath) {
  console.log(`\n=== [session-replacement] Verify V1 bundle digests (${evidencePath}) ===`);
  if (!fs.existsSync(evidencePath)) {
    console.error(`Missing V1 bundle evidence file: ${evidencePath}`);
    return false;
  }
  const evidence = JSON.parse(fs.readFileSync(evidencePath, "utf8"));
  const v1Dir = evidence.outputPath;
  if (!v1Dir || !fs.existsSync(v1Dir)) {
    console.error(`V1 bundle directory not found: ${v1Dir}`);
    return false;
  }
  if (!Array.isArray(evidence.files) || evidence.files.length === 0) {
    console.error(`No V1 asset digests listed in ${evidencePath}`);
    return false;
  }
  for (const entry of evidence.files) {
    const fullPath = path.join(v1Dir, entry.path);
    if (!fs.existsSync(fullPath)) {
      console.error(`Missing V1 asset: ${entry.path}`);
      return false;
    }
    const actualSha = crypto
      .createHash("sha256")
      .update(fs.readFileSync(fullPath))
      .digest("hex")
      .toUpperCase();
    if (actualSha !== String(entry.sha256).toUpperCase()) {
      console.error(`V1 asset digest mismatch for ${entry.path}: expected ${entry.sha256}, got ${actualSha}`);
      return false;
    }
  }
  console.log(`Verified ${evidence.files.length} V1 bundle assets at ${v1Dir} (gitBase=${evidence.gitBase}).`);
  return true;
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

export function verifyDistinctRollbackBundle(rollbackEvidencePath, v1EvidencePath, v2DistDir) {
  console.log(`\n=== [session-replacement] Verify distinct compatible rollback bundle (${rollbackEvidencePath}) ===`);
  if (!fs.existsSync(rollbackEvidencePath)) {
    console.error(`Missing compatible rollback bundle evidence manifest: ${rollbackEvidencePath}`);
    return false;
  }
  const rb = JSON.parse(fs.readFileSync(rollbackEvidencePath, "utf8"));
  const v1 = JSON.parse(fs.readFileSync(v1EvidencePath, "utf8"));
  const rbDir = rb.outputPath;
  if (rb.bundleChannel !== "rollback-v2") {
    console.error(`Rollback manifest must declare bundleChannel="rollback-v2" (got ${rb.bundleChannel}).`);
    return false;
  }
  const headSha = spawnSync("git", ["rev-parse", "HEAD"], { cwd: repoRoot, encoding: "utf8" }).stdout?.trim();
  if (!/^[0-9a-f]{40}$/i.test(String(rb.gitBase ?? "")) || (headSha && rb.gitBase.toLowerCase() !== headSha.toLowerCase())) {
    console.error(`Rollback manifest gitBase (${rb.gitBase}) must match current checkout HEAD (${headSha}).`);
    return false;
  }
  const prov = rb.sourceProvenance;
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
    console.error(
      'Rollback manifest must include sourceProvenance { buildCommand, rollbackSourceDir (existing tree), revertedScope: [...], preservedV2Files: [...], buildInputs: [...] }.',
    );
    return false;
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

  // Derive the COMPLETE expected build-source inventory independently from gitBase + approved V2 preservation
  // (covering src/, public/, index.html, and root Vite/TS/package build inputs).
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
    ["ls-tree", "-r", "--name-only", rb.gitBase, "--", "src/EYMManagement.Web"],
    { cwd: repoRoot, encoding: "utf8" },
  );
  if (gitTreeRes.status !== 0) {
    console.error(`Unable to enumerate baseline tree at ${rb.gitBase}.`);
    return false;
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

  // Enumerate EVERY entry in rollbackSourceDir recursively (no allowlist filtering) so Tailwind
  // automatic source discovery cannot read unchecked root files or extra directories.
  let actualRelSet;
  try {
    actualRelSet = collectRollbackSourceEntries(rbSrcRoot, path.join(webDir, "node_modules"));
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err));
    return false;
  }

  // Require exact 1:1 set equality: reject any missing expected file or unexpected extra file.
  const missingInputs = [...expectedRelSet].filter((r) => !actualRelSet.has(r)).sort();
  const unexpectedInputs = [...actualRelSet].filter((r) => !expectedRelSet.has(r)).sort();
  if (missingInputs.length > 0) {
    console.error(`Rollback source tree missing expected build inputs: ${missingInputs.slice(0, 10).join(", ")}`);
    return false;
  }
  if (unexpectedInputs.length > 0) {
    console.error(`Rollback source tree contains unexpected build inputs: ${unexpectedInputs.slice(0, 10).join(", ")}`);
    return false;
  }

  // Verify exact bytes for EVERY file in the complete expected build-source inventory.
  for (const rel of [...expectedRelSet].sort()) {
    const repoRel = `src/EYMManagement.Web/${rel}`;
    const rbFull = path.join(rbSrcRoot, rel);
    const rbSha = sha256Upper(rbFull);
    if (approvedPreservedSet.has(repoRel) || liveBuildInputsSet.has(repoRel)) {
      const liveFull = path.join(repoRoot, repoRel);
      if (!fs.existsSync(liveFull) || sha256Upper(liveFull) !== rbSha) {
        console.error(`Rollback preserved/build-input file ${repoRel} does not match live V2 workspace.`);
        return false;
      }
    } else {
      const gitBlob = spawnSync("git", ["show", `${rb.gitBase}:${repoRel}`], { cwd: repoRoot });
      if (gitBlob.status !== 0) {
        console.error(`Unable to read baseline ${rb.gitBase}:${repoRel}.`);
        return false;
      }
      const baselineSha = crypto.createHash("sha256").update(gitBlob.stdout).digest("hex").toUpperCase();
      if (rbSha !== baselineSha) {
        console.error(`Rollback source ${repoRel} does not match exact ${rb.gitBase} baseline (${rbSha} != ${baselineSha}).`);
        return false;
      }
    }
  }
  // Also cross-check manifest's preservedV2Files and buildInputs claims against live SHA-256 digests.
  for (const [label, requiredList, manifestList] of [
    ["preservedV2Files", REQUIRED_PRESERVED_V2_FILES, prov.preservedV2Files],
    ["buildInputs", REQUIRED_WEB_BUILD_INPUTS, prov.buildInputs],
  ]) {
    const byPath = new Map(manifestList.map((x) => [String(x.path), String(x.sha256).toUpperCase()]));
    for (const reqPath of requiredList) {
      const liveSha = sha256Upper(path.join(repoRoot, reqPath));
      if (byPath.get(reqPath) !== liveSha) {
        console.error(`Rollback manifest ${label} digest mismatch for ${reqPath}: manifest=${byPath.get(reqPath)}, live=${liveSha}`);
        return false;
      }
    }
  }

  // Independently rebuild from an isolated staging tree populated ONLY from the verified allowed
  // build-source inputs plus a junction/symlink to workspace node_modules, and verify EVERY file
  // in the complete rebuilt output (including index.html, CSS, entryPoint, and all assets) matches rbDir.
  const stagingDir = fs.mkdtempSync(path.join(os.tmpdir(), "eym-rollback-stage-"));
  const verifyOutDir = fs.mkdtempSync(path.join(os.tmpdir(), "eym-rollback-verify-"));
  try {
    for (const rel of [...expectedRelSet].sort()) {
      const srcFile = path.join(rbSrcRoot, rel);
      const dstFile = path.join(stagingDir, rel);
      fs.mkdirSync(path.dirname(dstFile), { recursive: true });
      fs.copyFileSync(srcFile, dstFile);
    }
    fs.symlinkSync(
      path.join(webDir, "node_modules"),
      path.join(stagingDir, "node_modules"),
      isWin ? "junction" : "dir",
    );
    const rebuildCode = runStep(
      "Independently verify compatible rollback build from isolated verified staging tree",
      "corepack",
      ["pnpm", "exec", "vite", "build", "--outDir", verifyOutDir],
      stagingDir,
    );
    if (rebuildCode !== 0) {
      console.error("Independent rollback rebuild failed.");
      return false;
    }
    const rebuiltFiles = walkFilesRelative(verifyOutDir);
    const artifactFiles = walkFilesRelative(rbDir);
    if (rebuiltFiles.length !== artifactFiles.length || rebuiltFiles.some((p, i) => p !== artifactFiles[i])) {
      console.error("Independent rollback rebuild file inventory does not match candidate artifact outputPath.");
      return false;
    }
    for (const rel of rebuiltFiles) {
      const rebuiltSha = sha256Upper(path.join(verifyOutDir, rel));
      const artifactSha = sha256Upper(path.join(rbDir, rel));
      if (rebuiltSha !== artifactSha) {
        console.error(`Independent rollback rebuild digest mismatch for ${rel}: rebuilt=${rebuiltSha}, artifact=${artifactSha}`);
        return false;
      }
    }
  } finally {
    fs.rmSync(stagingDir, { recursive: true, force: true });
    fs.rmSync(verifyOutDir, { recursive: true, force: true });
  }

  if (!rbDir || !fs.existsSync(rbDir)) {
    console.error(`Compatible rollback bundle directory not found: ${rbDir}`);
    return false;
  }
  if (!Array.isArray(rb.files) || rb.files.length === 0) {
    console.error(`No asset digests listed in rollback manifest ${rollbackEvidencePath}`);
    return false;
  }
  if (typeof rb.entryPoint !== "string" || !rb.entryPoint.endsWith(".js")) {
    console.error("Rollback manifest must pin a .js entryPoint asset.");
    return false;
  }

  // Exhaustive inventory check: exact 1:1 match between disk files and manifest entries.
  const diskFiles = walkFilesRelative(rbDir);
  const manifestPaths = rb.files.map((f) => String(f.path)).sort();
  if (diskFiles.length !== manifestPaths.length || diskFiles.some((p, i) => p !== manifestPaths[i])) {
    console.error("Rollback manifest inventory is not exhaustive against outputPath on disk.");
    return false;
  }

  let entrySha = null;
  for (const entry of rb.files) {
    const fullPath = path.join(rbDir, entry.path);
    const actualSha = sha256Upper(fullPath);
    if (actualSha !== String(entry.sha256).toUpperCase()) {
      console.error(`Rollback asset digest mismatch for ${entry.path}: expected ${entry.sha256}, got ${actualSha}`);
      return false;
    }
    if (entry.path === rb.entryPoint) {
      entrySha = actualSha;
    }
  }
  if (!entrySha) {
    console.error(`Pinned rollback entryPoint ${rb.entryPoint} not found in manifest files.`);
    return false;
  }

  // Strict module-script binding in index.html (not a loose substring check).
  const indexHtmlPath = path.join(rbDir, "index.html");
  if (!fs.existsSync(indexHtmlPath)) {
    console.error("Rollback bundle missing index.html.");
    return false;
  }
  const moduleSrcs = extractModuleScriptSrcs(fs.readFileSync(indexHtmlPath, "utf8"));
  if (!moduleSrcs.includes(`/${rb.entryPoint}`)) {
    console.error(`Rollback index.html <script type="module"> does not reference /${rb.entryPoint} (found: ${moduleSrcs.join(", ")}).`);
    return false;
  }

  // Content-distinct check: rollback entryPoint content SHA-256 must differ from ALL V1 and V2 JS assets.
  const v1JsShas = new Set(
    (v1.files ?? []).filter((f) => f.path.endsWith(".js")).map((f) => String(f.sha256).toUpperCase()),
  );
  const v2JsShas = new Set(
    walkFilesRelative(v2DistDir)
      .filter((p) => p.endsWith(".js"))
      .map((p) => sha256Upper(path.join(v2DistDir, p))),
  );
  if (v1JsShas.has(entrySha) || v2JsShas.has(entrySha)) {
    console.error(
      `Rollback entryPoint ${rb.entryPoint} (${entrySha}) is content-identical to a V1 or V2 JS bundle.`,
    );
    return false;
  }

  console.log(
    `Verified ${rb.files.length} exhaustive rollback-v2 assets + live source/build provenance (entryPoint=${rb.entryPoint}, sha256=${entrySha}) at ${rbDir}.`,
  );
  return true;
}

function buildApiCandidate() {
  const code = runStep("Build exact reviewed API candidate", "dotnet", [
    "build",
    apiProj,
    "--artifacts-path",
    artifactsDir,
  ]);
  if (code !== 0) return code;
  if (!fs.existsSync(builtApiDll)) {
    console.error(`Expected freshly built API binary at ${builtApiDll}`);
    return 1;
  }
  return 0;
}

async function main() {
  const requestedLane = process.argv
    .find((arg) => arg.startsWith("--lane="))
    ?.slice("--lane=".length);
  const v1EvidenceArg = process.argv
    .find((arg) => arg.startsWith("--v1-evidence="))
    ?.slice("--v1-evidence=".length);
  const v1EvidencePath = v1EvidenceArg
    ? path.resolve(repoRoot, v1EvidenceArg)
    : defaultV1EvidencePath;
  const rollbackEvidenceArg = process.argv
    .find((arg) => arg.startsWith("--rollback-evidence="))
    ?.slice("--rollback-evidence=".length);
  const rollbackEvidencePath = rollbackEvidenceArg
    ? path.resolve(repoRoot, rollbackEvidenceArg)
    : process.env.EYM_REPLACEMENT_ROLLBACK_EVIDENCE
      ? path.resolve(repoRoot, process.env.EYM_REPLACEMENT_ROLLBACK_EVIDENCE)
      : null;

  const validLanes = new Set(["api-replacement", "api-lifecycle", "web-unit", "web-e2e"]);
  if (requestedLane && !validLanes.has(requestedLane)) {
    console.error(
      `Unknown --lane=${requestedLane}. Expected one of: api-replacement, api-lifecycle, web-unit, web-e2e.`,
    );
    process.exitCode = 1;
    return;
  }

  const results = [];

  if (!requestedLane || requestedLane === "api-replacement") {
    results.push({
      lane: "api-replacement",
      code: runStep("API safe session replacement suite (xUnit + LocalDB)", "dotnet", [
        "test",
        "tests/EYMManagement.Api.SessionReplacement.Tests/EYMManagement.Api.SessionReplacement.Tests.csproj",
        "--artifacts-path",
        ".artifacts",
        "--logger",
        "console;verbosity=normal",
      ]),
    });
  }

  if (!requestedLane || requestedLane === "api-lifecycle") {
    results.push({
      lane: "api-lifecycle",
      code: runStep("API session lifecycle compatibility suite (xUnit + LocalDB)", "dotnet", [
        "test",
        "tests/EYMManagement.Api.SessionLifecycle.Tests/EYMManagement.Api.SessionLifecycle.Tests.csproj",
        "--artifacts-path",
        ".artifacts",
        "--logger",
        "console;verbosity=normal",
      ]),
    });
  }

  if (!requestedLane || requestedLane === "web-unit") {
    results.push({
      lane: "web-unit",
      code: runStep(
        "Web session replacement unit suite (Vitest)",
        "corepack",
        ["pnpm", "exec", "vitest", "run", "--config", "tests-session-replacement/vitest.config.ts"],
        webDir,
      ),
    });
  }

  if (!requestedLane || requestedLane === "web-e2e") {
    const v1Ok = verifyV1Bundle(v1EvidencePath);
    if (!v1Ok) {
      results.push({ lane: "web-e2e", code: 1 });
    } else {
      const apiBuildCode = buildApiCandidate();
      const webBuildCode =
        apiBuildCode === 0
          ? runStep(
              "Build exact reviewed Web bundle for HTTPS replacement lane",
              "corepack",
              ["pnpm", "build"],
              webDir,
            )
          : apiBuildCode;

      if (webBuildCode !== 0) {
        results.push({ lane: "web-e2e", code: webBuildCode });
      } else {
        if (
          rollbackEvidencePath &&
          !verifyDistinctRollbackBundle(rollbackEvidencePath, v1EvidencePath, path.join(webDir, "dist"))
        ) {
          results.push({ lane: "web-e2e", code: 1 });
        } else {
          results.push({
            lane: "web-e2e",
            code: runStep(
              "Web session replacement HTTPS browser suite (Playwright)",
              "corepack",
              [
                "pnpm",
                "exec",
                "playwright",
                "test",
                "--config",
                "tests-session-replacement/playwright.config.ts",
              ],
              webDir,
              {
                EYM_REPLACEMENT_API_DLL: builtApiDll,
                EYM_REPLACEMENT_API_DLL_PREBUILT: "1",
                EYM_REPLACEMENT_V1_EVIDENCE: v1EvidencePath,
                ...(rollbackEvidencePath
                  ? { EYM_REPLACEMENT_ROLLBACK_EVIDENCE: rollbackEvidencePath }
                  : {}),
              },
            ),
          });
        }
      }
    }
  }

  console.log("\n=== [session-replacement] Summary ===");
  for (const entry of results) {
    console.log(`  ${entry.lane}: exit ${entry.code}`);
  }

  process.exitCode = results.every((r) => r.code === 0) ? 0 : 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
