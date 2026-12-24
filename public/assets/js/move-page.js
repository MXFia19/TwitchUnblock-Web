// ═══════════════════════════════════════════════════════════════════════════
//  move.html : l'autre bout du transfert entre les adresses du site (move.js).
//
//  Ouverte par le site de l'autre adresse officielle, dans une fenêtre :
//    ?mode=send&to=<adresse>&n=<jeton>     envoie les données d'ici à `to` ;
//    ?mode=receive&from=<adresse>&n=<jeton> reçoit celles de `from` et les
//                                           écrit ici.
//  Les messages ne partent que vers l'adresse annoncée, et postMessage ne les
//  remet que si la fenêtre qui nous a ouverts y est vraiment : une page tierce
//  qui ouvre celle-ci n'en reçoit rien. Reçus : seulement de cette adresse,
//  de cette fenêtre, avec ce jeton.
// ═══════════════════════════════════════════════════════════════════════════
import { NONCE_RE, apply, collect, partnerOk } from './move.js'

const TEXT = {
  fr: {
    waiting: 'Transfert de tes données…',
    sent: 'Données envoyées. Cette fenêtre va se fermer.',
    received: 'Données reçues. Cette fenêtre va se fermer.',
    bad: 'Cette page transfère tes données d’une adresse de TwitchUnblock à l’autre. Elle s’ouvre depuis le site.',
  },
  en: {
    waiting: 'Moving your data…',
    sent: 'Data sent. This window will close.',
    received: 'Data received. This window will close.',
    bad: 'This page moves your data from one TwitchUnblock address to the other. It opens from the website.',
  },
  es: {
    waiting: 'Transfiriendo tus datos…',
    sent: 'Datos enviados. Esta ventana se cerrará.',
    received: 'Datos recibidos. Esta ventana se cerrará.',
    bad: 'Esta página transfiere tus datos de una dirección de TwitchUnblock a la otra. Se abre desde el sitio.',
  },
  it: {
    waiting: 'Trasferimento dei tuoi dati…',
    sent: 'Dati inviati. Questa finestra si chiuderà.',
    received: 'Dati ricevuti. Questa finestra si chiuderà.',
    bad: 'Questa pagina trasferisce i tuoi dati da un indirizzo di TwitchUnblock all’altro. Si apre dal sito.',
  },
  ru: {
    waiting: 'Перенос твоих данных…',
    sent: 'Данные отправлены. Это окно закроется.',
    received: 'Данные получены. Это окно закроется.',
    bad: 'Эта страница переносит твои данные с одного адреса TwitchUnblock на другой. Она открывается с сайта.',
  },
  'zh-Hant': {
    waiting: '正在轉移你的資料…',
    sent: '資料已送出，這個視窗即將關閉。',
    received: '資料已收到，這個視窗即將關閉。',
    bad: '這個頁面會把你的資料從 TwitchUnblock 的一個網址轉到另一個，需要從網站開啟。',
  },
  ar: {
    waiting: 'جارٍ نقل بياناتك…',
    sent: 'تم إرسال البيانات. ستُغلق هذه النافذة.',
    received: 'تم استلام البيانات. ستُغلق هذه النافذة.',
    bad: 'تنقل هذه الصفحة بياناتك من أحد عنواني TwitchUnblock إلى الآخر. تُفتح من الموقع.',
  },
}

/** Langue du site si elle est rangée ici, sinon celle de l'appareil. */
function pickLang() {
  let saved = null
  try { saved = JSON.parse(localStorage.getItem('tu_prefs') || '{}')?.lang } catch {}
  for (const l of [saved, ...(navigator.languages || [navigator.language])]) {
    if (typeof l !== 'string') continue
    if (TEXT[l]) return l
    if (/^zh-(Hant|TW|HK|MO)/i.test(l)) return 'zh-Hant'
    const base = l.slice(0, 2).toLowerCase()
    if (TEXT[base] && base !== 'zh') return base
  }
  return 'en'
}
const T = TEXT[pickLang()]
document.documentElement.lang = pickLang()
const say = (key) => { document.getElementById('msg').textContent = T[key] }
const closeSoon = () => setTimeout(() => { try { window.close() } catch {} }, 1500)

const q = new URLSearchParams(location.search)
const mode = q.get('mode')
const n = q.get('n') || ''
const partner = q.get(mode === 'send' ? 'to' : 'from') || ''
const opener = window.opener

if (!opener || !NONCE_RE.test(n) || !['send', 'receive'].includes(mode) || !partnerOk(location.origin, partner)) {
  say('bad')
} else if (mode === 'send') {
  opener.postMessage({ tuMove: 1, n, kind: 'items', items: collect() }, partner)
  say('sent')
  closeSoon()
} else {
  window.addEventListener('message', (e) => {
    if (e.origin !== partner || e.source !== opener) return
    const d = e.data
    if (!d || d.tuMove !== 1 || d.n !== n || d.kind !== 'items') return
    try {
      const count = apply(d.items)
      opener.postMessage({ tuMove: 1, n, kind: 'done', count }, partner)
      say('received')
      closeSoon()
    } catch {
      opener.postMessage({ tuMove: 1, n, kind: 'error' }, partner)
      say('bad')
    }
  })
  opener.postMessage({ tuMove: 1, n, kind: 'ready' }, partner)
  say('waiting')
}
