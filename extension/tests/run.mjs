// Banc d'essai de TwitchUnblock Connect, sans dépendance : node extension/tests/run.mjs
//
// background.js et content.js tournent dans des contextes `vm` avec des API
// chrome simulées. Twitch est simulé lui aussi : `fetch` ne connaît que les
// adresses prévues et lève une erreur pour toute autre. AUCUNE requête réseau.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import { firefoxManifest } from "../dev/build-firefox.mjs";
import { PREVIEW_ORIGIN, publishedManifest } from "../dev/release.mjs";

const DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const BACKGROUND = readFileSync(join(DIR, "background.js"), "utf8");
const CONTENT = readFileSync(join(DIR, "content.js"), "utf8");
const MANIFEST = JSON.parse(readFileSync(join(DIR, "manifest.json"), "utf8"));

// --- Données simulées ---------------------------------------------------------

const SITE = "https://twitchunblock-web.pages.dev";
const PREVIEW = "https://test-17d298.twitchunblock-web.pages.dev";
// Nom de domaine du site (0.7.1), à côté de pages.dev qui reste.
const DOMAIN = "https://twitchunblock.tech";
const EXT_ID = "testextensionid";
const EXT_BASE = "chrome-extension://" + EXT_ID + "/";
const AUTH_TOKEN = "zq7secretauthtoken0123456789xy";
const UNIQUE_ID = "UniqDev0123456789abcdefABCDEF0123";
const INTEGRITY_PREFIX = "v4.public.SECRETkasadaTOKENpayload0123456789abcdefghijklmnop";
const CHANNEL = "streamer_one";
const CHANNEL_ID = "123456";
const SPADE = "https://video-edge-abc123.fra05.abs.hls.ttvnw.net/v1/segment/CuYEsecret.ts";
const CLIENT_ID = "kimne78kx3ncx6brgo4mv6wki5h1ko";
const TWITCH_TABS = "https://www.twitch.tv/*";

// Hashes attendus (ceux de l'app iOS ; JoinRaid : celui fourni, non vérifié).
const HASHES = {
  ClaimCommunityPoints: "46aaeebe02c99afdf4fc97c7c0cba964124bf6b0af229395f1f6d1feed05b3d0",
  BatchGetWatchStreaks: "7d04fbaa5bb32d193c742caa2c855dfde371a2a8cb25afed5b5c3d45f5ee9278",
  ChannelPointsPredictionContext: "beb846598256b75bd7c1fe54a80431335996153e358ca9c7837ce7bb83d7d383",
  MakePrediction: "b44682ecc88358817009f20e69d75081b1e58825bb40aa53d5dbadcc17c881d8",
  ChannelPollContext_GetViewablePoll: "e83188a3836c636393df3191665e543a03733d7c51d3ade3d85e42aa46c2bf55",
  ChannelPollContext_VoteInPoll: "1280e27b0f3c7ae60b5714bd569771ea50635778473182e6e959e2dcfcc16e3c",
  JoinRaid: "c6a332a86d1087fbbb1a8623aa01bd1313d2386e7c63be60fdb2d1901f01a4ae",
  DropsPage_ClaimDropRewards: "a455deea71bdc9015b78eb49f4acfbce8baa7ccbedd28e549bb025bd0f751930",
  FollowButton_FollowUser: "800e7346bdf7e5278a3c1d3f21b2b56e2639928f86815677a7126b093b2fdd08",
  FollowButton_UnfollowUser: "f7dae976ebf41c755ae2d758546bfd176b4eeb856656098bb40e0a672ca0d880"
};

// Qualités supérieures : liste du compte (usher avec supported_codecs) et
// playlist de sa variante 1440p, avec tout ce qui ne doit pas aller à la page
// (« …secret », adresse IP, déclencheur signé, suivi publicitaire).
const HQ_HOST = "https://euw31.playlist.ttvnw.net/v1/playlist/";
const HQ_MASTER = [
  "#EXTM3U",
  '#EXT-X-TWITCH-INFO:NODE="video-edge-aa11.fra05",USER-IP="203.0.113.7",SERVING-ID="SERVINGsecret",CLUSTER="fra05"',
  '#EXT-X-SESSION-DATA:DATA-ID="com.twitch.session",VALUE="SESSIONsecret"',
  '#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="chunked",NAME="1440p60 (source)",AUTOSELECT=YES,DEFAULT=YES',
  '#EXT-X-STREAM-INF:BANDWIDTH=9500000,RESOLUTION=2560x1440,CODECS="hvc1.1.2.L150.90.0.0.0.0.0,mp4a.40.2",VIDEO="chunked",FRAME-RATE=60.000',
  HQ_HOST + "HQ1440secret.m3u8",
  '#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="1080p60",NAME="1080p60",AUTOSELECT=YES,DEFAULT=YES',
  '#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080,CODECS="avc1.64002A,mp4a.40.2",VIDEO="1080p60",FRAME-RATE=60.000',
  HQ_HOST + "HQ1080secret.m3u8",
  '#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="720p60",NAME="720p60",AUTOSELECT=YES,DEFAULT=YES',
  '#EXT-X-STREAM-INF:BANDWIDTH=3400000,RESOLUTION=1280x720,CODECS="avc1.4D401F,mp4a.40.2",VIDEO="720p60",FRAME-RATE=60.000',
  "https://evil.example/HQ720secret.m3u8",
  '#EXT-X-MEDIA:TYPE=VIDEO,GROUP-ID="audio_only",NAME="audio_only",AUTOSELECT=NO,DEFAULT=NO',
  '#EXT-X-STREAM-INF:BANDWIDTH=160000,CODECS="mp4a.40.2",VIDEO="audio_only"',
  HQ_HOST + "HQAUDIOsecret.m3u8",
  ""
].join("\n");
// Autre forme possible d'une adresse de variante : la partie signée dans un
// dossier, sur un hôte *.hls.ttvnw.net (accepté pour les variantes).
const HQ_WEAVER = "https://video-weaver.fra05.hls.ttvnw.net/v1/HQDIRsecret/";
const HQ_SEG = "https://video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/";
const HQ_CF = "https://cd1f0315f30a.j.cloudfront.hls.ttvnw.net/v1/segment/";
const HQ_PLAYLIST = [
  "#EXTM3U",
  "#EXT-X-VERSION:6",
  "#EXT-X-TARGETDURATION:6",
  "#EXT-X-MEDIA-SEQUENCE:100",
  "#EXT-X-TWITCH-LIVE-SEQUENCE:100",
  "#EXT-X-TWITCH-ELAPSED-SECS:200.000",
  '#EXT-X-DATERANGE:ID="playlist-session-1",CLASS="twitch-session",START-DATE="2026-10-25T16:42:21.913Z",END-ON-NEXT=YES,X-TV-TWITCH-SESSIONID="SESSIONIDsecret"',
  '#EXT-X-DATERANGE:ID="trigger-1",CLASS="twitch-trigger",START-DATE="2026-10-25T16:41:51.237Z",END-ON-NEXT=YES,X-TV-TWITCH-TRIGGER-URL="https://euw31.playlist.ttvnw.net/trigger/TRIGGERsecret"',
  '#EXT-X-DATERANGE:ID="stitched-ad-1-30",CLASS="twitch-stitched-ad",START-DATE="2026-10-25T16:42:00.000Z",DURATION=30.000,X-TV-TWITCH-AD-ROLL-TYPE="MIDROLL",X-TV-TWITCH-AD-CLICK-TRACKING-URL="https://ads.example/c?u=ADTRACKsecret"',
  '#EXT-X-MAP:URI="' + HQ_SEG + 'INIThq.mp4"',
  "#EXT-X-PROGRAM-DATE-TIME:2026-10-25T16:41:51.237Z",
  "#EXTINF:2.000,live",
  HQ_SEG + "SEGhq1.mp4?dna=abc",
  "#EXT-X-DISCONTINUITY",
  "#EXTINF:2.000,Amazon|123",
  "seg2.mp4",
  "#EXTINF:2.000,live",
  "https://ads.example/ad.ts",
  "#EXT-X-SCTE35-OUT:CUE=ADTRACKsecret",
  "#EXTINF:2.000,live",
  HQ_CF + "SEGhq4.mp4",
  "#EXT-X-TWITCH-PREFETCH:" + HQ_CF + "SEGhq5.mp4",
  "#EXT-X-TWITCH-PREFETCH:" + HQ_HOST + "PREFETCHsecret.m3u8",
  ""
].join("\n");
// Ce que la page doit recevoir de HQ_PLAYLIST, à l'octet près.
const HQ_PLAYLIST_CLEAN = [
  "#EXTM3U",
  "#EXT-X-VERSION:6",
  "#EXT-X-TARGETDURATION:6",
  "#EXT-X-MEDIA-SEQUENCE:100",
  '#EXT-X-DATERANGE:ID="stitched-ad-1-30",CLASS="twitch-stitched-ad",START-DATE="2026-10-25T16:42:00.000Z",DURATION=30.000',
  '#EXT-X-MAP:URI="' + HQ_SEG + 'INIThq.mp4"',
  "#EXT-X-PROGRAM-DATE-TIME:2026-10-25T16:41:51.237Z",
  "#EXTINF:2.000,live",
  HQ_SEG + "SEGhq1.mp4?dna=abc",
  "#EXT-X-DISCONTINUITY",
  "#EXTINF:2.000,Amazon|123",
  "#EXT-X-GAP",
  "https://gap.invalid/1.ts",
  "#EXTINF:2.000,live",
  "#EXT-X-GAP",
  "https://gap.invalid/2.ts",
  "#EXTINF:2.000,live",
  HQ_CF + "SEGhq4.mp4",
  "#EXT-X-TWITCH-PREFETCH:" + HQ_CF + "SEGhq5.mp4",
  ""
].join("\n");

const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const ticks = async (n = 1) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
// Attente d'un état produit hors d'une demande (messages Hermes) : l'empreinte
// de la session (crypto.subtle) ne finit pas en un nombre fixe de tours.
async function until(pred, label) {
  for (let i = 0; i < 300; i++) {
    if (pred()) return;
    await new Promise((r) => setTimeout(r, 2));
  }
  assert.fail("toujours pas : " + label);
}
// Rien de plus ne doit arriver : laisser finir ce qui tourne.
const settle = () => new Promise((r) => setTimeout(r, 40));
// Empreinte d'un jeton, comme fingerprint() de l'arrière-plan.
async function fingerprintOf(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

function makeTwitch() {
  return {
    loggedIn: true,
    balance: 1000,
    claimId: "c1a2b3c4-0000-4000-8000-000000000001",
    live: true,
    streamId: "4242424242",
    login: "viewer_one",
    userId: "99887766",
    look: { name: "Gems", image: { url2x: "https://static-cdn.jtvnw.net/channel-points-icons/123/2x.png" } },
    streaks: [{ channel: { id: CHANNEL_ID }, value: 7 }, { channel: { id: "1" }, value: 2 }],
    prediction: null,       // { id, title, status, createdAt, predictionWindowSeconds, outcomes }
    predictionLocked: false,
    predSelf: null,         // { outcomeId, points }
    resolved: [],           // [{ id, winningOutcome }]
    poll: null,
    raidPQNF: false,
    integrityFailNext: 0,
    gqlErrorText: null,     // message d'erreur GQL forcé sur la lecture du solde
    validIntegrity: new Set(),
    minted: [],
    mintFailNext: 0,
    log: [],                // toutes les requêtes reçues
    spadePosts: [],
    // Drops
    channelCampaigns: ["camp-1", "camp-2"],
    inventory: [
      {
        id: "camp-1", name: "Season drops", status: "ACTIVE", startAt: "2026-10-01T00:00:00Z", endAt: "2026-10-30T00:00:00Z",
        accountLinkURL: "https://www.twitch.tv/", self: { isAccountConnected: true },
        game: { displayName: "Some Game", boxArtURL: "https://static-cdn.jtvnw.net/ttv-boxart/1-144x192.jpg" },
        timeBasedDrops: [
          { id: "drop-1a", name: "Hat", requiredMinutesWatched: 60,
            benefitEdges: [{ benefit: { name: "Cool hat", imageAssetURL: "https://static-cdn.jtvnw.net/drops/hat.png" } }],
            self: { hasPreconditionsMet: true, currentMinutesWatched: 40, isClaimed: false, dropInstanceID: null } },
          { id: "drop-1b", name: "Cape", requiredMinutesWatched: 30,
            benefitEdges: [{ benefit: { name: "Red cape", imageAssetURL: "https://static-cdn.jtvnw.net/drops/cape.png" } }],
            self: { hasPreconditionsMet: true, currentMinutesWatched: 30, isClaimed: false, dropInstanceID: "inst#drop-1b" } }
        ]
      },
      {
        id: "camp-linked", name: "Needs a game account", status: "ACTIVE", endAt: "2026-10-25T00:00:00Z",
        accountLinkURL: "https://game.example/link", self: { isAccountConnected: false }, game: { displayName: "Other Game" },
        timeBasedDrops: [{ id: "drop-l1", name: "Skin", requiredMinutesWatched: 10, benefitEdges: [],
          self: { currentMinutesWatched: 10, isClaimed: false, dropInstanceID: "inst#drop-l1" } }]
      }
    ],
    dashboard: [{
      id: "camp-2", name: "Later drops", status: "ACTIVE", endAt: "2026-11-30T00:00:00Z", game: { displayName: "Some Game" },
      timeBasedDrops: [{ id: "drop-2a", name: "Mount", requiredMinutesWatched: 120,
        benefitEdges: [{ benefit: { name: "Horse", imageAssetURL: "https://static-cdn.jtvnw.net/drops/horse.png" } }] }]
    }],
    dashboardNeedsIntegrity: true,
    dropSession: { channel: { displayName: "Streamer_One" }, currentMinutesWatched: 42, requiredMinutesWatched: 60, dropID: "drop-1a" },
    dropClaims: [],
    dropClaimStatus: "ELIGIBLE_FOR_ALL",
    patValue: '{"adblock":false,"authorization":{"forbidden":false},"channel":"streamer_one","user_id":99887766,"expires":1800000000}',
    patSignature: "sig0123456789abcdefSECRETsignature",
    patNeedsIntegrity: false,
    usherCalls: 0,
    // Plus basse qualité donnée par usher pour les drops (playlist.ttvnw.net aujourd'hui).
    audioVariant: "https://video-weaver.fra05.hls.ttvnw.net/v1/playlist/AUDIOsecret.m3u8",
    segments: [1, 2, 3].map((n) => "https://video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/SEGsecret" + n + ".ts"),
    variantStatus: 200,
    heads: [],
    // Qualités supérieures
    hqUsher: [],            // paramètres des demandes usher avec supported_codecs
    hqMasterStatus: 200,
    hqVariantStatus: 200,
    hqPlaylistCalls: 0,
    hqMaster: HQ_MASTER,    // liste maîtresse du compte servie par usher
    hqPlaylist: HQ_PLAYLIST, // playlist servie pour chaque variante
    // Récompenses
    rewards: [
      { id: "rw-hydrate", title: "Hydrate!", cost: 500, isEnabled: true, isPaused: false, isInStock: true, isUserInputRequired: false,
        prompt: "Drink \"water\"\nnow", backgroundColor: "#9147ff", image: null,
        defaultImage: { url2x: "https://static-cdn.jtvnw.net/custom-reward-images/default-2.png" } },
      { id: "rw-song", title: "Song request", cost: 200, isEnabled: true, isPaused: false, isInStock: true, isUserInputRequired: true,
        prompt: "Name a song", backgroundColor: "00C389", image: { url2x: "https://static-cdn.jtvnw.net/custom-reward-images/song-2.png" } },
      { id: "rw-paused", title: "Paused", cost: 100, isEnabled: true, isPaused: true, isInStock: true, isUserInputRequired: false, prompt: null },
      { id: "rw-off", title: "Off", cost: 50, isEnabled: false, isPaused: false, isInStock: true, isUserInputRequired: false, prompt: "" },
      { id: "rw-stock", title: "Gone", cost: 60, isEnabled: true, isPaused: false, isInStock: false, isUserInputRequired: false, prompt: null },
      { id: "rw-cool", title: "Cooling", cost: 70, isEnabled: true, isPaused: false, isInStock: true, isUserInputRequired: false, prompt: null }
    ],
    cooldowns: {},
    redeemError: null,
    lastRedeem: null,
    // Récompenses automatiques de Twitch (0.7.4)
    automatic: [
      { id: CHANNEL_ID + ":SEND_HIGHLIGHTED_MESSAGE", type: "SEND_HIGHLIGHTED_MESSAGE", cost: null, defaultCost: 170, isEnabled: true,
        isHiddenForSubs: false, backgroundColor: null, defaultBackgroundColor: "#FF6905", image: null,
        defaultImage: { url2x: "https://static-cdn.jtvnw.net/automatic-reward-images/highlight-2.png" } },
      { id: CHANNEL_ID + ":SINGLE_MESSAGE_BYPASS_SUB_MODE", type: "SINGLE_MESSAGE_BYPASS_SUB_MODE", cost: 300, defaultCost: 450, isEnabled: true,
        isHiddenForSubs: true, backgroundColor: "#123ABC", defaultBackgroundColor: "#9146FF", image: null,
        defaultImage: { url2x: "https://static-cdn.jtvnw.net/automatic-reward-images/subsonly-2.png" } },
      { id: CHANNEL_ID + ":RANDOM_SUB_EMOTE_UNLOCK", type: "RANDOM_SUB_EMOTE_UNLOCK", cost: null, defaultCost: 380, isEnabled: true,
        isHiddenForSubs: true, backgroundColor: null, defaultBackgroundColor: "#8205B4", image: null, defaultImage: null }
    ],
    subscribed: false,
    subscribedReads: 0,
    lastMessage: null,
    messageError: null,
    // Suivi de la chaîne
    following: false,
    followError: null,      // code d'erreur rendu par followUser / unfollowUser
    followCalls: [],
    // Clips
    streamStart: "2026-10-25T16:00:00Z",
    clipError: null,        // code rendu par createClip
    clipSchemaFull: false,  // forme complète refusée par le schéma (champ error)
    clips: [],              // createClip reçus
    // Identité dans le chat
    globalBadges: [
      { setID: "premium", version: "1", title: "Prime Gaming", imageURL: "https://static-cdn.jtvnw.net/badges/v1/bbbe0db0-a598-423e-86d0-f9fb98ca1933/1" },
      { setID: "glhf-pledge", version: "1", title: "GLHF Pledge", imageURL: "https://static-cdn.jtvnw.net/badges/v1/3158e758-3cb4-43c5-94b3-7639810451c5/1" },
      { setID: "turbo", version: "1", title: "", imageURL: "javascript:alert(1)" },
      { setID: "bad set!", version: "1", title: "Bad", imageURL: "https://static-cdn.jtvnw.net/badges/v1/x/1" },
      { setID: "premium", version: "1", title: "Doublon", imageURL: null }
    ],
    globalBadge: { setID: "premium", version: "1" },
    channelBadges: [
      { setID: "subscriber", version: "3012", title: "1-Year Subscriber", imageURL: "https://static-cdn.jtvnw.net/badges/v1/5d9f2208-5dd8-11e7-8513-2ff4adfae661/1" },
      { setID: "bits", version: "1000", title: "cheer 1000", imageURL: "https://static-cdn.jtvnw.net/badges/v1/0d85a29e-79ad-4c63-a285-3acd2c66f2ba/1" }
    ],
    channelBadge: null,
    badgeError: null,       // message d'erreur GQL rendu par selectGlobalBadge / selectChannelBadge
    badgeCalls: [],         // choix reçus
    // Chaînes live pour toi (recs.get, 0.7.3) : sections de personalSections.
    recsSections: null,     // null : celle par défaut (recsDefault)
    recsError: null,        // message d'erreur GQL forcé
    recsCalls: []           // en-têtes des demandes reçues
  };
}

function response(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => (typeof body === "string" ? JSON.parse(body) : clone(body)),
    text: async () => (typeof body === "string" ? body : JSON.stringify(body))
  };
}

