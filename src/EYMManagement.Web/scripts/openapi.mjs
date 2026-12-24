import { spawnSync } from "node:child_process";
import {
  cp,
  mkdtemp,
  readFile,
  readdir,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const snapshot = "openapi/v1.json";
const generated = "src/services/generated";
const mutator = "src/services/http.ts";

function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!value || typeof value !== "object") return value;
  if (typeof value.$ref === "string" && !value.$ref.startsWith("#/")) {
    throw new Error("External OpenAPI references are unsupported.");
  }
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, canonicalize(value[key])]),
  );
}

function canonicalDocument(document) {
  if (
    !document ||
    !/^3\.1\.\d+$/.test(document.openapi ?? "") ||
    !document.info ||
    !document.paths ||
    Array.isArray(document.paths) ||
    Object.keys(document.paths).length === 0
  ) {
    throw new Error("Expected an OpenAPI 3.1 API document.");
  }
  for (const server of document.servers ?? []) {
    if (/^https?:\/\//i.test(server.url)) {
      server.url = new URL(server.url).pathname;
    }
  }
  return JSON.stringify(canonicalize(document), null, 2) + "\n";
}

async function fetchSnapshot(baseUrl) {
  if (!baseUrl)
    throw new Error(
      "EYM_API_BASE_URL must identify the isolated Development API.",
    );
  const response = await fetch(new URL("/openapi/v1.json", baseUrl), {
    signal: AbortSignal.timeout(20_000),
    redirect: "error",
  });
  if (!response.ok)
    throw new Error(`OpenAPI export returned HTTP ${response.status}.`);
  return canonicalDocument(await response.json());
}

async function filesUnder(directory, relative = "") {
  const result = [];
  for (const entry of await readdir(join(directory, relative), {
    withFileTypes: true,
  })) {
    const path = relative ? `${relative}/${entry.name}` : entry.name;
    if (entry.isDirectory())
      result.push(...(await filesUnder(directory, path)));
    else if (entry.isFile()) result.push(path);
    else throw new Error(`Unexpected generated entry ${path}`);
  }
  return result.sort();
}

async function readText(file) {
  return (await readFile(file, "utf8")).replace(/\r\n/g, "\n");
}

async function stageGeneration(workspace) {
  await cp(join(root, snapshot), join(workspace, snapshot));
  await cp(join(root, mutator), join(workspace, mutator));
  const run = spawnSync(
    process.execPath,
    [
      join(root, "node_modules/orval/dist/bin/orval.mjs"),
      "--config",
      join(root, "orval.config.mjs"),
    ],
    {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, EYM_ORVAL_WORKSPACE: workspace },
    },
  );
  if (run.error) throw run.error;
  if (run.status !== 0) throw new Error("Orval generation failed.");
  return join(workspace, generated);
}

async function checkGenerated(actual, expected) {
  const current = await filesUnder(actual);
  const rebuilt = await filesUnder(expected);
  if (JSON.stringify(current) !== JSON.stringify(rebuilt)) {
    throw new Error("Generated client file list drift. Run pnpm api:generate.");
  }
  for (const file of rebuilt) {
    if (
      (await readText(join(actual, file))) !==
      (await readText(join(expected, file)))
    ) {
      throw new Error(
        `Generated client content drift in ${file}. Run pnpm api:generate.`,
      );
    }
  }
  console.log(`Verified ${rebuilt.length} generated files.`);
}

async function run(command) {
  const baseUrl = process.env.EYM_API_BASE_URL;
  const documentPath = join(root, snapshot);
  if (command === "export") {
    await writeFile(documentPath, await fetchSnapshot(baseUrl));
    return;
  }
  if (command !== "generate" && command !== "check") {
    throw new Error("Expected the export, generate or check command.");
  }
  const captured = await readText(documentPath);
  if (captured !== canonicalDocument(JSON.parse(captured))) {
    throw new Error("OpenAPI snapshot is not canonical.");
  }
  if (command === "check" && baseUrl) {
    if (captured !== (await fetchSnapshot(baseUrl))) {
      throw new Error(
        "Development API snapshot drift. Run pnpm api:export against this revision.",
      );
    }
    console.log("Verified OpenAPI snapshot against the Development API.");
  }
  const workspace = await mkdtemp(join(tmpdir(), "eym-orval-"));
  const current = join(root, generated);
  try {
    const rebuilt = await stageGeneration(workspace);
    if (command === "check") {
      await checkGenerated(current, rebuilt);
    } else {
      await rm(current, { recursive: true, force: true });
      await cp(rebuilt, current, { recursive: true });
    }
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}

run(process.argv[2]).catch((error) => {
  console.error(
    error instanceof Error ? error.message : "OpenAPI verification failed.",
  );
  process.exitCode = 1;
});
