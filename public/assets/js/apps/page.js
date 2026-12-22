// ═══════════════════════════════════════════════════════════════════════
//  Page des apps (/apps, apps.html) : ce que fait TwitchUnblock, et
//  comment l'installer sur chaque appareil. Textes dans texts.js ; ici
//  les adresses, les boutons de chaque étape et l'appareil choisi d'office ;
//  le téléphone à toucher (le tour de l'app) est dans phone.js.
// ═══════════════════════════════════════════════════════════════════════
import { TEXTS, LANGS, CHIPS } from './texts.js'
import { tourSection, mountTour } from './phone.js'

const GH = 'https://github.com/TwitchUnblock'
const RAW = 'https://raw.githubusercontent.com/TwitchUnblock'
const SRC_IOS = `${RAW}/TwitchUnblock/master/apps.json`
const SRC_TV = `${RAW}/TwitchUnblock/master/apps-tv-stable.json`
const SRC_LG = `${RAW}/TwitchUnblock-Web/webos-repo/apps.json`
const IPA = `${GH}/TwitchUnblock/releases/latest/download/TwitchUnblock.ipa`
const LINKS = {
  addSource: `https://altdirect.app/?url=${SRC_IOS}`,
  ipa: IPA,
  apk: `${GH}/TwitchUnblock-Android/releases/latest`,
  webosbrew: 'https://www.webosbrew.org/',
  lgReleases: `${GH}/TwitchUnblock-Web/releases?q=webos`,
  playcover: 'https://playcover.io',
  openSite: '/',
  firefox: 'https://addons.mozilla.org/firefox/addon/twitchunblock-connect/',
  chrome: `${GH}/TwitchUnblock-Web/releases/latest`,
}
const FOOT_LINKS = {
  discord: 'https://discord.gg/cEsMRdxsVq',
  kofi: 'https://ko-fi.com/mxfia19',
  codeIos: `${GH}/TwitchUnblock`,
  codeAndroid: `${GH}/TwitchUnblock-Android`,
  codeWeb: `${GH}/TwitchUnblock-Web`,
}

/**
 * Les appareils, dans l'ordre des onglets. `steps` : les boutons de chaque
 * étape (même nombre d'étapes que dans texts.js) ; `extra` : ceux des
 * paragraphes sous les étapes. { link } ouvre une adresse, { copy } montre
 * une adresse à copier (source à ajouter dans une app).
 */
const DEVICES = [
  { id: 'ios', icon: 'phone', steps: [[], [{ link: 'addSource', primary: true }, { copy: SRC_IOS }], []], extra: [[{ link: 'ipa' }], []] },
  { id: 'android', icon: 'phone', steps: [[{ link: 'apk', primary: true }], []], extra: [[], []] },
  { id: 'atv', icon: 'tv', test: true, steps: [[], [{ copy: SRC_TV }], []], extra: [[]] },
  { id: 'lg', icon: 'tv', steps: [[{ link: 'webosbrew' }], [{ copy: SRC_LG }], []], extra: [[{ link: 'lgReleases' }]] },
  { id: 'mac', icon: 'laptop', steps: [[{ link: 'playcover' }], [{ link: 'ipa', primary: true }], []], extra: [[]] },
  { id: 'web', icon: 'globe', steps: [[{ link: 'openSite', primary: true }], [], [{ link: 'firefox' }, { link: 'chrome' }]], extra: [[]] },
]