function twitchFetch(tw) {
  return async (url, init = {}) => {
    const headers = init.headers || {};
    tw.log.push({ url, init: clone({ ...init, signal: undefined }) });
    assert.equal(init.credentials, "omit", "toute requête part sans cookie : " + url);

    if (url === "https://id.twitch.tv/oauth2/validate") {
      if (headers.Authorization !== "OAuth " + AUTH_TOKEN || !tw.loggedIn) return response(401, { status: 401 });
      return response(200, { client_id: CLIENT_ID, login: tw.login, user_id: tw.userId, scopes: [], expires_in: 5000000 });
    }

    if (url === "https://gql.twitch.tv/gql") {
      assert.equal(headers["Client-ID"], CLIENT_ID);
      assert.equal(init.method, "POST");
      assert.equal(init.redirect, "error");
      if (headers.Authorization !== undefined && (headers.Authorization !== "OAuth " + AUTH_TOKEN || !tw.loggedIn)) {
        return response(401, { error: "Unauthorized" });
      }
      const body = JSON.parse(init.body);
      if (Array.isArray(body)) return response(200, persistedOp(tw, body[0], headers));
      return response(200, rawQuery(tw, body, headers));
    }

    if (url === "https://www.twitch.tv/" + CHANNEL) {
      return response(200, '<html><script>window.__twilightSettings = {"spade_url":"' + SPADE.replace(/\//g, "\\/") + '"}</script></html>');
    }

    if (url === SPADE) {
      assert.equal(init.method, "POST");
      assert.equal(init.mode, "no-cors");
      tw.spadePosts.push(init.body);
      return response(0, "");
    }

    if (url.startsWith("https://usher.ttvnw.net/api/channel/hls/" + CHANNEL + ".m3u8?")) {
      tw.usherCalls++;
      const q = new URL(url).searchParams;
      assert.equal(q.get("allow_source"), "true");
      assert.equal(q.get("allow_audio_only"), "true");
      assert.equal(q.get("sig"), tw.patSignature);
      assert.equal(q.get("token"), tw.patValue);
      if (q.has("supported_codecs")) {
        tw.hqUsher.push(Object.fromEntries(q));
        if (tw.hqMasterStatus !== 200) return response(tw.hqMasterStatus, "");
        return response(200, tw.hqMaster);
      }
      // Liste d'usher demandée par un proxy (Mon proxy, sans supported_codecs).
      if (tw.proxyMaster) {
        if (tw.proxyMasterStatus && tw.proxyMasterStatus !== 200) return response(tw.proxyMasterStatus, "");
        return response(200, tw.proxyMaster);
      }
      return response(200, [
        "#EXTM3U",
        "#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080",
        "https://video-weaver.fra05.hls.ttvnw.net/v1/playlist/SOURCEsecret.m3u8",
        "#EXT-X-STREAM-INF:BANDWIDTH=160000,CODECS=\"mp4a.40.2\"",
        tw.audioVariant,
        ""
      ].join("\n"));
    }

    if (url === tw.audioVariant) {
      if (tw.variantStatus !== 200) return response(tw.variantStatus, "");
      return response(200, "#EXTM3U\n#EXT-X-TARGETDURATION:2\n" + tw.segments.map((s) => "#EXTINF:2.000,live\n" + s).join("\n") + "\n");
    }

    if (url.startsWith(HQ_HOST) || url.startsWith(HQ_WEAVER)) {
      assert.ok(/\/HQ(1440|1080|AUDIO)secret\.m3u8$/.test(url) || url === HQ_WEAVER + "index.m3u8", "variante de la liste du compte : " + url);
      assert.equal(init.method, "GET");
      tw.hqPlaylistCalls++;
      if (tw.hqVariantStatus !== 200) return response(tw.hqVariantStatus, "");
      return response(200, tw.hqPlaylist);
    }

    if (url.startsWith("https://video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/")) {
      assert.equal(init.method, "HEAD", "segments demandés en HEAD seulement");
      tw.heads.push(url);
      return response(200, "");
    }

    throw new TypeError("adresse inattendue (pas de réseau dans les essais) : " + url);
  };
}

function needIntegrity(tw, headers) {
  const tok = headers["Client-Integrity"];
  assert.ok(tok, "mutation sans Client-Integrity");
  assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN);
  assert.equal(headers["X-Device-Id"], UNIQUE_ID, "X-Device-Id = cookie unique_id");
  if (tw.integrityFailNext > 0 || !tw.validIntegrity.has(tok)) {
    if (tw.integrityFailNext > 0) tw.integrityFailNext--;
    return [{ errors: [{ message: "failed integrity check" }], data: null }];
  }
  return null;
}

function predictionEvent(tw) {
  return {
    id: tw.prediction.id,
    title: tw.prediction.title,
    status: tw.predictionLocked ? "LOCKED" : "ACTIVE",
    createdAt: "2026-10-20T18:00:00Z",
    predictionWindowSeconds: 120,
    outcomes: tw.prediction.outcomes
  };
}

// Recommandations de Twitch (recs.get) : une chaîne en direct, un avatar
// étranger, un pseudo invalide, un doublon, une rediffusion (pas un Stream)
// et un autre type d'élément.
const RECS_AVATAR = "https://static-cdn.jtvnw.net/jtv_user_pictures/rec-one-profile_image-70x70.png";
function recsDefault() {
  const stream = (over = {}) => ({ __typename: "Stream", id: "9001", title: "Chill stream", viewersCount: 4321, createdAt: "2026-12-22T10:00:00Z",
    game: { id: "509658", displayName: "Just Chatting" }, freeformTags: [{ name: "English" }, { name: "Chill" }], ...over });
  return [{
    type: "RECOMMENDED_SECTION",
    items: [
      { __typename: "PersonalSectionChannel", user: { id: "11", login: "Rec_One", displayName: "Rec_One", profileImageURL: RECS_AVATAR }, content: stream() },
      { __typename: "PersonalSectionChannel", user: { id: "12", login: "rec_two", displayName: "", profileImageURL: "https://evil.example/a.png" },
        content: stream({ title: 42, viewersCount: -5, createdAt: "hier", game: { id: "x1", displayName: "" }, freeformTags: null }) },
      { __typename: "PersonalSectionChannel", user: { id: "13", login: "bad login!", displayName: "Bad" }, content: stream() },
      { __typename: "PersonalSectionChannel", user: { id: "11", login: "rec_one", displayName: "Doublon" }, content: stream() },
      { __typename: "PersonalSectionChannel", user: { id: "14", login: "rec_vod", displayName: "Rec_Vod" }, content: { __typename: "Video", id: "1" } },
      { __typename: "PersonalSectionGame", game: { id: "1" } }
    ]
  }];
}

function persistedOp(tw, op, headers) {
  const name = op.operationName;
  if (op.query) return [rawMutation(tw, op, headers)];
  assert.equal(op.extensions.persistedQuery.sha256Hash, HASHES[name], "hash de " + name);
  assert.equal(op.extensions.persistedQuery.version, 1);
  const v = op.variables;
  switch (name) {
    case "BatchGetWatchStreaks":
      assert.deepEqual(v, {});
      return [{ data: { batchGetWatchStreaks: tw.streaks } }];
    case "ChannelPointsPredictionContext": {
      assert.deepEqual(v, { count: 1, channelLogin: CHANNEL });
      const ev = tw.prediction ? predictionEvent(tw) : null;
      return [{ data: { community: { channel: {
        activePredictionEvents: ev && !tw.predictionLocked ? [ev] : [],
        lockedPredictionEvents: ev && tw.predictionLocked ? [ev] : []
      } } } }];
    }
    case "ChannelPollContext_GetViewablePoll":
      assert.deepEqual(v, { login: CHANNEL });
      return [{ data: { channel: { viewablePoll: tw.poll } } }];
    case "ClaimCommunityPoints": {
      const bad = needIntegrity(tw, headers);
      if (bad) return bad[0];
      assert.equal(v.input.channelID, CHANNEL_ID);
      if (v.input.claimID !== tw.claimId) return { data: { claimCommunityPoints: { error: { code: "NOT_FOUND" } } } };
      tw.claimId = null;
      tw.balance += 50;
      return { data: { claimCommunityPoints: { claim: { id: v.input.claimID }, currentPoints: tw.balance, error: null } } };
    }
    case "MakePrediction": {
      const bad = needIntegrity(tw, headers);
      if (bad) return bad[0];
      assert.match(v.input.transactionID, /^[0-9a-f]{32}$/);
      tw.balance -= v.input.points;
      const prev = tw.predSelf && tw.predSelf.outcomeId === v.input.outcomeID ? tw.predSelf.points : 0;
      tw.predSelf = { outcomeId: v.input.outcomeID, points: prev + v.input.points };
      tw.lastBet = v.input;
      return { data: { makePrediction: { prediction: { id: "p1" }, error: null } } };
    }
    case "ChannelPollContext_VoteInPoll": {
      const bad = needIntegrity(tw, headers);
      if (bad) return bad[0];
      assert.match(v.input.voteID, /^[0-9a-f]{32}$/);
      tw.lastVote = v.input;
      return { data: { voteInPoll: { vote: { id: "v1" } } } };
    }
    case "JoinRaid": {
      const bad = needIntegrity(tw, headers);
      if (bad) return bad[0];
      if (tw.raidPQNF) return { errors: [{ message: "PersistedQueryNotFound" }] };
      tw.lastRaid = { how: "persisted", input: v.input };
      return { data: { joinRaid: { raidID: v.input.raidID } } };
    }
    case "DropsPage_ClaimDropRewards": {
      const bad = needIntegrity(tw, headers);
      if (bad) return bad[0];
      assert.deepEqual(Object.keys(v.input), ["dropInstanceID"]);
      tw.dropClaims.push(v.input.dropInstanceID);
      for (const c of tw.inventory) {
        for (const d of c.timeBasedDrops) {
          if (d.self && d.self.dropInstanceID === v.input.dropInstanceID) d.self.isClaimed = true;
        }
      }
      return { data: { claimDropRewards: { status: tw.dropClaimStatus } } };
    }
    case "FollowButton_FollowUser":
    case "FollowButton_UnfollowUser": {
      const bad = needIntegrity(tw, headers);
      if (bad) return bad[0];
      const follow = name === "FollowButton_FollowUser";
      assert.deepEqual(v, follow ? { input: { disableNotifications: false, targetID: CHANNEL_ID } } : { input: { targetID: CHANNEL_ID } });
      tw.followCalls.push(follow ? "follow" : "unfollow");
      const field = follow ? "followUser" : "unfollowUser";
      if (tw.followError) return { data: { [field]: { error: { code: tw.followError } } } };
      tw.following = follow;
      return { data: { [field]: follow ? { follow: { followedAt: "2026-10-27T10:00:00Z" }, error: null } : { follow: null, error: null } } };
    }
    default:
      throw new Error("opération inconnue : " + name);
  }
}

// Comme Twitch : un operationName doit nommer une opération du document,
// sinon « operation with name '…' not found » (badge du chat, iPhone, 24/11).
function operationNamed(body) {
  if (body.operationName === undefined) return;
  const named = new RegExp("^\\s*(query|mutation)\\s+" + body.operationName + "\\b").test(String(body.query || ""));
  assert.ok(named, "operation with name '" + body.operationName + "' not found : " + String(body.query).slice(0, 80));
}

function rawMutation(tw, op, headers) {
  operationNamed(op);
  if (op.operationName === "CreateClip") {
    const bad = needIntegrity(tw, headers);
    if (bad) return bad[0];
    const full = op.query.includes("error { code }");
    if (full && tw.clipSchemaFull) return { errors: [{ message: "Cannot query field \"error\" on type \"CreateClipPayload\"." }] };
    tw.clips.push({ full, input: op.variables.input });
    if (tw.clipError) return { data: { createClip: { clip: null, error: { code: tw.clipError } } } };
    return { data: { createClip: full ? { clip: { slug: "FunnySlug-abc123" }, error: null } : { clip: { slug: "FunnySlug-abc123" } } } };
  }
  assert.equal(op.operationName, "JoinRaid");
  assert.match(op.query, /^mutation JoinRaid\(\$input: JoinRaidInput!\) \{ joinRaid\(input: \$input\) \{ raidID \} \}$/);
  const bad = needIntegrity(tw, headers);
  if (bad) return bad[0];
  tw.lastRaid = { how: "raw", input: op.variables.input };
  return { data: { joinRaid: { raidID: op.variables.input.raidID } } };
}

function rawQuery(tw, body, headers) {
  operationNamed(body);
  const q = body.query;
  // Rétrospective (recap.get, 0.7.0) : requête écrite pour l'année, avec la
  // session ; comme Twitch, une seule erreur de validation à la fois.
  if (q.startsWith("query TURecap {")) {
    assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN, "rétrospective lue avec la session");
    assert.equal(headers["Client-Integrity"], undefined);
    assert.ok(q.includes('annualRecap(channelID: "' + tw.userId + '", options: {year: YEAR_'), q.slice(0, 120));
    tw.recapQueries = (tw.recapQueries || []).concat(q);
    const year = Number(/options: \{year: YEAR_(\d{4})\}/.exec(q)[1]);
    if (year > 2026) return { errors: [{ message: 'Value "YEAR_' + year + '" does not exist in "AnnualRecapYear" enum.', locations: [{ line: 1, column: 63 }] }] };
    if (year === 2026 && q.includes("totalChannelPointsEarned")) {
      return { errors: [{ message: 'Cannot query field "totalChannelPointsEarned" on type "AnnualRecapChannel2026".', path: ["query", "annualRecap", "viewerRecap", "ViewerRecap2026", "topViewedChannels"] }] };
    }
    if (year === 2023 && q.includes("totalClipsCreated")) {
      return { errors: [{ message: 'Cannot query field "totalClipsCreated" on type "ViewerRecap2023".', path: ["query", "annualRecap", "viewerRecap", "ViewerRecap2023"] }] };
    }
    return { data: { annualRecap: tw.recap[year] === undefined ? null : tw.recap[year] } };
  }
  // Mon proxy (0.6.0) : jeton anonyme comme l'app (lecteur « embed », sans
  // Device-ID ni session), et le test du proxy.
  if (q.includes('playerType: "embed"')) {
    assert.equal(headers.Authorization, undefined, "jeton du proxy : sans la session");
    assert.equal(headers["X-Device-Id"], undefined, "jeton du proxy : sans Device-ID");
    assert.equal(headers["Client-Integrity"], undefined);
    assert.equal(q, 'query { streamPlaybackAccessToken(channelName: "' + CHANNEL + '", params: {platform: "site", playerBackend: "mediaplayer", playerType: "embed"}) { value signature } }');
    tw.proxyTokens = (tw.proxyTokens || 0) + 1;
    return { data: { streamPlaybackAccessToken: { value: tw.patValue, signature: tw.patSignature } } };
  }
  // Chaînes live pour toi (recs.get, 0.7.3) : document anonyme, avec la
  // session, l'identifiant d'appareil de twitch.tv et la langue du navigateur.
  if (q.includes("personalSections(")) {
    assert.equal(body.operationName, undefined, "document anonyme, sans operationName");
    assert.ok(q.startsWith("query { personalSections(input: { sectionInputs: [RECOMMENDED_SECTION]"), q.slice(0, 120));
    assert.ok(q.includes('location: "home"'), "recommandations de l'accueil");
    assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN, "recommandations lues avec la session");
    assert.equal(headers["Client-Integrity"], undefined, "sans jeton d'intégrité");
    assert.equal(headers["X-Device-Id"], UNIQUE_ID, "X-Device-Id = cookie unique_id");
    tw.recsCalls.push({ lang: headers["Accept-Language"] });
    if (tw.recsError) return { errors: [{ message: tw.recsError }], data: null };
    return { data: { personalSections: tw.recsSections || recsDefault() } };
  }
  if (q === "query { __typename }") {
    assert.equal(headers.Authorization, undefined);
    return { data: { __typename: "Query" } };
  }
  // Sans variable de chaîne : inventaire, tableau de bord, drop en cours, rachat.
  if (q.includes("dropCampaignsInProgress")) {
    assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN, "inventaire lu avec la session");
    assert.equal(headers["Client-Integrity"], undefined);
    return { data: { currentUser: { inventory: { dropCampaignsInProgress: tw.inventory } } } };
  }
  if (q.includes("currentUser { dropCampaigns {")) {
    assert.ok(headers.Authorization);
    if (tw.dashboardNeedsIntegrity && !tw.validIntegrity.has(headers["Client-Integrity"])) {
      return { errors: [{ message: "failed integrity check" }], data: null };
    }
    return { data: { currentUser: { dropCampaigns: tw.dashboard } } };
  }
  if (q.includes("dropCurrentSession")) {
    assert.deepEqual(body.variables, { c: CHANNEL_ID });
    return { data: { currentUser: { dropCurrentSession: tw.dropSession } } };
  }
  if (q.startsWith("mutation { redeemCommunityPointsCustomReward(")) {
    const bad = needIntegrity(tw, headers);
    if (bad) return bad[0];
    tw.lastRedeem = q;
    if (tw.redeemError) return { data: { redeemCommunityPointsCustomReward: { redemption: null, error: { code: tw.redeemError } } } };
    const cost = Number(/cost: (\d+),/.exec(q)[1]);
    tw.balance -= cost;
    return { data: { redeemCommunityPointsCustomReward: { redemption: { id: "rd-1" }, error: null } } };
  }
  // Message mis en évidence / en mode abonnés (0.7.4) : écrit en clair aussi.
  if (q.startsWith("mutation { sendHighlightedChatMessage(") || q.startsWith("mutation { sendChatMessageThroughSubscriberMode(")) {
    const bad = needIntegrity(tw, headers);
    if (bad) return bad[0];
    tw.lastMessage = q;
    const field = /^mutation \{ (\w+)\(/.exec(q)[1];
    if (tw.messageError) return { data: { [field]: { error: { code: tw.messageError } } } };
    tw.balance -= Number(/cost: (\d+),/.exec(q)[1]);
    return { data: { [field]: { error: null } } };
  }
  if (q.includes("subscriptionBenefit")) {
    assert.ok(headers.Authorization, "abonnement lu avec la session");
    tw.subscribedReads++;
    return { data: { user: { self: { subscriptionBenefit: tw.subscribed ? { id: "sub-1" } : null } } } };
  }
  // Badge du chat : document anonyme écrit en clair, comme le rachat.
  if (q.startsWith("mutation { selectGlobalBadge(") || q.startsWith("mutation { selectChannelBadge(")) {
    const bad = needIntegrity(tw, headers);
    if (bad) return bad[0];
    const global = q.startsWith("mutation { selectGlobalBadge(");
    const m = global
      ? /^mutation \{ selectGlobalBadge\(input: \{ badgeSetID: "([A-Za-z0-9_-]+)", badgeSetVersion: "([A-Za-z0-9_-]+)" \}\) \{ user \{ id \} \} \}$/.exec(q)
      : /^mutation \{ selectChannelBadge\(input: \{ channelID: "([0-9]+)", badgeSetID: "([A-Za-z0-9_-]+)", badgeSetVersion: "([A-Za-z0-9_-]+)" \}\) \{ user \{ id \} \} \}$/.exec(q);
    assert.ok(m, "requête du badge : " + q);
    if (!global) assert.equal(m[1], CHANNEL_ID);
    const [setID, version] = global ? [m[1], m[2]] : [m[2], m[3]];
    tw.badgeCalls.push((global ? "global " : "channel ") + setID + "/" + version);
    const field = global ? "selectGlobalBadge" : "selectChannelBadge";
    if (tw.badgeError) return { errors: [{ message: tw.badgeError }], data: { [field]: null } };
    if (global) tw.globalBadge = { setID, version };
    else tw.channelBadge = { setID, version };
    return { data: { [field]: { user: { id: tw.userId } } } };
  }
  if (q.includes("currentUser { id availableBadges")) {
    assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN, "badges lus avec la session");
    assert.equal(headers["Client-Integrity"], undefined);
    return { data: { currentUser: { id: tw.userId, availableBadges: tw.globalBadges, selectedBadge: tw.globalBadge } } };
  }
  if (q.includes("self { availableBadges")) {
    assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN, "badges de la chaîne lus avec la session");
    if (body.variables.l !== CHANNEL) return { data: { user: null } };
    return { data: { user: { id: CHANNEL_ID, self: { availableBadges: tw.channelBadges, selectedBadge: tw.channelBadge } } } };
  }
  if (q.includes("self { follower { followedAt } }")) {
    assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN, "suivi lu avec la session");
    if (body.variables.l !== CHANNEL) return { data: { user: null } };
    return { data: { user: { id: CHANNEL_ID, self: { follower: tw.following ? { followedAt: "2026-01-02T03:04:05Z" } : null } } } };
  }
  if (q.includes("viewerDropCampaigns")) {
    assert.equal(headers.Authorization, undefined, "campagnes de la chaîne : lecture publique");
    const list = body.variables.l === CHANNEL ? tw.channelCampaigns : [];
    return { data: { user: { id: body.variables.l === CHANNEL ? CHANNEL_ID : "777", channel: { viewerDropCampaigns: list.map((id) => ({ id })) } } } };
  }
  assert.equal(body.variables.l, CHANNEL);
  if (q.includes("streamPlaybackAccessToken")) {
    assert.equal(headers.Authorization, "OAuth " + AUTH_TOKEN, "jeton de lecture AU NOM DU COMPTE");
    assert.ok(q.includes('params: {platform: "web", playerBackend: "mediaplayer", playerType: "site"}'));
    if (tw.patNeedsIntegrity && !tw.validIntegrity.has(headers["Client-Integrity"])) {
      return { errors: [{ message: "failed integrity check" }], data: null };
    }
    return { data: { streamPlaybackAccessToken: { value: tw.patValue, signature: tw.patSignature } } };
  }
  if (q.includes("user(login: $l) { id stream { id createdAt } }")) {
    assert.equal(headers.Authorization, undefined, "diffusion : lecture publique");
    return { data: { user: { id: CHANNEL_ID, stream: tw.live ? { id: tw.streamId, createdAt: tw.streamStart } : null } } };
  }
  if (q.includes("cooldownExpiresAt")) {
    return { data: { channel: { communityPointsSettings: { customRewards: tw.rewards.map((r) => ({ id: r.id, cooldownExpiresAt: tw.cooldowns[r.id] || null })) } } } };
  }
  if (q.includes("customRewards { id title cost")) {
    assert.equal(headers.Authorization, undefined, "récompenses : lecture publique, comme l'app");
    assert.ok(q.includes("automaticRewards { id type cost defaultCost"), "récompenses automatiques dans la même lecture");
    return { data: { channel: { communityPointsSettings: { isEnabled: true, customRewards: tw.rewards, automaticRewards: tw.automatic } } } };
  }
  if (q.includes("communityPoints { balance")) {
    assert.ok(headers.Authorization, "solde lu avec la session");
    if (tw.gqlErrorText) return { errors: [{ message: tw.gqlErrorText }], data: null };
    return { data: { channel: { id: CHANNEL_ID, self: { communityPoints: { balance: tw.balance, availableClaim: tw.claimId ? { id: tw.claimId } : null } } } } };
  }
  if (q.includes("communityPointsSettings")) {
    assert.equal(headers.Authorization, undefined, "nom des points : lecture publique");
    return { data: { channel: { communityPointsSettings: tw.look } } };
  }
  if (q.includes("user(login: $l) { stream { id } }")) {
    assert.equal(headers.Authorization, undefined, "direct : lecture publique");
    return { data: { user: { stream: tw.live ? { id: tw.streamId } : null } } };
  }
  if (q.includes("self { prediction")) {
    const ev = tw.prediction ? { id: tw.prediction.id, self: { prediction: tw.predSelf ? { points: tw.predSelf.points, outcome: { id: tw.predSelf.outcomeId } } : null } } : null;
    return { data: { channel: {
      activePredictionEvents: ev && !tw.predictionLocked ? [ev] : [],
      lockedPredictionEvents: ev && tw.predictionLocked ? [ev] : []
    } } };
  }
  if (q.includes("resolvedPredictionEvents")) {
    return { data: { channel: { resolvedPredictionEvents: { edges: tw.resolved.map((n) => ({ node: n })) } } } };
  }
  throw new Error("requête inattendue : " + q);
}

// --- API chrome simulées ------------------------------------------------------------

function makeEvent() {
  const listeners = [];
  return {
    listeners,
    addListener: (f) => listeners.push(f),
    removeListener: (f) => { const i = listeners.indexOf(f); if (i >= 0) listeners.splice(i, 1); },
    hasListener: (f) => listeners.includes(f)
  };
}

function makeArea(data) {
  return {
    data,
    async get(keys) {
      const out = {};
      const list = keys === null || keys === undefined ? Object.keys(data) : typeof keys === "string" ? [keys] : Array.isArray(keys) ? keys : Object.keys(keys);
      for (const k of list) if (k in data) out[k] = clone(data[k]);
      return out;
    },
    async set(obj) { for (const [k, v] of Object.entries(obj)) data[k] = clone(v); },
    async remove(keys) { for (const k of [].concat(keys)) delete data[k]; },
    async setAccessLevel() {}
  };
}

function loadBackground(opts = {}) {
  const tw = opts.tw || makeTwitch();
  const clock = opts.clock || { now: 1_800_000_000_000 };
  const session = opts.session || {};
  const local = opts.local || {};
  const consoleLines = [];
  const tabs = new Map((opts.tabs || []).map((t) => [t.id, { status: "complete", active: false, discarded: false, incognito: false, ...t }]));
  const tabLog = { created: [], updated: [], removed: [], scripts: [], injected: [], messages: [], registered: [] };
  const windows = opts.windows || [{ id: 1, type: "normal", focused: true, incognito: false }];
  let nextTab = 500;
  const cookies = { "auth-token": AUTH_TOKEN, unique_id: UNIQUE_ID, ...(opts.cookies || {}) };

  const onMessage = makeEvent();
  const onUpdated = makeEvent();
  const onRemoved = makeEvent();

  // Firefox (Mon proxy) : adresses moz-extension://, d'où BROWSER « firefox ».
  const base = opts.firefox ? "moz-extension://test-uuid-0001/" : EXT_BASE;
  const chrome = {
    runtime: {
      id: EXT_ID,
      getURL: (p) => base + p,
      getManifest: () => clone(opts.manifest || MANIFEST),
      onMessage,
      onInstalled: makeEvent()
    },
    storage: { session: makeArea(session), local: makeArea(local), onChanged: makeEvent() },
    // Langue du navigateur (Accept-Language de recs.get).
    i18n: { getUILanguage: () => (opts.uiLanguage === undefined ? "fr-FR" : opts.uiLanguage) },
    windows: {
      async getAll({ windowTypes }) {
        assert.equal(JSON.stringify(windowTypes), '["normal"]');
        return clone(windows);
      }
    },
    cookies: {
      async get({ url, name }) {
        assert.equal(url, "https://www.twitch.tv/");
        return cookies[name] ? { name, value: cookies[name], domain: ".twitch.tv" } : null;
      }
    },
    tabs: {
      onUpdated,
      onRemoved,
      async query({ url }) {
        const patterns = [].concat(url);
        for (const p of patterns) assert.ok([TWITCH_TABS, SITE + "/*", DOMAIN + "/*", PREVIEW + "/*"].includes(p), "onglets demandés : " + p);
        return [...tabs.values()].filter((t) => patterns.some((p) => (t.url || "").startsWith(p.slice(0, -1)))).map(clone);
      },
      async sendMessage(tabId, msg, options) {
        tabLog.messages.push({ tabId, msg: clone(msg), options: clone(options) });
        return undefined;
      },
      async create(props) {
        if (tw.tabCreateFails) throw new Error("No current window");
        const tab = { id: nextTab++, url: "", pendingUrl: props.url, status: "loading", active: !!props.active, discarded: false, incognito: false };
        tabs.set(tab.id, tab);
        tabLog.created.push(clone(props));
        setImmediate(() => {
          if (!tabs.has(tab.id)) return;
          // redirect.js enregistré (« Ouvrir twitch.tv sur TwitchUnblock ») :
          // la page part sur le site, comme dans le navigateur.
          tab.url = (tabLog.registered.length && redirectOf(props.url)) || props.url;
          tab.status = "complete";
          for (const f of [...onUpdated.listeners]) f(tab.id, { status: "complete" }, clone(tab));
        });
        return clone(tab);
      },
      async update(id, props) {
        tabLog.updated.push({ id, ...props });
        Object.assign(tabs.get(id) || {}, props);
        return clone(tabs.get(id));
      },
      async get(id) {
        if (!tabs.has(id)) throw new Error("No tab with id " + id);
        return clone(tabs.get(id));
      },
      async remove(id) {
        tabLog.removed.push(id);
        tabs.delete(id);
        for (const f of [...onRemoved.listeners]) f(id, {});
      }
    },
    scripting: {
      // Scripts enregistrés à la volée (redirect.js, réglage openOnSite).
      async getRegisteredContentScripts({ ids } = {}) {
        return clone(tabLog.registered.filter((s) => !ids || ids.includes(s.id)));
      },
      async registerContentScripts(list) {
        tabLog.registered.push(...clone(list));
      },
      async unregisterContentScripts({ ids } = {}) {
        tabLog.registered = tabLog.registered.filter((s) => ids && !ids.includes(s.id));
      },
      async executeScript({ target, world, func, args, files }) {
        const tab = tabs.get(target.tabId);
        if (files) {
          assert.deepEqual([...files], ["content.js"]);
          assert.equal(world, undefined, "content script dans son monde isolé");
          assert.ok(tab && (tab.url.startsWith(SITE + "/") || tab.url.startsWith(PREVIEW + "/")), "content script seulement dans le site");
          tabLog.injected.push(target.tabId);
          return [{ result: undefined }];
        }
        assert.ok(tab && tab.url.startsWith("https://www.twitch.tv/"), "injection seulement dans www.twitch.tv");
        assert.equal(world, "MAIN");
        assert.equal(func.name, "pageMintIntegrity");
        assert.equal(args.length, 3);
        assert.equal(args[0], CLIENT_ID);
        assert.equal(args[1], AUTH_TOKEN, "la session ne va qu'à la page twitch.tv");
        assert.equal(args[2], UNIQUE_ID);
        tabLog.scripts.push({ tabId: target.tabId, url: tab.url, func });
        if (tw.mintTakesMs) clock.now += tw.mintTakesMs; // obtention lente
        if (tw.mintFailNext > 0) {
          tw.mintFailNext--;
          return [{ result: { status: 403, token: "" } }];
        }
        const token = INTEGRITY_PREFIX + "-" + (tw.minted.length + 1);
        tw.minted.push(token);
        tw.validIntegrity.add(token);
        return [{ result: { status: 200, token, expiration: clock.now + 16 * 3600000 } }];
      }
    }
  };

  // API de plus (Mon proxy : proxy, permissions, webRequest), simulées par l'essai.
  if (opts.extraApi) Object.assign(chrome, opts.extraApi(chrome));

  class FakeDate extends Date {
    constructor(...a) { if (a.length) super(...a); else super(clock.now); }
    static now() { return clock.now; }
  }
  const quietConsole = {};
  for (const level of ["log", "info", "warn", "error", "debug"]) {
    quietConsole[level] = (...a) => consoleLines.push(a.map(String).join(" "));
  }
  const ctx = vm.createContext({
    chrome,
    fetch: opts.fetchWrap ? opts.fetchWrap(twitchFetch(tw)) : twitchFetch(tw),
    crypto: globalThis.crypto,
    TextEncoder,
    btoa,
    URL,
    URLSearchParams,
    AbortController,
    Date: FakeDate,
    console: quietConsole,
    // Hermes simulé (makeHermes) ; sans lui, pas de WebSocket.
    WebSocket: opts.hermes ? opts.hermes.FakeWebSocket : undefined,
    // Attentes courtes immédiates ; délais de garde (10 s et plus) jamais déclenchés.
    setTimeout: (fn, ms) => (ms >= 10000 ? setTimeout(fn, 2 ** 31 - 1).unref() : setTimeout(fn, 0)),
    clearTimeout: (t) => clearTimeout(t)
  });
  vm.runInContext(BACKGROUND, ctx, { filename: "background.js" });

  const responses = [];
  const ops = [];   // opération demandée pour chaque réponse
  async function deliver(msg, sender) {
    let answered = false;
    let value;
    const done = new Promise((resolve) => {
      const keep = onMessage.listeners[0](clone(msg), sender, (v) => { answered = true; value = clone(v); resolve(); });
      if (keep !== true) resolve();
    });
    await done;
    const res = answered ? value : undefined;
    responses.push(res);
    ops.push(msg && typeof msg.op === "string" ? msg.op : null);
    return res;
  }
  const siteSender = (over = {}) => ({ id: EXT_ID, url: SITE + "/live/" + CHANNEL, origin: SITE, frameId: 0, tab: { id: 1, incognito: false }, ...over });
  let n = 0;
  return {
    tw, clock, session, local, tabs, tabLog, consoleLines, responses, ops, chrome, cookies,
    deliver,
    op: (op, args, extra = {}) => deliver({ tuConnect: 1, kind: "op", id: "r" + (++n), op, args, activation: false, ...extra }, siteSender()),
    spend: (op, args) => deliver({ tuConnect: 1, kind: "op", id: "r" + (++n), op, args, activation: true }, siteSender()),
    popup: (cmd) => deliver({ tuPopup: 1, cmd }, { id: EXT_ID, url: base + "popup.html" }),
    popupWith: (cmd, extra) => deliver({ tuPopup: 1, cmd, ...extra }, { id: EXT_ID, url: base + "popup.html" }),
    base,
    siteSender,
    gqlCount: (pred) => tw.log.filter((r) => r.url === "https://gql.twitch.tv/gql" && pred(JSON.parse(r.init.body))).length
  };
}

