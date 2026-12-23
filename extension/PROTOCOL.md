# TwitchUnblock Connect — site ↔ extension protocol (v1)

Reference document shared by the extension (`extension/` folder of the web repository)
and the site (`public/assets/js`). Both sides MUST follow it to the letter. A copy lives
in `extension/PROTOCOL.md`.

The protocol stays at version 1: extension 0.2.0 adds two operations to it
(`hq.master`, `hq.playlist`, higher qualities). The site only asks for them from an
extension that announces 0.2.0 or later (`version` of `hello`); 0.1.0 would answer
`unknown_op`. Extension 0.3.0 adds `follow.get`, `follow.set`, `clips.create`,
`drops.inventory` and `events.keep` (with the account's events, a new message from the
extension to the page), tells in `hq.master` whether Twitch serves ads to the account
(`account`), and marks in `drops.get` the campaigns whose game account isn't linked
(`needsLink`, `linkUrl`); the site only relies on them with 0.3.0 or later. Extension
0.5.0 adds the chat identity (`identity.get`, `identity.channel`, `identity.setGlobal`,
`identity.setChannel`); the site only asks for it with 0.5.0 or later.
Extension 0.6.0 adds My proxy: `proxy.master` and `proxy.settings`, the numbers of the
usable proxies in `hello` and in the announcement (`proxies`), and the error code
`proxy`; the site only asks for them with 0.6.0 or later.
Extension 0.7.0 adds `recap.get` (the yearly Twitch Recap) and 0.7.3 `recs.get` (the
account's “Live channels” recommendations); the site only asks for each from that
version on, and falls back to its own anonymous list when `recs.get` is missing or fails.
Extension 0.7.4 adds Twitch's automatic rewards “Highlight My Message” and “Send a Message
in Sub-Only Mode” (`automatic` and `subscriber` in `rewards.get`, and `rewards.message`);
the site only shows them when `rewards.get` gives `automatic`.

## Security principles

- The Twitch session (`auth-token` cookie) and the `Client-Integrity` token NEVER leave
  the extension's background: not to the page, not to the content script, not in a log,
  not on disk. `auth-token` is read again from the cookies on every use; the integrity
  token lives in `storage.session` (memory only, not readable by content scripts).
- The account's playback token (`streamPlaybackAccessToken` obtained with the session),
  the usher address that carries it and the addresses of the live's playlists don't
  leave the background either. Since 0.2.0, one thing more goes to the page: for higher
  qualities (1440p and above), **the content of the account's live playlists,
  rewritten** (`hq.playlist`), that is the addresses of the video segments (and of the
  initialization file) on Twitch's CDN, with the playback tags (durations, sequence
  numbers, dates, ad breaks). Why: Twitch only serves 1440p to an account's playback
  token, and the page can read neither usher (no CORS header for its origin) nor the
  playlists (refused, 403, as soon as a foreign Origin header is present) itself; the
  segments, it can (CDN open to any origin, no cookie). A segment address gives at most
  a few seconds of that live, nothing about the account; a variant's opaque id is only
  good for asking the extension for its playlist, as long as the same session is logged
  in (6 h at most). The rest of the playlists (`X-TV-TWITCH-*` attributes of ad breaks:
  ad tracking and signed addresses; triggers, playback session, IP address of the master
  playlist; unknown tags) stays in the extension. No `declarativeNetRequest`: the page
  gets no right to read Twitch by itself.
- My proxy (0.6.0): the proxies set in the extension's window (address, username,
  password; `storage.local`) never leave the background: the site only learns their
  numbers (`proxies` of `hello`). Through a proxy go the live's anonymous playback token,
  usher's list and the variants' playlists (HTTPS through `CONNECT`, encrypted end to end
  with Twitch), never the segments. The page gets the same thing as for higher
  qualities: opaque variant ids, then each playlist rewritten (`hq.playlist`). The site
  can't set, read or change a proxy: settings stay in the extension's window.
- The site can only ask for a CLOSED LIST of operations (below). No free GQL request,
  no generic relay.
- The content script is only injected on the allowed origins, top frame only
  (`all_frames: false`):
  - `https://twitchunblock-web.pages.dev/*` (production, on Cloudflare Pages since
    0.4.2; `https://twitchunblock.vercel.app` before, until Vercel paused the account)
  - `https://twitchunblock.tech/*` (since 0.7.1: the website's own domain, same site;
    the pages.dev address keeps working)
  - `https://test-17d298.twitchunblock-web.pages.dev/*` (Cloudflare Pages preview of
    the test branch) — ONLY in the repository's `extension/` folder, loaded by hand for
    tests. Since 0.3.0 the published packages (releases, AMO) are built without it
    (`dev/release.mjs`): content script, host permissions, and therefore the origins the
    background and the window read from the manifest.
  Nothing else: no `*.pages.dev`, no other preview of the project, no localhost.
