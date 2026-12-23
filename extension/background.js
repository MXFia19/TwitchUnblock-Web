"use strict";

// ---------------------------------------------------------------------------
// TwitchUnblock Connect — arrière-plan (étape 1)
//
// Un seul fichier, chargé comme script classique : service worker sous
// Chrome / Edge / Brave, page d'événements sous Firefox. Il peut être arrêté
// à tout moment (environ 30 s sans événement) : aucune minuterie longue, et
// ce qui doit survivre à un arrêt (limites de débit, jeton d'intégrité,
// dernière prédiction vue) vit dans storage.session (mémoire du navigateur,
// jamais sur disque, fermé aux content scripts).
//
// Le site ne peut demander que la LISTE FERMÉE de PROTOCOL.md. La session
// Twitch (cookie auth-token, relu à chaque usage) et le jeton Client-Integrity
// ne sortent jamais d'ici : ni vers la page, ni vers le content script, ni
// dans un journal, ni dans un message d'erreur.
//
// Requêtes GQL reprises de l'app iOS (ChannelPointsService.swift,
// LiveEventsService.swift, TwitchGQL.swift, TwitchWebGQL.swift) : mêmes
// persisted queries (hashes), mêmes variables, mêmes en-têtes.
//
// Qualités supérieures (hq.master, hq.playlist ; 0.2.0) : la liste du direct
// au-dessus de 1080p n'est servie qu'au jeton de lecture d'un compte. Ce
// jeton, l'adresse usher et celles des playlists des variantes restent ici ;
// la page reçoit des identifiants opaques, puis chaque playlist réécrite :
// balises utiles à la lecture et adresses des segments du CDN de Twitch.
//
// Mon proxy (proxy.master, proxy.settings ; 0.6.0) : jusqu'à 5 proxys HTTP
// réglés dans la fenêtre de l'extension, comme « Mon proxy » des apps
// (LiveProxy.swift). Le jeton anonyme du direct, la liste d'usher et les
// playlists passent par le proxy ; les segments restent lus par la page en
// direct. Adresse, identifiant et mot de passe ne sortent jamais d'ici : le
// site n'apprend que les numéros des proxys réglés.
//
// Chaînes live pour toi (recs.get ; 0.7.3) : la liste de la colonne
// « Chaînes live » de twitch.tv pour le compte, lue avec la session. Le site
// ne reçoit que des chaînes en direct (pseudo, nom, avatar, titre, catégorie,
// spectateurs), jamais la session.
// ---------------------------------------------------------------------------

const api = globalThis.browser || globalThis.chrome;

const PROTOCOL = 1;
const VERSION = api.runtime.getManifest().version;
const EXTENSION_BASE = api.runtime.getURL("");
const BROWSER = EXTENSION_BASE.startsWith("moz-extension:") ? "firefox" : "chrome";

// Origines du site autorisées (PROTOCOL.md) : celles du content script du
// manifeste, rien d'autre. Le paquet publié n'a que le site
// (dev/release.mjs) ; l'aperçu Vercel de la branche de test n'est que dans
// le manifeste du dépôt, chargé à la main pour les essais.
const SITE_ORIGINS = siteOriginsOf(api.runtime.getManifest());

function siteOriginsOf(manifest) {
  const out = [];
  for (const cs of arr(manifest && manifest.content_scripts)) {
    for (const p of arr(cs && cs.matches)) {
      const m = /^(https:\/\/[a-z0-9.-]+)\/\*$/.exec(typeof p === "string" ? p : "");
      if (m && !out.includes(m[1])) out.push(m[1]);
    }
  }
  return out;
}

const TWITCH_WWW = "https://www.twitch.tv";
const GQL_URL = "https://gql.twitch.tv/gql";
const VALIDATE_URL = "https://id.twitch.tv/oauth2/validate";
// Client-ID public du site twitch.tv (dans son JS, pas un secret), le même que les apps.
const CLIENT_ID = "kimne78kx3ncx6brgo4mv6wki5h1ko";

// Persisted queries de l'app iOS, à l'identique. Seule exception : JoinRaid,
// absente de l'app (hash du projet libre TwitchChannelPointsMiner, NON vérifié).
const HASH = {
  claim: "46aaeebe02c99afdf4fc97c7c0cba964124bf6b0af229395f1f6d1feed05b3d0",             // ClaimCommunityPoints
  streaks: "7d04fbaa5bb32d193c742caa2c855dfde371a2a8cb25afed5b5c3d45f5ee9278",           // BatchGetWatchStreaks
  predictionContext: "beb846598256b75bd7c1fe54a80431335996153e358ca9c7837ce7bb83d7d383", // ChannelPointsPredictionContext
  makePrediction: "b44682ecc88358817009f20e69d75081b1e58825bb40aa53d5dbadcc17c881d8",    // MakePrediction
  viewablePoll: "e83188a3836c636393df3191665e543a03733d7c51d3ade3d85e42aa46c2bf55",      // ChannelPollContext_GetViewablePoll
  voteInPoll: "1280e27b0f3c7ae60b5714bd569771ea50635778473182e6e959e2dcfcc16e3c",        // ChannelPollContext_VoteInPoll
  dropsClaim: "a455deea71bdc9015b78eb49f4acfbce8baa7ccbedd28e549bb025bd0f751930",        // DropsPage_ClaimDropRewards (Drops.swift)
  joinRaid: "c6a332a86d1087fbbb1a8623aa01bd1313d2386e7c63be60fdb2d1901f01a4ae",          // JoinRaid (non vérifié)
  follow: "800e7346bdf7e5278a3c1d3f21b2b56e2639928f86815677a7126b093b2fdd08",            // FollowButton_FollowUser (TwitchGQL.swift)
  unfollow: "f7dae976ebf41c755ae2d758546bfd176b4eeb856656098bb40e0a672ca0d880"           // FollowButton_UnfollowUser
};

// Requêtes GQL en clair. Celles de l'app iOS, avec le login en variable au
// lieu d'être recopié dans le texte (même requête pour Twitch). N'existent
// pas côté iOS : `pointsLook` (nom et icône des points), `rewardCooldowns`
// (fin de recharge des récompenses) et `joinRaid` (repli si Twitch ne
// connaît pas le hash de JoinRaid).
const DROP_CAMPAIGN_FIELDS =
  "id name status startAt endAt accountLinkURL self { isAccountConnected } " +
  "game { displayName boxArtURL(width: 144, height: 192) }";
const Q = {
  points: "query($l: String!) { channel(name: $l) { id self { communityPoints { balance availableClaim { id } } } } }",
  pointsLook: "query($l: String!) { channel(name: $l) { communityPointsSettings { name image { url2x } } } }",
  stream: "query($l: String!) { user(login: $l) { stream { id } } }",
  predictionSelf: "query($l: String!) { channel(name: $l) { activePredictionEvents { id self { prediction { points outcome { id } } } } lockedPredictionEvents { id self { prediction { points outcome { id } } } } } }",
  predictionResolved: "query($l: String!) { channel(name: $l) { resolvedPredictionEvents(first: 3) { edges { node { id winningOutcome { id } } } } } }",
  joinRaid: "mutation JoinRaid($input: JoinRaidInput!) { joinRaid(input: $input) { raidID } }",
  // Drops.swift : dropsChannelId, refresh (inventaire), refreshAvailable
  // (tableau de bord), refreshSession ; TwitchAPI.swift : accountPlaybackToken.
  dropsChannel: "query($l: String!) { user(login: $l) { id channel { viewerDropCampaigns { id } } } }",
  dropsInventory: "query { currentUser { inventory { dropCampaignsInProgress { " + DROP_CAMPAIGN_FIELDS +
    " timeBasedDrops { id name requiredMinutesWatched benefitEdges { benefit { name imageAssetURL } }" +
    " self { hasPreconditionsMet currentMinutesWatched isClaimed dropInstanceID } } } } } }",
  dropsDashboard: "query { currentUser { dropCampaigns { " + DROP_CAMPAIGN_FIELDS +
    " timeBasedDrops { id name requiredMinutesWatched benefitEdges { benefit { name imageAssetURL } } } } } }",
  dropsSession: "query($c: ID!) { currentUser { dropCurrentSession(channelID: $c) { channel { displayName } currentMinutesWatched requiredMinutesWatched dropID } } }",
  playbackToken: "query($l: String!) { streamPlaybackAccessToken(channelName: $l, params: {platform: \"web\", playerBackend: \"mediaplayer\", playerType: \"site\"}) { value signature } }",
  // ChannelPointsService.fetchRewards.
  rewards: "query($l: String!) { channel(name: $l) { communityPointsSettings { isEnabled customRewards { " +
    "id title cost isEnabled isPaused isInStock isUserInputRequired prompt backgroundColor " +
    "image { url2x } defaultImage { url2x } } " +
    // Récompenses automatiques de Twitch (0.7.4) : seules « message mis en
    // évidence » et « message en mode abonnés » sont gardées.
    "automaticRewards { id type cost defaultCost isEnabled isHiddenForSubs backgroundColor defaultBackgroundColor " +
    "image { url2x } defaultImage { url2x } } } } }",
  // Abonné à la chaîne (0.7.4) : le message en mode abonnés ne sert qu'aux autres.
  subscribed: "query($l: String!) { user(login: $l) { self { subscriptionBenefit { id } } } }",
  rewardCooldowns: "query($l: String!) { channel(name: $l) { communityPointsSettings { customRewards { id cooldownExpiresAt } } } }",
  // FollowButton_User de l'app (TwitchGQL.swift), en clair : `self.follower`
  // non nul si le compte suit la chaîne.
  follow: "query($l: String!) { user(login: $l) { id self { follower { followedAt } } } }",
  // ClipCreator.swift : diffusion en cours (id, début), puis createClip,
  // complète d'abord, réduite si Twitch ne reconnaît pas un de ses champs.
  liveBroadcast: "query($l: String!) { user(login: $l) { id stream { id createdAt } } }",
  createClipFull: "mutation CreateClip($input: CreateClipInput!) { createClip(input: $input) { clip { slug } error { code } } }",
  createClipBare: "mutation CreateClip($input: CreateClipInput!) { createClip(input: $input) { clip { slug } } }",
  // Identité dans le chat (ChatIdentity.swift de l'app) : badges globaux du
  // compte, puis ceux qu'il peut montrer dans une chaîne (abonnement, bits…).
  identity: "query { currentUser { id availableBadges { setID version title imageURL } selectedBadge { setID version } } }",
  identityChannel: "query($l: String!) { user(login: $l) { id self { availableBadges { setID version title imageURL } selectedBadge { setID version } } } }",
  // Chaînes live recommandées au compte (recs.get, 0.7.3), comme la colonne
  // « Chaînes live » de twitch.tv : section RECOMMENDED_SECTION de
  // personalSections, document anonyme (sans operationName), avec la session.
  // `items` est une union : seules les chaînes en direct sont gardées.
  recs: "query { personalSections(input: { sectionInputs: [RECOMMENDED_SECTION], recommendationContext: " +
    "{ platform: \"web\", clientApp: \"twilight\", location: \"home\", referrerDomain: \"\", viewportHeight: 900, viewportWidth: 1400 } }) " +
    "{ type items { __typename ... on PersonalSectionChannel { user { id login displayName profileImageURL(width: 70) } " +
    "content { __typename ... on Stream { id title viewersCount createdAt game { id displayName } freeformTags { name } } } } } } }"
};

const LIMIT = {
  readMs: 3000,              // lectures : une requête Twitch par 3 s, par chaîne et par sorte
  claimMs: 10000,            // points.claim et coffre automatique : 1 par 10 s
  beatMs: 50000,             // watch.beat : 1 par 50 s et par chaîne
  spendMs: 3000,             // paris et votes : 1 par 3 s
  spendSendMs: 30000,        // dépense envoyée à Twitch au plus 30 s après la demande : avec sa
                             // requête (12 s au plus), la réponse arrive avant les 45 s du site
  raidMs: 30000,             // raid.join : 1 par 30 s et par chaîne
  raidKeepMs: 3600000,       // réponse gardée par raid : 1 h
  dropsClaimMs: 5000,        // drops.claim : 1 par 5 s
  pulseMs: 8000,             // drops.pulse : 1 par 8 s et par chaîne
  inventoryMs: 10000,        // inventaire des drops (un pour toutes les chaînes)
  dropsChannelMs: 600000,    // campagnes de la chaîne relues toutes les 10 min, comme l'app
  pulseInventoryMs: 300000,  // drops réclamables cherchés toutes les 5 min, comme l'app
  pulseRetryMs: 60000,       // jeton de lecture refusé plusieurs fois : une minute d'attente
  pulseClaimWaitMs: 6000,    // réclamation attendue au plus 6 s, sinon donnée au battement suivant
  perMinute: 60,             // tout confondu
  streakMs: 60000,           // séries de visionnage (une requête pour toutes les chaînes) : 1 min
  lookMs: 600000,            // nom et icône des points : 10 min
  userMs: 900000,            // validation de la session : 15 min
  spadeMs: 1800000,          // adresse du spade : 30 min
  resolvedKeepMs: 180000,    // prédiction terminée encore donnée 3 min
  fetchMs: 12000,            // délai d'une requête
  mintBudgetMs: 38000,       // obtention du jeton d'intégrité, en tout
  tabLoadMs: 15000,          // chargement de l'onglet temporaire
  warmMs: 3000,              // temps laissé au script anti-robots de Twitch (comme les apps)
  mintBackoffMs: 30000,      // après un échec : pas de nouvel essai avant 30 s (demande du site)
  mintBackoffAutoMs: 300000, // ... ni avant 5 min pour le coffre automatique
  hqMasterMs: 10000,         // hq.master : liste du compte relue au plus toutes les 10 s par chaîne
  hqPlaylistMs: 1000,        // hq.playlist : une playlist relue au plus chaque seconde (sinon la même)
  hqPerMinute: 240,          // hq.playlist : budget à part (hls.js relit la playlist toutes les 2 à 6 s)
  hqKeepMs: 21600000,        // adresse d'une variante gardée 6 h au plus
  hqMax: 48,                 // variantes gardées en tout (deux ou trois directs)
  hqMasterBytes: 1000000,    // liste maîtresse lue sur 1 Mo au plus
  hqPlaylistBytes: 2000000,  // playlist d'une variante : 2 Mo au plus
  clipMs: 10000,             // clips.create : 1 par 10 s
  recapMs: 1800000,          // recap.get : une année de la rétrospective relue au plus toutes les 30 min
  recapLatestMs: 21600000,   // ... et sa dernière année cherchée toutes les 6 h
  recsMs: 60000,             // recs.get : une liste demandée à Twitch par minute au plus (sinon la même)
  recsMax: 12,               // recs.get : chaînes rendues au plus (Twitch en donne 10)
  proxyMasterMs: 10000,      // proxy.master : liste relue au plus toutes les 10 s par chaîne et par proxy
  proxyIdleMs: 10000,        // proxy rendu 10 s après la dernière playlist lue par lui (le
                             // lecteur en relit une toutes les 2 à 6 s ; bien avant l'arrêt
                             // du service worker de Chrome, à 30 s sans événement)
  proxyApplyMs: 300,         // Chrome : temps laissé au réseau pour prendre le nouveau script PAC
  proxySettingsMs: 3000,     // proxy.settings : 1 par 3 s
  eventsKeepMs: 90000,       // événements du compte : connexion gardée 90 s après la dernière demande
  eventsRetryMaxMs: 60000,   // reconnexion : 2 s, puis le double à chaque échec, 1 min au plus
  eventsAuthRetryMs: 600000, // session refusée par Hermes : pas de nouvel essai avant 10 min
  eventsMsgBytes: 65536      // message Hermes lu sur 64 Ko au plus
};

const ERROR_CODES = [
  "disabled", "no_session", "needs_activation", "spend_disabled", "bad_args", "unknown_op",
  "rate_limited", "integrity", "twitch", "offline", "no_claim", "timeout", "internal", "proxy"
];

// openOnSite : pages de twitch.tv ouvertes sur le site (redirect.js), coupé d'office.
const DEFAULT_SETTINGS = { siteEnabled: true, autoClaim: true, allowSpend: true, openOnSite: false };

const CHANNEL_RE = /^[a-z0-9_]{1,25}$/;
const TWITCH_ID_RE = /^[A-Za-z0-9._:-]{1,64}$/;
const RAID_ID_RE = /^[A-Za-z0-9-]{1,64}$/;
const DROP_INSTANCE_RE = /^[A-Za-z0-9#._:-]{1,200}$/;
const NUMERIC_ID_RE = /^[0-9]{1,20}$/;
// Clip créé (clips.create) : son identifiant dans clips.twitch.tv/<slug>.
const CLIP_SLUG_RE = /^[A-Za-z0-9_-]{3,120}$/;
const AUTH_TOKEN_RE = /^[A-Za-z0-9._~-]{8,256}$/;
const DEVICE_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
const INTEGRITY_RE = /^[\x21-\x7e]{16,8192}$/;
// Identifiant opaque d'une variante donné à la page (hq.master → hq.playlist).
const HQ_ID_RE = /^[A-Za-z0-9]{22}$/;
// Badge du chat : son jeu (premium, subscriber, twitchconAmsterdam2020…) et
// sa version (1, 3012, blue-1…).
const BADGE_RE = /^[A-Za-z0-9_-]{1,64}$/;
// Codecs que la page peut annoncer à Twitch (supported_codecs), du plus
// efficace au plus courant ; H.264 toujours.
const HQ_CODECS = ["av1", "h265", "h264"];

// Hôtes acceptés pour le spade (statistiques de Twitch) et pour son fichier de réglages.
const SPADE_HOST_SUFFIXES = ["twitch.tv", "ttvnw.net", "twitchcdn.net", "twitchsvc.net", "jtvnw.net"];
// Playlists des variantes d'un direct (« weaver ») : euw31.playlist.ttvnw.net,
// et video-weaver.*.hls.ttvnw.net d'avant.
const VARIANT_HOST_SUFFIXES = ["playlist.ttvnw.net", "hls.ttvnw.net"];
// Segments et fichiers d'initialisation d'un direct, que la page lit elle-même
// (*.hls.ttvnw.net aujourd'hui, CloudFront de Twitch compris).
const SEGMENT_HOST_SUFFIXES = ["ttvnw.net", "twitchcdn.net", "jtvnw.net", "twitchsvc.net"];
// Mon proxy (0.6.0) : numéros des proxys réglables, leur clé dans
// storage.local, et les adresses de Twitch qu'un proxy peut voir passer
// (jeton, usher, playlists ; jamais les segments, sauf l'hôte exact d'une
// playlist de variante, voir routedHost).
const PROXY_SLOTS = [1, 2, 3, 4, 5];
const PROXY_KEY = "proxies";
const PROXY_URL_PATTERNS = [
  "https://gql.twitch.tv/*",
  "https://usher.ttvnw.net/*",
  "https://*.playlist.ttvnw.net/*",
  "https://*.hls.ttvnw.net/*"
];
// Date d'une playlist (PROGRAM-DATE-TIME, DATERANGE) et durée décimale.
const M3U8_DATE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,9})?(Z|[+-]\d{2}:?\d{2})$/;
const M3U8_DECIMAL_RE = /^\d{1,7}(\.\d{1,6})?$/;

// --- Validation des demandes du site (même code dans content.js) ------------

const OP_ARGS = {
  "hello": {},
  "status": {},
  "points.get": { channel: "channel" },
  "points.claim": { channel: "channel" },
  "watch.beat": { channel: "channel" },
  "predictions.get": { channel: "channel" },
  "predictions.bet": { channel: "channel", eventId: "id", outcomeId: "id", points: "points" },
  "polls.get": { channel: "channel" },
  "polls.vote": { channel: "channel", pollId: "id", choiceId: "id", withPoints: "bool" },
  "raid.join": { channel: "channel", raidId: "raid" },
  "drops.get": { channel: "channel" },
  "drops.claim": { dropInstanceId: "dropInstance" },
  "drops.pulse": { channel: "channel" },
  "rewards.get": { channel: "channel" },
  "rewards.redeem": { channel: "channel", rewardId: "id", cost: "cost", title: "title", prompt: "prompt", input: "input" },
  "rewards.message": { channel: "channel", rewardId: "id", cost: "cost", message: "message" },
  "hq.master": { channel: "channel", codecs: "codecs" },
  "hq.playlist": { id: "hqId" },
  "follow.get": { channel: "channel" },
  "follow.set": { channel: "channel", follow: "bool" },
  "clips.create": { channel: "channel", at: "moment" },
  "drops.inventory": {},
  "events.keep": {},
  "identity.get": {},
  "identity.channel": { channel: "channel" },
  "identity.setGlobal": { badgeSet: "badge", badgeVersion: "badge" },
  "identity.setChannel": { channel: "channel", badgeSet: "badge", badgeVersion: "badge" },
  "proxy.master": { channel: "channel", slot: "proxySlot" },
  "proxy.settings": {},
  "recap.get": { year: "recapYear" },
  "recs.get": {}
};
const SPEND_OPS = ["predictions.bet", "polls.vote", "rewards.redeem", "rewards.message"];
// Action du compte sans dépense : un vrai clic aussi, pas le réglage des dépenses.
// proxy.settings (ouvre la fenêtre de l'extension dans un onglet) aussi.
const CLICK_OPS = ["follow.set", "clips.create", "identity.setGlobal", "identity.setChannel", "proxy.settings"];
// Sans session twitch.tv : les proxys ne se servent pas du compte.
const NO_SESSION_OPS = ["proxy.master", "proxy.settings"];

// Longueur en caractères (points de code), pas en unités UTF-16.
function charCount(s) {
  let n = 0;
  for (const _ of s) n++;
  return n;
}

// Message du chat (rewards.message, 0.7.4) : 1 à 500 caractères, sans retour à
// la ligne ni caractère de contrôle, sans espace au bord (le site l'a replié).
function messageOk(v) {
  const n = charCount(v);
  return n >= 1 && n <= 500 && v === v.trim() && !/[\u0000-\u001f\u007f]/.test(v);
}

// Codecs annoncés : 1 à 3 de la liste fermée, sans doublon, H.264 compris.
function codecsOk(v) {
  return Array.isArray(v) && v.length >= 1 && v.length <= HQ_CODECS.length &&
    v.every((c) => typeof c === "string" && HQ_CODECS.includes(c)) &&
    new Set(v).size === v.length && v.includes("h264");
}

// Rend { args } (copie des seuls champs attendus) ou { bad: "<champ fautif>" }.
function checkArgs(op, raw) {
  const spec = OP_ARGS[op];
  if (raw === undefined || raw === null) raw = {};
  if (typeof raw !== "object" || Array.isArray(raw)) return { bad: "args" };
  const keys = Object.keys(raw);
  if (keys.length > 8) return { bad: "args" };
  for (const k of keys) {
    if (!Object.prototype.hasOwnProperty.call(spec, k)) return { bad: /^[A-Za-z0-9_]{1,24}$/.test(k) ? k : "args" };
  }
  const args = {};
  for (const k of Object.keys(spec)) {
    const v = raw[k];
    const kind = spec[k];
    const good =
      kind === "channel" ? typeof v === "string" && CHANNEL_RE.test(v) :
      kind === "id" ? typeof v === "string" && TWITCH_ID_RE.test(v) :
      kind === "raid" ? typeof v === "string" && RAID_ID_RE.test(v) :
      kind === "dropInstance" ? typeof v === "string" && DROP_INSTANCE_RE.test(v) :
      kind === "points" ? typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 250000 :
      kind === "cost" ? typeof v === "number" && Number.isInteger(v) && v >= 1 && v <= 2147483647 :
      kind === "title" ? typeof v === "string" && v.length >= 1 && v.length <= 200 :
      kind === "prompt" ? v === null || (typeof v === "string" && v.length <= 1000) :
      kind === "input" ? v === null || (typeof v === "string" && v.length <= 800 && charCount(v) >= 1 && charCount(v) <= 200) :
      // Message du chat (rewards.message) : une ligne de 1 à 500 caractères.
      kind === "message" ? typeof v === "string" && v.length <= 2000 && messageOk(v) :
      kind === "bool" ? typeof v === "boolean" :
      kind === "codecs" ? codecsOk(v) :
      kind === "hqId" ? typeof v === "string" && HQ_ID_RE.test(v) :
      // Instant (ms depuis 1970) : entier, entre 2017 et 2099.
      kind === "moment" ? typeof v === "number" && Number.isInteger(v) && v >= 1.5e12 && v <= 4.1e12 :
      kind === "badge" ? typeof v === "string" && BADGE_RE.test(v) :
      kind === "proxySlot" ? typeof v === "number" && PROXY_SLOTS.includes(v) :
      // Année de la rétrospective (recap.get), ou null pour la dernière.
      kind === "recapYear" ? v === null || (typeof v === "number" && Number.isInteger(v) && v >= 2023 && v <= 2100) :
      false;
    if (!good) return { bad: k };
    // Liste recopiée dans l'ordre de HQ_CODECS (pas la référence reçue).
    args[k] = kind === "codecs" ? HQ_CODECS.filter((c) => v.includes(c)) : v;
  }
  return { args };
}

