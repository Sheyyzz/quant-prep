import { registerSW } from 'virtual:pwa-register'

/**
 * Installable PWA. The service worker precaches the app shell (and pdf.js wasm) so the app opens
 * offline; it never caches book PDFs. With `autoUpdate`, a new version activates on its own and the
 * page reloads once — a flag in sessionStorage lets us say so after the reload.
 */
export const UPDATED_KEY = 'quant-prep:ui:updated'

export function registerPWA() {
  if (!('serviceWorker' in navigator)) return
  const isUpdate = !!navigator.serviceWorker.controller
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!isUpdate) return
    try {
      sessionStorage.setItem(UPDATED_KEY, '1')
    } catch {
      /* ignore */
    }
  })
  registerSW({ immediate: true })
}
