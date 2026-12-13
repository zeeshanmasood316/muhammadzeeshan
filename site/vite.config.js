import { resolve } from 'node:path'
import { defineConfig } from 'vite'

export default defineConfig({
  appType: 'mpa',
  build: {
    rolldownOptions: {
      input: {
        profile: resolve(import.meta.dirname, 'index.html'),
        cinefest: resolve(import.meta.dirname, 'work/cinefest/index.html'),
        guddico: resolve(import.meta.dirname, 'work/guddico/index.html'),
      }
    }
  }
})
