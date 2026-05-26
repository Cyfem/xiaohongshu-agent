import { transformAsync } from '@babel/core'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

function decoratorsBabelPlugin(): Plugin {
  return {
    name: 'vitest-babel-2023-11-decorators',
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

export default defineConfig({
  plugins: [decoratorsBabelPlugin()],
  test: {
    include: ['tests/**/*.test.ts'],
  },
})
