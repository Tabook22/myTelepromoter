import { defineConfig } from 'vite'
import {VitePWA} from 'vite-plugin-pwa'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
export default defineConfig({plugins:[react(),tailwind(),VitePWA({registerType:'autoUpdate',injectRegister:'script',manifest:{name:'PromptFlow Studio',short_name:'PromptFlow',background_color:'#0b0c0e',theme_color:'#0b0c0e',display:'standalone',icons:[{src:'/logo.svg',type:'image/svg+xml',sizes:'any'}]},workbox:{globPatterns:['**/*.{js,css,html,woff2,svg,webmanifest}'],navigateFallback:'/index.html',navigateFallbackDenylist:[/^\/api\//,/^\/ws\//,/^\/docs/],cleanupOutdatedCaches:true,skipWaiting:true,clientsClaim:true}})],server:{host:'127.0.0.1',proxy:{'/api':'http://127.0.0.1:8077','/ws':{target:'ws://127.0.0.1:8077',ws:true}}},build:{chunkSizeWarningLimit:1100}})
