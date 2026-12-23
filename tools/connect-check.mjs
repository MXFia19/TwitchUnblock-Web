// Vérifications du client de TwitchUnblock Connect (public/assets/js/connect.js),
// sans navigateur ni réseau : une fausse fenêtre (postMessage rendu à la page
// comme le fait un vrai navigateur), une fausse extension et une horloge
// simulée. Lancer : node tools/connect-check.mjs (Node 22 ou plus).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ABSENT_AFTER, ConnectError, HELLO_AT, MAX_BET, MAX_REWARD_INPUT, MAX_REWARD_MESSAGE, OPS, rewardMessage, accountMismatch, canAccount, canIdentity, canProxy, canRecap, canRecs, cleanArgs, cleanProxyList,
  connect, createConnect, normAccountEvent, normalize, proxySlots, timeoutFor,
} from '../public/assets/js/connect.js'
import { DEVICE_KEY, RECS_QUERY, RETRY_AFTER, RECS_TTL, SIMILAR_QUERY, acceptLanguage, createRecs, sectionStreams } from '../public/assets/js/recs.js'
import { ConnectLive, errorText, freshDrop, isRepeatClick } from '../public/assets/js/chat/connect-live.js'
import { t } from '../public/assets/js/i18n.js'
// Version publiée : bandeau de mise à jour et comptage d'usage.
import { AMO_URL, CONNECT_LATEST, INSTALL_URL, compareVersions, installUrlFor, updateFor, usageFields } from '../public/assets/js/connect.js'
import { updateBannerHtml } from '../public/assets/js/connect-update.js'
import { esc } from '../public/assets/js/util.js'

const ORIGIN = 'https://twitchunblock-web.pages.dev'
const flush = () => new Promise((resolve) => setImmediate(resolve))

/** Horloge simulée : les minuteurs ne partent qu'avec advance(). */
function fakeClock() {
  let now = 0
  let seq = 0
  const timers = new Map()
  return {
    setTimeout: (fn, ms = 0) => { const id = ++seq; timers.set(id, { at: now + Math.max(0, ms), fn, seq: id }); return id },
    clearTimeout: (id) => { timers.delete(id) },
    async advance(ms) {
      const end = now + ms
      for (;;) {
        let next = null
        for (const [id, tm] of timers) {
          if (tm.at <= end && (!next || tm.at < next.tm.at || (tm.at === next.tm.at && tm.seq < next.tm.seq))) next = { id, tm }
        }
        if (!next) break
        timers.delete(next.id)
        now = next.tm.at
        next.tm.fn()
        await flush()
      }
      now = end
      await flush()
    },
    get now() { return now },
  }
}

/** Réponses d'une extension en bon état (forme du protocole v1). */
const GOOD = {
  hello: () => ({ protocol: 1, version: '1.0.0', enabled: true, browser: 'chrome' }),
  status: () => ({ enabled: true, session: { login: 'Viewer_1', userId: '123' }, settings: { autoClaim: false, allowSpend: true } }),
  'points.get': () => ({ channelId: '42', balance: 1234, claimAvailable: true, pointsName: 'Plumes', pointsIconUrl: 'https://static-cdn.jtvnw.net/x.png', watchStreak: 7 }),
  'points.claim': () => ({ claimed: 50, balance: 1284 }),
  'watch.beat': () => ({ live: true, balance: 1300, claimed: null }),
  'predictions.get': () => ({
    balance: 1300,
    event: {
      id: 'ev1', title: 'Win?', status: 'ACTIVE', createdAt: '2026-10-20T12:00:00Z', windowSeconds: 120, winningOutcomeId: null,
      outcomes: [
        { id: 'o1', title: 'Yes', color: 'BLUE', totalPoints: 500, totalUsers: 3 },
        { id: 'o2', title: 'No', color: 'PINK', totalPoints: null, totalUsers: null },
      ],
      self: null,
    },
  }),
  'predictions.bet': (a) => ({ balance: 1300 - a.points, self: { outcomeId: a.outcomeId, points: a.points } }),
  'polls.get': () => ({
    poll: {
      id: 'p1', title: 'Map?', status: 'ACTIVE', startedAt: '2026-10-20T12:00:00Z', durationSeconds: 60, totalVotes: 10,
      choices: [{ id: 'c1', title: 'A', votes: 6 }, { id: 'c2', title: 'B', votes: 4 }],
      pointsVoting: { enabled: true, cost: 100 }, self: null,
    },
  }),
  'polls.vote': () => ({ poll: null }),
  'raid.join': () => ({ joined: true }),
  'drops.get': () => ({
    channelHasDrops: true,
    campaigns: [{
      id: 'camp1', name: 'Rust drops', gameName: 'Rust', endsAt: '2026-10-30T00:00:00Z',
      drops: [
        { id: 'd1', name: 'Hoodie', imageUrl: 'https://static-cdn.jtvnw.net/d1.png', requiredMinutes: 60, currentMinutes: 60, claimed: false, dropInstanceId: '123#camp1#d1' },
        { id: 'd2', name: 'Door', imageUrl: null, requiredMinutes: 120, currentMinutes: 75, claimed: false, dropInstanceId: null },
      ],
    }],
  }),
  'drops.claim': () => ({ claimed: true }),
  'drops.pulse': () => ({ active: true, claimed: [] }),
  'rewards.get': () => ({
    balance: 1300,
    rewards: [{
      id: 'r1', title: 'Hydrate', cost: 500, prompt: null, requiresInput: false, enabled: true, paused: false, inStock: true,
      cooldownEndsAt: null, color: '#00C7AC', imageUrl: null,
    }],
  }),
  'rewards.redeem': (a) => ({ balance: 1300 - a.cost }),
}

/**
 * Fausse page : tout message posté revient à la page (comme window.postMessage),
 * et la fausse extension (content script) répond après `latency` ms.
 * `ext` : null (pas d'extension), ou des réponses par opération — une
 * fonction (args → data | { error } | { raw }).
 */
function setup({ ext = GOOD, latency = 5, origin = ORIGIN } = {}) {
  const clock = fakeClock()
  const listeners = new Set()
  const posted = []
  const win = {
    location: { origin },
    addEventListener: (type, fn) => { if (type === 'message') listeners.add(fn) },
    removeEventListener: (type, fn) => { if (type === 'message') listeners.delete(fn) },
    postMessage(data, targetOrigin) {
      posted.push({ data: structuredClone(data), targetOrigin })
      const copy = structuredClone(data)
      clock.setTimeout(() => deliver(copy), 0)   // la page reçoit aussi sa propre demande
      if (ext && targetOrigin === origin) clock.setTimeout(() => answer(copy), latency)
    },
  }
  function deliver(data, { source = win, from = origin } = {}) {
    for (const fn of [...listeners]) fn({ data, source, origin: from })
  }
  function answer(m) {
    if (m?.tuConnect !== 1 || m.dir !== 'req') return
    const h = ext[m.op]
    if (!h) return deliver({ tuConnect: 1, dir: 'res', id: m.id, ok: false, error: { code: 'unknown_op' } })
    const r = h(m.args)
    if (r?.raw) return deliver({ tuConnect: 1, dir: 'res', id: m.id, ...r.raw })
    if (r?.error) return deliver({ tuConnect: 1, dir: 'res', id: m.id, ok: false, error: r.error })
    deliver({ tuConnect: 1, dir: 'res', id: m.id, ok: true, data: r })
  }
  const client = createConnect(win, { setTimeout: clock.setTimeout, clearTimeout: clock.clearTimeout })
  const reqs = (op) => posted.filter((p) => p.data.op === op)
  return { clock, win, posted, deliver, client, reqs, listeners }
}

/** État d'une promesse sans l'attendre. */
function track(promise) {
  const s = { done: false, value: undefined, error: undefined }
  promise.then((v) => { s.done = true; s.value = v }, (e) => { s.done = true; s.error = e })
  return s
}

// ── Détection ──────────────────────────────────────────────────────────────
test('détection : extension présente, un seul hello suffit', async () => {
  const { client, clock, reqs } = setup()
  const seen = []
  client.onChange((st) => seen.push(st.availability))
  assert.equal(client.state().availability, 'idle')
  client.start()
  assert.equal(client.state().availability, 'detecting')
  await clock.advance(20)
  assert.equal(client.state().availability, 'on')
  assert.equal(client.state().version, '1.0.0')
  assert.equal(client.state().browser, 'chrome')
  await clock.advance(10_000)
  assert.equal(reqs('hello').length, 1, 'les hello suivants ne partent plus')
  assert.deepEqual(seen, ['detecting', 'on'])
  client.destroy()
})

test('détection : sans extension, hello à 0 ; 0,5 ; 1,5 ; 3 s puis « absente »', async () => {
  const { client, clock, reqs, posted } = setup({ ext: null })
  client.start()
  await clock.advance(0)
  assert.equal(reqs('hello').length, 1)
  await clock.advance(499)
  assert.equal(reqs('hello').length, 1)
  await clock.advance(1)
  assert.equal(reqs('hello').length, 2)
  await clock.advance(1000)
  assert.equal(reqs('hello').length, 3)
  await clock.advance(1500)
  assert.equal(reqs('hello').length, 4)
  assert.deepEqual(HELLO_AT, [0, 500, 1500, 3000])
  assert.equal(client.state().availability, 'detecting')
  await clock.advance(ABSENT_AFTER - 3000 - 1)
  assert.equal(client.state().availability, 'detecting')
  await clock.advance(1)
  assert.equal(client.state().availability, 'absent')
  // Les hello sans réponse expirent (15 s) sans rien laisser en attente.
  await clock.advance(20_000)
  assert.equal(client.pendingCount(), 0)
  assert.ok(posted.every((p) => p.targetOrigin === ORIGIN), 'toujours vers sa propre origine')
  client.destroy()
})

test('détection : annonce tardive (extension installée après) → présente', async () => {
  const { client, clock, deliver } = setup({ ext: null })
  client.start()
  await clock.advance(5000)
  assert.equal(client.state().availability, 'absent')
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1, version: '1.1.0', enabled: true })
  assert.equal(client.state().availability, 'on')
  assert.equal(client.state().version, '1.1.0')
  client.destroy()
})

