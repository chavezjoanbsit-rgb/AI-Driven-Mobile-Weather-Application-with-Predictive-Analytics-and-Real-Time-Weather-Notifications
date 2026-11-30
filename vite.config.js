import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// base './' so the built files load correctly inside the Android WebView
export default defineConfig({
  base: './',
  plugins: [react()],
})