// --- Petits outils ----------------------------------------------------------

class TuError extends Error {
  constructor(code, detail) {
    super(code);
    this.code = ERROR_CODES.includes(code) ? code : "internal";
    this.detail = detail || "";
  }
}

function ok(data) {
  return { ok: true, data };
}

function fail(code, detail) {
  const error = { code: ERROR_CODES.includes(code) ? code : "internal" };
  const message = safeDetail(detail);
  if (message) error.message = message;
  return { ok: false, error };
}

// Texte court et sans secret : tout mot de 25 caractères ou plus (un jeton,
// un identifiant d'appareil) est retiré, puis les caractères inattendus.
function safeDetail(text) {
  if (typeof text !== "string" || !text) return "";
  return text
    .replace(/[^\s]{25,}/g, "…")
    .replace(/[^A-Za-z0-9 _.:…-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

// Code d'erreur renvoyé par Twitch dans une réponse (NOT_ENOUGH_POINTS…).
function safeCode(code) {
  return typeof code === "string" && /^[A-Z0-9_]{1,48}$/.test(code) ? code : "UNKNOWN";
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function arr(v) {
  return Array.isArray(v) ? v : [];
}

function str(v, max) {
  return typeof v === "string" ? v.slice(0, max) : null;
}

function int(v) {
  return typeof v === "number" && Number.isFinite(v) ? Math.trunc(v) : null;
}

function has(obj, key) {
  return !!obj && Object.prototype.hasOwnProperty.call(obj, key);
}

function randomId(length) {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let out = "";
  for (const b of crypto.getRandomValues(new Uint8Array(length))) out += chars[b % chars.length];
  return out;
}

// 32 caractères hexadécimaux (transactionID, voteID), comme l'app iOS.
function hex32() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

function base64Utf8(text) {
  let bin = "";
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
}

// Empreinte courte d'un jeton (lier un cache à une session sans garder le jeton).
async function fingerprint(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

// Masque pour la fenêtre de l'extension : 4 premiers caractères et longueur.
function mask(token) {
  const s = String(token || "");
  return { head: s.slice(0, 4), len: s.length };
}

function originOf(url) {
  try {
    return new URL(url).origin;
  } catch (e) {
    return null;
  }
}

function isTwitchPage(url) {
  return typeof url === "string" && url.startsWith(TWITCH_WWW + "/");
}

// --- État de session (storage.session) --------------------------------------

const mem = {
  rl: { global: [], hq: [], slots: {} }, // limites de débit (hq : budget de hq.playlist)
  integrity: null,               // { token, deviceId, expiresAt, fp, via }
  mintFail: null,                // { at } dernier échec d'obtention
  mintTab: null,                 // { id, at } onglet temporaire ouvert
  user: null,                    // { fp, login, userId, clientId, at }
  spade: null,                   // { url, at }
  predSeen: {},                  // chaîne → { event, at } dernière prédiction en cours vue
  predBets: {},                  // id de prédiction → { outcomeId, points, at } paris faits d'ici
  pollVotes: {},                 // id de sondage → { choiceIds, votes, at } votes faits d'ici
  claimFails: {},                // id de coffre → { n, at } échecs du coffre automatique
  raidJoins: {},                 // « empreinte du compte:id de raid » → { res, at } réponse donnée
  dropPulse: {},                 // chaîne → état de la pulsation des drops (adresse signée,
                                 // segments vus…) : ne sort jamais vers la page
  hq: {},                        // identifiant donné à la page → { url, fp, channel, at } :
                                 // adresse signée d'une variante, qui ne sort jamais d'ici
                                 // (fp « proxy » et `slot` : variante lue par un proxy)
  proxyStatus: {},               // numéro de proxy → { state, code, at } dernier résultat
  recs: null                     // { fp, at, channels } dernière liste de recs.get (rien de secret)
};
const MEM_KEYS = Object.keys(mem);
let loading = null;

function loadState() {
  if (!loading) {
    loading = (async () => {
      try {
        const got = await api.storage.session.get(MEM_KEYS);
        for (const k of MEM_KEYS) {
          if (got && got[k] !== undefined && got[k] !== null) mem[k] = got[k];
        }
      } catch (e) {
        // storage.session indisponible : mémoire seule
      }
      if (!mem.rl || typeof mem.rl !== "object") mem.rl = { global: [], hq: [], slots: {} };
      if (!Array.isArray(mem.rl.global)) mem.rl.global = [];
      if (!Array.isArray(mem.rl.hq)) mem.rl.hq = [];
      if (!mem.rl.slots || typeof mem.rl.slots !== "object") mem.rl.slots = {};
      for (const k of ["predSeen", "predBets", "pollVotes", "claimFails", "raidJoins", "dropPulse", "hq", "proxyStatus"]) {
        if (!mem[k] || typeof mem[k] !== "object" || Array.isArray(mem[k])) mem[k] = {};
      }
    })();
  }
  return loading;
}

function save(key) {
  try {
    const value = mem[key];
    const p = value === null || value === undefined
      ? api.storage.session.remove(key)
      : api.storage.session.set({ [key]: value });
    if (p && typeof p.catch === "function") p.catch(() => {});
  } catch (e) {
    // rien : l'état reste en mémoire
  }
}

// `stamp` : date de chaque entrée pour l'élagage (par défaut `at`).
function pruneMap(map, max, stamp) {
  const keys = Object.keys(map);
  if (keys.length <= max) return;
  const at = (k) => (stamp ? stamp(map[k]) : map[k] && map[k].at) || 0;
  keys.sort((a, b) => at(a) - at(b));
  for (const k of keys.slice(0, keys.length - max)) delete map[k];
}

// --- Réglages (storage.local, sans secret) -----------------------------------

async function getSettings() {
  let stored = {};
  try {
    const got = await api.storage.local.get("settings");
    if (got && got.settings && typeof got.settings === "object") stored = got.settings;
  } catch (e) {
    // valeurs par défaut
  }
  const out = {};
  for (const k of Object.keys(DEFAULT_SETTINGS)) {
    out[k] = typeof stored[k] === "boolean" ? stored[k] : DEFAULT_SETTINGS[k];
  }
  return out;
}

// --- Limites de débit ----------------------------------------------------------

// Budget par minute : `global` (toutes les demandes), ou `hq` (hq.playlist,
// que le lecteur demande toutes les quelques secondes pendant la lecture :
// compté à part, il ne prive pas le site de ses autres opérations).
function takeGlobal(bucket, max) {
  const name = bucket || "global";
  const now = Date.now();
  const recent = mem.rl[name].filter((t) => typeof t === "number" && t <= now && now - t < 60000);
  if (recent.length >= (max || LIMIT.perMinute)) {
    mem.rl[name] = recent;
    return false;
  }
  recent.push(now);
  mem.rl[name] = recent;
  save("rl");
  return true;
}

function takeSlot(key, ms) {
  const now = Date.now();
  const slots = mem.rl.slots;
  const last = slots[key];
  if (typeof last === "number" && last <= now && now - last < ms) return false;
  slots[key] = now;
  for (const k of Object.keys(slots)) {
    if (typeof slots[k] !== "number" || now - slots[k] > 3600000) delete slots[k];
  }
  save("rl");
  return true;
}

// --- Cache des lectures (une requête Twitch par 3 s, sinon la réponse en cache) ----

const readCache = new Map();

function cachedRead(key, ttl, load, fresh) {
  const now = Date.now();
  const hit = readCache.get(key);
  if (!fresh && hit && now >= hit.at && now - hit.at < ttl) return hit.promise;
  const promise = Promise.resolve().then(load);
  readCache.set(key, { at: now, promise });
  promise.catch(() => {
    const cur = readCache.get(key);
    if (cur && cur.promise === promise) readCache.delete(key);
  });
  if (readCache.size > 300) {
    for (const [k, v] of readCache) if (now - v.at > LIMIT.lookMs) readCache.delete(k);
  }
  return promise;
}

function invalidate(session, channel, kinds) {
  for (const kind of kinds) readCache.delete(session.fp + ":" + kind + ":" + channel);
}

// --- Session Twitch -------------------------------------------------------------

async function readCookie(name) {
  const query = { url: TWITCH_WWW + "/", name };
  let cookie = null;
  try {
    cookie = await api.cookies.get(query);
  } catch (e) {
    // Firefox avec l'isolation par premier site : le domaine est exigé.
    try {
      cookie = await api.cookies.get(Object.assign({ firstPartyDomain: "twitch.tv" }, query));
    } catch (e2) {
      cookie = null;
    }
  }
  return cookie && typeof cookie.value === "string" ? cookie.value : "";
}

// Session relue dans le cookie à chaque usage. null : pas connecté à twitch.tv.
async function readSession() {
  const token = await readCookie("auth-token");
  if (!AUTH_TOKEN_RE.test(token)) return null;
  return { token, fp: await fingerprint(token) };
}

// X-Device-Id : cookie unique_id de twitch.tv ; à défaut, un identifiant tiré une fois.
async function deviceId() {
  const fromCookie = await readCookie("unique_id");
  if (DEVICE_ID_RE.test(fromCookie)) return fromCookie;
  try {
    const got = await api.storage.local.get("deviceId");
    if (got && typeof got.deviceId === "string" && DEVICE_ID_RE.test(got.deviceId)) return got.deviceId;
  } catch (e) {
    // on en tire un
  }
  const fresh = randomId(32);
  try {
    await api.storage.local.set({ deviceId: fresh });
  } catch (e) {
    // gardé pour cette requête seulement
  }
  return fresh;
}

let userLoading = null;

function forgetUser() {
  mem.user = null;
  save("user");
}

// Pseudo et id du compte (validation de la session, gardée 15 min).
async function sessionUser(session, fresh) {
  await loadState();
  const u = mem.user;
  const now = Date.now();
  if (!fresh && u && u.fp === session.fp && now >= u.at && now - u.at < LIMIT.userMs) return u;
  if (!fresh && userLoading && userLoading.fp === session.fp) return userLoading.promise;
  const promise = validateSession(session);
  userLoading = { fp: session.fp, promise };
  try {
    return await promise;
  } finally {
    if (userLoading && userLoading.promise === promise) userLoading = null;
  }
}

async function validateSession(session) {
  const { status, json } = await fetchJson(VALIDATE_URL, {
    method: "GET",
    headers: { "Authorization": "OAuth " + session.token },
    redirect: "error"
  });
  if (status === 401) {
    forgetUser();
    throw new TuError("no_session");
  }
  if (status < 200 || status >= 300 || !json) throw new TuError("twitch", "validate_" + status);
  const login = typeof json.login === "string" ? json.login.toLowerCase() : "";
  const userId = typeof json.user_id === "string" ? json.user_id : "";
  if (!CHANNEL_RE.test(login) || !NUMERIC_ID_RE.test(userId)) throw new TuError("twitch", "validate");
  mem.user = {
    fp: session.fp,
    login,
    userId,
    clientId: typeof json.client_id === "string" ? json.client_id.slice(0, 64) : "",
    at: Date.now()
  };
  save("user");
  return mem.user;
}

// --- Requêtes vers Twitch ----------------------------------------------------------

async function fetchWith(url, init, read) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), LIMIT.fetchMs);
  try {
    const res = await fetch(url, Object.assign({ credentials: "omit", cache: "no-store" }, init, { signal: ctrl.signal }));
    let body = null;
    try {
      body = await read(res);
    } catch (e) {
      if (ctrl.signal.aborted) throw new TuError("timeout");
      body = null;
    }
    return { status: res.status, body };
  } catch (e) {
    if (e instanceof TuError) throw e;
    if (ctrl.signal.aborted) throw new TuError("timeout");
    throw new TuError("twitch", "network");
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, init) {
  const { status, body } = await fetchWith(url, init, (res) => res.json());
  return { status, json: body && typeof body === "object" ? body : null };
}

async function fetchText(url) {
  const { status, body } = await fetchWith(url, { method: "GET", redirect: "follow" }, (res) => res.text());
  if (status < 200 || status >= 300 || typeof body !== "string") return "";
  return body.slice(0, 4000000);
}

// Une requête GQL. `opts.auth === false` : sans la session (lecture publique,
// comme gqlPublic de l'app). `opts.integrity` : mutation signée. `opts.lang` :
// Accept-Language (recs.get : la langue des recommandations).
async function gql(body, session, opts) {
  const o = opts || {};
  const headers = {
    "Client-ID": CLIENT_ID,
    "Content-Type": "text/plain;charset=UTF-8"
  };
  if (o.lang) headers["Accept-Language"] = o.lang;
  if (o.integrity) {
    headers["Client-Integrity"] = o.integrity.token;
    headers["X-Device-Id"] = o.integrity.deviceId;
  } else {
    headers["X-Device-Id"] = await deviceId();
  }
  if (o.auth !== false) headers["Authorization"] = "OAuth " + session.token;
  const { status, json } = await fetchJson(GQL_URL, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
    redirect: "error"
  });
  if (status === 401 && o.auth !== false) {
    forgetUser();
    throw new TuError("no_session");
  }
  if (status < 200 || status >= 300) throw new TuError("twitch", "http_" + status);
  if (!json) throw new TuError("twitch", "bad_response");
  return json;
}

function gqlErrors(obj) {
  return arr(obj && obj.errors)
    .map((e) => (e && typeof e.message === "string" ? e.message : ""))
    .filter(Boolean);
}

// Erreurs GQL → code du protocole (les messages de Twitch sont nettoyés).
function throwGqlErrors(obj) {
  const msgs = gqlErrors(obj);
  if (!msgs.length) return;
  const all = msgs.join(" ").toLowerCase();
  if (all.includes("integrity")) throw new TuError("integrity");
  if (all.includes("unauthenticated") || all.includes("unauthorized")) throw new TuError("no_session");
  throw new TuError("twitch", msgs[0]);
}

function persisted(operationName, variables, sha256Hash) {
  return [{ operationName, variables, extensions: { persistedQuery: { version: 1, sha256Hash } } }];
}

// Mutation signée du jeton d'intégrité. Refusée pour l'intégrité : jeton
// oublié, nouvelle obtention, un seul nouvel essai (mêmes variables, donc
// même transaction), comme TwitchGQL.send de l'app. `opts.sendBy` (dépenses) :
// rien ne part après cette heure. Le site aurait déjà abandonné la demande et
// laisserait recommencer : deux paris ou deux rachats.
async function mutation(body, session, opts) {
  const o = opts || {};
  for (let attempt = 0; attempt < 2; attempt++) {
    const integrity = await getIntegrity(session, { force: attempt > 0, auto: !!o.auto });
    if (o.sendBy && Date.now() > o.sendBy) throw new TuError("timeout");
    const json = await gql(body, session, { integrity });
    const first = Array.isArray(json) ? json[0] : json;
    if (!first || typeof first !== "object") throw new TuError("twitch", "bad_response");
    if (gqlErrors(first).some((m) => /integrity/i.test(m))) {
      forgetIntegrity(integrity.token);
      continue;
    }
    return first;
  }
  throw new TuError("integrity");
}

// --- Jeton d'intégrité --------------------------------------------------------------

let minting = null;
let lastMintFail = "";

function forgetIntegrity(usedToken) {
  if (mem.integrity && (!usedToken || mem.integrity.token === usedToken)) {
    mem.integrity = null;
    save("integrity");
  }
}

// Jeton valable pour cette session, obtenu au besoin (une seule obtention à la fois).
async function getIntegrity(session, opts) {
  const o = opts || {};
  await loadState();
  const cur = mem.integrity;
  if (!o.force && cur && cur.fp === session.fp && cur.expiresAt - Date.now() > 60000) return cur;
  if (!minting) {
    const failAt = mem.mintFail && typeof mem.mintFail.at === "number" ? mem.mintFail.at : 0;
    const backoff = o.manual ? 0 : o.auto ? LIMIT.mintBackoffAutoMs : LIMIT.mintBackoffMs;
    const now = Date.now();
    if (failAt && failAt <= now && now - failAt < backoff) throw new TuError("integrity");
    startMint(session);
  }
  let got = await minting;
  if (got && got.fp !== session.fp) {
    // Obtenu pour un autre compte pendant l'attente : une fois de plus pour celui-ci.
    if (!minting) startMint(session);
    got = await minting;
  }
  if (!got || got.fp !== session.fp) throw new TuError("integrity");
  return got;
}

function startMint(session) {
  minting = mintIntegrity(session)
    .catch(() => null)
    .then((r) => {
      mem.mintFail = r ? null : { at: Date.now() };
      save("mintFail");
      return r;
    })
    .finally(() => {
      minting = null;
    });
}

// FONCTION INJECTÉE dans une page www.twitch.tv (monde MAIN). Elle est
// sérialisée : elle ne voit que ses arguments. C'est le `fetch` de la page,
// habillé par le script anti-robots de Twitch, qui signe la requête.
async function pageMintIntegrity(clientId, oauthToken, deviceId) {
  if (location.hostname !== "www.twitch.tv") return { status: -1, token: "" };
  const ctrl = typeof AbortController === "function" ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), 10000) : 0;
  try {
    const r = await fetch("https://gql.twitch.tv/integrity", {
      method: "POST",
      headers: { "Client-ID": clientId, "Authorization": "OAuth " + oauthToken, "X-Device-Id": deviceId },
      signal: ctrl ? ctrl.signal : undefined
    });
    let body = null;
    try {
      body = await r.json();
    } catch (e) {
      body = null;
    }
    return {
      status: r.status,
      token: body && typeof body.token === "string" ? body.token : "",
      expiration: body && typeof body.expiration === "number" ? body.expiration : 0
    };
  } catch (e) {
    return { status: 0, token: "" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function runInTab(tabId, token, did) {
  try {
    const results = await api.scripting.executeScript({
      target: { tabId },
      world: "MAIN",
      func: pageMintIntegrity,
      args: [CLIENT_ID, token, did]
    });
    const r = results && results[0] ? results[0].result : null;
    if (r && typeof r.token === "string" && INTEGRITY_RE.test(r.token)) {
      return { token: r.token, expiration: typeof r.expiration === "number" ? r.expiration : 0, deviceId: did };
    }
    lastMintFail = r && typeof r.status === "number" ? "http_" + r.status : "empty";
  } catch (e) {
    lastMintFail = "inject";
  }
  return { token: "" };
}

function waitForTab(tabId, ms) {
  return new Promise((resolve) => {
    let done = false;
    let timer = 0;
    const ready = (t) => !!t && t.status === "complete" && isTwitchPage(t.url);
    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      try { api.tabs.onUpdated.removeListener(onUpdated); } catch (e) { /* déjà retiré */ }
      try { api.tabs.onRemoved.removeListener(onRemoved); } catch (e) { /* déjà retiré */ }
      resolve(value);
    };
    const onUpdated = (id, info, tab) => {
      if (id === tabId && info && info.status === "complete" && ready(tab)) finish(true);
    };
    const onRemoved = (id) => {
      if (id === tabId) finish(false);
    };
    api.tabs.onUpdated.addListener(onUpdated);
    api.tabs.onRemoved.addListener(onRemoved);
    timer = setTimeout(() => finish(false), Math.max(0, ms));
    api.tabs.get(tabId).then((t) => { if (ready(t)) finish(true); }, () => finish(false));
  });
}

// Fenêtre de l'onglet temporaire : normale, hors navigation privée. Sans
// windowId, il irait dans la dernière fenêtre active, privée comprise quand
// l'extension y est permise, et la session du profil y serait injectée.
// undefined : pas d'API windows (fenêtre par défaut) ; null : aucune fenêtre sûre.
async function mintWindowId() {
  if (!api.windows || typeof api.windows.getAll !== "function") return undefined;
  try {
    const wins = arr(await api.windows.getAll({ windowTypes: ["normal"] }))
      .filter((w) => w && typeof w.id === "number" && !w.incognito);
    const w = wins.find((x) => x.focused) || wins[0];
    return w ? w.id : null;
  } catch (e) {
    return null;
  }
}

// Onglet temporaire : inactif, coupé, refermé après coup.
async function mintInTempTab(url, token, did, deadline) {
  let tab = null;
  try {
    const windowId = await mintWindowId();
    if (windowId === null) throw new Error("no window");
    tab = await api.tabs.create(windowId === undefined ? { url, active: false } : { url, active: false, windowId });
  } catch (e) {
    lastMintFail = "tab";
    return { token: "" };
  }
  if (!tab || typeof tab.id !== "number") return { token: "" };
  mem.mintTab = { id: tab.id, at: Date.now() };
  save("mintTab");
  try {
    try {
      await api.tabs.update(tab.id, { muted: true });
    } catch (e) {
      // pas de son sur /directory de toute façon
    }
    const loaded = await waitForTab(tab.id, Math.min(LIMIT.tabLoadMs, deadline - Date.now() - LIMIT.warmMs));
    if (!loaded) {
      lastMintFail = "load";
      return { token: "" };
    }
    await sleep(LIMIT.warmMs);
    let r = await runInTab(tab.id, token, did);
    if (!r.token && deadline - Date.now() > 4000) {
      await sleep(2000);
      r = await runInTab(tab.id, token, did);
    }
    return r;
  } finally {
    try {
      await api.tabs.remove(tab.id);
    } catch (e) {
      // déjà fermé
    }
    if (mem.mintTab && mem.mintTab.id === tab.id) {
      mem.mintTab = null;
      save("mintTab");
    }
  }
}

async function mintIntegrity(session) {
  const deadline = Date.now() + LIMIT.mintBudgetMs;
  const did = await deviceId();
  lastMintFail = "";

  // 1) Un onglet www.twitch.tv déjà ouvert (chargé, pas en navigation privée ;
  //    sous Firefox, du conteneur par défaut, celui du cookie lu : la session
  //    n'est pas injectée dans la page d'un autre conteneur).
  let tabs = [];
  try {
    tabs = await api.tabs.query({ url: TWITCH_WWW + "/*" });
  } catch (e) {
    tabs = [];
  }
  const open = arr(tabs).filter((t) => t && typeof t.id === "number" && t.status === "complete" &&
    !t.discarded && !t.incognito && (t.cookieStoreId === undefined || t.cookieStoreId === "firefox-default") &&
    isTwitchPage(t.url));
  for (const t of open.slice(0, 2)) {
    const r = await runInTab(t.id, session.token, did);
    if (r.token) return keepIntegrity(r, session, "tab");
  }

  // 2) Sinon un onglet temporaire : /directory (pas de vidéo), puis l'accueil.
  //    Avec ?tu=0 : « Ouvrir twitch.tv sur TwitchUnblock » (redirect.js) le
  //    laisse sur Twitch — sans, il partait sur le site, n'était jamais prêt,
  //    et le jeton ne s'obtenait plus.
  for (const url of [TWITCH_WWW + "/directory?tu=0", TWITCH_WWW + "/?tu=0"]) {
    if (deadline - Date.now() < LIMIT.warmMs + 5000) break;
    const r = await mintInTempTab(url, session.token, did, deadline);
    if (r.token) return keepIntegrity(r, session, "temp");
  }
  return null;
}

function keepIntegrity(r, session, via) {
  const now = Date.now();
  let expiresAt = typeof r.expiration === "number" ? r.expiration : 0;
  if (!(expiresAt > now + 120000)) expiresAt = now + 50 * 60000;
  expiresAt = Math.min(expiresAt, now + 48 * 3600000);
  mem.integrity = { token: r.token, deviceId: r.deviceId, expiresAt, fp: session.fp, via };
  save("integrity");
  return mem.integrity;
}

// Onglet temporaire resté ouvert (arrière-plan arrêté pendant l'obtention).
async function cleanupMintTab() {
  await loadState();
  if (minting) return;
  const t = mem.mintTab;
  if (!t || typeof t.id !== "number") return;
  try {
    const tab = await api.tabs.get(t.id);
    if (tab && !tab.active && isTwitchPage(tab.url)) await api.tabs.remove(t.id);
  } catch (e) {
    // déjà fermé
  }
  if (mem.mintTab && mem.mintTab.id === t.id) {
    mem.mintTab = null;
    save("mintTab");
  }
}

// --- Lectures ---------------------------------------------------------------------

// Solde et coffre (requête de fetchBalance de l'app, avec l'id de la chaîne).
function readPoints(session, channel, fresh) {
  return cachedRead(session.fp + ":points:" + channel, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.points, variables: { l: channel } }, session);
    const data = json.data;
    if (data && data.channel === null) throw new TuError("twitch", "channel_not_found");
    const ch = data && data.channel;
    if (!ch || typeof ch !== "object") {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    const channelId = typeof ch.id === "string" && NUMERIC_ID_RE.test(ch.id) ? ch.id : null;
    if (!channelId) throw new TuError("twitch", "bad_response");
    if (!ch.self || typeof ch.self !== "object") {
      throwGqlErrors(json);
      throw new TuError("no_session");
    }
    // communityPoints null : jamais regardé cette chaîne → 0, comme l'app.
    const cp = ch.self.communityPoints;
    const balance = cp && typeof cp.balance === "number" && Number.isFinite(cp.balance) ? Math.trunc(cp.balance) : 0;
    const claim = cp && cp.availableClaim;
    const claimId = claim && typeof claim.id === "string" && TWITCH_ID_RE.test(claim.id) ? claim.id : null;
    return { channelId, balance, claimId };
  }, fresh);
}