test('détection : annonce « connexion coupée » → off, et plus de hello', async () => {
  const { client, clock, deliver, reqs } = setup({ ext: null })
  client.start()
  await clock.advance(0)
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1, version: '1.0.0', enabled: false })
  assert.equal(client.state().availability, 'off')
  await clock.advance(5000)
  assert.equal(reqs('hello').length, 1)
  assert.equal(client.state().availability, 'off', 'pas « absente » après une annonce')
  client.destroy()
})

test('détection : annonce d’un autre protocole ou mal formée → ignorée', async () => {
  const { client, clock, deliver } = setup({ ext: null })
  client.start()
  deliver({ tuConnect: 1, dir: 'hello', protocol: 2, version: '9', enabled: true })
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1, version: '1', enabled: 'yes' })
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1 })
  assert.equal(client.state().availability, 'detecting')
  await clock.advance(5000)
  assert.equal(client.state().availability, 'absent')
  client.destroy()
})

// ── Messages étrangers ─────────────────────────────────────────────────────
test('messages étrangers ignorés (autre fenêtre, autre origine, autre marque, écho, id inconnu)', async () => {
  const { client, clock, deliver, posted } = setup({ ext: null })
  const r = track(client.request('points.get', { channel: 'xqc' }))
  const id = posted.at(-1).data.id
  const res = { tuConnect: 1, dir: 'res', id, ok: true, data: GOOD['points.get']() }
  deliver(res, { source: {} })                              // autre fenêtre (iframe…)
  deliver(res, { source: null })
  deliver(res, { from: 'https://evil.example' })             // autre origine
  deliver(res, { from: 'https://twitchunblock-web.pages.dev.evil.example' })
  deliver({ ...res, tuConnect: 2 })                          // pas notre protocole
  deliver({ ...res, tuConnect: '1' })
  deliver({ ...res, dir: 'req' })                            // une demande, pas une réponse
  deliver({ ...res, id: 'tu-autre' })                        // demande inconnue
  deliver(null)
  deliver('{"tuConnect":1}')
  deliver([res])
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1, version: 'x', enabled: true }, { from: 'https://evil.example' })
  await clock.advance(10)                                    // l'écho de notre propre demande passe aussi
  assert.equal(r.done, false)
  assert.equal(client.state().availability, 'idle', 'annonce étrangère sans effet')
  deliver(res)
  await flush()
  assert.equal(r.done, true)
  assert.equal(r.value.balance, 1234)
  // Une réponse en double pour le même id ne fait plus rien.
  deliver({ ...res, data: { ...res.data, balance: 1 } })
  await flush()
  assert.equal(r.value.balance, 1234)
  client.destroy()
})

// ── Demandes, délais ───────────────────────────────────────────────────────
test('demande : forme exacte, origine de la page, envoi immédiat (geste de l’utilisateur)', async () => {
  const { client, clock, posted } = setup()
  const before = posted.length
  const p = client.request('predictions.bet', { channel: 'XQC', eventId: 'ev1', outcomeId: 'o1', points: 100 })
  // Partie dans l'appel même, sans attendre : un clic compte encore.
  assert.equal(posted.length, before + 1)
  const sent = posted.at(-1)
  assert.equal(sent.targetOrigin, ORIGIN)
  assert.deepEqual(Object.keys(sent.data).sort(), ['args', 'dir', 'id', 'op', 'tuConnect'])
  assert.equal(sent.data.tuConnect, 1)
  assert.equal(sent.data.dir, 'req')
  assert.equal(sent.data.op, 'predictions.bet')
  assert.deepEqual(sent.data.args, { channel: 'xqc', eventId: 'ev1', outcomeId: 'o1', points: 100 })
  assert.ok(typeof sent.data.id === 'string' && sent.data.id.length > 0 && sent.data.id.length <= 64)
  await clock.advance(10)
  assert.deepEqual(await p, { balance: 1200, self: { outcomeId: 'o1', points: 100 } })
  client.destroy()
})

test('identifiants de demande uniques', () => {
  const { client, posted } = setup({ ext: null })
  for (let i = 0; i < 200; i++) client.request('status').catch(() => {})
  const ids = new Set(posted.map((p) => p.data.id))
  assert.equal(ids.size, 200)
  client.destroy()
})

test('délais d’attente : 15 s, et 45 s pour ce qui peut demander un jeton d’intégrité', async () => {
  const slow = ['points.claim', 'watch.beat', 'predictions.bet', 'polls.vote', 'raid.join', 'drops.claim', 'drops.pulse', 'rewards.redeem', 'rewards.message', 'hq.master', 'follow.set', 'clips.create',
    'identity.setGlobal', 'identity.setChannel', 'proxy.master', 'recap.get']
  for (const op of OPS) assert.equal(timeoutFor(op), slow.includes(op) ? 45_000 : 15_000, op)
  // Pulsation : le jeton de lecture du compte peut demander un jeton
  // d'intégrité (jusqu'à ~40 s) ; à 15 s, la réponse et ses drops réclamés
  // se perdaient, et la suivante partait pendant la première.
  assert.equal(timeoutFor('drops.pulse'), 45_000)
  const args = {
    'points.get': { channel: 'a' }, 'points.claim': { channel: 'a' }, 'watch.beat': { channel: 'a' },
    'predictions.get': { channel: 'a' }, 'polls.get': { channel: 'a' }, status: {}, hello: {},
    'predictions.bet': { channel: 'a', eventId: 'e', outcomeId: 'o', points: 1 },
    'polls.vote': { channel: 'a', pollId: 'p', choiceId: 'c', withPoints: false },
    'raid.join': { channel: 'a', raidId: 'abc-123' },
    'drops.get': { channel: 'a' }, 'drops.pulse': { channel: 'a' }, 'drops.claim': { dropInstanceId: '1#2#3' },
    'rewards.get': { channel: 'a' }, 'rewards.redeem': { channel: 'a', rewardId: 'r', cost: 10, title: 'T', prompt: null, input: null },
    'rewards.message': { channel: 'a', rewardId: '1:SEND_HIGHLIGHTED_MESSAGE', cost: 10, message: 'hi' },
    'hq.master': { channel: 'a', codecs: ['h264'] }, 'hq.playlist': { id: 'A'.repeat(22) },
    'follow.get': { channel: 'a' }, 'follow.set': { channel: 'a', follow: true },
    'clips.create': { channel: 'a', at: 1_800_000_000_000 }, 'drops.inventory': {}, 'events.keep': {},
    'identity.get': {}, 'identity.channel': { channel: 'a' }, 'identity.setGlobal': { badgeSet: 'premium', badgeVersion: '1' },
    'identity.setChannel': { channel: 'a', badgeSet: 'bits', badgeVersion: '1000' },
    'proxy.master': { channel: 'a', slot: 1 }, 'proxy.settings': {},
    'recap.get': { year: null }, 'recs.get': {},
  }
  for (const op of OPS) {
    const { client, clock } = setup({ ext: null })
    const r = track(client.request(op, args[op]))
    await clock.advance(timeoutFor(op) - 1)
    assert.equal(r.done, false, `${op} encore en attente`)
    await clock.advance(1)
    assert.ok(r.error instanceof ConnectError, op)
    assert.equal(r.error.code, 'timeout', op)
    assert.equal(client.pendingCount(), 0)
    client.destroy()
  }
})

test('arguments vérifiés avant tout envoi', async () => {
  const { client, posted } = setup()
  const bad = [
    ['points.get', { channel: '' }], ['points.get', { channel: 'a-b' }], ['points.get', { channel: 'x'.repeat(26) }],
    ['points.get', {}], ['points.get', null], ['watch.beat', { channel: 42 }],
    ['predictions.bet', { channel: 'a', eventId: 'e', outcomeId: 'o', points: 0 }],
    ['predictions.bet', { channel: 'a', eventId: 'e', outcomeId: 'o', points: MAX_BET + 1 }],
    ['predictions.bet', { channel: 'a', eventId: 'e', outcomeId: 'o', points: 1.5 }],
    ['predictions.bet', { channel: 'a', eventId: 'e', outcomeId: 'o', points: '10' }],
    ['predictions.bet', { channel: 'a', eventId: '', outcomeId: 'o', points: 10 }],
    ['polls.vote', { channel: 'a', pollId: 'p', choiceId: 'c' }],
    ['polls.vote', { channel: 'a', pollId: 'p', choiceId: 'c', withPoints: 'yes' }],
    ['raid.join', { channel: 'a', raidId: 'a b' }], ['raid.join', { channel: 'a', raidId: 'x'.repeat(65) }], ['raid.join', { channel: 'a' }],
    ['drops.claim', {}], ['drops.claim', { dropInstanceId: 'a b' }], ['drops.claim', { dropInstanceId: 'x'.repeat(201) }],
    ['drops.claim', { dropInstanceId: 42 }], ['drops.get', { channel: 'A B' }], ['drops.pulse', {}],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 0, title: 'T' }],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 1.5, title: 'T' }],
    ['rewards.redeem', { channel: 'a', rewardId: '', cost: 10, title: 'T' }],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 10 }],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 10, title: 'T', input: '' }],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 10, title: 'T', input: '   ' }],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 10, title: 'T', input: 'x'.repeat(MAX_REWARD_INPUT + 1) }],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 10, title: 'T', prompt: 5 }],
  ]
  for (const [op, a] of bad) {
    await assert.rejects(client.request(op, a), (e) => e instanceof ConnectError && e.code === 'bad_args', `${op} ${JSON.stringify(a)}`)
  }
  await assert.rejects(client.request('gql.raw', {}), (e) => e.code === 'unknown_op')
  await assert.rejects(client.request('__proto__', {}), (e) => e.code === 'unknown_op')
  assert.equal(posted.length, 0, 'rien n’est parti')
  assert.deepEqual(cleanArgs('predictions.bet', { channel: 'A', eventId: 'e', outcomeId: 'o', points: MAX_BET, extra: 1 }),
    { channel: 'a', eventId: 'e', outcomeId: 'o', points: MAX_BET })
  assert.deepEqual(cleanArgs('status', { anything: 1 }), {})
  // drops.claim : seulement l'instance du drop (pas de chaîne).
  assert.deepEqual(cleanArgs('drops.claim', { dropInstanceId: '1#c:2.d-3_x', channel: 'a' }), { dropInstanceId: '1#c:2.d-3_x' })
  assert.deepEqual(cleanArgs('rewards.redeem', { channel: 'A', rewardId: 'r', cost: 10, title: 'T', input: 'x'.repeat(MAX_REWARD_INPUT) }),
    { channel: 'a', rewardId: 'r', cost: 10, title: 'T', prompt: null, input: 'x'.repeat(MAX_REWARD_INPUT) })
  client.destroy()
})

