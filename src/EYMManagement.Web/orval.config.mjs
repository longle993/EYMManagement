import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const workspace = process.env.EYM_ORVAL_WORKSPACE ?? root;

export default {
  eym: {
    input: {
      target: resolve(workspace, "openapi/v1.json"),
      override: {
        transformer: resolve(root, "scripts/openapi-operation-ids.mjs"),
      },
    },
    output: {
      target: resolve(workspace, "src/services/generated/eym.ts"),
      schemas: resolve(workspace, "src/services/generated/models"),
      mode: "tags-split",
      client: "axios-functions",
      override: {
        mutator: {
          path: resolve(workspace, "src/services/http.ts"),
          name: "request",
        },
      },
    },
  },
};