// Séries de visionnage du compte (fetchStreak de l'app) : id de chaîne → valeur.
// Une seule requête pour toutes les chaînes.
function readStreaks(session) {
  return cachedRead(session.fp + ":streaks", LIMIT.streakMs, async () => {
    const json = await gql(persisted("BatchGetWatchStreaks", {}, HASH.streaks), session);
    const first = Array.isArray(json) ? json[0] : json;
    const list = first && first.data ? first.data.batchGetWatchStreaks : undefined;
    if (!Array.isArray(list)) {
      throwGqlErrors(first);
      throw new TuError("twitch", "bad_response");
    }
    const out = {};
    for (const item of list) {
      const id = item && item.channel && item.channel.id;
      if (typeof id === "string" && typeof item.value === "number" && Number.isFinite(item.value)) {
        out[id] = Math.trunc(item.value);
      }
    }
    return out;
  });
}

// Nom et icône des points de la chaîne (requête brute, pas dans l'app iOS).
// Un échec ne bloque rien : null — sans être gardé en cache (il l'était
// 10 min : ni nom ni icône jusque-là, même la requête suivante réussie).
function readPointsLook(session, channel) {
  return cachedRead("look:" + channel, LIMIT.lookMs, async () => {
    const json = await gql({ query: Q.pointsLook, variables: { l: channel } }, session, { auth: false });
    const s = json.data && json.data.channel && json.data.channel.communityPointsSettings;
    const name = s && typeof s.name === "string" && s.name.trim() ? s.name.trim().slice(0, 64) : null;
    const url = s && s.image && typeof s.image.url2x === "string" ? s.image.url2x : "";
    return { pointsName: name, pointsIconUrl: /^https:\/\/[^\s"'<>\\]{1,500}$/.test(url) ? url : null };
  }).catch(() => ({ pointsName: null, pointsIconUrl: null }));
}

// Id du direct en cours, null hors ligne (fetchBroadcastId de l'app).
function readBroadcastId(session, channel, fresh) {
  return cachedRead("stream:" + channel, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.stream, variables: { l: channel } }, session, { auth: false });
    const data = json.data;
    if (!data || typeof data !== "object" || data.user === undefined) {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    if (data.user === null) throw new TuError("twitch", "channel_not_found");
    const stream = data.user.stream;
    return stream && typeof stream.id === "string" && NUMERIC_ID_RE.test(stream.id) ? stream.id : null;
  }, fresh);
}

const PREDICTION_STATUSES = ["ACTIVE", "LOCKED", "RESOLVE_PENDING", "RESOLVED", "CANCELED"];

function normalizeEvent(ev, listStatus) {
  if (!ev || typeof ev.id !== "string" || !TWITCH_ID_RE.test(ev.id)) return null;
  let status = typeof ev.status === "string" ? ev.status.toUpperCase() : "";
  if (status === "CANCEL_PENDING") status = "CANCELED";
  if (!PREDICTION_STATUSES.includes(status)) status = listStatus;
  const outcomes = arr(ev.outcomes)
    .filter((o) => o && typeof o.id === "string" && TWITCH_ID_RE.test(o.id))
    .slice(0, 10)
    .map((o) => ({
      id: o.id,
      title: str(o.title, 200),
      color: o.color === "BLUE" || o.color === "PINK" ? o.color : null,
      totalPoints: int(o.totalPoints),
      totalUsers: int(o.totalUsers)
    }));
  const winner = ev.winningOutcome && typeof ev.winningOutcome.id === "string" ? ev.winningOutcome.id : null;
  return {
    id: ev.id,
    title: str(ev.title, 200),
    status,
    createdAt: str(ev.createdAt, 40),
    windowSeconds: int(ev.predictionWindowSeconds),
    winningOutcomeId: winner,
    outcomes
  };
}

// Prédiction en cours ou verrouillée (fetchPrediction de l'app).
function readPredictionContext(session, channel, fresh) {
  return cachedRead(session.fp + ":pred:" + channel, LIMIT.readMs, async () => {
    const json = await gql(persisted("ChannelPointsPredictionContext", { count: 1, channelLogin: channel }, HASH.predictionContext), session);
    const first = Array.isArray(json) ? json[0] : json;
    const community = first && first.data ? first.data.community : undefined;
    if (community === null) throw new TuError("twitch", "channel_not_found");
    const chan = community && community.channel;
    if (!chan || typeof chan !== "object") {
      throwGqlErrors(first);
      throw new TuError("twitch", "bad_response");
    }
    const active = arr(chan.activePredictionEvents);
    const locked = arr(chan.lockedPredictionEvents);
    if (active[0]) return normalizeEvent(active[0], "ACTIVE");
    if (locked[0]) return normalizeEvent(locked[0], "LOCKED");
    return null;
  }, fresh);
}

// Tes paris connus de Twitch (myPrediction de l'app) : id → { outcomeId, points } | null.
function readPredictionSelf(session, channel, fresh) {
  return cachedRead(session.fp + ":predself:" + channel, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.predictionSelf, variables: { l: channel } }, session);
    const chan = json.data && json.data.channel;
    const out = {};
    if (!chan) return out;
    for (const e of arr(chan.activePredictionEvents).concat(arr(chan.lockedPredictionEvents))) {
      if (!e || typeof e.id !== "string") continue;
      const p = e.self && e.self.prediction;
      out[e.id] = p && typeof p.points === "number" && p.outcome && typeof p.outcome.id === "string"
        ? { outcomeId: p.outcome.id, points: Math.trunc(p.points) }
        : null;
    }
    return out;
  }, fresh);
}

// Issues gagnantes des dernières prédictions terminées (resolvedWinner de l'app).
function readResolved(session, channel) {
  return cachedRead("resolved:" + channel, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.predictionResolved, variables: { l: channel } }, session, { auth: false });
    const conn = json.data && json.data.channel && json.data.channel.resolvedPredictionEvents;
    const out = {};
    for (const edge of arr(conn && conn.edges)) {
      const n = edge && edge.node;
      if (n && typeof n.id === "string") {
        out[n.id] = n.winningOutcome && typeof n.winningOutcome.id === "string" ? n.winningOutcome.id : null;
      }
    }
    return out;
  });
}

// Ton pari : celui que Twitch connaît, sinon celui envoyé d'ici (Twitch peut
// mettre quelques secondes à le renvoyer), comme l'app.
function mergeSelf(eventId, remote) {
  const local = mem.predBets[eventId];
  if (remote && typeof remote === "object" && typeof remote.outcomeId === "string") {
    const points = local && local.outcomeId === remote.outcomeId ? Math.max(remote.points, local.points) : remote.points;
    return { outcomeId: remote.outcomeId, points };
  }
  return local ? { outcomeId: local.outcomeId, points: local.points } : null;
}

function rememberPrediction(channel, event) {
  mem.predSeen[channel] = { event, at: Date.now() };
  pruneMap(mem.predSeen, 20);
  save("predSeen");
}

// Prédiction disparue des listes : terminée. Donnée encore 3 min, avec son
// issue gagnante (sans gagnante dans la liste des terminées : annulée).
async function endedPrediction(session, channel) {
  const seen = mem.predSeen[channel];
  if (!seen || !seen.event || typeof seen.event.id !== "string") return null;
  const now = Date.now();
  if (!(seen.at <= now && now - seen.at < LIMIT.resolvedKeepMs)) {
    delete mem.predSeen[channel];
    save("predSeen");
    return null;
  }
  const winners = await readResolved(session, channel).catch(() => null);
  if (!winners || !has(winners, seen.event.id)) return null;
  const winner = winners[seen.event.id];
  return Object.assign({}, seen.event, {
    status: winner ? "RESOLVED" : "CANCELED",
    winningOutcomeId: winner,
    self: mergeSelf(seen.event.id, seen.event.self)
  });
}

const POLL_STATUSES = ["ACTIVE", "COMPLETED", "TERMINATED", "ARCHIVED"];

function normalizePoll(p) {
  if (!p || typeof p.id !== "string" || !TWITCH_ID_RE.test(p.id)) return null;
  // Sans état : ACTIVE, comme l'app (LiveEventsService.fetchPoll). Le protocole
  // n'admet pas null : le site rejetterait tout le sondage, et la réponse d'un
  // vote pourtant compté passerait pour un échec.
  let status = typeof p.status === "string" ? p.status.toUpperCase() : "ACTIVE";
  // Autre état de Twitch (MODERATED, INVALID…) : sondage fini.
  if (!POLL_STATUSES.includes(status)) status = "TERMINATED";
  const choices = arr(p.choices)
    .filter((c) => c && typeof c.id === "string" && TWITCH_ID_RE.test(c.id))
    .slice(0, 10)
    .map((c) => ({
      id: c.id,
      title: str(c.title, 200),
      votes: c.votes && typeof c.votes.total === "number" ? int(c.votes.total) : int(c.totalVoters)
    }));
  let totalVotes = p.votes && typeof p.votes.total === "number" ? int(p.votes.total) : null;
  if (totalVotes === null && choices.length && choices.every((c) => c.votes !== null)) {
    totalVotes = choices.reduce((sum, c) => sum + c.votes, 0);
  }
  const settings = p.settings && typeof p.settings === "object" ? p.settings : {};
  const cpv = settings.communityPointsVotes && typeof settings.communityPointsVotes === "object" ? settings.communityPointsVotes : null;
  const duration = int(p.durationSeconds);
  return {
    id: p.id,
    title: str(p.title, 300),
    status,
    startedAt: str(p.startedAt, 40),
    durationSeconds: duration !== null ? duration : int(p.duration),
    totalVotes,
    choices,
    pointsVoting: {
      enabled: cpv && typeof cpv.isEnabled === "boolean" ? cpv.isEnabled : null,
      cost: cpv ? int(cpv.cost) : null
    }
  };
}

// Sondage en cours (fetchPoll de l'app).
function readPoll(session, channel, fresh) {
  return cachedRead(session.fp + ":poll:" + channel, LIMIT.readMs, async () => {
    const json = await gql(persisted("ChannelPollContext_GetViewablePoll", { login: channel }, HASH.viewablePoll), session);
    const first = Array.isArray(json) ? json[0] : json;
    const data = first && first.data;
    if (!data || typeof data !== "object") {
      throwGqlErrors(first);
      throw new TuError("twitch", "bad_response");
    }
    if (data.channel === null) throw new TuError("twitch", "channel_not_found");
    const p = data.channel && data.channel.viewablePoll;
    return p ? normalizePoll(p) : null;
  }, fresh);
}

// Tes votes : ceux faits depuis cette extension (Twitch ne les renvoie pas ici).
function withPollSelf(poll) {
  const local = mem.pollVotes[poll.id];
  return Object.assign({}, poll, {
    self: local ? { choiceIds: arr(local.choiceIds).slice(0, 10), votes: local.votes } : null
  });
}

// --- Présence « minute-watched » (ChannelPointsService.startWatchPresence) ----------

function findSpade(text) {
  const m = /"spade_url"\s*:\s*"(https:[^"]+)"/.exec(text || "");
  return m ? m[1].replace(/\\\//g, "/") : null;
}

function hostMatches(url, suffixes) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return suffixes.some((s) => u.hostname === s || u.hostname.endsWith("." + s));
  } catch (e) {
    return false;
  }
}

function settingsHostOk(url) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && (u.hostname === "static.twitchcdn.net" || u.hostname.endsWith(".twitch.tv"));
  } catch (e) {
    return false;
  }
}

