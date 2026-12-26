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
import { startKick } from './kick-session'
import { startMulti } from './multi/engine-multi'
import { startKeeping, takeFirst } from './lib/keep'
import { adoptEngineToast } from './lib/surface'
import { startTooltips } from './lib/tooltip'
import { startAhead } from './ahead'
import { startMini } from './mini'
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
import { startWatchTime } from './watch-time'

applySiteDefaults()
startTheme()
startJournal()
adoptEngineToast()
startTooltips()
startKick()
startRouter()
startMini()
startKeeping()
takeFirst()
startAhead()
followOtherTabs()
startMulti()
startSettingsSync()
startProgressSync()
startWatchTime()
startSession()
startConnect()
startSources()
startUsage()
startPush()
startFeedback()
startNews()
startRecap()
startRemote()
void startWelcome()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {})
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'open') openNotification(e.data.url)
  })
}
// fields keep theirs, to paste
document.addEventListener('contextmenu', (e) => {
  if (!(e.target instanceof Element && e.target.closest('input, textarea'))) e.preventDefault()
})
// sign-in denied without a popup: index.html leaves this note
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
