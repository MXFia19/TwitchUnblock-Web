// ═══════════════════════════════════════════════════════════════════════════
//  État persistant (localStorage).
//
//  Les clés `twitch_token`, `twitch_vod_history`, `twitch_use_proxy` et
//  `vod_progress_<id>` sont celles de l'ancienne version du site : on les
//  reprend telles quelles, pour que l'historique et la connexion de chacun
//  survivent à la mise à jour — et restent compatibles avec la sauvegarde
//  du Worker, qui stocke exactement ce format.
// ═══════════════════════════════════════════════════════════════════════════

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

function write(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)) } catch { /* quota, mode privé */ }
}

// Temps regardé (store.watchScores) : demi-vie du score, nombre de chaînes gardées.
const WATCH_HALF_LIFE = 30 * 86_400_000
const WATCH_MAX = 300

// Exportées pour la synchro des réglages (main.js) : une section encore aux
// valeurs par défaut ne part pas au serveur.
export const DEFAULT_PREFS = {
  lang: null,
  topLang: null,
  catLang: null,     // langue des directs dans Explorer et dans les catégories ; null = toutes
  homeList: false,   // accueil en liste (façon Twitch) plutôt qu'en grille
  followRail: true, // colonne des chaînes suivies à gauche (écran de 1200 px ou plus) ; false : fermée
  followRailMini: false, // cette colonne réduite aux photos de profil
  localFollows: [],  // chaînes suivies sans compte Twitch (sur cet appareil)
  pinned: [],        // streamers épinglés en tête des suivis (logins en minuscules)     // langue du top des lives ; null = celle de l'appareil
  pinnedByViewers: true, // leurs directs triés entre eux par spectateurs (sinon : ordre d'épinglage)
  // Ordre des chaînes suivies (après les épinglées) : 'viewers' (par
  // spectateurs, comme sur Twitch) ou 'watched' (les plus regardées sur cet
  // appareil, voir watchScores ; carte de minicolt21).
  followSort: 'viewers',
  timestamps: false,
  // Fond alterné des lignes du chat (comme 7TV/BTTV) : null = coupé, sinon
  // une teinte de CHAT_ALT_COLORS (chat/view.js).
  chatAltBg: null,
  fsChat: 'right-full', // chat sur l'image en plein écran : côté (left/right) et hauteur (full/top/bottom)
  fsChatWidth: 0, // largeur de ce chat en % de l'écran (poignée) ; 0 : par défaut, min(340px, 34vw)
  fsChatHeight: 0, // sa hauteur dans un coin (top/bottom), en % de l'écran (poignée) ; 0 : par défaut, la moitié
  // Chat masqué d'office en entrant en plein écran (cartes de
  // dereforestationalizings) : C ou le bouton du chat le rouvrent, il
  // revient à la sortie. Comme « Chat : masqué » en paysage dans l'app.
  fsChatHide: false,
  // « Couper le chat » : vidéo seule, ni chat ni bouton pour le rouvrir.
  chatOff: false,
  timeFormat: 'auto', // heure du chat : 'auto' (celle de l'appareil), '12' ou '24'
  keepDeleted: true,
  loadHistory: true,
  chatSize: 14,
  chatOpen: true,
  shareUsage: true,
  chatSync: true,
  multiChat: true,   // multi-live : chat du direct qui a le son (grand écran)
  autoRaid: true,
  clickPause: true,  // un clic sur la vidéo met en pause (ordinateur)
  theatreBar: false, // mode théâtre : barre du haut toujours là (sinon avec les commandes)
  // Faible latence : le direct au plus près (4 s environ). Coupé, ~10 s de
  // retard, sans saccades sur une connexion lente (Player.extraBehind).
  lowLatency: true,
  // Page d'une chaîne en direct : aperçu muet du direct (chanpreview.js).
  channelPreview: true,
  // Onglet caché 10 s : la plus basse qualité vidéo, celle d'avant au retour
  // (Player.onVisibility). Coupé par défaut.
  bgDataSaver: false,
  // … et en son seul plutôt qu'à la plus basse qualité (carte de chippooo :
  // le son du 160p est mauvais). Coupé par défaut.
  bgAudioOnly: false,
  // « Journal détaillé » (journal.js) : bien plus de lignes, jointes aux
  // signalements. Coupé par défaut ; propre à ce navigateur (ni sauvegarde,
  // ni réglages par défaut d'une installation Docker).
  detailedLog: false,
  showRecent: true,  // raccourcis vers les chaînes ouvertes récemment (onglet Streamer)
  // « Chaînes live pour toi » et « Les spectateurs de … regardent aussi »
  // (recs.js), sur cet appareil : pas synchronisé avec l'app.
  showRecommendations: true,
  // Chaînes de Twitch et de Kick : accueil, navigation, recherche, colonne et
  // chaînes suivies. L'un des deux reste toujours affiché.
  showTwitch: true,
  showKick: true,
  // Durée du direct sous les spectateurs, dans la colonne des chaînes suivies.
  sidebarTime: true,
  // La vidéo continue en petit dans un coin quand on quitte sa page.
  miniPlayer: true,
  // « Reprendre les VODs » : position retenue dans chaque VOD, rangée
  // « Reprendre » de l'accueil, barre violette des vignettes. Coupé : rien
  // n'est lu ni écrit (ce qui était gardé reste, pour le jour où il revient).
  vodProgress: true,
  highlightWords: [],
  // Messages de suite de la même personne : son nom une seule fois.
  groupMessages: true,
  // Images des liens du chat (sites connus seulement).
  chatImages: false,
  hideBots: false,
  // « X a offert un sub à Y » masqués (le résumé d'un lot reste). Coupé par défaut.
  hideGiftSubs: false,
  // Séries de visionnage partagées dans le chat (USERNOTICE viewermilestone,
  // « X a regardé N directs d'affilée ») masquées. Coupé par défaut.
  hideWatchStreaks: false,
  // Messages « Mettre mon message en évidence » (points de chaîne) affichés
  // comme les autres, sans fond ni trait de couleur. Coupé par défaut.
  plainHighlights: false,
  hideCommands: false,
  mutedWords: [],
  blockedUsers: [],
  // Emotes affichées comme leur mot (fiche d'une emote → « Masquer cette
  // emote ») : codes exacts, plus récentes en dernier, 200 au plus. Même
  // nom que dans l'app iPhone (synchro des réglages, sauvegarde).
  hiddenEmotes: [],
  // Emotes favorites (étoile de leur fiche) : onglet « Favoris » du
  // sélecteur. Codes exacts, plus récentes en dernier, 100 au plus ; même
  // nom que dans l'app iPhone.
  favoriteEmotes: [],
  volume: 1,
  muted: false,
  // Qualité préférée : 'auto', 'source', une hauteur ('1080', '720'…) ou
  // 'audio' — mêmes valeurs que l'app iOS dans la sauvegarde.
  qualityPref: 'auto',
  // Qualités supérieures (1440p et plus) par l'extension TwitchUnblock
  // Connect 0.2.0 (hq.js) : coupé par défaut, comme dans l'app.
  higherQualities: false,
  // Compresseur audio du lecteur (menu ⚙ du lecteur, player.js).
  audioCompressor: false,
  // « Sans compte Twitch » : plus d'invitation à se connecter tant qu'aucun
  // compte ne l'est (Réglages → Général ; même idée que dans l'app).
  hideAccount: false,
  // Boutons de la barre du haut masqués : 'discord', 'kofi', 'feedback'
  // (Réglages → Apparence → En-tête). Tous affichés par défaut ; ils restent
  // dans Réglages → À propos. Propre à cet appareil (pas synchronisé) ; même
  // nom que dans l'app iPhone.
  hiddenHeader: [],
  // Sans pub avec mon abonnement (ou Turbo) : tout le direct par le compte
  // de l'extension 0.3.0 quand Twitch ne lui sert pas de pub (hq.js).
  subAdFree: true,
  // Pendant les pubs : direct en 360p — les pauses pub de la source
  // habituelle passées sur le flux autoplay de Twitch (adbackup.js), comme
  // dans l'app ; activé par défaut.
  adBackup: true,
  vodSpeed: 1,       // vitesse des VODs, retenue d'une VOD à l'autre
  // Masqués du top et des catégories, plus récents d'abord ; `at` en
  // millisecondes, comme l'app iOS (sauvegarde : clé racine `hidden`).
  hiddenChannels: [],    // { login (minuscules), name, at }, 500 au plus
  hiddenCategories: [],  // { id, name, box, at }, 200 au plus
  // Tags masqués (demande fb_mwpac0z4) : noms en minuscules, sans « # »,
  // 100 au plus. Les lives qui en portent un sortent du top et des lives
  // d'une catégorie. Section « common » de la synchro, comme dans l'app.
  hiddenTags: [],
  // Synchroniser mes réglages (compte connecté) : voir main.js. Propre à
  // cet appareil, jamais synchronisé lui-même.
  syncSettings: true,
  // Web app sur iPhone et iPad : notification de live touchée ouverte dans
  // l'app ('app' : TwitchUnblock, 'test' : TU Test) ; null = sur le site.
  // Propre à cet appareil (l'app n'est peut-être pas installée ailleurs).
  notifApp: null,
}

