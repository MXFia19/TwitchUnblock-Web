import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { toast } from '../../public/assets/js/util.js'
import App from './App'
import './index.css'
// Después de App: su CSS va detrás del CSS del motor y gana en empates.
import './transitions.css'
import { t } from './i18n'
import { adoptEngineToast } from './lib/surface'
import { startTooltips } from './lib/tooltip'
import { navigate, startRouter } from './router'
import { startSession } from './session'

adoptEngineToast()
startTooltips()
startRouter()
startSession()

// Instalable como app; la notificación de un directo abre su canal aquí (sw.js).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'open') navigate(e.data.url)
  })
}
// Sin menú del clic derecho, como una app; en los campos sí, para pegar.
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof Element && e.target.closest('input, textarea'))) e.preventDefault()
})
// Permiso negado en Twitch, sin ventana emergente: lo anota index.html.
try {
  if (sessionStorage.getItem('tu_login_cancelled')) {
    sessionStorage.removeItem('tu_login_cancelled')
    toast(t('login_cancelled'))
  }
} catch { /* sin almacenamiento */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
