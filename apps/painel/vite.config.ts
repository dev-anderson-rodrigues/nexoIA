import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
import { defaultClientConditions, defaultServerConditions } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react(), tailwind()],
  resolve: { conditions: ["source", ...defaultClientConditions] },
  ssr: { resolve: { conditions: ["source", ...defaultServerConditions] } },
  server: { port: 5174 },
  test: {
    environment: "jsdom",
    setupFiles: ["./test/preparar.ts"],
    css: false,
  },
});
