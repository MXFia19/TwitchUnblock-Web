// ═══════════════════════════════════════════════════════════════════════
//  Téléphone de la page des apps : une maquette de l'app à toucher
//  (accueil, un live et son chat, la page d'une chaîne, Découvrir,
//  Recherche, Mes VODs, Réglages), dessinée en HTML et CSS
//  (assets/apps-tour.css). Chaînes, titres et messages inventés ; textes
//  dans tour-texts.js. Les étapes à côté allument ce dont elles parlent.
//  Rien ici ne touche au DOM avant mountTour() : tools/apps-check.mjs
//  importe ce fichier sous Node.
// ═══════════════════════════════════════════════════════════════════════
import { TOUR } from './tour-texts.js'

/** Chaînes inventées : teinte des images, spectateurs, titre et catégorie (index dans les textes). */
const CH = [
  { name: 'LunaPixel', hue: 258, viewers: 12400, t: 0, c: 0, art: 0 },
  { name: 'kaori_draws', hue: 18, viewers: 3180, t: 1, c: 1, art: 1 },
  { name: 'RallyeNord', hue: 200, viewers: 8920, t: 2, c: 2, art: 2 },
  { name: 'cafe_lofi', hue: 160, viewers: 1530, t: 3, c: 3, art: 3 },
  { name: 'Quentix', hue: 320, viewers: 640, t: 4, c: 5, art: 4 },
]
const TOP = [0, 2, 1, 3, 4]
const QUALITIES = ['1440p60', '1080p60', '720p60', '480p', '360p']
const ACCENTS = ['9146ff', '2f7cf6', '10b981', 'ec4899', 'f97316', 'e5484d', '06b6d4']
const TABS = ['home', 'discover', 'search', 'vods']
const DURS = ['3:40:00', '2:12:31', '5:03:48']

/** Les étapes du tour, dans l'ordre de `stops` des textes. */
export const STOPS = ['home', 'live', 'chat', 'channel', 'discover', 'search', 'vods', 'settings']
/** Ce que chaque étape allume (data-spot), dans l'ordre de `spots` des textes. */
export const STOP_SPOTS = {
  home: ['resume', 'followed', 'top', 'avatar'],
  live: ['quality', 'source', 'pip', 'follow'],
  chat: ['msgs', 'prediction', 'points', 'input'],
  channel: ['preview', 'bell', 'vodlist', 'dl'],
  discover: ['disctabs', 'card', 'discnav'],
  search: ['field', 'results', 'cats'],
  vods: ['downloads', 'history'],
  settings: ['order', 'accent', 'notif', 'account'],
}
/** L'écran d'une étape, avec ce qu'il y a dessous pour « Retour ». */
const STOP_SCREENS = { home: ['home'], live: ['home', 'player'], chat: ['home', 'player'], channel: ['home', 'channel'], discover: ['discover'], search: ['search'], vods: ['vods'], settings: ['home', 'settings'] }
const SCREEN_STOP = { home: 'home', player: 'live', channel: 'channel', discover: 'discover', search: 'search', vods: 'vods', settings: 'settings' }

const S = {
  stack: [{ s: 'home' }], stop: 'home', lit: null, sheet: null,
  q: 0, src: 0, order: [0, 1, 2], acc: 0, notif: true, muted: true, pip: null,
  followed: new Set([0, 1, 3]), vote: null, mine: [], points: 2450,
  dls: new Map([['0-1', 100], ['3-2', 62]]),
  disc: 0, discTab: 0, chanTab: 0, query: '',
}
/** Ce qu'il faut afficher pour qu'un endroit allumé soit à l'écran. */
const PREP = {
  results: () => { if (!S.query.trim()) S.query = 'pix' },
  cats: () => { S.query = '' },
  vodlist: () => { S.chanTab = 0 },
  dl: () => { S.chanTab = 0 },
  card: () => { if (S.discTab === 1 && !S.followed.size) S.discTab = 0 },
}

let P = TOUR.en
let lang = 'en'
let langName = ''
let bound = false

