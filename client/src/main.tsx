import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './index.css'
// Después de App: su CSS va detrás del CSS del motor y gana en empates.
import './transitions.css'
import { adoptEngineToast } from './lib/surface'
import { startRouter } from './router'
import { startSession } from './session'

adoptEngineToast()
startRouter()
startSession()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
