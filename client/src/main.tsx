import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
// Después de App: su CSS va detrás del CSS del motor y gana en empates.
import './transitions.css'
import { adoptEngineToast } from './lib/surface'
import { navigate, startRouter } from './router'
import { startSession } from './session'

adoptEngineToast()
startRouter()
startSession()

// Instalable como app; la notificación de un directo abre su canal aquí (sw.js).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'open') navigate(e.data.url)
  })
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