test('drops et récompenses : demandes et réponses relues', async () => {
  const { client, clock, posted } = setup()
  const drops = track(client.request('drops.get', { channel: 'Rust_Streamer' }))
  const claim = track(client.request('drops.claim', { dropInstanceId: '123#camp1#d1' }))
  const pulse = track(client.request('drops.pulse', { channel: 'rust_streamer' }))
  const rewards = track(client.request('rewards.get', { channel: 'rust_streamer' }))
  // Récompense : la demande part dans l'appel même (clic de confirmation).
  const before = posted.length
  const redeem = track(client.request('rewards.redeem', { channel: 'rust_streamer', rewardId: 'r1', cost: 500, title: 'Hydrate', prompt: null, input: null }))
  assert.equal(posted.length, before + 1)
  assert.deepEqual(posted.at(-1).data.args, { channel: 'rust_streamer', rewardId: 'r1', cost: 500, title: 'Hydrate', prompt: null, input: null })
  assert.deepEqual(posted.find((p) => p.data.op === 'drops.claim').data.args, { dropInstanceId: '123#camp1#d1' })
  await clock.advance(10)
  const camp = drops.value.campaigns[0]
  assert.equal(drops.value.channelHasDrops, true)
  assert.equal(camp.endsAt, Date.parse('2026-10-30T00:00:00Z'))
  assert.deepEqual(camp.drops.map((d) => d.dropInstanceId), ['123#camp1#d1', null])
  assert.deepEqual(claim.value, { claimed: true })
  assert.deepEqual(pulse.value, { active: true, claimed: [] })
  assert.equal(rewards.value.rewards[0].color, '#00C7AC')
  assert.deepEqual(redeem.value, { balance: 800 })
  client.destroy()
})

test('récompenses automatiques (0.7.4) : relues, message replié, demandes bornées', () => {
  // Avant 0.7.4 : pas d'automatic, donc aucune tuile.
  const old = normalize('rewards.get', { balance: 5, rewards: [] })
  assert.equal(old.automatic, null)
  assert.equal(old.subscriber, null)
  const auto = (list, subscriber) => normalize('rewards.get', { balance: 5, rewards: [], automatic: list, subscriber })
  const hl = { id: '1:SEND_HIGHLIGHTED_MESSAGE', kind: 'highlight', cost: 170, enabled: true, hiddenForSubs: false, color: '#FF6905', imageUrl: 'https://static-cdn.jtvnw.net/automatic-reward-images/highlight-2.png' }
  const sm = { id: '1:SINGLE_MESSAGE_BYPASS_SUB_MODE', kind: 'subMode', cost: 300, enabled: true, hiddenForSubs: true, color: 'url(x)', imageUrl: 'http://x/y.png' }
  const got = auto([hl, sm, { ...hl, id: '1:dup' }, { ...hl, kind: 'gigantify' }, { ...hl, cost: 0 }, { ...hl, enabled: false }], false)
  assert.deepEqual(got.automatic, [
    { id: hl.id, kind: 'highlight', cost: 170, hiddenForSubs: false, color: '#FF6905', imageUrl: hl.imageUrl },
    { id: sm.id, kind: 'subMode', cost: 300, hiddenForSubs: true, color: null, imageUrl: null },
  ], 'deux sortes connues, une fois chacune, prix > 0, allumées ; couleur et image propres')
  assert.equal(got.subscriber, false)
  assert.equal(auto([], 'oui').subscriber, null)
  // Message : une ligne, 500 caractères, emoji jamais coupé.
  assert.equal(rewardMessage('  salut\n\tle   chat  '), 'salut le chat')
  assert.equal(rewardMessage('\u0007'), '')
  assert.equal(Array.from(rewardMessage('\u{1F600}'.repeat(600))).length, MAX_REWARD_MESSAGE)
  assert.equal(rewardMessage('a'.repeat(499) + ' b'), 'a'.repeat(499))
  const base = { channel: 'A', rewardId: hl.id, cost: 170 }
  assert.deepEqual(cleanArgs('rewards.message', { ...base, message: 'hello there', extra: 1 }), { channel: 'a', rewardId: hl.id, cost: 170, message: 'hello there' })
  for (const message of ['', ' hi', 'hi\nthere', 'x'.repeat(MAX_REWARD_MESSAGE + 1), 5]) {
    assert.equal(cleanArgs('rewards.message', { ...base, message }), null, JSON.stringify(message))
  }
  assert.equal(cleanArgs('rewards.message', { ...base, cost: 0, message: 'hi' }), null)
  assert.equal(cleanArgs('rewards.message', { ...base, rewardId: '', message: 'hi' }), null)
  assert.deepEqual(normalize('rewards.message', { balance: 12 }), { balance: 12 })
})

test('drops et récompenses : valeurs douteuses écartées, formes invalides refusées', () => {
  // Couleur et image finissent dans la page : seulement #hex et https.
  const r = normalize('rewards.get', { balance: 1, rewards: [{ id: 'r', title: 'T', cost: 1, requiresInput: true, enabled: true, paused: false, inStock: true, color: 'red;background:url(x)', imageUrl: 'data:image/png;base64,AA', cooldownEndsAt: 'bientôt' }] }).rewards[0]
  assert.equal(r.color, null)
  assert.equal(r.imageUrl, null)
  assert.equal(r.cooldownEndsAt, null)
  assert.equal(r.prompt, null)
  const d = normalize('drops.get', { channelHasDrops: false, campaigns: [{ id: 'c', name: 'C', drops: [{ id: 'x', name: 'X', requiredMinutes: 10, currentMinutes: 3, claimed: false, dropInstanceId: 'bad id', imageUrl: 'http://x/y.png' }] }] })
  assert.equal(d.campaigns[0].drops[0].dropInstanceId, null)
  assert.equal(d.campaigns[0].drops[0].imageUrl, null)
  assert.equal(d.campaigns[0].gameName, null)
  assert.deepEqual(normalize('drops.pulse', { active: false, claimed: ['A', 3, null, 'B'] }), { active: false, claimed: ['A', 'B'] })
  for (const bad of [
    ['drops.get', { campaigns: [] }], ['drops.get', { channelHasDrops: true }],
    ['drops.get', { channelHasDrops: true, campaigns: [{ id: 'c', drops: [{ id: 'x', claimed: false, requiredMinutes: 'dix', currentMinutes: 0 }] }] }],
    ['drops.get', { channelHasDrops: true, campaigns: [{ id: 'c', drops: [{ id: 'x', requiredMinutes: 1, currentMinutes: 0 }] }] }],
    ['drops.claim', { claimed: 'oui' }], ['drops.pulse', { active: true }], ['drops.pulse', { claimed: [] }],
    ['rewards.get', { balance: 1 }], ['rewards.get', { balance: 1, rewards: [{ id: 'r', cost: -1, requiresInput: false, enabled: true, paused: false, inStock: true }] }],
    ['rewards.get', { balance: 1, rewards: [{ id: 'r', cost: 1, enabled: true, paused: false, inStock: true }] }],
    ['rewards.redeem', { balance: 'x' }],
  ]) assert.equal(normalize(...bad), null, JSON.stringify(bad))
})

// ── Réponses ───────────────────────────────────────────────────────────────
test('réponses mal formées → erreur « internal », jamais de données inventées', async () => {
  const cases = {
    'points.get': [{ raw: { ok: true } }, { raw: { ok: true, data: null } }, { raw: { ok: true, data: [] } },
      { balance: '12', claimAvailable: true }, { balance: -1, claimAvailable: true }, { balance: 5 }],
    status: [{ enabled: true, session: null }, { enabled: 'yes', session: null, settings: { autoClaim: true, allowSpend: true } },
      { enabled: true, session: { login: 'bad login!' }, settings: { autoClaim: true, allowSpend: true } },
      { enabled: true, session: 'me', settings: { autoClaim: true, allowSpend: true } }],
    'predictions.get': [{ balance: 1, event: { id: 'e', status: 'ACTIVE', outcomes: 'x' } },
      { balance: 1, event: { id: 'e', status: 'WEIRD', outcomes: [] } },
      { balance: 1, event: { id: 'e', status: 'ACTIVE', outcomes: [] } },
      { balance: 1, event: { id: 'e', status: 'ACTIVE', outcomes: [{ title: 'no id' }] } },
      { balance: 1, event: { id: 'e', status: 'ACTIVE', outcomes: [{ id: 'o' }], self: { outcomeId: 'o' } } },
      { balance: 'x', event: null }],
    'predictions.bet': [{ balance: 1 }, { balance: 1, self: null }],
    'polls.get': [{}, { poll: { id: 'p', status: 'ACTIVE', choices: [] } }, { poll: { id: 'p', status: 'OPEN', choices: [{ id: 'c' }] } },
      { poll: { id: 'p', status: 'ACTIVE', choices: [{ id: 'c' }], self: { choiceIds: 'c' } } }],
    'raid.join': [{}, { joined: 'yes' }],
    'watch.beat': [{ balance: 1 }, { live: true, claimed: 'x' }],
    'points.claim': [{ claimed: -5, balance: 1 }],
  }
  const args = {
    'points.get': { channel: 'a' }, status: {}, 'predictions.get': { channel: 'a' }, 'polls.get': { channel: 'a' },
    'predictions.bet': { channel: 'a', eventId: 'e', outcomeId: 'o', points: 1 }, 'raid.join': { channel: 'a', raidId: 'r1' },
    'watch.beat': { channel: 'a' }, 'points.claim': { channel: 'a' },
  }
  for (const [op, list] of Object.entries(cases)) {
    for (const data of list) {
      const { client, clock } = setup({ ext: { ...GOOD, [op]: () => data } })
      const r = track(client.request(op, args[op]))
      await clock.advance(10)
      assert.ok(r.error, `${op} ${JSON.stringify(data)} devrait échouer`)
      assert.equal(r.error.code, 'internal', `${op} ${JSON.stringify(data)}`)
      client.destroy()
    }
  }
  // Erreur sans code, ou ni ok ni erreur : mal formée aussi.
  for (const raw of [{ ok: false }, { ok: false, error: {} }, { ok: false, error: { code: '' } }, { ok: 'true', data: {} }, {}]) {
    const { client, clock } = setup({ ext: { ...GOOD, 'points.get': () => ({ raw }) } })
    const r = track(client.request('points.get', { channel: 'a' }))
    await clock.advance(10)
    assert.equal(r.error?.code, 'internal', JSON.stringify(raw))
    client.destroy()
  }
})

