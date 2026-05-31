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
    host: true,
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
  build: {
    // Ensure all output filenames are content-hashed so Vercel CDN and
    // the Android WebView HTTP cache can safely cache them for 1 year.
    // A new deploy = new hash = fresh fetch automatically.
    rollupOptions: {
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
    // Raise warning threshold — large chunks are expected in a feature-rich app
    chunkSizeWarningLimit: 800,
  },
})


