// ═══════════════════════════════════════════════════════════════════════
//  Téléphone de la page des apps : une maquette de l'app iPhone à toucher
//  (accueil, un live et son chat, la page d'une chaîne, Découvrir,
//  Recherche, Mes VODs, Réglages), dessinée en HTML et CSS
//  (assets/apps-tour.css) sur le modèle des vrais écrans de l'app.
//  Libellés de l'app dans tour-app.js (repris de ses textes) ; textes du
//  tour, chaînes, titres et messages inventés dans tour-texts.js.
//  Rien ici ne touche au DOM avant mountTour() : tools/apps-check.mjs
//  importe ce fichier sous Node.
// ═══════════════════════════════════════════════════════════════════════
import { TOUR } from './tour-texts.js'
import { APP } from './tour-app.js'

/** Chaînes inventées : teinte des images, spectateurs, minutes de live, titre et catégorie (index dans les textes). */
const CH = [
  { name: 'LunaPixel', hue: 258, viewers: 12400, up: 95, t: 0, c: 0, art: 0 },
  { name: 'kaori_draws', hue: 18, viewers: 3180, up: 46, t: 1, c: 1, art: 1 },
  { name: 'RallyeNord', hue: 200, viewers: 8920, up: 172, t: 2, c: 2, art: 2 },
  { name: 'cafe_lofi', hue: 160, viewers: 1530, up: 410, t: 3, c: 3, art: 3 },
  { name: 'Quentix', hue: 320, viewers: 640, up: 22, t: 4, c: 5, art: 4 },
]
const OFF = [{ name: 'nordwind', hue: 95, c: 4 }, { name: 'tiny_tactics', hue: 40, c: 5 }]
const TOP = [0, 2, 1, 3, 4]
/** Top des lives : langue de la page, Monde, Tag. */
const SCOPES = [[0, 2, 1], [0, 2, 1, 3, 4], [3, 1]]
const QUALITIES = ['1440p60', '1080p60', '720p60', '480p', '360p']
const ACCENTS = [['9146ff', 'bf94ff'], ['2f7cf6', '8ab8ff'], ['10b981', '6ee7b7'], ['ec4899', 'f9a8d4'], ['f97316', 'fdba74'], ['e5484d', 'ff9c9f'], ['06b6d4', '67e8f9']]
const ACCENT_KEYS = ['accent_twitch', 'accent_blue', 'accent_green', 'accent_pink', 'accent_orange', 'accent_red', 'accent_teal']
const TABS = ['home', 'discover', 'search', 'vods']
const TAB_KEYS = ['tab_home', 'tab_discover', 'tab_search', 'tab_library']
/** Durée (minutes) et vues des trois VODs inventées. */
const VOD_LEN = [220, 132, 304]
const VOD_VIEWS = [21100, 9200, 49100]
/** Les rubriques des réglages : page, titre, sous-titre, icône, couleurs du carré. */
const SET_ROWS = [
  ['account', 'twitch_account', 'sec_account_sub', 'user', 262],
  ['general', 'sec_general', 'sec_general_sub', 'gear', 268],
  ['player', 'sec_player', 'sec_player_sub', 'play', 215],
  ['chat', 'sec_chat', 'sec_chat_sub', 'chats', 145],
  ['drops', 'drops', 'drops_sub', 'box', 2],
  ['points', 'points_tracker', 'points_tracker_sub', 'points', 275],
  ['recap', 'recap_title', 'recap_sub', 'calendar', 250],
  ['labs', 'debug_section', 'sec_labs_sub', 'flask', 56],
  ['about', 'about', 'sec_other_sub', 'info', null],
  ['changelog', 'changelog', 'changelog_sub', 'sparkle', 30],
]

/** Les étapes du tour, dans l'ordre de `stops` des textes. */
export const STOPS = ['home', 'live', 'chat', 'channel', 'discover', 'search', 'vods', 'settings']
/** Ce que chaque étape allume (data-spot), dans l'ordre de `spots` des textes. */
export const STOP_SPOTS = {
  home: ['resume', 'followed', 'top', 'avatar'],
  live: ['quality', 'source', 'pip', 'follow'],
  chat: ['msgs', 'prediction', 'points', 'input'],
  channel: ['preview', 'bell', 'vodlist', 'dl'],
  discover: ['disctabs', 'card', 'discnav'],
  search: ['field', 'results', 'recent'],
  vods: ['downloads', 'history'],
  settings: ['order', 'accent', 'notif', 'account'],
}
/** L'écran d'une étape, avec ce qu'il y a dessous pour « Retour ». */
const STOP_SCREENS = { home: ['home'], live: ['home', 'player'], chat: ['home', 'player'], channel: ['home', 'channel'], discover: ['discover'], search: ['search'], vods: ['vods'], settings: ['home', 'settings'] }
const SCREEN_STOP = { home: 'home', category: 'home', player: 'live', channel: 'channel', discover: 'discover', search: 'search', vods: 'vods', settings: 'settings' }
const HISTORY = [[2, 0, 62], [1, 2, 30], [0, 1, 85], [3, 2, 100]]

const S = {
  stack: [{ s: 'home' }], stop: 'home', lit: null, sheet: null,
  homeTab: 0, feed: 1, scope: 0, list: false, recentOn: true, setPage: null,
  q: 0, src: 0, order: [0, 1, 2], acc: 0, notif: true, bell: true,
  opt: { imm: true, ll: true, sync: true, share: false, chatOff: false, input: true, recent: true, deleted: false, bots: false, gifts: false, pinned: true, follow: true, streak: true, events: true, raids: true, ts: false, dprog: true, dauto: true, dnotif: true, upal: true },
  fs: 11.5, es: 1, claimed: false, upChecked: false,
  muted: true, pip: null, followed: new Set([0, 1, 3]), vote: null, mine: [], points: 2450,
  dls: new Map([['0-1', 100], ['3-2', 62]]), hist: HISTORY.map((h) => [...h]), recent: [1, 3, 4],
  disc: 0, discTab: 0, chanTab: 0, query: '',
}
/** Ce qu'il faut afficher pour qu'un endroit allumé soit à l'écran. */
const PREP = {
  resume: () => { S.homeTab = 0; if (!S.hist.some((h) => h[2] < 100)) S.hist = HISTORY.map((h) => [...h]) },
  followed: () => { S.homeTab = 0; S.feed = 0 },
  top: () => { S.homeTab = 0; S.feed = 1 },
  quality: () => { S.sheet = 'menu' },
  source: () => { S.sheet = 'menu' },
  pip: () => { S.sheet = null },
  follow: () => { S.sheet = null },
  results: () => { if (!S.query.trim()) S.query = 'pix' },
  recent: () => { S.query = ''; S.recentOn = true; if (!S.recent.length) S.recent = [1, 3, 4] },
  vodlist: () => { S.chanTab = 0 },
  dl: () => { S.chanTab = 0 },
  card: () => { if (S.discTab === 1 && !S.followed.size) S.discTab = 0 },
  downloads: () => { if (!S.dls.size) S.dls.set('0-1', 100) },
  history: () => { if (!S.hist.length) S.hist = HISTORY.map((h) => [...h]) },
  order: () => { S.setPage = 'player' },
  accent: () => { S.setPage = 'general' },
  notif: () => { S.setPage = 'labs' },
  account: () => { S.setPage = null },
}

