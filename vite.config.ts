import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['@noble/curves', '@noble/hashes'],
    alias: {
      '@noble/curves/bls12-381': path.resolve(__dirname, 'node_modules/@noble/curves/esm/bls12-381.js'),
      '@noble/curves/abstract/bls': path.resolve(__dirname, 'node_modules/@noble/curves/esm/abstract/bls.js'),
      '@noble/curves/abstract/utils': path.resolve(__dirname, 'node_modules/@noble/curves/esm/abstract/utils.js'),
      '@noble/hashes/sha256': path.resolve(__dirname, 'node_modules/@noble/hashes/esm/sha256.js'),
    }
  }
})