test('réponses valides relues : champs inconnus à null, adresses d’icône en https seulement', () => {
  const p = normalize('points.get', { ...GOOD['points.get'](), extra: 'x', pointsIconUrl: 'javascript:alert(1)' })
  assert.deepEqual(p, { channelId: '42', balance: 1234, claimAvailable: true, pointsName: 'Plumes', pointsIconUrl: null, watchStreak: 7 })
  assert.equal(normalize('points.get', { balance: 0, claimAvailable: false, pointsIconUrl: 'http://x.test/a.png' }).pointsIconUrl, null)
  assert.equal(normalize('points.get', { balance: 0, claimAvailable: false }).watchStreak, null, 'série inconnue : null')
  assert.equal(normalize('points.get', { balance: 0, claimAvailable: false, watchStreak: 'x' }).watchStreak, null)
  assert.equal(normalize('points.get', { balance: 0, claimAvailable: false, channelId: null, pointsName: null }).pointsName, null)
  const s = normalize('status', GOOD.status())
  assert.deepEqual(s, { enabled: true, session: { login: 'viewer_1', userId: '123' }, settings: { autoClaim: false, allowSpend: true } })
  assert.deepEqual(normalize('status', { enabled: true, session: null, settings: { autoClaim: true, allowSpend: false } }).session, null)
  const ev = normalize('predictions.get', GOOD['predictions.get']()).event
  assert.equal(ev.createdAt, Date.parse('2026-10-20T12:00:00Z'))
  assert.equal(ev.outcomes[1].totalPoints, null, 'inconnu de Twitch : null')
  assert.equal(ev.outcomes[1].color, 'PINK')
  assert.equal(normalize('predictions.get', { balance: null, event: null }).event, null)
  const poll = normalize('polls.get', GOOD['polls.get']()).poll
  assert.deepEqual(poll.pointsVoting, { enabled: true, cost: 100 })
  assert.equal(normalize('polls.get', { poll: null }).poll, null)
  assert.deepEqual(normalize('raid.join', { joined: false }), { joined: false })
  assert.deepEqual(normalize('watch.beat', { live: false }), { live: false, claimed: null, balance: null })
  assert.equal(normalize('hello', { protocol: 1, enabled: true, version: 7 }).version, null)
})

test('erreurs de l’extension : code et message transmis, état mis à jour', async () => {
  let session = true
  const ext = {
    ...GOOD,
    status: () => ({ enabled: true, session: session ? { login: 'me', userId: '1' } : null, settings: { autoClaim: true, allowSpend: true } }),
    'points.get': () => ({ error: { code: 'no_session' } }),
    'predictions.bet': () => ({ error: { code: 'spend_disabled' } }),
    'polls.vote': () => ({ error: { code: 'twitch', message: 'NOT_ENOUGH_POINTS' } }),
    'watch.beat': () => ({ error: { code: 'disabled' } }),
  }
  const { client, clock } = setup({ ext })
  client.start()
  await clock.advance(10)
  const st = track(client.refreshStatus())
  await clock.advance(10)
  assert.equal(st.value.session.login, 'me')
  assert.deepEqual(client.state().session, { login: 'me', userId: '1' })

  const bet = track(client.request('predictions.bet', { channel: 'a', eventId: 'e', outcomeId: 'o', points: 5 }))
  await clock.advance(10)
  assert.equal(bet.error.code, 'spend_disabled')
  assert.equal(client.state().settings.allowSpend, false)

  const vote = track(client.request('polls.vote', { channel: 'a', pollId: 'p', choiceId: 'c', withPoints: true }))
  await clock.advance(10)
  assert.equal(vote.error.code, 'twitch')
  assert.equal(vote.error.detail, 'NOT_ENOUGH_POINTS')

  session = false
  const pts = track(client.request('points.get', { channel: 'a' }))
  await clock.advance(10)
  assert.equal(pts.error.code, 'no_session')
  assert.equal(client.state().session, null)

  const beat = track(client.request('watch.beat', { channel: 'a' }))
  await clock.advance(10)
  assert.equal(beat.error.code, 'disabled')
  assert.equal(client.state().availability, 'off')
  client.destroy()
})

test('abonnement aux changements, et désabonnement', async () => {
  const { client, clock } = setup()
  const a = []
  const b = []
  const offA = client.onChange((st) => a.push(st.availability))
  client.onChange(() => { throw new Error('abonné en erreur') })
  client.onChange((st) => b.push(st.availability))
  client.start()
  offA()
  await clock.advance(10)
  assert.deepEqual(a, ['detecting'])
  assert.deepEqual(b, ['detecting', 'on'], 'un abonné en erreur ne prive pas les autres')
  client.destroy()
})

test('sans fenêtre (Node), le client de la page refuse proprement', async () => {
  assert.equal(connect.state().availability, 'idle')
  connect.start()
  assert.equal(connect.state().availability, 'idle')
  await assert.rejects(connect.request('status'), (e) => e.code === 'internal')
})

test('destroy : plus d’écoute ni de minuteur', async () => {
  const { client, clock, listeners } = setup({ ext: null })
  client.start()
  const r = track(client.request('status'))
  client.destroy()
  await flush()
  assert.equal(r.error?.code, 'timeout')
  assert.equal(listeners.size, 0)
  await clock.advance(60_000)
  assert.equal(client.pendingCount(), 0)
})

// ── Version publiée : bandeau de mise à jour, comptage d'usage ────────────
const UA_FIREFOX = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:131.0) Gecko/20100101 Firefox/131.0'
const UA_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0'
/** État du client tel que le rend connect.state(), session et réglages compris. */
const cxState = (availability, version = '0.1.0', browser = 'chrome') => ({
  availability, version, browser, session: { login: 'moi', userId: '1' }, settings: { autoClaim: true, allowSpend: false },
})

test('versions comparées nombre par nombre', () => {
  assert.equal(compareVersions('0.1.0', '0.2.0'), -1)
  assert.equal(compareVersions('0.10.0', '0.9.9'), 1, 'pas en texte')
  assert.equal(compareVersions('1.0', '1.0.0'), 0)
  assert.equal(compareVersions('0.2.0', '0.2.0'), 0)
  assert.equal(compareVersions('1.2.3.4', '1.2.3'), 1)
  for (const bad of [null, undefined, '', 'v0.1.0', '0.1.0-beta', '0..1', '1.2.3.4.5', 12]) {
    assert.ok(Number.isNaN(compareVersions(bad, '0.2.0')), String(bad))
    assert.ok(Number.isNaN(compareVersions('0.2.0', bad)), String(bad))
  }
})

test('mise à jour proposée seulement à une extension détectée plus ancienne', () => {
  assert.deepEqual(updateFor(cxState('on', '0.1.0'), '0.2.0'), { latest: '0.2.0', current: '0.1.0' })
  assert.deepEqual(updateFor(cxState('off', '0.1.9'), '0.2.0'), { latest: '0.2.0', current: '0.1.9' }, 'connexion au site coupée : installée quand même')
  assert.equal(updateFor(cxState('on', '0.2.0'), '0.2.0'), null, 'à jour')
  assert.equal(updateFor(cxState('on', '0.10.0'), '0.2.0'), null, 'plus récente (développement)')
  for (const a of ['idle', 'detecting', 'absent']) assert.equal(updateFor(cxState(a, '0.1.0'), '0.2.0'), null, a)
  for (const v of [null, 'n/a']) assert.equal(updateFor(cxState('on', v), '0.2.0'), null, String(v))
  assert.equal(updateFor(cxState('on', CONNECT_LATEST)), null, 'dernière publiée par défaut')
  // Firefox : celle de Firefox Add-ons se met à jour seule, pas de bandeau.
  assert.equal(updateFor(cxState('on', '0.1.0', 'firefox'), '0.2.0'), null, 'Firefox')
  assert.equal(updateFor(cxState('on', '0.1.0', null), '0.2.0', UA_FIREFOX), null, 'Firefox d’après la page')
  assert.deepEqual(updateFor(cxState('on', '0.1.0', null), '0.2.0', UA_EDGE), { latest: '0.2.0', current: '0.1.0' }, 'Edge d’après la page')
})

test('lien d’installation : Firefox Add-ons sur Firefox, la release GitHub ailleurs', () => {
  assert.equal(installUrlFor(cxState('on', '0.2.0', 'firefox')), AMO_URL)
  assert.equal(installUrlFor(cxState('on', '0.2.0', 'chrome')), INSTALL_URL)
  assert.equal(installUrlFor(cxState('absent', null, null), UA_FIREFOX), AMO_URL, 'sans extension : navigateur de la page')
  assert.equal(installUrlFor(cxState('absent', null, null), UA_EDGE), INSTALL_URL)
  assert.match(AMO_URL, /^https:\/\/addons\.mozilla\.org\/firefox\/addon\/twitchunblock-connect\/$/)
})

test('bandeau : versions, lien de téléchargement, étapes du navigateur, texte échappé', () => {
  const upd = { latest: '0.2.0', current: '0.1.0' }
  const has = (html, key, params) => html.includes(esc(t(key, params)))
  const chrome = updateBannerHtml(upd, 'chrome')
  assert.ok(has(chrome, 'connect_update', { v: '0.2.0', cur: '0.1.0' }))
  assert.ok(chrome.includes(`href="${esc(INSTALL_URL)}"`) && chrome.includes('rel="noopener"'))
  assert.ok(has(chrome, 'connect_update_chrome') && !has(chrome, 'connect_update_firefox'))
  const firefox = updateBannerHtml(upd, 'firefox')
  assert.ok(has(firefox, 'connect_update_firefox') && !has(firefox, 'connect_update_chrome'))
  assert.ok(firefox.includes(`href="${esc(AMO_URL)}"`), 'Firefox : Firefox Add-ons')
  const unknown = updateBannerHtml(upd, null)
  assert.ok(has(unknown, 'connect_update_chrome') && has(unknown, 'connect_update_firefox'), 'navigateur inconnu : les deux')
  assert.ok(unknown.includes(`href="${esc(INSTALL_URL)}"`))
  assert.ok(chrome.includes('data-cxu-close'), 'fermable')
  assert.ok(!updateBannerHtml({ latest: '<img src=x>', current: '"><b>' }).includes('<img'), 'échappé')
})