let P = TOUR.en
let A = APP.en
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
const HEART = 'M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z'
const DOT = (x, y) => `<circle cx="${x}" cy="${y}" r="1.3" fill="currentColor"/>`
const PI = {
  back: '<path d="M15 5l-7 7 7 7"/>',
  chev: '<path d="M9 5l7 7-7 7"/>',
  up: '<path d="M6 15l6-6 6 6"/>',
  down: '<path d="M6 9l6 6 6-6"/>',
  updown: '<path d="M8 9l4-4 4 4M8 15l4 4 4-4"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  home: '<rect x="3" y="4" width="18" height="13" rx="2.5"/><path d="M8 21h8"/><path d="M10 8.2v5.6l4.6-2.8z" fill="currentColor"/>',
  discover: '<rect x="7.5" y="7.5" width="13.5" height="12" rx="2.5"/><path d="M4 15.5V6.5A2.5 2.5 0 0 1 6.5 4h10"/><path d="M12.8 11v4.5l3.7-2.25z" fill="currentColor"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.2-4.2"/>',
  vods: '<path d="M3.5 12a8.5 8.5 0 1 0 2.5-6"/><path d="M3 4v4h4M12 8v4l3 2"/>',
  user: '<circle cx="12" cy="9" r="3.5"/><path d="M5.5 19.5a6.5 6.5 0 0 1 13 0"/>',
  chat: '<path d="M5 19V6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6a2.5 2.5 0 0 1-2.5 2.5H9z"/>',
  cup: '<path d="M5 8h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 9.5h1.5a2.5 2.5 0 0 1 0 5H16M4 21h14"/>',
  bug: '<rect x="7" y="8" width="10" height="12" rx="5"/><path d="M9 8a3 3 0 0 1 6 0M12 12v8M3 13h4M17 13h4M4 8l3 2M20 8l-3 2M4 19l3-2M20 19l-3-2"/>',
  playc: '<circle cx="12" cy="12" r="9.5" fill="currentColor" stroke="none"/><path d="M10 8.3v7.4l5.8-3.7z" fill="#0e0e10" stroke="none"/>',
  moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>',
  list: `<path d="M9 6h11M9 12h11M9 18h11"/>${DOT(4.5, 6)}${DOT(4.5, 12)}${DOT(4.5, 18)}`,
  tag: '<path d="M3.5 12.5V4.5a1 1 0 0 1 1-1h8l8 8-9 9z"/><circle cx="8.5" cy="8.5" r="1.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  pad: `<path d="M7 7h10a4 4 0 0 1 4 4v3.5a3 3 0 0 1-5.4 1.8L14.5 15h-5l-1.1 1.3A3 3 0 0 1 3 14.5V11a4 4 0 0 1 4-4z"/><path d="M8 10v3M6.5 11.5h3"/>${DOT(16, 10.5)}${DOT(17.8, 12.8)}`,
  share: '<path d="M12 3.5v11M8 7l4-3.5L16 7"/><path d="M8.5 10.5H7a2 2 0 0 0-2 2V19a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6.5a2 2 0 0 0-2-2h-1.5"/>',
  dots: `${DOT(6, 12)}${DOT(12, 12)}${DOT(18, 12)}`,
  refresh: '<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4v4h-4"/>',
  rotate: '<rect x="7" y="3.5" width="10" height="17" rx="2"/><path d="M3 9.5a9 9 0 0 1 2.5-4M21 14.5a9 9 0 0 1-2.5 4"/>',
  crown: '<path d="M4 17.5 3 7.5l5 4 4-6.5 4 6.5 5-4-1 10z"/>',
  smile: `<circle cx="12" cy="12" r="8.5"/><path d="M8.5 14a4.5 4.5 0 0 0 7 0"/>${DOT(9, 10)}${DOT(15, 10)}`,
  send: '<path d="M21 3 3 10.5l7.5 3 3 7.5z" fill="currentColor"/>',
  trash: '<path d="M4.5 7h15M10 4h4M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  heart: `<path d="${HEART}"/>`,
  heartOn: `<path d="${HEART}" fill="currentColor"/>`,
  bell: `<path d="${BELL}"/><path d="M10 20.5h4"/>`,
  bellOn: `<path d="${BELL}" fill="currentColor"/><path d="M10 20.5h4"/>`,
  dl: '<path d="M12 4v11M7 10.5l5 5 5-5M5 20h14"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  pip: '<rect x="3" y="5" width="18" height="14" rx="2"/><rect x="12" y="12" width="6" height="4" rx="1" fill="currentColor"/>',
  muted: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9.5l5 5M21 9.5l-5 5"/>',
  sound: '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>',
  play: '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M10 9v6l5-3z" fill="currentColor"/>',
  chats: '<path d="M4 15V6a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7z"/><path d="M9 16.5a2 2 0 0 0 2 1.5h6l3 2.5V11a2 2 0 0 0-2-2"/>',
  box: '<path d="M12 3 20 7.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/>',
  points: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.5"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  flask: '<path d="M9.5 3.5h5M10.5 3.5v6L5 19a1.3 1.3 0 0 0 1.1 2h11.8a1.3 1.3 0 0 0 1.1-2l-5.5-9.5v-6"/><path d="M7.5 15h9"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r="1" fill="currentColor"/>',
  sparkle: '<path d="M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7z"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.5 3.5 5.3 3.5 8.5s-1 6-3.5 8.5c-2.5-2.5-3.5-5.3-3.5-8.5s1-6 3.5-8.5z"/>',
  grid: '<rect x="4" y="5" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="5" width="4.5" height="4.5" rx="1"/><rect x="15.5" y="5" width="4.5" height="4.5" rx="1"/><rect x="4" y="13" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="13" width="4.5" height="4.5" rx="1"/><rect x="15.5" y="13" width="4.5" height="4.5" rx="1"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A9.6 9.6 0 0 1 12 6c6 0 9.5 6 9.5 6a16 16 0 0 1-2.7 3.4M6.3 7.6A16 16 0 0 0 2.5 12s3.5 6 9.5 6c1.6 0 3-.4 4.2-1"/>',
  palette: `<path d="M12 3.5a8.5 8.5 0 0 0 0 17c1.2 0 1.8-.8 1.8-1.7 0-1.3-1-1.6-1-2.6 0-.9.7-1.6 1.6-1.6h2.1a4 4 0 0 0 4-4c0-4-3.8-7.1-8.5-7.1z"/>${DOT(7.8, 11)}${DOT(10.5, 7.5)}${DOT(14.5, 7.8)}`,
  antenna: '<circle cx="12" cy="11" r="1.8"/><path d="M12 13v8M8.2 7.2a5.3 5.3 0 0 0 0 7.6M15.8 7.2a5.3 5.3 0 0 1 0 7.6M5.4 4.4a9.3 9.3 0 0 0 0 13.2M18.6 4.4a9.3 9.3 0 0 1 0 13.2"/>',
  hd: '<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M7 9.5v5M10 9.5v5M7 12h3M13 9.5v5h1.5a2.5 2.5 0 0 0 0-5z"/>',
  speed: '<path d="M4.5 17a8.5 8.5 0 1 1 15 0"/><path d="M12 13l4-4.5"/>',
  scissors: '<circle cx="6.5" cy="6.5" r="2.5"/><circle cx="6.5" cy="17.5" r="2.5"/><path d="M8.5 8 20 18M8.5 16 20 6"/>',
  flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
  gift: '<path d="M4 11h16v9H4zM3 7.5h18V11H3zM12 7.5V20"/><path d="M12 7.5C10.5 4 7 4 7.5 6.5S12 7.5 12 7.5zM12 7.5c1.5-3.5 5-3.5 4.5-1S12 7.5 12 7.5z"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  code: '<path d="M8.5 7 3.5 12l5 5M15.5 7l5 5-5 5"/>',
  chart: '<path d="M4 19h16"/><path d="M5 15l4.5-4.5 3.5 3L19 7"/>',
  copy: '<rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5"/>',
  textsize: '<path d="M4 7V5h10v2M9 5v14M7 19h4"/><path d="M14 12v-1.5h6V12M17 10.5V19M15.5 19h3"/>',
}
/** Icônes qui pointent vers un côté : retournées en arabe. */
const FLIP = new Set(['back', 'chev', 'send'])
const pi = (n, s = 16) => `<svg${FLIP.has(n) ? ' class="ph-flip"' : ''} width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PI[n]}</svg>`

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const nf = (o) => new Intl.NumberFormat(lang, o)
const compact = (n) => (n < 1000 ? nf().format(n) : nf({ notation: 'compact', minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n))
const sub = (s, k, v) => s.replace(`{${k}}`, v)
const top = () => S.stack[S.stack.length - 1]
/** « 1 h 35 min » à la façon de l'app, dans la langue de la page. */
function dur(min) {
  const u = (n, unit) => nf({ style: 'unit', unit, unitDisplay: 'narrow' }).format(n)
  const h = Math.floor(min / 60)
  return h ? `${u(h, 'hour')} ${u(min % 60, 'minute')}` : u(min, 'minute')
}
/** Le nom de la langue de la page, comme la puce du top des lives. */
function langLabel() {
  try {
    const n = new Intl.DisplayNames([lang], { type: 'language' }).of(lang)
    return n.charAt(0).toLocaleUpperCase(lang) + n.slice(1)
  } catch { return langName }
}

const thumb = (i, extra = '') => `<span class="ph-art" style="--h:${CH[i].hue}"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[CH[i].art]}</svg>${extra}</span>`
const avatarRaw = (name, hue, size) => `<span class="ph-av" style="--h:${hue};--s:${size}px" aria-hidden="true">${esc(name[0].toUpperCase())}</span>`
const avatar = (i, size) => avatarRaw(CH[i].name, CH[i].hue, size)
const livePill = (cls = '') => `<span class="ph-livepill${cls}">${esc(A.live_on)}</span>`
const progress = (p) => `<span class="ph-prog"><i style="width:${p}%"></i></span>`
const muteBtn = () => `<button class="ph-glass ph-mute" type="button" data-mute aria-label="${esc(A.pb_mute)}" aria-pressed="${S.muted}">${pi(S.muted ? 'muted' : 'sound', 14)}</button>`
const head = (title) => `<div class="ph-head"><b class="ph-title">${esc(title)}</b><span class="ph-headbtns" aria-hidden="true"><i>${pi('chat', 14)}</i><i>${pi('cup', 14)}</i><i>${pi('bug', 14)}</i></span><button class="ph-me" type="button" data-go="settings" data-spot="avatar" aria-label="${esc(A.settings)}">${pi('user', 16)}</button></div>`
const backBtn = (attr = 'data-back') => `<button class="ph-round" type="button" ${attr} aria-label="${esc(P.back)}">${pi('back', 15)}</button>`
const bar = (title) => `<div class="ph-bar">${backBtn()}<b>${esc(title)}</b></div>`
const utabs = (labels, attr, cur, cls = '') => `<div class="ph-utabs${cls}" role="tablist">${labels.map((n, k) => `<button type="button" role="tab" ${attr}="${k}" aria-selected="${k === cur}">${esc(n)}</button>`).join('')}</div>`
const toggle = (label, text, attr, on) => `<button type="button" class="ph-setrow ph-toggle" role="switch" ${attr} aria-checked="${on}"><span class="ph-meta"><b>${esc(label)}</b>${text ? `<small>${esc(text)}</small>` : ''}</span><i aria-hidden="true"></i></button>`
/** Un interrupteur des réglages, rangé dans S.opt. */
const opt = (key, label, text = '') => toggle(A[label], text && A[text], `data-opt="${key}"`, S.opt[key])

/** Un live du top ou des suivies : vignette avec durée et spectateurs, titre, chaîne. */
function liveCard(i) {
  const c = CH[i]
  const badges = `${livePill()}<span class="ph-tl">${pi('clock', 9)}${esc(dur(c.up))}</span><span class="ph-tr">${pi('eye', 9)}${esc(compact(c.viewers))}</span>`
  return `<div class="ph-lcard"><button class="ph-thumbbtn" type="button" data-go="player" data-ch="${i}" aria-label="${esc(c.name)}, ${esc(P.titles[c.t])}">${thumb(i, badges)}</button><span class="ph-lmeta"><b>${esc(P.titles[c.t])}</b><button type="button" class="ph-chname" data-go="channel" data-ch="${i}">${esc(c.name)}</button></span></div>`
}
const grid = (list) => (list.length ? `<div class="ph-grid${S.list ? ' list' : ''}">${list.map(liveCard).join('')}</div>` : `<p class="ph-empty">${esc(P.ui.noFollowed)}</p>`)

/** Une VOD en ligne (page d'une chaîne, Mes VODs) : vignette, titre, chaîne, détail, et un bouton à droite. */
const vodRow = (i, title, meta, thumbExtra, after = '') =>
  `<div class="ph-vrow"><button class="ph-vmain" type="button" data-go="player" data-ch="${i}" data-vod="1" data-title="${esc(title)}">${thumb(i, thumbExtra)}<span class="ph-vmeta"><b>${esc(title)}</b><span class="ph-chn">${esc(CH[i].name)}</span><small>${meta}</small></span></button>${after}</div>`

function results() {
  const q = S.query.trim().toLocaleLowerCase(lang)
  if (!q) {
    if (!S.recentOn || !S.recent.length) return ''
    return `<div class="ph-recent" data-spot="recent"><h4>${pi('vods', 14)}${esc(A.lbl_channel_history)}<button type="button" class="ph-clear" data-clearrecent>${esc(A.btn_clear)}</button></h4>
      <div class="ph-rchips">${S.recent.map((i) => `<span class="ph-rchip"><button type="button" data-go="channel" data-ch="${i}">${esc(CH[i].name)}</button><button type="button" data-unrecent="${i}" aria-label="${esc(A.btn_clear)} : ${esc(CH[i].name)}">${pi('close', 10)}</button></span>`).join('')}</div></div>`
  }
  const has = (s) => s.toLocaleLowerCase(lang).includes(q)
  const chans = CH.map((_, i) => i).filter((i) => has(CH[i].name) || has(P.cats[CH[i].c]))
  const cats = P.cats.map((_, k) => k).filter((k) => has(P.cats[k]))
  if (!chans.length && !cats.length) return `<p class="ph-empty">${esc(P.ui.noResult)}</p>`
  return `<div data-spot="results">${chans.map((i) => `<button class="ph-chrow" type="button" data-go="channel" data-ch="${i}">${avatar(i, 34)}<span class="ph-meta"><b>${esc(CH[i].name)}</b><small>${livePill(' s')}${esc(P.cats[CH[i].c])} · ${pi('eye', 9)}${esc(compact(CH[i].viewers))}</small></span></button>`).join('')}
    ${cats.length ? `<div class="ph-catgrid sm">${cats.map(catTile).join('')}</div>` : ''}</div>`
}

/** Une catégorie : jaquette dessinée, nom, spectateurs. */
function catTile(k) {
  const views = CH.filter((c) => c.c === k).reduce((n, c) => n + c.viewers, 0) || 210
  return `<button class="ph-cattile" type="button" data-go="category" data-cat="${k}"><span class="ph-box" style="--h:${(k * 55 + 250) % 360}"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[k % ART.length]}</svg></span><b>${esc(P.cats[k])}</b><small>${pi('eye', 9)}${esc(compact(views))}</small></button>`
}

const SCREENS = {
  home() {
    const tabs = utabs([A.streams, A.categories], 'data-hometab', S.homeTab)
    if (S.homeTab === 1) return `${head(A.tab_home)}${tabs}<div class="ph-scroll"><div class="ph-catgrid">${P.cats.map((_, k) => catTile(k)).join('')}</div></div>`
    const resume = S.hist.filter((h) => h[2] < 100)
    const chips = `<div class="ph-chiprow"><div class="ph-chips">
      <button type="button" class="ph-chipb" data-feed="0" data-spot="followed" aria-pressed="${S.feed === 0}">${esc(A.home_followed)}</button>
      <button type="button" class="ph-chipb" data-feed="1" data-spot="top" aria-pressed="${S.feed === 1}">${esc(A.top_streams)}</button>
      <button type="button" class="ph-chipb" data-feed="2" aria-pressed="${S.feed === 2}">${pi('moon', 12)}${esc(A.offline_channels)}</button></div>
      <button type="button" class="ph-icon ph-listbtn" data-list aria-label="${esc(A.home_list)}" aria-pressed="${S.list}">${pi('list', 17)}</button></div>`
    const scopes = S.feed === 1
      ? `<div class="ph-chips">${[langLabel(), A.top_world, A.cat_tag].map((n, k) => `<button type="button" class="ph-chipb" data-scope="${k}" aria-pressed="${S.scope === k}">${k === 2 ? pi('tag', 12) : ''}${esc(n)}</button>`).join('')}</div>`
      : ''
    const feed = S.feed === 2
      ? OFF.map((o) => `<div class="ph-offrow">${avatarRaw(o.name, o.hue, 34)}<span class="ph-meta"><b>${esc(o.name)}</b><small>${esc(P.cats[o.c])}</small></span></div>`).join('')
      : grid(S.feed === 0 ? [...S.followed] : SCOPES[S.scope])
    return `${head(A.tab_home)}${tabs}<div class="ph-scroll">
      ${resume.length ? `<section class="ph-sec" data-spot="resume"><h4>${pi('playc', 16)}${esc(A.continue_watching)}</h4><div class="ph-hscroll">${resume.map(([i, k, p]) => `<button class="ph-rcard" type="button" data-go="player" data-ch="${i}" data-vod="1" data-title="${esc(P.vods[k])}">${thumb(i, progress(p))}<b>${esc(P.vods[k])}</b><small>${esc(CH[i].name)}</small></button>`).join('')}</div></section>` : ''}
      ${chips}${scopes}${feed}
    </div>`
  },

  category() {
    const k = top().cat ?? 0
    return `${bar(P.cats[k])}<div class="ph-scroll">${grid(CH.map((_, i) => i).filter((i) => CH[i].c === k))}</div>`
  },

  player() {
    const t = top()
    const i = t.ch ?? 0
    const c = CH[i]
    const vod = !!t.vod
    const msgs = [...P.chat, ...S.mine.map((m) => [P.ui.you, m])].map(([u, m], k) =>
      `<p>${S.opt.ts ? `<time>${esc(clock(k))}</time>` : ''}${k % 3 === 0 ? '<i class="ph-badge" aria-hidden="true"></i>' : ''}<b style="color:hsl(${(k * 67 + 20) % 360} 75% 72%)">${esc(u)}</b> ${esc(m).replace(/\[e\]/g, EMOTE)}</p>`).join('')
    const pb = (key, icon, attrs = '') => `<button class="ph-glass" type="button" aria-label="${esc(A[key])}" ${attrs}>${pi(icon, 13)}</button>`
    return `<div class="ph-video">${thumb(i)}
      <div class="ph-ovtop">
        <button class="ph-ovch" type="button" data-go="channel" data-ch="${i}" data-spot="follow">${avatar(i, 22)}<b>${esc(c.name)}</b></button>
        <span class="ph-ovtitle">${esc(vod ? t.title : P.titles[c.t])}</span>
        <button class="ph-glass" type="button" data-sheet="menu" aria-label="${esc(A.quality)}, ${esc(A.live_source)}…">${pi('dots', 14)}</button>
        <button class="ph-glass" type="button" data-back aria-label="${esc(A.close)}">${pi('close', 12)}</button>
      </div>
      <span class="ph-ovgame">${pi('pad', 10)}${esc(P.cats[c.c])}</span>
      ${vod ? '<span class="ph-seek"><span>1:02:14</span><span class="ph-track"><i style="width:28%"></i></span><span>3:40:00</span></span>' : ''}
      <div class="ph-ovbot">
        ${vod ? '' : `<span class="ph-ovlive">${esc(dur(c.up))}</span><span class="ph-ovview">${pi('eye', 10)}${esc(compact(c.viewers))}</span>`}
        <span class="ph-pbtns">${pb('pb_mute', S.muted ? 'muted' : 'sound', `data-mute aria-pressed="${S.muted}"`)}${pb('pb_pip', 'pip', `data-pip data-spot="pip" aria-pressed="${S.pip != null}"`)}${pb('pb_refresh', 'refresh')}${pb('pb_chat', 'chat')}${pb('pb_rotate', 'rotate')}</span>
      </div>
    </div>
    <div class="ph-chat">
      ${vod ? `<div class="ph-chathead">${esc(P.ui.replay)}</div>` : `<div class="ph-pred" data-spot="prediction"><small>${esc(P.ui.pred)}</small><b>${esc(P.ui.predQ)}</b><span class="ph-predbtns">${[P.ui.yes, P.ui.no].map((n, k) => `<button type="button" data-vote="${k}" aria-pressed="${S.vote === k}">${esc(n)} <em>${nf({ style: 'percent' }).format(k ? 0.38 : 0.62)}</em></button>`).join('')}</span></div>`}
      <div class="ph-msgs" data-spot="msgs" style="${chatSize()}">${msgs}</div>
      <div class="ph-input">
        ${vod ? '' : `<span class="ph-points" data-spot="points" title="${esc(P.ui.points)}">${pi('crown', 13)}${esc(nf().format(S.points))}</span>`}
        <label class="ph-field">${pi('smile', 15)}<input type="text" data-say data-spot="input" maxlength="60" placeholder="${esc(A.chat_send_ph)}" aria-label="${esc(A.chat_send_ph)}" autocomplete="off"></label>
        <button class="ph-icon ph-send" type="button" data-send aria-label="${esc(P.ui.send)}">${pi('send', 15)}</button>
      </div>
    </div>`
  },

  channel() {
    const i = top().ch ?? 0
    const c = CH[i]
    const on = S.followed.has(i)
    const views = (k) => `${pi('eye', 9)}${esc(compact(VOD_VIEWS[k % 3]))}`
    let list
    if (S.chanTab === 0) {
      list = P.vods.map((v, k) => {
        const got = S.dls.has(`${i}-${k}`)
        return vodRow(i, v, views(k), `<span class="ph-dur">${esc(dur(VOD_LEN[k]))}</span>`, `<button class="ph-round" type="button" data-dl="${k}"${k === 0 ? ' data-spot="dl"' : ''} aria-label="${esc(A.dl_download)}" aria-pressed="${got}">${pi(got ? 'check' : 'dl', 15)}</button>`)
      }).join('')
    } else if (S.chanTab === 1 || S.chanTab === 2) {
      const lens = S.chanTab === 1 ? ['12:40', '8:05'] : ['0:30', '0:45']
      list = P.clips.map((v, k) => vodRow(i, v, views(k + 1), `<span class="ph-dur">${lens[k]}</span>`)).join('')
    } else {
      const now = new Date()
      const day = new Intl.DateTimeFormat(lang, { weekday: 'long' })
      const time = new Intl.DateTimeFormat(lang, { hour: '2-digit', minute: '2-digit' })
      list = [1, 2, 4].map((d, k) => {
        const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, 20)
        return `<div class="ph-sched"><span class="ph-day"><b>${esc(day.format(at))}</b><small>${esc(time.format(at))}</small></span><span class="ph-meta"><b>${esc(P.titles[(c.t + k) % P.titles.length])}</b><small>${esc(P.cats[c.c])}</small></span></div>`
      }).join('')
    }
    return `<div class="ph-bar">${backBtn()}</div><div class="ph-scroll">
      <div class="ph-chanhead">${avatar(i, 56)}<span class="ph-meta"><b>${esc(c.name)}</b><small>${livePill(' s')}${esc(P.cats[c.c])}</small></span></div>
      <div class="ph-chanbtns" data-spot="bell"><button class="ph-follow${on ? ' on' : ''}" type="button" data-follow="${i}" aria-pressed="${on}">${pi(on ? 'heartOn' : 'heart', 14)}${esc(on ? A.following : A.follow)}</button><button class="ph-round ph-bell" type="button" data-bell aria-label="${esc(A.notif_live)}" aria-pressed="${S.bell}">${pi(S.bell ? 'bellOn' : 'bell', 15)}</button></div>
      <div class="ph-preview" data-spot="preview"><button class="ph-thumbbtn" type="button" data-go="player" data-ch="${i}" aria-label="${esc(c.name)}, ${esc(P.titles[c.t])}">${thumb(i, `<span class="ph-pill">${esc(P.ui.preview)}</span>`)}</button>${muteBtn()}</div>
      ${utabs([A.vods, A.highlights, A.clips, A.sched_tab], 'data-chantab', S.chanTab, ' sc')}
      <div class="ph-list" data-spot="vodlist">${list}</div>
    </div>`
  },

  discover() {
    const lists = [TOP, [...S.followed], [2, 0, 1, 4, 3]]
    const list = lists[S.discTab]
    const clip = S.discTab === 2
    const pill = `<div class="ph-dpill" role="tablist" data-spot="disctabs">${[A.discover_live, A.discover_following, A.discover_clips].map((n, k) => `<button type="button" role="tab" data-disctab="${k}" aria-selected="${S.discTab === k}">${esc(n)}</button>`).join('')}</div>`
    if (!list.length) return `${head(A.tab_discover)}<div class="ph-disc">${pill}<p class="ph-empty">${esc(P.ui.noFollowed)}</p></div>`
    const k = ((S.disc % list.length) + list.length) % list.length
    const i = list[k]
    const c = CH[i]
    const title = clip ? P.clips[k % 2] : P.titles[c.t]
    const badge = clip
      ? `<span class="ph-drow"><span class="ph-dbadge clip">${esc(P.ui.clip)}</span><span class="ph-dview">0:30</span></span>`
      : `<span class="ph-drow"><span class="ph-dbadge">${esc(A.live_badge)}</span><span class="ph-dview"><i></i>${esc(compact(c.viewers))}</span></span>`
    return `${head(A.tab_discover)}<div class="ph-disc" style="--h:${c.hue}">
      ${pill}
      <div class="ph-dvideo"><button class="ph-thumbbtn" type="button" data-go="player" data-ch="${i}"${clip ? ` data-vod="1" data-title="${esc(title)}"` : ''} data-spot="card" aria-label="${esc(c.name)}, ${esc(title)}">${thumb(i)}</button>${muteBtn()}</div>
      <div class="ph-dinfo">${badge}<b>${esc(c.name)}</b><span class="ph-dtitle">${esc(title)}</span><span class="ph-dlang">${esc(langLabel())}</span><small>${pi('pad', 12)}${esc(P.cats[c.c].toLocaleUpperCase(lang))}</small></div>
      <div class="ph-drail"><button class="ph-davbtn" type="button" data-go="channel" data-ch="${i}" aria-label="${esc(c.name)}">${avatar(i, 38)}</button><small><i></i>${esc(compact(c.viewers))}</small><span aria-hidden="true">${pi('share', 18)}</span><span aria-hidden="true">${pi('dots', 18)}</span></div>
      <div class="ph-discnav" data-spot="discnav"><button type="button" data-disc="-1" aria-label="${esc(P.ui.prev)}">${pi('up', 14)}</button><span>${k + 1}/${list.length}</span><button type="button" data-disc="1" aria-label="${esc(P.ui.next)}">${pi('down', 14)}</button></div>
    </div>`
  },

  search() {
    return `${head(A.tab_search)}<div class="ph-scroll">
      <div class="ph-srow"><label class="ph-search" data-spot="field">${pi('search', 14)}<input type="search" data-query value="${esc(S.query)}" placeholder="${esc(A.ph_search)}" aria-label="${esc(A.ph_search)}" autocomplete="off" spellcheck="false"></label><button type="button" class="ph-sbtn" data-dosearch>${esc(A.btn_search)}</button></div>
      <div class="ph-results">${results()}</div></div>`
  },

  vods() {
    const dls = [...S.dls].map(([key, p]) => {
      const [i, k] = key.split('-').map(Number)
      const meta = p >= 100
        ? `<span class="ph-ok">${pi('check', 11)}${esc(P.ui.done)}</span>`
        : `<span class="ph-bar2"><i style="width:${p}%"></i></span>${esc(nf({ style: 'percent' }).format(p / 100))}`
      return vodRow(i, P.vods[k], meta, `<span class="ph-dur">${esc(dur(VOD_LEN[k]))}</span>`)
    }).join('')
    const hist = S.hist.map(([i, k, p], n) => vodRow(i, P.vods[k],
      `<span class="ph-nw">${pi('clock', 9)}${esc(dur(Math.round((VOD_LEN[k] * p) / 100)))} / ${esc(dur(VOD_LEN[k]))}</span><span class="ph-nw">${pi('eye', 9)}${esc(compact(VOD_VIEWS[k]))}</span>`,
      progress(p), `<button class="ph-round ph-trash" type="button" data-del="${n}" aria-label="${esc(A.btn_clear)} : ${esc(P.vods[k])}">${pi('trash', 14)}</button>`)).join('')
    return `${head(A.tab_library)}<div class="ph-scroll">
      ${dls ? `<section class="ph-sec" data-spot="downloads"><h4>${pi('dl', 15)}${esc(A.dl_section)}</h4>${dls}</section>` : ''}
      <section class="ph-sec" data-spot="history"><h4>${pi('vods', 15)}${esc(`${nf().format(S.hist.length)} ${A.vods}`)}${S.hist.length ? `<button type="button" class="ph-clear" data-clearhist>${esc(A.btn_clear)}</button>` : ''}</h4>${hist}</section>
    </div>`
  },

  settings() {
    const close = `<button class="ph-round" type="button" data-back aria-label="${esc(A.close)}">${pi('close', 13)}</button>`
    const pg = S.setPage
    if (!pg) {
      const rows = SET_ROWS.map(([id, t, s, icon, h]) => `<button type="button" class="ph-srow2" data-page="${id}"><span class="ph-sicon" style="${h == null ? '--bg:#2e2e33;--fg:#c4c4cc' : `--bg:hsl(${h} 42% 19%);--fg:hsl(${h} 88% 66%)`}">${pi(icon, 15)}</span><span class="ph-meta"><b>${esc(A[t])}</b><small>${esc(A[s])}</small></span>${pi('chev', 13)}</button>`).join('')
      return `<div class="ph-sp"><div class="ph-sphead"><b class="ph-title">${esc(A.settings)}</b>${close}</div><div class="ph-scroll">
        <div class="ph-acct" data-spot="account"><span class="ph-acctav">${pi('user', 22)}</span><span class="ph-meta"><b>${esc(P.ui.you)}</b><small><i class="ph-dot"></i>${esc(A.connected)}</small></span></div>
        <div class="ph-card ph-rows">${rows}</div></div></div>`
    }
    const row = SET_ROWS.find((r) => r[0] === pg)
    const body = PAGES[pg] ? PAGES[pg]() : `<div class="ph-card"><p class="ph-note">${esc(A[row[2]])}</p></div>`
    return `<div class="ph-sp"><div class="ph-sphead">${backBtn('data-page="main"')}<b>${esc(A[row[1]])}</b>${close}</div><div class="ph-scroll">${body}</div></div>`
  },
}