// Hermes simulé : chaque WebSocket ouvert par l'arrière-plan, ce qu'il
// envoie, et de quoi lui répondre comme le serveur.
function makeHermes() {
  const sockets = [];
  class FakeWebSocket {
    constructor(url) {
      this.url = url;
      this.readyState = 0;
      this.sent = [];
      this.closed = false;
      sockets.push(this);
      setImmediate(() => { if (!this.closed) this.readyState = 1; });
    }
    send(text) { this.sent.push(JSON.parse(text)); }
    close() { this.readyState = 3; this.closed = true; }
    receive(obj) { if (this.onmessage) this.onmessage({ data: typeof obj === "string" ? obj : JSON.stringify(obj) }); }
    // Coupure côté serveur.
    drop() { this.readyState = 3; this.closed = true; if (this.onclose) this.onclose({}); }
  }
  return { FakeWebSocket, sockets };
}

// Fausse page du site, avec le content script dedans.
function loadContent(opts = {}) {
  const origin = opts.origin || SITE;
  const listeners = [];
  const clicks = [];
  const posted = [];
  const sent = [];
  const nav = { userActivation: { isActive: false } };
  const win = {
    addEventListener: (type, fn) => {
      if (type === "message") listeners.push(fn);
      if (type === "click") clicks.push(fn);
    },
    removeEventListener: (type, fn) => { const i = listeners.indexOf(fn); if (type === "message" && i >= 0) listeners.splice(i, 1); },
    postMessage: (msg, targetOrigin) => {
      posted.push({ data: clone(msg), targetOrigin });
      // Comme dans un navigateur : le content script reçoit aussi ses propres messages.
      setImmediate(() => [...listeners].forEach((fn) => fn({ source: win, origin, data: clone(msg) })));
    }
  };
  const documentTrap = new Proxy({}, { get(_, key) { throw new Error("le content script a touché au DOM : " + String(key)); } });
  const makeChrome = () => ({
    runtime: {
      id: EXT_ID,
      getManifest: () => clone(MANIFEST),
      onMessage: makeEvent(),
      sendMessage: (m) => { sent.push(clone(m)); return opts.sendMessage ? opts.sendMessage(clone(m)) : Promise.resolve(undefined); }
    }
  });
  const ctx = vm.createContext({ window: win, navigator: nav, location: { origin }, document: documentTrap, chrome: makeChrome(), console });
  const inject = () => vm.runInContext(CONTENT, ctx, { filename: "content.js" });
  inject();
  let n = 0;
  return {
    posted, sent, nav, win, listeners,
    // Clic sur la page : vrai (isTrusted), ou fabriqué par un script.
    click: (trusted = true) => { nav.userActivation.isActive = true; clicks.forEach((fn) => fn({ isTrusted: trusted })); },
    // Nouvelle injection dans le même monde isolé (runtime.onInstalled).
    inject,
    // Mise à jour sous Chrome : le script en place devient orphelin, le
    // suivant reçoit une API neuve.
    orphan: () => { ctx.chrome.runtime.id = undefined; ctx.chrome = makeChrome(); },
    // Message de l'extension (tabs.sendMessage) aux scripts reliés à l'API actuelle.
    runtimeMessage: (msg, sender) => ctx.chrome.runtime.onMessage.listeners.forEach((fn) => fn(clone(msg), sender, () => {})),
    // La page envoie un message (par défaut : depuis elle-même, sa propre origine).
    dispatch: (data, over = {}) => [...listeners].forEach((fn) => fn({ source: win, origin, data: clone(data), ...over })),
    request(op, args, over = {}) {
      const id = "q" + (++n);
      [...listeners].forEach((fn) => fn({ source: win, origin, data: clone({ tuConnect: 1, dir: "req", id, op, args }), ...over }));
      return id;
    },
    async reply(id, max = 400) {
      for (let i = 0; i < max; i++) {
        const hit = posted.find((p) => p.data.dir === "res" && p.data.id === id);
        if (hit) return hit.data;
        await ticks();
      }
      return undefined;
    }
  };
}

// --- Mini-lanceur ---------------------------------------------------------------------

const tests = [];
const test = (name, fn) => tests.push({ name, fn });
const code = (res) => (res && res.ok === false ? res.error.code : res && res.ok ? "ok" : String(res));

// Aucun jeton (ni un morceau de 8 caractères ou plus) dans une valeur sérialisée.
function assertNoSecret(value, label, tw) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (!text) return;
  for (const secret of [AUTH_TOKEN, INTEGRITY_PREFIX, ...(tw ? tw.minted : [])]) {
    for (let i = 0; i + 8 <= secret.length; i++) {
      const piece = secret.slice(i, i + 8);
      assert.ok(!text.includes(piece), label + " contient un morceau de jeton : " + piece);
    }
  }
}

// Ni jeton de lecture, ni adresse signée (usher, playlist, segments, spade).
// `segments` (réponses de hq.playlist seulement) : les adresses des segments
// du CDN y sont permises — c'est ce qu'il faut à la page pour lire le flux du
// compte —, jamais le reste (usher, playlists, déclencheurs, suivi, IP…).
function assertNoSignedUrl(value, label, tw, { segments = false } = {}) {
  const text = JSON.stringify(value) || "";
  const always = [tw.patSignature, "SOURCEsecret", "AUDIOsecret", "HQ1440secret", "HQ1080secret", "HQ720secret",
    "HQAUDIOsecret", "HQDIRsecret", "PREFETCHsecret", "TRIGGERsecret", "SESSIONIDsecret", "SESSIONsecret", "SERVINGsecret",
    "ADTRACKsecret", "203.0.113.7", "usher", "playlist.ttvnw", "/trigger/", "sig=", "token=", '"expires":1800000000',
    '"user_id":99887766'];
  const segmentPieces = ["SEGsecret", "CuYEsecret", "ttvnw", "SEGhq", "INIThq"];
  for (const piece of segments ? always : always.concat(segmentPieces)) {
    assert.ok(!text.includes(piece), label + " contient « " + piece + " »");
  }
}

function assertNoLeaks(h, label) {
  h.responses.forEach((r, i) => {
    assertNoSecret(r, label + " réponse " + i, h.tw);
    assertNoSignedUrl(r, label + " réponse " + i, h.tw, { segments: h.ops[i] === "hq.playlist" });
  });
  assertNoSecret(h.consoleLines.join("\n"), label + " journal", h.tw);
  assertNoSecret(h.local, label + " storage.local", h.tw);
  assertNoSignedUrl(h.local, label + " storage.local", h.tw);
}

function liveTab() {
  return { id: 7, url: "https://www.twitch.tv/" + CHANNEL, status: "complete" };
}

// --- Expéditeurs ------------------------------------------------------------------------

test("hello depuis le site : protocole, version, navigateur", async () => {
  const h = loadBackground();
  const res = await h.op("hello", {});
  assert.deepEqual(res, { ok: true, data: { protocol: 1, version: MANIFEST.version, enabled: true, browser: "chrome", proxies: [] } });
  const res2 = await h.deliver({ tuConnect: 1, kind: "op", id: "x", op: "hello", args: {} }, h.siteSender({ url: PREVIEW + "/", origin: PREVIEW }));
  assert.equal(code(res2), "ok", "aperçu de la branche de test accepté");
  const res3 = await h.deliver({ tuConnect: 1, kind: "op", id: "y", op: "hello", args: {} }, h.siteSender({ url: DOMAIN + "/", origin: DOMAIN }));
  assert.equal(code(res3), "ok", "nom de domaine du site accepté (0.7.1)");
});

test("mauvaises origines, cadres ou expéditeurs : aucune réponse, aucune requête", async () => {
  const h = loadBackground();
  const bad = [
    h.siteSender({ url: "https://evil.example/", origin: "https://evil.example" }),
    h.siteSender({ url: "https://twitchunblock-web.pages.dev.evil.example/", origin: "https://twitchunblock-web.pages.dev.evil.example" }),
    h.siteSender({ url: "http://twitchunblock-web.pages.dev/", origin: "http://twitchunblock-web.pages.dev" }),
    h.siteSender({ url: "https://other-project.pages.dev/", origin: "https://other-project.pages.dev" }),
    // Autre aperçu du même projet Pages (un déploiement précis) : pas dans la liste.
    h.siteSender({ url: "https://0a1b2c3d.twitchunblock-web.pages.dev/", origin: "https://0a1b2c3d.twitchunblock-web.pages.dev" }),
    // Ancienne adresse (Vercel, compte en pause depuis le 21/11/2026) : retirée en 0.4.2.
    h.siteSender({ url: "https://twitchunblock.vercel.app/", origin: "https://twitchunblock.vercel.app" }),
    h.siteSender({ url: "http://localhost:8787/", origin: "http://localhost:8787" }),
    // Nom de domaine : ni imitation, ni http, ni sous-domaine hors liste.
    h.siteSender({ url: "https://twitchunblock.tech.evil.example/", origin: "https://twitchunblock.tech.evil.example" }),
    h.siteSender({ url: "http://twitchunblock.tech/", origin: "http://twitchunblock.tech" }),
    h.siteSender({ url: "https://relais.twitchunblock.tech/", origin: "https://relais.twitchunblock.tech" }),
    h.siteSender({ frameId: 1 }),
    h.siteSender({ frameId: undefined }),
    h.siteSender({ id: "another-extension" }),
    h.siteSender({ tab: undefined }),
    h.siteSender({ tab: { id: 1, incognito: true } }),
    h.siteSender({ origin: "https://evil.example" }),
    { id: EXT_ID, url: EXT_BASE + "popup.html" }
  ];
  for (const sender of bad) {
    const res = await h.deliver({ tuConnect: 1, kind: "op", id: "a", op: "points.get", args: { channel: CHANNEL } }, sender);
    assert.equal(res, undefined, "refusé : " + JSON.stringify(sender));
  }
  // Commande de la fenêtre envoyée par le site : refusée aussi.
  assert.equal(await h.deliver({ tuPopup: 1, cmd: "diagnose" }, h.siteSender()), undefined);
  assert.equal(h.tw.log.length, 0, "aucune requête vers Twitch");
  assert.equal(h.tabLog.scripts.length, 0);
});

test("opération inconnue : unknown_op, sans requête", async () => {
  const h = loadBackground();
  for (const op of ["gql", "points.set", "__proto__", "constructor", "toString", "", 42]) {
    assert.equal(code(await h.op(op, {})), "unknown_op", String(op));
  }
  assert.equal(h.tw.log.length, 0);
});

// Table commune aux deux validations (arrière-plan et content script).
const ARG_CASES = [
  ["points.get", { channel: CHANNEL }, "ok"],
  ["points.get", { channel: "a".repeat(25) }, "ok"],
  ["points.get", { channel: "a".repeat(26) }, "bad_args"],
  ["points.get", { channel: "Streamer" }, "bad_args"],
  ["points.get", { channel: "stream-er" }, "bad_args"],
  ["points.get", { channel: "" }, "bad_args"],
  ["points.get", { channel: 12 }, "bad_args"],
  ["points.get", {}, "bad_args"],
  ["points.get", { channel: CHANNEL, extra: 1 }, "bad_args"],
  ["points.get", [CHANNEL], "bad_args"],
  ["points.get", "streamer_one", "bad_args"],
  ["hello", undefined, "ok"],
  ["hello", { x: 1 }, "bad_args"],
  ["predictions.bet", { channel: CHANNEL, eventId: "e1", outcomeId: "o1", points: 0 }, "bad_args"],
  ["predictions.bet", { channel: CHANNEL, eventId: "e1", outcomeId: "o1", points: 250001 }, "bad_args"],
  ["predictions.bet", { channel: CHANNEL, eventId: "e1", outcomeId: "o1", points: 1.5 }, "bad_args"],
  ["predictions.bet", { channel: CHANNEL, eventId: "e1", outcomeId: "o1", points: "10" }, "bad_args"],
  ["predictions.bet", { channel: CHANNEL, eventId: "e 1", outcomeId: "o1", points: 10 }, "bad_args"],
  ["predictions.bet", { channel: CHANNEL, eventId: "e".repeat(65), outcomeId: "o1", points: 10 }, "bad_args"],
  ["predictions.bet", { channel: CHANNEL, eventId: "e1", points: 10 }, "bad_args"],
  ["polls.vote", { channel: CHANNEL, pollId: "p1", choiceId: "c1", withPoints: "true" }, "bad_args"],
  ["polls.vote", { channel: CHANNEL, pollId: "p1", choiceId: "c1" }, "bad_args"],
  ["raid.join", { channel: CHANNEL, raidId: "raid_1" }, "bad_args"],
  ["raid.join", { channel: CHANNEL, raidId: "r".repeat(65) }, "bad_args"],
  ["raid.join", { channel: CHANNEL }, "bad_args"],
  ["drops.get", { channel: CHANNEL }, "ok"],
  ["drops.claim", { dropInstanceId: "inst#drop-1b.x:y_z-1" }, "ok"],
  ["drops.claim", { dropInstanceId: "inst drop" }, "bad_args"],
  ["drops.claim", { dropInstanceId: "x".repeat(201) }, "bad_args"],
  ["drops.claim", { dropInstanceId: "" }, "bad_args"],
  ["drops.claim", { channel: CHANNEL }, "bad_args"],
  ["drops.pulse", { channel: "Streamer" }, "bad_args"],
  ["clips.create", { channel: CHANNEL, at: 1_800_000_000_000 }, "ok"],
  ["clips.create", { channel: CHANNEL, at: 1.5 }, "bad_args"],
  ["clips.create", { channel: CHANNEL, at: 1_800_000_000_000.5 }, "bad_args"],
  ["clips.create", { channel: CHANNEL, at: "1800000000000" }, "bad_args"],
  ["clips.create", { channel: CHANNEL, at: 1000 }, "bad_args"],
  ["clips.create", { channel: CHANNEL, at: 5e12 }, "bad_args"],
  ["clips.create", { channel: CHANNEL }, "bad_args"],
  ["drops.inventory", undefined, "ok"],
  ["drops.inventory", { channel: CHANNEL }, "bad_args"],
  ["events.keep", undefined, "ok"],
  ["events.keep", { x: 1 }, "bad_args"],
  ["rewards.get", { channel: CHANNEL, extra: true }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: 500, title: "Hydrate!", prompt: "Drink \"water\"\nnow", input: null }, "ok"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: 0, title: "Hydrate!", prompt: null, input: null }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: 2.5, title: "Hydrate!", prompt: null, input: null }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: "500", title: "Hydrate!", prompt: null, input: null }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: 500, title: "", prompt: null, input: null }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: 500, title: "t".repeat(201), prompt: null, input: null }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: 500, title: "Hydrate!", prompt: 5, input: null }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-song", cost: 200, title: "Song request", prompt: null, input: "" }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-song", cost: 200, title: "Song request", prompt: null, input: "x".repeat(201) }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-song", cost: 200, title: "Song request", prompt: null, input: "\u{1F600}".repeat(200) }, "ok"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-song", cost: 200, title: "Song request", prompt: null, input: "\u{1F600}".repeat(201) }, "bad_args"],
  ["rewards.redeem", { channel: CHANNEL, rewardId: "rw-hydrate", cost: 500, title: "Hydrate!", prompt: null }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: ["av1", "h265", "h264"] }, "ok"],
  ["hq.master", { channel: CHANNEL, codecs: ["h264", "av1"] }, "ok"],
  ["hq.master", { channel: CHANNEL, codecs: ["h264"] }, "ok"],
  ["hq.master", { channel: CHANNEL, codecs: ["h265"] }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: ["h264", "h264"] }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: ["vp9", "h264"] }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: ["av1", "h265", "h264", "h264"] }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: [] }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: "av1,h265,h264" }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: [{ toString: "h264" }] }, "bad_args"],
  ["hq.master", { channel: CHANNEL }, "bad_args"],
  ["hq.master", { channel: "Streamer", codecs: ["h264"] }, "bad_args"],
  ["hq.master", { channel: CHANNEL, codecs: ["h264"], url: "https://usher.ttvnw.net/" }, "bad_args"],
  ["hq.playlist", { id: "Hq0123456789abcdefghij" }, "ok"],
  ["hq.playlist", { id: "Hq0123456789abcdefghi" }, "bad_args"],
  ["hq.playlist", { id: "Hq0123456789abcdefghi-" }, "bad_args"],
  ["hq.playlist", { id: 12 }, "bad_args"],
  ["hq.playlist", { id: "Hq0123456789abcdefghij", channel: CHANNEL }, "bad_args"],
  ["hq.playlist", { url: HQ_HOST + "HQ1440secret.m3u8" }, "bad_args"]
];
// Variante connue de l'arrière-plan pour les cas « ok » de hq.playlist.
const HQ_TEST_ID = "Hq0123456789abcdefghij";
async function hqKnown(clock) {
  return { hq: { [HQ_TEST_ID]: { url: HQ_HOST + "HQ1440secret.m3u8", fp: await fingerprintOf(AUTH_TOKEN), channel: CHANNEL, at: clock.now } } };
}

const REDEEM = { channel: CHANNEL, rewardId: "rw-hydrate", cost: 500, title: "Hydrate!", prompt: "Drink \"water\"\nnow", input: null };

test("bornes des arguments : bad_args avant toute requête", async () => {
  const h = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: true } } });
  for (const [op, args, expected] of ARG_CASES) {
    if (expected !== "bad_args") continue;
    const res = await h.deliver({ tuConnect: 1, kind: "op", id: "b", op, args, activation: true }, h.siteSender());
    assert.equal(code(res), "bad_args", op + " " + JSON.stringify(args));
  }
  for (const id of ["", "x".repeat(65), 12, null]) {
    const res = await h.deliver({ tuConnect: 1, kind: "op", id, op: "hello", args: {} }, h.siteSender());
    assert.equal(code(res), "bad_args", "id " + JSON.stringify(id));
  }
  assert.equal(h.tw.log.length, 0);
});

test("bornes acceptées : 1 et 250 000 points passent la validation", async () => {
  const h = loadBackground();
  h.tw.prediction = { id: "ev-1", title: "Win?", outcomes: [{ id: "o-blue", title: "Yes", color: "BLUE", totalPoints: 0, totalUsers: 0 }, { id: "o-pink", title: "No", color: "PINK", totalPoints: 0, totalUsers: 0 }] };
  const big = await h.spend("predictions.bet", { channel: CHANNEL, eventId: "ev-1", outcomeId: "o-blue", points: 250000 });
  assert.deepEqual(big.error, { code: "bad_args", message: "points" }, "250 000 accepté par la validation, refusé par le solde");
  h.clock.now += 3000;
  const one = await h.spend("predictions.bet", { channel: CHANNEL, eventId: "ev-1", outcomeId: "o-blue", points: 1 });
  assert.equal(code(one), "ok");
});

// --- Réglages et vrai clic ------------------------------------------------------------------

test("connexion au site coupée : hello et status seulement, rien d'autre", async () => {
  const h = loadBackground({ local: { settings: { siteEnabled: false, autoClaim: true, allowSpend: true } } });
  assert.deepEqual((await h.op("hello", {})).data.enabled, false);
  assert.deepEqual(await h.op("status", {}), { ok: true, data: { enabled: false, session: null, settings: { autoClaim: true, allowSpend: true } } });
  for (const [op, args] of [["points.get", { channel: CHANNEL }], ["watch.beat", { channel: CHANNEL }], ["raid.join", { channel: CHANNEL, raidId: "abc-123" }], ["polls.get", { channel: CHANNEL }]]) {
    assert.equal(code(await h.op(op, args)), "disabled", op);
  }
  assert.equal(code(await h.spend("polls.vote", { channel: CHANNEL, pollId: "p1", choiceId: "c1", withPoints: false })), "disabled");
  assert.equal(h.tw.log.length, 0);
});

test("dépense sans vrai clic ou réglage coupé : refusée, sans requête", async () => {
  const h = loadBackground();
  const bet = { channel: CHANNEL, eventId: "ev-1", outcomeId: "o-blue", points: 10 };
  const vote = { channel: CHANNEL, pollId: "p1", choiceId: "c1", withPoints: false };
  assert.equal(code(await h.op("predictions.bet", bet)), "needs_activation");
  assert.equal(code(await h.op("polls.vote", vote)), "needs_activation");
  assert.equal(code(await h.op("polls.vote", vote, { activation: "yes" })), "needs_activation");
  const off = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: false } } });
  assert.equal(code(await off.spend("predictions.bet", bet)), "spend_disabled");
  assert.equal(code(await off.spend("polls.vote", { ...vote, withPoints: true })), "spend_disabled");
  assert.equal(h.tw.log.length + off.tw.log.length, 0);
});

// --- Limites de débit -------------------------------------------------------------------------

test("60 demandes par minute, tout confondu", async () => {
  const h = loadBackground();
  for (let i = 0; i < 60; i++) assert.equal(code(await h.op("hello", {})), "ok", "demande " + (i + 1));
  assert.equal(code(await h.op("hello", {})), "rate_limited");
  assert.equal(code(await h.op("nope", {})), "rate_limited", "même une demande invalide compte");
  h.clock.now += 60001;
  assert.equal(code(await h.op("hello", {})), "ok");
});

test("lectures : une requête Twitch par 3 s et par chaîne, sinon le cache", async () => {
  const h = loadBackground();
  const isPoints = (b) => !Array.isArray(b) && b.query.includes("communityPoints { balance");
  assert.equal(code(await h.op("points.get", { channel: CHANNEL })), "ok");
  assert.equal(code(await h.op("points.get", { channel: CHANNEL })), "ok");
  assert.equal(h.gqlCount(isPoints), 1, "deuxième lecture servie par le cache");
  h.clock.now += 3001;
  await h.op("points.get", { channel: CHANNEL });
  assert.equal(h.gqlCount(isPoints), 2);
  const st1 = await h.op("status", {});
  await h.op("status", {});
  assert.equal(h.tw.log.filter((r) => r.url.includes("oauth2/validate")).length, 1);
  assert.deepEqual(st1.data.session, { login: "viewer_one", userId: "99887766" });
});

test("watch.beat : 1 par 50 s et par chaîne, même après un redémarrage de l'arrière-plan", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  assert.equal(code(await h.op("watch.beat", { channel: CHANNEL })), "ok");
  h.clock.now += 49000;
  assert.equal(code(await h.op("watch.beat", { channel: CHANNEL })), "rate_limited");
  // Service worker arrêté puis relancé : storage.session garde la limite.
  const again = loadBackground({ tw: h.tw, clock: h.clock, session: h.session, local: h.local, tabs: [liveTab()] });
  assert.equal(code(await again.op("watch.beat", { channel: CHANNEL })), "rate_limited");
  h.clock.now += 1001;
  assert.equal(code(await again.op("watch.beat", { channel: CHANNEL })), "ok");
});