const ICONS = {
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  tv: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
  laptop: '<rect x="4.5" y="4.5" width="15" height="11" rx="1.5"/><path d="M2 19.5h20"/>',
  globe: '<circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c2.6 2.6 3.8 6 3.8 9.5s-1.2 6.9-3.8 9.5c-2.6-2.6-3.8-6-3.8-9.5S9.4 5.1 12 2.5z"/>',
  copy: '<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5V5a1.5 1.5 0 0 0-1.5-1.5H5A1.5 1.5 0 0 0 3.5 5v9A1.5 1.5 0 0 0 5 15.5h3.5"/>',
  out: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
}
const icon = (name, size = 20) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`
const LOGO = 'data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%278%27 fill=%27%239146ff%27/%3E%3Cpath d=%27M9 7h16v10l-4 4h-4l-3 3v-3h-5z%27 fill=%27none%27 stroke=%27white%27 stroke-width=%272%27 stroke-linejoin=%27round%27/%3E%3Cpath d=%27M15 11v4m5-4v4%27 stroke=%27white%27 stroke-width=%272%27 stroke-linecap=%27round%27/%3E%3C/svg%3E'

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
/** **gras** dans les textes : le seul balisage permis. */
const rich = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')

/** Langue : ?lang=, sinon celle du site (tu_prefs.lang), sinon l'appareil. */
function pickLang() {
  const norm = (l) => {
    const c = String(l || '').toLowerCase()
    if (c.startsWith('zh')) return 'zh-Hant'
    return LANGS.find((x) => x === c.slice(0, 2)) ?? null
  }
  const q = norm(new URLSearchParams(location.search).get('lang'))
  if (q) return q
  try {
    const l = JSON.parse(localStorage.getItem('tu_prefs') || '{}').lang
    if (TEXTS[l]) return l
  } catch {}
  for (const l of navigator.languages ?? [navigator.language]) {
    const c = norm(l)
    if (c) return c
  }
  return 'en'
}

/** Appareil d'office : celui du lien (#ios…), sinon celui qui ouvre la page. */
function pickDevice() {
  const h = location.hash.slice(1)
  if (DEVICES.some((d) => d.id === h)) return h
  const ua = navigator.userAgent
  if (/Web0S|webOS|NetCast/i.test(ua)) return 'lg'
  if (/Android/i.test(ua)) return 'android'
  if (/AppleTV/i.test(ua)) return 'atv'
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios'
  return 'web'
}

let lang = pickLang()
let device = pickDevice()
let T = TEXTS[lang]

function action(a) {
  if (a.copy) {
    return `<div class="src"><code>${esc(a.copy)}</code><button class="btn" type="button" data-copy="${esc(a.copy)}">${icon('copy', 16)}${esc(T.copy)}</button></div>`
  }
  const href = LINKS[a.link]
  const ext = /^https?:/.test(href)
  return `<a class="btn${a.primary ? ' primary' : ''}" href="${esc(href)}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(T.act[a.link])}${ext ? icon('out', 16) : ''}</a>`
}
const actions = (list) => (list?.length ? `<div class="actions">${list.map(action).join('')}</div>` : '')

function panel() {
  const d = DEVICES.find((x) => x.id === device)
  const p = T.devices[d.id]
  const steps = p.steps.map((s, i) => `<li><p>${rich(s)}</p>${actions(d.steps[i])}</li>`).join('')
  const extra = (p.extra ?? []).map((s, i) => `<div><p>${rich(s)}</p>${actions(d.extra[i])}</div>`).join('')
  return `<div class="panel-body">
    <div class="panel-head"><h3>${esc(p.name)}</h3>${d.test ? `<span class="tag">${esc(T.test)}</span>` : ''}<span class="req">${esc(p.req)}</span></div>
    ${p.intro ? `<p class="intro">${rich(p.intro)}</p>` : ''}
    <ol class="steps">${steps}</ol>
    ${extra ? `<div class="extra">${extra}</div>` : ''}
  </div>`
}

function features() {
  return T.groups.map((g, gi) => `<section class="group">
      <h3>${esc(g.title)}</h3>
      <dl class="items">${g.items.map(([lead, body], ii) => {
        const chips = CHIPS[gi]?.[ii]
        return `<div class="item"><dt>${esc(lead)}</dt><dd>${rich(body)}${chips ? `<span class="chips">${chips.map((c) => `<span class="chip">${esc(T.chip[c])}</span>`).join('')}</span>` : ''}</dd></div>`
      }).join('')}</dl>
    </section>`).join('')
}