/** L'heure d'un message du chat (inventée), et la taille choisie dans Chat. */
const clock = (k) => new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(Date.UTC(2026, 11, 19, 20, 41 + k))
const chatSize = () => `--fs:${S.fs}px;--es:${S.es}`
const day = (y, m, d, o = { day: 'numeric', month: 'long' }) => new Intl.DateTimeFormat(lang, { ...o, timeZone: 'UTC' }).format(Date.UTC(y, m - 1, d))
const ago = (n, unit) => new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-n, unit)
const pct = (x) => nf({ style: 'percent' }).format(x)
const stat = (icon, label, value) => `<span class="ph-stat">${pi(icon, 13)}<b>${esc(value)}</b><small>${esc(label)}</small></span>`
const linkRow = (icon, label) => `<div class="ph-setrow ph-link">${pi(icon, 14)}<span>${esc(label)}</span>${pi('ext', 12)}</div>`
const btnRow = (icon, label, attr = '', cls = '') => `<${attr ? 'button type="button"' : 'div'} class="ph-setrow ph-btnrow${cls}" ${attr}>${icon ? pi(icon, 13) : ''}<span>${esc(label)}</span></${attr ? 'button' : 'div'}>`
const slider = (key, label, min, max, step, value) => `<label class="ph-slider"><span><b>${esc(label)}</b><em data-val="${key}">${esc(pct(key === 'fs' ? value / 11.5 : value))}</em></span><input type="range" data-range="${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
/** Versions affichées dans À propos et les Nouveautés, avec leur date. */
const VERSIONS = [['1.7.5', [2026, 12, 17]], ['1.7.4', [2026, 12, 12]]]

const cardHead = (icon, title) => `<h5><span class="ph-hic">${pi(icon, 13)}</span>${esc(title)}</h5>`
/** Les pages des réglages qu'on peut ouvrir dans le téléphone. */
const PAGES = {
  general: () => `
    <div class="ph-card">${cardHead('globe', A.language)}
      <div class="ph-setrow ph-btnrow"><span>${esc(A.app_language)}</span><em>${esc(langName)}</em>${pi('chev', 12)}</div>
      <div class="ph-setrow"><span class="ph-meta"><b>${esc(A.top_lang)}</b><small>${esc(sub(A.top_lang_sub, 'l', langLabel()))}</small></span><span class="ph-pillsel">${esc(A.lang_auto)}${pi('updown', 11)}</span></div>
      ${toggle(A.home_list, A.home_list_sub, 'data-list', S.list)}
      ${toggle(A.show_recent, A.show_recent_sub, 'data-recenton', S.recentOn)}
    </div>
    <div class="ph-card">${cardHead('grid', A.cust_title)}<p class="ph-note">${esc(A.cust_sub)}</p><div class="ph-setrow ph-btnrow"><span>${esc(A.cust_open)}</span>${pi('chev', 12)}</div></div>
    <div class="ph-card">${cardHead('eyeoff', A.hidden_title)}<p class="ph-note">${esc(A.hidden_sub)}</p><p class="ph-note">${esc(A.hidden_empty)}</p><div class="ph-setrow ph-btnrow"><span>${esc(A.hidden_tags)}</span>${pi('chev', 12)}</div></div>
    <div class="ph-card" data-spot="accent">${cardHead('palette', A.appearance)}<div class="ph-setrow ph-col"><span>${esc(A.accent_color)}</span><span class="ph-swatches">${ACCENTS.map(([h], k) => `<button type="button" data-acc="${k}" style="--sw:#${h}" aria-label="${esc(A[ACCENT_KEYS[k]])}" aria-pressed="${k === S.acc}"></button>`).join('')}</span></div></div>`,
  player: () => `
    <div class="ph-card">${cardHead('play', A.player_section)}
      ${toggle(A.immersive_player, A.immersive_player_sub, 'data-opt="imm"', S.opt.imm)}
      ${toggle(A.low_latency, A.low_latency_sub, 'data-opt="ll"', S.opt.ll)}
    </div>
    <div class="ph-card" data-spot="order">${cardHead('antenna', A.live_source_order)}<p class="ph-note ph-clamp">${esc(A.live_source_order_sub)}</p>
      <ol class="ph-order">${S.order.map((k, pos) => `<li><button type="button" data-first="${k}"${pos === 0 ? ' aria-current="true"' : ''}><em>${esc(nf().format(pos + 1))}</em>${esc(P.ui.sources[k])}</button></li>`).join('')}</ol></div>`,
  labs: () => `<div class="ph-card" data-spot="notif">${toggle(A.notif_live, A.notif_live_sub, 'data-notif', S.notif)}</div>`,
  account: () => `
    <div class="ph-card">${cardHead('user', A.twitch_account)}
      <div class="ph-setrow"><span class="ph-meta"><b>${esc(A.account_api)}</b><small>${esc(A.account_api_sub)}</small></span><span class="ph-okpill">${pi('check', 11)}</span></div>
      ${btnRow('', A.btn_logout, '', ' ph-danger')}
      <div class="ph-setrow"><span class="ph-meta"><b>${esc(A.switch_account)}</b><small>${esc(A.switch_account_sub)}</small></span>${pi('chev', 12)}</div>
      ${opt('sync', 'cfg_sync_settings', 'cfg_sync_settings_sub')}
      <div class="ph-setrow"><span class="ph-meta"><b>${esc(A.account_web)}</b><small>${esc(A.account_web_sub)}</small></span><span class="ph-okpill">${pi('check', 11)}</span></div>
    </div>
    <div class="ph-card">${cardHead('chart', A.usage_section)}<p class="ph-note">${esc(A.usage_tap_refresh)}</p>${btnRow('refresh', A.usage_refresh)}${opt('share', 'usage_share', 'usage_share_sub')}</div>`,
  chat: () => `
    <div class="ph-card">${cardHead('chats', A.chat_behavior)}
      ${opt('chatOff', 'cfg_chat_off', 'cfg_chat_off_sub')}${opt('input', 'cfg_chat_input', 'cfg_chat_input_sub')}${opt('recent', 'cfg_recent')}
      ${opt('deleted', 'cfg_deleted', 'cfg_deleted_sub')}${opt('bots', 'hide_bots')}${opt('gifts', 'hide_gift_subs', 'hide_gift_subs_sub')}
      <div class="ph-setrow ph-col"><span class="ph-meta"><b>${esc(A.muted_words)}</b><small>${esc(A.muted_words_sub)}</small></span><span class="ph-fieldmock"></span></div>
    </div>
    <div class="ph-card">${cardHead('sparkle', A.customize)}
      ${opt('pinned', 'cfg_pinned', 'cfg_pinned_sub')}${opt('follow', 'cfg_follow', 'cfg_follow_sub')}${opt('streak', 'cfg_streak', 'cfg_streak_sub')}${opt('events', 'cfg_events', 'cfg_events_sub')}${opt('raids', 'cfg_raids', 'cfg_raids_sub')}
    </div>
    <div class="ph-card">${cardHead('textsize', A.chat_sizing)}
      ${opt('ts', 'cfg_timestamps', 'cfg_timestamps_sub')}
      ${slider('fs', A.cfg_font_size, 9.5, 15.5, 0.5, S.fs)}${slider('es', A.cfg_emote_scale, 0.5, 2, 0.1, S.es)}
      <p class="ph-sample" style="${chatSize()}">${S.opt.ts ? `<time>${esc(clock(0))}</time>` : ''}<b style="color:hsl(20 75% 72%)">${esc(P.chat[0][0])}</b> ${esc(P.chat[0][1]).replace(/\[e\]/g, EMOTE)}</p>
    </div>`,
  drops: () => {
    const row = (k, n, t) => {
      const done = n >= t
      const end = done ? (S.claimed ? `<span class="ph-claimed">${pi('check', 11)}${esc(A.drops_claimed)}</span>` : `<button type="button" class="ph-claim" data-claim>${esc(A.drops_claim)}</button>`) : ''
      return `<div class="ph-drop"><span class="ph-box" style="--h:${k ? 190 : 40}"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[k + 1]}</svg></span><span class="ph-meta"><b>${esc(P.rewards[k])}</b><small>${esc(sub(sub(A.drops_minutes, 'n', nf().format(n)), 't', nf().format(t)))}</small><span class="ph-dbar"><i style="width:${Math.round((n / t) * 100)}%"></i></span></span>${end}</div>`
    }
    return `
    <div class="ph-card">${opt('dprog', 'drops_progress', 'drops_progress_sub')}${opt('dauto', 'drops_autoclaim', 'drops_autoclaim_sub')}${opt('dnotif', 'drops_notify', 'drops_notify_sub')}</div>
    <div class="ph-card">${cardHead('box', A.drops_in_progress)}
      <div class="ph-camp"><span class="ph-box" style="--h:250"><svg viewBox="0 0 160 90" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${ART[0]}</svg></span><span class="ph-meta"><b>${esc(P.cats[0])}</b><small><i class="ph-dot ph-livedot"></i>${esc(sub(A.drops_now, 'c', CH[0].name))}</small><small>${esc(sub(A.drops_ends, 'd', day(2026, 12, 31)))}</small></span></div>
      ${row(0, 60, 60)}${row(1, 45, 120)}
    </div>
    <div class="ph-card">${cardHead('calendar', A.drops_available)}<p class="ph-note ph-clamp">${esc(A.drops_available_sub)}</p></div>`
  },
  points: () => {
    const ch = [[0, 5240, 860, 12, 2, 'hour'], [2, 3180, 525, 7, 1, 'day'], [1, 1410, 230, 3, 4, 'day']]
    return `
    <p class="ph-note ph-clamp">${esc(A.pt_note)}</p>
    <div class="ph-card">${cardHead('points', A.pt_now)}
      <div class="ph-prow">${avatar(0, 32)}<span class="ph-meta"><b>${esc(CH[0].name)}</b><small><i class="ph-dot ph-livedot"></i>${esc(`${dur(72)} · +${nf().format(540)}`)}</small></span></div>
    </div>
    <div class="ph-card">${cardHead('chart', A.pt_total)}<p class="ph-note">${esc(sub(A.pt_since, 'd', day(2026, 12, 1)))}</p>
      <div class="ph-stats">${stat('clock', A.pt_watched, dur(1615))}${stat('points', A.pt_earned, `+${nf().format(9830)}`)}${stat('gift', A.pt_chests, nf().format(22))}</div>
    </div>
    <div class="ph-card">${cardHead('list', A.pt_channels)}
      ${ch.map(([i, pts, min, chests, n, unit]) => `<div class="ph-prow">${avatar(i, 28)}<span class="ph-meta"><b>${esc(CH[i].name)}</b><small>${esc(ago(n, unit))}</small></span><span class="ph-pend"><b>+${esc(nf().format(pts))}</b><small>${esc(`${dur(min)} · 🎁 ${nf().format(chests)}`)}</small></span></div>`).join('')}
    </div>`
  },
  recap: () => `
    <p class="ph-note ph-clamp">${esc(A.recap_intro)}</p>
    <div class="ph-card ph-recap"><span class="ph-year">${esc(nf({ useGrouping: false }).format(2026))}</span><b class="ph-big">${esc(sub(A.recap_hours_short, 'n', nf().format(312)))}</b>
      ${[[0, 118], [2, 64], [3, 41]].map(([i, h], k) => `<div class="ph-prow"><em class="ph-rank">${esc(nf().format(k + 1))}</em>${avatar(i, 28)}<span class="ph-meta"><b>${esc(CH[i].name)}</b></span><span class="ph-pend"><b>${esc(sub(A.recap_hours_short, 'n', nf().format(h)))}</b></span></div>`).join('')}
      <div class="ph-prow">${EMOTE}<span class="ph-meta"><b>${esc(sub(A.recap_times, 'n', nf().format(1204)))}</b></span></div>
    </div>
    <div class="ph-card">${linkRow('calendar', A.recap_full)}</div>`,
  about: () => `
    <div class="ph-card">${cardHead('info', A.about)}
      <div class="ph-setrow"><b class="ph-appname">TwitchUnblock</b><span class="ph-vpill">${esc(VERSIONS[0][0])}${pi('copy', 11)}</span></div>
      ${S.upChecked ? `<div class="ph-setrow ph-btnrow ph-good">${pi('check', 13)}<span>${esc(A.update_none)}</span></div>` : btnRow('refresh', A.update_check, 'data-upcheck')}
      ${opt('upal', 'cfg_update_alerts', 'cfg_update_alerts_sub')}
      <p class="ph-note">${esc(A.about_desc)}</p>
      <p class="ph-note ph-vibe">${pi('sparkle', 12)}<span class="ph-clamp">${esc(A.vibecoded)}</span></p>
      ${linkRow('code', A.source_ios)}${linkRow('globe', A.web_version)}${linkRow('chats', A.discord_join)}${linkRow('cup', A.kofi_support)}
      <p class="ph-note">${esc(A.not_affiliated)}</p>
      ${btnRow('bug', A.feedback)}${btnRow('play', A.ob_replay)}${btnRow('list', A.show_logs)}
    </div>
    <div class="ph-card">${cardHead('gear', A.expert)}
      <div class="ph-setrow ph-col"><span class="ph-meta"><b>${esc(A.expert_worker)}</b><small>${esc(A.expert_worker_sub)}</small></span><span class="ph-fieldmock" dir="ltr">${esc(A.expert_worker_ph)}</span></div>
      ${btnRow('check', A.expert_check)}
    </div>`,
  changelog: () => VERSIONS.map(([v, d], k) => `
    <div class="ph-card ph-change"><div class="ph-chead"><b>${esc(v)}</b>${k === 0 ? `<span class="ph-inst">${esc(A.changelog_installed)}</span>` : ''}<small>${esc(day(...d, { dateStyle: 'medium' }))}</small></div>
      <ul class="ph-bullets">${P.changes[k].map((c) => `<li>${esc(c)}</li>`).join('')}</ul></div>`).join(''),
}

/** Le menu ⋯ du lecteur, et la qualité ou la source à choisir. */
function sheet() {
  if (!S.sheet) return ''
  let title = ''
  let body
  if (S.sheet === 'menu') {
    const vod = !!top().vod
    const row = (icon, label, value, attrs) => `<button type="button" class="ph-mrow" ${attrs}>${pi(icon, 16)}<span>${esc(label)}</span>${value ? `<em>${esc(value)}</em>${pi('chev', 12)}` : ''}</button>`
    body = [
      row('hd', A.quality, QUALITIES[S.q], 'data-sheet="quality" data-spot="quality"'),
      vod ? '' : row('antenna', A.live_source, P.ui.sources[S.src], 'data-sheet="source" data-spot="source"'),
      row('speed', A.speed, `${nf().format(1)}×`, 'data-close'),
      row('moon', A.sleep_timer, '', 'data-close'),
      row('share', A.share, '', 'data-close'),
      row('scissors', A.clip_create, '', 'data-close'),
      vod ? row('dl', A.dl_download, '', 'data-close') : '',
      row('flag', A.report_problem, '', 'data-close'),
    ].join('')
  } else {
    const q = S.sheet === 'quality'
    const items = q ? QUALITIES.map((n, k) => [k, k === 0 ? `${n} (${P.ui.best})` : n]) : S.order.map((k) => [k, P.ui.sources[k]])
    const cur = q ? S.q : S.src
    title = q ? A.quality : A.live_source
    body = items.map(([k, n]) => `<button type="button" class="ph-pick" data-pick="${k}" aria-pressed="${k === cur}">${esc(n)}${k === cur ? pi('check', 16) : ''}</button>`).join('')
  }
  return `<div class="ph-sheetwrap"><button class="ph-backdrop" type="button" data-close aria-label="${esc(A.close)}"></button><div class="ph-sheet" role="dialog" aria-label="${esc(title || A.quality)}"><i class="ph-grab" aria-hidden="true"></i>${title ? `<b>${esc(title)}</b>` : ''}${body}</div></div>`
}

/** Mini-lecteur : le live en image dans l'image reste en coin quand on quitte le lecteur. */
function mini() {
  if (S.pip == null || top().s === 'player') return ''
  return `<div class="ph-mini"><button class="ph-thumbbtn" type="button" data-go="player" data-ch="${S.pip}" aria-label="${esc(CH[S.pip].name)}">${thumb(S.pip, livePill())}</button><button class="ph-glass ph-miniclose" type="button" data-unpip aria-label="${esc(A.pb_pip)}" aria-pressed="true">${pi('close', 11)}</button></div>`
}

const tabbar = () => `<nav class="ph-tabs">${TABS.map((s, k) => `<button type="button" data-tab="${s}"${S.stack[0].s === s ? ' aria-current="page"' : ''}>${pi(s, 21)}<span>${esc(A[TAB_KEYS[k]])}</span></button>`).join('')}</nav>`

function phoneHTML(nav) {
  const s = top().s
  const [acc, accL] = ACCENTS[S.acc]
  return `<div class="phone" style="--acc:#${acc};--acc-l:#${accL}"><div class="ph-screen">
    <div class="ph-status" aria-hidden="true"><span>20:00</span><i class="ph-island"></i><span class="ph-batt"><i></i></span></div>
    <div class="ph-view${nav ? ' ph-nav' : ''}" tabindex="-1" data-screen="${s}">${SCREENS[s]()}</div>
    ${mini()}${s === 'player' || s === 'settings' ? '' : tabbar()}${sheet()}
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
  A = APP[l] ?? APP.en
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
  S.homeTab = 0
  S.setPage = null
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
const KEYS = ['data-tab', 'data-sheet', 'data-follow', 'data-bell', 'data-mute', 'data-pip', 'data-chantab', 'data-disctab', 'data-disc', 'data-vote', 'data-dl', 'data-first', 'data-acc', 'data-hometab', 'data-feed', 'data-scope', 'data-list', 'data-recenton', 'data-opt', 'data-notif', 'data-unrecent', 'data-claim', 'data-upcheck']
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
  else if (d.go) {
    S.stack.push({ s: d.go, ch: d.ch != null ? +d.ch : top().ch, vod: d.vod === '1', title: d.title, cat: d.cat != null ? +d.cat : undefined })
    if (d.go === 'channel') S.chanTab = 0
    if (d.go === 'settings') S.setPage = null
    if (d.go === 'channel' && d.ch != null) S.recent = [+d.ch, ...S.recent.filter((x) => x !== +d.ch)].slice(0, 4)
    nav = true
  }
  else if ('back' in d) { if (S.stack.length > 1) S.stack.pop(); nav = true }
  else if (d.page) { S.setPage = d.page === 'main' ? null : d.page; nav = true }
  else if (d.sheet) { S.sheet = d.sheet; focus = S.sheet === 'menu' ? '.ph-mrow' : '[data-pick][aria-pressed="true"]' }
  else if ('close' in d || d.pick) {
    if (d.pick) S.sheet === 'quality' ? (S.q = +d.pick) : (S.src = +d.pick)
    focus = '[data-sheet="menu"]'
    S.sheet = null
  }
  else if (d.hometab) S.homeTab = +d.hometab
  else if (d.feed) S.feed = +d.feed
  else if (d.scope) S.scope = +d.scope
  else if ('list' in d) S.list = !S.list
  else if ('recenton' in d) S.recentOn = !S.recentOn
  else if (d.opt) S.opt[d.opt] = !S.opt[d.opt]
  else if ('claim' in d) { S.claimed = true; focus = '.ph-view' }
  else if ('upcheck' in d) { S.upChecked = true; focus = '.ph-view' }
  else if ('notif' in d) S.notif = !S.notif
  else if ('bell' in d) S.bell = !S.bell
  else if (d.follow) { const i = +d.follow; S.followed.has(i) ? S.followed.delete(i) : S.followed.add(i) }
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
  else if (d.del) { S.hist.splice(+d.del, 1); focus = '.ph-view' }
  else if ('clearhist' in d) { S.hist = []; focus = '.ph-view' }
  else if (d.unrecent) { S.recent = S.recent.filter((x) => x !== +d.unrecent); focus = '[data-query]' }
  else if ('clearrecent' in d) { S.recent = []; focus = '[data-query]' }
  else if ('dosearch' in d) focus = '[data-query]'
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
    S.sheet = null
    return renderPhone({ focus: '[data-sheet="menu"]' })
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
  const r = e.target.closest?.('.phone [data-range]')
  if (r) {
    const k = r.dataset.range
    S[k] = +r.value
    document.querySelector(`.phone [data-val="${k}"]`).textContent = pct(k === 'fs' ? S.fs / 11.5 : S.es)
    document.querySelector('.phone .ph-sample')?.setAttribute('style', chatSize())
    return
  }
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