test("points.claim : 1 par 10 s ; dépenses : 1 par 3 s", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "rate_limited");
  h.clock.now += 10001;
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "no_claim");

  h.tw.prediction = { id: "ev-1", title: "Win?", outcomes: [{ id: "o-blue", title: "Yes", color: "BLUE", totalPoints: 0, totalUsers: 0 }] };
  const bet = { channel: CHANNEL, eventId: "ev-1", outcomeId: "o-blue", points: 10 };
  assert.equal(code(await h.spend("predictions.bet", bet)), "ok");
  assert.equal(code(await h.spend("predictions.bet", bet)), "rate_limited");
  h.clock.now += 3001;
  assert.equal(code(await h.spend("predictions.bet", bet)), "ok");
});

test("raid.join : réponse gardée par raid, 1 par 30 s et par chaîne", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const first = await h.op("raid.join", { channel: CHANNEL, raidId: "1a2b-3c4d" });
  assert.deepEqual(first, { ok: true, data: { joined: true } });
  assert.deepEqual(h.tw.lastRaid, { how: "persisted", input: { raidID: "1a2b-3c4d" } });
  const before = h.tw.log.length;
  h.clock.now += 1000;
  assert.deepEqual(await h.op("raid.join", { channel: CHANNEL, raidId: "1a2b-3c4d" }), first, "même raid : réponse en cache");
  assert.equal(h.tw.log.length, before, "sans nouvelle requête");
  assert.equal(code(await h.op("raid.join", { channel: CHANNEL, raidId: "ffff-0000" })), "rate_limited");
  assert.equal(code(await h.op("raid.join", { channel: "other_channel", raidId: "eeee-1111" })), "ok", "autre chaîne");
  h.clock.now += 30001;
  assert.equal(code(await h.op("raid.join", { channel: CHANNEL, raidId: "ffff-0000" })), "ok");
});

test("raid.join : repli sur la mutation en clair si le hash est inconnu", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.raidPQNF = true;
  assert.deepEqual(await h.op("raid.join", { channel: CHANNEL, raidId: "abcd-1234" }), { ok: true, data: { joined: true } });
  assert.deepEqual(h.tw.lastRaid, { how: "raw", input: { raidID: "abcd-1234" } });
});

// --- Opérations (Twitch simulé) ------------------------------------------------------------------

test("points.get : solde, coffre, nom, icône, série ; en-têtes des requêtes", async () => {
  const h = loadBackground();
  const res = await h.op("points.get", { channel: CHANNEL });
  assert.deepEqual(res, { ok: true, data: {
    channelId: CHANNEL_ID, balance: 1000, claimAvailable: true, pointsName: "Gems",
    pointsIconUrl: "https://static-cdn.jtvnw.net/channel-points-icons/123/2x.png", watchStreak: 7
  } });
  for (const r of h.tw.log.filter((x) => x.url.includes("gql.twitch.tv"))) {
    assert.equal(r.init.headers["X-Device-Id"], UNIQUE_ID);
    assert.equal(r.init.headers["Content-Type"], "text/plain;charset=UTF-8");
    assert.equal(r.init.headers["Client-Integrity"], undefined, "pas de jeton d'intégrité pour une lecture");
  }
  h.tw.streaks = [];
  h.clock.now += 61000;
  assert.equal((await h.op("points.get", { channel: CHANNEL })).data.watchStreak, 0, "absente de la liste : 0, comme l'app");
});

test("points.claim : jeton obtenu dans l'onglet twitch.tv ouvert, puis réutilisé", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  assert.deepEqual(await h.op("points.claim", { channel: CHANNEL }), { ok: true, data: { claimed: 50, balance: 1050 } });
  assert.equal(h.tabLog.scripts.length, 1);
  assert.equal(h.tabLog.scripts[0].tabId, 7, "onglet déjà ouvert");
  assert.equal(h.tabLog.created.length, 0, "aucun onglet ouvert");
  assert.ok(h.session.integrity && h.session.integrity.token === h.tw.minted[0], "jeton gardé dans storage.session");
  h.tw.claimId = "c-second";
  h.clock.now += 10001;
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
  assert.equal(h.tabLog.scripts.length, 1, "jeton réutilisé, pas de nouvelle obtention");
  assertNoLeaks(h, "claim");
});

test("intégrité refusée : jeton oublié, nouvelle obtention, un seul nouvel essai", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.integrityFailNext = 1;
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
  assert.equal(h.tabLog.scripts.length, 2, "deux obtentions : la première refusée");
  h.tw.claimId = "c-again";
  h.tw.integrityFailNext = 5;
  h.clock.now += 10001;
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "integrity");
  assert.equal(h.tabLog.scripts.length, 3, "jeton gardé refusé, une nouvelle obtention, un seul nouvel essai");
  const claims = h.gqlCount((b) => Array.isArray(b) && b[0].operationName === "ClaimCommunityPoints");
  assert.equal(claims, 4);
});

test("une seule obtention à la fois", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.prediction = { id: "ev-1", title: "Win?", outcomes: [{ id: "o-blue", title: "Yes", color: "BLUE", totalPoints: 0, totalUsers: 0 }] };
  const [a, b] = await Promise.all([
    h.op("points.claim", { channel: CHANNEL }),
    h.spend("predictions.bet", { channel: CHANNEL, eventId: "ev-1", outcomeId: "o-blue", points: 10 })
  ]);
  assert.equal(code(a), "ok");
  assert.equal(code(b), "ok");
  assert.equal(h.tabLog.scripts.length, 1);
});

test("sans onglet twitch.tv : onglet inactif et coupé sur /directory, refermé", async () => {
  const h = loadBackground();
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
  assert.deepEqual(h.tabLog.created, [{ url: "https://www.twitch.tv/directory?tu=0", active: false, windowId: 1 }]);
  assert.ok(h.tabLog.updated.some((u) => u.muted === true), "onglet coupé");
  assert.equal(h.tabLog.removed.length, 1, "onglet refermé");
  assert.equal(h.tabs.size, 0);
  assert.equal(h.session.mintTab, undefined, "plus d'onglet temporaire noté");
});

test("jamais de session injectée en navigation privée ni dans un autre conteneur", async () => {
  // Dernière fenêtre active privée : l'onglet temporaire va dans la fenêtre normale.
  const h = loadBackground({ windows: [
    { id: 3, type: "normal", focused: true, incognito: true },
    { id: 4, type: "normal", focused: false, incognito: false }
  ] });
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
  assert.deepEqual(h.tabLog.created.map((c) => c.windowId), [4]);
  // Que des fenêtres privées : aucun onglet, integrity.
  const p = loadBackground({ windows: [{ id: 3, type: "normal", focused: true, incognito: true }] });
  assert.equal(code(await p.op("points.claim", { channel: CHANNEL })), "integrity");
  assert.equal(p.tabLog.created.length + p.tabLog.scripts.length, 0);
  // Firefox : onglet twitch.tv d'un autre conteneur ignoré, celui par défaut pris.
  const c = loadBackground({ tabs: [{ ...liveTab(), cookieStoreId: "firefox-container-1" }, { ...liveTab(), id: 8, cookieStoreId: "firefox-default" }] });
  assert.equal(code(await c.op("points.claim", { channel: CHANNEL })), "ok");
  assert.deepEqual(c.tabLog.scripts.map((s) => s.tabId), [8]);
});

test("repli sur l'accueil quand /directory ne donne pas de jeton", async () => {
  const h = loadBackground();
  h.tw.mintFailNext = 2; // deux essais sur /directory
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
  assert.deepEqual(h.tabLog.created.map((c) => c.url), ["https://www.twitch.tv/directory?tu=0", "https://www.twitch.tv/?tu=0"]);
  assert.equal(h.tabs.size, 0, "les deux onglets refermés");
});

test("« Ouvrir twitch.tv sur TwitchUnblock » allumé : l'onglet du jeton reste sur Twitch (?tu=0)", async () => {
  const h = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: true, openOnSite: true } } });
  await ticks(5);
  assert.equal(h.tabLog.registered.length, 1, "redirect.js enregistré");
  assert.equal(redirectOf("https://www.twitch.tv/directory"), SITE + "/directory", "sans ?tu=0, l'onglet partirait sur le site");
  // Parti sur le site, l'onglet n'est jamais prêt : l'obtention attendrait
  // sans fin (minuteries longues figées ici), d'où la limite de 3 s.
  let timer = 0;
  const res = await Promise.race([h.op("points.claim", { channel: CHANNEL }), new Promise((r) => { timer = setTimeout(() => r(null), 3000); })]);
  clearTimeout(timer);
  assert.ok(res, "obtention bloquée : l'onglet du jeton est parti sur le site");
  assert.equal(code(res), "ok");
  assert.deepEqual(h.tabLog.created.map((c) => c.url), ["https://www.twitch.tv/directory?tu=0"]);
  assert.equal(h.tabs.size, 0, "onglet refermé");
});

test("obtention impossible : integrity, puis pas de nouvel onglet avant 30 s", async () => {
  const h = loadBackground();
  h.tw.mintFailNext = 100;
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "integrity");
  const opened = h.tabLog.created.length;
  h.clock.now += 10001;
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "integrity");
  assert.equal(h.tabLog.created.length, opened, "attente après un échec");
  h.clock.now += 30001;
  h.tw.mintFailNext = 0;
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
});

test("onglet temporaire laissé ouvert par un arrêt : refermé au redémarrage", async () => {
  const session = { mintTab: { id: 77, at: 1 } };
  const h = loadBackground({ session, tabs: [{ id: 77, url: "https://www.twitch.tv/directory", status: "complete", active: false }] });
  await ticks(5);
  assert.deepEqual(h.tabLog.removed, [77]);
  assert.equal(h.session.mintTab, undefined);
});

test("watch.beat : présence « minute-watched » comme l'app, coffre automatique", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  assert.deepEqual(await h.op("watch.beat", { channel: CHANNEL }), { ok: true, data: { live: true, balance: 1050, claimed: 50 } });
  assert.equal(h.tw.spadePosts.length, 1);
  const body = h.tw.spadePosts[0];
  assert.match(body, /^data=/);
  const payload = JSON.parse(Buffer.from(decodeURIComponent(body.slice(5)), "base64").toString("utf8"));
  assert.deepEqual(payload, [{ event: "minute-watched", properties: {
    channel_id: CHANNEL_ID, broadcast_id: "4242424242", channel: CHANNEL, user_id: 99887766, player: "site", live: true
  } }]);
  const spade = h.tw.log.find((r) => r.url === SPADE);
  assert.equal(spade.init.headers["Content-Type"], "application/x-www-form-urlencoded");
  assert.equal(spade.init.headers.Authorization, undefined, "rien de la session vers le spade");

  // Coffres automatiques coupés : présence, pas de réclamation.
  const off = loadBackground({ tabs: [liveTab()], local: { settings: { siteEnabled: true, autoClaim: false, allowSpend: true } } });
  assert.deepEqual(await off.op("watch.beat", { channel: CHANNEL }), { ok: true, data: { live: true, balance: 1000, claimed: null } });
  assert.equal(off.tabLog.scripts.length, 0);
});

test("watch.beat hors ligne : live false, rien vers le spade", async () => {
  const h = loadBackground();
  h.tw.live = false;
  assert.deepEqual(await h.op("watch.beat", { channel: CHANNEL }), { ok: true, data: { live: false, balance: 1000, claimed: null } });
  assert.equal(h.tw.spadePosts.length, 0);
});

test("prédictions : lecture, pari vérifié, ton pari, issue gagnante", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.prediction = { id: "ev-9", title: "Boss?", outcomes: [
    { id: "o-blue", title: "Yes", color: "BLUE", totalPoints: 500, totalUsers: 3, topPredictors: [] },
    { id: "o-pink", title: "No", color: "PINK", totalPoints: 200, totalUsers: 1 }
  ] };
  const got = await h.op("predictions.get", { channel: CHANNEL });
  assert.deepEqual(got.data, { balance: 1000, event: {
    id: "ev-9", title: "Boss?", status: "ACTIVE", createdAt: "2026-10-20T18:00:00Z", windowSeconds: 120, winningOutcomeId: null,
    outcomes: [
      { id: "o-blue", title: "Yes", color: "BLUE", totalPoints: 500, totalUsers: 3 },
      { id: "o-pink", title: "No", color: "PINK", totalPoints: 200, totalUsers: 1 }
    ],
    self: null
  } });
  const bet = (over) => h.spend("predictions.bet", { channel: CHANNEL, eventId: "ev-9", outcomeId: "o-blue", points: 100, ...over });
  assert.deepEqual((await bet({ eventId: "ev-other" })).error, { code: "bad_args", message: "eventId" });
  h.clock.now += 3001;
  assert.deepEqual((await bet({ outcomeId: "o-green" })).error, { code: "bad_args", message: "outcomeId" });
  h.clock.now += 3001;
  assert.deepEqual((await bet({ points: 1001 })).error, { code: "bad_args", message: "points" });
  h.clock.now += 3001;
  assert.deepEqual(await bet({}), { ok: true, data: { balance: 900, self: { outcomeId: "o-blue", points: 100 } } });
  assert.equal(h.tw.lastBet.points, 100);
  h.clock.now += 3001;
  assert.deepEqual((await bet({ outcomeId: "o-pink" })).error, { code: "bad_args", message: "other_outcome" });
  h.clock.now += 3001;
  assert.deepEqual((await bet({ points: 50 })).data.self, { outcomeId: "o-blue", points: 150 }, "on peut rajouter sur la même issue");
  h.clock.now += 3001;
  assert.deepEqual((await h.op("predictions.get", { channel: CHANNEL })).data.event.self, { outcomeId: "o-blue", points: 150 });

  h.tw.predictionLocked = true;
  h.clock.now += 3001;
  assert.equal((await h.op("predictions.get", { channel: CHANNEL })).data.event.status, "LOCKED");
  assert.deepEqual((await bet({})).error, { code: "bad_args", message: "not_active" });

  // Terminée : sortie des listes, issue gagnante dans les prédictions résolues.
  h.tw.prediction = null;
  h.tw.resolved = [{ id: "ev-9", winningOutcome: { id: "o-blue" } }];
  h.clock.now += 3001;
  const ended = (await h.op("predictions.get", { channel: CHANNEL })).data.event;
  assert.equal(ended.status, "RESOLVED");
  assert.equal(ended.winningOutcomeId, "o-blue");
  assert.deepEqual(ended.self, { outcomeId: "o-blue", points: 150 });
  h.clock.now += 180001;
  assert.equal((await h.op("predictions.get", { channel: CHANNEL })).data.event, null, "plus donnée après 3 min");
  assertNoLeaks(h, "prédictions");
});

test("sondages : lecture, vote gratuit, vote avec des points", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.poll = {
    id: "poll-1", title: "Next game?", status: "ACTIVE", startedAt: "2026-10-20T18:00:00Z", durationSeconds: 120,
    choices: [{ id: "ch-a", title: "A", votes: { total: 3 } }, { id: "ch-b", title: "B", totalVoters: 2 }],
    settings: { communityPointsVotes: { isEnabled: true, cost: 100 }, multichoice: { isEnabled: false } }
  };
  const got = await h.op("polls.get", { channel: CHANNEL });
  assert.deepEqual(got.data.poll, {
    id: "poll-1", title: "Next game?", status: "ACTIVE", startedAt: "2026-10-20T18:00:00Z", durationSeconds: 120, totalVotes: 5,
    choices: [{ id: "ch-a", title: "A", votes: 3 }, { id: "ch-b", title: "B", votes: 2 }],
    pointsVoting: { enabled: true, cost: 100 }, self: null
  });
  assert.deepEqual((await h.spend("polls.vote", { channel: CHANNEL, pollId: "poll-1", choiceId: "ch-z", withPoints: false })).error, { code: "bad_args", message: "choiceId" });
  h.clock.now += 3001;
  const voted = await h.spend("polls.vote", { channel: CHANNEL, pollId: "poll-1", choiceId: "ch-a", withPoints: false });
  assert.equal(code(voted), "ok");
  assert.deepEqual(voted.data.poll.self, { choiceIds: ["ch-a"], votes: 1 });
  assert.deepEqual({ ...h.tw.lastVote, voteID: "x" }, { pollID: "poll-1", choiceID: "ch-a", userID: "99887766", voteID: "x", tokens: null });
  h.clock.now += 3001;
  const paid = await h.spend("polls.vote", { channel: CHANNEL, pollId: "poll-1", choiceId: "ch-a", withPoints: true });
  assert.equal(code(paid), "ok");
  assert.deepEqual(h.tw.lastVote.tokens, { bits: 0, channelPoints: 100 });
  assert.deepEqual(paid.data.poll.self, { choiceIds: ["ch-a"], votes: 2 });
  h.tw.poll.settings = {};
  h.clock.now += 3001;
  assert.deepEqual((await h.spend("polls.vote", { channel: CHANNEL, pollId: "poll-1", choiceId: "ch-a", withPoints: true })).error, { code: "bad_args", message: "withPoints" });
  h.tw.poll.status = "COMPLETED";
  h.clock.now += 3001;
  assert.deepEqual((await h.spend("polls.vote", { channel: CHANNEL, pollId: "poll-1", choiceId: "ch-a", withPoints: false })).error, { code: "bad_args", message: "not_active" });
  // Sans état chez Twitch : ACTIVE comme l'app, jamais null (hors protocole, le site rejetterait le sondage).
  delete h.tw.poll.status;
  h.clock.now += 3001;
  assert.equal((await h.op("polls.get", { channel: CHANNEL })).data.poll.status, "ACTIVE");
  h.tw.poll.status = "moderated";
  h.clock.now += 3001;
  assert.equal((await h.op("polls.get", { channel: CHANNEL })).data.poll.status, "TERMINATED");
});

test("sans session twitch.tv : no_session ; session refusée : no_session", async () => {
  const h = loadBackground({ cookies: { "auth-token": "" } });
  assert.equal(code(await h.op("points.get", { channel: CHANNEL })), "no_session");
  assert.deepEqual((await h.op("status", {})).data.session, null);
  assert.equal(h.tw.log.length, 0);
  const g = loadBackground();
  g.tw.loggedIn = false;
  assert.equal(code(await g.op("points.get", { channel: CHANNEL })), "no_session");
  assert.equal(code(await g.op("raid.join", { channel: CHANNEL, raidId: "aaaa-1" })), "no_session");
});

// --- Aucun jeton qui sort ------------------------------------------------------------------------

test("aucun jeton dans les réponses, les journaux, les erreurs ni storage.local", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.prediction = { id: "ev-1", title: "Win?", outcomes: [{ id: "o-blue", title: "Yes", color: "BLUE", totalPoints: 0, totalUsers: 0 }] };
  h.tw.poll = { id: "poll-1", title: "Q", status: "ACTIVE", choices: [{ id: "ch-a", title: "A", votes: { total: 0 } }], settings: {} };
  const calls = [
    ["hello", {}], ["status", {}], ["points.get", { channel: CHANNEL }], ["points.claim", { channel: CHANNEL }],
    ["watch.beat", { channel: CHANNEL }], ["predictions.get", { channel: CHANNEL }], ["polls.get", { channel: CHANNEL }],
    ["raid.join", { channel: CHANNEL, raidId: "aaaa-1" }]
  ];
  for (const [op, args] of calls) {
    await h.op(op, args);
    h.clock.now += 11000;
  }
  await h.spend("predictions.bet", { channel: CHANNEL, eventId: "ev-1", outcomeId: "o-blue", points: 10 });
  h.clock.now += 3001;
  await h.spend("polls.vote", { channel: CHANNEL, pollId: "poll-1", choiceId: "ch-a", withPoints: false });
  // Twitch qui renverrait la session dans un message d'erreur : nettoyée.
  h.tw.gqlErrorText = "bad token " + AUTH_TOKEN + " for " + h.tw.minted[0];
  h.clock.now += 3001;
  const err = await h.op("points.get", { channel: CHANNEL });
  assert.equal(code(err), "twitch");
  assert.ok(h.tw.minted.length >= 1);
  await h.popup("state");
  await h.popup("diagnose");
  assertNoLeaks(h, "tout");
  assert.equal(h.consoleLines.length, 0, "rien dans le journal");
});

// --- Fenêtre de l'extension ---------------------------------------------------------------------------

test("fenêtre : état et diagnostic masqué", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const before = await h.popup("state");
  assert.deepEqual(before.session, { state: "ok", login: "viewer_one", userId: "99887766" });
  assert.equal(before.integrity, null);
  const diag = await h.popup("diagnose");
  assert.deepEqual(diag.session, { ok: true, login: "viewer_one", userId: "99887766", clientId: CLIENT_ID, token: { head: AUTH_TOKEN.slice(0, 4), len: AUTH_TOKEN.length } });
  assert.equal(diag.integrity.ok, true);
  assert.deepEqual(diag.integrity.token, { head: h.tw.minted[0].slice(0, 4), len: h.tw.minted[0].length });
  assert.deepEqual(diag.integrity.device, { head: UNIQUE_ID.slice(0, 4), len: UNIQUE_ID.length });
  assert.equal(diag.integrity.via, "tab");
  const after = await h.popup("state");
  assert.equal(after.integrity.until, h.clock.now + 16 * 3600000);
  assertNoLeaks(h, "fenêtre");
  const none = loadBackground({ cookies: { "auth-token": "" } });
  assert.deepEqual((await none.popup("diagnose")).session, { ok: false, code: "no_session" });
});

// --- Fonction injectée dans twitch.tv ---------------------------------------------------------------------

test("fonction injectée : POST /integrity avec la session, rien hors de www.twitch.tv", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  await h.op("points.claim", { channel: CHANNEL });
  const func = h.tabLog.scripts[0].func;
  const calls = [];
  const page = (hostname) => vm.createContext({
    location: { hostname },
    AbortController,
    setTimeout: () => 0,
    clearTimeout: () => {},
    fetch: async (url, init) => { calls.push({ url, init }); return { status: 200, json: async () => ({ token: "tok-123", expiration: 99 }) }; }
  });
  const run = (hostname) => vm.runInContext("(" + func.toString() + ")(" + JSON.stringify(CLIENT_ID) + ", 'auth', 'dev')", page(hostname));
  assert.deepEqual(clone(await run("www.twitch.tv")), { status: 200, token: "tok-123", expiration: 99 });
  assert.equal(calls[0].url, "https://gql.twitch.tv/integrity");
  assert.equal(calls[0].init.method, "POST");
  assert.deepEqual(clone(calls[0].init.headers), { "Client-ID": CLIENT_ID, "Authorization": "OAuth auth", "X-Device-Id": "dev" });
  assert.deepEqual(clone(await run("dashboard.twitch.tv")), { status: -1, token: "" });
  assert.equal(calls.length, 1);
});

// --- Drops -------------------------------------------------------------------------------------------------

test("drops.get : campagnes de la chaîne, progression, drop en cours, tableau de bord", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const res = await h.op("drops.get", { channel: CHANNEL });
  assert.equal(code(res), "ok");
  assert.equal(res.data.channelHasDrops, true);
  assert.deepEqual(res.data.campaigns, [{
    id: "camp-1", name: "Season drops", gameName: "Some Game", endsAt: "2026-10-30T00:00:00Z",
    drops: [
      { id: "drop-1a", name: "Cool hat", imageUrl: "https://static-cdn.jtvnw.net/drops/hat.png", requiredMinutes: 60, currentMinutes: 42, claimed: false, dropInstanceId: null },
      { id: "drop-1b", name: "Red cape", imageUrl: "https://static-cdn.jtvnw.net/drops/cape.png", requiredMinutes: 30, currentMinutes: 30, claimed: false, dropInstanceId: "inst#drop-1b" }
    ]
  }], "camp-2 pas commencée : le tableau de bord demande un jeton d'intégrité, aucun n'est gardé");
  assert.equal(h.tabLog.scripts.length + h.tabLog.created.length, 0, "une lecture n'obtient jamais de jeton");

  // Jeton d'intégrité déjà gardé (après un coffre) : le tableau de bord donne camp-2.
  await h.op("points.claim", { channel: CHANNEL });
  h.clock.now += 600001;
  const again = await h.op("drops.get", { channel: CHANNEL });
  assert.deepEqual(again.data.campaigns.map((c) => c.id), ["camp-1", "camp-2"]);
  assert.deepEqual(again.data.campaigns[1].drops, [{
    id: "drop-2a", name: "Horse", imageUrl: "https://static-cdn.jtvnw.net/drops/horse.png", requiredMinutes: 120, currentMinutes: 0, claimed: false, dropInstanceId: null
  }]);

  h.tw.channelCampaigns = [];
  h.clock.now += 600001;
  assert.deepEqual((await h.op("drops.get", { channel: CHANNEL })).data, { channelHasDrops: false, campaigns: [] });
  assertNoLeaks(h, "drops.get");
});

test("drops.claim : jeton d'intégrité, statuts de Twitch", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  assert.deepEqual(await h.op("drops.claim", { dropInstanceId: "inst#drop-1b" }), { ok: true, data: { claimed: true } });
  assert.deepEqual(h.tw.dropClaims, ["inst#drop-1b"]);
  h.tw.dropClaimStatus = "DROP_INSTANCE_ALREADY_CLAIMED";
  h.clock.now += 5001;
  assert.deepEqual((await h.op("drops.claim", { dropInstanceId: "inst#drop-1b" })).data, { claimed: true });
  h.tw.dropClaimStatus = "UNKNOWN_FAILURE";
  h.clock.now += 5001;
  assert.deepEqual((await h.op("drops.claim", { dropInstanceId: "inst#x" })).error, { code: "twitch", message: "UNKNOWN_FAILURE" });
});