- Since 0.3.0, the session also goes to `wss://hermes.twitch.tv` — Twitch's own
  WebSocket, the one twitch.tv uses — in the `authenticate` message, to receive the
  account's events (`events.keep`). Nothing else is sent there: subscriptions to the
  account's topics only. What comes back is reduced to a closed list of numbers and
  ids before it reaches the page (see Events).
- The background checks everything again: `sender.id === runtime.id`, origin of
  `sender.url` in the list above, `sender.frameId === 0`, types and bounds of every
  argument.
- Operations that spend points (`predictions.bet`, `polls.vote`, `rewards.redeem`,
  `rewards.message`):
  refused if the “Bets, votes and rewards from the site” setting is off, or without a
  real click. Since 0.3.0, ONE real click per request: the content script listens to
  `click` events in the capture phase and keeps only trusted ones (`isTrusted`, which a
  page script can't fake); a spend needs `navigator.userActivation.isActive`, a trusted
  click less than 5 s old, and that click not already used by another request (before,
  the browser's activation, true for a few seconds after any click, let several spends
  through). `follow.set`, `clips.create`, `identity.setGlobal` and `identity.setChannel`
  (account actions, not spends) need the same click, but not that setting.
- The site itself refuses spends, `follow.set`, `clips.create` and `identity.set*` when the extension's twitch.tv account
  isn't the one logged in on the site (error `account_mismatch`, never sent to the
  extension): they would go to another account than the site's follows and chat. The site also shows its own
  confirmation (amount, choice) before sending. A spend is never sent to Twitch more
  than 30 s after the request (beyond that: `timeout`), so that the answer arrives
  before the site's 45 s.
- Settings are only changed in the extension's window, never by the page.

## Transport

Page ↔ content script: `window.postMessage(msg, location.origin)`. Each side ignores any
message where `event.source !== window`, `event.origin !== location.origin`, or
`msg.tuConnect !== 1`. Content script ↔ background: `runtime.sendMessage`.

- Request (page → extension):
  `{ tuConnect: 1, dir: "req", id: "<string ≤ 64 chars>", op: "<op>", args: { … } }`
- Response (extension → page):
  `{ tuConnect: 1, dir: "res", id, ok: true, data: { … } }`
  or `{ tuConnect: 1, dir: "res", id, ok: false, error: { code: "<code>", message: "<short text, optional>" } }`
- Announcement (extension → page), sent by the content script when it loads, and again
  when a setting changes in the extension's window:
  `{ tuConnect: 1, dir: "hello", protocol: 1, version: "<extension version>", enabled: <bool>, proxies: [ <1 to 5> ] }`
  (`proxies`, 0.6.0: numbers of the usable proxies — set, and allowed under Firefox — in
  order; empty when the connection to the site is off)
- Event (extension → page, 0.3.0), while the site keeps asking for them (`events.keep`):
  `{ tuConnect: 1, dir: "event", event: { type, … } }`. The background sends it to the
  site's tabs (`tabs.sendMessage`, top frame only); the content script only relays one
  coming from its own background (no `sender.tab`), field by field, after checking it
  against the closed list below; the site checks it again.

Detection on the site's side: listen for announcements, and send `hello` at 0 s, 0.5 s,
1.5 s and 3 s as long as no answer has arrived. Timeout per request: 15 s (45 s for an
operation that may have to get an integrity token: `points.claim`, `watch.beat`,
`predictions.bet`, `polls.vote`, `raid.join`, `drops.claim`, `drops.pulse`,
`rewards.redeem`, `rewards.message`, `hq.master`, `follow.set`, `clips.create`, `identity.setGlobal`,
`identity.setChannel`), and for `recap.get` (0.7.0: a few requests the first time).

After an install or an update of the extension, the content script is injected again
into the site's tabs that are already open; the old one (orphaned under Chrome) no
longer answers.

## Operations (closed list)

`channel` = the channel's Twitch login, `^[a-z0-9_]{1,25}$` (the site lowercases it).

1. `hello` `{}` → `{ protocol: 1, version, enabled, browser: "chrome" | "firefox", proxies: [ <1 to 5> ] }`
   (`proxies` since 0.6.0)
2. `status` `{}` → `{ enabled, session: { login, userId } | null, settings: { autoClaim, allowSpend } }`
3. `points.get` `{ channel }` →
   `{ channelId, balance, claimAvailable, pointsName: string | null, pointsIconUrl: string | null, watchStreak: number | null }`
   (`watchStreak`: watch streak on this channel, same request as iOS
   `BatchGetWatchStreaks` in `LiveEventsService.swift`; `null` if unknown)
4. `points.claim` `{ channel }` → `{ claimed: <points earned or null>, balance }`
   (the background re-reads the available chest itself; error `no_claim` if there is none)
