import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSourceLocator } from "@metagptx/vite-plugin-source-locator";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [viteSourceLocator({
    prefix: "mgx",
  }), react()],
  // --- NEW CODE STARTS HERE ---
  server: {
    fs: {
      // Allow serving files from one level up to the project root
      allow: ['..'],
      // DENY serving files from the /server directory
      deny: ['.\\server', '\\server', '/server'],
    },
  },
  // --- NEW CODE ENDS HERE ---
})