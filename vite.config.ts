import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // Core bundle (React, Framer Motion, Supabase) is ~540 kB / ~175 kB gzip; charts are split into the Insights chunk.
    chunkSizeWarningLimit: 600,
  },
})
