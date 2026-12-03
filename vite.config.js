import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Base path './' ensures assets load correctly on GitHub Pages (both user & project pages)
export default defineConfig({
  plugins: [react()],
  base: './',
})