5. `watch.beat` `{ channel }` → `{ live: bool, balance: number | null, claimed: number | null }`
   Sends the “minute-watched” event like the iOS app (`ChannelPointsService.startWatchPresence`).
   The site calls it every 60 s while a live plays (main player only, not paused, not
   for a VOD). At most one beat counted per 50 s per channel. If the “Claim
   automatically” setting is on and a chest is there, it is claimed and `claimed` gives
   the gain.
6. `predictions.get` `{ channel }` →
   `{ balance, event: null | { id, title, status: "ACTIVE" | "LOCKED" | "RESOLVE_PENDING" | "RESOLVED" | "CANCELED", createdAt, windowSeconds, winningOutcomeId: string | null, outcomes: [ { id, title, color: "BLUE" | "PINK", totalPoints, totalUsers } ], self: null | { outcomeId, points } } }`
7. `predictions.bet` `{ channel, eventId, outcomeId, points }` (spend) →
   `{ balance, self: { outcomeId, points } }`
   Checks: integer 1 … 250,000, ≤ balance, event ACTIVE, outcome of this event, no bet
   already placed on ANOTHER outcome.
8. `polls.get` `{ channel }` →
   `{ poll: null | { id, title, status: "ACTIVE" | "COMPLETED" | "TERMINATED" | "ARCHIVED", startedAt, durationSeconds, totalVotes, choices: [ { id, title, votes } ], pointsVoting: { enabled, cost }, self: null | { choiceIds: [ … ], votes } } }`
9. `polls.vote` `{ channel, pollId, choiceId, withPoints: bool }` (spend if `withPoints`, and
   always subject to the real click and the setting) → `{ poll: <same shape as polls.get> }`

10. `raid.join` `{ channel, raidId }` → `{ joined: bool }`
   Joins the raid that the watched channel launches (`JoinRaid` mutation, `input: { raidID }`),
   which gives the raid points bonus, as on twitch.tv. Not a spend: no real click
   required, but subject to the “Connection to the site” setting. `raidId`:
   `^[A-Za-z0-9-]{1,64}$`. At most once per raid (same `raidId` → cached answer), and 1
   per 30 s per channel. The site calls it as soon as it gets the raid announcement
   (`raid_update_v2`, `raid.id` field) on the watched channel, before following the raid.

11. `drops.get` `{ channel }` →
   `{ channelHasDrops: bool, campaigns: [ { id, name, gameName: string | null, endsAt: string | null, drops: [ { id, name, imageUrl: string | null, requiredMinutes, currentMinutes, claimed: bool, dropInstanceId: string | null } ], needsLink?: true, linkUrl?: string | null } ] }`
   Active drops campaigns on this channel with the account's progress (taken from iOS
   `Sources/Services/Drops.swift`: `refresh`, `refreshAvailable`, `refreshSession`,
   `campaign(_:)`). Non-null `dropInstanceId` = claimable drop. 0.3.0: a campaign whose
   game account isn't linked gets `needsLink: true` and `linkUrl` (https, or null), and
   none of its drops has a `dropInstanceId` (claiming it could lose the reward; automatic
   claiming and the app already skip it).
12. `drops.claim` `{ dropInstanceId }` → `{ claimed: bool }`
   `DropsPage_ClaimDropRewards` mutation (`claimHash` hash from Drops.swift), with the
   integrity token. Not a spend: no real click required. `dropInstanceId`:
   `^[A-Za-z0-9#._:-]{1,200}$`. 1 per 5 s.
13. `drops.pulse` `{ channel }` → `{ active: bool, claimed: [ <names of the claimed drops> ] }`
   Moves drops forward like the iOS “pulse” (Drops.swift: `start`, `run`, `poll`,
   `lowestVariant`, `playbackToken`): playlist of the lowest quality obtained WITH the
   account's session, then a HEAD request for each new segment (nothing is downloaded
   or played). The site calls it every 10 s while a live plays whose channel has drops
   (`channelHasDrops`), main player only, not paused. At most 1 per 8 s per channel. If
   “Claim automatically” is on and a drop becomes claimable, it is claimed and its name
   is in `claimed`. The playlist's signed address stays in the background
   (`storage.session`).
14. `rewards.get` `{ channel }` →
   `{ balance, rewards: [ { id, title, cost, prompt: string | null, requiresInput: bool, enabled: bool, paused: bool, inStock: bool, cooldownEndsAt: string | null, color: string | null, imageUrl: string | null } ] }`
   The channel's custom rewards (iOS: `ChannelPointsService.fetchRewards`).
   0.7.4 adds `automatic: [ { id, kind: "highlight" | "subMode", cost, enabled: true, hiddenForSubs: bool, color: string | null, imageUrl: string | null } ]`
   and `subscriber: bool | null`: Twitch's automatic rewards read in the same public
   request (`automaticRewards`), only `SEND_HIGHLIGHTED_MESSAGE` (`highlight`) and
   `SINGLE_MESSAGE_BYPASS_SUB_MODE` (`subMode`), only when the channel turned them on;
   `cost` is the channel's price, or Twitch's default one (`defaultCost`) when the channel
   kept it; `color` the channel's, or Twitch's default. `subscriber` (is the account
   subscribed to the channel, `user(login).self.subscriptionBenefit`, read with the
   session, kept 10 min) is only read when `subMode` is in the list; `null` otherwise or
   when Twitch doesn't answer.