// Adresse du spade : dans la page de la chaîne, sinon dans son fichier settings.<hash>.js.
async function spadeUrl(channel) {
  await loadState();
  const now = Date.now();
  const s = mem.spade;
  if (s && typeof s.url === "string" && s.at <= now && now - s.at < LIMIT.spadeMs) return s.url;
  const page = await fetchText(TWITCH_WWW + "/" + channel);
  let url = findSpade(page);
  if (!url) {
    const m = /(https:\/\/[^"']+?\/config\/settings\.[A-Za-z0-9]+\.js)/.exec(page);
    if (m && settingsHostOk(m[1])) url = findSpade(await fetchText(m[1]));
  }
  if (!url || !hostMatches(url, SPADE_HOST_SUFFIXES)) return null;
  mem.spade = { url, at: now };
  save("spade");
  return url;
}

// Même événement que l'app iOS. La réponse ne sert à rien : « no-cors », sans
// cookie, sans accès d'hôte au spade.
async function sendMinuteWatched(session, channel, channelId, broadcastId) {
  const user = await sessionUser(session);
  const url = await spadeUrl(channel);
  if (!url) return false;
  const payload = [{
    event: "minute-watched",
    properties: {
      channel_id: channelId,
      broadcast_id: broadcastId,
      channel,
      user_id: Number(user.userId),
      player: "site",
      live: true
    }
  }];
  try {
    await fetchWith(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: "data=" + encodeURIComponent(base64Utf8(JSON.stringify(payload)))
    }, () => null);
    return true;
  } catch (e) {
    mem.spade = null;
    save("spade");
    return false;
  }
}

// --- Opérations du protocole -----------------------------------------------------------

async function opStatus(settings) {
  // Empreinte de la session dans la clé : dans les 3 s après un changement
  // de compte, l'ancien était encore renvoyé.
  const s = await readSession();
  const key = "status:" + (s ? s.fp : "-") + ":" + settings.autoClaim + ":" + settings.allowSpend;
  return cachedRead(key, LIMIT.readMs, async () => {
    let session = null;
    if (s) {
      try {
        const u = await sessionUser(s);
        session = { login: u.login, userId: u.userId };
      } catch (e) {
        if (!(e instanceof TuError) || e.code !== "no_session") throw e;
      }
    }
    return { enabled: true, session, settings: { autoClaim: settings.autoClaim, allowSpend: settings.allowSpend } };
  });
}

async function opPointsGet(args, session) {
  const [pts, look, streaks] = await Promise.all([
    readPoints(session, args.channel),
    readPointsLook(session, args.channel),
    readStreaks(session).catch(() => null)
  ]);
  return {
    channelId: pts.channelId,
    balance: pts.balance,
    claimAvailable: !!pts.claimId,
    pointsName: look.pointsName,
    pointsIconUrl: look.pointsIconUrl,
    // Absente de la liste de Twitch : 0, comme l'app ; lecture ratée : null.
    watchStreak: streaks ? (has(streaks, pts.channelId) ? streaks[pts.channelId] : 0) : null
  };
}

// Réclamation du coffre (claimBonus de l'app). `auto` : coffre automatique.
async function claimChest(session, channel, pts, auto) {
  const body = persisted("ClaimCommunityPoints", { input: { channelID: pts.channelId, claimID: pts.claimId } }, HASH.claim);
  const res = await mutation(body, session, { auto });
  const claim = res.data && res.data.claimCommunityPoints;
  if (!claim || typeof claim !== "object") {
    throwGqlErrors(res);
    throw new TuError("twitch", "bad_response");
  }
  if (claim.error && claim.error.code) throw new TuError("twitch", safeCode(claim.error.code));
  invalidate(session, channel, ["points"]);
  delete mem.claimFails[pts.claimId];
  if (typeof claim.currentPoints === "number" && Number.isFinite(claim.currentPoints)) {
    const gained = claim.currentPoints - pts.balance;
    return { claimed: gained > 0 ? gained : null, balance: Math.trunc(claim.currentPoints) };
  }
  // La réponse ne donne pas toujours currentPoints : solde relu.
  const after = await readPoints(session, channel, true).catch(() => null);
  if (!after) return { claimed: null, balance: pts.balance };
  const gained = after.balance - pts.balance;
  return { claimed: gained > 0 ? gained : null, balance: after.balance };
}

async function opPointsClaim(args, session) {
  const pts = await readPoints(session, args.channel, true);
  if (!pts.claimId) throw new TuError("no_claim");
  return claimChest(session, args.channel, pts, false);
}

// Chaînes regardées sur le site (battement de présence, chaque minute) :
// id → dernier battement. Les coffres annoncés par Hermes ne sont réclamés
// que pour elles (onAccountEvent) — avant, pour toute chaîne dès qu'une page
// du site était ouverte, même regardée sur twitch.tv ou le téléphone.
const watchedAt = new Map();
const WATCHED_MS = 3 * 60000;
function noteWatched(channelId) {
  if (!channelId) return;
  const now = Date.now();
  watchedAt.set(String(channelId), now);
  for (const [id, at] of watchedAt) if (now - at > WATCHED_MS) watchedAt.delete(id);
}

// Échecs gardés (coffres et drops, par identifiant) : une seule borne — les
// drops élaguaient à 20, au risque d'oublier les échecs des coffres.
const CLAIM_FAILS_MAX = 50;

async function opWatchBeat(args, session, settings) {
  const channel = args.channel;
  const [pts, broadcastId] = await Promise.all([
    readPoints(session, channel),
    readBroadcastId(session, channel, true)
  ]);
  if (!broadcastId) return { live: false, balance: pts.balance, claimed: null };
  noteWatched(pts.channelId);
  await sendMinuteWatched(session, channel, pts.channelId, broadcastId).catch(() => false);
  let claimed = null;
  let balance = pts.balance;
  const fails = pts.claimId ? mem.claimFails[pts.claimId] : null;
  if (settings.autoClaim && pts.claimId && !(fails && fails.n >= 3) && takeSlot("claimAuto", LIMIT.claimMs)) {
    try {
      const r = await claimChest(session, channel, pts, true);
      claimed = r.claimed;
      balance = r.balance;
    } catch (e) {
      if (e instanceof TuError && e.code === "no_session") throw e;
      // Échec : nouvel essai au battement suivant, abandon au 3e (comme l'app, qui s'arrête au 4e).
      mem.claimFails[pts.claimId] = { n: ((fails && fails.n) || 0) + 1, at: Date.now() };
      pruneMap(mem.claimFails, CLAIM_FAILS_MAX);
    }
    save("claimFails");
  }
  return { live: true, balance, claimed };
}

async function opPredictionsGet(args, session) {
  const channel = args.channel;
  const [pts, ev] = await Promise.all([readPoints(session, channel), readPredictionContext(session, channel)]);
  let event = null;
  if (ev) {
    const selfMap = await readPredictionSelf(session, channel).catch(() => null);
    event = Object.assign({}, ev, { self: mergeSelf(ev.id, selfMap ? selfMap[ev.id] : null) });
    rememberPrediction(channel, event);
  } else {
    event = await endedPrediction(session, channel);
  }
  return { balance: pts.balance, event };
}

async function opPredictionsBet(args, session) {
  const channel = args.channel;
  const sendBy = Date.now() + LIMIT.spendSendMs;
  const [pts, ev, selfMap] = await Promise.all([
    readPoints(session, channel, true),
    readPredictionContext(session, channel, true),
    readPredictionSelf(session, channel, true).catch(() => null)
  ]);
  if (!ev || ev.id !== args.eventId) throw new TuError("bad_args", "eventId");
  if (ev.status !== "ACTIVE") throw new TuError("bad_args", "not_active");
  if (!ev.outcomes.some((o) => o.id === args.outcomeId)) throw new TuError("bad_args", "outcomeId");
  if (args.points > pts.balance) throw new TuError("bad_args", "points");
  const mine = mergeSelf(ev.id, selfMap ? selfMap[ev.id] : null);
  if (mine && mine.outcomeId !== args.outcomeId) throw new TuError("bad_args", "other_outcome");

  const input = { eventID: ev.id, outcomeID: args.outcomeId, points: args.points, transactionID: hex32() };
  const res = await mutation(persisted("MakePrediction", { input }, HASH.makePrediction), session, { sendBy });
  const made = res.data && res.data.makePrediction;
  if (!made || typeof made !== "object") {
    throwGqlErrors(res);
    throw new TuError("twitch", "bad_response");
  }
  if (made.error && made.error.code) throw new TuError("twitch", safeCode(made.error.code));

  // Total misé sur cette issue (on peut y rajouter des points).
  const total = (mine && mine.outcomeId === args.outcomeId ? mine.points : 0) + args.points;
  mem.predBets[ev.id] = { outcomeId: args.outcomeId, points: total, at: Date.now() };
  pruneMap(mem.predBets, 50);
  save("predBets");
  invalidate(session, channel, ["points", "pred", "predself"]);
  // Solde relu seulement s'il reste le temps de répondre avant l'abandon du site.
  const after = Date.now() <= sendBy ? await readPoints(session, channel, true).catch(() => null) : null;
  const expected = pts.balance - args.points;
  const balance = after ? Math.min(after.balance, expected) : expected;
  return { balance: Math.max(0, balance), self: { outcomeId: args.outcomeId, points: total } };
}

async function opPollsGet(args, session) {
  const poll = await readPoll(session, args.channel);
  return { poll: poll ? withPollSelf(poll) : null };
}

async function opPollsVote(args, session) {
  const channel = args.channel;
  const sendBy = Date.now() + LIMIT.spendSendMs;
  const [user, poll] = await Promise.all([sessionUser(session), readPoll(session, channel, true)]);
  if (!poll || poll.id !== args.pollId) throw new TuError("bad_args", "pollId");
  if (poll.status !== "ACTIVE") throw new TuError("bad_args", "not_active");
  if (!poll.choices.some((c) => c.id === args.choiceId)) throw new TuError("bad_args", "choiceId");

  // tokens null = vote gratuit (comme l'app). Vote payé en points : forme
  // { bits, channelPoints } du site de Twitch (pas dans l'app iOS).
  let tokens = null;
  if (args.withPoints) {
    const cost = poll.pointsVoting.cost;
    if (poll.pointsVoting.enabled !== true || !(typeof cost === "number" && cost > 0)) {
      throw new TuError("bad_args", "withPoints");
    }
    const pts = await readPoints(session, channel, true);
    if (cost > pts.balance) throw new TuError("bad_args", "points");
    tokens = { bits: 0, channelPoints: cost };
  }
  const input = { pollID: poll.id, choiceID: args.choiceId, userID: user.userId, voteID: hex32(), tokens };
  const res = await mutation(persisted("ChannelPollContext_VoteInPoll", { input }, HASH.voteInPoll), session, { sendBy });
  const vote = res.data && res.data.voteInPoll;
  if (!vote || gqlErrors(res).length) {
    throwGqlErrors(res);
    throw new TuError("twitch", "bad_response");
  }
  if (typeof vote === "object" && vote.error && vote.error.code) throw new TuError("twitch", safeCode(vote.error.code));

  const rec = mem.pollVotes[poll.id] || { choiceIds: [], votes: 0 };
  rec.choiceIds = arr(rec.choiceIds);
  if (!rec.choiceIds.includes(args.choiceId)) rec.choiceIds.push(args.choiceId);
  rec.votes = (typeof rec.votes === "number" ? rec.votes : 0) + 1;
  rec.at = Date.now();
  mem.pollVotes[poll.id] = rec;
  pruneMap(mem.pollVotes, 50);
  save("pollVotes");
  invalidate(session, channel, args.withPoints ? ["poll", "points"] : ["poll"]);
  const fresh = Date.now() <= sendBy ? await readPoll(session, channel, true).catch(() => null) : null;
  return { poll: withPollSelf(fresh && fresh.id === poll.id ? fresh : poll) };
}

// Rejoindre un raid (mutation JoinRaid, absente de l'app iOS). Hash non
// vérifié : si Twitch ne le connaît pas, même mutation écrite en clair.
async function opRaidJoin(args, session) {
  const input = { raidID: args.raidId };
  let res = await mutation(persisted("JoinRaid", { input }, HASH.joinRaid), session);
  if (gqlErrors(res).some((m) => /PersistedQueryNotFound/i.test(m))) {
    res = await mutation([{ operationName: "JoinRaid", query: Q.joinRaid, variables: { input } }], session);
  }
  if (gqlErrors(res).length) throwGqlErrors(res);
  const data = res.data;
  if (!data || typeof data !== "object" || data.joinRaid === undefined) throw new TuError("twitch", "bad_response");
  const join = data.joinRaid;
  if (join && typeof join === "object" && join.error && join.error.code) throw new TuError("twitch", safeCode(join.error.code));
  return { joined: !!join };
}

// Réponse gardée pour ce raid et ce compte (« <empreinte>:<raid> », au plus
// une fois par raid), sauf échec passager.
function rememberRaid(key, res) {
  const msg = res.ok ? "" : String(res.error.message || "");
  const lasting = res.ok || (res.error.code === "twitch" && msg !== "network" && msg !== "bad_response" && !msg.startsWith("http_"));
  if (lasting) {
    mem.raidJoins[key] = { res, at: Date.now() };
    pruneMap(mem.raidJoins, 20);
    save("raidJoins");
  }
  return res;
}

// --- Drops (Drops.swift de l'app iOS) ----------------------------------------------------

function httpsUrl(v) {
  return typeof v === "string" && /^https:\/\/[^\s"'<>\\]{1,800}$/.test(v) ? v : null;
}

// Jeton d'intégrité déjà gardé pour cette session, sans en obtenir un.
function cachedIntegrity(session) {
  const cur = mem.integrity;
  return cur && cur.fp === session.fp && cur.expiresAt - Date.now() > 60000 ? cur : null;
}

// Campagne de Drops.swift `campaign(_:)` : forme du protocole et, à part,
// `needsLink` (compte de jeu à lier : pas de réclamation automatique).
function normalizeCampaign(c) {
  if (!c || typeof c.id !== "string" || !TWITCH_ID_RE.test(c.id)) return null;
  const drops = arr(c.timeBasedDrops)
    .filter((d) => d && typeof d.id === "string" && TWITCH_ID_RE.test(d.id))
    .slice(0, 50)
    .map((d) => {
      const me = d.self && typeof d.self === "object" ? d.self : null;
      const edge = arr(d.benefitEdges)[0];
      const benefit = edge && edge.benefit && typeof edge.benefit === "object" ? edge.benefit : null;
      const required = int(d.requiredMinutesWatched);
      const current = me ? int(me.currentMinutesWatched) : null;
      const claimed = !!me && me.isClaimed === true;
      const instance = me && typeof me.dropInstanceID === "string" && DROP_INSTANCE_RE.test(me.dropInstanceID) ? me.dropInstanceID : null;
      // Réclamable comme `canClaim` de l'app : pas réclamé, instance donnée, minutes atteintes.
      const canClaim = !claimed && instance !== null && (current || 0) >= (required || 0);
      return {
        id: d.id,
        name: str(benefit && benefit.name, 200) || str(d.name, 200),
        imageUrl: httpsUrl(benefit && benefit.imageAssetURL),
        requiredMinutes: required !== null ? required : 0,
        currentMinutes: current !== null ? current : 0,
        claimed,
        dropInstanceId: canClaim ? instance : null
      };
    });
  const link = typeof c.accountLinkURL === "string" ? c.accountLinkURL : "";
  const connected = c.self && typeof c.self.isAccountConnected === "boolean" ? c.self.isAccountConnected : true;
  return {
    campaign: {
      id: c.id,
      name: str(c.name, 200),
      gameName: c.game && typeof c.game === "object" ? str(c.game.displayName, 200) : null,
      endsAt: str(c.endAt, 40),
      drops
    },
    needsLink: !connected && !link.includes("twitch.tv"),
    linkUrl: httpsUrl(link),
    // Page Drops (drops.inventory) seulement : jaquette du jeu et début.
    gameBoxArt: c.game && typeof c.game === "object" ? httpsUrl(c.game.boxArtURL) : null,
    startsAt: str(c.startAt, 40)
  };
}

// Campagnes de drops de la chaîne (dropsChannelId de l'app) : id de la chaîne
// et ids des campagnes, gardés 10 min.
function readDropsChannel(session, channel) {
  return cachedRead("dropsch:" + channel, LIMIT.dropsChannelMs, async () => {
    const json = await gql({ query: Q.dropsChannel, variables: { l: channel } }, session, { auth: false });
    const data = json.data;
    if (!data || typeof data !== "object") {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    const user = data.user;
    if (!user || typeof user.id !== "string" || !NUMERIC_ID_RE.test(user.id)) return { channelId: null, campaignIds: [] };
    const list = user.channel && Array.isArray(user.channel.viewerDropCampaigns) ? user.channel.viewerDropCampaigns : [];
    const campaignIds = list.map((c) => c && c.id).filter((id) => typeof id === "string" && TWITCH_ID_RE.test(id));
    return { channelId: user.id, campaignIds };
  });
}

// Inventaire du compte (refresh de l'app) : campagnes commencées, progression comprise.
function readDropsInventory(session, fresh) {
  return cachedRead(session.fp + ":dropsinv", LIMIT.inventoryMs, async () => {
    const json = await gql({ query: Q.dropsInventory }, session);
    const user = json.data && json.data.currentUser;
    const inventory = user && user.inventory;
    if (!user || typeof user !== "object") {
      throwGqlErrors(json);
      throw new TuError(json.data && json.data.currentUser === null ? "no_session" : "twitch", "bad_response");
    }
    return arr(inventory && inventory.dropCampaignsInProgress).map(normalizeCampaign).filter(Boolean);
  }, fresh);
}

// Toutes les campagnes ouvertes (refreshAvailable de l'app), pour celles de la
// chaîne pas encore commencées. Avec un jeton d'intégrité seulement s'il est
// déjà gardé : une lecture n'ouvre jamais d'onglet (l'app, elle, en obtient un).
function readDropsDashboard(session) {
  const it = cachedIntegrity(session);
  // Clé selon qu'un jeton est gardé : sans jeton, la réponse vide est gardée
  // 10 min ; dès qu'un jeton existe, nouvelle lecture.
  return cachedRead(session.fp + ":dropsdash:" + (it ? "it" : "none"), LIMIT.lookMs, async () => {
    const body = { query: Q.dropsDashboard };
    let json = await gql(body, session);
    if (gqlErrors(json).some((m) => /integrity/i.test(m))) {
      // Pas lisible sans jeton : null (la page Drops le dit).
      if (!it) return null;
      json = await gql(body, session, { integrity: it });
    }
    const user = json.data && json.data.currentUser;
    if (!user || !Array.isArray(user.dropCampaigns)) {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    return user.dropCampaigns.map(normalizeCampaign).filter(Boolean);
  });
}

// Drop crédité en ce moment sur la chaîne (refreshSession de l'app).
function readDropSession(session, channelId) {
  return cachedRead(session.fp + ":dropsess:" + channelId, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.dropsSession, variables: { c: channelId } }, session);
    const s = json.data && json.data.currentUser && json.data.currentUser.dropCurrentSession;
    if (!s || typeof s.dropID !== "string") return null;
    return { dropId: s.dropID, currentMinutes: int(s.currentMinutesWatched) };
  });
}

async function opDropsGet(args, session) {
  const ch = await readDropsChannel(session, args.channel);
  if (!ch.campaignIds.length) return { channelHasDrops: false, campaigns: [] };
  const [inventory, current] = await Promise.all([
    readDropsInventory(session),
    ch.channelId ? readDropSession(session, ch.channelId).catch(() => null) : null
  ]);
  const wanted = ch.campaignIds;
  const found = inventory.filter((c) => wanted.includes(c.campaign.id));
  const missing = wanted.filter((id) => !found.some((c) => c.campaign.id === id));
  let extra = [];
  if (missing.length) {
    const dashboard = (await readDropsDashboard(session).catch(() => null)) || [];
    extra = dashboard.filter((c) => missing.includes(c.campaign.id));
  }
  const campaigns = found.concat(extra).map((c) => {
    const campaign = Object.assign({}, c.campaign);
    // Compte de jeu à lier : rien de réclamable d'ici (la récompense pouvait
    // être perdue ; la réclamation automatique et l'app les écartent déjà),
    // et l'adresse pour le lier.
    if (c.needsLink) {
      campaign.drops = campaign.drops.map((d) => (d.dropInstanceId ? Object.assign({}, d, { dropInstanceId: null }) : d));
      campaign.needsLink = true;
      campaign.linkUrl = c.linkUrl;
    }
    // Minutes du drop en cours : celles de la session si l'inventaire est en retard.
    if (current && current.currentMinutes !== null) {
      campaign.drops = campaign.drops.map((d) => (d.id === current.dropId && current.currentMinutes > d.currentMinutes
        ? Object.assign({}, d, { currentMinutes: current.currentMinutes })
        : d));
    }
    return campaign;
  });
  campaigns.sort((a, b) => (Date.parse(a.endsAt || "") || Infinity) - (Date.parse(b.endsAt || "") || Infinity));
  return { channelHasDrops: true, campaigns };
}

// Réclamation d'un drop (claim / sendClaim de l'app). true : accordé ou déjà fait.
async function claimDrop(session, dropInstanceId, auto) {
  const body = persisted("DropsPage_ClaimDropRewards", { input: { dropInstanceID: dropInstanceId } }, HASH.dropsClaim);
  const res = await mutation(body, session, { auto });
  if (gqlErrors(res).length) throwGqlErrors(res);
  readCache.delete(session.fp + ":dropsinv");
  const out = res.data && res.data.claimDropRewards;
  const status = out && typeof out.status === "string" ? out.status : null;
  // ELIGIBLE_FOR_ALL : accordé ; DROP_INSTANCE_ALREADY_CLAIMED : déjà fait.
  if (status === "ELIGIBLE_FOR_ALL" || status === "DROP_INSTANCE_ALREADY_CLAIMED") return true;
  if (status) throw new TuError("twitch", safeCode(status));
  return false;
}

async function opDropsClaim(args, session) {
  return { claimed: await claimDrop(session, args.dropInstanceId, false) };
}

// Jeton de lecture AU NOM DU COMPTE (accountPlaybackToken de l'app) : sans
// jeton d'intégrité d'abord, puis avec si Twitch en demande un (le gardé,
// puis un neuf). null s'il est refusé ou anonyme (il ne ferait rien avancer).
async function accountPlaybackToken(session, channel) {
  const body = { query: Q.playbackToken, variables: { l: channel } };
  // Chrome pendant une lecture par un proxy : ses playlists y passent, son jeton aussi.
  let json = await sameRouteAsPlaylists(() => gql(body, session));
  for (let tries = 0; tries < 2 && gqlErrors(json).some((m) => /integrity/i.test(m)); tries++) {
    let it;
    try {
      it = await getIntegrity(session, { force: tries > 0, auto: true });
    } catch (e) {
      return null;
    }
    json = await sameRouteAsPlaylists(() => gql(body, session, { integrity: it }));
  }
  const pat = json.data && json.data.streamPlaybackAccessToken;
  if (!pat || typeof pat.value !== "string" || typeof pat.signature !== "string") return null;
  if (!/"user_id":\d/.test(pat.value)) return null;
  // Lecture refusée à ce compte (géoblocage…) : `authorization.forbidden`.
  // Sans pub (abonné à la chaîne, ou Turbo qu'elle accepte) : `hide_ads`, ou
  // `show_ads` faux — jamais `turbo` seul, une chaîne peut le refuser
  // (TwitchAPI.swift, accountPlaybackToken).
  let forbidden = false;
  let adFree = false;
  let subscriber = false;
  try {
    const v = JSON.parse(pat.value);
    forbidden = !!(v && v.authorization && v.authorization.forbidden === true);
    adFree = !!v && (v.hide_ads === true || v.show_ads === false);
    subscriber = !!v && v.subscriber === true;
  } catch (e) {
    forbidden = false;
  }
  return { value: pat.value, signature: pat.signature, forbidden, adFree, subscriber };
}

function hlsUrl(url) {
  return hostMatches(url, ["hls.ttvnw.net"]);
}

// Playlist d'une variante : euw31.playlist.ttvnw.net aujourd'hui (seul
// hls.ttvnw.net était accepté : la pulsation des drops n'en trouvait plus).
function variantUrl(url) {
  return hostMatches(url, VARIANT_HOST_SUFFIXES);
}

// Plus petite qualité du direct (lowestVariant de l'app) : la dernière
// variante de la liste maîtresse d'usher, lue avec le jeton du compte.
async function lowestVariant(session, channel) {
  const pat = await accountPlaybackToken(session, channel);
  if (!pat) return null;
  const params = new URLSearchParams({ allow_source: "true", allow_audio_only: "true", sig: pat.signature, token: pat.value });
  const master = "https://usher.ttvnw.net/api/channel/hls/" + channel + ".m3u8?" + params.toString();
  const { status, body } = await fetchWith(master, { method: "GET" }, (res) => res.text());
  if (status !== 200 || typeof body !== "string") return null;
  const lines = body.split("\n");
  let last = null;
  for (let i = 0; i + 1 < lines.length; i++) {
    if (lines[i].startsWith("#EXT-X-STREAM-INF")) last = lines[i + 1].trim();
  }
  if (!last) return null;
  let url;
  try {
    url = new URL(last, master).href;
  } catch (e) {
    return null;
  }
  return variantUrl(url) ? url : null;
}

// Relit la playlist et demande chaque nouveau segment en HEAD (poll de l'app).
async function pollVariant(st) {
  let res;
  try {
    res = await fetchWith(st.variant, { method: "GET" }, (r) => r.text());
  } catch (e) {
    return "ok"; // pas de réponse : la même playlist au prochain coup, comme l'app
  }
  if (res.status === 404) return "offline";
  if (res.status !== 200 || typeof res.body !== "string") return "expired";
  const lines = res.body.split("\n");
  const fresh = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].startsWith("#EXTINF")) continue;
    const uri = lines[i + 1].trim();
    if (!uri || uri.startsWith("#") || st.seen.includes(uri)) continue;
    st.seen.push(uri);
    let url;
    try {
      url = new URL(uri, st.variant).href;
    } catch (e) {
      continue;
    }
    if (hlsUrl(url)) fresh.push(url);
  }
  if (st.seen.length > 64) st.seen.splice(0, st.seen.length - 64);
  for (const url of fresh) {
    let r;
    try {
      r = await fetchWith(url, { method: "HEAD" }, () => null);
    } catch (e) {
      continue;
    }
    if (r.status === 401 || r.status === 403) return "expired";
  }
  return "ok";
}

let dropsClaiming = null;

// Drops réclamables de l'inventaire, réclamés (comme refresh(autoClaim:) de
// l'app) ; leurs noms vont dans la pulsation de cette chaîne. Une seule à la fois.
function autoClaimDrops(session, channel) {
  if (dropsClaiming) return dropsClaiming;
  dropsClaiming = (async () => {
    const inventory = await readDropsInventory(session, true).catch(() => []);
    const names = [];
    all: for (const c of inventory) {
      if (c.needsLink) continue;
      for (const d of c.campaign.drops) {
        if (!d.dropInstanceId) continue;
        const fails = mem.claimFails[d.dropInstanceId];
        if (fails && fails.n >= 3) continue;
        let ok = false;
        try {
          ok = await claimDrop(session, d.dropInstanceId, true);
        } catch (e) {
          // Session partie ou jeton d'intégrité impossible : les suivants échoueraient aussi.
          if (e instanceof TuError && (e.code === "no_session" || e.code === "integrity")) break all;
        }
        if (ok) names.push(d.name || d.id);
        else {
          // Refus sans erreur (false) compté aussi : il était retenté sans fin.
          mem.claimFails[d.dropInstanceId] = { n: ((fails && fails.n) || 0) + 1, at: Date.now() };
          pruneMap(mem.claimFails, CLAIM_FAILS_MAX);
          save("claimFails");
        }
      }
    }
    // Pour toutes les chaînes suivies par la pulsation de ce compte : la
    // réclamation est commune, les noms n'allaient qu'à celle qui l'avait
    // lancée (avis dans le mauvais onglet, ou perdu).
    if (names.length) {
      for (const st of Object.values(mem.dropPulse)) {
        if (st && st.fp === session.fp) st.claimed = arr(st.claimed).concat(names).slice(-20);
      }
      save("dropPulse");
    }
  })().catch(() => {}).finally(() => {
    dropsClaiming = null;
  });
  return dropsClaiming;
}

function pulseState(channel, fp) {
  let st = mem.dropPulse[channel];
  // Autre compte : rien de l'ancien (minutes et réclamations iraient à l'autre).
  if (!st || st.fp !== fp) {
    st = { fp, variant: null, seen: [], offlineHits: 0, failures: 0, refusals: 0, retryAt: 0, inventoryAt: 0, claimed: [] };
    mem.dropPulse[channel] = st;
  }
  st.at = Date.now();
  pruneMap(mem.dropPulse, 6);
  return st;
}

function takeClaimedNames(st) {
  const names = arr(st.claimed).filter((n) => typeof n === "string").map((n) => n.slice(0, 200));
  st.claimed = [];
  return names;
}

// Un battement de la pulsation de l'app (run), rythmé par le site.
async function opDropsPulse(args, session, settings) {
  const channel = args.channel;
  const ch = await readDropsChannel(session, channel);
  if (!ch.campaignIds.length) {
    delete mem.dropPulse[channel];
    save("dropPulse");
    return { active: false, claimed: [] };
  }
  const st = pulseState(channel, session.fp);
  const now = Date.now();
  let active = false;
  if (!st.variant && !(st.retryAt && now < st.retryAt)) {
    const variant = await lowestVariant(session, channel).catch((e) => {
      if (e instanceof TuError && e.code === "no_session") throw e;
      return null;
    });
    if (!variant && st.offlineHits > 0) st.offlineHits++;   // fin du direct qui se confirme
    else st.failures = variant ? 0 : st.failures + 1;
    st.variant = variant;
    st.retryAt = st.failures > 2 || st.refusals > 2 ? now + LIMIT.pulseRetryMs : 0;
  }
  if (st.variant) {
    const r = await pollVariant(st);
    if (r === "ok") {
      st.offlineHits = 0;
      st.refusals = 0;
      active = true;
    } else if (r === "expired") {
      st.variant = null; // jeton de lecture expiré (~20 min) : un neuf au prochain coup
      st.refusals++;
    } else {
      st.variant = null; // 404 : variante changée ou coupure ; trois de suite, direct fini
      st.offlineHits++;
    }
  }
  if (st.offlineHits >= 3) {
    const names = takeClaimedNames(st);
    delete mem.dropPulse[channel];
    save("dropPulse");
    return { active: false, claimed: names };
  }
  let claiming = null;
  if (settings.autoClaim && now - (st.inventoryAt || 0) >= LIMIT.pulseInventoryMs) {
    st.inventoryAt = now;
    claiming = autoClaimDrops(session, channel);
  } else if (dropsClaiming) {
    claiming = dropsClaiming;
  }
  save("dropPulse");
  if (claiming) await Promise.race([claiming, sleep(LIMIT.pulseClaimWaitMs)]);
  const cur = mem.dropPulse[channel] || st;
  const claimed = takeClaimedNames(cur);
  save("dropPulse");
  return { active, claimed };
}

// --- Qualités supérieures (Enhanced Broadcasting) ----------------------------------------
//
// Twitch ne sert les variantes au-dessus de 1080p (1440p, 4K, parfois en HEVC
// ou en AV1) qu'au jeton de lecture d'un compte : celui d'un jeton anonyme dit
// `maximum_resolution: FULL_HD` (« AUTHZ_NOT_LOGGED_IN » au-delà). Comme l'app
// iOS (TwitchAPI.swift : HigherQualities, usherLiveLinks), la liste du direct
// est demandée avec le jeton du compte et `supported_codecs`.
//
// Ce qui va à la page (PROTOCOL.md, « Sécurité ») :
// - hq.master : pour chaque variante, un identifiant tiré au hasard et ce que
//   dit sa ligne #EXT-X-STREAM-INF (nom, taille, cadence, débit, codecs).
//   Ni le jeton de lecture, ni l'adresse usher, ni celles des playlists des
//   variantes : elles restent dans mem.hq (storage.session).
// - hq.playlist : la playlist de cette variante, RÉÉCRITE balise par balise
//   (cleanMediaPlaylist) : durées, numéros, dates, pauses pub (sans leurs
//   attributs propres à Twitch), segments et fichier d'initialisation, en
//   adresses absolues https du CDN de Twitch. Les balises propres à Twitch
//   (session, déclencheurs signés…) et les inconnues ne passent pas.
// La page lit les segments elle-même : leur CDN accepte toute origine. Les
// playlists, non : refusées (403) dès qu'un en-tête Origin étranger est là
// (celui du site, ou celui d'une extension sans accès à l'hôte), d'où
// hq.playlist, et l'accès https://*.playlist.ttvnw.net/* du manifeste.

// Attributs d'une balise (`NOM=valeur` ou `NOM="valeur"`).
function m3u8Attrs(text) {
  const out = {};
  const re = /([A-Z0-9-]+)=("[^"\r\n]*"|[^,\r\n]*)/g;
  let m;
  while ((m = re.exec(text))) {
    if (!has(out, m[1])) out[m[1]] = m[2].startsWith('"') ? m[2].slice(1, -1) : m[2];
  }
  return out;
}

// Nom d'une variante, comme worker.js (variantName) et l'app (parseMaster) :
// VIDEO, STABLE-VARIANT-ID ou IVS-NAME (« 1440p60 », « 720p30 »), le nom du
// groupe pour l'original (VIDEO="chunked", NAME="1440p60 (source)"), sinon
// la taille et la cadence.
function variantLabel(a, groupName, height, fps) {
  const clean = (s) => (typeof s === "string" ? s.replace(/\s*\(source\)\s*$/i, "").trim() : "");
  for (const raw of [a.VIDEO, a["STABLE-VARIANT-ID"], a["IVS-NAME"], groupName]) {
    const s = clean(raw);
    if (s !== "chunked" && /^[A-Za-z0-9_.-]{1,24}$/.test(s)) return s;
  }
  if (height > 0) return height + "p" + (fps >= 1 ? Math.round(fps) : "");
  return "audio_only";
}

// Variantes de la liste maîtresse du compte (20 au plus) : adresse, gardée
// ici, et ce que la page peut en savoir. `source` : l'original
// (VIDEO="chunked", groupe « (source) », ou seule variante IVS marquée
// source — en multi-encodage, IVS les marque toutes).
function parseHqMaster(text, base) {
  const lines = text.split("\n").map((l) => l.trim());
  const groupNames = {};
  const sourceGroups = new Set();
  for (const l of lines) {
    if (!l.startsWith("#EXT-X-MEDIA:")) continue;
    const a = m3u8Attrs(l.slice(13));
    if (a.TYPE !== "VIDEO" || !a["GROUP-ID"]) continue;
    groupNames[a["GROUP-ID"]] = a.NAME || "";
    if (/\(source\)/i.test(a.NAME || "")) sourceGroups.add(a["GROUP-ID"]);
  }
  const ivsSources = lines.filter((l) => {
    if (!l.startsWith("#EXT-X-STREAM-INF:")) return false;
    const a = m3u8Attrs(l.slice(18));
    return a["IVS-VARIANT-SOURCE"] === "source" && !!a.RESOLUTION;
  }).length;
  const out = [];
  for (let i = 0; i < lines.length && out.length < 20; i++) {
    if (!lines[i].startsWith("#EXT-X-STREAM-INF:")) continue;
    const a = m3u8Attrs(lines[i].slice(18));
    let uri = "";
    for (let j = i + 1; j < lines.length; j++) {
      if (!lines[j] || lines[j].startsWith("#EXT-X-STREAM-INF:")) break;
      if (!lines[j].startsWith("#")) {
        uri = lines[j];
        break;
      }
    }
    let url = null;
    try {
      url = uri ? new URL(uri, base).href : null;
    } catch (e) {
      url = null;
    }
    const codecs = /^[A-Za-z0-9.,]{1,120}$/.test(a.CODECS || "") ? a.CODECS : "";
    if (!url || !variantUrl(url) || !codecs) continue;
    const size = /^(\d{1,5})x(\d{1,5})$/.exec(a.RESOLUTION || "");
    const width = size ? Number(size[1]) : 0;
    const height = size ? Number(size[2]) : 0;
    const rate = Number(a["FRAME-RATE"]);
    const fps = Number.isFinite(rate) && rate > 0 && rate <= 300 ? Math.round(rate * 1000) / 1000 : 0;
    const bandwidth = /^\d{1,10}$/.test(a.BANDWIDTH || "") ? Number(a.BANDWIDTH) : 0;
    const group = a.VIDEO || "";
    const source = group === "chunked" || sourceGroups.has(group) ||
      (ivsSources === 1 && a["IVS-VARIANT-SOURCE"] === "source" && height > 0);
    out.push({ url, name: variantLabel(a, groupNames[group], height, fps), source, width, height, fps, bandwidth, codecs });
  }
  return out;
}