// Images des chaînes (viewBox 160 × 90), posées sur un dégradé de leur teinte.
const ART = [
  '<circle cx="122" cy="24" r="10" fill="#fff" opacity=".85"/><path d="M0 90 36 50l22 20 30-34 38 40 34-26v40z" fill="#000" opacity=".3"/><path d="M0 90l30-18 28 12 38-22 64 26v2z" fill="#000" opacity=".45"/>',
  '<path d="M6 90V54h18v36zm22 0V38h22v52zm26 0V60h16v30zm20 0V30h24v60zm28 0V48h18v42zm22 0V64h18v26z" fill="#000" opacity=".45"/><g fill="#ffd98a" opacity=".85"><rect x="34" y="46" width="3" height="3"/><rect x="42" y="56" width="3" height="3"/><rect x="80" y="40" width="3" height="3"/><rect x="88" y="52" width="3" height="3"/><rect x="80" y="64" width="3" height="3"/><rect x="108" y="58" width="3" height="3"/></g><circle cx="132" cy="20" r="6" fill="#fff" opacity=".7"/>',
  '<path d="M0 60c40-8 70 6 100-4s50-10 60-6v40H0z" fill="#fff" opacity=".8"/><path d="M50 90c14-16 36-24 70-30" stroke="#000" stroke-opacity=".3" stroke-width="7" fill="none"/><g fill="#fff" opacity=".8"><circle cx="20" cy="18" r="1.5"/><circle cx="48" cy="30" r="1.2"/><circle cx="90" cy="14" r="1.5"/><circle cx="130" cy="28" r="1.2"/><circle cx="70" cy="40" r="1"/></g>',
  '<rect x="46" y="12" width="68" height="48" rx="4" fill="#000" opacity=".28"/><path d="M80 12v48M46 36h68" stroke="#fff" stroke-opacity=".25" stroke-width="2"/><path d="M56 18l-3 8M72 28l-3 8M96 20l-3 8M106 40l-3 8M62 44l-3 8" stroke="#fff" stroke-opacity=".4" stroke-width="1.2"/><path d="M24 90V72h112v18z" fill="#000" opacity=".4"/><rect x="58" y="62" width="12" height="10" rx="2" fill="#fff" opacity=".65"/>',
  '<g fill="#fff"><rect x="24" y="52" width="12" height="12" opacity=".5"/><rect x="36" y="40" width="12" height="12" opacity=".35"/><rect x="36" y="64" width="12" height="12" opacity=".6"/><rect x="100" y="28" width="12" height="12" opacity=".45"/><rect x="112" y="40" width="12" height="12" opacity=".3"/><rect x="124" y="28" width="12" height="12" opacity=".55"/></g><path d="M0 76h160v14H0z" fill="#000" opacity=".35"/>',
]
const EMOTE = '<svg class="ph-emote" viewBox="0 0 18 18" aria-hidden="true"><rect width="18" height="18" rx="5" fill="#f5c542"/><circle cx="6" cy="7.5" r="1.6" fill="#2b2b2b"/><circle cx="12" cy="7.5" r="1.6" fill="#2b2b2b"/><path d="M5 11.2c2 2.6 6 2.6 8 0" stroke="#2b2b2b" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>'
const BELL = 'M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z'
const PI = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  home: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M9 21h6M10.5 8.5v5l4-2.5z"/>',
  discover: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M3.5 6v12M20.5 6v12"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  vods: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 4v4h4M12 8v4l3 2"/>',
  user: '<circle cx="12" cy="9" r="3.5"/><path d="M5.5 19.5a6.5 6.5 0 0 1 13 0"/>',
  bell: `<path d="${BELL}"/><path d="M10 20.5h4"/>`,
  bellOn: `<path d="${BELL}" fill="currentColor"/><path d="M10 20.5h4"/>`,
  dl: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  pip: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="12" width="6" height="4" rx="1" fill="currentColor"/>',
  muted: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
  chest: '<rect x="4" y="9" width="16" height="10" rx="1.5"/><path d="M4 13h16M6 9V7.5A2.5 2.5 0 0 1 8.5 5h7A2.5 2.5 0 0 1 18 7.5V9M12 12v3"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  send: '<path d="M4 12l16-8-6 16-2.5-6.5z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
}
const pi = (n, s = 16) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[n]}</svg>`

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const nf = (o) => new Intl.NumberFormat(lang, o)
const compact = (n) => nf({ notation: 'compact', maximumFractionDigits: 1 }).format(n)
const sub = (s, k, v) => s.replace(`{${k}}`, v)
const top = () => S.stack[S.stack.length - 1]

const thumb = (i, extra = '') => `<span class="ph-art" style="--h:${CH[i].hue}"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[CH[i].art]}</svg>${extra}</span>`
const avatar = (i, size) => `<span class="ph-av" style="--h:${CH[i].hue};--s:${size}px" aria-hidden="true">${esc(CH[i].name[0].toUpperCase())}</span>`
const live = () => `<span class="ph-live">${esc(P.ui.live)}</span>`
const viewersText = (i) => sub(P.ui.viewers, 'n', compact(CH[i].viewers))
const badges = (i) => `<span class="ph-badges">${live()}<span class="ph-viewers">${esc(viewersText(i))}</span></span>`
const muteBtn = () => `<button class="ph-icon ph-mute" type="button" data-mute aria-label="${esc(P.ui.sound)}" aria-pressed="${!S.muted}">${pi(S.muted ? 'muted' : 'sound', 15)}</button>`
const head = (title) => `<div class="ph-head"><b class="ph-title">${esc(title)}</b><button class="ph-me" type="button" data-go="settings" data-spot="avatar" aria-label="${esc(P.ui.settings)}">${pi('user', 18)}</button></div>`
const bar = (title) => `<div class="ph-bar"><button class="ph-icon ph-back" type="button" data-back aria-label="${esc(P.back)}">${pi('back', 20)}</button><b>${esc(title)}</b></div>`
const seg = (labels, attr, cur, extra = '') => `<div class="ph-seg"${extra} role="tablist">${labels.map((n, k) => `<button type="button" role="tab" ${attr}="${k}" aria-selected="${k === cur}">${esc(n)}</button>`).join('')}</div>`

function card(i, small) {
  const c = CH[i]
  return `<div class="ph-card${small ? ' sm' : ''}">
    <button class="ph-thumbbtn" type="button" data-go="player" data-ch="${i}" aria-label="${esc(c.name)}, ${esc(P.titles[c.t])}">${thumb(i, badges(i))}</button>
    <div class="ph-cardinfo"><button class="ph-avbtn" type="button" data-go="channel" data-ch="${i}" aria-label="${esc(c.name)}">${avatar(i, small ? 24 : 30)}</button><span class="ph-meta"><b>${esc(P.titles[c.t])}</b><small>${esc(c.name)} · ${esc(P.cats[c.c])}</small></span></div>
  </div>`
}

/** Une VOD en ligne (accueil, page d'une chaîne, Mes VODs) : vignette, titre, détail. */
const vodRow = (i, title, detail, thumbExtra = '') =>
  `<button class="ph-rowmain" type="button" data-go="player" data-ch="${i}" data-vod="1">${thumb(i, thumbExtra)}<span class="ph-meta"><b>${esc(title)}</b><small>${detail}</small></span></button>`
const progress = (p) => `<span class="ph-prog"><i style="width:${p}%"></i></span>`

function results() {
  const q = S.query.trim().toLocaleLowerCase(lang)
  if (!q) {
    return `<h4>${esc(P.ui.categories)}</h4><div class="ph-cats" data-spot="cats">${P.cats.map((n, k) => `<button class="ph-cat" type="button" data-cat="${k}" style="--h:${(k * 55 + 250) % 360}">${esc(n)}</button>`).join('')}</div>`
  }
  const has = (s) => s.toLocaleLowerCase(lang).includes(q)
  const found = CH.map((_, i) => i).filter((i) => has(CH[i].name) || has(P.cats[CH[i].c]))
  if (!found.length) return `<p class="ph-empty">${esc(P.ui.noResult)}</p>`
  return `<div data-spot="results">${found.map((i) => `<button class="ph-rowmain ph-chrow" type="button" data-go="channel" data-ch="${i}">${avatar(i, 36)}<span class="ph-meta"><b>${esc(CH[i].name)}</b><small>${live()} ${esc(P.cats[CH[i].c])} · ${esc(viewersText(i))}</small></span></button>`).join('')}</div>`
}

const SCREENS = {
  home() {
    const fol = [...S.followed]
    return `${head(P.ui.tabs[0])}<div class="ph-scroll">
      <section class="ph-sec" data-spot="resume"><h4>${esc(P.ui.resume)}</h4>${vodRow(2, P.vods[0], esc(CH[2].name), progress(62))}</section>
      <section class="ph-sec" data-spot="followed"><h4>${esc(P.ui.followed)}</h4>${fol.length ? fol.map((i) => card(i)).join('') : `<p class="ph-empty">${esc(P.ui.noFollowed)}</p>`}</section>
      <section class="ph-sec" data-spot="top"><h4>${esc(P.ui.top)}</h4><div class="ph-hscroll">${TOP.map((i) => card(i, true)).join('')}</div></section>
    </div>`
  },

  player() {
    const t = top()
    const i = t.ch ?? 0
    const c = CH[i]
    const vod = !!t.vod
    const on = S.followed.has(i)
    const msgs = [...P.chat, ...S.mine.map((m) => [P.ui.you, m])].map(([u, m], k) =>
      `<p>${k % 3 === 0 ? '<i class="ph-badge" aria-hidden="true"></i>' : ''}<b style="color:hsl(${(k * 67 + 20) % 360} 75% 72%)">${esc(u)}</b> ${esc(m).replace(/\[e\]/g, EMOTE)}</p>`).join('')
    const srcName = P.ui.sources[S.src]
    return `<div class="ph-video">${thumb(i)}
      <button class="ph-icon ph-back ph-onvideo" type="button" data-back aria-label="${esc(P.back)}">${pi('back', 18)}</button>
      <div class="ph-vtop">
        <button class="ph-chip" type="button" data-sheet="quality" data-spot="quality" aria-label="${esc(P.ui.quality)}, ${QUALITIES[S.q]}">${QUALITIES[S.q]}${pi('down', 12)}</button>
        <button class="ph-chip" type="button" data-sheet="source" data-spot="source" aria-label="${esc(P.ui.source)}, ${esc(srcName)}">${esc(srcName)}${pi('down', 12)}</button>
        <button class="ph-icon ph-pip" type="button" data-pip data-spot="pip" aria-label="${esc(P.ui.pip)}" aria-pressed="${S.pip != null}">${pi('pip', 15)}</button>
      </div>
      ${vod
        ? '<div class="ph-seek"><span>1:02:14</span><span class="ph-track"><i style="width:28%"></i><s style="left:52%;width:9%"></s></span><span>3:40:00</span></div>'
        : `<span class="ph-vbottom">${badges(i)}</span>`}
    </div>
    <div class="ph-info"><button class="ph-avbtn" type="button" data-go="channel" data-ch="${i}" aria-label="${esc(c.name)}">${avatar(i, 34)}</button><span class="ph-meta"><b>${esc(vod ? P.vods[0] : P.titles[c.t])}</b><small>${esc(c.name)} · ${esc(P.cats[c.c])}</small></span><button class="ph-follow${on ? ' on' : ''}" type="button" data-follow="${i}" data-spot="follow" aria-pressed="${on}">${esc(on ? P.ui.unfollow : P.ui.follow)}</button></div>
    <div class="ph-chat">
      <div class="ph-chathead">${esc(vod ? P.ui.replay : P.ui.chat)}</div>
      ${vod ? '' : `<div class="ph-pred" data-spot="prediction"><small>${esc(P.ui.pred)}</small><b>${esc(P.ui.predQ)}</b><span class="ph-predbtns">${[P.ui.yes, P.ui.no].map((n, k) => `<button type="button" data-vote="${k}" aria-pressed="${S.vote === k}">${esc(n)} <em>${nf({ style: 'percent' }).format(k ? 0.38 : 0.62)}</em></button>`).join('')}</span></div>`}
      <div class="ph-msgs" data-spot="msgs">${msgs}</div>
      <div class="ph-input"><input type="text" data-say data-spot="input" maxlength="60" placeholder="${esc(P.ui.say)}" aria-label="${esc(P.ui.say)}" autocomplete="off"><button class="ph-icon ph-send" type="button" data-send aria-label="${esc(P.ui.send)}">${pi('send', 16)}</button><span class="ph-points" data-spot="points" title="${esc(P.ui.points)}">${pi('chest', 14)}${esc(nf().format(S.points))}</span></div>
    </div>`
  },

  channel() {
    const i = top().ch ?? 0
    const c = CH[i]
    const on = S.followed.has(i)
    let list
    if (S.chanTab === 0) {
      list = P.vods.map((v, k) => {
        const got = S.dls.has(`${i}-${k}`)
        return `<div class="ph-row">${vodRow(i, v, esc(c.name), `<span class="ph-dur">${DURS[k]}</span>`)}<button class="ph-icon" type="button" data-dl="${k}"${k === 0 ? ' data-spot="dl"' : ''} aria-label="${esc(P.ui.download)}" aria-pressed="${got}">${pi(got ? 'check' : 'dl', 17)}</button></div>`
      }).join('')
    } else if (S.chanTab === 1) {
      list = P.clips.map((v, k) => `<div class="ph-row">${vodRow(i, v, esc(c.name), `<span class="ph-dur">${k ? '0:45' : '0:30'}</span>`)}</div>`).join('')
    } else {
      const now = new Date()
      const day = new Intl.DateTimeFormat(lang, { weekday: 'long' })
      const time = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' })
      list = [1, 2, 4].map((d, k) => {
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 20)
        return `<div class="ph-sched"><span class="ph-day"><b>${esc(day.format(at))}</b><small>${esc(time.format(at))}</small></span><span class="ph-meta"><b>${esc(P.titles[(c.t + k) % P.titles.length])}</b><small>${esc(P.cats[c.c])}</small></span></div>`
      }).join('')
    }
    return `${bar(c.name)}<div class="ph-scroll">
      <div class="ph-chanhead">${avatar(i, 54)}<span class="ph-meta"><b>${esc(c.name)}</b><small>${live()} ${esc(P.cats[c.c])}</small></span></div>
      <div class="ph-chanbtns" data-spot="bell"><button class="ph-follow${on ? ' on' : ''}" type="button" data-follow="${i}" aria-pressed="${on}">${esc(on ? P.ui.unfollow : P.ui.follow)}</button><button class="ph-icon ph-bell" type="button" data-bell aria-label="${esc(P.ui.notif)}" aria-pressed="${S.notif}">${pi(S.notif ? 'bellOn' : 'bell', 17)}</button></div>
      <div class="ph-preview" data-spot="preview"><button class="ph-thumbbtn" type="button" data-go="player" data-ch="${i}" aria-label="${esc(c.name)}, ${esc(P.titles[c.t])}">${thumb(i, `<span class="ph-pill">${esc(P.ui.preview)}</span>`)}</button>${muteBtn()}</div>
      ${seg([P.ui.vods, P.ui.clips, P.ui.schedule], 'data-chantab', S.chanTab)}
      <div class="ph-list" data-spot="vodlist">${list}</div>
    </div>`
  },

  discover() {
    const lists = [TOP, [...S.followed], [2, 0, 1, 4, 3]]
    const list = lists[S.discTab]
    const clip = S.discTab === 2
    const tabs = seg(P.ui.discTabs, 'data-disctab', S.discTab, ' data-spot="disctabs"')
    if (!list.length) return `<div class="ph-disc ph-discempty">${tabs}<p class="ph-empty">${esc(P.ui.noFollowed)}</p></div>`
    const k = ((S.disc % list.length) + list.length) % list.length
    const i = list[k]
    const c = CH[i]
    const title = clip ? P.clips[k % 2] : P.titles[c.t]
    return `<div class="ph-disc">
      <button class="ph-disccard" type="button" data-go="player" data-ch="${i}"${clip ? ' data-vod="1"' : ''} data-spot="card" aria-label="${esc(c.name)}, ${esc(title)}">${thumb(i)}</button>
      ${tabs}
      <div class="ph-discinfo">${clip ? `<span class="ph-badges"><span class="ph-viewers">${esc(P.ui.clip)} · 0:30</span></span>` : badges(i)}<b>${esc(c.name)}</b><span>${esc(title)}</span><small>${esc(P.cats[c.c])}</small></div>
      <div class="ph-discnav" data-spot="discnav"><button type="button" data-disc="-1" aria-label="${esc(P.ui.prev)}">${pi('up', 18)}</button><span>${k + 1}/${list.length}</span><button type="button" data-disc="1" aria-label="${esc(P.ui.next)}">${pi('down', 18)}</button></div>
      ${muteBtn()}
    </div>`
  },

  search() {
    return `${head(P.ui.tabs[2])}<div class="ph-scroll"><label class="ph-search" data-spot="field">${pi('search', 16)}<input type="search" data-query value="${esc(S.query)}" placeholder="${esc(P.ui.searchPh)}" aria-label="${esc(P.ui.searchPh)}" autocomplete="off" spellcheck="false"></label><div class="ph-results">${results()}</div></div>`
  },

  vods() {
    const dls = [...S.dls]
    const size = nf({ style: 'unit', unit: 'gigabyte', maximumFractionDigits: 1 }).format(1.4 * dls.length)
    const pct = nf({ style: 'percent' })
    const rows = dls.map(([key, p]) => {
      const [i, k] = key.split('-').map(Number)
      const detail = p >= 100
        ? `<span class="ph-ok">${pi('check', 12)}${esc(P.ui.done)}</span>`
        : `<span class="ph-bar2"><i style="width:${p}%"></i></span>${esc(pct.format(p / 100))}`
      return vodRow(i, P.vods[k], detail)
    }).join('')
    return `${head(P.ui.tabs[3])}<div class="ph-scroll">
      <section class="ph-sec" data-spot="downloads"><h4>${esc(P.ui.downloads)} · ${esc(size)}</h4>${rows || `<p class="ph-empty">—</p>`}</section>
      <section class="ph-sec" data-spot="history"><h4>${esc(P.ui.history)}</h4>${vodRow(2, P.vods[0], esc(CH[2].name), progress(62))}${vodRow(1, P.vods[2], esc(CH[1].name), progress(30))}</section>
    </div>`
  },

  settings() {
    return `${bar(P.ui.settings)}<div class="ph-scroll">
      <div class="ph-group"><h4>${esc(P.ui.player)}</h4><div class="ph-set" data-spot="order"><span>${esc(P.ui.order)}</span><ol class="ph-order">${S.order.map((k, pos) => `<li><button type="button" data-first="${k}"${pos === 0 ? ' aria-current="true"' : ''}><em>${esc(nf().format(pos + 1))}</em>${esc(P.ui.sources[k])}</button></li>`).join('')}</ol></div></div>
      <div class="ph-group"><h4>${esc(P.ui.look)}</h4><div class="ph-set ph-line" data-spot="accent"><span>${esc(P.ui.accent)}</span><span class="ph-swatches">${ACCENTS.map((h, k) => `<button type="button" data-acc="${k}" style="--sw:#${h}" aria-label="${esc(P.ui.colors[k])}" aria-pressed="${k === S.acc}"></button>`).join('')}</span></div></div>
      <div class="ph-group"><h4>${esc(P.ui.notif)}</h4><button class="ph-set ph-line ph-toggle" type="button" role="switch" data-bell data-spot="notif" aria-checked="${S.notif}"><span>${esc(P.ui.notifLive)}</span><i aria-hidden="true"></i></button></div>
      <div class="ph-group"><h4>${esc(P.ui.account)}</h4><div class="ph-set" data-spot="account"><span class="ph-twitch">${esc(P.ui.connect)}</span></div></div>
      <div class="ph-group"><h4>${esc(P.ui.language)}</h4><div class="ph-set ph-line"><span>${esc(langName)}</span></div></div>
    </div>`
  },
}

function sheet() {
  if (!S.sheet) return ''
  const q = S.sheet === 'quality'
  const items = q ? QUALITIES.map((n, k) => [k, k === 0 ? `${n} (${P.ui.best})` : n]) : S.order.map((k) => [k, P.ui.sources[k]])
  const cur = q ? S.q : S.src
  const title = q ? P.ui.quality : P.ui.source
  return `<div class="ph-sheetwrap"><button class="ph-backdrop" type="button" data-close aria-label="${esc(P.back)}"></button><div class="ph-sheet" role="dialog" aria-label="${esc(title)}"><b>${esc(title)}</b>${items.map(([k, n]) => `<button type="button" data-pick="${k}" aria-pressed="${k === cur}">${esc(n)}${k === cur ? pi('check', 16) : ''}</button>`).join('')}</div></div>`
}

/** Mini-lecteur : le live en image dans l'image reste en coin quand on quitte le lecteur. */
function mini() {
  if (S.pip == null || top().s === 'player') return ''
  return `<div class="ph-mini"><button class="ph-thumbbtn" type="button" data-go="player" data-ch="${S.pip}" aria-label="${esc(CH[S.pip].name)}">${thumb(S.pip, `<span class="ph-badges">${live()}</span>`)}</button><button class="ph-icon ph-miniclose" type="button" data-unpip aria-label="${esc(P.ui.pip)}" aria-pressed="true">${pi('close', 12)}</button></div>`
}

const tabbar = () => `<nav class="ph-tabs">${TABS.map((s, k) => `<button type="button" data-tab="${s}"${S.stack[0].s === s ? ' aria-current="page"' : ''}>${pi(s, 21)}<span>${esc(P.ui.tabs[k])}</span></button>`).join('')}</nav>`

function phoneHTML(nav) {
  const s = top().s
  return `<div class="phone" style="--acc:#${ACCENTS[S.acc]}"><div class="ph-screen">
    <div class="ph-status" aria-hidden="true"><span>20:00</span><i class="ph-island"></i><span class="ph-batt"><i></i></span></div>
    <div class="ph-view${nav ? ' ph-nav' : ''}" tabindex="-1" data-screen="${s}">${SCREENS[s]()}</div>
    ${mini()}${s === 'player' ? '' : tabbar()}${sheet()}
  </div></div>`
}

function stopsHTML() {
  return `<div class="stops" role="tablist" aria-label="${esc(P.stopsLabel)}">${STOPS.map((id, k) => `<button class="stop" type="button" role="tab" id="stop-${id}" data-stop="${id}" aria-controls="tour-caption" aria-selected="${id === S.stop}" tabindex="${id === S.stop ? 0 : -1}">${esc(P.stops[k].name)}</button>`).join('')}</div>`
}

function captionHTML() {
  const k = STOPS.indexOf(S.stop)
  const st = P.stops[k]
  const next = k === STOPS.length - 1 ? P.restart : sub(P.then, 'name', P.stops[k + 1].name)
  return `<div class="caption-body"><h3>${esc(st.name)}</h3><p>${esc(st.text)}</p>
    <ul class="spots">${STOP_SPOTS[S.stop].map((id, n) => `<li><button type="button" class="spot" data-light="${id}" aria-pressed="${S.lit === id}">${esc(st.spots[n])}</button></li>`).join('')}</ul>
    <button class="btn tour-next" type="button" data-next>${esc(next)}</button></div>`
}

/** La section entière, dans la langue de la page. */
export function tourSection(l, name) {
  lang = l
  P = TOUR[l] ?? TOUR.en
  langName = name
  return `<section class="tour" aria-labelledby="tour-title">
    <h2 id="tour-title">${esc(P.title)}</h2>
    <p class="tour-lede">${esc(P.lede)}</p>
    <div class="tour-grid">
      ${stopsHTML()}
      <div class="phone-wrap" role="region" aria-label="${esc(P.phoneLabel)}">${phoneHTML(false)}</div>
      <div class="caption" id="tour-caption" role="tabpanel" aria-labelledby="stop-${S.stop}">${captionHTML()}</div>
    </div>
  </section>`
}

function lightUp(root) {
  if (S.lit) for (const el of root.querySelectorAll(`[data-spot="${S.lit}"]`)) el.classList.add('lit')
}

function renderPhone({ nav = false, focus = null } = {}) {
  const wrap = document.querySelector('.phone-wrap')
  if (!wrap) return
  const keep = nav ? 0 : wrap.querySelector('.ph-scroll')?.scrollTop ?? 0
  wrap.innerHTML = phoneHTML(nav)
  lightUp(wrap)
  const sc = wrap.querySelector('.ph-scroll')
  if (sc && keep) sc.scrollTop = keep
  const msgs = wrap.querySelector('.ph-msgs')
  if (msgs) msgs.scrollTop = msgs.scrollHeight
  if (focus) (wrap.querySelector(focus) ?? wrap.querySelector('.ph-view'))?.focus({ preventScroll: true })
}

function renderSide() {
  const stops = document.querySelector('.stops')
  if (stops) {
    for (const b of stops.querySelectorAll('.stop')) {
      const on = b.dataset.stop === S.stop
      b.setAttribute('aria-selected', String(on))
      b.tabIndex = on ? 0 : -1
    }
    // Sur téléphone, la puce de l'étape reste visible dans sa rangée (sans faire défiler la page).
    const r = stops.getBoundingClientRect()
    if (stops.scrollWidth > stops.clientWidth && r.top >= 0 && r.bottom <= innerHeight) {
      stops.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest', inline: 'center' })
    }
  }
  const cap = document.getElementById('tour-caption')
  if (cap) {
    cap.setAttribute('aria-labelledby', `stop-${S.stop}`)
    cap.innerHTML = captionHTML()
  }
}

/** L'étape suit l'écran ouvert dans le téléphone (le lecteur garde « Le chat »). */
function syncStop() {
  const s = top().s
  if (S.stop === 'chat' && s === 'player') return false
  if (SCREEN_STOP[s] === S.stop) return false
  S.stop = SCREEN_STOP[s]
  S.lit = null
  return true
}

function goStop(id) {
  S.stop = id
  S.lit = null
  S.sheet = null
  S.chanTab = 0
  S.pip = null
  S.stack = STOP_SCREENS[id].map((s) => ({ s, ch: 0 }))
  renderPhone({ nav: true })
  renderSide()
}

function light(id) {
  S.lit = S.lit === id ? null : id
  if (S.lit) PREP[id]?.()
  renderPhone()
  for (const b of document.querySelectorAll('.spot')) b.setAttribute('aria-pressed', String(b.dataset.light === S.lit))
  const el = S.lit && document.querySelector(`.phone [data-spot="${id}"]`)
  const sc = el?.parentElement?.closest('.ph-scroll')
  if (sc) {
    const d = el.getBoundingClientRect().top - sc.getBoundingClientRect().top
    if (d < 0 || d > sc.clientHeight - 48) sc.scrollTop += d - 12
  }
}

function say() {
  const input = document.querySelector('.phone [data-say]')
  const v = input?.value.trim()
  if (!v) return input?.focus()
  S.mine.push(v.slice(0, 60))
  if (S.mine.length > 5) S.mine.shift()
  renderPhone({ focus: '[data-say]' })
}

/** Où remettre le focus après avoir redessiné le téléphone. */
const KEYS = ['data-tab', 'data-sheet', 'data-follow', 'data-bell', 'data-mute', 'data-pip', 'data-chantab', 'data-disctab', 'data-disc', 'data-vote', 'data-dl', 'data-first', 'data-acc', 'data-cat']
function keyOf(el) {
  const a = KEYS.find((k) => el.hasAttribute(k))
  if (!a) return '.ph-view'
  const v = el.getAttribute(a)
  return v ? `[${a}="${v}"]` : `[${a}]`
}

function onClick(e) {
  const b = e.target.closest?.('button')
  if (!b || !b.closest('.tour')) return
  const d = b.dataset
  if (d.stop) return goStop(d.stop)
  if (d.light) return light(d.light)
  if ('next' in d) return goStop(STOPS[(STOPS.indexOf(S.stop) + 1) % STOPS.length])
  if (!b.closest('.phone')) return
  let focus = keyOf(b)
  let nav = false
  if (d.tab) { S.stack = [{ s: d.tab }]; nav = true }
  else if (d.go) { S.stack.push({ s: d.go, ch: d.ch != null ? +d.ch : top().ch, vod: d.vod === '1' }); if (d.go === 'channel') S.chanTab = 0; nav = true }
  else if ('back' in d) { if (S.stack.length > 1) S.stack.pop(); nav = true }
  else if (d.sheet) { S.sheet = d.sheet; focus = '[data-pick][aria-pressed="true"]' }
  else if ('close' in d || d.pick) {
    if (d.pick) S.sheet === 'quality' ? (S.q = +d.pick) : (S.src = +d.pick)
    focus = `[data-sheet="${S.sheet}"]`
    S.sheet = null
  }
  else if (d.follow) { const i = +d.follow; S.followed.has(i) ? S.followed.delete(i) : S.followed.add(i) }
  else if ('bell' in d) S.notif = !S.notif
  else if ('mute' in d) S.muted = !S.muted
  else if ('pip' in d) S.pip = S.pip == null ? (top().ch ?? 0) : null
  else if ('unpip' in d) { S.pip = null; focus = '.ph-view' }
  else if (d.chantab) S.chanTab = +d.chantab
  else if (d.disctab) { S.discTab = +d.disctab; S.disc = 0 }
  else if (d.disc) S.disc += +d.disc
  else if (d.vote) S.vote = S.vote === +d.vote ? null : +d.vote
  else if (d.dl) { const key = `${top().ch ?? 0}-${d.dl}`; S.dls.has(key) ? S.dls.delete(key) : S.dls.set(key, 100) }
  else if (d.first) { const k = +d.first; S.order = [k, ...S.order.filter((x) => x !== k)]; S.src = k }
  else if (d.acc) S.acc = +d.acc
  else if (d.cat) { S.query = P.cats[+d.cat]; focus = '[data-query]' }
  else if ('send' in d) return say()
  else return
  if (nav) {
    S.sheet = null
    if (syncStop()) renderSide()
    focus = '.ph-view'
  }
  renderPhone({ nav, focus })
}

function onKey(e) {
  const t = e.target
  if (!t.closest?.('.tour')) return
  if (t.matches('[data-say]') && e.key === 'Enter') { e.preventDefault(); return say() }
  if (e.key === 'Escape' && S.sheet) {
    const focus = `[data-sheet="${S.sheet}"]`
    S.sheet = null
    return renderPhone({ focus })
  }
  const stop = t.closest('.stop')
  if (!stop) return
  const rtl = document.documentElement.dir === 'rtl'
  const step = { ArrowDown: 1, ArrowRight: rtl ? -1 : 1, ArrowUp: -1, ArrowLeft: rtl ? 1 : -1 }[e.key]
  let next = null
  if (step) next = STOPS[(STOPS.indexOf(stop.dataset.stop) + step + STOPS.length) % STOPS.length]
  else if (e.key === 'Home') next = STOPS[0]
  else if (e.key === 'End') next = STOPS[STOPS.length - 1]
  if (!next) return
  e.preventDefault()
  goStop(next)
  document.getElementById(`stop-${next}`)?.focus()
}

function onInput(e) {
  if (!e.target.matches?.('.phone [data-query]')) return
  S.query = e.target.value
  const box = document.querySelector('.phone .ph-results')
  if (!box) return
  box.innerHTML = results()
  lightUp(box)
}

/** À appeler après chaque rendu de la page : écouteurs, et Découvrir à la molette ou au doigt. */
export function mountTour() {
  if (!bound) {
    document.addEventListener('click', onClick)
    document.addEventListener('keydown', onKey)
    document.addEventListener('input', onInput)
    bound = true
  }
  const wrap = document.querySelector('.phone-wrap')
  if (!wrap) return
  const msgs = wrap.querySelector('.ph-msgs')
  if (msgs) msgs.scrollTop = msgs.scrollHeight
  let last = 0
  let y0 = null
  wrap.addEventListener('wheel', (e) => {
    if (!e.target.closest('.ph-disc') || !e.deltaY) return
    e.preventDefault()
    const now = performance.now()
    if (now - last < 450) return
    last = now
    S.disc += Math.sign(e.deltaY)
    renderPhone()
  }, { passive: false })
  wrap.addEventListener('touchstart', (e) => { y0 = e.target.closest('.ph-disc') ? e.touches[0].clientY : null }, { passive: true })
  wrap.addEventListener('touchend', (e) => {
    if (y0 == null) return
    const dy = y0 - e.changedTouches[0].clientY
    y0 = null
    if (Math.abs(dy) > 36) { S.disc += Math.sign(dy); renderPhone() }
  }, { passive: true })
}