test('comptage d’usage : version et navigateur de l’extension, ou son absence, rien d’autre', () => {
  assert.deepEqual(usageFields(cxState('on')), { ext: '0.1.0', extBrowser: 'chrome' })
  assert.deepEqual(usageFields(cxState('off', '0.2.0', 'firefox')), { ext: '0.2.0', extBrowser: 'firefox' }, 'connexion coupée : installée')
  assert.deepEqual(usageFields(cxState('absent', null, null)), { ext: 'none' })
  for (const a of ['idle', 'detecting']) assert.deepEqual(usageFields(cxState(a)), {}, `${a} : on ne sait pas encore`)
  // Navigateur pas encore donné par `hello` : celui de la page.
  assert.equal(usageFields(cxState('on', '0.1.0', null), UA_FIREFOX).extBrowser, 'firefox')
  assert.equal(usageFields(cxState('on', '0.1.0', null), UA_EDGE).extBrowser, 'chrome')
  assert.equal(usageFields(cxState('on', '0.1.0', null), 'Mozilla/5.0 (Macintosh) Version/18.0 Safari/605.1.15').extBrowser, 'other')
  // Version hors du format compté : rien (le Worker l'ignorerait).
  for (const v of [null, '1.0', '0.1.0.1', '0.1.0-beta', '9'.repeat(40)]) assert.deepEqual(usageFields(cxState('on', v)), {}, String(v))
})

test('comptage d’usage d’après la détection : hello, puis annonce seule', async () => {
  const withExt = setup()
  withExt.client.start()
  await withExt.clock.advance(10)
  assert.deepEqual(usageFields(withExt.client.state()), { ext: '1.0.0', extBrowser: 'chrome' })
  assert.deepEqual(updateFor(withExt.client.state(), '1.1.0'), { latest: '1.1.0', current: '1.0.0' })
  withExt.client.destroy()

  const { client, clock, deliver } = setup({ ext: null })
  client.start()
  await clock.advance(5000)
  assert.deepEqual(usageFields(client.state()), { ext: 'none' })
  // Installée page ouverte : l'annonce donne la version, pas le navigateur.
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1, version: '0.1.0', enabled: true })
  assert.equal(client.state().browser, null)
  assert.deepEqual(usageFields(client.state(), UA_FIREFOX), { ext: '0.1.0', extBrowser: 'firefox' })
  client.destroy()
})

// ── Lecteur (chat/connect-live.js), sans DOM : seulement ce qui s'en passe ──
/** Un ConnectLive sans vue ni document, pour une méthode à la fois. */
function fakeLive({ availability = 'on', session = { login: 'moi', userId: '1' }, ...extra } = {}) {
  let statusReads = 0
  const connect = {
    state: () => ({ availability, session, settings: { autoClaim: true, allowSpend: true } }),
    refreshStatus: async () => { statusReads++ },
  }
  const live = Object.assign(Object.create(ConnectLive.prototype), {
    channel: 'chaine', gen: 0, connect, at: { status: 0 }, busy: {}, ...extra,
  })
  return { live, statusReads: () => statusReads }
}

test('lecteur : refus « bad_args » de l’extension expliqués (prédiction fermée, points, récompense…)', () => {
  const bad = (detail) => new ConnectError('bad_args', detail)
  for (const d of ['not_active', 'eventId', 'pollId']) assert.equal(errorText(bad(d)), t('connect_err_closed'), d)
  assert.equal(errorText(bad('points')), t('connect_err_points'))
  assert.equal(errorText(bad('points'), 'reward'), t('connect_err_points'))
  assert.equal(errorText(bad('other_outcome')), t('pred_one_outcome'))
  for (const d of ['paused', 'out_of_stock', 'cooldown', 'not_enabled', 'points_disabled']) {
    assert.equal(errorText(bad(d), 'reward'), t('reward_err_unavailable'), d)
  }
  for (const d of ['cost', 'title', 'rewardId']) assert.equal(errorText(bad(d), 'reward'), t('reward_err_changed'), d)
  assert.equal(errorText(bad('input'), 'reward'), t('reward_input_needed'))
  // Raison inconnue, ou demande refusée par le site lui-même : le code, comme avant.
  assert.equal(errorText(bad('outcomeId')), t('connect_err_other', { c: 'bad_args' }))
  assert.equal(errorText(new ConnectError('bad_args')), t('connect_err_other', { c: 'bad_args' }))
  assert.equal(errorText(new ConnectError('twitch', 'NOT_ENOUGH_POINTS')), t('connect_err_points'))
  assert.equal(errorText(new ConnectError('timeout')), t('connect_err_timeout'))
})

test('lecteur : le second clic d’un double-clic ne confirme ni mise ni échange', () => {
  assert.equal(isRepeatClick({ detail: 0 }), false)   // clavier : Entrée, Espace
  assert.equal(isRepeatClick({ detail: 1 }), false)
  assert.equal(isRepeatClick({ detail: 2 }), true)
  const confirm = (detail) => ({ detail, currentTarget: {}, target: { closest: (s) => (s === '[data-cx-confirm]' ? {} : null) } })
  const { live } = fakeLive({ view: { pred: { id: 'e1' }, el: { rewards: {} } }, bet: { id: 'e1' }, rw: { step: 'confirm' } })
  let bets = 0
  let redeems = 0
  live.placeBet = () => { bets++ }
  live.redeem = () => { redeems++ }
  live.onActClick(confirm(2))
  live.onRewardsClick(confirm(2))
  assert.deepEqual([bets, redeems], [0, 0])
  for (const d of [1, 0]) { live.onActClick(confirm(d)); live.onRewardsClick(confirm(d)) }
  assert.deepEqual([bets, redeems], [2, 2])
})

test('lecteur : état relu connexion coupée ou sans session, jamais extension absente', () => {
  for (const [availability, session, reads] of [['off', null, 1], ['on', null, 1], ['absent', undefined, 0], ['detecting', undefined, 0]]) {
    const { live, statusReads } = fakeLive({ availability, session })
    live.tick()
    live.tick()   // pas plus d'une fois par STATUS_EVERY
    assert.equal(statusReads(), reads, availability)
    assert.equal(live.installed(), reads === 1, availability)
  }
})

test('lecteur : carte du sondage retirée → son compte à rebours arrêté', () => {
  const timer = setInterval(() => {}, 60_000)
  const { live } = fakeLive({ availability: 'off', session: null, view: { el: { events: { querySelector: () => null } } }, tpoll: { id: 'p' }, pollTimer: timer })
  live.renderPoll()
  clearInterval(timer)
  assert.equal(live.pollTimer, null)
})

// ── Extension 0.3.0 ──────────────────────────────────────────────────────────
test('0.3.0 : garde-fou de compte, suivi, drops à lier, compte sans pub', async () => {
  assert.equal(accountMismatch({ session: { login: 'Viewer_1' } }, 'viewer_1'), null)
  assert.deepEqual(accountMismatch({ session: { login: 'Alt_Account' } }, 'Viewer_1'), { ext: 'alt_account', site: 'viewer_1' })
  assert.equal(accountMismatch({ session: null }, 'viewer_1'), null)
  assert.equal(accountMismatch({ session: { login: 'x' } }, null), null)
  assert.equal(canAccount({ availability: 'on', session: { login: 'x' }, version: '0.2.0' }), false)
  assert.equal(canAccount({ availability: 'on', session: { login: 'x' }, version: '0.3.0' }), true)
  assert.equal(canAccount({ availability: 'off', session: { login: 'x' }, version: '0.3.0' }), false)

  const ext = {
    ...GOOD,
    status: () => ({ enabled: true, session: { login: 'alt_account', userId: '9' }, settings: { autoClaim: false, allowSpend: true } }),
    'follow.get': () => ({ following: true, followedAt: '2026-01-02T03:04:05Z' }),
    'follow.set': (a) => ({ following: a.follow }),
  }
  const { client, clock, reqs } = setup({ ext })
  const st = client.refreshStatus()
  await clock.advance(10)
  await st
  client.setSiteLogin('Viewer_1')
  assert.deepEqual(client.mismatch(), { ext: 'alt_account', site: 'viewer_1' })
  // Autre compte : ni dépense ni suivi ne partent.
  for (const [op, args] of [
    ['follow.set', { channel: 'a', follow: true }],
    ['predictions.bet', { channel: 'a', eventId: 'e', outcomeId: 'o', points: 1 }],
    ['polls.vote', { channel: 'a', pollId: 'p', choiceId: 'c', withPoints: true }],
    ['rewards.redeem', { channel: 'a', rewardId: 'r', cost: 10, title: 'T', prompt: null, input: null }],
  ]) {
    await assert.rejects(client.request(op, args), (e) => e instanceof ConnectError && e.code === 'account_mismatch', op)
    assert.equal(reqs(op).length, 0, op)
  }
  // Lectures et gains : permis.
  const g = client.request('follow.get', { channel: 'a' })
  await clock.advance(10)
  assert.deepEqual(await g, { following: true, followedAt: Date.parse('2026-01-02T03:04:05Z') })
  // Même compte des deux côtés : le suivi part.
  client.setSiteLogin('ALT_ACCOUNT')
  assert.equal(client.mismatch(), null)
  const f = client.request('follow.set', { channel: 'a', follow: false })
  await clock.advance(10)
  assert.deepEqual(await f, { following: false, followedAt: null })
  assert.deepEqual(reqs('follow.set')[0].data.args, { channel: 'a', follow: false })
  assert.equal(cleanArgs('follow.set', { channel: 'a', follow: 'yes' }), null)
  client.destroy()

  // Drops à lier : rien de réclamable, adresse https seulement.
  const linked = normalize('drops.get', { channelHasDrops: true, campaigns: [
    { id: 'c1', name: 'n', gameName: null, endsAt: null, needsLink: true, linkUrl: 'https://game.example/link', drops: [] },
    { id: 'c2', name: 'n', gameName: null, endsAt: null, needsLink: true, linkUrl: 'javascript:alert(1)', drops: [] },
    { id: 'c3', name: 'n', gameName: null, endsAt: null, linkUrl: 'https://x.example', drops: [] },
  ] })
  assert.deepEqual(linked.campaigns.map((c) => [c.needsLink, c.linkUrl]), [[true, 'https://game.example/link'], [true, null], [false, null]])
  assert.equal(errorText(new ConnectError('account_mismatch')), t('connect_err_account_mismatch'))
})