/** Réglages enregistrés, avec la qualité d'avant le réglage « Qualité
 *  préférée » (`quality`, le nom exact : « 720p60 ») reprise en préférence,
 *  en hauteur — « 720p60 » vaut alors aussi pour une chaîne en 720p30. */
function readPrefs() {
  const saved = read('tu_prefs', {})
  if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return {}
  if (typeof saved.quality === 'string') {
    if (saved.qualityPref === undefined) saved.qualityPref = qualityPrefOf(saved.quality)
    delete saved.quality
  }
  return saved
}

/** Nom d'une qualité → valeur du réglage (aussi pour une sauvegarde d'avant). */
export function qualityPrefOf(name) {
  const s = String(name).toLowerCase()
  if (s === 'auto') return 'auto'
  if (s.includes('source') || s === 'chunked') return 'source'
  if (s.includes('audio')) return 'audio'
  const m = s.match(/(\d+)p/) || s.match(/\d+x(\d+)/)
  return m && Number(m[1]) > 0 ? String(Number(m[1])) : 'auto'
}

export const store = {
  // ── Session Twitch ──────────────────────────────────────────────────────
  // try/catch : stockage bloqué (navigation privée stricte…) ne doit pas
  // empêcher le site de démarrer.
  get token() { try { return localStorage.getItem('twitch_token') } catch { return null } },
  set token(v) {
    try {
      if (v) localStorage.setItem('twitch_token', v)
      else localStorage.removeItem('twitch_token')
    } catch {}
  },


  // ── Préférences ─────────────────────────────────────────────────────────
  prefs: { ...DEFAULT_PREFS, ...readPrefs() },
  /** Réglages par défaut d'une instance auto-hébergée (SITE_DEFAULTS, voir
   *  applySiteDefaults dans main.js) : pris pour ceux que ce navigateur n'a
   *  jamais enregistrés. `validators` : un contrôle par réglage ; une valeur
   *  refusée (undefined) est ignorée. */
  applyDefaults(defaults, validators) {
    const saved = readPrefs()
    for (const [k, valid] of Object.entries(validators)) {
      if (!Object.hasOwn(defaults, k) || Object.hasOwn(saved, k)) continue
      const v = valid(defaults[k])
      if (v !== undefined) this.prefs[k] = v
    }
  },
  /** Appelé après chaque enregistrement des réglages (synchro, main.js). */
  onPrefsSaved: null,
  savePrefs() {
    write('tu_prefs', this.prefs)
    this.onPrefsSaved?.()
  },

  // ── Historique (VODs + streamers), même forme que l'ancien site ────────
  history: read('twitch_vod_history', []),
  // Vide, la clé disparaît : rien ne reste quand « Reprendre les VODs » et
  // « Chaînes récentes » sont coupés (demande de 4).
  saveHistory() {
    if (this.history.length) write('twitch_vod_history', this.history)
    else { try { localStorage.removeItem('twitch_vod_history') } catch {} }
  },

  /** Types d'entrées que l'historique ne garde pas dans ce navigateur :
   *  « vod » quand « Reprendre les VODs » est coupé, « channel » quand
   *  « Chaînes récentes » l'est. */
  hiddenTypes() {
    const out = new Set()
    if (this.prefs.vodProgress === false) out.add('vod')
    if (this.prefs.showRecent === false) out.add('channel')
    return out
  },

  /** Réglages ou historique réécrits par un autre onglet (événement
   *  `storage`, main.js) : relus en place. L'onglet resté ouvert réécrivait
   *  sinon les réglages entiers au moindre changement (le volume suffit),
   *  avec ses valeurs d'avant, et la perte partait au serveur et à l'iPhone.
   *  @returns {boolean} vrai si quelque chose a été relu. */
  reloadFrom(key) {
    if (key === 'tu_prefs') {
      const fresh = { ...DEFAULT_PREFS, ...readPrefs() }
      for (const k of Object.keys(this.prefs)) if (!Object.hasOwn(fresh, k)) delete this.prefs[k]
      Object.assign(this.prefs, fresh)
      return true
    }
    if (key === 'twitch_vod_history') {
      const h = read('twitch_vod_history', [])
      this.history = Array.isArray(h) ? h : []
      return true
    }
    return false
  },

  addHistory(term, type, display, extra = {}) {
    // « Reprendre les VODs » ou « Chaînes récentes » coupé : rien de ce type.
    if (this.hiddenTypes().has(type)) return
    const key = String(term).toLowerCase()
    this.history = this.history.filter((h) => String(h.term).toLowerCase() !== key)
    // `addedAt` : l'app iOS l'exige pour relire l'historique ; sans lui, un
    // seul élément venu du site faisait échouer toute la synchronisation.
    this.history.unshift({ term: String(term), type, display: display || String(term), ...extra, addedAt: Date.now() })
    if (this.history.length > 30) this.history.length = 30
    this.saveHistory()
  },

  removeHistory(term) {
    this.history = this.history.filter((h) => h.term !== term)
    this.saveHistory()
  },

  clearHistory(type) {
    this.history = this.history.filter((h) => h.type !== type)
    this.saveHistory()
  },

  /** Réglages de l'historique coupés : leurs entrées quittent ce navigateur.
   *  « Reprendre les VODs » emporte aussi les positions et les durées des
   *  VODs. Rend les entrées retirées. */
  forgetHidden() {
    const hidden = this.hiddenTypes()
    const removed = this.history.filter((h) => hidden.has(h.type))
    if (removed.length) {
      this.history = this.history.filter((h) => !hidden.has(h.type))
      this.saveHistory()
    }
    if (!hidden.has('vod')) return removed
    try {
      const keys = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k?.startsWith('vod_progress_')) keys.push(k)
      }
      for (const k of keys) localStorage.removeItem(k)
      localStorage.removeItem('tu_lengths')
    } catch {}
    return removed
  },

  // ── Progression des VODs ────────────────────────────────────────────────
  // Stockage bloqué (cookies refusés) : localStorage lève une erreur, et la
  // grille des VODs comme l'ouverture d'une VOD plantaient.
  // « Reprendre les VODs » coupé : rien n'est lu (les VODs partent du début,
  // ou du ?t= du lien) ni écrit.
  getProgress(vodId) {
    if (this.prefs.vodProgress === false) return 0
    let v = NaN
    try { v = Number.parseFloat(localStorage.getItem(`vod_progress_${vodId}`)) } catch {}
    return Number.isFinite(v) ? v : 0
  },
  setProgress(vodId, seconds) {
    if (this.prefs.vodProgress === false) return
    try { localStorage.setItem(`vod_progress_${vodId}`, String(seconds)) } catch {}
  },
  /** Position d'une VOD oubliée (× de « Reprendre », ou effacée sur un
   *  autre appareil : voir resetVodProgress, main.js). */
  forgetProgress(vodId) {
    try { localStorage.removeItem(`vod_progress_${vodId}`) } catch {}
  },
  /** Durées connues, pour dessiner la barre de progression des cartes. */
  getLength(vodId) { return read('tu_lengths', {})[vodId] ?? 0 },
  setLength(vodId, seconds) {
    // Elles ne servent qu'aux barres de progression, cachées sans la reprise.
    if (this.prefs.vodProgress === false) return
    const all = read('tu_lengths', {})
    if (all[vodId] === Math.round(seconds)) return
    all[vodId] = Math.round(seconds)
    write('tu_lengths', all)
  },

  // ── Temps regardé par chaîne (tri « Les plus regardées ») ──────────────
  // { login: [score en secondes, date du score en ms] }. Le score perd la
  // moitié de sa valeur tous les 30 jours : une chaîne qu'on ne regarde
  // plus redescend peu à peu. Sur cet appareil seulement (ni synchro, ni
  // sauvegarde), 300 chaînes au plus.
  watchScores() {
    const all = read('tu_watch_time', {})
    const now = Date.now()
    const out = {}
    if (!all || typeof all !== 'object' || Array.isArray(all)) return out
    for (const [login, v] of Object.entries(all)) {
      if (!Array.isArray(v) || !Number.isFinite(v[0]) || !Number.isFinite(v[1])) continue
      out[login] = v[0] * 0.5 ** (Math.max(0, now - v[1]) / WATCH_HALF_LIFE)
    }
    return out
  },
  /** `seconds` de lecture en plus pour la chaîne `login`. Relu avant
   *  d'écrire : un autre onglet a pu compter entre-temps. */
  addWatchTime(login, seconds) {
    const l = String(login || '').toLowerCase()
    if (!/^[a-z0-9_]{1,25}$/.test(l) || !(seconds > 0)) return
    const scores = this.watchScores()
    scores[l] = (scores[l] ?? 0) + seconds
    const now = Date.now()
    const kept = Object.entries(scores).filter(([, s]) => s >= 1).sort((a, b) => b[1] - a[1]).slice(0, WATCH_MAX)
    write('tu_watch_time', Object.fromEntries(kept.map(([k, s]) => [k, [Math.round(s), now]])))
  },

  allProgress() {
    const out = {}
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k?.startsWith('vod_progress_')) {
          const v = Number.parseFloat(localStorage.getItem(k))
          if (Number.isFinite(v)) out[k.slice('vod_progress_'.length)] = v
        }
      }
    } catch {}
    return out
  },
}
