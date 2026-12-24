import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { toast } from '../../public/assets/js/util.js'
import App from './App'
import { startConnect } from './connect'
import { followOtherTabs } from './engine'
import { startFeedback } from './feedback'
import './index.css'
// after App, so it wins over the engine's css
import './transitions.css'
import { t } from './i18n'
import { startJournal } from './journal'
import { startMulti } from './multi/engine-multi'
import { adoptEngineToast } from './lib/surface'
import { startTooltips } from './lib/tooltip'
import { startNews } from './news'
import { startProgressSync } from './progress-sync'
import { openNotification, startPush } from './push'
import { startRecap } from './recap'
import { startRouter } from './router'
import { startSession } from './session'
import { startSettingsSync } from './settings-sync'
import { applySiteDefaults } from './site-defaults'
import { startSources } from './sources'
import { startTheme } from './theme'
import { startWelcome } from './tour'
import { startRemote } from './tv/remote'
import { startUsage } from './usage'

applySiteDefaults()
startTheme()
startJournal()
adoptEngineToast()
startTooltips()
startRouter()
followOtherTabs()
startMulti()
startSettingsSync()
startProgressSync()
startSession()
startConnect()
startSources()
startUsage()
startPush()
startFeedback()
startNews()
startRecap()
startRemote()
startWelcome()

// installable. a stream notification opens its channel here (sw.js)
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'open') openNotification(e.data.url)
  })
}
// no context menu, except in fields, to paste
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof Element && e.target.closest('input, textarea'))) e.preventDefault()
})
// sign-in denied on Twitch without a popup: index.html leaves the note
try {
  if (sessionStorage.getItem('tu_login_cancelled')) {
    sessionStorage.removeItem('tu_login_cancelled')
    toast(t('login_cancelled'))
  }
} catch { /* no storage */ }

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