15. `rewards.redeem` `{ channel, rewardId, cost, title, prompt: string | null, input: string | null }`
   (SPEND: real click + “Bets, votes and rewards” setting) → `{ balance }`
   Same mutation and same fields as iOS (`ChannelPointsService.redeem`), with the
   integrity token. Checks: reward read again and existing, enabled, not paused, in
   stock, not on cooldown, cost identical to the one read again, ≤ balance; `input`
   required if `requiresInput` (1 to 200 characters) and forbidden otherwise. Twitch
   error → `twitch` with its code.
15b. `rewards.message` `{ channel, rewardId, cost, message }` (0.7.4)
   (SPEND: real click + “Bets, votes and rewards” setting) → `{ balance }`
   Sends a chat message through one of the automatic rewards of `rewards.get`:
   `sendHighlightedChatMessage` (`highlight`) or `sendChatMessageThroughSubscriberMode`
   (`subMode`), written in clear like `rewards.redeem` (`channelID`, `cost`, `message`,
   `transactionID`; values escaped), with the integrity token. `message`: one line of 1 to
   500 characters (code points), no control character, no space at either end (the site
   folds it). Checks: reward read again and existing among the automatic ones, enabled,
   cost identical to the one read again, ≤ balance; `subMode` refused to a subscriber
   (the mode doesn't stop them: the points would be lost). Twitch error (`error { code }`)
   → `twitch` with its code. The message then arrives in the chat by itself (IRC
   `msg-id=highlighted-message` or `skip-subs-mode-message`).
16. `hq.master` `{ channel, codecs }` (0.2.0) →
   `{ variants: [ { id, name, source: bool, width, height, fps, bandwidth, codecs } ], account: { adFree: bool, subscriber: bool } }`
   (`account` since 0.3.0: what Twitch wrote in the account's playback token — `adFree`
   when `hide_ads` is true or `show_ads` false, never from `turbo` alone, which a channel
   can refuse; `subscriber` from `subscriber`. The site then plays the whole live through
   the account when it is ad-free.)
   The live's list ON BEHALF OF THE ACCOUNT with the higher qualities (Enhanced
   Broadcasting: 1440p and above, sometimes in HEVC or AV1), like the iOS app
   (`TwitchAPI.swift`: `HigherQualities`, `usherLiveLinks`): the account's playback
   token (with the integrity token if Twitch asks for one), then usher with
   `supported_codecs`. `codecs`: 1 to 3 values from the closed list `av1`, `h265`,
   `h264`, no duplicates, `h264` included (what the browser decodes, chosen by the
   site); sent to Twitch in that order. One entry per variant (20 at most), in the
   list's order: `id` (22 random letters and digits), `name` (“1440p60”, “1080p60”,
   “audio_only”: VIDEO, STABLE-VARIANT-ID or IVS-NAME, otherwise size and frame rate),
   `source` (the original), `width` and `height` (0 for audio only), `fps` (0 if
   unknown), `bandwidth` (bits/s), `codecs` (CODECS attribute). No address. A variant
   whose playlist isn't on `*.playlist.ttvnw.net` or `*.hls.ttvnw.net`, or without
   CODECS, is dropped. Anonymous or refused token → `twitch` `playback_token` (nothing
   is asked from usher); playback refused to the account → `twitch` `forbidden`; usher
   404 → `offline`.