test("drops.claim : 1 par 5 s ; drops.pulse : 1 par 8 s et par chaîne", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  assert.equal(code(await h.op("drops.claim", { dropInstanceId: "inst#drop-1b" })), "ok");
  assert.equal(code(await h.op("drops.claim", { dropInstanceId: "inst#drop-1b" })), "rate_limited");
  h.clock.now += 5001;
  assert.equal(code(await h.op("drops.claim", { dropInstanceId: "inst#drop-1b" })), "ok");
  assert.equal(code(await h.op("drops.pulse", { channel: CHANNEL })), "ok");
  assert.equal(code(await h.op("drops.pulse", { channel: CHANNEL })), "rate_limited");
  assert.deepEqual(await h.op("drops.pulse", { channel: "other_channel" }), { ok: true, data: { active: false, claimed: [] } }, "autre chaîne, sans drops");
  h.clock.now += 8001;
  assert.equal(code(await h.op("drops.pulse", { channel: CHANNEL })), "ok");
});

test("drops.pulse : jeton de lecture du compte, plus basse qualité, HEAD des nouveaux segments", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const first = await h.op("drops.pulse", { channel: CHANNEL });
  assert.equal(code(first), "ok");
  assert.equal(first.data.active, true);
  assert.equal(h.tw.usherCalls, 1);
  assert.deepEqual(h.tw.heads, h.tw.segments, "chaque segment demandé une fois, en HEAD");
  assert.ok(!h.tw.log.some((r) => r.url.includes("SOURCEsecret")), "la plus basse qualité seulement");

  h.tw.segments = h.tw.segments.slice(1).concat(["https://video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/SEGsecret4.ts"]);
  h.clock.now += 8001;
  const second = await h.op("drops.pulse", { channel: CHANNEL });
  assert.equal(second.data.active, true);
  assert.equal(h.tw.usherCalls, 1, "playlist gardée d'un battement à l'autre");
  assert.equal(h.tw.heads.length, 4, "seulement le nouveau segment");
  assert.ok(h.tw.heads[3].endsWith("SEGsecret4.ts"));

  // Réclamation automatique : le drop réclamable, pas celui d'un compte de jeu à lier.
  assert.deepEqual(first.data.claimed.concat(second.data.claimed), ["Red cape"]);
  assert.deepEqual(h.tw.dropClaims, ["inst#drop-1b"]);
  assert.ok(h.session.dropPulse[CHANNEL].variant.includes("AUDIOsecret"), "adresse signée gardée dans storage.session");
  assertNoLeaks(h, "pulsation");
});

test("drops.pulse : jeton d'intégrité si Twitch en demande un, jeton anonyme refusé", async () => {
  const h = loadBackground({ tabs: [liveTab()], local: { settings: { siteEnabled: true, autoClaim: false, allowSpend: true } } });
  h.tw.patNeedsIntegrity = true;
  const res = await h.op("drops.pulse", { channel: CHANNEL });
  assert.deepEqual(res.data, { active: true, claimed: [] });
  assert.equal(h.tabLog.scripts.length, 1);
  assert.deepEqual(h.tw.dropClaims, [], "réclamation automatique coupée");

  const anon = loadBackground({ tabs: [liveTab()] });
  anon.tw.patValue = '{"channel":"streamer_one","user_id":null}';
  assert.equal((await anon.op("drops.pulse", { channel: CHANNEL })).data.active, false);
  assert.equal(anon.tw.usherCalls, 0, "jeton anonyme : rien demandé à usher");
});

test("drops.pulse : trois 404 de suite, le direct est fini", async () => {
  const h = loadBackground({ tabs: [liveTab()], local: { settings: { siteEnabled: true, autoClaim: false, allowSpend: true } } });
  assert.equal((await h.op("drops.pulse", { channel: CHANNEL })).data.active, true);
  h.tw.variantStatus = 404;
  for (let i = 0; i < 3; i++) {
    h.clock.now += 8001;
    assert.equal((await h.op("drops.pulse", { channel: CHANNEL })).data.active, false);
  }
  assert.equal(h.session.dropPulse[CHANNEL], undefined, "état de la pulsation oublié");
});

test("drops.pulse : variante sur playlist.ttvnw.net (hôte des playlists aujourd'hui)", async () => {
  const h = loadBackground({ tabs: [liveTab()], local: { settings: { siteEnabled: true, autoClaim: false, allowSpend: true } } });
  h.tw.audioVariant = "https://euw31.playlist.ttvnw.net/v1/playlist/AUDIOsecret.m3u8";
  assert.deepEqual((await h.op("drops.pulse", { channel: CHANNEL })).data, { active: true, claimed: [] });
  assert.deepEqual(h.tw.heads, h.tw.segments);
  assertNoLeaks(h, "pulsation playlist.ttvnw.net");
});

// --- Qualités supérieures (hq.master, hq.playlist) ------------------------------------------------------------

const HQ_ALL = ["av1", "h265", "h264"];

test("hq.master : jeton du compte, supported_codecs, variantes sans aucune adresse", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const res = await h.op("hq.master", { channel: CHANNEL, codecs: ["h264", "h265", "av1"] });
  assert.equal(code(res), "ok");
  // usher : jeton du compte, codecs dans l'ordre de l'app (le plus efficace d'abord).
  assert.equal(h.tw.hqUsher.length, 1);
  assert.equal(h.tw.hqUsher[0].supported_codecs, "av1,h265,h264");
  assert.equal(h.tw.hqUsher[0].fast_bread, "true");
  assert.equal(h.gqlCount((b) => !Array.isArray(b) && b.query.includes("streamPlaybackAccessToken")), 1);
  const ids = res.data.variants.map((v) => v.id);
  for (const id of ids) assert.match(id, /^[A-Za-z0-9]{22}$/);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(res.data.variants.map(({ id, ...v }) => v), [
    { name: "1440p60", source: true, width: 2560, height: 1440, fps: 60, bandwidth: 9500000, codecs: "hvc1.1.2.L150.90.0.0.0.0.0,mp4a.40.2" },
    { name: "1080p60", source: false, width: 1920, height: 1080, fps: 60, bandwidth: 6000000, codecs: "avc1.64002A,mp4a.40.2" },
    { name: "audio_only", source: false, width: 0, height: 0, fps: 0, bandwidth: 160000, codecs: "mp4a.40.2" }
  ], "720p (hôte inconnu) écartée ; ni IP ni données de séance");
  assert.deepEqual(Object.keys(res.data), ["variants", "account"]);
  assert.deepEqual(res.data.account, { adFree: false, subscriber: false }, "jeton sans hide_ads ni show_ads faux : des pubs");
  // Les adresses restent dans storage.session, liées à la session.
  const fp = await fingerprintOf(AUTH_TOKEN);
  assert.equal(h.session.hq[ids[0]].url, HQ_HOST + "HQ1440secret.m3u8");
  assert.equal(h.session.hq[ids[0]].fp, fp);
  assertNoLeaks(h, "hq.master");
});

test("hq.master : même réponse pendant 10 s, puis relue ; jeton anonyme, refus, hors ligne", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const a = await h.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL });
  h.clock.now += 9000;
  const b = await h.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL });
  assert.deepEqual(b, a, "même réponse, mêmes identifiants");
  assert.equal(h.tw.hqUsher.length, 1);
  await h.op("hq.master", { channel: CHANNEL, codecs: ["h264"] });
  assert.equal(h.tw.hqUsher.length, 2, "autres codecs : autre liste");
  assert.equal(h.tw.hqUsher[1].supported_codecs, "h264");
  h.clock.now += 1001;
  const c = await h.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL });
  assert.equal(h.tw.hqUsher.length, 3);
  assert.notEqual(c.data.variants[0].id, a.data.variants[0].id, "nouveaux identifiants");
  assert.ok(h.session.hq[a.data.variants[0].id], "les anciens restent valables (lecture en cours)");

  const anon = loadBackground({ tabs: [liveTab()] });
  anon.tw.patValue = '{"channel":"streamer_one","user_id":null}';
  assert.deepEqual((await anon.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL })).error, { code: "twitch", message: "playback_token" });
  assert.equal(anon.tw.usherCalls, 0, "jeton anonyme : rien demandé à usher (plafonné à 1080p)");

  const geo = loadBackground({ tabs: [liveTab()] });
  geo.tw.patValue = '{"authorization":{"forbidden":true,"reason":"GEOBLOCK"},"channel":"streamer_one","user_id":99887766}';
  assert.deepEqual((await geo.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL })).error, { code: "twitch", message: "forbidden" });
  assert.equal(geo.tw.usherCalls, 0);

  const off = loadBackground({ tabs: [liveTab()] });
  off.tw.hqMasterStatus = 404;
  assert.equal(code(await off.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL })), "offline");
  off.tw.hqMasterStatus = 403;
  off.clock.now += 10001;
  assert.deepEqual((await off.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL })).error, { code: "twitch", message: "http_403" });

  const none = loadBackground({ cookies: { "auth-token": "" } });
  assert.equal(code(await none.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL })), "no_session");
  assert.equal(none.tw.log.length, 0);
  for (const x of [h, anon, geo, off]) assertNoLeaks(x, "hq.master erreurs");
});

test("hq.playlist : playlist réécrite, segments du CDN seulement", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const master = await h.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL });
  const id = master.data.variants[0].id;
  const res = await h.op("hq.playlist", { id });
  assert.equal(code(res), "ok");
  assert.deepEqual(Object.keys(res.data), ["playlist"]);
  assert.equal(res.data.playlist, HQ_PLAYLIST_CLEAN);
  assert.equal(h.tw.hqPlaylistCalls, 1);
  assertNoLeaks(h, "hq.playlist");
  // La page ne peut pas faire lire une autre adresse : seul l'identifiant passe.
  const page = loadContent({ sendMessage: (m) => h.deliver(m, h.siteSender()) });
  await ticks(5);
  const viaPage = await page.reply(page.request("hq.playlist", { id }));
  assert.equal(viaPage.data.playlist, HQ_PLAYLIST_CLEAN);
  for (const p of page.posted) assertNoSecret(p.data, "message posté à la page", h.tw);
});

test("hq.playlist : adresses relatives jamais résolues contre celle de la variante", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  // Variante dont la partie signée est un dossier : résolue contre elle,
  // « seg1.mp4 » aurait donné …/v1/HQDIRsecret/seg1.mp4 à la page.
  h.tw.hqMaster = HQ_MASTER.replace(HQ_HOST + "HQ1440secret.m3u8", HQ_WEAVER + "index.m3u8");
  h.tw.hqPlaylist = [
    "#EXTM3U",
    "#EXT-X-TARGETDURATION:6",
    "#EXT-X-MEDIA-SEQUENCE:7",
    '#EXT-X-MAP:URI="' + HQ_SEG + 'INIThq.mp4"',
    "#EXTINF:2.000,live",
    "seg1.mp4",
    "#EXTINF:2.000,live",
    "../seg2.mp4",
    "#EXTINF:2.000,live",
    "//video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/SEGhq3.mp4",
    "#EXTINF:2.000,live",
    HQ_SEG + "SEGhq4.mp4",
    "#EXT-X-TWITCH-PREFETCH:seg5.mp4",
    ""
  ].join("\n");
  const master = await h.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL });
  const id = master.data.variants[0].id;
  assert.equal(h.session.hq[id].url, HQ_WEAVER + "index.m3u8");
  const res = await h.op("hq.playlist", { id });
  assert.equal(res.data.playlist, [
    "#EXTM3U",
    "#EXT-X-TARGETDURATION:6",
    "#EXT-X-MEDIA-SEQUENCE:7",
    '#EXT-X-MAP:URI="' + HQ_SEG + 'INIThq.mp4"',
    "#EXTINF:2.000,live",
    "#EXT-X-GAP",
    "https://gap.invalid/1.ts",
    "#EXTINF:2.000,live",
    "#EXT-X-GAP",
    "https://gap.invalid/2.ts",
    "#EXTINF:2.000,live",
    "#EXT-X-GAP",
    "https://gap.invalid/3.ts",
    "#EXTINF:2.000,live",
    HQ_SEG + "SEGhq4.mp4",
    ""
  ].join("\n"));
  // Fichier d'initialisation relatif : toute la playlist est refusée.
  h.tw.hqPlaylist = '#EXTM3U\n#EXT-X-MAP:URI="init.mp4"\n#EXTINF:2.000,live\n' + HQ_SEG + "SEGhq1.mp4\n";
  h.clock.now += 1001;
  assert.deepEqual((await h.op("hq.playlist", { id })).error, { code: "twitch", message: "bad_response" });
  assertNoLeaks(h, "hq.playlist relatives");
});

test("hq.playlist : identifiant inconnu, ancien ou d'un autre compte ; erreurs de Twitch", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const master = await h.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL });
  const id = master.data.variants[0].id;
  assert.deepEqual((await h.op("hq.playlist", { id: "Zz0123456789abcdefghij" })).error, { code: "bad_args", message: "expired" });
  // Autre compte connecté à twitch.tv : les variantes du premier ne servent plus.
  const other = loadBackground({ tw: h.tw, clock: h.clock, session: h.session, local: h.local, cookies: { "auth-token": "zq7othersession0123456789ab" } });
  assert.deepEqual((await other.op("hq.playlist", { id })).error, { code: "bad_args", message: "expired" });
  // Erreurs de Twitch.
  h.tw.hqVariantStatus = 404;
  h.clock.now += 1001;
  assert.equal(code(await h.op("hq.playlist", { id })), "offline");
  h.tw.hqVariantStatus = 403;
  h.clock.now += 1001;
  assert.deepEqual((await h.op("hq.playlist", { id })).error, { code: "twitch", message: "http_403" });
  h.tw.hqVariantStatus = 200;
  h.clock.now += 1001;
  assert.equal(code(await h.op("hq.playlist", { id })), "ok");
  // Six heures plus tard : l'adresse n'est plus donnée.
  h.clock.now += 6 * 3600000;
  assert.deepEqual((await h.op("hq.playlist", { id })).error, { code: "bad_args", message: "expired" });
  assertNoLeaks(h, "hq.playlist erreurs");
});

test("hq.playlist : une lecture Twitch par seconde, budget de 240 par minute à part", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const master = await h.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL });
  const id = master.data.variants[0].id;
  assert.equal(code(await h.op("hq.playlist", { id })), "ok");
  assert.equal(code(await h.op("hq.playlist", { id })), "ok");
  assert.equal(h.tw.hqPlaylistCalls, 1, "deuxième demande dans la seconde : la même playlist");
  h.clock.now += 1001;
  await h.op("hq.playlist", { id });
  assert.equal(h.tw.hqPlaylistCalls, 2);
  // Le site a épuisé ses 60 demandes de la minute : la lecture continue.
  h.clock.now += 61000;
  for (let i = 0; i < 60; i++) await h.op("hello", {});
  assert.equal(code(await h.op("hello", {})), "rate_limited");
  assert.equal(code(await h.op("hq.playlist", { id })), "ok", "budget à part");
  // ... mais pas sans limite.
  for (let i = 1; i < 240; i++) assert.equal(code(await h.op("hq.playlist", { id })), "ok", "demande " + (i + 1));
  assert.equal(code(await h.op("hq.playlist", { id })), "rate_limited");
  assert.equal(code(await h.op("points.get", { channel: CHANNEL })), "rate_limited", "le budget du site reste le sien");
  h.clock.now += 60001;
  assert.equal(code(await h.op("hq.playlist", { id })), "ok");
});

test("hq : connexion au site coupée, plus de session", async () => {
  const off = loadBackground({ local: { settings: { siteEnabled: false, autoClaim: true, allowSpend: true } } });
  assert.equal(code(await off.op("hq.master", { channel: CHANNEL, codecs: HQ_ALL })), "disabled");
  assert.equal(code(await off.op("hq.playlist", { id: HQ_TEST_ID })), "disabled");
  assert.equal(off.tw.log.length, 0);
  const none = loadBackground({ cookies: { "auth-token": "" }, session: await hqKnown({ now: 1_800_000_000_000 }) });
  assert.equal(code(await none.op("hq.playlist", { id: HQ_TEST_ID })), "no_session");
  assert.equal(none.tw.log.length, 0, "session partie : plus rien n'est lu");
});

// --- Récompenses de chaîne -------------------------------------------------------------------------------

test("rewards.get : récompenses, recharge, couleur, image, ordre par coût", async () => {
  const h = loadBackground();
  const until = new Date(h.clock.now + 60000).toISOString();
  h.tw.cooldowns = { "rw-cool": until };
  const res = await h.op("rewards.get", { channel: CHANNEL });
  assert.equal(res.data.balance, 1000);
  assert.deepEqual(res.data.rewards.map((r) => r.id), ["rw-off", "rw-stock", "rw-cool", "rw-paused", "rw-song", "rw-hydrate"]);
  const byId = Object.fromEntries(res.data.rewards.map((r) => [r.id, r]));
  assert.deepEqual(byId["rw-hydrate"], {
    id: "rw-hydrate", title: "Hydrate!", cost: 500, prompt: "Drink \"water\"\nnow", requiresInput: false, enabled: true,
    paused: false, inStock: true, cooldownEndsAt: null, color: "#9147FF",
    imageUrl: "https://static-cdn.jtvnw.net/custom-reward-images/default-2.png"
  });
  assert.equal(byId["rw-cool"].cooldownEndsAt, until);
  assert.equal(byId["rw-song"].color, "#00C389");
  assert.equal(byId["rw-song"].requiresInput, true);
  assert.equal(byId["rw-off"].enabled, false);
  assert.equal(byId["rw-off"].prompt, null);
  assert.equal(byId["rw-paused"].color, null);
});

test("rewards.get : récompenses automatiques gardées (0.7.4), prix par défaut, abonnement", async () => {
  const h = loadBackground();
  const res = await h.op("rewards.get", { channel: CHANNEL });
  assert.deepEqual(res.data.automatic, [
    { id: CHANNEL_ID + ":SEND_HIGHLIGHTED_MESSAGE", kind: "highlight", cost: 170, enabled: true, hiddenForSubs: false,
      color: "#FF6905", imageUrl: "https://static-cdn.jtvnw.net/automatic-reward-images/highlight-2.png" },
    { id: CHANNEL_ID + ":SINGLE_MESSAGE_BYPASS_SUB_MODE", kind: "subMode", cost: 300, enabled: true, hiddenForSubs: true,
      color: "#123ABC", imageUrl: "https://static-cdn.jtvnw.net/automatic-reward-images/subsonly-2.png" }
  ], "seuls ces deux types ; prix null = prix par défaut ; couleur de la chaîne avant celle de Twitch");
  assert.equal(res.data.subscriber, false);
  assert.equal(h.tw.subscribedReads, 1);
  // Mode abonnés coupé par la chaîne : abonnement pas lu.
  const h2 = loadBackground();
  h2.tw.automatic = h2.tw.automatic.map((r) => (r.type === "SINGLE_MESSAGE_BYPASS_SUB_MODE" ? { ...r, isEnabled: false } : r));
  const res2 = await h2.op("rewards.get", { channel: CHANNEL });
  assert.deepEqual(res2.data.automatic.map((r) => r.kind), ["highlight"]);
  assert.equal(res2.data.subscriber, null);
  assert.equal(h2.tw.subscribedReads, 0);
});

const MESSAGE = { channel: CHANNEL, rewardId: CHANNEL_ID + ":SEND_HIGHLIGHTED_MESSAGE", cost: 170, message: "Hello \"chat\" \u{1F600}" };

test("rewards.message est une dépense : vrai clic, réglage, message d'une ligne", async () => {
  const h = loadBackground();
  assert.equal(code(await h.op("rewards.message", MESSAGE)), "needs_activation");
  const off = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: false } } });
  assert.equal(code(await off.spend("rewards.message", MESSAGE)), "spend_disabled");
  assert.equal(h.tw.log.length + off.tw.log.length, 0);
  const bad = async (message) => code(await h.spend("rewards.message", { ...MESSAGE, message }));
  assert.equal(await bad(""), "bad_args");
  assert.equal(await bad(" hi"), "bad_args");
  assert.equal(await bad("hi\nthere"), "bad_args");
  assert.equal(await bad("x".repeat(501)), "bad_args");
  assert.equal(await bad("\u{1F600}".repeat(501)), "bad_args");
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: { balance: 1 } }) });
  await ticks(5);
  const before = page.sent.length;
  assert.equal((await page.reply(page.request("rewards.message", MESSAGE))).error.code, "needs_activation");
  assert.equal((await page.reply(page.request("rewards.message", { ...MESSAGE, message: "a\tb" }))).error.code, "bad_args");
  assert.equal(page.sent.length, before, "rien transmis sans clic ni avec un message refusé");
});

test("rewards.message : vérifications, mutations de Twitch, solde", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const send = (over) => {
    h.clock.now += 3001;
    return h.spend("rewards.message", { ...MESSAGE, ...over });
  };
  const why = (res) => res.error && res.error.code === "bad_args" ? res.error.message : code(res);
  assert.equal(why(await send({ rewardId: CHANNEL_ID + ":RANDOM_SUB_EMOTE_UNLOCK", cost: 380 })), "rewardId");
  assert.equal(why(await send({ rewardId: "rw-hydrate", cost: 500 })), "rewardId", "pas une récompense de la chaîne");
  assert.equal(why(await send({ cost: 171 })), "cost");
  h.tw.balance = 100;
  assert.equal(why(await send({})), "points");
  h.tw.balance = 1000;
  h.tw.subscribed = true;
  const sub = { rewardId: CHANNEL_ID + ":SINGLE_MESSAGE_BYPASS_SUB_MODE", cost: 300, message: "let me in" };
  assert.equal(why(await send(sub)), "not_enabled", "abonné : ses points ne servent à rien");
  h.tw.subscribed = false;
  assert.equal(h.tw.lastMessage, null, "rien envoyé à Twitch avant ces vérifications");

  assert.deepEqual(await send({}), { ok: true, data: { balance: 830 } });
  assert.equal(h.tw.lastMessage.replace(/transactionID: "[0-9a-f-]{36}"/, "transactionID: \"TX\""),
    "mutation { sendHighlightedChatMessage(input: { channelID: \"123456\", cost: 170, message: " + JSON.stringify(MESSAGE.message) +
    ", transactionID: \"TX\" }) { error { code } } }");
  h.tw.balance = 1000;
  h.clock.now += 600001;   // statut d'abonné relu
  assert.deepEqual(await send(sub), { ok: true, data: { balance: 700 } });
  assert.ok(h.tw.lastMessage.startsWith("mutation { sendChatMessageThroughSubscriberMode(input: { channelID: \"123456\", cost: 300, message: \"let me in\""));
  h.tw.messageError = "MESSAGE_REJECTED";
  assert.deepEqual((await send({})).error, { code: "twitch", message: "MESSAGE_REJECTED" });
  assertNoLeaks(h, "messages");
});

test("rewards.redeem est une dépense : vrai clic et réglage", async () => {
  const h = loadBackground();
  assert.equal(code(await h.op("rewards.redeem", REDEEM)), "needs_activation");
  const off = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: false } } });
  assert.equal(code(await off.spend("rewards.redeem", REDEEM)), "spend_disabled");
  assert.equal(h.tw.log.length + off.tw.log.length, 0);
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: { claimed: true } }) });
  await ticks(5);
  const before = page.sent.length;
  assert.equal((await page.reply(page.request("rewards.redeem", REDEEM))).error.code, "needs_activation");
  assert.equal(page.sent.length, before, "rien transmis sans clic");
  // Les drops ne sont pas des dépenses.
  assert.equal((await page.reply(page.request("drops.claim", { dropInstanceId: "inst#1" }))).ok, true);
});

test("rewards.redeem : vérifications, mutation de l'app, solde", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.cooldowns = { "rw-cool": new Date(h.clock.now + 600000).toISOString() };
  const redeem = (over) => {
    h.clock.now += 3001;
    return h.spend("rewards.redeem", { ...REDEEM, ...over });
  };
  const why = (res) => res.error && res.error.code === "bad_args" ? res.error.message : code(res);
  assert.equal(why(await redeem({ rewardId: "rw-nope" })), "rewardId");
  assert.equal(why(await redeem({ rewardId: "rw-off", cost: 50, title: "Off", prompt: null })), "not_enabled");
  assert.equal(why(await redeem({ rewardId: "rw-paused", cost: 100, title: "Paused", prompt: null })), "paused");
  assert.equal(why(await redeem({ rewardId: "rw-stock", cost: 60, title: "Gone", prompt: null })), "out_of_stock");
  assert.equal(why(await redeem({ rewardId: "rw-cool", cost: 70, title: "Cooling", prompt: null })), "cooldown");
  assert.equal(why(await redeem({ cost: 499 })), "cost");
  assert.equal(why(await redeem({ title: "Hydrate" })), "title");
  assert.equal(why(await redeem({ input: "hello" })), "input", "saisie interdite sans requiresInput");
  const song = { rewardId: "rw-song", cost: 200, title: "Song request", prompt: "Name a song" };
  assert.equal(why(await redeem({ ...song, input: null })), "input", "saisie obligatoire");
  assert.equal(why(await redeem({ ...song, input: "   " })), "input");
  h.tw.balance = 400;
  assert.equal(why(await redeem({})), "points");
  h.tw.balance = 1000;
  assert.equal(h.tw.lastRedeem, null, "rien envoyé à Twitch avant ces vérifications");

  assert.deepEqual(await redeem({}), { ok: true, data: { balance: 500 } });
  const expected = "mutation { redeemCommunityPointsCustomReward(input: { channelID: \"123456\", cost: 500, prompt: " +
    JSON.stringify("Drink \"water\"\nnow") + ", rewardID: \"rw-hydrate\", title: \"Hydrate!\", transactionID: \"TX\" }) { redemption { id } error { code } } }";
  assert.equal(h.tw.lastRedeem.replace(/transactionID: "[0-9a-f-]{36}"/, "transactionID: \"TX\""), expected);

  assert.equal(code(await redeem({ ...song, input: "Never \"gonna\"" })), "ok");
  assert.ok(h.tw.lastRedeem.includes("prompt: " + JSON.stringify("Never \"gonna\"")), "saisie du spectateur dans prompt, comme l'app");
  h.tw.balance = 1000;
  h.tw.redeemError = "NOT_ENOUGH_POINTS";
  assert.deepEqual((await redeem({})).error, { code: "twitch", message: "NOT_ENOUGH_POINTS" });
  assertNoLeaks(h, "récompenses");
});

