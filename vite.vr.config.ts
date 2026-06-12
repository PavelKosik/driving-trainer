import { defineConfig } from 'vite'
import basicSsl from '@vitejs/plugin-basic-ssl'

// Throwaway config that serves the WebXR VR spike (vr-spike/) over HTTPS.
// WebXR needs a secure context, so the Quest can't use plain http://<PC-IP>.
// Kept separate from the main app so the Street View key's http://localhost:5173
// referrer restriction stays valid. Run with:  npm run vr
export default defineConfig({
  root: 'vr-spike',
  plugins: [basicSsl()],
  server: {
    host: true, // expose on the LAN so the Quest 2 browser can reach it
    port: 5174,
  },
})
