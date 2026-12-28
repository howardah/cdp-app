import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import ui from "@nuxt/ui/vite";

// https://vitejs.dev/config/
export default defineConfig(async () => ({
  plugins: [vue(), ui({
    router: true,
    ui: {
      colors: {
        primary: "brand",
        warning: "meter",
        error: "red",
        neutral: "slate",
      },
      defaultVariants: {
        button: { size: "sm" },
      },
    },
  })],

  // Vite options tailored for Tauri development and only applied in `tauri dev` or `tauri build`
  //
  // 1. prevent vite from obscuring rust errors
  clearScreen: false,
  // The process manifests are large; JSON.parse loads them faster than object literals.
  json: { stringify: true },
  // 2. tauri expects a fixed port, fail if that port is not available
  server: {
    port: 1420,
    strictPort: true,
    watch: {
      // 3. tell vite to ignore watching `src-tauri`
      ignored: ["**/src-tauri/**"],
    },
  },
}));
