import { transformAsync } from '@babel/core'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import electron from 'vite-plugin-electron/simple'

const preloadEntry = fileURLToPath(new URL('./electron/preload.ts', import.meta.url))
const srcAlias = fileURLToPath(new URL('./src', import.meta.url))

function decoratorsBabelPlugin(): Plugin {
  return {
    name: 'electron-main-babel-2023-11-decorators',
    enforce: 'pre',
    async transform(code, id) {
      if (id.includes('\0') || id.endsWith('.d.ts') || !/\.[cm]?tsx?$/.test(id)) {
        return null
      }

      const result = await transformAsync(code, {
        filename: id,
        babelrc: false,
        configFile: false,
        sourceMaps: false,
        plugins: [['@babel/plugin-proposal-decorators', { version: '2023-11' }]],
        presets: [['@babel/preset-typescript', { allowDeclareFields: true }]],
      })

      return result?.code ? { code: result.code } : null
    },
  }
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          plugins: [decoratorsBabelPlugin()],
          build: {
            target: 'node22',
            rollupOptions: {
              external: ['@ruixutong.manee/agent-framework', 'electron', 'playwright', 'zod'],
            },
          },
        },
      },
      preload: {
        input: preloadEntry,
        vite: {
          build: {
            rollupOptions: {
              output: {
                entryFileNames: 'preload.cjs',
                chunkFileNames: '[name].cjs',
              },
            },
          },
        },
      },
      renderer: process.env.NODE_ENV === 'test' ? undefined : {},
    }),
  ],
  resolve: {
    alias: {
      '@': srcAlias,
    },
  },
})