test("dépense : rien n'est envoyé plus de 30 s après la demande (le site abandonne à 45 s)", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.prediction = { id: "ev-5", title: "Win?", outcomes: [{ id: "o-blue", title: "Yes", color: "BLUE", totalPoints: 0, totalUsers: 0 }] };
  const bet = () => h.spend("predictions.bet", { channel: CHANNEL, eventId: "ev-5", outcomeId: "o-blue", points: 100 });
  h.tw.mintTakesMs = 30001;
  assert.equal(code(await bet()), "timeout");
  assert.equal(h.tw.lastBet, undefined, "pari jamais envoyé : le site croirait à un échec et laisserait recommencer");
  assert.equal(h.tw.balance, 1000);
  // Jeton gardé : le pari suivant part tout de suite.
  h.tw.mintTakesMs = 0;
  h.clock.now += 3001;
  assert.equal(code(await bet()), "ok");
  assert.equal(h.tw.lastBet.points, 100);
  // Jeton refusé, nouvelle obtention trop longue : le rachat n'est pas renvoyé.
  h.tw.integrityFailNext = 1;
  h.tw.mintTakesMs = 30001;
  h.clock.now += 3001;
  assert.equal(code(await h.spend("rewards.redeem", REDEEM)), "timeout");
  assert.equal(h.tw.lastRedeem, null);
  assert.equal(h.tw.balance, 900);
});

// --- Content script --------------------------------------------------------------------------------------

test("follow.get / follow.set : mutations de l'app, vrai clic, jeton d'intégrité", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  assert.deepEqual(await h.op("follow.get", { channel: CHANNEL }), { ok: true, data: { following: false, followedAt: null } });
  // Sans vrai clic : refusé, sans requête.
  const before = h.tw.log.length;
  assert.equal(code(await h.op("follow.set", { channel: CHANNEL, follow: true })), "needs_activation");
  assert.equal(h.tw.log.length, before);
  // Suivre, puis ne plus suivre (le réglage des dépenses n'y fait rien).
  assert.deepEqual(await h.spend("follow.set", { channel: CHANNEL, follow: true }), { ok: true, data: { following: true } });
  h.clock.now += 3001;
  assert.deepEqual((await h.op("follow.get", { channel: CHANNEL })).data, { following: true, followedAt: "2026-01-02T03:04:05Z" });
  assert.deepEqual(await h.spend("follow.set", { channel: CHANNEL, follow: false }), { ok: true, data: { following: false } });
  assert.deepEqual(h.tw.followCalls, ["follow", "unfollow"]);
  // Déjà dans l'état voulu : rien d'envoyé.
  h.clock.now += 3001;
  assert.deepEqual(await h.spend("follow.set", { channel: CHANNEL, follow: false }), { ok: true, data: { following: false } });
  assert.equal(h.tw.followCalls.length, 2);
  // Refus de Twitch (limite de suivis…) : son code.
  h.clock.now += 3001;
  h.tw.followError = "TOO_MANY_FOLLOWS";
  const refused = await h.spend("follow.set", { channel: CHANNEL, follow: true });
  assert.equal(code(refused), "twitch");
  assert.equal(refused.error.message, "TOO_MANY_FOLLOWS");
  // Chaîne inconnue.
  h.clock.now += 3001;
  assert.equal((await h.op("follow.get", { channel: "nobody_here" })).error.message, "channel_not_found");
  const off = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: false } }, tabs: [liveTab()] });
  assert.equal(code(await off.spend("follow.set", { channel: CHANNEL, follow: true })), "ok", "pas une dépense");
  assertNoLeaks(h, "follow");
});

test("identity.* : badge du chat, global et par chaîne, vrai clic, jeton d'intégrité", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const [p, g] = h.tw.globalBadges;
  const badge = (b, title, imageUrl) => ({ badgeSet: b.setID, badgeVersion: b.version, title, imageUrl });
  // Lecture : jeu illisible et doublon écartés, adresse d'image en https seulement.
  assert.deepEqual(await h.op("identity.get", {}), { ok: true, data: {
    available: [badge(p, "Prime Gaming", p.imageURL), badge(g, "GLHF Pledge", g.imageURL),
      { badgeSet: "turbo", badgeVersion: "1", title: "turbo", imageUrl: null }],
    selected: "premium/1"
  } });
  // Sans vrai clic : refusé, sans requête.
  const before = h.tw.log.length;
  assert.equal(code(await h.op("identity.setGlobal", { badgeSet: "glhf-pledge", badgeVersion: "1" })), "needs_activation");
  assert.equal(h.tw.log.length, before);
  // Badge global choisi (le réglage des dépenses n'y fait rien).
  assert.deepEqual(await h.spend("identity.setGlobal", { badgeSet: "glhf-pledge", badgeVersion: "1" }), { ok: true, data: { selected: "glhf-pledge/1" } });
  assert.deepEqual(h.tw.badgeCalls, ["global glhf-pledge/1"]);
  h.clock.now += 3001;
  assert.equal((await h.op("identity.get", {})).data.selected, "glhf-pledge/1");
  // Déjà choisi : rien d'envoyé.
  assert.deepEqual(await h.spend("identity.setGlobal", { badgeSet: "glhf-pledge", badgeVersion: "1" }), { ok: true, data: { selected: "glhf-pledge/1" } });
  assert.equal(h.tw.badgeCalls.length, 1);
  // Badge que Twitch ne donne pas au compte : jamais demandé.
  h.clock.now += 3001;
  const missing = await h.spend("identity.setGlobal", { badgeSet: "turbo", badgeVersion: "2" });
  assert.equal(code(missing), "twitch");
  assert.equal(missing.error.message, "BADGE_NOT_AVAILABLE");
  assert.equal(h.tw.badgeCalls.length, 1);
  // Badge de la chaîne.
  h.clock.now += 3001;
  const [sub, bits] = h.tw.channelBadges;
  assert.deepEqual(await h.op("identity.channel", { channel: CHANNEL }), { ok: true, data: {
    available: [badge(sub, "1-Year Subscriber", sub.imageURL), badge(bits, "cheer 1000", bits.imageURL)],
    selected: null
  } });
  assert.deepEqual(await h.spend("identity.setChannel", { channel: CHANNEL, badgeSet: "bits", badgeVersion: "1000" }), { ok: true, data: { selected: "bits/1000" } });
  assert.deepEqual(h.tw.badgeCalls, ["global glhf-pledge/1", "channel bits/1000"]);
  h.clock.now += 3001;
  assert.equal((await h.op("identity.channel", { channel: CHANNEL })).data.selected, "bits/1000");
  // Deux choix coup sur coup : le second attend 3 s.
  assert.equal(code(await h.spend("identity.setChannel", { channel: CHANNEL, badgeSet: "subscriber", badgeVersion: "3012" })), "ok");
  assert.equal(code(await h.spend("identity.setGlobal", { badgeSet: "premium", badgeVersion: "1" })), "rate_limited");
  // Refus de Twitch : son message, nettoyé.
  h.clock.now += 3001;
  h.tw.badgeError = "badge not owned";
  const refused = await h.spend("identity.setGlobal", { badgeSet: "premium", badgeVersion: "1" });
  assert.equal(code(refused), "twitch");
  assert.equal(refused.error.message, "badge not owned");
  // Chaîne inconnue ; arguments refusés avant tout envoi.
  h.clock.now += 3001;
  assert.equal((await h.op("identity.channel", { channel: "nobody_here" })).error.message, "channel_not_found");
  const sent = h.tw.log.length;
  for (const args of [{ badgeSet: "pre mium", badgeVersion: "1" }, { badgeSet: "premium", badgeVersion: "x".repeat(65) },
    { badgeSet: "premium" }, { badgeSet: "premium", badgeVersion: 1 }, { badgeSet: "premium", badgeVersion: "1", channel: CHANNEL }]) {
    assert.equal(code(await h.spend("identity.setGlobal", args)), "bad_args", JSON.stringify(args));
  }
  assert.equal(h.tw.log.length, sent);
  const off = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: false } }, tabs: [liveTab()] });
  assert.equal(code(await off.spend("identity.setGlobal", { badgeSet: "glhf-pledge", badgeVersion: "1" })), "ok", "pas une dépense");
  assertNoLeaks(h, "identity");
});

test("drops.get : campagne à compte de jeu non lié, rien de réclamable et lien pour le lier", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  h.tw.channelCampaigns = ["camp-linked"];
  const res = await h.op("drops.get", { channel: CHANNEL });
  assert.equal(code(res), "ok");
  assert.deepEqual(res.data.campaigns, [{
    id: "camp-linked", name: "Needs a game account", gameName: "Other Game", endsAt: "2026-10-25T00:00:00Z",
    drops: [{ id: "drop-l1", name: "Skin", imageUrl: null, requiredMinutes: 10, currentMinutes: 10, claimed: false, dropInstanceId: null }],
    needsLink: true, linkUrl: "https://game.example/link"
  }]);
});

test("hq.master : compte sans pub (hide_ads, show_ads faux), abonné ; jamais turbo seul", async () => {
  for (const [value, expected] of [
    ['{"authorization":{"forbidden":false},"user_id":1,"hide_ads":true,"subscriber":true}', { adFree: true, subscriber: true }],
    ['{"authorization":{"forbidden":false},"user_id":1,"show_ads":false,"turbo":true}', { adFree: true, subscriber: false }],
    ['{"authorization":{"forbidden":false},"user_id":1,"show_ads":true,"turbo":true,"hide_ads":false}', { adFree: false, subscriber: false }]
  ]) {
    const h = loadBackground({ tabs: [liveTab()] });
    h.tw.patValue = value;
    const res = await h.op("hq.master", { channel: CHANNEL, codecs: ["h264"] });
    assert.deepEqual(res.data.account, expected, value);
  }
});

test("hq : identifiants élagués selon leur dernier usage, pas leur âge", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const ask = () => h.op("hq.master", { channel: CHANNEL, codecs: ["h264", "h265"] });
  const first = (await ask()).data.variants[0].id;
  // 17 listes de 3 variantes : 51 identifiants pour 48 places. Celui que le
  // lecteur lit encore reste, les plus vieux inutilisés partent.
  for (let i = 0; i < 17; i++) {
    h.clock.now += 10001;
    assert.equal(code(await h.op("hq.playlist", { id: first })), "ok");
    await ask();
  }
  assert.equal(Object.keys(h.session.hq).length, 48);
  assert.ok(h.session.hq[first], "lu à chaque fois : gardé");
  assert.equal(code(await h.op("hq.playlist", { id: first })), "ok");
});

test("paquet publié : l'arrière-plan ne connaît que le site, pas l'aperçu", async () => {
  const h = loadBackground({ manifest: publishedManifest(MANIFEST) });
  assert.equal(code(await h.op("hello", {})), "ok");
  const preview = await h.deliver({ tuConnect: 1, kind: "op", id: "x", op: "hello", args: {} }, h.siteSender({ url: PREVIEW + "/", origin: PREVIEW }));
  assert.equal(preview, undefined, "aperçu refusé sans réponse");
});

test("clips.create : instant compté depuis le début du direct, vrai clic, jeton d'intégrité", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const at = Date.parse("2026-10-25T16:02:05.400Z");
  assert.equal(code(await h.op("clips.create", { channel: CHANNEL, at })), "needs_activation");
  assert.equal(h.tw.log.length, 0, "rien sans vrai clic");
  assert.deepEqual(await h.spend("clips.create", { channel: CHANNEL, at }), { ok: true, data: { slug: "FunnySlug-abc123", url: "https://clips.twitch.tv/FunnySlug-abc123" } });
  assert.deepEqual(h.tw.clips, [{ full: true, input: { broadcasterID: CHANNEL_ID, broadcastID: h.tw.streamId, offsetSeconds: 125 } }]);
  // 1 par 10 s.
  assert.equal(code(await h.spend("clips.create", { channel: CHANNEL, at })), "rate_limited");
  assert.equal(h.tw.clips.length, 1);
  // Forme complète refusée par le schéma : la réduite.
  h.clock.now += 10001;
  h.tw.clipSchemaFull = true;
  assert.equal(code(await h.spend("clips.create", { channel: CHANNEL, at })), "ok");
  assert.deepEqual(h.tw.clips[1], { full: false, input: { broadcasterID: CHANNEL_ID, offsetSeconds: 125 } });
  // Clips coupés, trop de clips, autre refus, hors ligne.
  h.tw.clipSchemaFull = false;
  for (const [err, want] of [["CLIPS_RESTRICTED_TO_FOLLOWERS", ["twitch", "CLIPS_DISABLED"]], ["USER_RATE_LIMITED", ["rate_limited", undefined]], ["SOMETHING_ELSE", ["twitch", "SOMETHING_ELSE"]]]) {
    h.clock.now += 10001;
    h.tw.clipError = err;
    const r = await h.spend("clips.create", { channel: CHANNEL, at });
    assert.equal(r.error.code, want[0], err);
    assert.equal(r.error.message, want[1], err);
  }
  h.clock.now += 10001;
  h.tw.live = false;
  const before = h.tw.clips.length;
  assert.equal(code(await h.spend("clips.create", { channel: CHANNEL, at })), "offline");
  assert.equal(h.tw.clips.length, before, "hors ligne : pas de mutation");
  assertNoLeaks(h, "clips.create");
});

test("drops.inventory : campagnes commencées puis à commencer, compte de jeu à lier, jaquette", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const first = await h.op("drops.inventory", {});
  assert.equal(code(first), "ok");
  assert.equal(first.data.available, false, "tableau de bord illisible sans jeton d'intégrité");
  assert.equal(h.tabLog.scripts.length, 0, "une lecture n'obtient jamais de jeton");
  assert.deepEqual(first.data.campaigns.map((c) => [c.id, c.started, c.needsLink]), [["camp-linked", true, true], ["camp-1", true, false]]);
  const linked = first.data.campaigns[0];
  assert.equal(linked.linkUrl, "https://game.example/link");
  assert.deepEqual(linked.drops.map((d) => d.dropInstanceId), [null], "rien de réclamable");
  const camp = first.data.campaigns[1];
  assert.equal(camp.gameBoxArt, "https://static-cdn.jtvnw.net/ttv-boxart/1-144x192.jpg");
  assert.equal(camp.startsAt, "2026-10-01T00:00:00Z");
  assert.equal(camp.linkUrl, null);
  assert.equal(camp.drops[1].dropInstanceId, "inst#drop-1b");
  // Jeton gardé (après un coffre) : les campagnes pas encore commencées aussi.
  assert.equal(code(await h.op("points.claim", { channel: CHANNEL })), "ok");
  const again = await h.op("drops.inventory", {});
  assert.equal(again.data.available, true);
  assert.deepEqual(again.data.campaigns.map((c) => [c.id, c.started]), [["camp-linked", true], ["camp-1", true], ["camp-2", false]]);
  assertNoLeaks(h, "drops.inventory");
});

/** Connexion Hermes ouverte par events.keep ; « welcome » du serveur. */
async function hermesOpen(h, hermes) {
  const count = hermes.sockets.length;
  assert.deepEqual(await h.op("events.keep", {}), { ok: true, data: { connected: false } });
  assert.equal(hermes.sockets.length, count + 1, "nouvelle connexion");
  const ws = hermes.sockets[count];
  assert.equal(ws.url, "wss://hermes.twitch.tv/v1?clientId=" + CLIENT_ID);
  await hermesWelcome(ws);
  return ws;
}

async function hermesWelcome(ws) {
  await until(() => ws.readyState === 1, "connexion ouverte");
  const before = ws.sent.length;
  ws.receive({ id: "w1", type: "welcome", welcome: { keepaliveSec: 10, recoveryUrl: "wss://hermes.twitch.tv/v1/recover", sessionId: "s1" }, timestamp: "2026-10-25T17:00:00Z" });
  await until(() => ws.sent.length > before, "authenticate envoyé");
}

/** Session acceptée : abonnements aux sujets du compte. */
async function hermesAuthOk(ws) {
  const auth = ws.sent[ws.sent.length - 1];
  assert.equal(auth.type, "authenticate");
  ws.receive({ id: "a1", parentId: auth.id, type: "authenticateResponse", authenticateResponse: { result: "ok" }, timestamp: "2026-10-25T17:00:00Z" });
  await until(() => ws.sent.filter((m) => m.type === "subscribe").length === 3, "abonnements");
}

const notification = (ws, topic, message) => {
  const sub = ws.sent.find((m) => m.type === "subscribe" && m.subscribe.pubsub.topic.startsWith(topic + "."));
  ws.receive({ id: "n1", type: "notification", notification: { type: "pubsub", subscription: { id: sub.subscribe.id }, pubsub: JSON.stringify(message) }, timestamp: "2026-10-25T17:00:01Z" });
};

const sentEvents = (h) => h.tabLog.messages.filter((m) => m.msg.kind === "event").map((m) => [m.tabId, m.msg.event]);

test("événements : Hermes authentifié avec la session, sujets du compte, événements réduits vers le site", async () => {
  const hermes = makeHermes();
  const h = loadBackground({ tabs: [liveTab(), { id: 3, url: SITE + "/" + CHANNEL }], hermes });
  const ws = await hermesOpen(h, hermes);
  // La session ne part qu'ici, vers Hermes.
  assert.equal(ws.sent.length, 1);
  assert.equal(ws.sent[0].type, "authenticate");
  assert.match(ws.sent[0].id, /^[A-Za-z0-9]{21}$/);
  assert.deepEqual(ws.sent[0].authenticate, { token: AUTH_TOKEN });
  await hermesAuthOk(ws);
  assert.deepEqual(ws.sent.slice(1).map((m) => [m.type, m.subscribe.type, m.subscribe.pubsub.topic]), [
    ["subscribe", "pubsub", "community-points-user-v1." + h.tw.userId],
    ["subscribe", "pubsub", "predictions-user-v1." + h.tw.userId],
    ["subscribe", "pubsub", "user-drop-events." + h.tw.userId]
  ]);
  assert.deepEqual(await h.op("events.keep", {}), { ok: true, data: { connected: true } });
  assert.equal(hermes.sockets.length, 1, "même connexion tant qu'elle vit");

  // Points gagnés : solde et gain, vers l'onglet du site seulement.
  notification(ws, "community-points-user-v1", { type: "points-earned", data: { timestamp: "t", channel_id: CHANNEL_ID, point_gain: { user_id: h.tw.userId, channel_id: CHANNEL_ID, total_points: 10, reason_code: "WATCH" }, balance: { user_id: h.tw.userId, channel_id: CHANNEL_ID, balance: 1010 } } });
  await until(() => sentEvents(h).length === 1, "points");
  assert.deepEqual(sentEvents(h)[0], [3, { type: "points", channelId: CHANNEL_ID, balance: 1010, gain: 10, reason: "WATCH" }]);
  assert.deepEqual(h.tabLog.messages.at(-1).options, { frameId: 0 });
  // Direct regardé sur le site (battement de présence) : c'est pour lui que
  // le coffre annoncé par Hermes est réclamé. Pas de coffre au battement
  // (il le réclamerait lui-même).
  const chest = h.tw.claimId;
  h.tw.claimId = null;
  assert.equal(code(await h.op("watch.beat", { channel: CHANNEL })), "ok");
  h.tw.claimId = chest;
  // Coffre disponible : réclamé tout de suite (« Réclamer automatiquement »).
  notification(ws, "community-points-user-v1", { type: "claim-available", data: { timestamp: "t", claim: { id: h.tw.claimId, channel_id: CHANNEL_ID } } });
  await until(() => sentEvents(h).length === 2, "coffre");
  assert.equal(h.tw.claimId, null, "coffre réclamé");
  assert.deepEqual(sentEvents(h)[1], [3, { type: "chest", channelId: CHANNEL_ID, claimed: true, balance: 1050 }]);
  // Résultat d'un pari.
  notification(ws, "predictions-user-v1", { type: "prediction-result", data: { prediction: { event_id: "ev-9", channel_id: CHANNEL_ID, points: 100, result: { type: "WIN", points_won: 250, is_acknowledged: false } } } });
  await until(() => sentEvents(h).length === 3, "pari");
  assert.deepEqual(sentEvents(h)[2], [3, { type: "prediction", channelId: CHANNEL_ID, eventId: "ev-9", result: "WIN", points: 250 }]);
  // Drop prêt : réclamé ; drop d'une campagne à lier : jamais.
  notification(ws, "user-drop-events", { type: "drop-claim", data: { drop_id: "drop-1b", channel_id: CHANNEL_ID, drop_instance_id: "inst#drop-1b" } });
  await until(() => sentEvents(h).length === 4, "drop réclamé");
  assert.deepEqual(h.tw.dropClaims, ["inst#drop-1b"]);
  assert.deepEqual(sentEvents(h)[3], [3, { type: "drop", dropId: "drop-1b", channelId: CHANNEL_ID, current: null, required: null, ready: false, claimed: true, needsLink: false, dropInstanceId: null }]);
  notification(ws, "user-drop-events", { type: "drop-claim", data: { drop_id: "drop-l1", channel_id: CHANNEL_ID, drop_instance_id: "inst#drop-l1" } });
  await until(() => sentEvents(h).length === 5, "drop à lier");
  assert.deepEqual(h.tw.dropClaims, ["inst#drop-1b"], "compte de jeu à lier : pas réclamé");
  assert.deepEqual(sentEvents(h)[4], [3, { type: "drop", dropId: "drop-l1", channelId: CHANNEL_ID, current: null, required: null, ready: true, claimed: false, needsLink: true, dropInstanceId: null }]);
  // Progression.
  notification(ws, "user-drop-events", { type: "drop-progress", data: { drop_id: "drop-1a", channel_id: CHANNEL_ID, current_progress_min: 43, required_progress_min: 60 } });
  await until(() => sentEvents(h).length === 6, "progression");
  assert.deepEqual(sentEvents(h)[5], [3, { type: "drop", dropId: "drop-1a", channelId: CHANNEL_ID, current: 43, required: 60, ready: false, claimed: false, needsLink: false, dropInstanceId: null }]);
  // Pari remboursé : la mise rendue ; message encodé deux fois (Hermes le fait).
  const sub = ws.sent.find((m) => m.type === "subscribe" && m.subscribe.pubsub.topic.startsWith("predictions-user-v1."));
  const refund = { type: "prediction-result", data: { prediction: { event_id: "ev-10", channel_id: CHANNEL_ID, points: 100, result: { type: "REFUND", points_won: null } } } };
  ws.receive({ id: "n2", type: "notification", notification: { type: "pubsub", subscription: { id: sub.subscribe.id }, pubsub: JSON.stringify(JSON.stringify(refund)) } });
  await until(() => sentEvents(h).length === 7, "remboursement");
  assert.deepEqual(sentEvents(h)[6], [3, { type: "prediction", channelId: CHANNEL_ID, eventId: "ev-10", result: "REFUND", points: 100 }]);
  // Inconnu, illisible, abonnement inconnu : rien.
  notification(ws, "community-points-user-v1", { type: "reward-redeemed", data: {} });
  ws.receive("{not json");
  ws.receive({ id: "n9", type: "notification", notification: { type: "pubsub", subscription: { id: "unknown" }, pubsub: "{}" } });
  await settle();
  assert.equal(sentEvents(h).length, 7);
  // Coffre d'une chaîne qui n'est pas regardée sur le site : annoncé, pas réclamé.
  const other = "c1a2b3c4-0000-4000-8000-000000000002";
  h.tw.claimId = other;
  notification(ws, "community-points-user-v1", { type: "claim-available", data: { timestamp: "t", claim: { id: other, channel_id: "987654" } } });
  await until(() => sentEvents(h).length === 8, "coffre d'une autre chaîne");
  assert.equal(h.tw.claimId, other, "coffre d'une chaîne pas regardée : pas réclamé");
  assert.deepEqual(sentEvents(h)[7], [3, { type: "chest", channelId: "987654", claimed: false, balance: null }]);
  assertNoLeaks(h, "événements");
  for (const m of h.tabLog.messages) assertNoSecret(m, "message vers l'onglet", h.tw);
});

test("événements : sans « Réclamer automatiquement », coffre et drop annoncés prêts", async () => {
  const hermes = makeHermes();
  const h = loadBackground({ tabs: [liveTab(), { id: 3, url: SITE + "/" + CHANNEL }], hermes, local: { settings: { siteEnabled: true, autoClaim: false, allowSpend: true } } });
  const ws = await hermesOpen(h, hermes);
  await hermesAuthOk(ws);
  notification(ws, "community-points-user-v1", { type: "claim-available", data: { claim: { id: h.tw.claimId, channel_id: CHANNEL_ID } } });
  await until(() => sentEvents(h).length === 1, "coffre");
  notification(ws, "user-drop-events", { type: "drop-claim", data: { drop_id: "drop-1b", channel_id: CHANNEL_ID, drop_instance_id: "inst#drop-1b" } });
  await until(() => sentEvents(h).length === 2, "drop");
  const events = sentEvents(h).map(([, e]) => e);
  assert.deepEqual(events[0], { type: "chest", channelId: CHANNEL_ID, claimed: false, balance: null });
  assert.deepEqual(events[1], { type: "drop", dropId: "drop-1b", channelId: CHANNEL_ID, current: null, required: null, ready: true, claimed: false, needsLink: false, dropInstanceId: "inst#drop-1b" });
  assert.ok(h.tw.claimId, "coffre laissé");
  assert.deepEqual(h.tw.dropClaims, []);
  assert.equal(h.tabLog.scripts.length, 0, "aucun jeton d'intégrité obtenu");
});