function render() {
  T = TEXTS[lang]
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
  document.title = T.title
  document.querySelector('meta[name="description"]')?.setAttribute('content', T.desc)
  const f = T.foot
  document.getElementById('app').innerHTML = `
  <header class="wrap top">
    <a class="brand" href="/"><img src="${LOGO}" alt=""><span>Twitch<b>Unblock</b></span></a>
    <div class="top-end">
      <select class="lang" aria-label="${esc(T.lang)}">${LANGS.map((l) => `<option value="${l}"${l === lang ? ' selected' : ''}>${esc(TEXTS[l].langName)}</option>`).join('')}</select>
      <a class="btn" href="/">${icon('globe', 18)}<span>${esc(T.openSite)}</span></a>
    </div>
  </header>
  <main class="wrap">
    <section class="hero">
      <h1>${esc(T.h1)}</h1>
      <p class="lede">${rich(T.lede)}</p>
      <div class="install">
        <h2 id="install-title">${esc(T.installTitle)}</h2>
        <div class="devices" role="tablist" aria-labelledby="install-title">${DEVICES.map((d) => {
          const p = T.devices[d.id]
          return `<button class="device" type="button" role="tab" id="tab-${d.id}" aria-controls="panel" aria-selected="${d.id === device}" tabindex="${d.id === device ? 0 : -1}" data-device="${d.id}">${icon(d.icon)}<span>${esc(p.name)}<small>${esc(p.short)}</small></span></button>`
        }).join('')}</div>
        <div class="panel" id="panel" role="tabpanel" aria-labelledby="tab-${device}">${panel()}</div>
      </div>
    </section>
    ${tourSection(lang, T.langName)}
    <section class="features" aria-labelledby="features-title">
      <h2 id="features-title">${esc(T.featuresTitle)}</h2>
      <p>${rich(T.featuresLede)}</p>
      ${features()}
    </section>
  </main>
  <footer class="wrap foot">
    <p>${rich(f.me)}</p>
    <p>${rich(f.notTwitch)}</p>
    <nav aria-label="${esc(f.links)}">
      <a href="${FOOT_LINKS.discord}" target="_blank" rel="noopener">Discord</a>
      <a href="${FOOT_LINKS.kofi}" target="_blank" rel="noopener">Ko-fi</a>
      <a href="${FOOT_LINKS.codeIos}" target="_blank" rel="noopener">${esc(f.codeIos)}</a>
      <a href="${FOOT_LINKS.codeAndroid}" target="_blank" rel="noopener">${esc(f.codeAndroid)}</a>
      <a href="${FOOT_LINKS.codeWeb}" target="_blank" rel="noopener">${esc(f.codeWeb)}</a>
    </nav>
  </footer>
  <div class="toast" role="status" aria-live="polite"></div>`
  mountTour()
}

function choose(id, focus) {
  if (id === device) return
  device = id
  history.replaceState(null, '', `${location.pathname}${location.search}#${id}`)
  for (const b of document.querySelectorAll('.device')) {
    const on = b.dataset.device === id
    b.setAttribute('aria-selected', String(on))
    b.tabIndex = on ? 0 : -1
    if (on && focus) b.focus()
  }
  const el = document.getElementById('panel')
  el.setAttribute('aria-labelledby', `tab-${id}`)
  el.innerHTML = panel()
}

let toastTimer = 0
function toast(msg) {
  const el = document.querySelector('.toast')
  if (!el) return
  el.textContent = msg
  el.classList.add('on')
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => el.classList.remove('on'), 2200)
}

document.addEventListener('click', async (e) => {
  const tab = e.target.closest('.device')
  if (tab) return choose(tab.dataset.device)
  const copy = e.target.closest('[data-copy]')
  if (copy) {
    try {
      await navigator.clipboard.writeText(copy.dataset.copy)
      toast(T.copied)
    } catch {
      // Pas de presse-papiers : l'adresse est sélectionnée pour un copier à la main.
      const code = copy.parentElement.querySelector('code')
      const r = document.createRange()
      r.selectNodeContents(code)
      getSelection().removeAllRanges()
      getSelection().addRange(r)
      toast(T.copyFail)
    }
  }
})

// Flèches dans la liste des appareils (onglets ARIA).
document.addEventListener('keydown', (e) => {
  const tab = e.target.closest?.('.device')
  if (!tab) return
  const ids = DEVICES.map((d) => d.id)
  const rtl = document.documentElement.dir === 'rtl'
  const step = { ArrowDown: 1, ArrowRight: rtl ? -1 : 1, ArrowUp: -1, ArrowLeft: rtl ? 1 : -1 }[e.key]
  let next = null
  if (step) next = ids[(ids.indexOf(tab.dataset.device) + step + ids.length) % ids.length]
  else if (e.key === 'Home') next = ids[0]
  else if (e.key === 'End') next = ids[ids.length - 1]
  if (!next) return
  e.preventDefault()
  choose(next, true)
})

document.addEventListener('change', (e) => {
  if (!e.target.matches('.lang')) return
  lang = e.target.value
  const u = new URL(location.href)
  u.searchParams.set('lang', lang)
  history.replaceState(null, '', u)
  render()
  document.querySelector('.lang')?.focus()
})

window.addEventListener('hashchange', () => {
  const h = location.hash.slice(1)
  if (DEVICES.some((d) => d.id === h)) choose(h)
})

render()