// Adresse d'un segment (ou d'un fichier d'initialisation) que la page peut
// lire : absolue, https, sur le CDN de Twitch ; jamais usher, une playlist,
// un déclencheur, ni une adresse qui porterait un jeton de lecture.
// Écrite en entier dans la playlist (Twitch n'en met pas d'autres) : une
// adresse relative serait résolue contre celle de la variante, signée, et en
// garderait l'hôte et les dossiers — selon sa forme, un morceau de cette
// adresse passerait à la page.
function segmentUrl(uri) {
  if (typeof uri !== "string" || !/^https:\/\//i.test(uri)) return null;
  let u;
  try {
    u = new URL(uri);
  } catch (e) {
    return null;
  }
  const host = u.hostname;
  if (u.protocol !== "https:" || u.username || u.password || u.port) return null;
  if (!SEGMENT_HOST_SUFFIXES.some((s) => host === s || host.endsWith("." + s))) return null;
  if (host === "usher.ttvnw.net" || host === "playlist.ttvnw.net" || host.endsWith(".playlist.ttvnw.net")) return null;
  if (/\/(playlist|trigger|api)\//i.test(u.pathname) || /\.m3u8$/i.test(u.pathname)) return null;
  if (/[?&](sig|token|nauth|nauthsig)=/i.test(u.search)) return null;
  const href = u.href;
  return href.length <= 4000 && !/[\s"]/.test(href) ? href : null;
}

// Pause pub (classe « twitch-stitched-ad ») : ID, classe, début, fin ou
// durée — ce que lit le lecteur du site (player.js, readAdBreaks). Ses
// attributs X-TV-TWITCH-* (suivi publicitaire, adresses signées) restent ici,
// comme les autres classes de Twitch (session, déclencheurs…).
function adDateRange(value) {
  const a = m3u8Attrs(value);
  if (a.CLASS !== "twitch-stitched-ad") return null;
  if (!/^[A-Za-z0-9_.:-]{1,100}$/.test(a.ID || "") || !M3U8_DATE_RE.test(a["START-DATE"] || "")) return null;
  let s = '#EXT-X-DATERANGE:ID="' + a.ID + '",CLASS="twitch-stitched-ad",START-DATE="' + a["START-DATE"] + '"';
  if (M3U8_DATE_RE.test(a["END-DATE"] || "")) s += ',END-DATE="' + a["END-DATE"] + '"';
  if (M3U8_DECIMAL_RE.test(a.DURATION || "")) s += ",DURATION=" + a.DURATION;
  if (M3U8_DECIMAL_RE.test(a["PLANNED-DURATION"] || "")) s += ",PLANNED-DURATION=" + a["PLANNED-DURATION"];
  return s;
}

// Playlist d'une variante, réécrite pour la page (liste blanche de balises,
// valeurs vérifiées). null si elle est illisible : la page n'en reçoit rien.
// Un segment hors du CDN de Twitch, ou relatif, devient un trou (#EXT-X-GAP,
// adresse factice jamais demandée), sans décaler les numéros des suivants.
function cleanMediaPlaylist(text) {
  const lines = text.split("\n");
  if (!lines.length || lines[0].trim() !== "#EXTM3U") return null;
  const out = ["#EXTM3U"];
  let gaps = 0;
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (!line.startsWith("#")) {
      const url = segmentUrl(line);
      if (url) out.push(url);
      else out.push("#EXT-X-GAP", "https://gap.invalid/" + (++gaps) + ".ts");
      continue;
    }
    const colon = line.indexOf(":");
    const tag = colon < 0 ? line : line.slice(0, colon);
    const value = colon < 0 ? "" : line.slice(colon + 1);
    switch (tag) {
      case "#EXT-X-VERSION":
      case "#EXT-X-TARGETDURATION":
      case "#EXT-X-MEDIA-SEQUENCE":
      case "#EXT-X-DISCONTINUITY-SEQUENCE":
        if (!/^\d{1,12}$/.test(value)) return null;
        out.push(tag + ":" + value);
        break;
      case "#EXT-X-PLAYLIST-TYPE":
        if (value === "EVENT" || value === "VOD") out.push(tag + ":" + value);
        break;
      case "#EXT-X-INDEPENDENT-SEGMENTS":
      case "#EXT-X-DISCONTINUITY":
      case "#EXT-X-GAP":
      case "#EXT-X-ENDLIST":
        out.push(tag);
        break;
      case "#EXT-X-PROGRAM-DATE-TIME":
        if (M3U8_DATE_RE.test(value)) out.push(tag + ":" + value);
        break;
      case "#EXTINF": {
        const m = /^(\d{1,7}(?:\.\d{1,6})?)\s*(?:,(.*))?$/.exec(value);
        if (!m) return null;
        const title = m[2] && /^[A-Za-z0-9 _.|:-]{1,64}$/.test(m[2]) ? m[2] : "";
        out.push("#EXTINF:" + m[1] + "," + title);
        break;
      }
      case "#EXT-X-BYTERANGE":
        if (!/^\d{1,12}(@\d{1,12})?$/.test(value)) return null;
        out.push(tag + ":" + value);
        break;
      case "#EXT-X-MAP": {
        // Fichier d'initialisation (fMP4 : HEVC, AV1) : indispensable.
        const a = m3u8Attrs(value);
        const url = a.URI ? segmentUrl(a.URI) : null;
        if (!url) return null;
        const range = /^\d{1,12}(@\d{1,12})?$/.test(a.BYTERANGE || "") ? ',BYTERANGE="' + a.BYTERANGE + '"' : "";
        out.push('#EXT-X-MAP:URI="' + url + '"' + range);
        break;
      }
      case "#EXT-X-KEY":
        // Pas de chiffrement chez Twitch ; un autre : rien de lisible ici.
        if (m3u8Attrs(value).METHOD !== "NONE") return null;
        break;
      case "#EXT-X-TWITCH-PREFETCH": {
        // Prochains segments annoncés d'avance (direct au plus près, player.js).
        const url = segmentUrl(value);
        if (url) out.push(tag + ":" + url);
        break;
      }
      case "#EXT-X-DATERANGE": {
        const range = adDateRange(value);
        if (range) out.push(range);
        break;
      }
      default:
        break;
    }
  }
  return out.join("\n") + "\n";
}

// Liste du direct au nom du compte (usherLiveLinks de l'app, avec
// `supported_codecs`) : la même réponse, mêmes identifiants, pendant 10 s.
function opHqMaster(args, session) {
  const channel = args.channel;
  const codecs = args.codecs.join(",");
  return cachedRead(session.fp + ":hqmaster:" + channel + ":" + codecs, LIMIT.hqMasterMs, async () => {
    const pat = await accountPlaybackToken(session, channel);
    // Jeton refusé, anonyme (session ignorée) ou sans jeton d'intégrité.
    if (!pat) throw new TuError("twitch", "playback_token");
    if (pat.forbidden) throw new TuError("twitch", "forbidden");
    const params = new URLSearchParams({
      allow_source: "true",
      allow_audio_only: "true",
      allow_spectre: "true",
      fast_bread: "true",
      player_backend: "mediaplayer",
      playlist_include_framerate: "true",
      segment_preference: "4",
      supported_codecs: codecs,
      sig: pat.signature,
      token: pat.value
    });
    const master = "https://usher.ttvnw.net/api/channel/hls/" + channel + ".m3u8?" + params.toString();
    const { status, body } = await fetchWith(master, { method: "GET" }, (res) => res.text());
    if (status === 404) throw new TuError("offline");
    if (status !== 200 || typeof body !== "string") throw new TuError("twitch", "http_" + status);
    const variants = parseHqMaster(body.slice(0, LIMIT.hqMasterBytes), master);
    if (!variants.length) throw new TuError("twitch", "bad_response");
    await loadState();
    const now = Date.now();
    for (const k of Object.keys(mem.hq)) {
      const v = mem.hq[k];
      if (!v || typeof v.at !== "number" || v.at > now || now - v.at >= LIMIT.hqKeepMs) delete mem.hq[k];
    }
    const out = [];
    for (const v of variants) {
      const id = randomId(22);
      mem.hq[id] = { url: v.url, fp: session.fp, channel, at: now };
      out.push({ id, name: v.name, source: v.source, width: v.width, height: v.height, fps: v.fps, bandwidth: v.bandwidth, codecs: v.codecs });
    }
    pruneMap(mem.hq, LIMIT.hqMax, (v) => v && (v.used || v.at));
    save("hq");
    // 0.3.0 : le site lit tout le direct par le compte s'il est sans pub.
    return { variants: out, account: { adFree: pat.adFree === true, subscriber: pat.subscriber === true } };
  });
}

// Playlist d'une variante donnée par hq.master, réécrite. Relue chez Twitch
// au plus chaque seconde (le lecteur la redemande toutes les 2 à 6 s).
async function opHqPlaylist(args, session) {
  await loadState();
  const v = mem.hq[args.id];
  const now = Date.now();
  // Variante d'un proxy (proxy.master) : relue par ce proxy, sans session.
  const proxied = isProxyVariant(v);
  // Inconnue, trop ancienne, ou donnée pour un autre compte : le site
  // redemande hq.master, ou revient à la source habituelle.
  if (!v || typeof v.url !== "string" || (!proxied && (!session || v.fp !== session.fp)) || typeof v.at !== "number" ||
      v.at > now || now - v.at >= LIMIT.hqKeepMs || !variantUrl(v.url)) {
    throw new TuError("bad_args", "expired");
  }
  // Dernier usage : l'élagage (pruneMap) garde celles que le lecteur lit
  // encore, même plus anciennes que des listes demandées depuis. En mémoire
  // seulement : gardé au prochain enregistrement de la liste.
  v.used = now;
  const playlist = await cachedRead("hqpl:" + args.id, LIMIT.hqPlaylistMs, async () => {
    const read = () => fetchWith(v.url, { method: "GET" }, (res) => res.text());
    const { status, body } = proxied ? await viaProxy(v.slot, { url: v.url }, read) : await read();
    if (status === 404) throw new TuError("offline");
    if (status !== 200 || typeof body !== "string") throw new TuError("twitch", "http_" + status);
    const text = cleanMediaPlaylist(body.slice(0, LIMIT.hqPlaylistBytes));
    if (!text) throw new TuError("twitch", "bad_response");
    return text;
  });
  return { playlist };
}

// --- Mon proxy (0.6.0) -----------------------------------------------------------------------
//
// Comme « Mon proxy » des apps (LiveProxy.swift ; proxyLiveLinks de
// TwitchAPI.swift) : jeton anonyme du direct (lecteur « embed », sans
// Device-ID ni session), liste d'usher puis playlists des variantes, tout par
// le proxy n. Twitch choisit ses pubs d'après l'adresse qui demande, et
// vérifie que les playlists viennent de celle du jeton. Les segments restent
// lus par la page, en direct.
//
// Routage, un seul proxy à la fois :
//   - Chrome (Edge, Brave…) : script PAC pour tout le navigateur, réglé
//     seulement pendant qu'une lecture passe par le proxy (rendu 10 s après
//     sa dernière playlist) : usher, *.playlist.ttvnw.net et l'hôte exact
//     des autres playlists du proxy, plus gql.twitch.tv le temps d'un jeton.
//     Les mêmes adresses ouvertes ailleurs dans Chrome (twitch.tv) passent
//     aussi par lui pendant ce temps : la fenêtre le dit.
//   - Firefox : proxy.onRequest, seulement pour les requêtes de l'extension,
//     adresse par adresse (usher demandé pour le proxy, ses playlists ;
//     gql.twitch.tv le temps d'un jeton).
// Identifiants : donnés quand le proxy répond 407 (webRequest.onAuthRequired),
// une fois par requête ; absents ou refusés, la requête échoue (« auth »).

// « hôte:port » d'un proxy, comme LiveProxy.normalized/split de l'app :
// http:// et / de fin retirés, IPv6 entre crochets. null si refusé.
function proxyEndpoint(raw) {
  let v = typeof raw === "string" ? raw.trim() : "";
  if (/^http:\/\//i.test(v)) v = v.slice(7);
  while (v.endsWith("/")) v = v.slice(0, -1);
  if (!v || v.length > 260) return null;
  const colon = v.lastIndexOf(":");
  if (colon < 1 || !/^\d{1,5}$/.test(v.slice(colon + 1))) return null;
  const port = Number(v.slice(colon + 1));
  if (port < 1 || port > 65535) return null;
  let host = v.slice(0, colon).toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) {
    host = host.slice(1, -1);
    if (!host.includes(":") || !/^[0-9a-f:.]+$/.test(host)) return null;
  } else if (!/^[a-z0-9][a-z0-9._-]*$/.test(host)) {
    return null;
  }
  return { host, port };
}

// Proxys réglés dans la fenêtre (storage.local « proxies ») : numéro →
// { host, port, user, password }. Relus à chaque usage.
async function readProxies() {
  let stored = {};
  try {
    const got = await api.storage.local.get(PROXY_KEY);
    if (got && got[PROXY_KEY] && typeof got[PROXY_KEY] === "object") stored = got[PROXY_KEY];
  } catch (e) {
    stored = {};
  }
  const out = {};
  for (const slot of PROXY_SLOTS) {
    const p = stored[String(slot)];
    const ep = p && typeof p === "object" ? proxyEndpoint(p.address) : null;
    if (!ep) continue;
    out[slot] = {
      host: ep.host,
      port: ep.port,
      user: typeof p.user === "string" ? p.user.slice(0, 256) : "",
      password: typeof p.password === "string" ? p.password.slice(0, 256) : ""
    };
  }
  return out;
}

// Firefox : « proxy » est facultative, demandée par la fenêtre au premier
// proxy ajouté. Chrome ne la permet pas facultative : toujours là.
async function proxyAllowed() {
  try {
    if (api.permissions && typeof api.permissions.contains === "function" &&
        !(await api.permissions.contains({ permissions: ["proxy"] }))) return false;
  } catch (e) {
    return false;
  }
  const p = api.proxy;
  return !!p && (BROWSER === "firefox" ? !!p.onRequest : !!p.settings);
}

// Numéros annoncés au site : proxys réglés, permission accordée.
async function usableProxySlots() {
  if (!(await proxyAllowed())) return [];
  return Object.keys(await readProxies()).map(Number).sort((a, b) => a - b);
}

function isProxyVariant(v) {
  return !!v && v.fp === "proxy" && PROXY_SLOTS.includes(v.slot);
}

// Proxy actif et ce qu'il voit passer.
const route = {
  slot: 0, host: "", port: 0, user: "", password: "",
  urls: new Set(),     // Firefox : adresses exactes à lui faire passer
  paths: new Set(),    // Firefox : origine + chemin des playlists (uniques), au cas où
                       // le navigateur écrirait l'adresse autrement
  hosts: new Set(),    // Chrome : hôtes de playlists hors *.playlist.ttvnw.net
  gqlUses: 0,          // jetons demandés en ce moment : gql.twitch.tv par lui
  inFlight: 0,
  last: 0,             // dernière requête d'une lecture (pas d'un test)
  timer: null,
  applied: "",         // ce qui est réglé (script PAC, ou écoute sous Firefox)
  authFails: 0         // identifiants absents ou refusés (compteur)
};

function hostOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch (e) {
    return "";
  }
}

function pathKey(url) {
  try {
    const u = new URL(url);
    return u.origin + u.pathname;
  } catch (e) {
    return "";
  }
}

// Script PAC (Chrome) : seulement des noms d'hôtes vérifiés (proxyEndpoint,
// playlists acceptées par variantUrl), rien du site.
function pacScript(host, port, gqlOn, extra) {
  const target = (host.includes(":") ? "[" + host + "]" : host) + ":" + port;
  const exact = ["usher.ttvnw.net"].concat(gqlOn ? ["gql.twitch.tv"] : [],
    [...(extra || [])].filter((h) => /^[a-z0-9.-]{1,253}$/.test(h)));
  return "function FindProxyForURL(url, host) {\n" +
    "  host = host.toLowerCase();\n" +
    "  var exact = " + JSON.stringify(exact) + ";\n" +
    "  if (exact.indexOf(host) >= 0 || dnsDomainIs(host, \".playlist.ttvnw.net\")) return \"PROXY " + target + "\";\n" +
    "  return \"DIRECT\";\n" +
    "}";
}

// ChromeSetting (chrome.proxy.settings) par promesse, rappel compris.
function chromeProxySetting(method, arg) {
  return new Promise((resolve, reject) => {
    try {
      const r = api.proxy.settings[method](arg, (v) => {
        const err = api.runtime.lastError;
        if (err) reject(err);
        else resolve(v);
      });
      if (r && typeof r.then === "function") r.then(resolve, reject);
    } catch (e) {
      reject(e);
    }
  });
}

// Firefox : seulement les requêtes de l'extension, adresse par adresse.
function onFirefoxProxyRequest(details) {
  const direct = { type: "direct" };
  if (!route.slot || !details || typeof details.url !== "string") return direct;
  const from = String(details.originUrl || details.documentUrl || "");
  if (!from.startsWith(EXTENSION_BASE)) return direct;
  const gqlNow = route.gqlUses > 0 && hostOf(details.url) === "gql.twitch.tv";
  if (!gqlNow && !route.urls.has(details.url) && !route.paths.has(pathKey(details.url))) return direct;
  return { type: "http", host: route.host, port: route.port };
}

let firefoxListening = false;

function syncFirefoxListener(on) {
  const ev = api.proxy && api.proxy.onRequest;
  if (!ev) return false;
  if (on && !firefoxListening) {
    ev.addListener(onFirefoxProxyRequest, { urls: PROXY_URL_PATTERNS });
    firefoxListening = true;
  } else if (!on && firefoxListening) {
    ev.removeListener(onFirefoxProxyRequest);
    firefoxListening = false;
  }
  return true;
}

// Réglages du routage, à la file : un script PAC posé puis retiré dans le
// désordre laisserait un état faux.
let applying = Promise.resolve();

function applyRoute() {
  const run = applying.then(applyRouteNow, applyRouteNow);
  applying = run.catch(() => {});
  return run;
}

async function applyRouteNow() {
  const gqlOn = route.gqlUses > 0;
  const want = route.slot ? [route.host, route.port, gqlOn ? "gql" : "", [...route.hosts].sort().join(",")].join("|") : "";
  if (want === route.applied) return;
  if (BROWSER === "firefox") {
    if (!syncFirefoxListener(!!route.slot) && route.slot) throw new TuError("proxy", "permission");
    route.applied = want;
    return;
  }
  if (!api.proxy || !api.proxy.settings) throw new TuError("proxy", "permission");
  if (!want) {
    route.applied = "";
    await chromeProxySetting("clear", { scope: "regular" }).catch(() => {});
    return;
  }
  let level = "";
  try {
    const cur = await chromeProxySetting("get", {});
    level = cur && cur.levelOfControl;
  } catch (e) {
    level = "";
  }
  // Proxy de Chrome tenu par une autre extension (VPN, TTV LOL PRO…) ou par
  // une règle de l'administrateur : on ne le prend pas.
  if (level !== "controllable_by_this_extension" && level !== "controlled_by_this_extension") {
    throw new TuError("proxy", "conflict");
  }
  await chromeProxySetting("set", {
    value: { mode: "pac_script", pacScript: { data: pacScript(route.host, route.port, gqlOn, route.hosts) } },
    scope: "regular"
  });
  route.applied = want;
  // Le réseau de Chrome prend le nouveau script un peu après.
  await sleep(LIMIT.proxyApplyMs);
}

function armProxyIdle() {
  clearTimeout(route.timer);
  route.timer = setTimeout(releaseIdleProxy, LIMIT.proxyIdleMs + 100);
}

function releaseIdleProxy() {
  route.timer = null;
  if (!route.slot) return;
  if (route.inFlight > 0 || Date.now() - route.last < LIMIT.proxyIdleMs) {
    armProxyIdle();
    return;
  }
  dropProxyRoute();
}

// Plus de proxy : script PAC retiré (Chrome), écoute arrêtée (Firefox).
function dropProxyRoute() {
  clearTimeout(route.timer);
  route.timer = null;
  route.slot = 0;
  route.host = "";
  route.port = 0;
  route.user = "";
  route.password = "";
  route.urls.clear();
  route.paths.clear();
  route.hosts.clear();
  route.gqlUses = 0;
  route.last = 0;
  return applyRoute().catch(() => {});
}

// Proxy n pris pour une requête. Refusé (« busy ») tant qu'un autre sert
// une lecture : Chrome n'en règle qu'un pour tout le navigateur, et les
// playlists d'un direct doivent rester sur l'adresse de son jeton.
async function takeProxy(slot) {
  if (!(await proxyAllowed())) throw new TuError("proxy", "permission");
  const p = (await readProxies())[slot];
  if (!p) throw new TuError("proxy", "not_configured");
  const same = route.slot === slot && route.host === p.host && route.port === p.port;
  if (route.slot && !same) {
    if (route.inFlight > 0 || Date.now() - route.last < LIMIT.proxyIdleMs) throw new TuError("proxy", "busy");
    await dropProxyRoute();
  }
  route.slot = slot;
  route.host = p.host;
  route.port = p.port;
  route.user = p.user;
  route.password = p.password;
}

// Plus rien en cours ni de lecture récente : proxy rendu tout de suite (un
// proxy en échec ne bloque pas le suivant de l'ordre).
function releaseProxyIfIdle() {
  if (route.slot && route.inFlight === 0 && Date.now() - route.last >= LIMIT.proxyIdleMs) dropProxyRoute();
}

// Une requête par le proxy n. `url` : adresse qui doit passer par lui
// (Firefox), dont l'hôte s'ajoute au script PAC s'il n'y est pas (Chrome) ;
// `gql` : gql.twitch.tv aussi, le temps de la requête. `playback` (défaut) :
// requête d'une lecture qui, réussie, garde le proxy 10 s de plus ; sinon
// (test, étape de proxy.master) il est rendu dès que plus rien n'est en
// cours. Erreur réseau → proxy injoignable, ou identifiants refusés s'il a
// répondu 407 entre-temps.
async function viaProxy(slot, opts, run) {
  const o = opts || {};
  const playback = o.playback !== false;
  await takeProxy(slot);
  route.inFlight++;
  const authBefore = route.authFails;
  let succeeded = false;
  try {
    if (o.url) {
      let href = o.url;
      try {
        href = new URL(o.url).href;
      } catch (e) {
        href = o.url;
      }
      route.urls.add(href);
      const key = pathKey(href);
      if (key && hostOf(href) !== "usher.ttvnw.net") route.paths.add(key);
      const host = hostOf(href);
      if (host && host !== "usher.ttvnw.net" && !host.endsWith(".playlist.ttvnw.net")) route.hosts.add(host);
      if (route.urls.size > 200) route.urls.clear();
      if (route.paths.size > 200) route.paths.clear();
    }
    if (o.gql) route.gqlUses++;
    try {
      await applyRoute();
      const out = await run();
      succeeded = true;
      return out;
    } finally {
      if (o.gql) route.gqlUses = Math.max(0, route.gqlUses - 1);
    }
  } catch (e) {
    if (e instanceof TuError && ((e.code === "twitch" && e.detail === "network") || e.code === "timeout")) {
      throw new TuError("proxy", route.authFails !== authBefore ? "auth" : "unreachable");
    }
    // Proxy de Chrome tenu ailleurs, permission retirée : rien à garder.
    if (e instanceof TuError && e.code === "proxy" && (e.detail === "conflict" || e.detail === "permission")) {
      route.last = 0;
      if (route.inFlight <= 1) dropProxyRoute();
      throw e;
    }
    if (e instanceof TuError) throw e;
    throw new TuError("proxy", "unreachable");
  } finally {
    route.inFlight = Math.max(0, route.inFlight - 1);
    if (playback && succeeded && route.slot) {
      route.last = Date.now();
      applyRoute().catch(() => {});
      armProxyIdle();
    } else if (route.slot) {
      if (route.inFlight === 0 && Date.now() - route.last >= LIMIT.proxyIdleMs) dropProxyRoute();
      else applyRoute().catch(() => {});
    }
  }
}

// Chrome, pendant une lecture par un proxy : *.playlist.ttvnw.net passe par
// lui pour tout le navigateur, playlists du compte comprises (drops,
// qualités supérieures) ; leur jeton aussi, pour que Twitch les voie venir
// de la même adresse.
async function sameRouteAsPlaylists(run) {
  if (BROWSER !== "chrome" || !route.slot) return run();
  route.gqlUses++;
  try {
    await applyRoute().catch(() => {});
    return await run();
  } finally {
    route.gqlUses = Math.max(0, route.gqlUses - 1);
    applyRoute().catch(() => {});
  }
}

// Identifiants au proxy actif quand il répond 407, une fois par requête.
const proxyAuthTried = new Set();

function proxyAuthAnswer(details) {
  if (!details || details.isProxy !== true || !route.slot) return {};
  const ch = details.challenger || {};
  const host = String(ch.host || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (host !== route.host || Number(ch.port) !== route.port) return {};
  const key = String(details.requestId);
  if (!route.user || proxyAuthTried.has(key)) {
    route.authFails++;
    return { cancel: true };
  }
  if (proxyAuthTried.size > 500) proxyAuthTried.clear();
  proxyAuthTried.add(key);
  return { authCredentials: { username: route.user, password: route.password } };
}

try {
  const ev = api.webRequest && api.webRequest.onAuthRequired;
  if (ev) {
    if (BROWSER === "firefox") {
      ev.addListener((details) => proxyAuthAnswer(details), { urls: PROXY_URL_PATTERNS }, ["blocking"]);
    } else {
      ev.addListener((details, callback) => callback(proxyAuthAnswer(details)), { urls: PROXY_URL_PATTERNS }, ["asyncBlocking"]);
    }
  }
} catch (e) {
  // navigateur sans fournisseur d'identifiants : un proxy sans identifiants marche quand même
}

// Dernier résultat de chaque proxy, pour la fenêtre (comme l'app).
function recordProxy(slot, detail) {
  const d = String(detail || "");
  const m = /^refused_(\d{1,3})$/.exec(d);
  const state = m ? "refused" : ["ok", "unreachable", "auth", "busy", "conflict", "permission", "not_configured"].includes(d) ? d : "unreachable";
  mem.proxyStatus[slot] = { state, code: m ? Number(m[1]) : 0, at: Date.now() };
  save("proxyStatus");
}

// Jeton d'un direct comme l'app (liveTokenQuery) : lecteur « embed », sans
// Device-ID ni session. `channel` déjà vérifié (CHANNEL_RE).
function proxyTokenBody(channel) {
  return {
    query: "query { streamPlaybackAccessToken(channelName: \"" + channel + "\", params: {platform: \"site\", " +
      "playerBackend: \"mediaplayer\", playerType: \"embed\"}) { value signature } }"
  };
}

function publicGqlInit(body) {
  return {
    method: "POST",
    headers: { "Client-ID": CLIENT_ID, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    redirect: "error"
  };
}

// Variantes du direct par le proxy n : jeton, puis liste d'usher. Le proxy
// reste pris entre les deux ; rendu tout de suite si l'une échoue, gardé 10 s
// (puis par les playlists) si la lecture commence.
async function proxyLiveVariants(slot, channel) {
  await takeProxy(slot);
  route.inFlight++;
  try {
    const variants = await proxyLiveSteps(slot, channel);
    route.last = Date.now();
    armProxyIdle();
    return variants;
  } finally {
    route.inFlight = Math.max(0, route.inFlight - 1);
    releaseProxyIfIdle();
  }
}

async function proxyLiveSteps(slot, channel) {
  const tok = await viaProxy(slot, { gql: true, playback: false }, () => fetchJson(GQL_URL, publicGqlInit(proxyTokenBody(channel))));
  const pat = tok.json && tok.json.data && tok.json.data.streamPlaybackAccessToken;
  if (tok.status !== 200 || !pat || typeof pat.value !== "string" || typeof pat.signature !== "string") {
    throw new TuError("proxy", "refused_" + (tok.status || 0));
  }
  // Lecture refusée depuis le pays du proxy (blocage par pays…).
  try {
    const v = JSON.parse(pat.value);
    if (v && v.authorization && v.authorization.forbidden === true) throw new TuError("twitch", "forbidden");
  } catch (e) {
    if (e instanceof TuError) throw e;
  }
  const params = new URLSearchParams({
    allow_source: "true",
    allow_audio_only: "true",
    allow_spectre: "true",
    fast_bread: "true",
    player_backend: "mediaplayer",
    playlist_include_framerate: "true",
    segment_preference: "4",
    sig: pat.signature,
    token: pat.value
  });
  const master = "https://usher.ttvnw.net/api/channel/hls/" + channel + ".m3u8?" + params.toString();
  const { status, body } = await viaProxy(slot, { url: master, playback: false }, () => fetchWith(master, { method: "GET" }, (res) => res.text()));
  if (status === 404) throw new TuError("offline");
  if (status !== 200 || typeof body !== "string") throw new TuError("proxy", "refused_" + status);
  const variants = parseHqMaster(body.slice(0, LIMIT.hqMasterBytes), master);
  if (!variants.length) throw new TuError("twitch", "bad_response");
  // Leurs playlists passeront par lui (Firefox : adresses ; Chrome : hôtes).
  for (const v of variants) {
    route.urls.add(v.url);
    const key = pathKey(v.url);
    if (key) route.paths.add(key);
    const host = hostOf(v.url);
    if (host && !host.endsWith(".playlist.ttvnw.net")) route.hosts.add(host);
  }
  return variants;
}

function opProxyMaster(args) {
  const channel = args.channel;
  const slot = args.slot;
  return cachedRead("proxymaster:" + slot + ":" + channel, LIMIT.proxyMasterMs, async () => {
    let variants;
    try {
      variants = await proxyLiveVariants(slot, channel);
    } catch (e) {
      if (e instanceof TuError && e.code === "proxy") recordProxy(slot, e.detail);
      throw e;
    }
    recordProxy(slot, "ok");
    await loadState();
    const now = Date.now();
    for (const k of Object.keys(mem.hq)) {
      const v = mem.hq[k];
      if (!v || typeof v.at !== "number" || v.at > now || now - v.at >= LIMIT.hqKeepMs) delete mem.hq[k];
    }
    const out = [];
    for (const v of variants) {
      const id = randomId(22);
      mem.hq[id] = { url: v.url, fp: "proxy", slot, channel, at: now };
      out.push({ id, name: v.name, source: v.source, width: v.width, height: v.height, fps: v.fps, bandwidth: v.bandwidth, codecs: v.codecs });
    }
    pruneMap(mem.hq, LIMIT.hqMax, (v) => v && (v.used || v.at));
    save("hq");
    return { variants: out };
  });
}

// Fenêtre de l'extension ouverte dans un onglet, à ses proxys (vrai clic sur le site).
async function opProxySettings() {
  await api.tabs.create({ url: api.runtime.getURL("popup.html?tab=1#proxies") });
  return { opened: true };
}

// « Tester » (fenêtre) : une petite demande publique à GQL par le proxy n
// (`query { __typename }`, comme LiveProxy.check de l'app).
async function testProxy(slot) {
  if (!PROXY_SLOTS.includes(slot)) return null;
  await loadState();
  try {
    const res = await viaProxy(slot, { gql: true, playback: false },
      () => fetchJson(GQL_URL, publicGqlInit({ query: "query { __typename }" })));
    const good = res.status === 200 && !!res.json && !!res.json.data && res.json.data.__typename === "Query";
    recordProxy(slot, good ? "ok" : "refused_" + (res.status || 0));
  } catch (e) {
    recordProxy(slot, e instanceof TuError && e.code === "proxy" ? e.detail : "unreachable");
  }
  return mem.proxyStatus[slot] || null;
}

// Proxys changés dans la fenêtre : celui qui sert, retiré ou changé, est rendu.
async function onProxiesChanged() {
  if (!route.slot) return;
  const p = (await readProxies())[route.slot];
  if (!p || p.host !== route.host || p.port !== route.port) {
    dropProxyRoute();
    return;
  }
  route.user = p.user;
  route.password = p.password;
}

// Chrome : un script PAC de l'extension encore là au réveil vient d'une vie
// précédente (lecture finie, service worker arrêté, navigateur redémarré) :
// retiré. Firefox : l'écoute n'existe qu'en mémoire.
function clearStaleProxy() {
  if (BROWSER !== "chrome" || !api.proxy || !api.proxy.settings) return;
  const run = applying.then(async () => {
    if (route.slot) return;
    const cur = await chromeProxySetting("get", {}).catch(() => null);
    if (cur && cur.levelOfControl === "controlled_by_this_extension" && !route.slot) {
      await chromeProxySetting("clear", { scope: "regular" }).catch(() => {});
      route.applied = "";
    }
  });
  applying = run.catch(() => {});
}

// --- Récompenses de chaîne (ChannelPointsService.swift de l'app) -------------------------

function normalizeReward(r) {
  if (!r || typeof r.id !== "string" || !TWITCH_ID_RE.test(r.id) || typeof r.title !== "string" ||
      typeof r.cost !== "number" || !Number.isInteger(r.cost)) return null;
  const bg = typeof r.backgroundColor === "string" ? r.backgroundColor.replace(/^#/, "") : "";
  return {
    id: r.id,
    title: r.title,
    cost: r.cost,
    prompt: typeof r.prompt === "string" && r.prompt !== "" ? r.prompt : null,
    requiresInput: r.isUserInputRequired === true,
    enabled: r.isEnabled === true,
    paused: r.isPaused === true,
    inStock: typeof r.isInStock === "boolean" ? r.isInStock : true,
    cooldownEndsAt: null,
    color: /^[0-9A-Fa-f]{3,8}$/.test(bg) ? "#" + bg.toUpperCase() : null,
    imageUrl: httpsUrl(r.image && r.image.url2x) || httpsUrl(r.defaultImage && r.defaultImage.url2x)
  };
}

// Récompenses automatiques de Twitch gardées (0.7.4), par type : leur sorte.
const AUTO_KINDS = { SEND_HIGHLIGHTED_MESSAGE: "highlight", SINGLE_MESSAGE_BYPASS_SUB_MODE: "subMode" };
// Mutation de chacune : chaîne, prix, message, transaction ; erreur { code }.
const AUTO_MUTATIONS = { highlight: "sendHighlightedChatMessage", subMode: "sendChatMessageThroughSubscriberMode" };

// Prix null : celui de Twitch par défaut (la chaîne ne l'a pas changé).
function normalizeAutomatic(r) {
  if (!r || typeof r.id !== "string" || !TWITCH_ID_RE.test(r.id) || !has(AUTO_KINDS, r.type)) return null;
  const cost = typeof r.cost === "number" ? r.cost : r.defaultCost;
  if (typeof cost !== "number" || !Number.isInteger(cost) || cost < 1) return null;
  const raw = typeof r.backgroundColor === "string" && r.backgroundColor ? r.backgroundColor : r.defaultBackgroundColor;
  const bg = typeof raw === "string" ? raw.replace(/^#/, "") : "";
  return {
    id: r.id,
    kind: AUTO_KINDS[r.type],
    cost,
    enabled: r.isEnabled === true,
    hiddenForSubs: r.isHiddenForSubs === true,
    color: /^[0-9A-Fa-f]{3,8}$/.test(bg) ? "#" + bg.toUpperCase() : null,
    imageUrl: httpsUrl(r.image && r.image.url2x) || httpsUrl(r.defaultImage && r.defaultImage.url2x)
  };
}

// Récompenses personnalisées (fetchRewards de l'app), lecture publique.
function readRewards(session, channel, fresh) {
  return cachedRead("rewards:" + channel, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.rewards, variables: { l: channel } }, session, { auth: false });
    const data = json.data;
    if (data && data.channel === null) throw new TuError("twitch", "channel_not_found");
    if (!data || !data.channel || typeof data.channel !== "object") {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    const s = data.channel.communityPointsSettings;
    if (!s || s.isEnabled !== true) return { enabled: false, rewards: [], automatic: [] };
    return {
      enabled: true,
      rewards: arr(s.customRewards).slice(0, 100).map(normalizeReward).filter(Boolean),
      automatic: arr(s.automaticRewards).slice(0, 40).map(normalizeAutomatic).filter(Boolean)
    };
  }, fresh);
}

// Fin de recharge de chaque récompense (requête brute, pas dans l'app iOS).
// Un échec ne bloque rien : null.
function readRewardCooldowns(session, channel, fresh) {
  return cachedRead("cooldowns:" + channel, LIMIT.readMs, async () => {
    try {
      const json = await gql({ query: Q.rewardCooldowns, variables: { l: channel } }, session, { auth: false });
      const s = json.data && json.data.channel && json.data.channel.communityPointsSettings;
      if (!s || !Array.isArray(s.customRewards)) return null;
      const out = {};
      for (const r of s.customRewards) {
        if (r && typeof r.id === "string") out[r.id] = str(r.cooldownExpiresAt, 40);
      }
      return out;
    } catch (e) {
      return null;
    }
  }, fresh);
}

// Abonné à la chaîne (0.7.4) : true, false, ou null si Twitch ne répond pas.
function readSubscribed(session, channel, fresh) {
  return cachedRead(session.fp + ":subscribed:" + channel, LIMIT.lookMs, async () => {
    try {
      const json = await gql({ query: Q.subscribed, variables: { l: channel } }, session);
      const user = json.data && json.data.user;
      if (!user || typeof user !== "object") return null;
      const self = user.self;
      return !!(self && typeof self === "object" && self.subscriptionBenefit && typeof self.subscriptionBenefit === "object");
    } catch (e) {
      return null;
    }
  }, fresh);
}

async function opRewardsGet(args, session) {
  const [pts, rw, cooldowns] = await Promise.all([
    readPoints(session, args.channel),
    readRewards(session, args.channel),
    readRewardCooldowns(session, args.channel)
  ]);
  const rewards = rw.rewards
    .map((r) => Object.assign({}, r, { cooldownEndsAt: cooldowns && has(cooldowns, r.id) ? cooldowns[r.id] : null }))
    .sort((a, b) => a.cost - b.cost);
  // 0.7.4 : récompenses automatiques allumées, et le statut d'abonné quand le
  // message en mode abonnés en fait partie (lu seulement dans ce cas).
  const automatic = rw.automatic.filter((r) => r.enabled);
  const subscriber = automatic.some((r) => r.kind === "subMode") ? await readSubscribed(session, args.channel) : null;
  return { balance: pts.balance, rewards, automatic, subscriber };
}

function gqlString(s) {
  return JSON.stringify(String(s));
}

// Rachat (redeem de l'app) : même mutation écrite en clair, mêmes champs.
// cost + title + prompt doivent être EXACTEMENT ceux de Twitch (sinon
// PROPERTIES_MISMATCH) : ils viennent de la récompense relue.
async function opRewardsRedeem(args, session) {
  const channel = args.channel;
  const sendBy = Date.now() + LIMIT.spendSendMs;
  const [pts, rw, cooldowns] = await Promise.all([
    readPoints(session, channel, true),
    readRewards(session, channel, true),
    readRewardCooldowns(session, channel, true)
  ]);
  if (!rw.enabled) throw new TuError("bad_args", "points_disabled");
  const r = rw.rewards.find((x) => x.id === args.rewardId);
  if (!r) throw new TuError("bad_args", "rewardId");
  if (!r.enabled) throw new TuError("bad_args", "not_enabled");
  if (r.paused) throw new TuError("bad_args", "paused");
  if (!r.inStock) throw new TuError("bad_args", "out_of_stock");
  const cooldown = cooldowns && cooldowns[r.id] ? Date.parse(cooldowns[r.id]) : NaN;
  if (cooldown > Date.now()) throw new TuError("bad_args", "cooldown");
  if (args.cost !== r.cost) throw new TuError("bad_args", "cost");
  if (args.title !== r.title) throw new TuError("bad_args", "title");
  if (r.cost > pts.balance) throw new TuError("bad_args", "points");
  if (r.requiresInput) {
    if (typeof args.input !== "string" || !args.input.trim()) throw new TuError("bad_args", "input");
  } else if (args.input !== null) {
    throw new TuError("bad_args", "input");
  }

  const promptText = r.requiresInput ? args.input : (r.prompt || "");
  const promptField = promptText ? "prompt: " + gqlString(promptText) : "prompt: null";
  const text = "mutation { redeemCommunityPointsCustomReward(input: { " +
    "channelID: " + gqlString(pts.channelId) + ", cost: " + r.cost + ", " + promptField + ", " +
    "rewardID: " + gqlString(r.id) + ", title: " + gqlString(r.title) + ", transactionID: " + gqlString(crypto.randomUUID()) +
    " }) { redemption { id } error { code } } }";
  const res = await mutation({ query: text }, session, { sendBy });
  const result = res.data && res.data.redeemCommunityPointsCustomReward;
  if (!result || typeof result !== "object") {
    throwGqlErrors(res);
    throw new TuError("twitch", "bad_response");
  }
  if (result.error && result.error.code) throw new TuError("twitch", safeCode(result.error.code));
  invalidate(session, channel, ["points"]);
  readCache.delete("rewards:" + channel);
  readCache.delete("cooldowns:" + channel);
  return { balance: Math.max(0, pts.balance - r.cost) };
}

// Message mis en évidence ou message en mode abonnés (0.7.4) : récompense
// automatique relue, même prix, points suffisants, puis sa mutation écrite en
// clair (valeurs échappées), comme le rachat ci-dessus.
async function opRewardsMessage(args, session) {
  const channel = args.channel;
  const sendBy = Date.now() + LIMIT.spendSendMs;
  const [pts, rw] = await Promise.all([
    readPoints(session, channel, true),
    readRewards(session, channel, true)
  ]);
  if (!rw.enabled) throw new TuError("bad_args", "points_disabled");
  const r = rw.automatic.find((x) => x.id === args.rewardId);
  if (!r) throw new TuError("bad_args", "rewardId");
  if (!r.enabled) throw new TuError("bad_args", "not_enabled");
  if (args.cost !== r.cost) throw new TuError("bad_args", "cost");
  if (r.cost > pts.balance) throw new TuError("bad_args", "points");
  // Abonné : le mode abonnés ne le bloque pas, ces points seraient perdus.
  if (r.kind === "subMode" && r.hiddenForSubs && await readSubscribed(session, channel) === true) {
    throw new TuError("bad_args", "not_enabled");
  }
  const field = AUTO_MUTATIONS[r.kind];
  const text = "mutation { " + field + "(input: { " +
    "channelID: " + gqlString(pts.channelId) + ", cost: " + r.cost + ", message: " + gqlString(args.message) + ", " +
    "transactionID: " + gqlString(crypto.randomUUID()) + " }) { error { code } } }";
  const res = await mutation({ query: text }, session, { sendBy });
  const result = res.data && res.data[field];
  if (!result || typeof result !== "object") {
    throwGqlErrors(res);
    throw new TuError("twitch", "bad_response");
  }
  if (result.error && result.error.code) throw new TuError("twitch", safeCode(result.error.code));
  invalidate(session, channel, ["points"]);
  readCache.delete("rewards:" + channel);
  return { balance: Math.max(0, pts.balance - r.cost) };
}

// Suivi de la chaîne par le compte (FollowButton de l'app, TwitchGQL.swift).
function readFollow(session, channel, fresh) {
  return cachedRead(session.fp + ":follow:" + channel, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.follow, variables: { l: channel } }, session);
    const data = json.data;
    if (!data || typeof data !== "object") {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    const user = data.user;
    if (!user || typeof user.id !== "string" || !NUMERIC_ID_RE.test(user.id)) throw new TuError("twitch", "channel_not_found");
    const f = user.self && user.self.follower;
    return { channelId: user.id, following: !!f && typeof f === "object", followedAt: f && typeof f === "object" ? str(f.followedAt, 40) : null };
  }, fresh);
}

async function opFollowGet(args, session) {
  const f = await readFollow(session, args.channel);
  return { following: f.following, followedAt: f.followedAt };
}

// Suivre ou ne plus suivre (vrai clic ; le site confirme avant de ne plus
// suivre). Réussi seulement si le champ de la mutation est un objet sans
// `error`, et, pour un suivi, avec `follow` non nul (refusal de l'app).
async function opFollowSet(args, session) {
  const f = await readFollow(session, args.channel, true);
  if (f.following === args.follow) return { following: f.following };
  const body = args.follow
    ? persisted("FollowButton_FollowUser", { input: { disableNotifications: false, targetID: f.channelId } }, HASH.follow)
    : persisted("FollowButton_UnfollowUser", { input: { targetID: f.channelId } }, HASH.unfollow);
  const res = await mutation(body, session, { auto: false });
  if (gqlErrors(res).length) throwGqlErrors(res);
  const field = args.follow ? "followUser" : "unfollowUser";
  const payload = res.data && res.data[field];
  const error = payload && typeof payload === "object" ? payload.error : null;
  if (!payload || typeof payload !== "object" || (error && typeof error === "object") ||
      (args.follow && payload.follow === null)) {
    throw new TuError("twitch", error && typeof error.code === "string" ? safeCode(error.code) : "UNKNOWN");
  }
  readCache.delete(session.fp + ":follow:" + args.channel);
  return { following: args.follow };
}

// --- Identité dans le chat (ChatIdentity.swift de l'app) -------------------------------
//
// Badge montré à côté du nom dans le chat, sur Twitch aussi : un badge global
// (Prime Gaming, Turbo, un événement…), montré partout, et, par chaîne, celui
// de la chaîne (abonnement, bits…). Lecture avec la session ; choix par une
// mutation signée (jeton d'intégrité), après un vrai clic, et seulement parmi
// les badges que Twitch donne au compte.

function badgeList(self) {
  const seen = new Set();
  const out = [];
  for (const b of arr(self && self.availableBadges)) {
    if (!b || typeof b.setID !== "string" || typeof b.version !== "string") continue;
    if (!BADGE_RE.test(b.setID) || !BADGE_RE.test(b.version)) continue;
    const key = b.setID + "/" + b.version;
    if (seen.has(key) || out.length >= 100) continue;
    seen.add(key);
    out.push({ badgeSet: b.setID, badgeVersion: b.version, title: str(b.title, 100) || b.setID, imageUrl: httpsUrl(b.imageURL) });
  }
  return out;
}

// Badge choisi, « jeu/version », ou null.
function badgeSelected(self) {
  const s = self && self.selectedBadge;
  return s && typeof s.setID === "string" && typeof s.version === "string" &&
    BADGE_RE.test(s.setID) && BADGE_RE.test(s.version) ? s.setID + "/" + s.version : null;
}

function readIdentity(session, fresh) {
  return cachedRead(session.fp + ":identity", LIMIT.readMs, async () => {
    const json = await gql({ query: Q.identity }, session);
    const user = json.data && json.data.currentUser;
    if (!user || typeof user !== "object") {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    return { available: badgeList(user), selected: badgeSelected(user) };
  }, fresh);
}

function readChannelIdentity(session, channel, fresh) {
  return cachedRead(session.fp + ":identity:" + channel, LIMIT.readMs, async () => {
    const json = await gql({ query: Q.identityChannel, variables: { l: channel } }, session);
    const data = json.data;
    if (!data || typeof data !== "object") {
      throwGqlErrors(json);
      throw new TuError("twitch", "bad_response");
    }
    const user = data.user;
    if (!user || typeof user.id !== "string" || !NUMERIC_ID_RE.test(user.id)) throw new TuError("twitch", "channel_not_found");
    const self = user.self && typeof user.self === "object" ? user.self : null;
    return { channelId: user.id, available: badgeList(self), selected: badgeSelected(self) };
  }, fresh);
}

async function opIdentityGet(args, session) {
  const r = await readIdentity(session);
  return { available: r.available, selected: r.selected };
}

async function opIdentityChannel(args, session) {
  const r = await readChannelIdentity(session, args.channel);
  return { available: r.available, selected: r.selected };
}

// Mutation de l'app, valeurs écrites dans la requête (BADGE_RE, identifiant
// numérique : rien à échapper). Document anonyme, sans operationName, comme
// le rachat d'une récompense : avec un operationName qui ne nomme aucune
// opération du document, Twitch répond « operation with name … not found »
// (vu le 24/11 sur l'iPhone). Réussie si son champ est un objet avec `user`.
async function selectBadge(field, input, session) {
  const fields = Object.keys(input).map((k) => k + ": " + JSON.stringify(input[k])).join(", ");
  const query = "mutation { " + field + "(input: { " + fields + " }) { user { id } } }";
  const res = await mutation({ query }, session, { auto: false });
  if (gqlErrors(res).length) throwGqlErrors(res);
  const payload = res.data && res.data[field];
  if (!payload || typeof payload !== "object" || !payload.user || typeof payload.user !== "object") {
    throw new TuError("twitch", "UNKNOWN");
  }
}

async function opIdentitySetGlobal(args, session) {
  const r = await readIdentity(session, true);
  const key = args.badgeSet + "/" + args.badgeVersion;
  if (!r.available.some((b) => b.badgeSet + "/" + b.badgeVersion === key)) throw new TuError("twitch", "BADGE_NOT_AVAILABLE");
  if (r.selected !== key) {
    await selectBadge("selectGlobalBadge", { badgeSetID: args.badgeSet, badgeSetVersion: args.badgeVersion }, session);
    readCache.delete(session.fp + ":identity");
  }
  return { selected: key };
}

async function opIdentitySetChannel(args, session) {
  const r = await readChannelIdentity(session, args.channel, true);
  const key = args.badgeSet + "/" + args.badgeVersion;
  if (!r.available.some((b) => b.badgeSet + "/" + b.badgeVersion === key)) throw new TuError("twitch", "BADGE_NOT_AVAILABLE");
  if (r.selected !== key) {
    await selectBadge("selectChannelBadge",
      { channelID: r.channelId, badgeSetID: args.badgeSet, badgeSetVersion: args.badgeVersion }, session);
    readCache.delete(session.fp + ":identity:" + args.channel);
  }
  return { selected: key };
}

// Page Drops du site (DropsView de l'app) : toutes les campagnes du compte —
// commencées (inventaire, progression), puis celles du tableau de bord pas
// encore commencées, lisibles seulement avec un jeton d'intégrité déjà
// gardé (une lecture n'ouvre jamais d'onglet) : `available` le dit.
async function opDropsInventory(args, session) {
  const [inventory, dashboard] = await Promise.all([
    readDropsInventory(session),
    readDropsDashboard(session).catch(() => null)
  ]);
  const seen = new Set();
  const campaigns = [];
  for (const [list, started] of [[inventory, true], [dashboard || [], false]]) {
    for (const c of list) {
      if (seen.has(c.campaign.id) || campaigns.length >= 50) continue;
      seen.add(c.campaign.id);
      const campaign = Object.assign({}, c.campaign, {
        started,
        startsAt: c.startsAt,
        gameBoxArt: c.gameBoxArt,
        needsLink: c.needsLink === true,
        linkUrl: c.needsLink ? c.linkUrl : null
      });
      // Compte de jeu à lier : rien de réclamable d'ici (comme drops.get).
      if (c.needsLink) {
        campaign.drops = campaign.drops.map((d) => (d.dropInstanceId ? Object.assign({}, d, { dropInstanceId: null }) : d));
      }
      campaigns.push(campaign);
    }
  }
  const end = (c) => Date.parse(c.endsAt || "") || Infinity;
  campaigns.sort((a, b) => (Number(b.started) - Number(a.started)) || (end(a) - end(b)));
  return { campaigns, available: dashboard !== null };
}

// Erreur de validation GraphQL : la requête n'a pas été exécutée
// (ClipCreator.swift, isSchemaError).
function isSchemaError(message) {
  const m = String(message).toLowerCase();
  return ["cannot query field", "unknown field", "unknown argument", "is not defined",
    "invalid value", "unknown type", "expected type"].some((w) => m.includes(w));
}

// Refus de createClip rangé par cause (codes de l'API web non documentés :
// on lit des mots, comme clipOutcome de l'app).
function clipError(code, messages) {
  const text = (code + " " + messages.join(" ")).toUpperCase();
  const hasWord = (words) => words.some((w) => text.includes(w));
  if (hasWord(["NOT_LIVE", "NOT LIVE", "OFFLINE", "NOT_BROADCASTING", "NO_BROADCAST", "BROADCAST_NOT_FOUND"])) return new TuError("offline");
  // « RATE » en début de mot seulement (pas « MODERATED »).
  if (/(^|[^A-Z])RATE|THROTTL|TOO[_ ]MANY/.test(text)) return new TuError("rate_limited");
  if (hasWord(["DISABLED", "RESTRICT", "FORBIDDEN", "NOT_ALLOWED", "BANNED", "PERMISSION", "FOLLOW", "SUBSCRI", "INELIGIBLE"])) {
    return new TuError("twitch", "CLIPS_DISABLED");
  }
  return new TuError("twitch", code ? safeCode(code) : "UNKNOWN");
}

// Clip du direct à l'instant `at` (date de l'image que montre le site),
// compté depuis le début de la diffusion (ClipCreator.swift de l'app).
// Vrai clic exigé ; jamais deux clips pour une demande.
async function opClipsCreate(args, session) {
  const json = await gql({ query: Q.liveBroadcast, variables: { l: args.channel } }, session, { auth: false });
  const user = json.data && json.data.user;
  if (!user || typeof user.id !== "string" || !NUMERIC_ID_RE.test(user.id)) {
    throwGqlErrors(json);
    throw new TuError("twitch", "channel_not_found");
  }
  const stream = user.stream;
  if (!stream || typeof stream.id !== "string" || !NUMERIC_ID_RE.test(stream.id)) throw new TuError("offline");
  const started = Date.parse(stream.createdAt || "");
  if (!Number.isFinite(started)) throw new TuError("twitch", "createdAt");
  const offsetSeconds = Math.max(0, Math.round((args.at - started) / 1000));
  const attempt = async (query, input) => {
    const res = await mutation([{ operationName: "CreateClip", query, variables: { input } }], session);
    const payload = res.data && res.data.createClip;
    const slug = payload && payload.clip && typeof payload.clip.slug === "string" ? payload.clip.slug : "";
    if (CLIP_SLUG_RE.test(slug)) return { slug, url: "https://clips.twitch.tv/" + slug };
    const code = payload && payload.error && typeof payload.error.code === "string" ? payload.error.code : "";
    const messages = gqlErrors(res);
    // Requête pas exécutée (champ inconnu) : la forme réduite.
    if (!payload && !code && messages.some(isSchemaError)) return null;
    throw clipError(code, messages);
  };
  const full = await attempt(Q.createClipFull, { broadcasterID: user.id, broadcastID: stream.id, offsetSeconds });
  if (full) return full;
  const bare = await attempt(Q.createClipBare, { broadcasterID: user.id, offsetSeconds });
  if (bare) return bare;
  throw new TuError("twitch", "schema");
}

// --- Événements du compte (Hermes, comme le site twitch.tv) -------------------------------
//
// Sujets du compte, avec la session (message « authenticate » de Hermes) :
// points (gagnés, dépensés, coffre disponible), paris (résultat), drops
// (progression, drop prêt). Coffre et drop prêts réclamés tout de suite avec
// « Réclamer automatiquement » — un drop dont le compte de jeu n'est pas lié,
// jamais. Le site reçoit des événements réduits (liste fermée : nombres et
// identifiants, jamais de jeton) par son content script. Connexion ouverte
// tant qu'un onglet du site la demande (events.keep, toutes les 25 s),
// fermée 90 s après la dernière demande, ou quand la session change. La
// session ne part qu'à hermes.twitch.tv, dans le message « authenticate ».
const HERMES_URL = "wss://hermes.twitch.tv/v1?clientId=" + CLIENT_ID;
const HERMES_TOPICS = ["community-points-user-v1", "predictions-user-v1", "user-drop-events"];
const hermes = {
  ws: null, fp: "", userId: "", open: false, keepUntil: 0, subs: {}, lastAt: 0,
  keepaliveMs: 15000, retryMs: 2000, timer: 0, retryTimer: 0, badFp: "", badAt: 0
};

function hermesSend(obj) {
  try {
    if (hermes.ws && hermes.ws.readyState === 1) hermes.ws.send(JSON.stringify(obj));
  } catch (e) {
    // fermé entre-temps
  }
}

function hermesDrop() {
  const ws = hermes.ws;
  hermes.ws = null;
  hermes.open = false;
  hermes.subs = {};
  if (ws) {
    try {
      ws.onclose = ws.onmessage = ws.onerror = null;
      ws.close();
    } catch (e) {
      // déjà fermé
    }
  }
}

function hermesClose() {
  clearTimeout(hermes.timer);
  clearTimeout(hermes.retryTimer);
  hermes.timer = hermes.retryTimer = 0;
  // Une ouverture en préparation (ensureHermes) n'ira pas plus loin.
  hermes.gen = (hermes.gen || 0) + 1;
  hermes.pendingFp = "";
  hermesDrop();
  hermes.fp = "";
  hermes.userId = "";
  hermes.retryMs = 2000;
}

// Connexion pour cette session, ouverte au besoin ; rien n'attend (l'état
// se lit dans `hermes.open`).
async function ensureHermes(session) {
  if (typeof WebSocket !== "function") return;
  if (hermes.fp === session.fp && (hermes.ws || hermes.retryTimer)) return;
  // Session refusée par Hermes il y a peu : pas de nouvel essai tout de suite.
  if (hermes.badFp === session.fp && Date.now() - hermes.badAt < LIMIT.eventsAuthRetryMs) return;
  // Ouverture déjà en préparation pour cette session (deux onglets à la
  // fois) : la seconde remplaçait le WebSocket de la première sans le fermer.
  if (hermes.pendingFp === session.fp) return;
  hermesClose();
  const gen = hermes.gen;
  hermes.pendingFp = session.fp;
  let user;
  try {
    user = await sessionUser(session);
  } finally {
    if (hermes.gen === gen) hermes.pendingFp = "";
  }
  // Fermée ou reprise pour une autre session pendant l'attente.
  if (hermes.gen !== gen) return;
  hermes.fp = session.fp;
  hermes.userId = user.userId;
  hermesConnect(HERMES_URL);
}

function hermesConnect(url) {
  // Jamais deux WebSocket : l'ancien est fermé, pas seulement oublié.
  hermesDrop();
  let ws;
  try {
    ws = new WebSocket(url);
  } catch (e) {
    hermesRetry();
    return;
  }
  hermes.ws = ws;
  hermes.open = false;
  hermes.subs = {};
  hermes.lastAt = Date.now();
  ws.onmessage = (ev) => {
    if (hermes.ws === ws) onHermesMessage(ev && ev.data).catch(() => {});
  };
  ws.onclose = () => {
    if (hermes.ws !== ws) return;
    hermes.ws = null;
    hermes.open = false;
    hermesRetry();
  };
  ws.onerror = () => {
    // la fermeture suit
  };
  hermesWatch();
}

// Plus de keepalive à temps : connexion morte, relancée. Plus de demande du
// site depuis 90 s : fermée.
function hermesWatch() {
  clearTimeout(hermes.timer);
  hermes.timer = setTimeout(() => {
    const now = Date.now();
    if (now > hermes.keepUntil) {
      hermesClose();
      return;
    }
    if (hermes.ws && now - hermes.lastAt > hermes.keepaliveMs * 2 + 10000) {
      hermesDrop();
      hermesRetry();
      return;
    }
    hermesWatch();
  }, 15000);
}

function hermesRetry() {
  clearTimeout(hermes.retryTimer);
  hermes.retryTimer = 0;
  if (!hermes.fp || Date.now() > hermes.keepUntil) {
    hermesClose();
    return;
  }
  const delay = hermes.retryMs;
  hermes.retryMs = Math.min(hermes.retryMs * 2, LIMIT.eventsRetryMaxMs);
  hermes.retryTimer = setTimeout(async () => {
    hermes.retryTimer = 0;
    const session = await readSession().catch(() => null);
    if (!session || session.fp !== hermes.fp || Date.now() > hermes.keepUntil) {
      hermesClose();
      return;
    }
    hermesConnect(HERMES_URL);
  }, delay);
}

async function onHermesMessage(text) {
  hermes.lastAt = Date.now();
  if (typeof text !== "string" || text.length > LIMIT.eventsMsgBytes) return;
  let m;
  try {
    m = JSON.parse(text);
  } catch (e) {
    return;
  }
  if (!m || typeof m !== "object") return;
  const now = () => new Date().toISOString();
  if (m.type === "welcome") {
    const k = Number(m.welcome && m.welcome.keepaliveSec);
    if (k >= 1 && k <= 600) hermes.keepaliveMs = k * 1000;
    // Session relue dans le cookie : elle ne part qu'ici, vers Hermes.
    const session = await readSession().catch(() => null);
    if (!session || session.fp !== hermes.fp) {
      hermesClose();
      return;
    }
    hermesSend({ id: randomId(21), type: "authenticate", authenticate: { token: session.token }, timestamp: now() });
  } else if (m.type === "authenticateResponse") {
    const r = m.authenticateResponse;
    if (!r || r.result !== "ok") {
      hermes.badFp = hermes.fp;
      hermes.badAt = Date.now();
      hermesClose();
      return;
    }
    hermes.open = true;
    hermes.retryMs = 2000;
    for (const topic of HERMES_TOPICS) {
      const id = randomId(21);
      hermes.subs[id] = topic;
      hermesSend({ type: "subscribe", id: randomId(21), subscribe: { id, type: "pubsub", pubsub: { topic: topic + "." + hermes.userId } }, timestamp: now() });
    }
  } else if (m.type === "notification") {
    const n = m.notification;
    if (!n || n.type !== "pubsub" || !n.subscription || !has(hermes.subs, n.subscription.id)) return;
    let msg = n.pubsub;
    try {
      if (typeof msg === "string") msg = JSON.parse(msg);
      if (typeof msg === "string") msg = JSON.parse(msg);
    } catch (e) {
      return;
    }
    if (msg && typeof msg === "object") await onAccountEvent(hermes.subs[n.subscription.id], msg);
  } else if (m.type === "reconnect") {
    const url = m.reconnect && typeof m.reconnect.url === "string" ? m.reconnect.url : "";
    hermesDrop();
    hermesConnect(/^wss:\/\/hermes\.twitch\.tv\/[^\s]{0,500}$/.test(url) ? url : HERMES_URL);
  }
}

const numericId = (v) => (typeof v === "string" && NUMERIC_ID_RE.test(v) ? v : null);
const twitchId = (v) => (typeof v === "string" && TWITCH_ID_RE.test(v) ? v : null);

// Coffre signalé par Hermes (ids de la chaîne et du coffre) : même mutation
// que claimChest. Le gain arrive à part (points-earned, raison CLAIM).
async function claimChestById(session, channelId, claimId) {
  const body = persisted("ClaimCommunityPoints", { input: { channelID: channelId, claimID: claimId } }, HASH.claim);
  const res = await mutation(body, session, { auto: true });
  const claim = res.data && res.data.claimCommunityPoints;
  if (!claim || typeof claim !== "object") {
    throwGqlErrors(res);
    throw new TuError("twitch", "bad_response");
  }
  if (claim.error && claim.error.code) throw new TuError("twitch", safeCode(claim.error.code));
  return typeof claim.currentPoints === "number" && Number.isFinite(claim.currentPoints) ? Math.trunc(claim.currentPoints) : null;
}

// Un message d'un sujet du compte → réclamations automatiques, et
// l'événement réduit pour le site.
async function onAccountEvent(topic, msg) {
  const type = typeof msg.type === "string" ? msg.type : "";
  const d = msg.data && typeof msg.data === "object" ? msg.data : {};
  const settings = await getSettings();
  if (!settings.siteEnabled) return;
  // Session changée dans le navigateur (déconnexion, autre compte) : plus
  // rien de l'ancienne, connexion fermée.
  const session = await readSession().catch(() => null);
  if (!session || session.fp !== hermes.fp) {
    hermesClose();
    return;
  }
  if (topic === "community-points-user-v1") {
    if (type === "points-earned" || type === "points-spent") {
      const b = d.balance && typeof d.balance === "object" ? d.balance : {};
      const channelId = numericId(b.channel_id);
      const balance = int(b.balance);
      if (!channelId || balance === null) return;
      const g = type === "points-earned" && d.point_gain && typeof d.point_gain === "object" ? d.point_gain : null;
      await emitEvent({
        type: "points", channelId, balance,
        gain: g ? int(g.total_points) : null,
        reason: g && typeof g.reason_code === "string" && /^[A-Z_]{1,40}$/.test(g.reason_code) ? g.reason_code : null
      });
    } else if (type === "claim-available") {
      const c = d.claim && typeof d.claim === "object" ? d.claim : {};
      const channelId = numericId(c.channel_id);
      const claimId = twitchId(c.id);
      if (!channelId || !claimId) return;
      let claimed = false;
      let balance = null;
      const fails = mem.claimFails[claimId];
      const watched = Date.now() - (watchedAt.get(String(channelId)) || 0) < WATCHED_MS;
      if (settings.autoClaim && watched && !(fails && fails.n >= 3) && takeSlot("claimAuto", LIMIT.claimMs)) {
        try {
          balance = await claimChestById(session, channelId, claimId);
          claimed = true;
        } catch (e) {
          mem.claimFails[claimId] = { n: (fails ? fails.n : 0) + 1, at: Date.now() };
          pruneMap(mem.claimFails, CLAIM_FAILS_MAX);
          save("claimFails");
        }
      }
      await emitEvent({ type: "chest", channelId, claimed, balance });
    }
  } else if (topic === "predictions-user-v1") {
    if (type !== "prediction-result") return;
    const p = d.prediction && typeof d.prediction === "object" ? d.prediction : {};
    const r = p.result && typeof p.result === "object" ? p.result : {};
    const channelId = numericId(p.channel_id);
    const result = ["WIN", "LOSE", "REFUND"].includes(r.type) ? r.type : null;
    if (!channelId || !result) return;
    // Gagné : les points reçus ; remboursé : la mise rendue.
    const points = result === "REFUND" ? int(p.points) : int(r.points_won);
    await emitEvent({ type: "prediction", channelId, eventId: twitchId(p.event_id), result, points: points || 0 });
  } else if (topic === "user-drop-events") {
    const dropId = twitchId(d.drop_id);
    if (!dropId) return;
    const channelId = numericId(d.channel_id);
    if (type === "drop-progress") {
      await emitEvent({
        type: "drop", dropId, channelId, current: int(d.current_progress_min), required: int(d.required_progress_min),
        ready: false, claimed: false, needsLink: false, dropInstanceId: null
      });
    } else if (type === "drop-claim") {
      const instance = typeof d.drop_instance_id === "string" && DROP_INSTANCE_RE.test(d.drop_instance_id) ? d.drop_instance_id : null;
      if (!instance) return;
      let claimed = false;
      // Compte de jeu à lier : jamais réclamé d'ici (la récompense pouvait
      // être perdue), comme la pulsation et l'app.
      const inventory = await readDropsInventory(session, true).catch(() => null);
      const needsLink = !!(inventory && inventory.some((c) => c.needsLink && c.campaign.drops.some((x) => x.id === dropId)));
      if (settings.autoClaim && !needsLink && takeSlot("dropsClaimAuto", LIMIT.dropsClaimMs)) {
        claimed = await claimDrop(session, instance, true).catch(() => false);
      }
      await emitEvent({
        type: "drop", dropId, channelId, current: null, required: null,
        ready: !claimed, claimed, needsLink, dropInstanceId: claimed || needsLink ? null : instance
      });
    }
  }
}

// Événement du compte vers les onglets du site : leur content script le
// relaie à la page.
async function emitEvent(ev) {
  for (const t of await siteTabs()) {
    try {
      const p = api.tabs.sendMessage(t.id, { tuConnect: 1, kind: "event", event: ev }, { frameId: 0 });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (e) {
      // pas de content script dans cet onglet
    }
  }
}

// Le site veut les événements : connexion gardée 90 s de plus, ouverte au
// besoin. `connected` : abonnée aux sujets du compte.
async function opEventsKeep(args, session) {
  hermes.keepUntil = Date.now() + LIMIT.eventsKeepMs;
  await ensureHermes(session);
  return { connected: hermes.open };
}

// --- Rétrospective annuelle de Twitch (recap.get, 0.7.0) ------------------------------------
// Comme la page twitch.tv/annual-recap : champ annualRecap de l'année, pour le
// compte de la session. La requête s'écrit pour l'année voulue et se répare
// seule : un champ que Twitch n'a pas (ou plus) cette année-là est retiré là
// où Twitch le dit, puis elle repart. La dernière année se trouve seule
// (« YEAR_2027 does not exist » → 2026) : rien à changer chaque décembre.
// Même requête dans les apps (AnnualRecap.swift, AnnualRecap.kt).

const RECAP_FIRST_YEAR = 2023;
const RECAP_MAX_FIXES = 20;
const RECAP_EMOTE_RE = /^[A-Za-z0-9_-]{1,64}$/;

function recapNode(n, c, a) {
  return { n, a: a || "", c: c || null };
}

function recapCategoryNode() {
  return recapNode("category", [recapNode("id"), recapNode("name"), recapNode("displayName"),
    recapNode("avatarURL", null, "(width: 144, height: 192)")]);
}

// Arbre de la requête (userId : chiffres seulement, vérifié par sessionUser).
function recapSpec(year, userId) {
  return [recapNode("annualRecap", [
    recapNode("error"),
    recapNode("viewerRecap", [recapNode("...ViewerRecap" + year, [
      recapNode("totalHoursWatched"), recapNode("distinctDaysWatched"), recapNode("totalChatsSent"),
      recapNode("totalSubsGifted"), recapNode("totalHypeTrainsContributed"), recapNode("totalClipsCreated"),
      recapNode("topCategoriesWatched", [recapCategoryNode()]),
      recapNode("topEmotes", [recapNode("emote", [recapNode("id"), recapNode("text")]), recapNode("timesUsed")]),
      recapNode("topViewedChannels", [
        recapNode("channel", [recapNode("id"), recapNode("displayName"),
          recapNode("owner", [recapNode("id"), recapNode("login"), recapNode("profileImageURL", null, "(width: 70)")])]),
        recapNode("totalHoursWatched"), recapNode("totalChatsSent"), recapNode("totalChannelPointsEarned")
      ])
    ])]),
    recapNode("creatorRecap", [recapNode("...CreatorRecap" + year, [
      recapNode("totalHoursStreamed"), recapNode("totalStreams"), recapNode("peakViewerCount"),
      recapNode("totalHoursWatchedByViewers"), recapNode("totalNewFollowers"), recapNode("totalNewSubs"),
      recapNode("totalChatMessages"), recapNode("totalClips"), recapNode("totalHypeTrains"),
      recapNode("isNewAffiliate"), recapNode("isNewPartner"),
      recapNode("topCategoriesStreamed", [recapCategoryNode()])
    ])])
  ], "(channelID: \"" + userId + "\", options: {year: YEAR_" + year + "})")];
}

function recapLabel(x) {
  return x.n.startsWith("...") ? x.n.slice(3) : x.n;
}

function recapRender(nodes) {
  return nodes.map((x) => {
    const head = x.n.startsWith("...") ? "... on " + x.n.slice(3) : x.n + x.a;
    return x.c ? head + " { " + recapRender(x.c) + " }" : head;
  }).join(" ");
}

// Objet resté sans champ : retiré aussi (Twitch refuse un objet vide).
function recapPrune(nodes) {
  for (let i = nodes.length - 1; i >= 0; i--) {
    const x = nodes[i];
    if (x.c) {
      recapPrune(x.c);
      if (!x.c.length) nodes.splice(i, 1);
    }
  }
}

function recapDropAll(nodes, name) {
  let n = 0;
  for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i].n === name) {
      nodes.splice(i, 1);
      n++;
    } else if (nodes[i].c) {
      n += recapDropAll(nodes[i].c, name);
    }
  }
  return n;
}