test("événements : session refusée par Hermes, coupure, déconnexion de twitch.tv", async () => {
  const hermes = makeHermes();
  const h = loadBackground({ tabs: [{ id: 3, url: SITE + "/" + CHANNEL }], hermes });
  let ws = await hermesOpen(h, hermes);
  ws.receive({ id: "a1", type: "authenticateResponse", authenticateResponse: { result: "error", error: "bad token", errorCode: "auth_failed" } });
  await until(() => ws.closed, "connexion fermée après le refus");
  assert.deepEqual(await h.op("events.keep", {}), { ok: true, data: { connected: false } });
  assert.equal(hermes.sockets.length, 1, "pas de nouvel essai avant 10 min");
  h.clock.now += 600001;
  ws = await hermesOpen(h, hermes);
  await hermesAuthOk(ws);
  // Coupure : reconnexion avec un nouvel « authenticate ».
  ws.drop();
  await until(() => hermes.sockets.length === 3, "reconnexion");
  ws = hermes.sockets[2];
  await hermesWelcome(ws);
  await hermesAuthOk(ws);
  assert.deepEqual(await h.op("events.keep", {}), { ok: true, data: { connected: true } });
  // Autre session dans le navigateur : plus rien de l'ancienne.
  h.cookies["auth-token"] = "zq7otherauthtoken9876543210ab";
  notification(ws, "community-points-user-v1", { type: "points-earned", data: { balance: { channel_id: CHANNEL_ID, balance: 5 } } });
  await until(() => ws.closed, "connexion fermée au changement de session");
  await settle();
  assert.equal(sentEvents(h).length, 0);
  assert.equal(code(await h.op("events.keep", {})), "no_session", "session inconnue de Twitch");
  assert.equal(hermes.sockets.length, 3);
  // Déconnecté de twitch.tv : no_session, rien ne se rouvre.
  delete h.cookies["auth-token"];
  assert.equal(code(await h.op("events.keep", {})), "no_session");
  await settle();
  assert.equal(hermes.sockets.length, 3);
});

test("événements : connexion coupée au site → Hermes fermé", async () => {
  const hermes = makeHermes();
  const h = loadBackground({ tabs: [{ id: 3, url: SITE + "/" + CHANNEL }], hermes });
  const ws = await hermesOpen(h, hermes);
  await hermesAuthOk(ws);
  const settings = { siteEnabled: false, autoClaim: true, allowSpend: true };
  h.local.settings = settings;
  for (const f of h.chrome.storage.onChanged.listeners) f({ settings: { oldValue: { ...settings, siteEnabled: true }, newValue: settings } }, "local");
  await until(() => ws.closed, "connexion fermée");
  assert.equal(code(await h.op("events.keep", {})), "disabled");
  assert.equal(hermes.sockets.length, 1);
});

test("content script : événements du compte relayés à la page, liste fermée relue", async () => {
  const page = loadContent();
  await ticks(5);
  const before = page.posted.length;
  const ext = { id: EXT_ID };
  page.runtimeMessage({ tuConnect: 1, kind: "event", event: { type: "points", channelId: CHANNEL_ID, balance: 1010, gain: 10, reason: "WATCH", token: AUTH_TOKEN } }, ext);
  page.runtimeMessage({ tuConnect: 1, kind: "event", event: { type: "evil", channelId: CHANNEL_ID } }, ext);
  page.runtimeMessage({ tuConnect: 1, kind: "event", event: { type: "points", channelId: "x", balance: 1 } }, ext);
  page.runtimeMessage({ tuConnect: 1, kind: "event", event: { type: "drop", dropId: "d1", channelId: null, ready: true, dropInstanceId: "bad instance" } }, ext);
  // D'un onglet (un autre content script) ou d'une autre extension : ignoré.
  page.runtimeMessage({ tuConnect: 1, kind: "event", event: { type: "chest", channelId: CHANNEL_ID, claimed: true } }, { id: EXT_ID, tab: { id: 1 } });
  page.runtimeMessage({ tuConnect: 1, kind: "event", event: { type: "chest", channelId: CHANNEL_ID, claimed: true } }, { id: "otherextension" });
  const got = page.posted.slice(before).map((p) => p.data);
  assert.deepEqual(got, [
    { tuConnect: 1, dir: "event", event: { type: "points", channelId: CHANNEL_ID, balance: 1010, gain: 10, reason: "WATCH" } },
    { tuConnect: 1, dir: "event", event: { type: "drop", dropId: "d1", channelId: null, current: null, required: null, ready: true, claimed: false, needsLink: false, dropInstanceId: null } }
  ]);
  assert.ok(page.posted.slice(before).every((p) => p.targetOrigin === SITE), "vers l'origine du site seulement");
});

test("content script : annonce hello au chargement", async () => {
  const bg = loadBackground();
  const page = loadContent({ sendMessage: (m) => bg.deliver(m, bg.siteSender()) });
  await ticks(20);
  const hello = page.posted.find((p) => p.data.dir === "hello");
  assert.deepEqual(hello, { data: { tuConnect: 1, dir: "hello", protocol: 1, version: MANIFEST.version, enabled: true, proxies: [] }, targetOrigin: SITE });
});

test("content script : filtres sur la source, l'origine et tuConnect", async () => {
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: {} }) });
  await ticks(5);
  const before = page.sent.length;
  const req = { tuConnect: 1, dir: "req", id: "z1", op: "hello", args: {} };
  page.dispatch(req, { source: {} });                                // autre fenêtre (cadre, popup)
  page.dispatch(req, { origin: "https://evil.example" });
  page.dispatch({ ...req, tuConnect: 2 });
  page.dispatch({ ...req, tuConnect: "1" });
  page.dispatch({ ...req, dir: "res" });
  page.dispatch({ ...req, id: "" });
  page.dispatch({ ...req, id: "x".repeat(65) });
  page.dispatch("tuConnect");
  page.dispatch(null);
  await ticks(10);
  assert.equal(page.sent.length, before, "rien transmis");
  assert.equal(page.posted.filter((p) => p.data.dir === "res").length, 0, "aucune réponse");
});

test("content script : opération inconnue et arguments refusés sans transmettre", async () => {
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: {} }) });
  await ticks(5);
  const before = page.sent.length;
  assert.deepEqual(await page.reply(page.request("gql.raw", {})), { tuConnect: 1, dir: "res", id: "q1", ok: false, error: { code: "unknown_op" } });
  assert.deepEqual((await page.reply(page.request("points.get", { channel: "Bad" }))).error, { code: "bad_args", message: "channel" });
  assert.equal(page.sent.length, before);
});

test("content script et arrière-plan : même validation", async () => {
  const clock = { now: 1_800_000_000_000 };
  const bg = loadBackground({ clock, session: await hqKnown(clock) });
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: {} }) });
  page.nav.userActivation.isActive = true;
  await ticks(5);
  for (const [op, args, expected] of ARG_CASES) {
    page.click();
    const id = page.request(op, args);
    const res = await page.reply(id);
    const fromPage = res.ok ? "ok" : res.error.code;
    const direct = await bg.deliver({ tuConnect: 1, kind: "op", id: "p", op, args, activation: true }, bg.siteSender());
    const fromBg = direct && direct.ok === false && direct.error.code === "bad_args" ? "bad_args" : "ok";
    assert.equal(fromPage, expected, "content " + op + " " + JSON.stringify(args));
    assert.equal(fromBg, expected, "arrière-plan " + op + " " + JSON.stringify(args));
    bg.clock.now += 61000;
  }
});

test("content script : dépense seulement après un vrai clic", async () => {
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: { balance: 1 } }) });
  await ticks(5);
  const bet = { channel: CHANNEL, eventId: "ev-1", outcomeId: "o-blue", points: 10 };
  const before = page.sent.length;
  assert.equal((await page.reply(page.request("predictions.bet", bet))).error.code, "needs_activation");
  assert.equal((await page.reply(page.request("polls.vote", { channel: CHANNEL, pollId: "p1", choiceId: "c1", withPoints: false }))).error.code, "needs_activation");
  assert.equal(page.sent.length, before, "rien transmis sans clic");
  // raid.join n'est pas une dépense : pas de clic exigé.
  assert.equal((await page.reply(page.request("raid.join", { channel: CHANNEL, raidId: "abcd-1" }))).ok, true);
  // Activation du navigateur sans clic reçu ici (clic fabriqué par un script) : refusé.
  page.click(false);
  assert.equal((await page.reply(page.request("predictions.bet", bet))).error.code, "needs_activation");
  page.click();
  assert.equal((await page.reply(page.request("predictions.bet", bet))).ok, true);
  const last = page.sent[page.sent.length - 1];
  assert.deepEqual(last, { tuConnect: 1, kind: "op", id: "q5", op: "predictions.bet", args: bet, activation: true });
  // Un clic, une dépense : la seconde, même dans la foulée, en veut un autre.
  assert.ok(page.nav.userActivation.isActive, "le navigateur garde l'activation");
  assert.equal((await page.reply(page.request("polls.vote", { channel: CHANNEL, pollId: "p1", choiceId: "c1", withPoints: true }))).error.code, "needs_activation");
  page.click();
  assert.equal((await page.reply(page.request("polls.vote", { channel: CHANNEL, pollId: "p1", choiceId: "c1", withPoints: true }))).ok, true);
});

test("content script : suivre une chaîne seulement après un vrai clic", async () => {
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: { following: true } }) });
  await ticks(5);
  assert.equal((await page.reply(page.request("follow.get", { channel: CHANNEL }))).ok, true, "lecture : pas de clic");
  assert.equal((await page.reply(page.request("follow.set", { channel: CHANNEL, follow: true }))).error.code, "needs_activation");
  page.click();
  assert.equal((await page.reply(page.request("follow.set", { channel: CHANNEL, follow: true }))).ok, true);
  assert.equal((await page.reply(page.request("follow.set", { channel: CHANNEL, follow: "yes" }))).error.code, "bad_args");
});

test("content script : badge du chat choisi seulement après un vrai clic", async () => {
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: { selected: "premium/1" } }) });
  await ticks(5);
  assert.equal((await page.reply(page.request("identity.get", {}))).ok, true, "lecture : pas de clic");
  assert.equal((await page.reply(page.request("identity.channel", { channel: CHANNEL }))).ok, true);
  const global = { badgeSet: "premium", badgeVersion: "1" };
  assert.equal((await page.reply(page.request("identity.setGlobal", global))).error.code, "needs_activation");
  page.click();
  assert.equal((await page.reply(page.request("identity.setGlobal", global))).ok, true);
  // Un clic, un choix.
  assert.equal((await page.reply(page.request("identity.setChannel", { channel: CHANNEL, ...global }))).error.code, "needs_activation");
  page.click();
  assert.equal((await page.reply(page.request("identity.setChannel", { channel: CHANNEL, ...global }))).ok, true);
  assert.equal((await page.reply(page.request("identity.setChannel", { channel: CHANNEL, badgeSet: "bits", badgeVersion: 1000 }))).error.code, "bad_args");
});

test("content script : recs.get, une lecture sans clic ni argument (0.7.3)", async () => {
  const page = loadContent({ sendMessage: async () => ({ ok: true, data: { channels: [] } }) });
  await ticks(5);
  assert.equal((await page.reply(page.request("recs.get", {}))).ok, true, "lecture : pas de clic");
  const last = page.sent[page.sent.length - 1];
  assert.deepEqual(last, { tuConnect: 1, kind: "op", id: "q1", op: "recs.get", args: {}, activation: false });
  assert.equal((await page.reply(page.request("recs.get", { channel: CHANNEL }))).error.code, "bad_args");
});

test("content script : au plus 16 demandes en cours", async () => {
  let release;
  const gate = new Promise((r) => { release = r; });
  const page = loadContent({ sendMessage: (m) => (m.id === "announce" ? Promise.resolve(undefined) : gate.then(() => ({ ok: true, data: {} }))) });
  await ticks(5);
  const ids = [];
  for (let i = 0; i < 17; i++) ids.push(page.request("hello", {}));
  assert.equal((await page.reply(ids[16])).error.code, "rate_limited");
  release();
  assert.equal((await page.reply(ids[0])).ok, true);
});

test("content script + arrière-plan : de bout en bout, sans jeton dans la page", async () => {
  const bg = loadBackground({ tabs: [liveTab()] });
  const page = loadContent({ sendMessage: (m) => bg.deliver(m, bg.siteSender()) });
  await ticks(5);
  const got = await page.reply(page.request("points.get", { channel: CHANNEL }));
  assert.equal(got.ok, true);
  assert.equal(got.data.balance, 1000);
  const claimed = await page.reply(page.request("points.claim", { channel: CHANNEL }));
  assert.deepEqual(claimed.data, { claimed: 50, balance: 1050 });
  const preview = loadContent({ origin: PREVIEW, sendMessage: (m) => bg.deliver(m, bg.siteSender({ url: PREVIEW + "/", origin: PREVIEW })) });
  assert.equal((await preview.reply(preview.request("status", {}))).data.session.login, "viewer_one");
  for (const p of page.posted.concat(preview.posted)) {
    assertNoSecret(p.data, "message posté à la page", bg.tw);
    assert.ok(p.targetOrigin === SITE || p.targetOrigin === PREVIEW, "postMessage vers la seule origine de la page");
  }
});

test("content script : orphelin silencieux, réinjection sans doublon", async () => {
  const hello = { ok: true, data: { protocol: 1, version: MANIFEST.version, enabled: true, browser: "chrome" } };
  const page = loadContent({ sendMessage: async () => hello });
  await ticks(5);
  // Réinjecté alors qu'il est encore valide (Firefox l'injecte déjà, mise à jour du navigateur) : rien de plus.
  page.inject();
  await ticks(5);
  const once = (id) => page.posted.filter((p) => p.data.dir === "res" && p.data.id === id).length;
  const a = page.request("hello", {});
  assert.equal((await page.reply(a)).ok, true);
  await ticks(5);
  assert.equal(once(a), 1, "une seule réponse");
  assert.equal(page.sent.filter((m) => m.id === a).length, 1, "une seule demande transmise");
  // Mise à jour sous Chrome : l'ancien, orphelin, se tait ; le réinjecté répond seul.
  page.orphan();
  page.inject();
  await ticks(5);
  const b = page.request("hello", {});
  assert.equal((await page.reply(b)).ok, true);
  await ticks(5);
  assert.equal(once(b), 1, "pas de réponse `internal` de l'orphelin");
  assert.equal(page.listeners.length, 1, "l'orphelin a retiré son écouteur");
});

test("réglage changé : nouvelle annonce ; installation ou mise à jour : content script réinjecté", async () => {
  const h = loadBackground({ tabs: [
    liveTab(),
    { id: 21, url: SITE + "/live/" + CHANNEL },
    { id: 22, url: PREVIEW + "/", incognito: true },
    { id: 23, url: "https://example.com/" }
  ] });
  h.local.settings = { siteEnabled: false, autoClaim: true, allowSpend: true };
  h.chrome.storage.onChanged.listeners[0]({ settings: { newValue: h.local.settings } }, "local");
  h.chrome.storage.onChanged.listeners[0]({ deviceId: { newValue: "x" } }, "local");
  await ticks(5);
  assert.deepEqual(h.tabLog.messages, [{ tabId: 21, msg: { tuConnect: 1, kind: "announce", enabled: false, proxies: [] }, options: { frameId: 0 } }],
    "onglets du site seulement, hors navigation privée, et seulement pour les réglages");
  h.chrome.runtime.onInstalled.listeners[0]({ reason: "update" });
  await ticks(5);
  assert.deepEqual(h.tabLog.injected, [21]);
  // Le content script relaie l'annonce de l'extension à la page, rien d'autre.
  const page = loadContent();
  await ticks(5);
  page.runtimeMessage({ tuConnect: 1, kind: "announce", enabled: false }, { id: EXT_ID });
  page.runtimeMessage({ tuConnect: 1, kind: "announce", enabled: true }, { id: EXT_ID, tab: { id: 5 } });
  page.runtimeMessage({ tuConnect: 1, kind: "announce", enabled: true }, { id: "autre" });
  page.runtimeMessage({ tuConnect: 1, kind: "announce", enabled: "oui" }, { id: EXT_ID });
  assert.deepEqual(page.posted.filter((p) => p.data.dir === "hello").map((p) => p.data),
    [{ tuConnect: 1, dir: "hello", protocol: 1, version: MANIFEST.version, enabled: false, proxies: [] }]);
});

test("« Ouvrir twitch.tv sur TwitchUnblock » : redirect.js enregistré seulement réglage allumé", async () => {
  const h = loadBackground({ local: { settings: { siteEnabled: true, autoClaim: true, allowSpend: true } } });
  await ticks(5);
  assert.deepEqual(h.tabLog.registered, [], "coupé d'office");
  const change = (settings) => h.chrome.storage.onChanged.listeners[0]({ settings: { newValue: settings } }, "local");
  change({ siteEnabled: true, autoClaim: true, allowSpend: true, openOnSite: true });
  await ticks(5);
  assert.deepEqual(h.tabLog.registered.map((s) => [s.id, s.js, s.runAt, s.allFrames]),
    [["tu-open-on-site", ["redirect.js"], "document_start", false]]);
  assert.ok(h.tabLog.registered[0].matches.every((m) => m.startsWith("https://") && /(^https:..|[.])twitch[.]tv[/][*]$/.test(m)), "twitch.tv seulement");
  change({ siteEnabled: true, autoClaim: true, allowSpend: true, openOnSite: true });
  await ticks(5);
  assert.equal(h.tabLog.registered.length, 1, "pas de doublon");
  change({ siteEnabled: false, autoClaim: true, allowSpend: true, openOnSite: true });
  await ticks(5);
  assert.deepEqual(h.tabLog.registered, [], "connexion au site coupée : plus de redirection");
});

/** Où redirect.js envoie une page de twitch.tv (null : elle reste), le
 *  script tel quel dans un bac à sable. */
function redirectOf(href, referrer = "", top = true) {
  let to = null;
  const win = {};
  win.top = top ? win : {};
  vm.runInNewContext(readFileSync(join(DIR, "redirect.js"), "utf8"), { window: win, location: { href, replace: (u) => { to = u; } }, document: { referrer }, URL });
  return to;
}

test("redirect.js : seules les pages que le site a, jamais depuis le site ni avec ?tu=0", () => {
  const run = redirectOf;
  assert.equal(run("https://www.twitch.tv/"), SITE + "/");
  assert.equal(run("https://www.twitch.tv/xqc"), SITE + "/xqc");
  assert.equal(run("https://m.twitch.tv/xqc/videos?filter=highlights"), SITE + "/xqc/videos?filter=highlights");
  assert.equal(run("https://www.twitch.tv/videos/2915720164?t=1h2m3s"), SITE + "/videos/2915720164?t=1h2m3s");
  assert.equal(run("https://www.twitch.tv/xqc/clip/FunnySlug-abc"), SITE + "/xqc/clip/FunnySlug-abc");
  assert.equal(run("https://clips.twitch.tv/FunnySlug-abc"), SITE + "/clip/FunnySlug-abc");
  assert.equal(run("https://www.twitch.tv/directory/category/just-chatting"), SITE + "/directory/category/just-chatting");
  for (const stay of ["https://www.twitch.tv/login", "https://www.twitch.tv/settings/profile", "https://www.twitch.tv/subscriptions",
    "https://www.twitch.tv/popout/xqc/chat", "https://www.twitch.tv/xqc/chat", "https://www.twitch.tv/xqc?tu=0",
    "https://clips.twitch.tv/embed?clip=x"]) {
    assert.equal(run(stay), null, stay);
  }
  assert.equal(run("https://www.twitch.tv/xqc", SITE + "/xqc"), null, "ouverte depuis le site");
  assert.equal(run("https://www.twitch.tv/xqc", DOMAIN + "/xqc"), null, "ouverte depuis le nom de domaine du site");
  assert.notEqual(run("https://www.twitch.tv/xqc", "https://twitchunblock.tech.evil.example/"), null, "imitation du nom de domaine : renvoyée comme les autres");
  assert.equal(run("https://www.twitch.tv/xqc", "", false), null, "jamais dans un cadre");
});

// --- Manifeste ---------------------------------------------------------------------------------------------

test("manifeste : origines, permissions et arrière-plan attendus", () => {
  assert.equal(MANIFEST.manifest_version, 3);
  // Version Chrome : rien que Chrome, Edge ou Brave signaleraient en avertissement.
  assert.deepEqual(MANIFEST.background, { service_worker: "background.js" });
  assert.equal(MANIFEST.browser_specific_settings, undefined);
  assert.deepEqual(MANIFEST.content_scripts, [{ matches: [SITE + "/*", DOMAIN + "/*", PREVIEW + "/*"], js: ["content.js"], run_at: "document_start", all_frames: false }]);
  // 0.2.0 (qualités supérieures) : aucune permission de plus — pas de
  // declarativeNetRequest ni de webRequest : la page ne lit pas les playlists
  // de Twitch elle-même, l'extension les lui rend (hq.playlist). 0.3.0
  // (suivre, compte sans pub) : rien de plus non plus.
  // 0.4.0 (ouvrir twitch.tv sur le site) : rien de plus non plus — redirect.js
  // s'enregistre avec « scripting » et l'accès à *.twitch.tv déjà là.
  // 0.4.1 (correctif : l'onglet du jeton d'intégrité garde ?tu=0) : rien de plus.
  // 0.4.2 (le site passe sur Cloudflare Pages) : ses deux origines changent,
  // rien de plus.
  // 0.5.0 (identité dans le chat) : rien de plus.
  // 0.5.1 (clic gardé si la demande est refusée, popup) : rien de plus.
  // 0.7.0 (rétrospective de Twitch, recap.get) : rien de plus.
  // 0.7.1 (le site sur twitchunblock.tech, pages.dev reste) : une origine de
  // plus, rien d'autre.
  // 0.7.2 (traduction en arabe de la fenêtre) : rien de plus.
  // 0.7.3 (chaînes live pour toi, recs.get) : rien de plus.
  // 0.7.4 (message mis en évidence et message en mode abonnés) : rien de plus.
  assert.equal(MANIFEST.version, "0.7.4");
  // 0.3.0 : plus de « tabs » — les accès d'hôte suffisent pour chercher les
  // onglets du site et de twitch.tv par leur adresse.
  // 0.6.0 (Mon proxy) : « proxy », et webRequest + webRequestAuthProvider pour
  // donner ses identifiants au proxy (onAuthRequired) ; rien de bloquant d’autre.
  assert.deepEqual([...MANIFEST.permissions].sort(), ["cookies", "proxy", "scripting", "storage", "webRequest", "webRequestAuthProvider"]);
  // Paquet publié (releases, AMO) : le site seulement, ni l'aperçu ni ses accès.
  const pub = publishedManifest(MANIFEST);
  assert.equal(PREVIEW_ORIGIN, PREVIEW);
  assert.deepEqual(pub.content_scripts[0].matches, [SITE + "/*", DOMAIN + "/*"]);
  assert.ok(!JSON.stringify(pub).includes("test-17d298."));
  assert.ok(pub.host_permissions.includes(SITE + "/*") && pub.host_permissions.includes(DOMAIN + "/*"));
  assert.ok(!JSON.stringify(firefoxManifest(pub)).includes("test-17d298."));
  assert.deepEqual(MANIFEST.content_scripts[0].matches, [SITE + "/*", DOMAIN + "/*", PREVIEW + "/*"], "le dossier extension/ garde l'aperçu pour les essais");
  assert.equal(MANIFEST.declarative_net_request, undefined);
  assert.equal(MANIFEST.optional_permissions, undefined);
  assert.equal(MANIFEST.externally_connectable, undefined);
  assert.equal(MANIFEST.web_accessible_resources, undefined);
  // Version Firefox (dev/build-firefox.mjs) : script d'arrière-plan et identifiant.
  const firefox = firefoxManifest(MANIFEST);
  assert.deepEqual(firefox.background, { scripts: ["background.js"] });
  assert.equal(firefox.browser_specific_settings.gecko.id, "twitchunblock-connect@mxfia19.github.io");
  assert.deepEqual(firefox.content_scripts, MANIFEST.content_scripts);
  assert.deepEqual(firefox.host_permissions, MANIFEST.host_permissions);
  // Firefox : « proxy » facultative (demandée au premier proxy ajouté), le reste tel quel.
  assert.deepEqual(firefox.optional_permissions, ["proxy"]);
  assert.deepEqual([...firefox.permissions].sort(), ["cookies", "scripting", "storage", "webRequest", "webRequestAuthProvider"]);
  assert.deepEqual(MANIFEST.host_permissions, [
    "https://*.twitch.tv/*", "https://static.twitchcdn.net/*", "https://usher.ttvnw.net/*", "https://*.hls.ttvnw.net/*",
    "https://*.playlist.ttvnw.net/*", SITE + "/*", DOMAIN + "/*", PREVIEW + "/*"
  ], "Twitch (playlists des directs comprises), et les origines du site (réinjection du content script)");
  // La fenêtre de l'extension vérifie les mêmes accès (Firefox : accordables
  // un à un), lus dans le manifeste du paquet : aucune origine écrite en dur.
  const popup = readFileSync(join(DIR, "popup.js"), "utf8");
  assert.ok(popup.includes("api.runtime.getManifest().host_permissions"), "popup.js lit les accès dans le manifeste");
  for (const origin of MANIFEST.host_permissions) assert.ok(!popup.includes(JSON.stringify(origin)), "popup.js : " + origin + " en dur");
  const background = readFileSync(join(DIR, "background.js"), "utf8");
  assert.ok(!background.includes("pages.dev") && !background.includes("vercel.app"), "background.js : origines lues dans le manifeste");
  const en = JSON.parse(readFileSync(join(DIR, "_locales", "en", "messages.json"), "utf8"));
  for (const lang of ["fr", "es", "ru", "it", "ja"]) {
    const other = JSON.parse(readFileSync(join(DIR, "_locales", lang, "messages.json"), "utf8"));
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort(), "mêmes clés en " + lang);
    for (const k of Object.keys(en)) assert.deepEqual(other[k].placeholders, en[k].placeholders, lang + "." + k);
  }
});