test('0.3.0 : clip, page Drops, événements du compte', async () => {
  // Arguments : instant entier en ms ; rien pour la page Drops et les événements.
  assert.deepEqual(cleanArgs('clips.create', { channel: 'A', at: 1_800_000_000_000, extra: 1 }), { channel: 'a', at: 1_800_000_000_000 })
  for (const at of [1.5, 1_800_000_000_000.5, '1800000000000', 1000, 5e12, undefined]) assert.equal(cleanArgs('clips.create', { channel: 'a', at }), null, String(at))
  assert.deepEqual(cleanArgs('drops.inventory', { channel: 'a' }), {})
  assert.deepEqual(cleanArgs('events.keep', null), {})
  // Clip : adresse refaite d'après l'identifiant relu.
  assert.deepEqual(normalize('clips.create', { slug: 'Funny-abc_1', url: 'https://evil.example/' }), { slug: 'Funny-abc_1', url: 'https://clips.twitch.tv/Funny-abc_1' })
  assert.equal(normalize('clips.create', { slug: '../x' }), null)
  // Page Drops : commencées ou non, jaquette en https, début.
  const inv = normalize('drops.inventory', { available: false, campaigns: [
    { id: 'c1', name: 'N', gameName: 'G', endsAt: '2026-11-01T00:00:00Z', started: true, startsAt: '2026-10-01T00:00:00Z', gameBoxArt: 'https://static-cdn.jtvnw.net/b.jpg', drops: [] },
    { id: 'c2', name: 'N', started: 'yes', gameBoxArt: 'http://x.example/b.jpg', drops: [] },
  ] })
  assert.deepEqual(inv.campaigns.map((c) => [c.id, c.started, c.startsAt, c.gameBoxArt]),
    [['c1', true, Date.parse('2026-10-01T00:00:00Z'), 'https://static-cdn.jtvnw.net/b.jpg'], ['c2', false, null, null]])
  assert.equal(inv.available, false)
  assert.equal(normalize('drops.inventory', { campaigns: [] }), null, 'available obligatoire')
  assert.equal(normalize('drops.inventory', { available: true, campaigns: [{ id: 'c', drops: [{ id: 'x' }] }] }), null)
  // Événements : liste fermée, champ par champ.
  assert.deepEqual(normAccountEvent({ type: 'points', channelId: '42', balance: 10, gain: 5, reason: 'WATCH', token: 'x' }),
    { type: 'points', channelId: '42', balance: 10, gain: 5, reason: 'WATCH' })
  assert.equal(normAccountEvent({ type: 'points', channelId: 'abc', balance: 10 }), null)
  assert.equal(normAccountEvent({ type: 'other', channelId: '42' }), null)
  assert.equal(normAccountEvent({ type: 'prediction', channelId: '42', result: 'MAYBE' }), null)
  assert.deepEqual(normAccountEvent({ type: 'drop', dropId: 'd', ready: true, dropInstanceId: 'bad id' }),
    { type: 'drop', dropId: 'd', channelId: null, current: null, required: null, ready: true, claimed: false, needsLink: false, dropInstanceId: null })

  // Client : événements aux abonnés ; état « events » d'après events.keep.
  let keep = { connected: true }
  const ext = { ...GOOD, 'events.keep': () => keep, 'clips.create': () => ({ slug: 'Clip-1' }) }
  const { client, clock, deliver, reqs } = setup({ ext })
  const got = []
  const off = client.onEvent((e) => got.push(e))
  deliver({ tuConnect: 1, dir: 'event', event: { type: 'chest', channelId: '42', claimed: true, balance: 50 } })
  deliver({ tuConnect: 1, dir: 'event', event: { type: 'evil' } })
  deliver({ tuConnect: 1, dir: 'event', event: { type: 'chest', channelId: '42' } }, { from: 'https://evil.example' })
  deliver({ tuConnect: 2, dir: 'event', event: { type: 'chest', channelId: '42' } })
  assert.deepEqual(got, [{ type: 'chest', channelId: '42', claimed: true, balance: 50 }])
  const k = client.request('events.keep')
  await clock.advance(10)
  assert.deepEqual(await k, { connected: true })
  assert.equal(client.state().events, true)
  keep = { error: { code: 'no_session' } }
  const k2 = track(client.request('events.keep'))
  await clock.advance(10)
  assert.equal(k2.error.code, 'no_session')
  assert.equal(client.state().events, false)
  // Clip : un compte d'extension différent de celui du site → rien ne part.
  const st = client.refreshStatus()
  await clock.advance(10)
  await st
  client.setSiteLogin('someone_else')
  await assert.rejects(client.request('clips.create', { channel: 'a', at: 1_800_000_000_000 }), (e) => e.code === 'account_mismatch')
  assert.equal(reqs('clips.create').length, 0)
  client.setSiteLogin('viewer_1')
  const c = client.request('clips.create', { channel: 'a', at: 1_800_000_000_000 })
  await clock.advance(10)
  assert.deepEqual(await c, { slug: 'Clip-1', url: 'https://clips.twitch.tv/Clip-1' })
  off()
  deliver({ tuConnect: 1, dir: 'event', event: { type: 'chest', channelId: '42', claimed: false } })
  assert.equal(got.length, 1, 'désabonné')
  client.destroy()
})

test('lecteur : événements du compte — solde, coffre, un seul « +50 », progression des drops', () => {
  const { live } = fakeLive({
    view: { el: { points: { querySelector: () => null }, rewards: { querySelector: () => null } } },
    points: { channelId: '42', balance: 100, claimAvailable: true, name: null, icon: null, streak: null },
    drops: { channelHasDrops: true, campaigns: [{ id: 'c', drops: [{ id: 'd1', currentMinutes: 10, requiredMinutes: 60 }] }] },
  })
  let dropsPainted = 0
  live.renderPoints = () => {}
  live.updateActBalance = () => {}
  live.dropsChanged = () => { dropsPainted++ }
  live.at = { status: 0, pred: 5, drops: 5 }
  live.accountEvent({ type: 'points', channelId: '42', balance: 150, gain: 50, reason: 'CLAIM' })
  assert.equal(live.points.balance, 150)
  assert.equal(live.gain, 50)
  // Le même gain redit tout de suite (réponse de watch.beat) : un seul « +50 ».
  live.gain = null
  live.gained(50)
  assert.equal(live.gain, null)
  // Autre chaîne : rien.
  live.accountEvent({ type: 'points', channelId: '7', balance: 1, gain: 1, reason: null })
  assert.equal(live.points.balance, 150)
  // Coffre réclamé par l'extension, puis un coffre à réclamer ici.
  live.accountEvent({ type: 'chest', channelId: '42', claimed: true, balance: 150 })
  assert.equal(live.points.claimAvailable, false)
  live.accountEvent({ type: 'chest', channelId: '42', claimed: false, balance: null })
  assert.equal(live.points.claimAvailable, true)
  // Drops : progression en place, puis relus après une réclamation.
  live.accountEvent({ type: 'drop', dropId: 'd1', channelId: '42', current: 43, required: 60, ready: false, claimed: false, needsLink: false, dropInstanceId: null })
  assert.equal(live.drops.campaigns[0].drops[0].currentMinutes, 43)
  assert.equal(dropsPainted, 1)
  live.accountEvent({ type: 'drop', dropId: 'd1', channelId: '42', current: null, required: null, ready: false, claimed: true, needsLink: false, dropInstanceId: null })
  assert.equal(live.at.drops, 0)
  live.accountEvent({ type: 'prediction', channelId: '42', eventId: 'e', result: 'WIN', points: 10 })
  assert.equal(live.at.pred, 0)
  clearTimeout(live.gainTimer)
  // Un drop annoncé une fois, même dit par la pulsation et par l'événement.
  assert.equal(freshDrop('Casque'), true)
  assert.equal(freshDrop('Casque'), false)
  assert.equal(freshDrop(''), false)
})