// Retire le champ refusé là où Twitch l'indique (path : « query », puis les
// champs et les types des fragments jusqu'à son parent), partout ailleurs
// s'il ne s'y trouve pas. Faux : rien à retirer.
function recapDrop(nodes, path, name) {
  let list = nodes;
  for (const step of path.filter((s, i) => !(i === 0 && s === "query"))) {
    const next = list.find((x) => recapLabel(x) === step);
    if (!next || !next.c) {
      list = null;
      break;
    }
    list = next.c;
  }
  const i = list ? list.findIndex((x) => x.n === name) : -1;
  let n;
  if (i >= 0) {
    list.splice(i, 1);
    n = 1;
  } else {
    n = recapDropAll(nodes, name);
  }
  recapPrune(nodes);
  return n > 0;
}

// Nombre de la rétrospective : fini, positif, à 0,1 près ; null sinon.
function recapNum(v) {
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v * 10) / 10 : null;
}

// Image du CDN de Twitch seulement (avatars, jaquettes).
function recapImage(v) {
  const u = httpsUrl(v);
  return u && u.startsWith("https://static-cdn.jtvnw.net/") ? u : null;
}

function recapCategories(list) {
  return arr(list).slice(0, 10).map((x) => {
    const c = x && typeof x === "object" ? x.category : null;
    if (!c || typeof c !== "object") return null;
    const name = str(c.name, 100);
    const display = str(c.displayName, 100) || name;
    if (!display) return null;
    const id = typeof c.id === "string" && TWITCH_ID_RE.test(c.id) ? c.id : null;
    return { id, name: name || display, displayName: display, boxArt: recapImage(c.avatarURL) };
  }).filter(Boolean);
}

