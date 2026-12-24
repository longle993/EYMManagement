const methods = new Set([
  "get",
  "post",
  "put",
  "patch",
  "delete",
  "head",
  "options",
  "trace",
]);

export default function assignOperationIds(document) {
  const names = new Set();
  for (const [path, entries] of Object.entries(document.paths)) {
    for (const [method, operation] of Object.entries(entries)) {
      if (!methods.has(method)) continue;
      const pathName = path
        .replace(/\{([^}]+)\}/g, "by-$1")
        .replace(/[^a-z0-9-]+/gi, "-")
        .replace(/^-+|-+$/g, "");
      operation.operationId ??= `${method}-${pathName}`;
      const normalized = operation.operationId
        .replace(/[^a-z0-9]/gi, "")
        .toLowerCase();
      if (!normalized || names.has(normalized)) {
        throw new Error(
          `Ambiguous generated name for ${method.toUpperCase()} ${path}`,
        );
      }
      names.add(normalized);
    }
  }
  return document;
}
