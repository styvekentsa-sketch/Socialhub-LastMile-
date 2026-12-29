import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    strictPort: true,
  },
  build: {
    // Le plus gros chunk est la scene 3D (three.js, ~640 kB min / ~165 kB gzip), chargee a la demande
    // uniquement sur /vitrine : elle n'alourdit ni l'accueil, ni le catalogue, ni le suivi.
    chunkSizeWarningLimit: 700,
  },
})