// Réponse de Twitch → forme fermée du protocole (rien d'autre ne sort).
function normRecap(d) {
  const v = d.viewerRecap && typeof d.viewerRecap === "object" ? d.viewerRecap : null;
  const c = d.creatorRecap && typeof d.creatorRecap === "object" ? d.creatorRecap : null;
  const viewer = v ? {
    hoursWatched: recapNum(v.totalHoursWatched),
    daysWatched: recapNum(v.distinctDaysWatched),
    chats: recapNum(v.totalChatsSent),
    subsGifted: recapNum(v.totalSubsGifted),
    hypeTrains: recapNum(v.totalHypeTrainsContributed),
    clips: recapNum(v.totalClipsCreated),
    channels: arr(v.topViewedChannels).slice(0, 10).map((x) => {
      const ch = x && typeof x === "object" && x.channel && typeof x.channel === "object" ? x.channel : null;
      const owner = ch && ch.owner && typeof ch.owner === "object" ? ch.owner : null;
      const login = owner && typeof owner.login === "string" ? owner.login.toLowerCase() : "";
      if (!CHANNEL_RE.test(login)) return null;
      return {
        login,
        name: str(ch.displayName, 64) || login,
        avatar: recapImage(owner.profileImageURL),
        hours: recapNum(x.totalHoursWatched),
        chats: recapNum(x.totalChatsSent),
        points: recapNum(x.totalChannelPointsEarned)
      };
    }).filter(Boolean),
    categories: recapCategories(v.topCategoriesWatched),
    emotes: arr(v.topEmotes).slice(0, 10).map((x) => {
      const e = x && typeof x === "object" && x.emote && typeof x.emote === "object" ? x.emote : null;
      if (!e || typeof e.id !== "string" || !RECAP_EMOTE_RE.test(e.id)) return null;
      return { id: e.id, text: str(e.text, 64) || "", count: recapNum(x.timesUsed) };
    }).filter(Boolean)
  } : null;
  const creator = c ? {
    hoursStreamed: recapNum(c.totalHoursStreamed),
    streams: recapNum(c.totalStreams),
    peakViewers: recapNum(c.peakViewerCount),
    hoursWatchedByViewers: recapNum(c.totalHoursWatchedByViewers),
    newFollowers: recapNum(c.totalNewFollowers),
    newSubs: recapNum(c.totalNewSubs),
    chatMessages: recapNum(c.totalChatMessages),
    clips: recapNum(c.totalClips),
    hypeTrains: recapNum(c.totalHypeTrains),
    newAffiliate: c.isNewAffiliate === true,
    newPartner: c.isNewPartner === true,
    categories: recapCategories(c.topCategoriesStreamed)
  } : null;
  const error = typeof d.error === "string" && /^[A-Za-z0-9_ .-]{1,64}$/.test(d.error) ? d.error : null;
  return { viewer, creator, error };
}

