import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  server: {
    watch: {
      // Exclude native build dirs from the file watcher — prevents the
      // "UNKNOWN: scandir android/capacitor-cordova-android-plugins" crash
      ignored: [
        "**/android/**",
        "**/dist/**",
        "**/node_modules/**",
      ],
    },
  },
})