// ── Extension 0.5.0 ──────────────────────────────────────────────────────────
test('0.5.0 : identité dans le chat, badge global et badge de la chaîne', async () => {
  assert.equal(canIdentity({ availability: 'on', session: { login: 'x' }, version: '0.4.2' }), false)
  assert.equal(canIdentity({ availability: 'on', session: { login: 'x' }, version: '0.5.0' }), true)
  assert.equal(canIdentity({ availability: 'on', session: null, version: '0.5.0' }), false)
  assert.equal(canIdentity({ availability: 'off', session: { login: 'x' }, version: '0.5.0' }), false)

  // Réponse relue : jeu ou version illisibles et doublons écartés, image https seulement.
  const got = normalize('identity.get', { selected: 'premium/1', available: [
    { badgeSet: 'premium', badgeVersion: '1', title: 'Prime Gaming', imageUrl: 'https://static-cdn.jtvnw.net/badges/v1/a/1' },
    { badgeSet: 'premium', badgeVersion: '1', title: 'Doublon', imageUrl: null },
    { badgeSet: 'turbo', badgeVersion: '1', title: '', imageUrl: 'javascript:alert(1)' },
    { badgeSet: 'bad set', badgeVersion: '1', title: 'x', imageUrl: null },
    'nope',
  ] })
  assert.deepEqual(got, { selected: 'premium/1', available: [
    { badgeSet: 'premium', badgeVersion: '1', key: 'premium/1', title: 'Prime Gaming', imageUrl: 'https://static-cdn.jtvnw.net/badges/v1/a/1' },
    { badgeSet: 'turbo', badgeVersion: '1', key: 'turbo/1', title: 'turbo', imageUrl: null },
  ] })
  assert.equal(normalize('identity.channel', { available: [], selected: 'a/b/c' }).selected, null)
  assert.equal(normalize('identity.get', { selected: null }), null)
  assert.deepEqual(normalize('identity.setGlobal', { selected: 'glhf-pledge/1' }), { selected: 'glhf-pledge/1' })
  assert.equal(normalize('identity.setChannel', { selected: '' }), null)

  // Arguments vérifiés avant tout envoi.
  assert.deepEqual(cleanArgs('identity.get', { anything: 1 }), {})
  assert.deepEqual(cleanArgs('identity.channel', { channel: 'Streamer_One' }), { channel: 'streamer_one' })
  assert.deepEqual(cleanArgs('identity.setGlobal', { badgeSet: 'premium', badgeVersion: '1', extra: true }), { badgeSet: 'premium', badgeVersion: '1' })
  assert.deepEqual(cleanArgs('identity.setChannel', { channel: 'A', badgeSet: 'bits', badgeVersion: '1000' }), { channel: 'a', badgeSet: 'bits', badgeVersion: '1000' })
  for (const [op, args] of [
    ['identity.setGlobal', { badgeSet: 'pre mium', badgeVersion: '1' }], ['identity.setGlobal', { badgeSet: 'premium' }],
    ['identity.setGlobal', { badgeSet: 'premium', badgeVersion: 1 }], ['identity.setGlobal', { badgeSet: 'x'.repeat(65), badgeVersion: '1' }],
    ['identity.setChannel', { badgeSet: 'bits', badgeVersion: '1000' }], ['identity.channel', {}],
  ]) assert.equal(cleanArgs(op, args), null, `${op} ${JSON.stringify(args)}`)

  // Autre compte que celui du site : le choix ne part pas ; la lecture, si.
  const ext = {
    ...GOOD,
    status: () => ({ enabled: true, session: { login: 'alt_account', userId: '9' }, settings: { autoClaim: false, allowSpend: true } }),
    'identity.get': () => ({ available: [{ badgeSet: 'premium', badgeVersion: '1', title: 'Prime Gaming', imageUrl: null }], selected: null }),
    'identity.setGlobal': (a) => ({ selected: `${a.badgeSet}/${a.badgeVersion}` }),
    'identity.setChannel': (a) => ({ selected: `${a.badgeSet}/${a.badgeVersion}` }),
  }
  const { client, clock, reqs } = setup({ ext })
  const st = client.refreshStatus()
  await clock.advance(10)
  await st
  client.setSiteLogin('Viewer_1')
  for (const [op, args] of [['identity.setGlobal', { badgeSet: 'premium', badgeVersion: '1' }], ['identity.setChannel', { channel: 'a', badgeSet: 'bits', badgeVersion: '1000' }]]) {
    await assert.rejects(client.request(op, args), (e) => e instanceof ConnectError && e.code === 'account_mismatch', op)
    assert.equal(reqs(op).length, 0, op)
  }
  const g = client.request('identity.get')
  await clock.advance(10)
  assert.equal((await g).available[0].key, 'premium/1')
  client.setSiteLogin('alt_account')
  const s = client.request('identity.setGlobal', { badgeSet: 'premium', badgeVersion: '1' })
  await clock.advance(10)
  assert.deepEqual(await s, { selected: 'premium/1' })
  assert.deepEqual(reqs('identity.setGlobal')[0].data.args, { badgeSet: 'premium', badgeVersion: '1' })
  client.destroy()
})

test('0.6.0 : Mon proxy — numéros annoncés, liste du proxy, fenêtre de l’extension', async () => {
  // Numéros relus : 1 à 5, sans doublon, triés ; rien d’autre.
  assert.deepEqual(cleanProxyList([3, 1, 3, 9, 0, 2.5, '1', 5]), [1, 3, 5])
  assert.deepEqual(cleanProxyList('1,2'), [])
  // Utilisables : extension 0.6.0, branchée ; pas besoin de session twitch.tv.
  assert.deepEqual(proxySlots({ availability: 'on', version: '0.6.0', session: null, proxies: [1, 3] }), [1, 3])
  assert.deepEqual(proxySlots({ availability: 'on', version: '0.5.1', proxies: [1] }), [])
  assert.deepEqual(proxySlots({ availability: 'off', version: '0.6.0', proxies: [1] }), [])
  assert.equal(canProxy({ availability: 'on', version: '0.6.0', proxies: [] }), false)
  assert.equal(canProxy({ availability: 'on', version: '0.6.1', proxies: [2] }), true)
  // hello et annonce : les numéros entrent dans l’état ; connexion coupée : aucun.
  const ext = { ...GOOD, hello: () => ({ protocol: 1, version: '0.6.0', enabled: true, browser: 'firefox', proxies: [2, 1, 7] }) }
  const { client, clock, deliver, reqs } = setup({ ext })
  client.start()
  await clock.advance(50)
  assert.deepEqual(client.state().proxies, [1, 2])
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1, version: '0.6.0', enabled: true, proxies: [4] })
  assert.deepEqual(client.state().proxies, [4])
  deliver({ tuConnect: 1, dir: 'hello', protocol: 1, version: '0.6.0', enabled: false, proxies: [4] })
  assert.deepEqual(client.state().proxies, [])
  client.destroy()
  // Arguments : un numéro de 1 à 5, la chaîne en minuscules ; rien d’autre ne part.
  assert.deepEqual(cleanArgs('proxy.master', { channel: 'Streamer', slot: 2, url: 'x' }), { channel: 'streamer', slot: 2 })
  for (const slot of [0, 6, '1', 1.5, undefined]) assert.equal(cleanArgs('proxy.master', { channel: 'a', slot }), null, String(slot))
  assert.deepEqual(cleanArgs('proxy.settings', { anything: 1 }), {})
  // Réponses relues : les variantes de hq.master, sans compte ; fenêtre ouverte.
  const variants = [{ id: 'A'.repeat(22), name: '1080p60', source: true, width: 1920, height: 1080, fps: 60, bandwidth: 6_000_000, codecs: 'avc1.64002A,mp4a.40.2' }]
  assert.deepEqual(normalize('proxy.master', { variants, account: { adFree: true } }), { variants })
  assert.equal(normalize('proxy.master', { variants: [] }), null)
  assert.deepEqual(normalize('proxy.settings', { opened: true }), { opened: true })
  assert.equal(normalize('proxy.settings', {}), null)
  // proxy.settings part tout de suite, dans le clic.
  const b = setup({ ext: { ...GOOD, 'proxy.settings': () => ({ opened: true }) } })
  const p = b.client.request('proxy.settings')
  assert.equal(b.reqs('proxy.settings').length, 1, 'envoyée sans attendre')
  await b.clock.advance(10)
  assert.deepEqual(await p, { opened: true })
  b.client.destroy()
  assert.ok(reqs('proxy.master').length === 0)
})


test('recap.get (0.7.0) : arguments, réponse relue, canRecap', () => {
  assert.deepEqual(cleanArgs('recap.get', { year: null }), { year: null })
  assert.deepEqual(cleanArgs('recap.get', undefined), { year: null })
  assert.deepEqual(cleanArgs('recap.get', { year: 2025 }), { year: 2025 })
  for (const year of [2022, 2101, '2025', 2025.5]) assert.equal(cleanArgs('recap.get', { year }), null, String(year))
  const got = normalize('recap.get', {
    year: 2026, years: [2026, 2025, 2024, 2023, 'x', 1999],
    recap: {
      viewer: {
        hoursWatched: 512.3, daysWatched: 201, chats: -1, subsGifted: null, hypeTrains: 2, clips: 5,
        channels: [{ login: 'streamer_one', name: 'Streamer_One', avatar: 'https://static-cdn.jtvnw.net/a.png', hours: 120.5, chats: 42, points: null },
          { login: 'Bad Login', name: 'x' }, { login: 'other', avatar: 'https://evil.example/a.png' }],
        categories: [{ id: '509658', name: 'Just Chatting', displayName: 'Just Chatting', boxArt: 'javascript:alert(1)' }, { displayName: '' }],
        emotes: [{ id: '25', text: 'Kappa', count: 77 }, { id: 'bad id', text: 'x', count: 1 }],
      },
      creator: null, error: null,
    },
  })
  assert.deepEqual(got, {
    year: 2026, years: [2026, 2025, 2024, 2023],
    recap: {
      viewer: {
        hoursWatched: 512.3, daysWatched: 201, chats: null, subsGifted: null, hypeTrains: 2, clips: 5,
        channels: [{ login: 'streamer_one', name: 'Streamer_One', avatar: 'https://static-cdn.jtvnw.net/a.png', hours: 120.5, chats: 42, points: null },
          { login: 'other', name: 'other', avatar: null, hours: null, chats: null, points: null }],
        categories: [{ id: '509658', name: 'Just Chatting', displayName: 'Just Chatting', boxArt: null }],
        emotes: [{ id: '25', text: 'Kappa', count: 77 }],
      },
      creator: null, error: null,
    },
  })
  assert.deepEqual(normalize('recap.get', { year: null, years: [], recap: null }), { year: null, years: [], recap: null })
  assert.equal(normalize('recap.get', { year: 2026 }), null)
  const st = (version) => ({ availability: 'on', session: { login: 'a', userId: '1' }, version })
  assert.equal(canRecap(st('0.6.0')), false)
  assert.equal(canRecap(st('0.7.0')), true)
  assert.equal(canRecap({ ...st('0.7.0'), session: null }), false)
})

test('recs.get (0.7.3) : arguments, réponse relue, canRecs', () => {
  assert.deepEqual(cleanArgs('recs.get', {}), {})
  assert.deepEqual(cleanArgs('recs.get', undefined), {})
  const ok = { login: 'chan_one', displayName: 'Chan_One', avatar: 'https://static-cdn.jtvnw.net/jtv_user_pictures/a-profile_image-70x70.png',
    title: 'Hello', game: 'Just Chatting', gameId: '509658', viewers: 1200, startedAt: '2026-12-22T10:00:00Z', tags: ['English'] }
  const got = normalize('recs.get', { channels: [
    ok,
    { ...ok, login: 'chan_one', displayName: 'Doublon' },
    { login: 'Bad Login' },
    { login: 'chan_two', displayName: '', avatar: 'https://evil.example/a.png', title: 7, game: null, gameId: 'x', viewers: -1, startedAt: 'hier', tags: 'a' },
    null,
  ] })
  assert.deepEqual(got, { channels: [
    { ...ok, startedAt: '2026-12-22T10:00:00.000Z' },
    { login: 'chan_two', displayName: 'chan_two', avatar: null, title: null, game: null, gameId: null, viewers: null, startedAt: null, tags: [] },
  ] })
  assert.equal(normalize('recs.get', {}), null)
  assert.equal(normalize('recs.get', { channels: Array.from({ length: 30 }, (_, i) => ({ login: `c${i}` })) }).channels.length, 12)
  const st = (version, session = { login: 'a', userId: '1' }) => ({ availability: 'on', session, version })
  assert.equal(canRecs(st('0.7.2')), false)
  assert.equal(canRecs(st('0.7.3')), true)
  assert.equal(canRecs(st('0.7.3', undefined)), true, 'session pas encore demandée : tentée')
  assert.equal(canRecs(st('0.7.3', null)), false, 'sans session twitch.tv')
  assert.equal(canRecs({ ...st('0.7.3'), availability: 'off' }), false)
})