// Une année : { recap } (null : rien pour ce compte), ou { missing: true } si
// Twitch n'a pas (encore) cette année.
async function loadRecapYear(session, userId, year) {
  const spec = recapSpec(year, userId);
  for (let fix = 0; fix <= RECAP_MAX_FIXES; fix++) {
    const json = await gql({ operationName: "TURecap", query: "query TURecap { " + recapRender(spec) + " }" }, session);
    const data = json.data && json.data.annualRecap;
    if (data && typeof data === "object") return { recap: normRecap(data) };
    const err = arr(json.errors)[0];
    const msg = err && typeof err.message === "string" ? err.message : "";
    const field = /Cannot query field "([A-Za-z0-9_]{1,64})" on type "[A-Za-z0-9_]{1,64}"/.exec(msg);
    if (field && recapDrop(spec, arr(err.path).filter((s) => typeof s === "string"), field[1])) continue;
    if (/does not exist in "AnnualRecapYear"|Unknown type "(Viewer|Creator)Recap/.test(msg)) return { missing: true };
    if (!msg) return { recap: null };
    throwGqlErrors(json);
  }
  throw new TuError("twitch", "recap_fixes");
}

function recapYear(session, userId, year) {
  return cachedRead(session.fp + ":recap:" + year, LIMIT.recapMs, () => loadRecapYear(session, userId, year));
}

// Dernière année : celle en cours si Twitch l'a et qu'elle a des chiffres pour
// ce compte (sortie début décembre), sinon celle d'avant.
function recapLatest(session, userId) {
  return cachedRead(session.fp + ":recap:latest", LIMIT.recapLatestMs, async () => {
    const now = new Date().getUTCFullYear();
    for (let y = Math.max(now, RECAP_FIRST_YEAR); y >= RECAP_FIRST_YEAR; y--) {
      const r = await recapYear(session, userId, y);
      if (r.missing) continue;
      if (y === now && y > RECAP_FIRST_YEAR && !(r.recap && (r.recap.viewer || r.recap.creator))) continue;
      return y;
    }
    return null;
  });
}

// recap.get { year } : year null = la dernière ; une année plus récente que la
// dernière donne la dernière.
async function opRecapGet(args, session) {
  const u = await sessionUser(session);
  const latest = await recapLatest(session, u.userId);
  if (latest === null) return { year: null, years: [], recap: null };
  const year = args.year === null || args.year > latest ? latest : args.year;
  const r = await recapYear(session, u.userId, year);
  const years = [];
  for (let y = latest; y >= RECAP_FIRST_YEAR; y--) years.push(y);
  return { year, years, recap: r.missing ? null : r.recap };
}

// --- Chaînes live pour toi (recs.get, 0.7.3) ---------------------------------------
// La liste de la colonne « Chaînes live » de twitch.tv pour le compte : même
// requête que twitch.tv (personalSections, RECOMMENDED_SECTION), avec la
// session, l'identifiant d'appareil de twitch.tv (cookie unique_id, comme les
// autres requêtes) et la langue du navigateur. Pas de jeton d'intégrité.
// POPULAR_SECTION (directs populaires) pris si Twitch ne rend que celle-là.
// Une liste lue par minute au plus, gardée dans storage.session (rien de
// secret : des chaînes en direct), même après un arrêt du service worker.

// Langue du navigateur pour Accept-Language (« fr », « fr-FR », « zh-TW ») ;
// « en » si elle est illisible.
function uiLanguage() {
  let l = "";
  try {
    l = api.i18n && typeof api.i18n.getUILanguage === "function" ? String(api.i18n.getUILanguage() || "") : "";
  } catch (e) {
    l = "";
  }
  l = l.replace(/_/g, "-");
  return /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8}){0,2}$/.test(l) ? l : "en";
}

// Sections de personalSections → chaînes en direct, relues champ par champ
// (champ inconnu : null, jamais inventé), sans doublon, LIMIT.recsMax au plus.
function recsChannels(sections) {
  const list = arr(sections).filter((s) => s && typeof s === "object");
  const sec = list.find((s) => s.type === "RECOMMENDED_SECTION") || list.find((s) => s.type === "POPULAR_SECTION");
  const seen = new Set();
  const out = [];
  for (const it of arr(sec && sec.items)) {
    if (out.length >= LIMIT.recsMax) break;
    if (!it || it.__typename !== "PersonalSectionChannel") continue;
    const u = it.user && typeof it.user === "object" ? it.user : null;
    const c = it.content && typeof it.content === "object" ? it.content : null;
    if (!u || !c || c.__typename !== "Stream") continue;
    const login = typeof u.login === "string" ? u.login.toLowerCase() : "";
    if (!CHANNEL_RE.test(login) || seen.has(login)) continue;
    seen.add(login);
    const game = c.game && typeof c.game === "object" ? c.game : null;
    out.push({
      login,
      displayName: str(u.displayName, 64) || login,
      avatar: recapImage(u.profileImageURL),
      title: str(c.title, 300) || null,
      game: (game && str(game.displayName, 100)) || null,
      gameId: game && typeof game.id === "string" && NUMERIC_ID_RE.test(game.id) ? game.id : null,
      viewers: typeof c.viewersCount === "number" && Number.isFinite(c.viewersCount) && c.viewersCount >= 0 ? Math.trunc(c.viewersCount) : null,
      startedAt: typeof c.createdAt === "string" && M3U8_DATE_RE.test(c.createdAt) ? c.createdAt : null,
      tags: arr(c.freeformTags).map((t) => (t && typeof t.name === "string" ? t.name.slice(0, 40) : "")).filter(Boolean).slice(0, 10)
    });
  }
  return out;
}

async function loadRecs(session) {
  const json = await gql({ query: Q.recs }, session, { lang: uiLanguage() });
  const sections = json.data && json.data.personalSections;
  if (!Array.isArray(sections)) {
    throwGqlErrors(json);
    throw new TuError("twitch", "bad_response");
  }
  const channels = recsChannels(sections);
  mem.recs = { fp: session.fp, at: Date.now(), channels };
  save("recs");
  return { channels };
}

let recsLoading = null;

// recs.get {} : la liste gardée si elle a moins d'une minute (même compte),
// sinon une nouvelle lecture — au plus une par minute, même après un échec.
async function opRecsGet(args, session) {
  const now = Date.now();
  const kept = mem.recs;
  if (kept && kept.fp === session.fp && Array.isArray(kept.channels) && now >= kept.at && now - kept.at < LIMIT.recsMs) {
    return { channels: kept.channels };
  }
  if (recsLoading && recsLoading.fp === session.fp) return recsLoading.promise;
  if (!takeSlot("recs", LIMIT.recsMs)) throw new TuError("rate_limited");
  const promise = loadRecs(session);
  recsLoading = { fp: session.fp, promise };
  try {
    return await promise;
  } finally {
    if (recsLoading && recsLoading.promise === promise) recsLoading = null;
  }
}

const OPS = {
  "points.get": opPointsGet,
  "points.claim": opPointsClaim,
  "watch.beat": opWatchBeat,
  "predictions.get": opPredictionsGet,
  "predictions.bet": opPredictionsBet,
  "polls.get": opPollsGet,
  "polls.vote": opPollsVote,
  "raid.join": opRaidJoin,
  "drops.get": opDropsGet,
  "drops.claim": opDropsClaim,
  "drops.pulse": opDropsPulse,
  "rewards.get": opRewardsGet,
  "rewards.redeem": opRewardsRedeem,
  "rewards.message": opRewardsMessage,
  "hq.master": opHqMaster,
  "hq.playlist": opHqPlaylist,
  "follow.get": opFollowGet,
  "follow.set": opFollowSet,
  "clips.create": opClipsCreate,
  "drops.inventory": opDropsInventory,
  "events.keep": opEventsKeep,
  "identity.get": opIdentityGet,
  "identity.channel": opIdentityChannel,
  "identity.setGlobal": opIdentitySetGlobal,
  "identity.setChannel": opIdentitySetChannel,
  "proxy.master": opProxyMaster,
  "proxy.settings": opProxySettings,
  "recap.get": opRecapGet,
  "recs.get": opRecsGet
};

function asResponse(promise) {
  return promise.then(ok, (e) => (e instanceof TuError ? fail(e.code, e.detail) : fail("internal")));
}

// --- Aiguillage des demandes du site -----------------------------------------------------

async function handleSiteRequest(msg) {
  await loadState();
  // hq.playlist (le lecteur, toutes les quelques secondes) : budget à part.
  const budget = msg.op === "hq.playlist" ? takeGlobal("hq", LIMIT.hqPerMinute) : takeGlobal();
  if (!budget) return fail("rate_limited");
  if (typeof msg.id !== "string" || msg.id.length < 1 || msg.id.length > 64) return fail("bad_args", "id");
  const op = msg.op;
  if (typeof op !== "string" || !has(OP_ARGS, op)) return fail("unknown_op");
  const checked = checkArgs(op, msg.args);
  if (!checked.args) return fail("bad_args", checked.bad);
  const args = checked.args;
  const settings = await getSettings();

  if (op === "hello") {
    // 0.6.0 : numéros des proxys utilisables (rien d'autre : ni adresse, ni identifiants).
    const proxies = settings.siteEnabled ? await usableProxySlots().catch(() => []) : [];
    return ok({ protocol: PROTOCOL, version: VERSION, enabled: settings.siteEnabled, browser: BROWSER, proxies });
  }
  if (!settings.siteEnabled) {
    // Connexion coupée : le site n'apprend rien d'autre.
    if (op === "status") {
      return ok({ enabled: false, session: null, settings: { autoClaim: settings.autoClaim, allowSpend: settings.allowSpend } });
    }
    return fail("disabled");
  }
  const spend = SPEND_OPS.includes(op);
  if (spend) {
    if (!settings.allowSpend) return fail("spend_disabled");
    if (msg.activation !== true) return fail("needs_activation");
  }
  if (CLICK_OPS.includes(op) && msg.activation !== true) return fail("needs_activation");
  if (op === "follow.set" && !takeSlot("follow", LIMIT.spendMs)) return fail("rate_limited");
  if (op === "clips.create" && !takeSlot("clip", LIMIT.clipMs)) return fail("rate_limited");
  if (op.startsWith("identity.set") && !takeSlot("identity", LIMIT.spendMs)) return fail("rate_limited");
  if (op === "proxy.settings" && !takeSlot("proxySettings", LIMIT.proxySettingsMs)) return fail("rate_limited");
  if (op === "raid.join") {
    // Réponse gardée par compte : celle d'un autre compte (changé entre-temps)
    // ne vaut pas pour celui-ci.
    const s = await readSession().catch(() => null);
    const prev = s ? mem.raidJoins[s.fp + ":" + args.raidId] : null;
    const now = Date.now();
    if (prev && prev.res && prev.at <= now && now - prev.at < LIMIT.raidKeepMs) return prev.res;
    if (!takeSlot("raid:" + args.channel, LIMIT.raidMs)) return fail("rate_limited");
  }
  if (op === "points.claim" && !takeSlot("claim", LIMIT.claimMs)) return fail("rate_limited");
  if (op === "watch.beat" && !takeSlot("beat:" + args.channel, LIMIT.beatMs)) return fail("rate_limited");
  if (op === "drops.claim" && !takeSlot("dropsClaim", LIMIT.dropsClaimMs)) return fail("rate_limited");
  if (op === "drops.pulse" && !takeSlot("pulse:" + args.channel, LIMIT.pulseMs)) return fail("rate_limited");
  if (spend && !takeSlot("spend", LIMIT.spendMs)) return fail("rate_limited");

  try {
    if (op === "status") return ok(await opStatus(settings));
    // Proxys : sans la session twitch.tv (jeton anonyme), playlists des
    // variantes d'un proxy comprises.
    if (NO_SESSION_OPS.includes(op) || (op === "hq.playlist" && isProxyVariant(mem.hq[args.id]))) {
      return await asResponse(OPS[op](args, null, settings));
    }
    const session = await readSession();
    if (!session) {
      // Plus connecté à twitch.tv : plus d'événements du compte non plus.
      hermesClose();
      return fail("no_session");
    }
    const res = await asResponse(OPS[op](args, session, settings));
    return op === "raid.join" ? rememberRaid(session.fp + ":" + args.raidId, res) : res;
  } catch (e) {
    return e instanceof TuError ? fail(e.code, e.detail) : fail("internal");
  }
}

// --- Fenêtre de l'extension ------------------------------------------------------------------

async function popupState() {
  const settings = await getSettings();
  const out = { version: VERSION, browser: BROWSER, settings, session: { state: "none" }, integrity: null };
  const s = await readSession();
  if (!s) return out;
  try {
    const u = await sessionUser(s);
    out.session = { state: "ok", login: u.login, userId: u.userId };
  } catch (e) {
    out.session = { state: e instanceof TuError && e.code === "no_session" ? "invalid" : "error" };
  }
  const it = mem.integrity;
  if (it && it.fp === s.fp && it.expiresAt > Date.now()) out.integrity = { until: it.expiresAt };
  return out;
}

// Diagnostic : session revalidée et jeton d'intégrité obtenu à nouveau. Les
// jetons ne sont rendus que masqués (4 premiers caractères et longueur).
async function runDiagnose() {
  const out = { session: null, integrity: null };
  const s = await readSession();
  if (!s) {
    out.session = { ok: false, code: "no_session" };
    return out;
  }
  try {
    const u = await sessionUser(s, true);
    out.session = { ok: true, login: u.login, userId: u.userId, clientId: u.clientId, token: mask(s.token) };
  } catch (e) {
    const code = e instanceof TuError ? e.code : "internal";
    out.session = { ok: false, code: code === "no_session" ? "invalid" : code, detail: e instanceof TuError ? safeDetail(e.detail) : "" };
    return out;
  }
  try {
    const it = await getIntegrity(s, { force: true, manual: true });
    out.integrity = { ok: true, token: mask(it.token), until: it.expiresAt, device: mask(it.deviceId), via: it.via };
  } catch (e) {
    out.integrity = { ok: false, detail: safeDetail(lastMintFail) };
  }
  return out;
}

let diagnosing = null;

async function handlePopup(msg) {
  await loadState();
  if (msg.cmd === "state") return popupState();
  if (msg.cmd === "diagnose") {
    if (!diagnosing) diagnosing = runDiagnose().finally(() => { diagnosing = null; });
    return diagnosing;
  }
  // Mon proxy (0.6.0) : derniers résultats, proxy en service, test d'un proxy.
  if (msg.cmd === "proxyState") {
    return { status: mem.proxyStatus, active: route.slot && Date.now() - route.last < LIMIT.proxyIdleMs ? route.slot : 0, browser: BROWSER };
  }
  if (msg.cmd === "proxyTest" && typeof msg.slot === "number") return testProxy(msg.slot);
  return null;
}

// --- Expéditeurs ------------------------------------------------------------------------------

// Content script de cette extension, cadre principal d'un onglet du site.
function fromSite(sender) {
  if (!sender || sender.id !== api.runtime.id) return false;
  if (sender.frameId !== 0) return false;
  if (!sender.tab || typeof sender.tab.id !== "number" || sender.tab.incognito) return false;
  const origin = originOf(sender.url);
  if (!origin || !SITE_ORIGINS.includes(origin)) return false;
  if (typeof sender.origin === "string" && sender.origin !== origin) return false;
  return true;
}

// Page de l'extension (la fenêtre), jamais un content script.
function fromExtensionPage(sender) {
  return !!sender && sender.id === api.runtime.id && typeof sender.url === "string" &&
    sender.url.startsWith(EXTENSION_BASE);
}

api.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (!msg || typeof msg !== "object") return false;
  if (msg.tuPopup === 1) {
    if (!fromExtensionPage(sender)) return false;
    handlePopup(msg).then(sendResponse, () => sendResponse(null));
    return true;
  }
  if (msg.tuConnect === 1 && msg.kind === "op") {
    if (!fromSite(sender)) return false;
    handleSiteRequest(msg).then(sendResponse, () => sendResponse(fail("internal")));
    return true;
  }
  return false;
});

// --- Onglets du site déjà ouverts ----------------------------------------------------------

// Onglets du site, hors navigation privée (refusée par fromSite).
async function siteTabs() {
  let tabs = [];
  try {
    tabs = await api.tabs.query({ url: SITE_ORIGINS.map((o) => o + "/*") });
  } catch (e) {
    tabs = [];
  }
  return arr(tabs).filter((t) => t && typeof t.id === "number" && !t.incognito && !t.discarded &&
    SITE_ORIGINS.includes(originOf(t.url)));
}

// Réglage changé dans la fenêtre : nouvelle annonce `hello` dans les onglets
// du site, qui suit tout de suite (sinon il relit l'état toutes les 5 min).
async function announceToSite() {
  const settings = await getSettings();
  const proxies = settings.siteEnabled ? await usableProxySlots().catch(() => []) : [];
  for (const t of await siteTabs()) {
    try {
      const p = api.tabs.sendMessage(t.id, { tuConnect: 1, kind: "announce", enabled: settings.siteEnabled, proxies }, { frameId: 0 });
      if (p && typeof p.catch === "function") p.catch(() => {});
    } catch (e) {
      // pas de content script dans cet onglet
    }
  }
}

// Installation ou mise à jour : Chrome n'injecte pas le content script dans
// les onglets déjà ouverts, et l'ancien, orphelin, se tait. content.js ne fait
// rien si un script valide y tourne déjà (Firefox l'injecte lui-même).
async function injectIntoSiteTabs() {
  for (const t of await siteTabs()) {
    try {
      await api.scripting.executeScript({ target: { tabId: t.id }, files: ["content.js"] });
    } catch (e) {
      // page pas chargée, page d'erreur, accès retiré
    }
  }
}

// --- Ouvrir twitch.tv sur TwitchUnblock (réglage openOnSite) ------------------

// redirect.js n'est enregistré qu'allumé : coupé, rien ne tourne sur twitch.tv.
// Aucune permission de plus (accès à *.twitch.tv et « scripting » déjà là).
// Revu à chaque réveil de l'arrière-plan : un enregistrement peut ne pas
// survivre au redémarrage du navigateur (Firefox).
const REDIRECT_ID = "tu-open-on-site";

async function syncRedirect(settings) {
  const s = api.scripting;
  if (!s || typeof s.getRegisteredContentScripts !== "function") return;
  const on = Boolean(settings && settings.siteEnabled !== false && settings.openOnSite);
  try {
    const current = await s.getRegisteredContentScripts({ ids: [REDIRECT_ID] });
    if (on && !current.length) {
      await s.registerContentScripts([{
        id: REDIRECT_ID,
        matches: ["https://www.twitch.tv/*", "https://twitch.tv/*", "https://m.twitch.tv/*", "https://clips.twitch.tv/*"],
        js: ["redirect.js"],
        runAt: "document_start",
        allFrames: false
      }]);
    } else if (!on && current.length) {
      await s.unregisterContentScripts({ ids: [REDIRECT_ID] });
    }
  } catch (e) {
    // navigateur sans enregistrement dynamique : la page reste sur Twitch
  }
}

api.runtime.onInstalled.addListener(() => {
  getSettings()
    .then((s) => api.storage.local.set({ settings: s }))
    .catch(() => {});
  injectIntoSiteTabs().catch(() => {});
});

api.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes && changes.settings) {
    announceToSite().catch(() => {});
    // Connexion au site coupée : plus d'événements du compte, plus de proxy.
    const next = changes.settings.newValue;
    if (next && next.siteEnabled === false) {
      hermesClose();
      if (route.slot) dropProxyRoute();
    }
    syncRedirect(next).catch(() => {});
  }
  // Proxys changés dans la fenêtre : le site apprend leurs numéros.
  if (area === "local" && changes && changes[PROXY_KEY]) {
    announceToSite().catch(() => {});
    onProxiesChanged().catch(() => {});
  }
});

// Firefox : permission « proxy » accordée ou retirée (about:addons).
for (const ev of [api.permissions && api.permissions.onAdded, api.permissions && api.permissions.onRemoved]) {
  try {
    if (ev && typeof ev.addListener === "function") {
      ev.addListener(() => {
        announceToSite().catch(() => {});
        proxyAllowed().then((yes) => { if (!yes && route.slot) dropProxyRoute(); }).catch(() => {});
      });
    }
  } catch (e) {
    // pas d'événement de permission ici
  }
}

try {
  if (api.runtime.onStartup) api.runtime.onStartup.addListener(clearStaleProxy);
} catch (e) {
  // rien
}
clearStaleProxy();

getSettings().then(syncRedirect).catch(() => {});

// storage.session reste fermé aux content scripts (valeur par défaut sous
// Chrome, redite ici) ; storage.local aussi quand le navigateur le permet.
for (const area of [api.storage.session, api.storage.local]) {
  try {
    if (area && typeof area.setAccessLevel === "function") {
      const p = area.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });
      if (p && typeof p.catch === "function") p.catch(() => {});
    }
  } catch (e) {
    // pas pris en charge ici
  }
}

cleanupMintTab().catch(() => {});