17. `hq.playlist` `{ id }` (0.2.0) → `{ playlist }`
   Playlist of the variant `id`, read by the extension (the page can't) and rewritten
   tag by tag; nothing else gets through:
   `#EXTM3U`, `#EXT-X-VERSION`, `#EXT-X-TARGETDURATION`, `#EXT-X-MEDIA-SEQUENCE`,
   `#EXT-X-DISCONTINUITY-SEQUENCE`, `#EXT-X-PLAYLIST-TYPE`,
   `#EXT-X-INDEPENDENT-SEGMENTS`, `#EXT-X-DISCONTINUITY`, `#EXT-X-GAP`,
   `#EXT-X-ENDLIST`, `#EXT-X-PROGRAM-DATE-TIME`, `#EXTINF` (duration, title of at most
   64 safe characters), `#EXT-X-BYTERANGE`, `#EXT-X-MAP` (URI, BYTERANGE),
   `#EXT-X-TWITCH-PREFETCH`, `#EXT-X-DATERANGE` of class `twitch-stitched-ad` (ID,
   CLASS, START-DATE, END-DATE, DURATION, PLANNED-DURATION only), and the segment
   addresses. Every address must be written out in full in the playlist (a relative
   address is never resolved against the variant's signed one), in https, on
   `*.ttvnw.net`, `*.twitchcdn.net`, `*.jtvnw.net` or `*.twitchsvc.net`, without being
   usher, `*.playlist.ttvnw.net`, a `/playlist/`, `/trigger/` or `/api/` path, a
   `.m3u8`, nor carrying `sig`, `token`, `nauth` or `nauthsig`: otherwise a segment
   becomes a gap (`#EXT-X-GAP` and a dummy address `https://gap.invalid/<n>.ts`, never
   requested), a prefetch announcement is dropped, and an unreadable initialization
   file gets the whole playlist refused (`twitch` `bad_response`). Unknown id, older
   than 6 h, or given for another session → `bad_args` `expired`; playlist 404 →
   `offline`; other status → `twitch` `http_<status>`.

18. `follow.get` `{ channel }` (0.3.0) → `{ following: bool, followedAt: string | null }`
   Whether the account follows the channel (query of iOS `FollowButton_User`,
   `TwitchGQL.swift`, sent in clear: `user(login) { id self { follower { followedAt } } }`).
   Unknown channel → `twitch` `channel_not_found`.
19. `follow.set` `{ channel, follow: bool }` (0.3.0, real click, not subject to the spend
   setting) → `{ following }`
   `FollowButton_FollowUser` (`input: { disableNotifications: false, targetID }`) or
   `FollowButton_UnfollowUser` (`input: { targetID }`), the app's hashes, with the
   integrity token. Status read again first: already in the wanted state, nothing is
   sent. Done only if the mutation's field is an object without `error` and, for a follow,
   with a non-null `follow`; otherwise `twitch` with Twitch's code (`UNKNOWN` without
   one). The site asks for a confirmation before unfollowing.
20. `clips.create` `{ channel, at }` (0.3.0, real click, not subject to the spend
   setting) → `{ slug, url }`
   Clips the live at the instant `at` (integer, milliseconds since 1970, between 1.5e12
   and 4.1e12: the date of the image the site shows, a few seconds behind Twitch), like
   the iOS app (`ClipCreator.swift`): the live's broadcast is read publicly
   (`user(login) { id stream { id createdAt } }`), `offsetSeconds` = `at` − `createdAt`
   (0 at least), then the `CreateClip` mutation in clear with
   `{ broadcasterID, broadcastID, offsetSeconds }` and the integrity token — or, when
   Twitch's schema refuses that form (unknown field), `{ broadcasterID, offsetSeconds }`;
   never two clips for one request. `slug`: `^[A-Za-z0-9_-]{3,120}$`, `url`:
   `https://clips.twitch.tv/<slug>`. Not live → `offline`; Twitch's refusal read by
   words: not live → `offline`, rate → `rate_limited`, clips turned off or restricted
   → `twitch` `CLIPS_DISABLED`, otherwise `twitch` with the code. 1 per 10 s.
21. `drops.inventory` `{}` (0.3.0) →
   `{ campaigns: [ { <campaign of drops.get>, started: bool, startsAt: string | null, gameBoxArt: string | null } ], available: bool }`
   The account's Drops page (iOS `DropsView`): all its campaigns, started ones first
   (inventory, with progress), then the open campaigns not started yet (dashboard),
   ordered by end date, 50 at most. The dashboard needs an integrity token, and a read
   never opens a tab to get one: without a kept token, `available` is false and only the
   started campaigns are there. A campaign whose game account isn't linked has
   `needsLink`, `linkUrl` and no `dropInstanceId`, as in `drops.get`.
22. `events.keep` `{}` (0.3.0) → `{ connected: bool }`
   The site wants the account's events: the background opens (or keeps) its connection
   to Hermes for 90 s more after this request. The site asks every 25 s while a tab of
   it is visible or plays a live. `connected`: authenticated and subscribed to the
   topics `community-points-user-v1`, `predictions-user-v1` and `user-drop-events`
   (`<topic>.<user id>`). Hermes refusing the session → no new attempt for 10 min;
   connection lost → new attempts (2 s, then doubled up to 60 s); session changed or
   gone, or connection to the site turned off → closed. With “Claim automatically”,
   a chest announced by Hermes is claimed right away (`ClaimCommunityPoints`), and so is
   a drop that becomes claimable — never one whose game account isn't linked.
23. `identity.get` `{}` (0.5.0) →
   `{ available: [ { badgeSet, badgeVersion, title, imageUrl: string | null } ], selected: "<badgeSet>/<badgeVersion>" | null }`
   The account's chat identity (iOS `ChatIdentity.swift`): the global badges Twitch
   gives it (Prime Gaming, Turbo, an event…) and the one shown next to its name in every
   chat, on Twitch too. Read with the session, in clear:
   `currentUser { availableBadges { setID version title imageURL } selectedBadge { setID version } }`.
   `badgeSet` and `badgeVersion`: `^[A-Za-z0-9_-]{1,64}$` (other badges left out);
   `title`: 100 characters at most, the set's name when Twitch gives none; `imageUrl`:
   https only. 100 badges at most, no duplicate.
24. `identity.channel` `{ channel }` (0.5.0) → `{ available: [ … ], selected }` (same shape)
   The badges the account can show in that channel's chat (subscription, bits…) and the
   one chosen there: `user(login) { id self { availableBadges { … } selectedBadge { … } } }`.
   Unknown channel → `twitch` `channel_not_found`.
25. `identity.setGlobal` `{ badgeSet, badgeVersion }` (0.5.0, real click, not subject to
   the spend setting) → `{ selected }`
   The iOS app's mutation, in clear, values written in it (nothing to escape), an
   anonymous document sent without `operationName`, like a redemption (Twitch refuses an
   `operationName` that names no operation of the document):
   `selectGlobalBadge(input: { badgeSetID, badgeSetVersion }) { user { id } }`, with the
   integrity token. The badges are read again first: a badge Twitch doesn't give the
   account is never asked for (`twitch` `BADGE_NOT_AVAILABLE`); already chosen, nothing
   is sent. Done only if the mutation's field is an object with `user`.
26. `identity.setChannel` `{ channel, badgeSet, badgeVersion }` (0.5.0, real click, not
   subject to the spend setting) → `{ selected }`
   Same for one channel: `selectChannelBadge(input: { channelID, badgeSetID, badgeSetVersion }) { user { id } }`,
   `channelID` read again as in op 24.

27. `proxy.master` `{ channel, slot }` (0.6.0) → `{ variants: [ <same shape as hq.master> ] }`
   The live's list through the proxy `slot` (integer, 1 to 5, set in the extension's
   window), like `proxyLiveLinks` of the iOS app (`TwitchAPI.swift`): anonymous playback
   token asked like Streamlink (`streamPlaybackAccessToken`, `platform: "site"`,
   `playerType: "embed"`, no Device-ID, no session, sent in clear), then usher without
   `supported_codecs` (Twitch stops an anonymous token at 1080p), both through the proxy.
   No twitch.tv session needed. The variants are kept like those of `hq.master`, with
   their proxy: `hq.playlist` reads them through it, without a session either. Errors:
   `proxy` with `not_configured`, `permission` (Firefox: `proxy` permission not
   granted), `busy` (another proxy serves a live: one at a time), `conflict` (Chrome's
   proxy held by another extension or a policy), `unreachable` (no answer: address, port,
   network, timeout), `auth` (credentials missing or refused, 407), `refused_<status>`
   (Twitch's token or usher refused through it); `offline` (usher 404); `twitch`
   `forbidden` (playback refused from the proxy's country) or `bad_response`.
   Routing: Chrome — a PAC script for the whole browser (`chrome.proxy.settings`), set
   only while a live plays through the proxy and taken off 10 s after its last playlist:
   usher, `*.playlist.ttvnw.net`, the exact host of the proxy's other playlists, and
   `gql.twitch.tv` for the time of a token request (the account's own token too, drops and
   1440p, since its playlists go through the proxy as well during that time); Firefox —
   `proxy.onRequest`, only the extension's own requests to these addresses. The proxy's
   credentials are given when it answers 407 (`webRequest.onAuthRequired`), once per
   request.
28. `proxy.settings` `{}` (0.6.0, real click) → `{ opened: true }`
   Opens the extension's window in a tab, at its proxies (`popup.html?tab=1#proxies`):
   the site's button to set them up. 1 per 3 s.
29. `recap.get` `{ year }` (0.7.0) →
   `{ year: number | null, years: [ <latest year> … 2023 ], recap: null | { viewer, creator, error: string | null } }`
   with `viewer`: `null | { hoursWatched, daysWatched, chats, subsGifted, hypeTrains, clips, channels: [ { login, name, avatar: string | null, hours, chats, points } ], categories: [ { id: string | null, name, displayName, boxArt: string | null } ], emotes: [ { id, text, count } ] }`
   and `creator`: `null | { hoursStreamed, streams, peakViewers, hoursWatchedByViewers, newFollowers, newSubs, chatMessages, clips, hypeTrains, newAffiliate: bool, newPartner: bool, categories: [ <same shape> ] }`.
   The account's yearly Twitch Recap, like the twitch.tv/annual-recap page
   (`annualRecap(channelID: <account id>, options: { year: YEAR_<year> })`, read with the
   session). Numbers are `null` when Twitch doesn't give them; at most 10 channels,
   categories and emotes; images from `static-cdn.jtvnw.net` only. `year`: integer 2023 to
   2100, or `null` for the latest; a year later than the latest gives the latest. The query
   is written for the year asked and repairs itself: a field Twitch doesn't have that year
   (`Cannot query field "…" on type "…"`) is removed at the `path` Twitch gives, and the
   query is sent again (20 times at most). The latest year is found alone: the current
   year if Twitch has it (`YEAR_<year>` in its enum) and it has numbers for this account,
   else the year before — nothing to change each December. Read at most every 30 min per
   year (the latest year: every 6 h).
30. `recs.get` `{}` (0.7.3) →
   `{ channels: [ { login, displayName, avatar: string | null, title: string | null, game: string | null, gameId: string | null, viewers: number | null, startedAt: string | null, tags: [ <string> ] } ] }`
   The live channels Twitch recommends to the account, the list of twitch.tv's “Live
   channels” column (`personalSections`, section `RECOMMENDED_SECTION`, context
   `platform: "web"`, `clientApp: "twilight"`, `location: "home"`), read with the session,
   in clear, as an anonymous document (no `operationName`), with the `X-Device-Id` of the
   other requests (twitch.tv's `unique_id` cookie) and the browser's language in
   `Accept-Language`; no integrity token. `items` is a union: only `PersonalSectionChannel`
   items whose `content` is a `Stream` are kept; `POPULAR_SECTION` is taken if Twitch gives
   only that one. 12 channels at most (Twitch gives 10), no duplicate; `login`
   `^[a-z0-9_]{1,25}$` (lowercased, others left out); `displayName` 64 characters at most
   (the login when empty); `avatar` from `static-cdn.jtvnw.net` only; `title` 300
   characters at most; `game` the category's display name (100 characters at most);
   `gameId` digits only; `viewers` a whole number ≥ 0; `startedAt` an ISO date; `tags` 10
   at most, 40 characters each. Nothing usable: `{ channels: [] }`. One list asked from
   Twitch per minute at most: within the minute, the same answer (kept in `storage.session`,
   so a restart of the background gives it too); after a failure, `rate_limited` until the
   minute is over. The site doesn't need a click for it.

Events (`dir: "event"`, closed list; unknown Twitch fields → `null`):

- `{ type: "points", channelId, balance, gain: number | null, reason: string | null }`
  (points earned or spent; `reason`: Twitch's `reason_code`, `WATCH`, `CLAIM`…)
- `{ type: "chest", channelId, claimed: bool, balance: number | null }` (chest available:
  claimed by the extension, or left to claim)
- `{ type: "prediction", channelId, eventId: string | null, result: "WIN" | "LOSE" | "REFUND", points }`
  (points won, or the bet given back)
- `{ type: "drop", dropId, channelId: string | null, current: number | null, required: number | null, ready: bool, claimed: bool, needsLink: bool, dropInstanceId: string | null }`
  (progress; or a drop that became claimable: claimed by the extension, ready to claim
  with its `dropInstanceId`, or waiting for its game account to be linked)

Unknown Twitch fields: `null`, never made up.

## Error codes

`disabled` (connection to the site turned off in the extension), `no_session` (not
logged in to twitch.tv in this browser), `needs_activation` (spend without a real
click), `spend_disabled`, `bad_args`, `unknown_op`, `rate_limited`, `integrity`
(integrity token can't be obtained), `twitch` (`message` = Twitch's error code),
`offline` (channel not live), `no_claim`, `timeout`, `internal`.
`proxy` (0.6.0: My proxy; `message`: `not_configured`, `permission`, `busy`, `conflict`,
`unreachable`, `auth`, `refused_<status>`).

`message` of `bad_args` (stable values, which the site can translate):

- shape of the request, refused by the content script or the background: `id`, `args`
  (not an object, or more than 8 fields), or the name of the unknown or malformed field
  (`channel`, `eventId`, `outcomeId`, `points`, `pollId`, `choiceId`, `withPoints`,
  `raidId`, `dropInstanceId`, `rewardId`, `cost`, `title`, `prompt`, `input`,
  `codecs`, `badgeSet`, `badgeVersion`, and `id` for the variant id of `hq.playlist`);
- `hq.playlist`: `expired` (unknown id, older than 6 h, or from another session: ask
  for `hq.master` again);
- `predictions.bet`: `eventId` (not the current prediction), `not_active` (not
  ACTIVE), `outcomeId` (unknown outcome), `points` (more than the balance),
  `other_outcome` (bet already placed on another outcome);
- `polls.vote`: `pollId` (not the current poll), `not_active`, `choiceId` (unknown
  choice), `withPoints` (voting with points not open on this poll), `points` (cost
  greater than the balance);
- `rewards.redeem`: `points_disabled` (points turned off on the channel), `rewardId`
  (unknown reward), `not_enabled`, `paused`, `out_of_stock`, `cooldown`, `cost`
  (cost different from the one read again), `title` (different title), `points` (cost
  greater than the balance), `input` (input missing, empty, or given without being
  asked for);
- `rewards.message` (0.7.4): `points_disabled`, `rewardId` (not one of the two automatic
  rewards), `not_enabled` (turned off, or `subMode` for a subscriber), `cost`, `points`.

`message` of `twitch`: Twitch's code (`NOT_ENOUGH_POINTS`…, `UNKNOWN` if it can't be
read), otherwise `channel_not_found`, `BADGE_NOT_AVAILABLE` (`identity.set*`), `network`, `bad_response`, `http_<status>`,
`validate`, `validate_<status>`, `playback_token` and `forbidden` (`hq.master`), or a
cleaned-up Twitch message (80 characters at most).

## Rate limits (background)

Reads (`*.get`, `status`): at most one Twitch request per 3 s per channel (otherwise a
cached answer); `points.claim`: 1 per 10 s; `watch.beat`: 1 per 50 s per channel;
`raid.join`: 1 per 30 s per channel; `drops.claim`: 1 per 5 s; `drops.pulse`: 1 per
8 s per channel; spends: 1 per 3 s; `follow.set`: 1 per 3 s; `identity.setGlobal` and
`identity.setChannel`: 1 per 3 s together; `clips.create`: 1 per 10 s; `proxy.master` (0.6.0): one list per 10 s, per channel and per proxy (otherwise the same answer); `proxy.settings`: 1 per 3 s; `recs.get` (0.7.3): one list asked from Twitch per minute (otherwise the same answer; after a failure, `rate_limited`); `hq.master`: one list asked from Twitch per 10 s,
per channel and per choice of codecs (otherwise the same answer, same ids); all
together: 60 requests a minute, beyond that `rate_limited`.

`hq.playlist` has its own budget, outside the 60: the player re-reads the live's
playlist every 2 to 6 s during playback, and must not starve the site of its other
operations. At most one read from Twitch per second per variant (otherwise the same
playlist), and 240 requests a minute, beyond that `rate_limited`. Variant ids are kept
6 h at most, 48 in all; beyond 48, the least recently READ go first (0.3.0: not the
oldest, which could be the ones the player is reading). On `expired`, the site asks for
`hq.master` again and plays the new ids.

## Settings (extension's window, local storage, no secret)

- “Connection to the TwitchUnblock site” (on by default)
- “Claim automatically (chests and drops)” (on by default; key `autoClaim`; also for
  the chests and drops announced by Hermes, 0.3.0)
- “Bets, votes and rewards from the site” (on by default, always subject to the real
  click; key `allowSpend`)
- “My proxy” (0.6.0): up to 5 HTTP proxies (key `proxies`: number → `{ address, user,
  password }`). The one secret in local storage: the proxy's password, which only goes to
  that proxy. Under Firefox, adding the first one asks for the optional `proxy` permission.

Spends subject to the real click: `predictions.bet`, `polls.vote`, `rewards.redeem`,
`rewards.message` (0.7.4).
Timeouts on the site's side (see Transport): 45 s also for `raid.join`, `drops.claim`,
`drops.pulse` and `hq.master` (which may get an integrity token for the account's
playback token), `rewards.redeem` and `rewards.message`. Yet the site only waits a few seconds for
`hq.master` when a live starts: beyond that, it plays the usual source, and the
integrity token obtained in the meantime serves the next live.

## Higher qualities on the site's side (0.2.0)

The site's “Higher qualities (1440p and above)” setting, off by default, offered only
with an extension 0.2.0 or later, turned on and with a session. The account's list is
asked for at the same time as the usual source, with H.264, and HEVC or AV1 only if the
browser decodes them in hardware (`navigator.mediaCapabilities`); it is only kept if it
goes above 1080p. The player then reads the playlists through `hq.playlist` and the
segments directly. During a Twitch ad break on the account's stream (account without a
sub or Turbo), it switches to the usual source without ads, then comes back (like the
app). Never for multi-live, downloads or “Open in…”.

## My proxy on the site's side (0.6.0)

The proxies announced by `hello` become sources of the site's order (Settings → Player:
“My proxy”, “My proxy 2”…, first to begin with), like “My proxy” in the apps. Main player
only (never multi-live, downloads or “Open in…”). The site asks `proxy.master` for the
proxies in their order, at the same time as the usual sources under Firefox, after the
account's list under Chrome (one proxy setting for the whole browser), and plays the first
one that answers if it comes before the source the Worker found in the order (or if none
answered); the Worker's links stay for a Twitch ad break on the proxy's stream (as for the
account's stream) and for “Open in…”. An account without ads (subscriber, Turbo) still
goes first.
