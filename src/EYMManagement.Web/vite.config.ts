import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

function resolveApiProxyTarget(): string | undefined {
  const raw = process.env.EYM_API_BASE_URL?.trim();
  if (!raw) return undefined;
  const parsed = new URL(raw);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("EYM_API_BASE_URL must use http or https.");
  }
  return parsed.origin;
}

function accessApiProxyPlugin(): Plugin {
  return {
    name: "eym-access-api-proxy",
    config() {
      const apiTarget = resolveApiProxyTarget();
      if (!apiTarget) return {};
      return {
        server: {
          proxy: {
            "/api": {
              target: apiTarget,
              changeOrigin: true,
              followRedirects: false,
              selfHandleResponse: true,
              configure: (proxy) => {
                proxy.on("proxyRes", (proxyRes, _req, res) => {
                  const status = proxyRes.statusCode ?? 502;
                  if (status >= 300 && status < 400) {
                    proxyRes.resume();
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

                  const headers: Record<string, string | string[]> = {};
                  for (const [key, value] of Object.entries(proxyRes.headers)) {
                    if (value === undefined) continue;
                    headers[key] = value;
                  }
                  res.writeHead(status, headers);
                  proxyRes.pipe(res);
                });
                proxy.on("error", (_err, _req, res) => {
                  if ("writeHead" in res && !res.headersSent) {
                    res.writeHead(502, {
                      "Content-Type": "application/problem+json",
                      "Cache-Control": "no-store",
                    });
                    res.end(
                      JSON.stringify({
                        type: "about:blank",
                        title: "Bad Gateway",
                        status: 502,
                        code: "upstream_unavailable",
                      }),
                    );
                  }
                });
              },
            },
          },
        },
      };
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), accessApiProxyPlugin()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  build: { manifest: true },
});