// --- Mon proxy (proxy.master, proxy.settings ; 0.6.0) --------------------------------------------------------

const PROXY_PASS = "p1secretpass";
const PROXY_CFG = {
  "1": { address: "proxy.example.net:8080", user: "u1", password: PROXY_PASS },
  "2": { address: "http://10.0.0.2:3128/", user: "", password: "" }
};

// chrome.proxy.settings simulé : ce qui est réglé, et par qui.
function makeChromeProxy(level = "controllable_by_this_extension") {
  const state = { level, value: null, log: [] };
  const settings = {
    get(details, cb) {
      const mine = state.value && state.level === "controllable_by_this_extension";
      cb({ levelOfControl: mine ? "controlled_by_this_extension" : state.level, value: clone(state.value) });
    },
    set(details, cb) {
      assert.equal(details.scope, "regular");
      state.log.push("set");
      state.value = clone(details.value);
      cb();
    },
    clear(details, cb) {
      state.log.push("clear");
      state.value = null;
      cb();
    }
  };
  return { state, settings };
}

// Arrière-plan avec des proxys réglés (Chrome par défaut ; `firefox` :
// proxy.onRequest). `seen` : chaque requête, avec le script PAC réglé à ce
// moment-là (Chrome).
function proxyHarness(opts = {}) {
  const px = makeChromeProxy(opts.level);
  const onRequest = makeEvent();
  const onAuthRequired = makeEvent();
  const seen = [];
  const h = loadBackground({
    firefox: !!opts.firefox,
    cookies: opts.cookies,
    local: { proxies: clone(opts.proxies || PROXY_CFG), ...(opts.local || {}) },
    extraApi: () => ({
      proxy: opts.firefox ? { onRequest } : { settings: px.settings },
      permissions: { contains: async () => opts.allowed !== false, onAdded: makeEvent(), onRemoved: makeEvent() },
      webRequest: { onAuthRequired }
    }),
    fetchWrap: (inner) => async (url, init) => {
      seen.push({ url, pac: px.state.value ? px.state.value.pacScript.data : null });
      // `down` : le proxy ne répond pas ; `auth407` : il refuse les identifiants
      // (identifiants donnés, redemandés, requête annulée).
      if (opts.down && url === "https://gql.twitch.tv/gql") throw new TypeError("Failed to fetch");
      if (opts.auth407 && url === "https://gql.twitch.tv/gql") {
        const challenge = { requestId: "407", isProxy: true, challenger: { host: "proxy.example.net", port: 8080 } };
        for (let i = 0; i < 2; i++) await new Promise((resolve) => onAuthRequired.listeners[0](challenge, resolve));
        throw new TypeError("Failed to fetch");
      }
      return inner(url, init);
    }
  });
  h.tw.proxyMaster = h.tw.hqMaster;
  return { ...h, px, seen, onRequest, onAuthRequired };
}

// Évalue le script PAC réglé : ce que Chrome ferait d'une adresse.
function pacFor(h, url) {
  const host = new URL(url).hostname;
  const find = new Function("dnsDomainIs", h.px.state.value.pacScript.data + "\nreturn FindProxyForURL;")((x, d) => x.endsWith(d));
  return find(url, host);
}

test("Mon proxy : hello ne dit que les numéros des proxys utilisables", async () => {
  const h = proxyHarness({ proxies: { ...PROXY_CFG, "4": { address: "pas une adresse" }, "9": { address: "x.example:1" } } });
  const res = await h.op("hello", {});
  assert.deepEqual(res.data.proxies, [1, 2], "adresse refusée et numéro inconnu ignorés");
  assert.ok(!JSON.stringify(res).includes("example.net") && !JSON.stringify(res).includes(PROXY_PASS));
  const denied = proxyHarness({ allowed: false });
  assert.deepEqual((await denied.op("hello", {})).data.proxies, [], "permission « proxy » refusée (Firefox) : aucun");
  const off = proxyHarness({ local: { settings: { siteEnabled: false, autoClaim: true, allowSpend: true } } });
  assert.deepEqual((await off.op("hello", {})).data.proxies, [], "connexion au site coupée : aucun");
  // Proxys changés dans la fenêtre : nouvelle annonce aux onglets du site.
  const t = proxyHarness({ tabs: [] });
  t.tabs.set(31, { id: 31, url: SITE + "/live/" + CHANNEL, status: "complete", incognito: false, discarded: false });
  t.chrome.storage.onChanged.listeners[0]({ proxies: { newValue: PROXY_CFG } }, "local");
  await ticks(10);
  assert.deepEqual(t.tabLog.messages.map((m) => m.msg), [{ tuConnect: 1, kind: "announce", enabled: true, proxies: [1, 2] }]);
});

test("Mon proxy : bornes de proxy.master (numéro 1 à 5, réglé)", async () => {
  const h = proxyHarness();
  for (const slot of [0, 6, "1", 1.5, null]) {
    assert.equal(code(await h.op("proxy.master", { channel: CHANNEL, slot })), "bad_args", "numéro " + slot);
  }
  assert.equal(code(await h.op("proxy.master", { channel: CHANNEL, slot: 1, url: "https://usher.ttvnw.net/" })), "bad_args");
  const res = await h.op("proxy.master", { channel: CHANNEL, slot: 3 });
  assert.deepEqual(res.error, { code: "proxy", message: "not_configured" });
  assert.equal(h.seen.length, 0, "aucune requête");
});

test("Mon proxy (Chrome) : jeton anonyme puis usher par le proxy, playlists sans session", async () => {
  const h = proxyHarness({ cookies: { "auth-token": "" } });
  const res = await h.op("proxy.master", { channel: CHANNEL, slot: 1 });
  assert.equal(code(res), "ok");
  assert.deepEqual(Object.keys(res.data), ["variants"], "pas de compte : rien sur les pubs");
  assert.deepEqual(res.data.variants.map((v) => v.name), ["1440p60", "1080p60", "audio_only"]);
  assert.equal(h.tw.proxyTokens, 1);
  // Jeton : gql.twitch.tv par le proxy le temps de la requête.
  const token = h.seen.find((s) => s.url === "https://gql.twitch.tv/gql");
  assert.ok(token.pac && token.pac.includes('"gql.twitch.tv"') && token.pac.includes("PROXY proxy.example.net:8080"));
  // usher : par le proxy, sans supported_codecs (jeton anonyme : 1080p au plus chez Twitch), GQL rendu.
  const usher = h.seen.find((s) => s.url.startsWith("https://usher.ttvnw.net/"));
  assert.ok(usher.pac && !usher.pac.includes('"gql.twitch.tv"'));
  assert.equal(new URL(usher.url).searchParams.has("supported_codecs"), false);
  assert.equal(new URL(usher.url).searchParams.get("fast_bread"), "true");
  // Playlist d'une variante : par le proxy, sans session twitch.tv.
  const pl = await h.op("hq.playlist", { id: res.data.variants[0].id });
  assert.equal(code(pl), "ok");
  assert.equal(pl.data.playlist, HQ_PLAYLIST_CLEAN);
  const read = h.seen.filter((s) => s.url.startsWith(HQ_HOST)).at(-1);
  assert.ok(read.pac && read.pac.includes("PROXY proxy.example.net:8080"));
  // Le script ne fait passer par lui que les adresses du direct, jamais les segments.
  assert.equal(pacFor(h, "https://euw31.playlist.ttvnw.net/v1/playlist/x.m3u8"), "PROXY proxy.example.net:8080");
  assert.equal(pacFor(h, "https://usher.ttvnw.net/api/channel/hls/x.m3u8"), "PROXY proxy.example.net:8080");
  assert.equal(pacFor(h, "https://video-weaver.fra05.hls.ttvnw.net/v1/x.m3u8"), "DIRECT", "hôte d'aucune playlist du proxy");
  assert.equal(pacFor(h, "https://video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/x.ts"), "DIRECT", "segments en direct");
  assert.equal(pacFor(h, "https://gql.twitch.tv/gql"), "DIRECT", "GQL seulement le temps d'un jeton");
  assert.equal(pacFor(h, "https://www.twitch.tv/"), "DIRECT");
  // Variantes du proxy : à part, sans empreinte de compte.
  const kept = h.session.hq[res.data.variants[0].id];
  assert.equal(kept.fp, "proxy");
  assert.equal(kept.slot, 1);
  // Fenêtre : résultat et proxy en service.
  const st = await h.popupWith("proxyState");
  assert.equal(st.status[1].state, "ok");
  assert.equal(st.active, 1);
  assertNoLeaks(h, "proxy.master");
  assert.ok(!JSON.stringify(h.responses).includes(PROXY_PASS) && !JSON.stringify(h.responses).includes("example.net"));
});

test("Mon proxy (Chrome) : playlist sur un autre hôte (video-weaver) ajoutée au script", async () => {
  const h = proxyHarness();
  h.tw.proxyMaster = ["#EXTM3U",
    '#EXT-X-STREAM-INF:BANDWIDTH=6000000,RESOLUTION=1920x1080,CODECS="avc1.64002A,mp4a.40.2",FRAME-RATE=60.000',
    HQ_WEAVER + "index.m3u8", ""].join("\n");
  const res = await h.op("proxy.master", { channel: CHANNEL, slot: 1 });
  assert.equal(code(res), "ok");
  assert.equal(code(await h.op("hq.playlist", { id: res.data.variants[0].id })), "ok");
  const read = h.seen.filter((s) => s.url === HQ_WEAVER + "index.m3u8").at(-1);
  assert.ok(read.pac && read.pac.includes('"video-weaver.fra05.hls.ttvnw.net"'), "hôte exact dans le script avant la lecture");
  assert.equal(pacFor(h, "https://video-weaver.fra05.hls.ttvnw.net/v1/x.m3u8"), "PROXY proxy.example.net:8080");
  assert.equal(pacFor(h, "https://video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/x.ts"), "DIRECT");
});

test("Mon proxy : un seul à la fois ; rendu après 10 s sans playlist", async () => {
  const h = proxyHarness();
  assert.equal(code(await h.op("proxy.master", { channel: CHANNEL, slot: 1 })), "ok");
  const busy = await h.op("proxy.master", { channel: CHANNEL, slot: 2 });
  assert.deepEqual(busy.error, { code: "proxy", message: "busy" }, "le 1 sert encore une lecture");
  h.clock.now += 11000;
  assert.equal(code(await h.op("proxy.master", { channel: CHANNEL, slot: 2 })), "ok", "10 s sans playlist : le 2 peut servir");
  assert.ok(h.px.state.value.pacScript.data.includes("PROXY 10.0.0.2:3128"));
  assert.ok(h.px.state.log.includes("clear"), "script du 1 retiré avant celui du 2");
});

test("Mon proxy : proxy de Chrome tenu par une autre extension, permission absente", async () => {
  const h = proxyHarness({ level: "controlled_by_other_extensions" });
  const res = await h.op("proxy.master", { channel: CHANNEL, slot: 1 });
  assert.deepEqual(res.error, { code: "proxy", message: "conflict" });
  assert.equal(h.seen.length, 0, "rien ne part sans le proxy");
  assert.equal(h.px.state.value, null);
  const f = proxyHarness({ allowed: false });
  assert.deepEqual((await f.op("proxy.master", { channel: CHANNEL, slot: 1 })).error, { code: "proxy", message: "permission" });
});

test("Mon proxy : identifiants donnés une fois par requête au seul proxy actif", async () => {
  const h = proxyHarness();
  assert.equal(code(await h.op("proxy.master", { channel: CHANNEL, slot: 1 })), "ok");
  const listener = h.onAuthRequired.listeners[0];
  const ask = (d) => new Promise((resolve) => listener(d, (v) => resolve(clone(v))));
  const challenge = { requestId: "41", isProxy: true, challenger: { host: "proxy.example.net", port: 8080 } };
  assert.deepEqual(await ask(challenge), { authCredentials: { username: "u1", password: PROXY_PASS } });
  assert.deepEqual(await ask(challenge), { cancel: true }, "refusés : pas de boucle");
  assert.deepEqual(await ask({ ...challenge, requestId: "42", challenger: { host: "evil.example", port: 8080 } }), {}, "autre proxy");
  assert.deepEqual(await ask({ ...challenge, requestId: "43", isProxy: false }), {}, "pas un proxy");
});

test("Mon proxy : injoignable ou identifiants refusés, rendu tout de suite pour le suivant", async () => {
  const down = proxyHarness({ down: true });
  const a = await down.op("proxy.master", { channel: CHANNEL, slot: 1 });
  assert.deepEqual(a.error, { code: "proxy", message: "unreachable" });
  assert.equal((await down.popupWith("proxyState")).status[1].state, "unreachable");
  // Réglages du proxy à la file (posé, puis retiré) : attendre la fin, sans
  // compter les tours (la machine de la CI va à son rythme).
  await until(() => down.px.state.value === null, "script retiré : le proxy suivant peut servir");
  const refused = proxyHarness({ auth407: true });
  const b = await refused.op("proxy.master", { channel: CHANNEL, slot: 1 });
  assert.deepEqual(b.error, { code: "proxy", message: "auth" });
  assert.equal((await refused.popupWith("proxyState")).status[1].state, "auth");
  // usher qui refuse par ce proxy : son code, et le proxy rendu aussi.
  const no = proxyHarness();
  no.tw.proxyMasterStatus = 403;
  assert.deepEqual((await no.op("proxy.master", { channel: CHANNEL, slot: 1 })).error, { code: "proxy", message: "refused_403" });
  assert.equal(code(await no.op("proxy.master", { channel: CHANNEL, slot: 2 })), "proxy", "le 2 n'est pas « busy »");
  assert.notDeepEqual((await no.op("proxy.master", { channel: CHANNEL, slot: 2 })).error, { code: "proxy", message: "busy" });
  // Hors ligne : offline, comme hq.master.
  const off = proxyHarness();
  off.tw.proxyMasterStatus = 404;
  assert.equal(code(await off.op("proxy.master", { channel: CHANNEL, slot: 1 })), "offline");
});

test("Mon proxy (Firefox) : seulement les requêtes de l'extension, adresse par adresse", async () => {
  const h = proxyHarness({ firefox: true });
  assert.equal(code(await h.op("proxy.master", { channel: CHANNEL, slot: 2 })), "ok");
  assert.equal(h.onRequest.listeners.length, 1, "écoute posée pendant la lecture");
  const decide = (d) => clone(h.onRequest.listeners[0](d));
  const fromExt = { originUrl: h.base + "_generated_background_page.html" };
  const variant = HQ_HOST + "HQ1440secret.m3u8";
  assert.deepEqual(decide({ url: variant, ...fromExt }), { type: "http", host: "10.0.0.2", port: 3128 });
  assert.deepEqual(decide({ url: variant, originUrl: SITE + "/live/" + CHANNEL }), { type: "direct" }, "la page : en direct");
  assert.deepEqual(decide({ url: "https://euw31.playlist.ttvnw.net/v1/playlist/AUTREcompte.m3u8", ...fromExt }), { type: "direct" },
    "playlist d'un autre flux (compte, drops) : en direct");
  assert.deepEqual(decide({ url: "https://gql.twitch.tv/gql", ...fromExt }), { type: "direct" }, "GQL hors d'un jeton : en direct");
  assert.deepEqual(decide({ url: "https://video-edge-aa11.fra05.abs.hls.ttvnw.net/v1/segment/x.ts", ...fromExt }), { type: "direct" });
});

test("Mon proxy : proxy.settings ouvre la fenêtre de l'extension, vrai clic exigé", async () => {
  const h = proxyHarness();
  assert.equal(code(await h.op("proxy.settings", {})), "needs_activation");
  assert.equal(code(await h.spend("proxy.settings", {})), "ok");
  assert.deepEqual(h.tabLog.created.map((t) => t.url), [EXT_BASE + "popup.html?tab=1#proxies"]);
  assert.equal(code(await h.spend("proxy.settings", {})), "rate_limited", "1 par 3 s");
});

test("Mon proxy : « Tester » dans la fenêtre, comme l'app (query { __typename })", async () => {
  const h = proxyHarness();
  const st = await h.popupWith("proxyTest", { slot: 2 });
  assert.equal(st.state, "ok");
  const test = h.seen.find((s) => s.url === "https://gql.twitch.tv/gql");
  assert.ok(test.pac && test.pac.includes("PROXY 10.0.0.2:3128"));
  await until(() => h.px.state.value === null, "un test ne garde pas le proxy");
  assert.equal((await h.popupWith("proxyTest", { slot: 4 })).state, "not_configured");
  // Une page qui n'est pas celle de l'extension n'a pas de réponse.
  const other = await h.deliver({ tuPopup: 1, cmd: "proxyTest", slot: 1 }, h.siteSender());
  assert.equal(other, undefined);
});

test("recap.get : rétrospective de Twitch, requête réparée seule, dernière année trouvée seule (0.7.0)", async () => {
  const h = loadBackground({ tabs: [liveTab()] });
  const avatar = "https://static-cdn.jtvnw.net/jtv_user_pictures/one-70x70.png";
  const boxArt = "https://static-cdn.jtvnw.net/ttv-boxart/509658-144x192.jpg";
  h.tw.recap = {
    2026: {
      error: null,
      viewerRecap: {
        totalHoursWatched: 512.34, distinctDaysWatched: 201, totalChatsSent: 1234, totalSubsGifted: 3,
        totalHypeTrainsContributed: 2, totalClipsCreated: 5,
        topCategoriesWatched: [{ category: { id: "509658", name: "Just Chatting", displayName: "Just Chatting", avatarURL: boxArt } }],
        topEmotes: [{ emote: { id: "25", text: "Kappa" }, timesUsed: 77 }, { emote: { id: "bad id!", text: "x" }, timesUsed: 1 }],
        topViewedChannels: [
          { channel: { id: CHANNEL_ID, displayName: "Streamer_One", owner: { id: CHANNEL_ID, login: CHANNEL, profileImageURL: avatar } }, totalHoursWatched: 120.5, totalChatsSent: 42 },
          { channel: { id: "2", displayName: "Bad", owner: { id: "2", login: "Bad Login!", profileImageURL: avatar } }, totalHoursWatched: 1 },
          { channel: { id: "3", displayName: "Other", owner: { id: "3", login: "other_one", profileImageURL: "https://evil.example/x.png" } }, totalHoursWatched: 2 }
        ]
      },
      creatorRecap: null
    },
    2025: { error: null, viewerRecap: { totalHoursWatched: 10 }, creatorRecap: null },
    2023: { error: "NOT_FOUND", viewerRecap: null, creatorRecap: null }
  };
  // Horloge des essais en janvier 2027 : Twitch n'a pas encore YEAR_2027 → 2026.
  const r = await h.op("recap.get", { year: null });
  assert.equal(r.ok, true);
  assert.deepEqual(r.data, {
    year: 2026,
    years: [2026, 2025, 2024, 2023],
    recap: {
      viewer: {
        hoursWatched: 512.3, daysWatched: 201, chats: 1234, subsGifted: 3, hypeTrains: 2, clips: 5,
        channels: [
          { login: CHANNEL, name: "Streamer_One", avatar, hours: 120.5, chats: 42, points: null },
          { login: "other_one", name: "Other", avatar: null, hours: 2, chats: null, points: null }
        ],
        categories: [{ id: "509658", name: "Just Chatting", displayName: "Just Chatting", boxArt }],
        emotes: [{ id: "25", text: "Kappa", count: 77 }]
      },
      creator: null,
      error: null
    }
  });
  // 2026 : le champ refusé est retiré là où Twitch l'a dit (sous topViewedChannels), le reste gardé.
  const q2026 = h.tw.recapQueries.filter((q) => q.includes("YEAR_2026"));
  assert.equal(q2026.length, 2);
  assert.ok(!q2026[1].includes("totalChannelPointsEarned"));
  assert.ok(q2026[1].includes("totalHoursWatched totalChatsSent }"));
  assert.ok(q2026[1].includes("... on ViewerRecap2026 { totalHoursWatched distinctDaysWatched"));
  // Année plus ancienne (2023 n'avait pas totalClipsCreated) : pas de rétrospective pour ce compte.
  const old = await h.op("recap.get", { year: 2023 });
  assert.deepEqual(old.data, { year: 2023, years: [2026, 2025, 2024, 2023], recap: { viewer: null, creator: null, error: "NOT_FOUND" } });
  // Une année plus récente que la dernière donne la dernière ; tout est en cache (30 min).
  const n = h.tw.recapQueries.length;
  assert.equal((await h.op("recap.get", { year: 2030 })).data.year, 2026);
  assert.equal(h.tw.recapQueries.length, n);
  // Arguments refusés.
  assert.equal(code(await h.op("recap.get", { year: 2022 })), "bad_args");
  assert.equal(code(await h.op("recap.get", { year: "2026" })), "bad_args");
  assert.equal(code(await h.op("recap.get", {})), "bad_args");
});

test("recs.get : chaînes live pour toi, avec la session, une lecture par minute (0.7.3)", async () => {
  const h = loadBackground();
  const r = await h.op("recs.get", {});
  assert.deepEqual(r, { ok: true, data: { channels: [
    { login: "rec_one", displayName: "Rec_One", avatar: RECS_AVATAR, title: "Chill stream", game: "Just Chatting", gameId: "509658",
      viewers: 4321, startedAt: "2026-12-22T10:00:00Z", tags: ["English", "Chill"] },
    { login: "rec_two", displayName: "rec_two", avatar: null, title: null, game: null, gameId: null, viewers: null, startedAt: null, tags: [] }
  ] } });
  assert.deepEqual(h.tw.recsCalls, [{ lang: "fr-FR" }], "Accept-Language : la langue du navigateur");
  // Une minute : la même liste, sans redemander à Twitch.
  assert.equal(code(await h.op("recs.get", {})), "ok");
  assert.equal(h.tw.recsCalls.length, 1);
  // Gardée dans storage.session : un service worker redémarré la rend aussi.
  const again = loadBackground({ tw: h.tw, session: h.session, clock: h.clock });
  assert.equal(code(await again.op("recs.get", {})), "ok");
  assert.equal(h.tw.recsCalls.length, 1);
  // Une minute plus tard : relue.
  h.clock.now += 61000;
  h.tw.recsSections = [{ type: "POPULAR_SECTION", items: recsDefault()[0].items.slice(0, 1) }];
  const popular = await h.op("recs.get", {});
  assert.deepEqual(popular.data.channels.map((c) => c.login), ["rec_one"], "POPULAR_SECTION en repli");
  assert.equal(h.tw.recsCalls.length, 2);
  // Rien d'utilisable : liste vide, pas d'erreur.
  h.clock.now += 61000;
  h.tw.recsSections = [{ type: "SIMILAR_SECTION", items: recsDefault()[0].items }];
  assert.deepEqual((await h.op("recs.get", {})).data, { channels: [] });
  // Erreur de Twitch : code du protocole, et pas de nouvel essai avant une minute.
  h.clock.now += 61000;
  h.tw.recsError = "service timeout";
  const failed = await h.op("recs.get", {});
  assert.equal(failed.error.code, "twitch");
  const n = h.tw.recsCalls.length;
  h.tw.recsError = null;
  assert.equal(code(await h.op("recs.get", {})), "rate_limited");
  assert.equal(h.tw.recsCalls.length, n);
  h.clock.now += 61000;
  assert.equal(code(await h.op("recs.get", {})), "ok");
  // Arguments refusés, sans session, langue illisible.
  assert.equal(code(await h.op("recs.get", { channel: CHANNEL })), "bad_args");
  const anon = loadBackground({ cookies: { "auth-token": "" } });
  assert.equal(code(await anon.op("recs.get", {})), "no_session");
  const odd = loadBackground({ uiLanguage: "fr_FR;q=1\r\nX: y" });
  await odd.op("recs.get", {});
  assert.equal(odd.tw.recsCalls[0].lang, "en", "langue illisible : en");
  const off = loadBackground({ local: { settings: { siteEnabled: false } } });
  assert.equal(code(await off.op("recs.get", {})), "disabled");
  assertNoLeaks(h, "recs");
});

// --- Lancement -----------------------------------------------------------------------------------------------

let failed = 0;
for (const t of tests) {
  try {
    await t.fn();
    console.log("ok   " + t.name);
  } catch (e) {
    failed++;
    console.log("ÉCHEC " + t.name);
    console.log("     " + String(e && e.stack ? e.stack : e).split("\n").slice(0, 6).join("\n     "));
  }
}
console.log("\n" + (tests.length - failed) + "/" + tests.length + " essais réussis");
process.exit(failed ? 1 : 0);
