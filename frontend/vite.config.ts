import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      {
        find: "@",
        replacement: fileURLToPath(new URL("./src", import.meta.url)),
      },
      // shadcn/ui components import cn from "cn". Give them our version, which
      // knows the custom text sizes. Exact match, so "cn/config" still resolves.
      {
        find: /^cn$/,
        replacement: fileURLToPath(
          new URL("./src/lib/utils.ts", import.meta.url),
        ),
      },
    ],
  },
});
