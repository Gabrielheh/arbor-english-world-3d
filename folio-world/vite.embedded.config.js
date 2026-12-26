import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import wasm from 'vite-plugin-wasm'
import { nodePolyfills } from 'vite-plugin-node-polyfills'

const here = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(here, '..')

export default defineConfig({
    root: path.join(here, 'sources'),
    envDir: here,
    publicDir: path.join(here, 'static'),
    base: '/world/',
    define: {
        'import.meta.env.VITE_GAME_PUBLIC': JSON.stringify(true),
        'import.meta.env.VITE_MUSIC': JSON.stringify(true),
        'import.meta.env.VITE_SERVER_URL': 'undefined',
        'import.meta.env.VITE_ANALYTICS_TAG': JSON.stringify(''),
        'import.meta.env.VITE_COMPRESSED': JSON.stringify(true),
        'import.meta.env.VITE_PLAYER_SPAWN': JSON.stringify('landing'),
    },
    plugins: [wasm(), nodePolyfills()],
    build: {
        outDir: path.join(projectRoot, 'public', 'world'),
        emptyOutDir: true,
        sourcemap: false,
        target: 'es2022',
    },
})