// --- Recommandations (recs.js) : fausse Twitch, faux client de l'extension ---
function fakeRecsEnv({ ext = null, twitch = null } = {}) {
  let now = 1_000_000
  const calls = []
  const store = new Map()
  const storage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) }
  const listeners = new Set()
  let st = { availability: 'absent', version: null, session: undefined }
  const extCalls = []
  const conn = {
    state: () => st,
    mismatch: () => null,
    onChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn) },
    request: async (op, args) => {
      extCalls.push(op)
      if (!ext) throw new ConnectError('unknown_op')
      return ext(op, args)
    },
    set(patch) { st = { ...st, ...patch }; for (const fn of listeners) fn(st) },
  }
  const item = (login, extra = {}) => ({ __typename: 'PersonalSectionChannel', user: { id: '1', login, displayName: login.toUpperCase(), profileImageURL: `https://static-cdn.jtvnw.net/jtv_user_pictures/${login}-profile_image-70x70.png` },
    content: { __typename: 'Stream', id: '9', title: `t ${login}`, viewersCount: 100, createdAt: '2026-12-22T09:00:00Z', game: { id: '33', displayName: 'Game' }, freeformTags: [{ name: 'Tag' }], ...extra } })
  const fetchFn = async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push({ url, headers: init.headers, body })
    if (twitch) return twitch(body)
    const similar = body.query.includes('SIMILAR_SECTION')
    const items = similar ? [item(body.variables.ch), item('near_one'), item('near_two')] : [item('rec_a'), item('rec_b'), { __typename: 'PersonalSectionGame' }]
    return { ok: true, json: async () => ({ data: { personalSections: [{ type: similar ? 'SIMILAR_SECTION' : 'RECOMMENDED_SECTION', items }] } }) }
  }
  let updates = 0
  let language = 'fr'
  const recs = createRecs({ fetchFn, storage, connect: conn, lang: () => language, now: () => now, onUpdate: () => { updates++ } })
  return { recs, calls, extCalls, conn, store, item, advance: (ms) => { now += ms }, updates: () => updates, setLang: (l) => { language = l } }
}

test('recommandations : requête de twitch.tv sans compte, X-Device-Id stable, langue du site', async () => {
  const env = fakeRecsEnv()
  // Détection de l'extension en cours : rien ne part.
  env.conn.set({ availability: 'detecting' })
  assert.equal(env.recs.forYou(), null)
  assert.equal(env.calls.length, 0)
  env.conn.set({ availability: 'absent' })
  assert.equal(env.recs.forYou(), null)
  await flush()
  assert.equal(env.calls.length, 1)
  const c = env.calls[0]
  assert.equal(c.url, 'https://gql.twitch.tv/gql')
  assert.deepEqual(c.body, { query: RECS_QUERY }, 'document anonyme, sans operationName')
  assert.equal(c.headers['Client-Id'], 'kimne78kx3ncx6brgo4mv6wki5h1ko')
  assert.equal(c.headers['Content-Type'], 'text/plain;charset=UTF-8')
  assert.equal(c.headers['Accept-Language'], 'fr-FR')
  assert.match(c.headers['X-Device-Id'], /^[0-9a-f]{32}$/)
  assert.equal(env.store.get(DEVICE_KEY), c.headers['X-Device-Id'], 'gardé dans ce navigateur')
  assert.ok(env.updates() >= 1)
  const list = env.recs.forYou()
  assert.deepEqual(list.map((s) => s.login), ['rec_a', 'rec_b'], 'seules les chaînes en direct')
  assert.deepEqual(list[0], { login: 'rec_a', name: 'REC_A', avatar: 'https://static-cdn.jtvnw.net/jtv_user_pictures/rec_a-profile_image-70x70.png', title: 't rec_a', game: 'Game',
    gameId: '33', viewers: 100, thumb: 'https://static-cdn.jtvnw.net/previews-ttv/live_user_rec_a-{width}x{height}.jpg', startedAt: '2026-12-22T09:00:00.000Z', tags: ['Tag'] })
  // Gardée 5 min : pas de nouvelle demande avant.
  env.advance(RECS_TTL - 1)
  env.recs.forYou()
  await flush()
  assert.equal(env.calls.length, 1)
  env.advance(1)
  env.recs.forYou()
  await flush()
  assert.equal(env.calls.length, 2)
  assert.equal(env.calls[1].headers['X-Device-Id'], c.headers['X-Device-Id'], 'même identifiant d\'appareil')
  // Autre langue du site : relue dans cette langue.
  env.setLang('zh-Hant')
  env.recs.forYou()
  await flush()
  assert.equal(env.calls[2].headers['Accept-Language'], 'zh-TW')
  assert.equal(acceptLanguage('ar'), 'ar')
  assert.equal(acceptLanguage('xx'), 'en-US')
})

test('recommandations : regardent aussi, nom vérifié, sans la chaîne elle-même, gardées par chaîne', async () => {
  const env = fakeRecsEnv()
  env.conn.set({ availability: 'absent' })
  assert.equal(env.recs.similar('Bad"Login'), null)
  assert.equal(env.recs.similar('x'.repeat(26)), null)
  assert.equal(env.calls.length, 0, 'nom refusé : rien ne part')
  assert.equal(env.recs.similar('Some_Channel'), null)
  await flush()
  assert.equal(env.calls.length, 1)
  assert.deepEqual(env.calls[0].body, { query: SIMILAR_QUERY, variables: { ch: 'some_channel' } }, 'la chaîne en variable, jamais dans le texte')
  assert.ok(!SIMILAR_QUERY.includes('some_channel'))
  assert.deepEqual(env.recs.similar('some_channel').map((s) => s.login), ['near_one', 'near_two'])
  env.recs.similar('some_channel')
  await flush()
  assert.equal(env.calls.length, 1, 'gardée pour cette chaîne')
  env.recs.similar('other_channel')
  await flush()
  assert.equal(env.calls.length, 2, 'une autre chaîne : sa propre liste')
})

test('recommandations : échec ou liste vide → rien, et pas de nouvel essai avant 2 min', async () => {
  let fail = true
  const env = fakeRecsEnv({ twitch: async () => (fail ? { ok: false, status: 500, json: async () => ({}) } : { ok: true, json: async () => ({ data: { personalSections: [] } }) }) })
  env.conn.set({ availability: 'absent' })
  env.recs.forYou()
  env.recs.similar('chan')
  await flush()
  assert.equal(env.calls.length, 2)
  assert.equal(env.recs.forYou(), null)
  assert.equal(env.recs.similar('chan'), null)
  await flush()
  assert.equal(env.calls.length, 2, 'pas de boucle serrée')
  env.advance(RETRY_AFTER)
  fail = false
  env.recs.forYou()
  env.recs.similar('chan')
  await flush()
  assert.equal(env.calls.length, 4)
  assert.deepEqual(env.recs.forYou(), [], 'liste vide : rien à montrer')
  assert.deepEqual(env.recs.similar('chan'), [])
  // POPULAR_SECTION seule : prise en repli.
  assert.deepEqual(sectionStreams([{ type: 'POPULAR_SECTION', items: [env.item('pop_one')] }], 'RECOMMENDED_SECTION').map((s) => s.login), ['pop_one'])
  assert.deepEqual(sectionStreams(null, 'RECOMMENDED_SECTION'), [])
})

test('recommandations : la liste du compte par l\'extension 0.7.3, sinon celle sans compte', async () => {
  const mine = [{ login: 'own_one', displayName: 'Own_One', avatar: null, title: 'T', game: 'G', gameId: '1', viewers: 5, startedAt: null, tags: [] }]
  let extAnswer = () => ({ channels: mine })
  const env = fakeRecsEnv({ ext: (op) => extAnswer(op) })
  env.conn.set({ availability: 'on', version: '0.7.3', session: { login: 'me', userId: '1' } })
  env.recs.forYou()
  await flush()
  assert.deepEqual(env.extCalls, ['recs.get'])
  assert.equal(env.calls.length, 0, 'rien demandé à Twitch depuis la page')
  assert.deepEqual(env.recs.forYou().map((s) => s.login), ['own_one'])
  // Extension trop ancienne : directement la liste sans compte.
  const old = fakeRecsEnv({ ext: () => { throw new Error('jamais') } })
  old.conn.set({ availability: 'on', version: '0.7.2', session: { login: 'me', userId: '1' } })
  old.recs.forYou()
  await flush()
  assert.deepEqual(old.extCalls, [])
  assert.equal(old.calls.length, 1)
  // Refus de l'extension (pas de session) : la liste sans compte, une seule fois.
  const anon = fakeRecsEnv({ ext: () => { anon.conn.set({ session: null }); throw new ConnectError('no_session') } })
  anon.conn.set({ availability: 'on', version: '0.7.3', session: undefined })
  anon.recs.forYou()
  await flush(); await flush()
  assert.deepEqual(anon.extCalls, ['recs.get'])
  assert.equal(anon.calls.length, 1)
  assert.deepEqual(anon.recs.forYou().map((s) => s.login), ['rec_a', 'rec_b'])
  await flush()
  assert.equal(anon.calls.length, 1, 'pas relue aussitôt sous la nouvelle façon de lire')
  // Liste du compte vide : celle sans compte.
  extAnswer = () => ({ channels: [] })
  env.advance(RECS_TTL)
  env.recs.forYou()
  await flush(); await flush()
  assert.equal(env.calls.length, 1)
  assert.deepEqual(env.recs.forYou().map((s) => s.login), ['rec_a', 'rec_b'])
})
