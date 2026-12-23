# TwitchUnblock — Web: full documentation

Everything about the website, the Worker, the relays, the LG TV app, the
Discord bot and self-hosting, in detail. The short version is the
[README](README.md).

**Contents:** [Features](#features) ·
[TwitchUnblock Connect](#twitchunblock-connect-browser-extension) ·
[LG TV](#lg-tv-webos) · [Settings reference](#settings-reference) ·
[Repository layout](#repository-layout) ·
[How it works](#how-it-works) · [Usage count](#usage-count) ·
[Configuration](#configuration) · [Deployment](#deployment)
([Worker](#worker-cloudflare), [fallback Worker](#fallback-worker-daily-limit),
[daily quota reserve](#daily-quota-reserve), [database backup](#database-backup-daily),
[your own Worker](#your-own-worker-from-the-settings-no-rebuild),
[video relay](#video-relay-on-your-own-server-vps),
[Discord bot](#discord-bot-feedback-alerts-releases),
[reading reports](#reading-reports-from-your-computer),
[self-hosting with Docker](#self-hosting-with-docker)) · [Credits](#credits)

---

## Features

### Home
- **Top streams**, in your language or worldwide — no login required. The globe menu next to them picks the language right there (the same choice as Settings → General → Top streams). More load as you scroll (30 at a time; the extra cards stay put during the background refresh)
- **Lists keep loading as you scroll**: Top, categories, a category's lives, a channel's VODs and clips load their next page by themselves when you get near the bottom (800 px ahead). The “Load more” button stays for the keyboard, screen readers and lists too short to scroll; each page loads once, and nothing retries by itself after an error
- **Search from Home**: a search bar at the top of Home, like the Streamer tab (suggestions as you type, arrow keys); a channel opens in the Streamer tab. It suggests categories too, under their own heading (up to 4, hidden ones left out, a name with a space like “just chatting” works): one opens its page
- **× to clear a search** (asked for on Discord): the search fields (Home, Streamer, the player's bar, Categories, Top's tag) get a × once something is typed; it empties the field and what it showed — on the Streamer tab, the channel's page goes too, back to the recent channels. Chrome's and Safari's own ×, which only emptied the text, is hidden; Firefox had none
- **Followed channels** once logged in with Twitch, with profile pictures
- **Followed channels column** (screens 1200 px wide or more): the followed channels that are live, in a column on the left like on Twitch — profile picture, name, category, red dot and viewers — on Home and while watching (the player makes room for it, except in theatre mode, which covers it). Same list and order as Following (pinned first), refreshed every minute while it's on screen, even during a live or on another tab; the channel being watched is highlighted, the live's title shows on hover. Hovering a row (or reaching it with the keyboard) shows a pin in place of the viewers: one click pins or unpins the channel (asked for in a report), and pinned channels keep a small pin on their picture; on a touch screen, the pin stays visible after the viewers. The button at its top closes it, the one at the left of the top bar (or of the player's bar) brings it back — kept on that device only (`followRail`, in the backup, not synced). The arrow at its top shrinks it to the profile pictures, like Twitch's narrow column (asked for in a report): the name, title, category and viewers then show next to a picture when you hover it or reach it with the keyboard; the arrow brings the full column back, and closing it doesn't change its form (`followRailMini`, kept the same way) Its bottom links to my Ko-fi
- **Live channels for you** and **… viewers also watch** (recommendations, like twitch.tv's left column): under the followed channels in the column, **Live channels for you** lists about ten lives Twitch recommends — the ones of your Twitch account with the TwitchUnblock Connect extension 0.7.3 or later logged in to twitch.tv (`recs.get`), otherwise those Twitch gives without an account, in the site's language; the same list shows as cards under the Following tab's grid on Home. Channels you follow (account or device, pinned included) are left out, and so are hidden channels, tags and categories (the crossed-out eye works on these cards too). While a live plays (player open, not minimized) or on a channel's page, **{channel}'s viewers also watch** lists 5 similar lives first, without that channel. Each row is like a followed one (picture, name, category, viewers; a click opens the live); shrunk to the pictures, a line separates the sections. Asked from Twitch only while they're on screen: the site's own request is twitch.tv's (`personalSections`, `RECOMMENDED_SECTION` or `SIMILAR_SECTION`, no account), with a random device ID kept in this browser (`tu_twitch_device_id`); lists kept 5 min (for you) and 10 min per channel (also watch), refreshed with the followed list. An empty list or a failed request shows nothing; a failure waits 2 min before trying again. Settings → General → **Recommendations** hides them
- **Pinned streamers**: the pin on a followed channel's card (or at the end of its offline row, or on hover in the followed channels column) keeps it at the top of Following; their lives are sorted among themselves by viewers (Settings → General → **Pinned sorted by viewers**, on by default, kept on the device and not synced; off, the order you pinned them in)
- **Followed channels order** (Settings → General; asked for on the Discord to-do): *By viewers* (default, like Twitch) or **Most watched**, the channels you watch most on this device first. Every minute a live or a VOD plays (mini player included; not clips or multi-live) counts for its channel, even while *By viewers* is picked, so the order makes sense as soon as you switch; the score halves every 30 days, so a channel you stopped watching slowly moves down. Kept in `tu_watch_time` (300 channels at most), on this device only: not synced, not in the backup. Pinned channels stay first; the followed channels column and the Offline tab follow the same order (the Offline tab then by name)
- **Continue watching**: VODs you started, with their progress bar
- **Streams as a list** (the list button, or Settings → General → *Streams as a list*): lives in a list like on Twitch, thumbnail on the left, on Home and in categories
- Live durations and viewer counts kept up to date (channels followed on this device too, without an account)
- **Stream tags** under every live (language, DropsEnabled…), like on Twitch
- **Categories**: every game and the ones you follow, then the lives in each — filterable by language (all, or a single one), a choice kept for every category, and by **tag** (the field next to the language; asked for in a report, like on twitch.tv): one tag or several separated by spaces, a live must carry all of them. Twitch does the filtering (`freeformTags`, without case); the next pages Helix gives when Twitch refuses them without an account are filtered here. The field suggests the tags most carried by the loaded lives, and the tag is forgotten when you open another category; a category's lives don't repeat its name under each card. Followed categories get their viewers 15 at a time (`getCategoriesByIds`): since November 2026, Twitch refuses a GQL request with more than 15 aliases, and the single request for up to 60 returned nothing. Logged in, **Followed** also lists the categories your Twitch account follows, after the ones followed here: they are public, read from your username without any session (`getUserFollowedCategories`); the **Follow** button only changes the site’s own list
- **Top streams by tag** (asked for on the Discord to-do): the same **Tag** field next to Top streams’ language keeps only the streams carrying every tag you type (separated by spaces, 5 at most; it suggests the tags of the loaded streams), in your language or worldwide, page after page with “Load more”. Twitch does the filtering (`freeformTags` on the top streams); kept until you leave the site
- **Hide channels and categories**: the crossed-out eye on a Top or category card hides that channel (or its category) from Top, the category grid and a category's lives, with “Undo”. Top tops itself up from the next page of Twitch's top so it doesn't get shorter, and a “N hidden here · Manage” line leads to the list in Settings. What you follow or pin, and the categories you follow, are never hidden; search, a channel's page and a category opened directly still show everything (“Hidden · Show again”). Stored on this device and included in the backup export/import, in the same format as the iOS app
- **Hidden tags** (Settings → General → *Hidden channels and categories*; asked for in a report, “vtuber”): type the tags whose streams you don’t want to see, separated by commas, or pick one from a card’s crossed-out eye, which now offers that stream’s tags (five at most) next to the channel and its category. Streams carrying one of them leave Top and a category’s lives, like a hidden channel; what you follow or pin still shows. Compared without case, as Twitch does (letters and digits, 25 at most, no `#`), 100 at most, kept in `hiddenTags`: in the backup and in the synced settings (`common`)
- **Past the first 100 without an account**: “Load more” keeps going for categories, a category's lives, a channel's clips and its VODs. The first page uses Twitch's web Client-ID as before; the next ones use the public Client-ID of Twitch's Android app, which Twitch doesn't ask an integrity token from (the technique of the Xtra app). If Twitch refuses it, logged-in users carry on through Helix, others see a short message
- **Hover previews on cards** (mouse only): a live card swaps its thumbnail for the current frame; on a VOD card, moving the mouse across the thumbnail scrubs through the VOD’s storyboard, with a position bar
- **Following, Top streams and Offline tabs**: Home has three tabs and remembers the one you picked on this device. When none of your channels is live, Following says so and offers **See offline channels (n)**, which opens the Offline tab
- **Developer announcements** (top of Home, the same ones as in the apps): checked when the site opens and when you come back to the tab (at most every 5 minutes). An announcement can have an **Open** link and **Report a bug** / **Suggest an idea** buttons, which open the report form. React with 👍 ❤️ 🔥 😂 👎 (one reaction per device; tap it again to take it back); the × hides that announcement for good, and a new one still shows
- **Developer polls** (top of Home): “One choice” (a tap votes) or “Several choices allowed” (tick them, then **Vote**). Once you've voted: the results, the number of voters and the time left, with **Change my vote** until the poll ends. The × hides it for good

### Streamer
- Search with suggestions as you type
- Live status (title, game, viewers, uptime), or how long the channel has been offline. The @names in the title under the player (live, VOD, clip) link to their channel; the video goes to the mini player. On a phone or tablet, a title too long for its line opens in full when you tap it or the arrow next to it
- **Live preview on the channel page**: a live channel plays its live muted over its thumbnail, like on Twitch (about 360p, through the usual live sources, `chanpreview.js`); the speaker button turns the sound on, a click opens the live. It stops under an open player (even minimized), in a hidden tab or when the thumbnail is scrolled out of view, and doesn't retry if no source answers. Settings → Player → **Live preview on a channel page** turns it off. Same as the iPhone and Android apps (which also have Discover → **Following**: the swipe feed with only the followed channels that are live; on the site, Discover → Followed already lists them).
- Every past broadcast, filterable by keyword or date — 100 at a time with “Load more”, fetched from the browser (the Worker route is only a fallback for the first page)
- **Filter VODs by game**: a menu next to the search (“All games” by default) lists the games played in the loaded VODs, the most frequent first, chapters included — a VOD's `game` field is only its first category, so a stream that started on Just Chatting before moving to a game would only count for Just Chatting (on one channel's last 100 VODs: 16 games that way, 91 with the chapters). The chapters (`moments`, `VIDEO_CHAPTER_MARKERS`) come from a separate GQL request for the same page (same cursor), sent alongside so the list itself doesn't load slower; Twitch's own filter (`options: { gameIDs }`) matches the same way. It covers the loaded VODs (“Load more” fetches older ones and their games), and unlisted VODs by their game's name. When the chapters can't be read (Twitch unreachable from the browser, Worker fallback), there is no game filter
- **Unlisted & deleted broadcasts**: streams whose VOD is hidden or was deleted show up among the VODs as “Unlisted VOD”, rebuilt from Twitch's CDN as long as it still has them (stream IDs from `vodvod.top`, third party; when that source is down, the page says so instead of showing nothing). The cards open with Enter or Space too, and the player's Refresh button rebuilds the video again. They resume where you stopped, like other VODs, with the progress bar on their card; the position stays in this browser
- **Clips**: the most viewed over 24 h, 7 days, 30 days or all time — played in the site, with the original chat replayed. Since December 2026, Twitch gives clips one address for every quality, without “.mp4” (`…/landscape`): the site takes the per-quality files from `assets` (`…/h264/1080/index.mp4`, the original first), or it no longer recognized a clip (“Format error”). With the audio compressor on, a clip from that CDN is read directly (it sends CORS headers), through the relay only if that fails.
- **About** tab: description, followers, social links and the streamer's panels
- **Schedule** tab, only on channels that have one: the next four weeks of planned streams in your device's day and time (12 or 24 h like the chat), with length, title, category, weekly or canceled slots and vacations; an offline channel also shows “Next stream: Tuesday · 8:00 PM” (or its vacation), which opens the tab. Read straight from the browser: Helix `schedule` when logged in, otherwise Twitch's public GQL (one request per week, as Twitch answers only one week per request and channel; the next three only when something is planned), then Helix's public iCalendar export as a last resort (all three allow browser calls, so no Worker route). Kept 10 minutes per channel
- **Recent streamers**: shortcuts to the channels you opened last, each with a ✕; **Clear all** empties the row. Settings → General → *Recent channels* turns the row off
- **Follow without an account** (channel page): **Follow · on this device** adds the channel to your followed channels without logging in; it shows up there as soon as it goes live, and live notifications include it when they're on. 300 channels at most, kept on this device and in the backup file
- **Highlights and Collections tabs** (channel page): *Highlights* lists the channel's highlights; *Collections* shows each playlist as a row (title, description, number of videos) with **Play all**, which plays its videos one after the other
- **Links and keywords in the search**: a pasted twitch.tv link opens what it points to (a channel, its clips, a VOD at its `?t=` time, a clip, a category); a channel name followed by a word, like `xqc minecraft`, opens the channel with its VODs filtered by that word

### Player
- Custom controls built around the chat: fullscreen keeps both the video **and** the chat (not on iPhone, where Safari only has the video's own fullscreen: the video alone), laid over it — on the right or the left, full height or in a corner — or **beside it**, the video making room so nothing covers it, handy on a phone in landscape (Settings → Chat → *Chat in fullscreen*, like the iPhone and Apple TV apps); drag its inner edge to make it wider or narrower (180 px to 60 % of the screen, remembered; double-click for the default width); in a corner, drag its bottom edge (top corner) or top edge (bottom corner) to make it taller or shorter (120 px up to the screen height minus 80 px, so it never covers the controls; remembered in `fsChatHeight`, double-click for half the screen); the player controls move out of its way. **Hide the chat in fullscreen** (Settings → Chat; asked for on the Discord to-do): the chat hides as the player goes fullscreen and comes back when you leave it, without pressing C each time; C or the chat button still brings it back (like *Chat: hidden* in landscape in the apps)
- **Search while watching** (asked for in a report): a search field in the player's bar, with suggestions as you type (below 900 px wide, the magnifier opens it over the title; not on the LG TV). A channel that is live opens right away in place of the video; otherwise (offline, or text submitted with Enter) its page opens in the Streamer tab, the video carrying on in the mini player. Esc closes the suggestions, then empties the field
- **Rewind a live**, like with Twitch Turbo (and the iPhone app): when Twitch records the VOD, the player's bar covers the whole broadcast. Dragging left — or −10 s past the ~30 s the live keeps — opens that VOD at the moment aimed at, with **Back to live** to return
- Quality picker, including “Auto”, which shows the quality actually in use on the player button (“Auto · 720p”); Auto usually starts higher than before (up to 720p, lives and VODs) and, on lives, climbs back up when the connection allows
- **Channels with the Source quality only**: Twitch doesn’t transcode every channel (often smaller affiliates): there is then nothing below the original quality, on twitch.tv too. The quality menu says so (and suggests “Audio only” when the video stutters) instead of a one-line menu that looked like a bug of the Bulgaria source (now Moldova) (a report from 19 November: a 1080p60 channel on a 2–4 Mb/s connection)
- **Delay added by the channel**: some streamers delay their stream on purpose (against stream sniping). Twitch writes each segment’s reception time in the playlist (`EXT-X-PROGRAM-DATE-TIME`) but only publishes it after that delay: without one, the last segment of the playlist ends less than a second before it’s loaded (measured on 21 November); with one, it’s as old as the delay. From 10 s on, the player says it once per channel (“about 30 s, set by the streamer: not TwitchUnblock”), then in the quality menu and the delay’s tooltip, and bug reports carry `channel delay 30s`. Twitch’s GQL has a `Stream.delayLengthSeconds` field, but it stays empty for viewers
- **Preferred quality** (Settings → Player): Auto, Source, 1080p, 720p, 480p, 360p, 160p or audio only, used whenever a live or VOD starts; when a channel doesn't have it, the closest one below is used (the Worker gives each quality's real height, so a 720p60 “Source” counts as 720p). Picking a quality in the player replaces it. Audio only is available for VODs too
- **Higher qualities (1440p and above)**, with the [TwitchUnblock Connect](#twitchunblock-connect-browser-extension) extension 0.2.0 or later (Settings → Player, off by default; without the extension, a line says what's needed). Twitch only serves 1440p and 4K (Enhanced Broadcasting) to logged-in viewers: the playback token every source asks for has no account behind it and says `maximum_resolution: FULL_HD` (`QUAD_HD: AUTHZ_NOT_LOGGED_IN`), and asking for HEVC/AV1 without it brings nothing more (checked on 2026-10-20). The site's own Twitch login (Helix) can't ask for a logged-in playback token, only the twitch.tv session can — which the extension has. So, like the iPhone app's “Higher qualities”, the account's list (`supported_codecs`: H.264, plus HEVC or AV1 only when the browser decodes them in hardware, per `navigator.mediaCapabilities`) is asked for at the same time as the usual source, at most 6 s, and kept only when it goes above 1080p; the quality menu then lists its variants (“1440p60 (Source)”…, `hq.js`). The page can't read Twitch's playlists itself (usher only allows `www.twitch.tv`, the playlists answer 403 to any other `Origin`), so the extension reads them and hands the page a rewritten copy; the video segments come straight from Twitch's CDN, never through the Worker or the relay. Without a sub or Turbo, during a Twitch ad break on the account's stream (pre-rolls included), playback switches to the usual source (1080p at most) without ads, with a notice, then comes back when the account's stream is ad-free again. An account list that can't be read is tried again (four tries 15 s apart, and a new list is asked for when the extension no longer knows the old one); after two ads in a row, 20 checks, four failed reads or an error on the account's stream, the usual source stays for that live, with a notice (reloading the live tries again) and the reason in the error log. Not used for multi-live, downloads or “Open in…”, nor on a device where live segments go through the relay. When the channel streams above 1080p (its resolution and codec, from Twitch's public stream data) but the live plays without it, the quality menu shows that quality greyed out, like twitch.tv, with the reason — *Higher qualities* off, the extension missing, outdated or logged out, an HEVC or AV1 codec this browser doesn't decode in hardware (check hardware acceleration), the relay (*Try again without the relay* forgets it and restarts the live; three failures in a row bring it back), the extension answering too late or failing — and a button to the right settings page (`hqMissing` in `hq.js`). Twitch serves HEVC and AV1 as fMP4, which hls.js 1.5.20 plays While the usual source plays (ad break, or the switch back given up), the quality menu has a **Back to 1440p** line at the top: the account's stream comes back at once, even after giving up (the menu only had the relay's qualities until then).
- 🧪 **Lives in 1440p through the VOD being recorded**: during a live, Twitch already writes its VOD to the CDN in the original quality, 12 to 20 s behind the live (measured on 2026-12-23), and the Worker gives it without an account (`/api/get-m3u8`, the original above 1080p through `cdnOriginal`). The website uses it in two cases (`archiveLiveLinks` in `main.js`): a channel that only sends its Source above what Twitch serves without an account (1440p with no other quality: the live list then has only the sound, and the picture stayed black) plays the picture from that VOD at once, with a note in the quality menu; and when a channel streams above 1080p but the live plays without it (no extension, Safari…), the greyed-out reason in the quality menu has a second button, *Play in 1440p from the VOD being recorded (20 to 30 s delay)*, whose choice lasts for that live (the live's own qualities stay in the menu to go back to real time). Its playlists and segments go through the relay like a VOD's, the player keeps 14 s more from the edge (its segments last 10 s and only arrive once finished: `LIVE_ARCHIVE_EXTRA` in `player.js`), and the synced chat follows the delay. Not when the channel doesn't keep its VODs, nor for an HEVC/AV1 original this browser doesn't decode in hardware; without it, a notice says only the sound is available and the quality menu gives the reason. On Safari, iPhone and iPad, where the extension doesn't exist, the reason says so (Chrome, Edge or Firefox on a computer) instead of pointing to it, and so does the *Higher qualities* line in the settings (`noExtensionBrowser` in `hq.js`); the extension is now checked before the setting (the setting isn't shown without it).
- 🧪 **A reloaded live doesn't replay what you just saw**: changing the quality or the source, coming back after an ad break or restarting after an error loads the live again, and the new stream starts at its own distance from the edge, often further than the old one (4.2 s → 6 s measured from 720p60 to 1080p60). When the switch was shorter than that gap, the end of what you had just seen played again. At its first frame, the player now jumps forward in what's already loaded to just after the last frame shown (Twitch's time, `EXT-X-PROGRAM-DATE-TIME`), at most 4 s and only inside the buffer (`carryLive` in `player.js`); a new live starts as before.
- **VODs in 1440p and above, without an account**: Twitch keeps a VOD's original quality (its `chunked` folder: 1440p, sometimes 4K, often HEVC, from Enhanced Broadcasting), but the playback token without an account stops at 1080p (`maximum_resolution: FULL_HD`, `QUAD_HD: AUTHZ_NOT_LOGGED_IN`; checked on 2026-11-30 on 65 channels streaming in 1440p). usher's list then has no Source, and a channel streaming 1440p without a 1080p rendition only reaches 720p. The folder can still be read on Twitch's CDN, under the same playlist name as the other qualities (`index-dvr.m3u8` or `index-muted-….m3u8`, so with the same muted parts): the Worker adds it as **Source**, right after Auto (`cdnOriginal` in `worker.js`), with its height and codec read from its init segment (`mp4VideoInfo`; an H.264 original in TS has neither and stays a plain “Source”). The menu shows “1440p (Source)”. An HEVC or AV1 original that this browser doesn't decode in hardware (same check as *Higher qualities*) is left out before playback, along with any other name serving it (`getVodLinks` in `api.js`). With *Auto* (the default), playback starts on that original, which usher's adaptive list doesn't have; after two stalls within a minute, *Auto* takes over for that video, with a notice, and the preference stays *Auto* (`autoOriginalStall` in `player.js`). VODs that usher gives no list for (subscriber-only ones: usher answers 403) go through the backup (`storyboardHack`), which finds each quality's playlist on the CDN: their *Auto* used to be the best quality alone — often that original, so the player could never step down and the video stopped every 10 seconds on a connection a little too slow for it. *Auto* is now an adaptive list of the H.264 qualities found (1080p to 160p, with estimated bitrates), written by `GET /api/vod-master` without asking Twitch anything (host checked like `/api/proxy`, a valid token copied into its links; `backupMasterLink` and `handleVodMaster` in `worker.js`), and the two-stall rule above applies to them too. The iPhone, Apple TV and Android apps do the same on their side
- Playback speed for VODs and clips (0.25× to 2×, `<` / `>` keys), remembered from one VOD to the next, shown on the ⚙ button (as a badge on phones) and recalled when a VOD starts; lives always play at 1×
- ±10 s, double-tap on mobile, keyboard shortcuts
- **Mouse and touch**: with a mouse, a click pauses or resumes (Settings → Player → *Click on video to pause*, on by default; off, a click only shows the controls) and a double-click switches fullscreen. On a touch screen, a tap shows or hides the controls, and a double-tap on the left or right half goes 10 s back or forward (VODs). The controls hide by themselves after about 3 s
- Picture in picture (by itself when you leave the page, where the browser allows it — `autopictureinpicture`; on iPhone, after Safari stopped a video in the background, a tip once: picture in picture before leaving, or fullscreen then swipe home), “back to live” button, live latency — never under 4 seconds behind the edge (closer, playback freezes): the target follows how long Twitch takes to publish each segment, and skipping ahead or “back to live” stop there too; clicking the latency also brings you back to live, without reloading. Lives never change playback speed to catch up (the sound drifted away from the picture): the player makes a small jump instead, and never after you rewound on purpose
- **Live sources, in the order you pick**: **Moldova** (test; called Bulgaria until 15 December 2026) and official Twitch (its playback token is asked for like an embedded player, as Streamlink does, with no Device-ID, as Moldova does; from 8 to 12 December 2026 both asked like Twitch's pop-out player instead, because since the night of 7–8 December Twitch had been adding an extra 15-second ad when an embed-player live opened, but over the night of 10–11 December the pop-out player got exactly the ads of twitch.tv, and the embed player slightly fewer — 2.56% of the time in ads, against 2.63–2.66% for seven other player types — while the extra 15-second ad had not come back), tried one after the other until one answers (8 s for Moldova, 5 s for Twitch at most). **Moldova** is a TwitchUnblock video relay on my second server, in Chisinau, where Twitch places it in IPv4 as in IPv6 (until 15 December 2026 it was in Sofia and the source was called Bulgaria) ([`LIVE_SOURCE=twitch`](#video-relay-on-your-own-server-vps)): the playback token, the master playlist and the stream's playlists are asked from there while the video segments still come straight from Twitch's CDN; it is there to measure whether Twitch serves fewer ads to an address in that country (`/stats` counts its ads apart, as “Moldova (test)”, history from Sofia included). When Moldova comes first, the website and the TV app ask the relay directly (`/api/get-live`, Twitch's source only, 8 s at most), like the iPhone app — no Worker request; otherwise, and for older clients, the Worker asks it the same way and hands its answer over as is. Either way its links go through that relay (`bg.twitchunblock.tech`), not the usual video relay. The public proxies (Luminous Asia and Europe, PerfProd, nadeko/TTV.LOL) were removed on 18 November: they let hundreds of ads a day through; an order saved with them goes back to the default one (My source kept), and the Worker ignores them when an older app asks. No source escapes the channel's own ad breaks for sure: Twitch puts its “Commercial break in progress” screen (or an ad) into the stream itself. Reorder them in Settings → Player; picking a source from the player's ⚙ menu (which ticks the one in use) moves it to the top and switches the live to it — your preferred source too, when another one had taken over. When no source answers while the channel is live, the player says so (an offline channel is shown as offline), and it counts as a failure on `/stats`. Channels that stream with multiple encodes (Enhanced Broadcasting) keep each quality's own name on every source
- **Relays blocked on your device**: some filter lists — “dynamic DNS” lists in uBlock Origin, NextDNS, Pi-hole… — block `duckdns.org` and `sslip.io`, the names of both video relays. The Bulgaria (now Moldova) source then fell back to Twitch without a word and the whole video went through a Worker (a playlist every 2 s, out of its daily limit). When the page loads, if the main relay gets no answer at all (not a time-out) while a Worker answers, the second relay is tried too: both silent, on two hosts under two names, means they are blocked here (both are set aside, so playback goes straight to a Worker). The first video then says so once, with the two addresses to allow (or the site to add as an exception), and the live source menu keeps a line about it; the TV app does the same on a filtered home network. A real domain name for the relays is the lasting fix
- **Twitch’s CDN blocked on a Bulgaria (now Moldova) live**: the segments, sent through the relay after three failures, went through the main Worker for that source (the playlist comes from the second relay, which the relay lookup didn’t know): one request of its daily limit per segment. They now go through the main relay, or its fallback while it’s down, like the other sources
- **My source** (Settings → Player, under the order): the address of your own [luminous-ttv](https://github.com/AlyoshaVasilieva/luminous-ttv) server (`https://…`: a domain name, port 443, no parameters). It joins the order as “My source”, first to begin with, and moves like the others. The Worker asks it for the live's master playlist (`/live/<channel>`) and keeps it only if every quality is on Twitch (`*.ttvnw.net`, which the proxy relays); *Auto* is that playlist itself, read by the browser (luminous-ttv answers `Access-Control-Allow-Origin: *`), and its qualities go through the video relay like the others. Kept on this device only; it can be set for all visitors of a self-hosted instance with `SITE_DEFAULTS` (`"customSource"`). **Up to five**: *Add a source* opens “My source 2” to “My source 5” (`custom2`…`custom5` in the order, `customSources` in the settings and the backup, like the apps), each a source of its own; `/api/get-live` takes their addresses as `custom=`, `custom2=`… and tries each at its rank in `order` (one it doesn't mention goes first)
- **My proxy** (Settings → Player, with the [TwitchUnblock Connect](#twitchunblock-connect-browser-extension) extension 0.6.0 or later): your own HTTP proxies, like “My proxy” in the apps. A web page can't go through a proxy by itself, so they are set in the extension's window (*Set up my proxies in the extension* opens it in a tab: up to 5, address, username, password, *Test*); the site only learns their numbers, never the addresses or credentials. Each one joins the order as “My proxy”, “My proxy 2”… (`proxy`…`proxy5`), first to begin with (before My source, like the iPhone app), and moves like the others; one the extension no longer announces leaves the order. Through the extension (`proxy.master`), the live's playback token (embed player, no account), usher's list and the stream's playlists go through the proxy; the video segments still come straight from Twitch's CDN, and the Worker is never asked. The proxies are tried in their order (8 s at most for all of them, at the same time as the usual source under Firefox; under Chrome, after the account's list, because Chrome has one proxy setting for the whole browser), and the first that answers plays if it comes before the source the Worker found in the order — or when no source answers, or Twitch blocks the live in your country (a proxy elsewhere may reach it). An account without ads (sub, Turbo) still goes first. During a Twitch ad break on the proxy's stream, playback switches to the usual source without ads, then comes back, as for the account's stream (`HqLive` in `hq.js`). Main player only (not multi-live, downloads or “Open in…”, which keep the Worker's links). Counted on `/stats` as `live_proxy`, its ads as “proxy”
- **Channel ad breaks explained**: when Twitch replaces the live with an ad break, a banner says so with a countdown to the stream's return, and the sound is muted until then (unless you turn it back on). Detected from the live playlist, in Auto as in a fixed quality, and timed on the picture actually shown. The website can't use a Twitch sub to skip them (the iPhone app can, with its web session)
- **Another source or 360p without ads during ad breaks** (Settings → Player → *During ad breaks: another source or 360p*, on by default): when Twitch puts an ad break, or an ad at the start, into the live, the page first tries your **other source in your quality** — official Twitch through the Worker (alone, without the second relay) when you watch through another source, or the Moldova relay when you already watch through official Twitch. Twitch stitches ads per session, so a break on one source is often missing on the other; it is only used if the edge of its playlist has no ad, the ads count in /stats goes to it for the length of the break, and the live goes back to your source the same way afterwards (`alternateLive` in `api.js`). Otherwise the page asks Twitch for its preview stream — the “autoplay” player that starts by itself in Twitch’s lists, 360p at most — and if the edge of its playlist has no ad, plays it for the length of the break, the way it changes quality: chat and page stay. When the edge of the usual source is free of ads again (break over, and no ad announced after it), it goes back, in the quality you had, with a notice each way the first time. In measurements on 8 and 9 December 2026, that stream had no ad during 301 of the 304 ads of an embed-player token opened at the same time (night), and 125 of 125 (afternoon). If it has an ad too, or can’t be reached, nothing changes (banner and muted sound). The search then goes on for as long as the break lasts (after 20 s, 40 s, then every minute): at busy times Twitch chains ads until the top of the hour, and a single search left the ad screen up once the countdown reached zero. An ad on the backup stream itself sends the live back to its usual source if that one is free, otherwise to the other backup; a backup stream that stops does the same. When an ad comes back within 30 s of a return, the next stay on the backup is one minute longer each time (5 at most) instead of giving up for the rest of the live. The token is asked for by the page itself (Twitch’s GQL answers any origin; no Device-ID), its usher list and playlists go through the video relay like the usual source’s (usher sends no CORS header, and read from the Worker, that stream had an ad at the start on 2 channels out of 3 on 11 December, none through the relay), and the video segments come from Twitch’s CDN. Not with *Higher qualities*, *Ad-free with my subscription* or *My proxy*, which have their own switch, nor in multi-live (`adbackup.js`)
- **Sound after an ad break**: Twitch's “Commercial break in progress” screen doesn't always have the channel's sound format (48 kHz against 44.1 kHz, for example), and the browser could then play the streamer's voice at the wrong speed once the live came back, as if through a voice changer. The player notes the sound format of each new init segment (the `mp4a` box: sample rate, channels, AAC setup) and, when the picture reaches a different format after a break in the stream (`EXT-X-DISCONTINUITY`, around ad breaks — not a quality change in Auto), reattaches the video afresh (`recoverMediaError`), at most once every 8 s; the error log attached to reports says “son du direct : 44,1 kHz stéréo → 48 kHz stéréo”. When the picture freezes right before such a break instead (the live didn't come back after the countdown), the player starts a new hls.js instance after 3 s rather than the usual 30 s; it starts again at the live edge, past the break. The player also compares that format with the one written in the audio frames of each segment (ADTS header): when a source changes format without announcing it, hls.js keeps the first one and the sound is distorted until the quality is changed; the player now reattaches the video by itself (a new hls.js instance if it comes back within 30 s, 3 times in 5 minutes at most), and the error log says “lu comme 48 kHz stéréo au lieu de 44,1 kHz stéréo”
- **Lives kept to some countries**: when Twitch keeps a live to a few countries (broadcast rights; the Twitch app says “premium content … geo_blocked”) and no source can reach it, the player says so instead of “no source is answering”. The Worker reads it from its playback token (`geoblock_reason`) or from usher's refusal (`content_geoblocked`) and answers `404` with `code: "geo_blocked"`; the second relay (source **Moldova**) answers the same way, and the site keeps it when the Worker then finds nothing. Our sources are all in Europe, so a live kept to the United States (Prime Video’s Thursday Night Football) fails for everyone; the site then tries your account through TwitchUnblock Connect (it reads from your own connection), and the message has an **Open on Twitch** button for when your country is allowed When the sources only say “nothing” although the channel is live, the site also asks Twitch for a token from your own connection: `geoblock_reason` (your country isn't allowed) or `ci_gb` (true only on a live with country rules) gives the same message, instead of “no source is answering” for a live kept to the United States watched from there.
- **Theatre mode** (T): the video takes the full height; the top bar (minimize, channel, search, settings, close) sits on the picture and hides with the controls (Settings → Player → *Theatre mode: hide the top bar*). Keyboard shortcuts anywhere on the page (? lists them). The button at the top left of that bar opens the followed channels over the video without leaving theatre mode — even with the column closed or on a screen too narrow for it (901 px and up); a click beside it, Esc, picking a channel or leaving theatre mode closes it again, and its ✕ only closes this view (the column keeps its setting)
- **Keyboard shortcuts** (player shown full size, not while typing): Space or K play/pause (hold Space on a playing VOD for 2×), F fullscreen, M mute, C chat, T theatre mode, ? the list of shortcuts, 0 back to the start of a VOD, ← / J and → / L 10 s back or forward, ↑ / ↓ volume up or down 10 %, < / > speed (VODs and clips), Esc closes the player's menu
- **Hold Space for 2×** on a VOD or clip that's playing, like on YouTube: held more than 0.35 s, it plays at 2× until you let go, then the previous speed comes back (the remembered speed isn't changed); a short press still pauses, on release. Leaving the window while holding it ends it too
- **Press and hold the picture for 2×** on a VOD or clip that's playing, with a finger or the mouse (0.45 s without moving, not on a button or the bar): 2× until you let go, wherever you let go, then the previous speed comes back (the remembered speed isn't changed). A “2× ▶▶” badge shows at the top while you hold; the click that ends it doesn't pause, a finger that moves first (scrolling) cancels it, and the browser's long-press menu doesn't open over the video. Lives keep playing at 1× on the site, as always (the apps also speed up a live you rewound)
- **Narrow window or split view** (900 px wide or less): video, info, then the chat below; with the chat closed, the video takes all the free height, the picture centered like on Twitch (the mini player keeps 16:9)
- **Channel and title on the picture**: in fullscreen and theatre mode, where the header and the info under the player are out of sight, the channel's avatar and name with the stream title next to it (on one line, cut if too long), and its game under them, show at the top of the picture along with the controls (in theatre mode with the top bar hidden, the bar laid over the picture takes them: the title next to the channel's name, the game next to the Live badge, and nothing else shows on the picture) — kept clear of the chat laid over the video, and updated when the live's info is read again (every 30 s), so a new title shows up; VODs, clips and rebuilt VODs too. The notices at the top (Unmute, ad break, muted part) move below it while it shows
- **Low latency** (Settings → Player, on by default): the live as close as the player can hold it (about 4 s behind). Off, it stays about 10 s behind, without stutters on a slow connection. On, the margin still grows by itself when the live's playlists go through the video relay or a Worker (+2 s: each refresh is one more round trip, and the buffer used to fall to 1 s) and again when its segments do (+2 s)
- **Save data in the background** (Settings → Player, off by default; kept in the backup, not synced: it depends on each device): once the tab has been hidden for 10 s, the video drops to its lowest quality (never when the chosen quality is already audio only), or to audio only with **Audio only instead of the lowest quality** (shown under it, off by default, kept in the backup: much better sound than the lowest quality and even less data; the lowest quality when there is no audio-only variant), without changing the preferred quality; the quality you had comes back as soon as the tab shows again (live at the edge, VOD at the same place). Nothing happens while paused or in picture-in-picture, where the video still shows; a video that starts by itself while the tab stays hidden (next VOD) is lowered again after 10 s
- **Sleep timer** in the player's menu (15, 30, 60 or 90 min): playback stops and the player closes, so nothing more is loaded, through the relay either; it carries on from one video to the next
- **Audio compressor** in the player's menu (on or off, remembered), like FrankerFaceZ's and with its settings (threshold −50 dB, knee 40, ratio 12, attack 0, release 0.25 s): loud peaks are evened out and quiet parts brought up by the `DynamicsCompressorNode`'s automatic gain. The video's sound then goes through Web Audio, which only starts after a click or a key press on the page — until then the sound doesn't go through it (it would be silent). Not offered on iPhone and iPad, where Safari sometimes plays HLS itself and suspends Web Audio in the background
- **The browser tab shows what's playing**: “xQc - TwitchUnblock” (the VOD's or clip's channel too) while the player is open, mini player included; back to “TwitchUnblock” once it's closed
- **Lock screen and media keys** (Media Session): title, channel and picture on a phone's lock screen and in the computer's media controls, with play, pause, ±10 s and, for a VOD or a clip, the position
- **Real time in stream archives**: next to the timer and in the progress bar's tooltip, the time of day each moment was streamed (“1:02:03 · 22:15”); the player's menu has **Go to a time of day** (a time picker, the next day when the stream ran past midnight). Archives only: highlights and uploads don't have the stream's start
- **Clips**: **Full VOD** opens the original VOD at the moment you're watching in the clip, and **Download** saves the clip's MP4 in the quality being played (Twitch's clip CDN allows it)
- **VOD chapters**: game changes marked on the progress bar; on a VOD with two chapters or more, the **Chapters** button in the player bar shows the current one's name and lists them all with their start times — pick one to jump to it
- **Preview thumbnails on the progress bar** (VODs): hovering or dragging along the bar shows the frame at that moment above the time, like on Twitch. The thumbnails come from Twitch’s storyboards (`seekPreviewsURL`): their JSON has no CORS header, so it goes through the same `/api/proxy` as playback, on the same route as a VOD's video (the main relay; if it's down or refuses, its fallback: the second relay, or a Worker when it is down too; 8 s at most each) — a few KB, one request per VOD, kept in memory; the image sheets load straight from Twitch. No thumbnails on a VOD still being recorded (Twitch has no storyboard yet)
- **Muted parts**: passages Twitch muted for copyrighted music show in orange on the progress bar, with a notice and a **Skip** button. For a day or two after a stream, Twitch's CDN still serves the original sound: the site loads it instead, automatically. On VODs stored as fMP4, the parts Twitch lists as `-unmuted.mp4` already have their sound: they're not shown as muted
- **Ads stitched into VODs**: in some countries (a viewer in Japan, December 2026) Twitch stitches ads into a VOD's playlist, like in a live (segments titled “Amazon…”, or inside a `twitch-stitched-ad` date range); none are seen from France. The player removes them from the playlist before hls.js reads it (`vodads.js`), downloads too: with their date ranges, and an init map or key used only by them, so the VOD's minutes (chat, chapters, resume) stay right. Same rule as the iPhone and Android apps. One line in the error log per VOD. Not on Safari's own player (iPhone without hls.js).
- **VODs with no sound on Twitch**: some channels record only an empty audio track in their VODs (most likely OBS's VOD track turned on with no source on it) — silent from start to end, on twitch.tv too, with nothing to recover. A few seconds after a VOD starts, the site reads the start of three “Audio only” segments (at 10, 50 and 90 % of the VOD, away from muted parts; the source quality if there's no Audio only) through the same relay as the video, and measures their audio frames: encoded silence takes 6 bytes a frame, sound 300 to 700. When all three are silent, a notice at the top of the player says *This VOD has no sound on Twitch* (the × closes it), and the error log notes it. 160p and 360p are constant-bitrate (same frame size, sound or not), so they're never used for this. TS and fMP4 VODs (`silence.js`; `node tools/silence-check.mjs` checks it, `--live <id>…` on real VODs)
- **Live ended** screen (“The stream has ended”, with **See VODs** and, after a raid, **Watch …** for the raided channel), and **raids followed** automatically to the target channel (Settings → Chat → *Follow raids*, on by default)
- Playback errors are retried a few times, spaced out (2, 4, then 8 s), before an error screen with a Refresh button — never an endless stream of requests; while the device is offline, the player waits for the connection to come back. A VOD plays on past a segment Twitch's CDN no longer has (rebuilt or very old VODs) instead of stopping; when its last segments are gone, it plays to that point and ends there (“Play all” moves on to the next video), while a jump or a `?t=` link into the missing part gets the error screen. A `?t=` link or a resumed VOD keeps its starting point when the video relay fails right at the start
- Errors hls.js can't fix itself — a media error back within 30 s of being repaired (repairing it again and again left the picture frozen), a demuxer or internal error — and a live stuck for 30 s without any error (page shown, device online) while its playlist keeps moving get a fresh hls.js instance on the same address, at the same position for a VOD: at most 3 times in 5 minutes, then the error screen. A VOD gets the same fresh instance when it hasn't moved for 25 s while playing — a jump still waiting included — with nothing received in that time (page shown, device online; a slow network that still receives is left alone, and the last 2 s of the VOD don't count): a relay gone silent mid-segment or a resume that never starts used to leave the spinner turning forever, even after a refresh. When the playlist itself stops moving — re-read by hls.js, but no new segment for 15 s (the streamer's encoder froze or is reconnecting), or an `EXT-X-ENDLIST` — the player just waits under the spinner, with no timer running, and plays on as soon as new segments show up; the end of the live still comes from Twitch (live-ended screen). Multi-live tiles repair a media error once, then restart; they have no stall watch, so they already wait through a streamer's outage
- **Quality your browser can't decode**: when hls.js can't even create the video buffer for a quality's codec (HEVC or AV1 in Brave or Firefox, for instance — a VOD's original quality whose codec the Worker couldn't read; one it could read is left out before playback, see *VODs in 1440p and above*), neither a repair nor a restart can help: the quality is removed from the menu for that video, along with any other name serving the same playlist (*Auto* of that fallback is the original quality), and playback goes on at the same moment in your preferred quality among the others, with a notice saying so. Your preferred quality setting stays as it was
- **Memory kept in check on long lives**: hls.js keeps at most 30 s behind the playing position on a live (Twitch's live window is 28 s; it used to keep 90 s) and a bounded amount ahead (`bufferConfig` in `player.js`); on iPad and iPhone even less — 10 s behind and 15 s ahead on a live, 20 s behind and 30 to 60 s ahead on a VOD — since a long 1080p live crashed Safari on iPad every 20 minutes or so. Multi-live tiles: 10 s behind, 12 to 30 s ahead. Segment and playlist metadata (ID3, emsg, DATERANGE) are no longer turned into text-track cues nobody reads
- **VODs and lives on Safari for Mac and iPad**: hls.js keeps the video buffer itself (`MediaSource`), no longer Safari's `ManagedMediaSource`. That one asks to stop loading 30 s ahead (`endstreaming`) and to resume under 10 s (`startstreaming`), and hls.js 1.5.17 then stopped everything — request in progress dropped, demuxer torn down and rebuilt, stall and gap watch off — every 20 seconds or so of a VOD: a long VOD ended up stuttering in Safari on a Mac. Safari 27 also stopped sending `startstreaming` after a jump ([WebKit bug 321919](https://bugs.webkit.org/show_bug.cgi?id=321919)), which left the VOD frozen; hls.js itself prefers `MediaSource` since 1.6.19. Lives followed, as a long live on iPad still crashed Safari every few minutes with `ManagedMediaSource`, bounded buffers or not. The iPhone only has `ManagedMediaSource`: there, like hls.js 1.6.19, a stop asked during a jump is ignored, a jump while loading is stopped starts it again, and a resume without a stop before it does nothing (1.5.17 restarted everything)
- **hls.js 1.5.20**, the last of the 1.5 series (same API as the 1.5.17 it replaces), loaded from the site's own copy (`public/assets/vendor/hls.min.js`, with its Apache 2.0 licence), then jsDelivr or cdnjs if needed, with its SRI hash (`HLS_INTEGRITY` in `player.js`, the same file everywhere). Before, only the two CDNs: on networks or browsers that block them, no live played outside Safari. If all three fail, the error log says so. Since 1.5.18, a `ManagedMediaSource` stop only suspends segment loading instead of tearing everything down
- **Playback health** in the site's error log (Settings → About, attached to bug reports): each video counts its stalls (playback waiting for data, outside start-up and jumps) and their length, dropped frames, what hls.js fixed on its own (stalls, gaps skipped, nudges, full buffer, segments retried), the player's repairs (in place, new instance, retries, another relay or Worker, missing segments) and `ManagedMediaSource` stops. A bad minute (2 stalls or 3 s waiting, 2% of frames dropped, a gap or full buffer, a repair) writes one line — position, period, those numbers, the buffer ahead and behind, the measured bandwidth against the quality's bitrate, engine and relay —, 5 minutes apart at least and 6 per video at most, plus one when the bug-report sheet opens. The player's line in a report (`player`) adds the totals. Nothing personal: no address, channel or ID
- **Detailed log** (Settings → About → Error log, off by default; like the apps): while it's on, the site records much more in this browser (3,000 lines at most, kept apart so the errors never get pushed out, `journal.js`): each live opening and the source chosen, a new hls.js instance, the master playlist's qualities, each playlist read (quality, segments, load time), quality switches, slow segments (longer to load than their length, one line per 10 s at most), errors hls.js fixed itself, what the video element says (waiting, playing, seeks, rate, picture size, errors, with the buffer ahead), every request of the page (`fetch`: method, host and path without parameters — path parts over 40 characters hidden —, GraphQL operation, status, time), the chat's message rate, tab shown or hidden and long tasks (Chrome). The *Detail* switch shows these lines mixed with the errors; *Copy* takes what's shown. A bug report, or a reply in its conversation, then carries the last 400 lines, errors included (the form says so), with tokens, signatures and authorization headers removed in the browser and again by the Worker ([Reading reports from your computer](#reading-reports-from-your-computer)). Also new, whatever the setting: **Page frozen** — a half-second timer that the page's code blocked 3 s or more while the tab was visible writes “Page bloquée” to the error log, with the last step noted before it (live opening, source chosen, new hls.js instance…), like the apps' “Main thread blocked”. And **Page stopped on screen** (fb_mx63975u: “the screen goes black and freezes, I have to close and restart it”, site added to an iPhone home screen): while the page is visible and active, it writes a heartbeat to this browser every 5 s (`tu_alive`: time, what’s playing with the player’s technical summary, last step), and says so when it’s hidden, inactive (app switcher, another window) or left normally. At the next launch, a heartbeat left “active” means the page crashed or froze for good while on screen — nothing could run to note it, and “Page bloquée” waits for the freeze to end —, so the error log gets “Page arrêtée à l’écran (plantée ou figée)”: home screen app or not, how long before the relaunch, how long it had been open, whether it had just come back to the foreground, the last step and what was playing (300 characters). An app killed in the background (it went through “hidden”) isn’t noted. A heartbeat under 10 s old may come from another tab of the site still open: it’s checked again 6 s later, before this page’s first one
- **VODs resume where you left off** (“Resuming at 1:02:03”), unless you stopped in their first 10 s or last 30 s: they then start from the beginning. A link's `?t=` time always wins; Settings → General → *Continue watching* turns it off
- **Two tabs open**: settings and history written in one are read back in place by the other (`storage` event), which used to overwrite them whole with its old values on the next change — the volume was enough — and send the loss to the server and the iPhone
- **Switching accounts in the same browser**: the previous account's synced settings (pins, hidden channels and categories, muted words and people, hidden emotes) are put aside under its name and come back at its next login, instead of being merged into the new account's and sent to it; only a browser never logged in still merges what was set without an account
- **Download a VOD** or just a part of it (from one time to another, from where you are, the next 10 minutes, or by **chapter**: pick one to keep just that part, then others to extend it — the part stays in one piece, chapters in between included) in the quality you pick: one `.ts` (or `.mp4`) file that plays in VLC, mpv or the Windows player. Parts muted for copyrighted music keep their original sound while Twitch still has it (and always on fMP4 VODs' `-unmuted.mp4` parts). Chrome and Edge write the file straight to disk; other browsers build it in memory (up to about 1.5 GB on a computer, 800 MB on a phone — a download that outgrows its estimate stops with a message instead of crashing the tab, and offers to keep what it got). Deleted VODs rebuilt from the CDN can be downloaded too
  A segment Twitch has already deleted (404, 410) is skipped and counted at the end (“… already deleted by Twitch”) instead of losing the whole file, sometimes after gigabytes; when the video relay stops answering, the playlist and the segments go through the Worker
  **Stop and keep the video** ends a download early and saves what's already there as a playable file, from the start of the part you picked. When the connection drops, the download waits instead of losing everything: open **Download** again to **Resume** it where it was, **Keep the part received**, or keep nothing. The tab has to stay open: closing it loses the file
- **Download options**: the quality starts on 720p; **Keep the sound of muted parts** (on by default) downloads Twitch's original sound for parts muted over music while Twitch still has it (off: the muted version). Leaving the page during a download asks you to confirm first
- Mini player: playback keeps going while you browse
- **Open in…** (player menu): **Copy stream link** and **Download .m3u** (a playlist file for any player), for the quality being played, plus VLC, Outplayer and Infuse on phones (Android, iPhone)
- **Share** (under the player): copies the Twitch link of what's playing — a VOD at the current moment (`/videos/<id>?t=1h2m3s`), a live (`/<channel>`), a clip — or the site's own link to the same thing, which the site's router opens at that moment too; a message confirms the copy. On phones, the system share sheet opens instead (`navigator.share`). Not offered for rebuilt (deleted) VODs, which have no address

### Multi-live
- Up to **four videos side by side, lives and VODs mixed**: the “+” on a live or VOD card (or “Multi-live” on a channel page and under the player) adds one, and a bar at the bottom shows your picks
- A live tile picks its quality from its size; a VOD tile plays 1080p alone, 720p with two tiles, 480p beyond — never above your preferred quality. Click a tile to hear it (or 1–4 on the keyboard, M to mute), double-click for fullscreen; the arrow on a tile moves it one place earlier (with three, the first one is the big one)
- **VOD tiles** resume where you left off and save their progress (the VOD joins your history); the tile you hear has its controls: play/pause, ±10 s, time and a seek bar (Space or K, ← →). Others show a thin progress line, and “Watch again” at the end
- The chat of the video you hear shows on the right — replayed for a VOD (button in the mosaic, or Settings → Chat → Chat in multi-live); narrower on a small screen held sideways, and below the mosaic on a phone held upright (it used to be hidden under 900 px). With two videos or more, tabs with their names at the top of the chat (🔊 on the one you hear) show another video's chat without changing the sound; tapping a tile brings the chat back to it
- **A chat under each video** (Settings → Chat → Behavior, off by default): with exactly two videos, the multi-live chat on and a screen wider than it is tall (landscape, or a wide window), two columns — each video on top (16:9, at most 60 % of the height; 40 % on a short screen such as a phone held sideways, where each chat's header and input also get tighter and its chat-mode chips and drops card go away, so it keeps about four lines of messages instead of one) and its own chat below it (live, or replayed for a VOD), without tabs since both chats show. Tapping a tile still gives it the sound. A two-column button at the top of the mosaic, next to the chat button, turns it on or off; it only shows when the mode can apply. Otherwise (one, three or four videos, chat off, screen held upright) the usual layout, unchanged. A chat that already shows one of the two videos keeps it (no reconnection); the second chat has its own connection to Twitch and closes as soon as the mode no longer applies. The × of either chat closes only that one (it used to close both, the whole multi-live chat): the mode turns off, like with its button, and the other chat stays alone next to the mosaic, on its own video. Channel emotes, badges and BetterTTV's live connection are kept per channel, so two chats open at once each get their own channel's (`emotes.js`, `badges.js`); the last four channels no chat shows anymore are kept too, and the channel's Twitch ID once read, so a chat reopened on one of them (a tab, the mode turned off and on, ×) doesn't read them again. A VOD's info, wanted at the same time by its tile and its chat, is asked for once (`getVodMeta`, shared while it's on its way). Kept in the backup file (`multiSplitChat`); not synced, like *Chat in multi-live*
- Add a channel by name, or a VOD by its link or ID, from the mosaic; open a tile with its chat in the regular player (a VOD at the tile's moment), and **share the mosaic's link** (`/?multi=xqc,v:2345678901`; “Copy” adds each VOD's moment, `v:<id>~<seconds>`; where the browser can't copy, as in Discord's or Instagram's in-app browser, the share sheet opens or the link is shown)
- Live tiles get the same rescue as the player: segments through the relay when Twitch's CDN is blocked, and another relay or Worker when the one serving them stops answering
- **Picks kept between visits**: the videos in the bar (up to four) stay there from one visit to the next, in this browser

### Chat
- Connected straight to Twitch IRC — no iframe
- Twitch, **BTTV**, **FFZ** and **7TV** emotes, badges, username colours readable on a dark background. BetterTTV's live connection adds the personal emotes of BTTV Pro users (once BTTV announces them) and the emotes added to the channel during the stream. **GIFs** sent with Twitch's GIF keyboard show in the chat on their own line
- **Click an emote or a badge** (in the chat, the pinned message or someone's card; right-click in the emote picker): a sharp, larger image, its exact name and source, copy it, add it to your message, add it to your favorites or hide it (see below). Twitch emotes show their type (global, tier 1–3 sub emote, channel points) and the channel they belong to — live or not, one click opens its page — with that tier's other sub emotes; BTTV, FFZ and 7TV emotes show whether they're global or the channel's, who made them, their original name, zero-width (7TV) and modifier emotes, and a link to their page. Badges show their title (“3-Month Subscriber”…), also as a tooltip. Animated FFZ emotes now move, in the chat too
- Recent messages loaded on arrival: you never land in an empty chat
- The chat connects within a few seconds even when an emote or badge source is slow (filtered network, VPN): emotes that arrive later show up in the next messages and in the pinned message. A source that failed (network, server error) is asked again the next time a chat opens
- **Pinned message**: compact banner with badges, emotes, who pinned it and a countdown — collapse it to a chip in the chat's header
- **Chat header**: no “Chat” title any more (it did nothing and took room). **Narrow chat** (phone, multi-live, small window): the header's items step aside so its ✕ always stays in view — first the pinned chip's label, then the points streak; the points balance shrinks last, the buttons keep their size (`@container chat-head` in `styles.css`)
- **Drops card**: when the channel runs a drops campaign, a card under the pinned message shows the reward, the watch time, the end date and a link to the details; dismissed, it stays away for that campaign. With the [TwitchUnblock Connect](#twitchunblock-connect-browser-extension) extension, it also shows your progress for each drop and a **Claim** button (0.3.0: and **All my drops**, the Drops page)
- **Predictions** live (read-only — bets with the [TwitchUnblock Connect](#twitchunblock-connect-browser-extension) extension), incoming **raids** and **announcements** highlighted
- **Hype train**, without an account: the “Incoming” card when a channel is one or two supports away from a Hype Train (dots and countdown), the departure, the current level with its real progress bar and time left, a line when a level is completed, and the end of a completed train — in real time in the main chat, every few seconds in the multi-live chat
- Your name and **chosen words highlighted**; **filters**: hide bots, `!commands`, muted words, hide someone, and **hide gifted subs** (off by default: the “X gifted a sub to Y” lines that flood the chat during a gift batch go away, the batch message stays; synced with the iPhone app)
- **Hide watch streaks** (off by default): the “X watched N streams in a row” lines (`USERNOTICE` `msg-id=viewermilestone`) go away, with the message shared alongside, in the live chat and its earlier messages, those already shown included; and **plain highlighted messages** (off by default): messages sent with *Highlight My Message* (Channel Points, `msg-id=highlighted-message`) look like the others, without their background and colored bar — subs, announcements and mentions keep theirs. Both synced with the iPhone app (`hideWatchStreaks`, `plainHighlights`). VOD chat replay has no such lines
- **Alternating line background** (Settings → Chat, off by default): every other line on a tinted background, gray (darker on the light background) or purple, blue, green, orange, red, to follow a busy chat. Only the lines actually shown count, and each line keeps its tint as messages arrive or older ones load; announcements, mentions of you, highlighted words and system lines keep their own look. Synced with the apps (`chatAltBg`, null = off) and kept in the backup
- **Hide an emote**: click it in the chat (or right-click, or long-press — Safari's image menu is turned off there), then “Hide this emote” in its card: it shows as its word from then on, whatever its source (Twitch, BTTV, FFZ, 7TV), in lives and in the VOD chat, the pinned message and people's cards included; it also leaves the emote picker and the autocomplete. Settings → Chat → **Hidden emotes** lists them (latest first), each with its ✕, and “Show all again” when two or more are hidden. Kept by exact code (case included) in `hiddenEmotes`, 200 at most, the same key as the iPhone app: in the backup and the synced settings
- Chat once logged in: emote and username autocomplete (Tab or a click picks the suggestion — Tab only takes an emote whose name starts with what you typed —, the arrows move through them and Enter then takes the one picked; otherwise Enter sends), emote picker, replies. Your messages show as others see them (display name, badges, `/me`, the Twitch emotes your account can use) and can be replied to once Twitch has accepted them; a reply you send shows its “Replying to …” line right away, like everyone else's (Twitch doesn't send your own messages back, so the website builds that line itself)
- **Favorite emotes**: “Add to favorites” in an emote's card (click, right-click or long-press it, in the chat or the picker) puts it in the picker's **Favorites** tab, which opens first when it has emotes usable in this chat — in the order you added them, the first emote of that code among yours, the channel's and the global ones. Kept by exact code in `favoriteEmotes`, 100 at most, the same key as the iPhone app: in the backup and the synced settings (`PREFS_COMMON_ADDED`, so a fingerprint kept from before isn't taken for a change)
- **Emote picker tabs**: **Favorites**, **Mine**, **This channel** (its BTTV, FFZ and 7TV emotes) and **Global** — only the open tab is drawn; favorites open first when there are some here, otherwise the channel's tab, and search covers all four without tabs (an emote found higher up isn't repeated). **Mine** comes first once you're logged in to the chat and your account's emote sets are known (the chat's `emote-sets` tag): every Twitch emote your account can use in any chat — the emotes of the channels you're subscribed to, Prime, Turbo and Twitch's global emotes —, one heading per channel with its avatar: the channel you're watching first if you have its emotes, then the others alphabetically, then “Twitch” (sets without a channel, and Prime, Turbo, 2FA, Hype Train… — the 2FA set belongs to an internal Twitch account). Its content comes from the same public GQL requests that already recognised the Twitch emotes of your own messages (`emoteSet(id:)`, 15 sets per request, once per session; `loadOwnEmotes` in `chat/emotes.js`), now with each set's owner and emote type: nothing more is asked, nothing at all without an account, and when Twitch doesn't answer the tab simply doesn't show (asked again after your next message). Smileys (`:)`, `<3`… and their variants, typed as they are) and other channels' follower emotes (usable in their own chat only) are left out; an emote that's also in the channel's tab shows in both
- **Chat restrictions said upfront**: the room's modes above the message box (followers only and for how long, subscribers only, emotes only, slow mode, verified account…), the channel's chat rules to accept before your first message, and a message Twitch refuses removed with the reason, instead of looking sent
- **Banned from a channel's chat**: when Twitch refuses your account in that chat, the chat keeps going read-only without your account (like a logged-out viewer), with a banner in place of the message box and a “Retry with my account” button for when you're unbanned — remembered for that channel until the page is reloaded. A timeout shows a line with its duration
- Click someone to see their latest messages, mention them or reply
- **Who's in the chat**: the people button in the chat's header (lives only) lists who is there, like Twitch's Community tab — the broadcaster, moderators, VIPs and everyone else, each alphabetically, with a search field; a click opens the person's card. Twitch gives the full list only to the channel's moderators (Helix `chat/chatters`, permission `moderator:read:chatters`, 5,000 names at most, the total in the header): for everyone else, the list shows the people who wrote since the chat opened (recent messages included), grouped by their badges (`noteChatter` in `chat/view.js`, 5,000 at most), and a note says why. Moderators aren't public: they're recognised by their badge once they've written; VIPs come from public GQL (`user.vips`). The refresh button reads the list again
- **Moderation tools**: logged in as a moderator of the chat (the room's `moderator`, `lead_moderator` or `broadcaster` badge, or your own channel), someone's card adds **Delete message** (the message you clicked), timeouts of **1 min, 10 min, 1 h and 1 day**, **Ban** (a second tap within 4 s confirms) and **Unban**, sent through Helix (`moderation/bans`, `moderation/chat`) in your name; the chat then shows the result as for any moderation. The extra permissions (`moderator:read:chatters`, `moderator:manage:banned_users`, `moderator:manage:chat_messages`) are never asked at the normal login: **Enable moderation tools**, in the list or on a card, logs you in again with them, and later logins ask for them again until you log out (`tu_mod_tools`). Twitch's refusals (not a moderator of this channel, missing or expired permission, too many requests) are shown in the site's language
- **Replies open their conversation**, like the apps: clicking the “Replying to @someone” line opens the conversation history in the card over the chat — the thread's first message, then every reply still in memory (Twitch's `reply-thread-parent-msg-id`), oldest first, with the one you clicked highlighted and centred; the chat itself doesn't move. When the first message has left the chat, its line is rebuilt from a reply (Twitch sends the original author and text with every reply). New replies to the thread join it while it's open; clicking a message opens its author's card (reply, mention), a mention the card of the person named. A reply no longer in memory opens on the whole original text instead (click again to fold it)
- Moderation honoured: deleted messages struck through or removed; a moderator's `/clear` says so in the chat
- **Show timestamps** (Settings → Chat, off by default): the time in front of each message — turn it on or off there; in 12 h or 24 h (Auto follows the device's language, or pick one)
- Scrolling pauses when you scroll up, with a “new messages” button
- **Chat synced with the video** (Settings → Chat, on by default, like the iPhone app): during a live, a message shows once its arrival time plus the player's delay behind the live edge has passed — that delay minus a 2 s margin (`SYNC_MARGIN` in `chat/view.js`: Twitch viewers who write are a little behind the edge themselves), 60 s at most. The delay is smoothed but follows a stall within half a second (the time spent waiting is added to hls.js's measure until playback resumes); when it drops (Live, +10 s, sync turned off), waiting messages come out in order within a few seconds. Your own messages, notices (server, site) and banners (pinned message, hype train, prediction, raid) never wait; subs, raids and announcements in the chat do, as in the app. Moderation applies to waiting messages; no timer runs while none are waiting. “⏱ −6 s” in the chat's header shows the delay — click it to turn syncing off (struck through) or back on. Both queues are capped (`QUEUE_MAX`, `DELAYED_MAX`): on a hidden page (another tab or app, picture in picture) no frame comes to draw them, and a very busy chat used to pile up thousands of messages there, drawn all at once on return; after a long absence, only the latest 300 are drawn (150 on iPad and iPhone). The Twitch emotes remembered for autocomplete (1,000 most recent) and the names of chatters present (5,000) are capped too
- **Chat memory on long lives**: the list keeps 300 messages (`MAX_NODES` in `chat/view.js`; five times as many while scrolled up) — 150 on iPad and iPhone, like Twitch, since Safari can keep every frame of each animated emote still in the page decoded, and a long live crashed the tab after a few minutes. Only the latest 20 Giphy GIFs stay images (6 on iPad and iPhone; older ones turn back into their text, while you follow the chat), the emote picker draws only its open tab and is emptied when closed (up to 800 emotes, animated ones included, stayed in the page), and the Twitch info of emote cards is kept for the last 100 emotes. The pinned message is measured on the next frame rather than inside its `ResizeObserver` (Safari logged a “ResizeObserver loop”), and the live uptimes of the page under the player are no longer rewritten every second while the player covers it
- **VOD chat**, replayed in sync with the video: after a jump it opens on the messages just before that point (up to 40), and an error from Twitch is retried instead of ending the replay
- **Bot commands** (Nightbot, StreamElements, Fossabot, Moobot) without typing `!commands`: searchable, a click puts one in your message (or copies it when you can't write). A bot that doesn't answer is named (“No answer from …”) and asked again next time, instead of showing “no commands”
- **Chat of an offline channel**: the player opened on an offline channel — or the **Chat** button of the channel's page, under “Offline”, which also shows the chat if it was hidden — joins its chat, as Twitch keeps it open between streams — read and write as during a live, with the channel's emotes, badges, pinned message and history, but no channel points presence, drops or hype train; a line at the top says the channel is offline. **When the channel goes live, the live starts by itself**: every 30 s a small GQL request (not through the Worker) checks whether it's live; once it is and the Worker has its links (Twitch sometimes takes a few seconds to serve it: checked again next time), a “… is live” toast and the live starts with those links, keeping the same chat (messages and connection: the hype train, drops and presence are added) and staying minimized if the player was. Stopped as soon as the player moves on (closed, another channel); hidden page: nothing, then a check when it comes back. **Refresh** on the “Offline” screen keeps the chat too
- **Bot commands of an offline channel** (the bots' APIs don't depend on the live): a “Bot commands” button on the channel's page, under “Offline”, opens the same searchable list in a sheet, where a click copies the command; in the player's chat, the header button
- **Outgoing raid banner**: when the streamer raids, a banner at the top of the chat says “Raiding …” with the viewer count and a **Follow** button; with Settings → Chat → *Follow raids* on, it counts down (“leaving in 10 s”) and its × lets you stay
- **Clip links** posted in the chat play in TwitchUnblock instead of opening twitch.tv

### Everything else
- **Apps page** (`/apps`, `apps.html`, Settings → About → *The apps and how to install them*): what TwitchUnblock does and how to install it on each device (iPhone and iPad, Android, Apple TV, LG TV, Mac, browser), with the sources to copy and the download buttons, and a phone you can tap to tour the app: home, a live and its chat, a channel page, Discover, Search, My VODs and Settings, drawn in HTML on the model of the iPhone app's real screens, with made-up channels (`assets/js/apps/phone.js`, tour texts in `tour-texts.js`, style in `assets/apps-tour.css`); the app's own labels come from `tour-app.js`, rebuilt from the iPhone app's texts with `node tools/apps-labels.mjs <app Sources folder>`; each stop of the tour lights up what it talks about on the phone. The device that opens it is picked first (`#ios`, `#android`, `#atv`, `#lg`, `#mac` or `#web` in the link picks another), in the site's language or `?lang=`. Its texts are in `assets/js/apps/texts.js` (7 languages, checked by `tools/apps-check.mjs`), drawn by `assets/js/apps/page.js`; the service worker keeps it apart from the site's own page.
- **Settings in pages**: a menu (General, Appearance, Player, Chat, Notifications, TwitchUnblock Connect, Backup and stats, Expert settings, About), then one page per section; the chat settings are grouped into Display, Filtered messages and Behavior. **While watching**, the ⚙ button at the top of the player opens them over the live, and the player bar's ⚙ menu has *Chat settings* and *All settings* — in fullscreen too: the sheet moves into the fullscreen player while it's open
- **Ko-fi** (https://ko-fi.com/mxfia19): a cup button next to Discord in the top bar (not on phones, where the bar is already full), a row under Discord in Settings → About, and a link at the bottom of the followed channels column
- **Top bar buttons you can hide** (asked for by a user): Settings → Appearance → **Header** has a switch each for Discord, Ko-fi and *Bug or idea*, all shown by default. A hidden button stays in Settings → About (and the report card at the top of Settings); with *Bug or idea* hidden, its new-reply badge shows on the top bar's ⚙ instead, which leads to that card; kept on that device only (`hiddenHeader`, the same name as in the iPhone app, in the backup file), applied before the page shows (the inline script of `index.html`)
- **Top bar that fits its width**: whatever the language, the account (signed in or not) and the followed channels column (closed: its button joins the bar), when the top bar runs out of room the text of *Bug or idea* gives way to its icon, then the tabs' text, then *Log in*'s (`fitTopbar`, run when its width or its content changes)
- **Themes** (Settings → Appearance): light, dark, OLED black or slate background — or your device's — and the app's seven accent colors, applied before the page shows
- French, English, Spanish, Russian, Traditional Chinese (繁體中文, Taiwan wording, contributed by [trend0522](https://github.com/trend0522)), Italian (contributed by [Domenico-lel](https://github.com/Domenico-lel)) and Arabic (العربية, contributed by [ipapplus](https://github.com/ipapplus); the layout stays left to right for now) — follows your device language by default; any Chinese browser (zh-TW, zh-HK, zh-CN…) gets Traditional Chinese, the only Chinese the site has. The Russian, Chinese and Italian translations were made with AI: the settings say so, with a button to report a mistake. Live notifications come in the site's language, Chinese included, and the usage count keeps the script (`zh-Hant`, like the apps) instead of only two letters
- **Twitch-style links**: replace `twitch.tv` with the site's address — `/xqc`, `/xqc/clips`, `/xqc/about`, `/videos/123?t=1h2m3s`, `/directory/category/just-chatting` — and the browser's back/forward buttons move between pages
- **More Twitch-style links**: `/xqc/schedule`, `/xqc/videos?filter=highlights`, `/xqc/videos?filter=collections` (playlists), `/clip/<slug>` and `/xqc/clip/<slug>`, `/directory` (categories), `/following` (Home), and `?channel=xqc`, `?vod=<id>` (or `?id=`), `?clip=<slug>`. Opening `/xqc` starts the live when the channel is online
- **Link / ID tab**: *Open a VOD* — paste a twitch.tv/videos/… link or a VOD ID (a `?t=` time is kept), or a clip link, then **Open**
- Streams, VODs, clips, categories and channels are real links: middle-click or Ctrl/Cmd + click opens them in a new tab
- **Bug reports & ideas** from the top bar, the settings or the player, screenshots included (pick them or paste with Ctrl+V). Logged in, a report is signed with your Twitch account (checked by default, you can untick it); otherwise you can add a nickname — so the developer knows it's you from one report to the next (the choice and the nickname are remembered in this browser). **My reports** shows where each one stands (received, seen, accepted, in progress, in test build — the fix or feature is already in the test version, not yet in the regular one —, done, declined) and the developer's reply, and lets you answer back — updated on its own; a banner tells you when the developer replies. A report that's done or declined, with the developer having the last word, is no longer checked (opening it still looks once); answering it brings it back. A report signed with your Twitch account is linked to it (the Worker checks the login with Twitch): logged in with that account in another browser, the apps, or after clearing this one, **My reports** gets it back with its conversation (`POST /api/feedback/mine`, at most every 10 minutes); a report signed with a nickname, or not signed, stays on the device that sent it
- **The report form**: 🐞 Bug, 💡 Idea or 💬 Other, 5 to 2,000 characters, up to 3 screenshots (**Add screenshots**) and an optional Discord name or email so the developer can reply; before you send, it lists what is attached automatically
- **Switch account** in the settings; after logging out, Twitch asks which account to use instead of signing the old one back in
- **No Twitch account** (Settings → General, like the iPhone app): hides everything that asks you to log in — the top bar's login button, Home's login cards (an empty Home says how to follow channels without an account), the account section of the settings, the chat's “log in to chat” button, “log in to see more” under lists and TwitchUnblock Connect's twitch.tv login note. It only applies while no account is logged in: logged in, the switch is greyed out and says to log out first
- Logging in without a popup (phones, blocked popups) brings you back to the page you were on, live or VOD included; declining on Twitch's page says so. When Twitch can't be reached as the site opens, you stay logged in with the account last checked on this device, and the login is checked again once the connection is back
- History and progress synced across devices when logged in, merged by date (the most recent first); each Twitch account keeps its own history on a shared device (set aside at logout, back at the next login), and nothing is sent before the backup was read
- **Progress only goes forward, unless you erase it**: for each VOD the account keeps the furthest position any device sent, so a device that was offline can't pull another one back. The × on a *Continue watching* card (or **Remove from list** in the apps) erases it on the account too: the Worker forgets the position and raises the VOD's generation (`reset` in `POST /api/sync/post`, `gens` in both answers). Positions from before, still held by another device, no longer bring it back: up-to-date apps send the generations they know and replace their own position when the account's is newer; an older app version that doesn't send them only gets a position further than the erased one through
- **Continue watching can be turned off** (Settings → General → *Continue watching*, right after *Recent channels*; on by default): this browser then neither saves nor reads where you stopped in a VOD (VODs start from the beginning, or from a link's `?t=`), adds no VOD to its history, and hides the home row and the purple bar on thumbnails. Turning it off also erases what this browser had kept about VODs (their history entries, positions and lengths); a browser where it was already off is cleaned up on its next visit. **Recent channels** works the same way: turned off, opened channels are no longer kept in this browser and those it had are erased. With both off, nothing of the history stays: the `twitch_vod_history` key disappears. The account's history isn't touched: while either is off, the account's VODs or channels stay in memory only and go back with each sync, so the iPhone app keeps them, and turning it on again brings them back here. Without an account, what was erased is gone
- **Synced settings** (Settings → Account → **Sync my settings**, on by default, logged in only): the chat settings (timestamps and time format, alternating background, deleted messages, earlier messages loaded, bots, gifted subs, watch streaks and plain highlighted messages, commands, hidden words, people and emotes, favorite emotes, highlighted words), the top streams language, the VOD speed, the *Recent channels* switch, pinned channels, and hidden channels, categories and tags follow your Twitch account on the website and the iPhone app. One document per account on the Worker (`GET`/`POST /api/sync/prefs`, same Twitch-token check as the backup, 64 KB per send), apart from the history backup — `/api/sync/post`, which the 1.5.0 iPhone app and the Android app keep using, never touches it. It has four parts, each with its own modification date, and the latest one wins part by part: `common` (the settings both have under the same backup name), `pinned`, `hidden` and `ios` (the app's own customisation, kept for its other devices, never read by the site). Not synced, because they depend on the device: the site language, the preferred quality, the usage-count consent, the home list layout, notifications, theme, volume, chat size, the top bar buttons, live sources and your own Worker. Changes leave a few seconds after the last one, after a read of the server; what comes from the server is applied without being sent back. A device that never changed anything for the account takes what the account has first (its own pinned/hidden lists and hidden chat words or people added, nothing lost); one still on default values never sends them. When both sides changed since the last exchange, pinned and hidden lists are merged against the list of that exchange (something removed on one side stays removed), and settings follow the latest date. A setting added to `common` later (`PREFS_COMMON_ADDED` in `main.js`: `hiddenEmotes`, `favoriteEmotes`, `hideGiftSubs`, `hiddenTags`, `chatAltBg`, and `hideWatchStreaks` and `plainHighlights`) doesn't count as a change on a device that still has its default value: otherwise the first visit with the new version dated that device's `common` from now and overwrote what the app had put there. Turning the switch off sends and applies nothing on that device
- **Live notifications**: a notification when a channel you follow goes live, even with the site closed — on a computer, as long as the browser is running (Settings → Notifications, with a test button). The settings say whether they're on for this device, and for how many channels (the number the Worker actually keeps) — up to 500: pinned channels and the ones followed on this device come first, then the account's; logging out stops them for the account's channels right away. **Notified channels** (same place) lists the followed channels with a switch each: the ones turned off are never sent to the Worker, and a channel followed later is on by default. A lost or replaced browser subscription is picked up again on the next visit (if the browser refuses, the settings say to turn the switch off and on again), and changing the site's language changes the notifications' language. Brave turns off Google's push service by default, so it refuses every subscription: there, a failed switch says which setting to turn on (brave://settings/privacy → *Use Google services for push messaging*, then restart Brave). On iPhone and iPad, install the site first (iOS 16.4 or later, see below)
- Anonymous usage count, shown in the settings (see below)
- Mobile-first layout: bottom tab bar, settings sheet, landscape view; clicking the tab you're already on (or the logo, from Discover) smoothly scrolls back to the top
- **Installable as an app** (PWA): an icon on the home screen or desktop, the site in its own window without the browser bar, and live notifications even when it's closed (on a computer, as long as the browser is running). **Settings → Install the app** shows the steps for your device, with an Install button when Chrome or Edge offer it (hidden once installed, and on plain-HTTP self-hosting, where browsers allow neither installing nor notifications). The title bar follows the chosen background
  - **iPhone / iPad**: in Safari, Share (or the ⋯ menu) → Add to Home Screen, keep “web app” on if offered, then open it from the icon and turn notifications on (iOS 16.4 or later)
  - **From the apps**: their live notifications through ntfy are gone. iOS: Settings → Features in testing → **Open the website**; Android: Settings → Notifications → **Open the website**. Both open `/?install=notifications`, a **Live notifications** window with these steps (the installed web app, and a browser that can already show notifications, go straight to Settings → Notifications). Someone still subscribed through ntfy (older app versions) now gets, instead of live notifications, an invitation to switch to these (see [How it works](#how-it-works))
  - **Open in the iPhone app**: in the web app on iPhone and iPad, Settings → Notifications → **Open in the iPhone app** (TwitchUnblock or TU Test, off by default, kept on that device only) makes a tapped live notification open the channel's page without starting the stream, then hand over to the app through its link (`twitchunblock://live/<channel>`, `twitchunblock-test://` for TU Test — the one the Discord bot's **Open in the app** button uses). iOS usually asks to confirm; turned down, or without the app, you stay on the channel's page. When the website was closed, the service worker marks the address it opens (`?notif=1`, removed at once) so the page knows a notification opened it
  - **Android**: browser menu ⋮ → Install app / Add to Home screen
  - **Chrome / Edge on a computer**: the install icon in the address bar, or the browser menu → Install
  - **Safari on Mac** (macOS Sonoma or later): File → Add to Dock
  - **Firefox**: use Chrome or Edge to install it; notifications still work while Firefox is open
- **Guided tour and What's new**: on your first visit, a guided tour runs on the real screens (it waits for Home if you arrived through a link to another page); after that, each new version shows what's new since your last visit. Settings → About → **Changelog** has the whole list, and **Replay the tutorial** starts the tour again
- **Backup to a file** (Settings → Backup and stats): **Export** saves your followed channels and categories, your hidden channels and categories and your settings, in a file named after the platform, version and day (`twitchunblock-web-2026.12.22-2026-12-22.json`; the apps: `twitchunblock-ios-…`, `twitchunblock-android-…`); **Import a file** loads it in another browser or in the apps, and reads the apps' backups too — follows are added to the ones on this device (300 at most), hidden lists merged, settings replaced
- **Two addresses, your data moves with you**: the site is at https://twitchunblock.tech and at https://twitchunblock-web.pages.dev — the same site, both stay. The browser keeps each address's data apart, so Settings → Backup and stats → **Other website address** moves it: **Get my data from …** brings the other address's data here, **Go to … with my data** takes yours there and opens it. Everything moves (followed channels, settings, history, progress, Twitch login), except what belongs to one network or device; it replaces the same data at the address that receives it. It goes through a small window of the other address, never through the address bar or a server
- **Opens offline**: the site's last version opens even without a connection (after waiting about 3.5 s for the network); lives and VODs still need it

---

## TwitchUnblock Connect (browser extension)

The website can't use your Twitch web session: twitch.tv's login cookie is out of any other site's reach, and the site never asks for it. **TwitchUnblock Connect** is a small extension for desktop browsers (Chrome and other Chromium browsers, Firefox) that keeps that session on its side and does a short, closed list of things for the site — mostly in the main player, during a live (not the multi-live tiles, not VODs):

- **Channel points while you watch**: a “minute watched” every 60 s while the live plays (a hidden tab counts, a paused player doesn't), like the iPhone app. Your balance — with the channel's own points name and icon — and your watch streak show at the top of the chat
- **Bonus chests**: claimed on their own (“+50” in place of the balance for a moment), or with a click on the gift when *Claim automatically* is off in the extension
- **Channel rewards**: a click on the balance lists the channel's custom rewards (cost, color or image), greyed out when you're short on points or when one is paused, out of stock or on cooldown (with the time left). Picking one asks for a confirmation (title, cost, the streamer's prompt, and your message when the reward needs one, 200 characters at most) before anything is spent. 🧪 With TwitchUnblock Connect 0.7.4, Twitch's own **Highlight My Message** (your message arrives highlighted in the chat) and **Send a Message in Sub-Only Mode** come first in that list when the channel has them on, at the channel's price (or Twitch's default one): you write one line of 500 characters at most, and Twitch posts it in the chat. The second one only shows while the chat is subscriber-only and you can't already write there (not a subscriber, founder, moderator, VIP or the channel); its message shows in the chat under a small “Sent a message in sub-only mode” line
- **Drops**: the drops card shows your progress for each drop of the campaign (bar, minutes watched), what's claimed and a **Claim** button. While a live with drops plays, the extension moves them forward every 10 s the way the iPhone app does (reading the stream's playlist, without downloading the video), claims them itself when *Claim automatically* is on, and the site says “Drop claimed: …”
- **Predictions**: the prediction card gets an amount box with quick amounts (10, 100, 1,000, max), the outcome buttons, then a confirmation (amount and outcome) before anything is sent; your bet shows on the card, then whether it won. One outcome per prediction, as on Twitch
- **Twitch polls**: a card with the choices, their share and a vote button; extra votes paid with channel points (cost shown, confirmed first) when the channel allows them
- **Raids**: joined as soon as the channel announces one, for the raid bonus (“Raid bonus” in the raid banner); following the raid works as before, and an error never stops it
- **Higher qualities (1440p and above)**, from version 0.2.0: Settings → Player → *Higher qualities*, off by default. On channels streaming above 1080p (Enhanced Broadcasting), the live goes through your account, with a switch to the usual source during Twitch's ad breaks if you have neither a sub nor Turbo (see [Player](#player))
- **Ad-free with your sub** (0.3.0): Settings → Player → *Ad-free with my subscription*, on by default. When Twitch serves no ads to your account on that channel (you're subscribed, or have Turbo and the channel accepts it: `hide_ads`, or `show_ads` false, in the account's playback token — never Turbo alone), the whole live goes through your account, in the usual qualities (1440p and above only with *Higher qualities* on), with no ad break at all. A notice says so the first time
- **Open twitch.tv on TwitchUnblock** (0.4.0, in the extension's window, off by default): twitch.tv's home, channel, VOD, clip and category pages (clips.twitch.tv and m.twitch.tv included) open on the site, at the same path, while the connection to the site is on. Sign-in, settings and the other Twitch pages stay on Twitch, and so does a page opened from the site (the clip sheet's *Open on Twitch* adds `?tu=0`) or with `?tu=0` in its address — and, since 0.4.1, so does the Twitch tab the extension opens for its integrity token
- **Last resort** (0.3.0, works with 0.2.0 too): when no live source answers while the channel is live (or the Worker can't be reached), the live plays through your account by the extension, with its ads unless you're subscribed
- **Follow / unfollow** (0.3.0): a **Follow** button next to the live's title follows the channel with your twitch.tv account (Twitch removed following from its public API); **Following** unfollows it after a confirmation. Not on your own channel (the account the site is logged in with), which Twitch won't let you follow; its channel page has no *Follow* on this device either. The site's followed list follows
- **Drops to link** (0.3.0): a campaign whose game account isn't linked gets a link to link it instead of **Claim** (claiming it could lose the reward)
- **Clip** (0.3.0): a **Clip** button next to the live's title clips the live with your account, at the moment the player shows (the live is a few seconds behind Twitch), like the iPhone app; a sheet then gives the clip's link (copy, open on Twitch, where its title and length are set). One clip per 10 s; a channel that doesn't allow clips says so
- **Drops page** (0.3.0): Settings → TwitchUnblock Connect → **My drops**, or **All my drops** in the chat's drops card: every campaign of your account — the started ones with your progress, then those not started yet (once the extension holds a Twitch integrity token) —, with the game's box art, the dates, **Claim**, and the link when a game account must be linked
- **Account events live** (0.3.0): while a tab of the site is visible or a live plays, the extension keeps Twitch's own event connection for your account (Hermes, as twitch.tv does): points earned (“+10” in place of the balance), chests of the channel you're watching on the site (claimed right away with *Claim automatically*; since 0.5.1, not those of a channel watched elsewhere), prediction results (“Bet won: +2,500 points”) and drops (progress, claimed, ready, to link) arrive as they happen, and the player re-reads points and drops only every 5 min. Settings → TwitchUnblock Connect says whether they're live; if Twitch refuses that connection to the extension, everything is re-read every minute as before
- **Chat identity** (0.5.0): Settings → Chat → **Chat identity**, or Settings → TwitchUnblock Connect: pick the badge shown next to your name in chat, on Twitch too — the global one (Prime Gaming, Turbo, an event…) and, while watching a channel, that channel's own (subscription, bits…), which replaces it there. Like twitch.tv's Chat Identity and the iPhone and Android apps. Only the badges Twitch gives your account are offered; one real click per choice. Without the extension 0.5.0, the Chat row says so, with the link
- **My proxy** (0.6.0): up to 5 HTTP proxies of your own, set in the extension's window, become live sources of the site (see *My proxy* above). Under Firefox, only the extension's own requests go through them, and the first proxy added asks for the optional `proxy` permission; under Chrome, the proxy setting is browser-wide, so while a live plays through a proxy, the same Twitch live addresses opened elsewhere in Chrome go through it too (taken off 10 s after the last playlist)
- **Twitch Recap** (0.7.0): Settings → TwitchUnblock Connect → **Twitch Recap**: the yearly Twitch Recap of the extension's account, like twitch.tv/annual-recap — hours watched, days, chat messages, gifted subs, hype trains, clips, your most watched channels **with their hours** (tap one to open it), your categories and emotes, and the streamer side if you stream (hours streamed, peak viewers, new followers and subs…, new Affiliate or Partner). Past years since 2023 are offered as chips. Nothing to update each December: the extension finds the newest year on its own (the current year as soon as Twitch has it for your account, else the year before) and its query adapts to the fields Twitch has that year. When your new recap comes out (checked in December, and in January for the year before, at most every 6 h), a card on Home says so: **See my recap** opens it, ✕ hides it until next year, and it doesn't show once you've opened that year's recap. Read-only, read again at most every 30 min. Same screen in the iPhone and Android apps
- **Live channels for you** (0.7.3): the *Live channels for you* list of the column and the Following tab becomes the one Twitch recommends to the extension's account (twitch.tv's own “Live channels” column), read with the session (`recs.get`: one list a minute at most, no click); without it, or if the extension refuses, the site shows the list Twitch gives without an account
- 🧪 **Highlight My Message and Sub-Only Mode** (0.7.4): Twitch's automatic rewards *Highlight My Message* and *Send a Message in Sub-Only Mode* join the channel rewards (`rewards.get` gives them with the channel's price, and whether the account is subscribed when the second one is on); the message is sent by `rewards.message` (a spend: real click and the setting), one line of 1 to 500 characters, refused for the second one to a subscriber
- **Same account on both sides**: when the extension's twitch.tv account isn't the one logged in on the site, bets, votes, rewards, follows, clips and badge choices are refused by the site (they would go to another account than its follows and chat), and the extension's section in Settings says so
- **The extension's window** (its icon in the browser's toolbar; light or dark like the system; in English, French, Spanish, Italian, Japanese, Russian or Arabic (0.7.2 and later), following the browser): **Status** — connected as @login, *Log in to twitch.tv in this browser* (with an **Open twitch.tv** button to Twitch's login page), session refused by Twitch, or couldn't check (network) — and until when its integrity token is valid (or that none was needed yet); **Settings**; **My proxies**; **Diagnostic**; a short **Security** note; the version at the bottom. When the browser hasn't granted all its site access (Firefox lets you withdraw it), an orange card offers **Allow access**
- **Integrity token**: some of Twitch's write requests need its integrity token. The extension makes it in a normal (not private) twitch.tv tab you already have open, or else opens one in the background — not focused, muted — and closes it right after, so a twitch.tv tab can flash by; the token is then kept until it expires
- **After an install or an update**: the site's tabs already open get the new script at once (the old one goes quiet), so they keep working without a reload
- **Firefox 140 or later**: at install, Firefox shows its built-in data consent for what the extension handles — your Twitch session, sent to Twitch with its requests, and the actions taken through the site — though nothing goes anywhere but Twitch (or your own proxy)
- **Its settings, seen from the site**: Settings → TwitchUnblock Connect also says whether *Claim automatically* and *Predictions, votes and rewards from the site* are on in the extension; they can only be changed in its window

Without the extension, with its connection to the site turned off, or on a phone, the player shows nothing more. When it's installed but the browser isn't logged in to twitch.tv, a line in the chat says so.

**Install**: on Firefox, from [Firefox Add-ons](https://addons.mozilla.org/firefox/addon/twitchunblock-connect/) (it then updates itself); on Chrome, Edge and Brave, download `twitchunblock-connect-chrome.zip` from the [latest release](https://github.com/TwitchUnblock/TwitchUnblock-Web/releases/latest), then follow the [install steps](extension/INSTALL.md) (the developer notes are in [`extension/README.md`](extension/README.md)). The website's **Settings → TwitchUnblock Connect (extension)** says whether it's installed (and which version), connected (`@login`), missing a Twitch session or turned off, with the link to install it.

**Updates**: on Firefox, the version from Firefox Add-ons updates itself: every version that reaches `main` is sent to addons.mozilla.org by the *Extension* workflow (job *Publish on AMO*, [`extension/dev/AMO.md`](extension/dev/AMO.md)), and Firefox installs it once Mozilla has reviewed it. On Chrome, Edge and Brave, installed by hand, the extension never updates itself. The site knows the latest published version (`CONNECT_LATEST` in `public/assets/js/connect.js`): when the extension it detects — connected, or with its connection to the site turned off — is older, a discreet line at the top of every page says “TwitchUnblock Connect 0.2.0 is available (you have 0.1.0)”, with the download link and, under *How to update?*, the steps of the [install guide](extension/INSTALL.md) (replace the folder's content, then reload the extension). Not on Firefox, where the new version only reaches Firefox Add-ons after Mozilla's review. Once closed, it stays away until the next version (remembered in the browser); nothing shows without the extension or once it's up to date. `CONNECT_LATEST` must equal the version in `extension/manifest.json`: `node extension/dev/check-site-version.mjs` fails otherwise. It runs in the *Extension* workflow, before the release, and in the *Docker image* workflow, as a job of its own that doesn't hold the image back — so a new version of the extension and the site's line ship together.

**Security**
- The Twitch session cookie and the integrity token never leave the extension's background: not to the page, not to its content script, not to TwitchUnblock's servers. The site sends nothing about it to the Worker or the relay; the usage count only gets the extension's version and browser, or that it's missing (see [Usage count](#usage-count)).
- The page and the extension only talk through `window.postMessage` to the page's own origin; each side drops anything from another window, another origin or another protocol. The content script only runs on the official website, top frame only (the repository's `extension/` folder, loaded by hand for tests, also has the test branch's preview; the published packages don't, nor the `tabs` permission since 0.3.0).
- A closed list of operations, every argument checked on both sides (channel login, amounts from 1 to 250,000…): no free GQL request, no generic relay. Every answer is checked again by the site before use; a malformed one is an error, never a guess.
- Spending points (bets, paid poll votes, rewards) and voting need a real click: the site sends the request inside the click on **Confirm**, **Vote** or **Redeem**, and the extension refuses it otherwise, or when *Predictions, votes and rewards from the site* is off. Its settings are only changed in its own window, never by the page.
- Since 0.3.0, **one real click per spend**: the content script keeps the page's trusted clicks (`isTrusted`, which no page script can fake); a spend, a follow, a clip or a badge choice needs one less than 5 s old and not already used — the browser's activation, true for a few seconds after any click, used to let several through
- **Content-Security-Policy** (a `<meta>` tag in `public/index.html`, so it holds on any host: Cloudflare Pages, Docker): only the site's own scripts, hls.js from its two CDNs, and, by their SHA-256, the page's two inline scripts and the three `onerror` handlers the scripts write into the HTML; no plugins (`object-src 'none'`), no `<base>` (`base-uri 'none'`). `node tools/csp-check.mjs` checks it (`--fix` rewrites it), and the *Docker image* workflow runs it
- The extension limits the pace itself (reads at most once per 3 s per channel, one minute watched per 50 s, one drops pulse per 8 s, one clip per 10 s, 60 requests a minute in all; the higher-qualities playlists on their own budget, 240 a minute, read from Twitch at most once a second each).
- The account's events (0.3.0) come from Twitch's Hermes, to which only the extension connects, with the session; the page gets a closed list of numbers and ids (balance, gain, chest claimed, prediction result, drop progress), checked by the content script and again by the site.
- Higher qualities (0.2.0) are the one thing more that reaches the page: the account's live playlists, **rewritten** by the extension — playback tags, ad breaks without Twitch's tracking attributes, and the addresses of the video segments on Twitch's CDN. The playback token, the usher address and the playlists' own addresses stay in the extension; the page only gets a random id per quality, valid for that Twitch session (6 h at most). A segment address gives a few seconds of that live and nothing about the account. No `declarativeNetRequest`: the page gets no right to read Twitch by itself.

Messages, operations, error codes and limits: [`extension/PROTOCOL.md`](extension/PROTOCOL.md). On the site's side, `public/assets/js/connect.js` is the bridge (detection, requests, time limits, answers checked), `public/assets/js/chat/connect-live.js` the player and chat part, `public/assets/js/hq.js` the higher qualities and `public/assets/js/connect-update.js` the update line; `node tools/connect-check.mjs` checks the bridge — the update line and what the usage count gets included — and `node tools/hq-check.mjs` the higher qualities, with a fake window, a fake extension and a fake player (no browser, no network).

---

## LG TV (webOS)

An app for LG TVs, made for the remote. It's packaged: the app itself is in the `.ipk`, with its own interface (`webos/src`) and the website's modules (`public/assets/js`: Worker and GQL calls, live sources, video player, chat, translations), put together when it's built. It replaces the first version, which only opened the website in TV mode.

- **Home** in rows: followed channels that are live (your Twitch follows when you're signed in, plus the channels followed on the TV), VODs to resume, the top lives (in the TV's language, or all languages in the settings) and the top categories. The next page loads as you get to the end of a row
- **Search**: channels and categories as you type, with the on-screen keyboard or the TV's own (**OK** on the field)
- **Category**: its lives, most watched first. **Channel**: its live, *Follow on this TV*, its VODs
- **Full-screen player** for lives and VODs. It's the website's player: same live sources in the same order, same relays and fallbacks, channel ad breaks announced (with the sound cut, as on the website), VODs resumed where you left them. With the controls hidden, **left / right** go back / forward 10 s (faster when held, on a VOD), **OK** pauses or resumes, **up / down** bring up the control bar: play/pause, ±10 s, back to live, quality, live source, speed, chat, write in the chat, channel page. **Back** hides the bar, then closes the player. The remote's play, pause, rewind, fast-forward and stop keys work too
- **Chat** on the side (left or right, three text sizes, shown or hidden by default), with badges and 7TV, BTTV and FFZ emotes, synced with the picture on a live and replayed on a VOD; writing in it needs a Twitch account
- **Settings**: language, live source order (Moldova, official Twitch), preferred quality, low latency, top lives language, chat, Twitch account, web session from the iPhone, and with it channel points and watch streak (below)
- **Twitch account with a code**: the TV shows a code to type at `twitch.tv/activate` on a phone or a computer (an installed app has no page to come back to after a sign-in). With an account: your Twitch follows, and writing in the chat. Without one, the channels you follow stay on the TV. The token stays on the TV and only goes to Twitch
- **Several Twitch accounts** (TV app 0.4.3; asked for by a user): *Add an account* signs another one in with a code, and the account that was signed in is put aside with its renewal token and its web session from the iPhone (`tu_tv_accounts`, five at most). *Switch to …* brings an account back — the current one is put aside in turn — and the app restarts for it (follows, chat, points); *Remove* forgets an account put aside and revokes its token at Twitch. Signing in again with an account put aside takes it out of the list
- **Remote**: the arrows move to the nearest item, **OK** activates it, **Back** (or Esc / Backspace on a keyboard) goes back; on the home screen it goes up to the tabs, then quits the app. Coming back to a screen puts the focus back where it was, and a row remembers its last card. The Magic Remote's pointer works too (hovering selects, clicking activates, the wheel scrolls)
- **Start-up**: the app's icon shows while it loads; if it hasn't started after 20 seconds, it says *TwitchUnblock couldn't start.* with the first error (message, file and line) to copy into a bug report, and **Back** (or Esc) quits
- **Staying signed in**: at each start, the TV checks its Twitch token and renews it when it has expired, so no new code is needed; Twitch refusing the renewal signs the account out, Twitch out of reach changes nothing. A code that expires before it's entered gets **New code**. **Log out** also revokes the token at Twitch (the channels followed on the TV and the web session from the iPhone stay), and signing in a sixth account pushes the oldest one put aside off the TV (its token revoked), with a notice naming it
- **Back from a tab**: on *Search* or *Settings*, **Back** first goes to *Home*; on Home, it scrolls back to the top with every row back at its start and the focus on the Home tab, then quits the app
- **Home, in detail**: *Followed channels live* mixes its three lists without duplicates, sorted by viewers (one that fails doesn't hide the others); *Continue watching* has up to 15 VODs started (more than 10 s in) and not finished (more than 30 s left). Coming back to Home after 2 minutes reloads it (otherwise only *Continue watching*), the focus staying on the same card; changing the top lives language reloads it too
- **Load more**: a category's lives and a channel's VODs (24 at a time) load the next ones as you near the end, and a **Load more** button does it too. **Follow on this TV** turns into **Followed on this TV** (press it again to unfollow): up to 300 channels, kept on the TV with or without an account — it doesn't follow on Twitch
- **Player bar and info**: the control bar hides itself after 5 s without a key (not while paused, or with a menu, the keyboard or a message open). On a VOD, the bar's progress line (time / length) can be selected, and left / right on it move playback; a jump with the bar hidden shows it for 2.5 s. The top shows the channel's avatar and name, the title, the game, the viewers and how long it's been live, with the live badge and how many seconds behind the live you are (or *VOD* and its date); title, game and viewers are read again every 45 s
- **Quality and source menus**: a check mark on the quality playing, and *Auto* shows the level it's actually on (*Auto · 720p*); notes say when the channel adds its own delay, or when Twitch only has the Source quality for it. A quality the TV can't decode (HEVC, AV1) is replaced by another, with a notice. Picking a quality makes it your preferred quality; picking a live source restarts the live from it, says *Source: …* and moves it to the top of your order (not *Twitch account (ad-free)*, which leaves the order as it is)
- **VODs in 1440p (Source)**: the TV gets the original quality the Worker adds to VODs above 1080p, as on the website (see *VODs in 1440p and above, without an account* in [Player](#player)), and keeps it only when it decodes its codec (HEVC or AV1) in hardware
- **VOD speed and resume**: the speed (0.5× to 2×) is kept from one VOD to the next; a resumed VOD says *Resuming at …*, and the position is saved every 5 s while it plays
- **When a live can't play**: a message says why — network error, not available in your region (Twitch keeps it to some countries), *The channel is live, but no source is answering right now*, offline, or unavailable — with **Retry** (not for an offline channel), **Open the channel** and **Back**. *The live has ended.* shows when two reads in a row (every 45 s) find the stream gone. A channel that adds its own delay is told once per channel, and relays blocked by the home network once per launch (the source menu keeps a line about it)
- **Background and sound**: the video pauses when the app goes to the background (the remote's Home key, another app); a video that started without sound gets it back with **OK**
- **Chat, in detail**: recent messages when a live opens (60 at most), 150 lines on screen, three badges per name, an emote that doesn't load shown as its name, raid announcements. Moderators' actions apply (deleted messages and a purged user's messages removed, *A moderator cleared the chat.*), a message Twitch refuses says why, a ban turns the chat read-only, a timeout gives its length, and a VOD moment without messages says so. Writing uses an on-screen keyboard with a punctuation row (500 characters, **Send**); too early, it says *The chat is connecting*, and an expired token is renewed once, then the chat reconnects
- **About** (Settings): the app's version and build, and the repository's address. The TV's own screens are in French, English, Spanish, Italian, Russian, Traditional Chinese and Arabic (the rest comes from the website's translations); changing *App language* restarts the app

**Web session from the iPhone** (TV app 0.3.0): the iPhone app can send its twitch.tv session (the one it uses for channel points and drops) to the TV. In the TV's *Settings* → *Web session (from the iPhone)* → *Connect with the iPhone*, the TV shows a QR code for 5 minutes; on the iPhone, *TwitchUnblock* → *Settings* → *Twitch Account* → *Connect a TV*, and scan it. The TV then says *Connected: <name>*.
- **What it gives the TV**: ad-free lives on the channels where that account is subscribed (or has Turbo, when the channel accepts it). Before the usual sources, the TV asks Twitch for the live's playback token in the account's name, the same request and the same rules as the iPhone app: only when Twitch writes `hide_ads` (or `show_ads: false`) in it — never for an account that would get ads, it would get real ones — the live plays from the account's own playlist, shown as the *Twitch account (ad-free)* source (also offered at the top of the player's source menu on those channels). Otherwise, or if Twitch refuses, the usual sources take over and the TV notes why in its log. The account's followed channels that are live also join the home screen's *Followed channels live* row, next to the TV's own follows and those of the account signed in with a code.
- **Channel points** (TV app 0.4.0): while a live plays, the TV does what the iPhone app does. Every 60 seconds of playback — never while paused, on a VOD or without the web session — it sends Twitch a *minute-watched* event in the account's name, the same event as the iPhone's, to the channel's `spade_url` (read from the channel's page when the TV can, `https://spade.twitch.tv/track` otherwise). That's what credits passive points and keeps the watch streak going. When the direct send fails (no CORS headers for an installed app's origin, an ad blocker, a filtering DNS), the minute goes through my Worker's [relay](#how-it-works) (`POST /api/spade`), and the next ones go through it first for 24 hours instead of trying the direct send every minute: without CORS headers, a direct send can reach Twitch while the TV can't see the answer, and that minute then goes twice (at most once a day this way). The balance (with the channel's own points name and icon when Twitch gives them), the watch streak and a bonus chest waiting to be claimed show at the top of the chat and in the player's top bar; the TV reads the balance once a minute and the streak every 5 minutes. The prediction under way shows above the chat, read-only, from Twitch's live events (Hermes), as on the website. *Settings* → *Channel points* (earn and show) and *Watch streak* (show the badge) are on by default and show up once a web session is there.
- **What needs an integrity token**: Twitch guards its write requests with an integrity token (`Client-Integrity`, made by the Kasada anti-bot script on twitch.tv). The TV doesn't make one, fetch one or borrow the iPhone's: that protection isn't mine to get around. So the TV tries each bonus chest once with the web session alone. If Twitch accepts, it says *+50 points* and updates the balance. If Twitch refuses (integrity or anything else), it says *Bonus chest available: claim it on your phone*, doesn't try that chest again, and notes Twitch's reason in its log (never the token); after an integrity refusal, it doesn't try another chest for 6 hours. Most likely Twitch will refuse, as it does for the iPhone without a token. Betting on predictions, redeeming rewards, voting in polls and joining raids for their bonus need that token too, so they stay on the iPhone (or the website with the [TwitchUnblock Connect](#twitchunblock-connect-browser-extension) extension). Twitch polls don't show on the TV either: the website only reads them through the extension. `tools/points-check.mjs` checks the minute-watched content (and that the Worker relays it as is), the direct send and the Worker fallback, the balance, the streak and the chest, against simulated answers from Twitch.
- **Security**: the TV draws a random ID and a random 256-bit key, and puts them in the QR code only. The iPhone encrypts its session (token, login, account ID, name) with AES-256-GCM, the ID bound to it, and drops the encrypted packet on my Worker (`POST /api/pair`); the TV picks it up (`GET /api/pair`, every 2 s, 5 minutes at most) and decrypts it. The Worker only ever holds a packet it can't read, and can't change without the TV noticing; it keeps it 5 minutes at most, hands it over once, erases it as it's picked up, never logs it, and rate-limits both sides per address. A code works once and for 5 minutes; leaving the screen throws its key away. On the TV, the session has its own storage (not with the settings), never appears in a log and only goes to Twitch; *Forget the session* erases it, with the device ID that went along with it. It doesn't sign the iPhone out (it's the iPhone's session): to end it everywhere, sign out of twitch.tv on the iPhone, and the TV says Twitch refuses it. Only scan a code your own TV shows you: whoever shows you a code gets the session you send to it.
- **Always the TV’s account** (TV app 0.4.3): a web session from another account than the one signed in on the TV is refused when it arrives (by its account ID, or its login when the iPhone couldn’t read the ID), and forgotten as soon as that’s known — the account read back from Twitch, or another account signed in afterwards — like in the iPhone app (`adoptWebToken`). Otherwise one account’s points, follows and ad-free lives got mixed with another one’s chat and follows. The pairing screen and the settings say which account it was
- **Limits**: Twitch can require an integrity token for the account's playback token, which the TV can't make: it then plays from the usual sources (noted in its log). The account's playlist goes through my [video relay](#video-relay-on-your-own-server-vps) (or a Worker), like every other playlist, because Twitch's playlist server refuses an installed app's origin, so the account's playback token travels in that address (not the session token itself). Writing in the chat still uses the account signed in with a code. Like the rest of the TV app, I've only tried it in a desktop browser so far (the channel points with Twitch's answers simulated, not against Twitch itself): WebCrypto (which decrypts the packet) is there in a `file://` page on desktop Chrome, and in case webOS doesn't give it to installed apps, the TV carries its own AES-GCM in JavaScript.
- **Your own Worker**: `/api/pair` needs the Worker's D1 database (`DB`); the [Docker image](#self-hosting-with-docker) has its own. The fallback Worker has none and answers `503`, so the TV always pairs through the main Worker, whose address is also in the QR code (the official one by default, like the iPhone app's). `tools/pair-check.mjs` checks the route (with an in-memory D1), the encryption both ways and the QR codes (read back by OpenCV when it's installed).

**Requirements**: webOS 6 (2021 TVs, Chromium 79) or newer; webOS 22 or newer is better. The JavaScript is rewritten for Chromium 79 when the app is built; on an older TV, the app says it's too old instead of showing a blank page. So far I've only tried this version in a desktop browser at 1920 × 1080, not on a TV yet.

**Install** — the TV needs Developer Mode or root (the app isn't on the LG Content Store):
- **Homebrew Channel** ([webosbrew](https://www.webosbrew.org/), rooted TVs or Developer Mode): in the Homebrew Channel, *Settings* → *Add repository*, and type
  ```
  https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock-Web/webos-repo/apps.json
  ```
  *TwitchUnblock* then shows up in the Homebrew Channel's list; install it from its page. Each new version shows up there too (the page offers to install it). The Homebrew Channel checks the package's SHA-256 before installing it.
- **Developer Mode**: get `twitchunblock-webos.ipk` from the latest `webos-v…` release on the [releases page](https://github.com/TwitchUnblock/TwitchUnblock-Web/releases) (built from `main`), or as an artifact of the *webOS app* workflow run (test branch). Install the *Developer Mode* app from the LG Content Store, sign in with an LG developer account, turn on *Dev Mode Status* (the TV restarts) and *Key Server*. Then, from a computer on the same network, with Node.js:
  ```bash
  npm install -g @webos-tools/cli
  ares-setup-device                   # add the TV ("tv"): its IP address, port 9922, user prisoner
  ares-novacom --device tv --getkey   # asks for the passphrase shown in the Developer Mode app
  ares-install --device tv twitchunblock-webos.ipk
  ```
  The Developer Mode session runs out unless you extend it in the app, and the apps installed with it are removed when it does. A new version installs the same way, over the old one.
- **Rooted TV, by hand**: copy the file to the TV (for example `scp twitchunblock-webos.ipk root@<TV address>:/tmp/`), then over SSH:
  ```bash
  luna-send-pub -i 'luna://com.webos.appInstallService/dev/install' '{"id":"com.ares.defaultName","ipkUrl":"/tmp/twitchunblock-webos.ipk","subscribe":true}'
  ```
  [webOS Dev Manager](https://github.com/webosbrew/dev-manager-desktop) installs it from a window too, on rooted and Developer Mode TVs.

**Video relays**: an installed app runs from `file://`, so its requests carry the origin webOS gives installed apps (`file://com.mxfia19.twitchunblock-webos`, or `null` / `file://` depending on the version). The [video relay](#video-relay-on-your-own-server-vps) (`docker/relay.mjs`) accepts it whatever `ALLOWED_ORIGINS` says (`null` and `file://` only from an LG TV's user agent, which a website can't fake in its visitors' browsers), so the TV's video doesn't use the Worker's daily quota. The Worker answers every origin (`Access-Control-Allow-Origin: *`).

**Build it yourself**: `npm install -g esbuild@0.28.2 @webos-tools/cli@3.2.6`, then `node tools/build-webos.mjs --package`: it checks `webos/appinfo.json` and the icons, bundles `webos/src/main.js` and the website's modules into one script (esbuild, for Chromium 79: an installed app runs from `file://`, where webOS refuses ES modules), adds hls.js (the website's version, its SRI hash checked), and writes `build/webos/twitchunblock-webos-<version>.ipk` with the Homebrew Channel manifest. Without `--package`, the app is left in `build/webos/app`, ready to open in a browser through a local web server (`--no-minify` keeps the script readable, for `ares-inspect`). The *webOS app* workflow (`.github/workflows/webos.yml`) does the same on every push to `main` or the test branch that touches `webos/`, `tools/build-webos.mjs` or the website's modules; on `main`, it also publishes the `webos-v<version>` release (never marked as the latest: the extension's install links point to the latest release) and the Homebrew Channel repository (`webos-repo` branch). A new version needs a new `version` in `webos/appinfo.json`: the Homebrew Channel only offers a different version number.

**The website's TV mode** stays for TV browsers (the LG browser, or any TV with a browser): it turns on by itself on webOS (a user agent with `Web0S`), and with `?tv=1` in any browser (kept for the session; `?tv=0` turns it off). The logic is in `public/assets/js/tv.js`, the styles in `public/assets/tv.css`, loaded only in TV mode (everything under `html.tv`, nothing changes outside it):
- **Arrows** move to the nearest item in that direction, **OK** activates it. **Back** (or Backspace / Esc on a keyboard) closes what's open — a text field being typed in, a sheet (a settings page goes back to the menu first), a chat card, the player's menu, full screen, the multi-live, the player — or goes back a page; on the home page it scrolls back to the top, then quits the app
- Text fields are read-only while you move over them, so the TV keyboard doesn't pop up at every step: **OK** opens one for typing
- In the player, with the controls hidden or the focus on the video: **left / right** go back / forward 10 s, **OK** pauses or resumes, **up / down** move into the control bar (play/pause, ±10 s, quality, chat, theatre, full screen), which stays up while you move in it. The remote's play, pause, rewind, fast-forward and stop keys work too
- Bigger text and targets, a thick focus ring, 4 to 5 cards per row, and no background blur (slow on TVs). When the site refreshes a list (the top lives, every minute), the focus stays on the same card

---

## Settings reference

Every setting of the website, the LG TV app and the TwitchUnblock Connect extension: its label in English and *in French*, where it is, its default and what it does. [Features](#features) above says more about each one; the iPhone, iPad, Apple TV and Mac apps have [their own](https://github.com/TwitchUnblock/TwitchUnblock/blob/master/DOCUMENTATION.md#-settings-reference), and the Android app [its own](https://github.com/TwitchUnblock/TwitchUnblock-Android#-details-in-french).

### Website

Settings open from the ⚙ in the top bar or from the player's ⚙ menu: your account comes first, then one page per section. Everything is kept in this browser unless a line says otherwise.

#### Settings → Account
- **Log in with Twitch** (*Se connecter avec Twitch*) — Button · Logs in with your Twitch account to see your followed channels and sync your history between devices. Shown when you're logged out, and next to “Log in again to be able to chat” (*Reconnecte-toi pour pouvoir écrire*) when your login can't write in the chat.
- **Log out** (*Déconnexion*) — Button · Sends your last changes to your account, then logs you out and removes the site's access to your Twitch account. The next login lets you pick the account. Logged in only.
- **Switch account** (*Changer de compte*) — Button · Opens Twitch's login page: pick “Not you?” to log in with another account. The current account stays until the new one is logged in. Logged in only.
- **Sync my settings** (*Synchroniser mes réglages*) — on by default · Keeps every setting marked “Synced with your Twitch account” the same on all the devices logged in to this account (website and iPhone app). Language, quality, notifications and appearance stay specific to each device. Logged in only. The switch applies to this device; when it's off, nothing is sent or received.
- **Report a bug or suggest an idea** (*Signaler un bug ou proposer une idée*) — Button · Opens the report form: your message goes straight to the developer. Also in Settings → About.
- **Install the app** (*Installer l’app*) — Button **Install** (*Installer*) · Installs the site as an app: an icon on your home screen or desktop, the site in its own window without the browser bar and, on phones, live notifications even when it's closed. The button shows when the browser offers it (Chrome, Edge); otherwise the card gives the steps for your device. Hidden once installed.

#### Settings → General
- **Language** (*Langue*) — default: Device (*Appareil*) · The site's language. *Device* follows your device's language; you can also pick Français, English, Español, Italiano, Русский, 繁體中文 or العربية (text only: the layout stays left to right). Live notifications use it too. This device only. For Italiano, Русский and 繁體中文 (translated with AI), a note offers **Report a translation mistake** (*Signaler une erreur de traduction*).
- **Top streams** (*Top des lives*) — default: Device · your device's language (*Appareil · …*) · The streamers' language in “Top streams”, among 33 Twitch languages. The globe menu next to Top streams on Home is the same setting. Synced with your Twitch account.
- **Streams as a list** (*Lives en liste*) — off by default · Shows lives in a list like on Twitch (thumbnail on the left) instead of a grid, on Home and in categories. The list button on Home does the same. This device only.
- **Recent channels** (*Chaînes récentes*) — on by default · Shortcuts to the channels you opened last, in the Streamer tab. When it's off, this browser keeps none and erases those it had. If you're logged in, your account keeps its own list and gives it back when you turn it on again. Synced with your Twitch account.
- **Recommendations** (*Recommandations*) — on by default · *Live channels for you* under the followed channels (column and Following tab) and *… viewers also watch* in the column during a live or on a channel's page, like on Twitch; with the TwitchUnblock Connect extension 0.7.3 or later, the ones for your Twitch account. Off, nothing is shown or asked from Twitch. This device only (`showRecommendations` in the backup, the same name as in the apps' backups; not synced)
- **Continue watching** (*Reprendre les VODs*) — on by default · Remembers where you stopped in each VOD: the Continue watching row on Home and the purple bar on thumbnails. When it's off, this browser keeps nothing and VODs start from the beginning (or from a link's time). What it had kept is erased, but your account keeps its own and gives it back when you turn it on again. This browser only.
- **Followed channels order** (*Ordre des chaînes suivies*) — default: By viewers (*Par spectateurs*) · After the pinned ones, Following, the followed channels column and the Offline tab list your channels by viewers, or with **Most watched** (*Les plus regardées*), the ones you watch most on this device first. Every minute of a live or VOD counts, and recent time counts more (it halves every 30 days). This device only.
- **Pinned sorted by viewers** (*Épinglées triées par spectateurs*) — on by default · Live pinned channels stay at the top of Following, the most viewers first. Off: in the order you pinned them. This device only.
- **No Twitch account** (*Sans compte Twitch*) — off by default · Hides everything that asks you to log in: the login button, Home's login cards, the account box in Settings and the chat's reminders. It has no effect while you're logged in: the switch stays greyed out until you log out.

#### Settings → General → Hidden channels and categories
- **Hidden tags** (*Tags masqués*) — empty by default · Streams with one of these tags leave Top and categories. Separate the tags with commas (100 at most). The crossed-out eye on a card can add one too. Synced with your Twitch account.
- **Channels ({n})** and **Categories ({n})** (*Chaînes ({n})*, *Catégories ({n})*) — empty by default · What you hid with the crossed-out eye on a card. Hidden items no longer show in Top or in categories, but search still finds them, and what you follow is never hidden. The ✕ on each one shows it again (*Réafficher*). **Show all again** (*Tout réafficher*) empties both lists, with Undo (*Annuler*). Synced with your Twitch account.

#### Settings → Appearance
- **Background** (*Fond*) — default: Dark (*Sombre*) · *Automatic* (*Automatique*) follows your device's light or dark mode; the other choices are Dark, OLED black (*Noir OLED*), Slate (*Ardoise*) and Light (*Clair*). Applied at once. This device only.
- **Accent color** (*Couleur d’accent*) — default: Twitch purple (*Violet Twitch*) · The site's accent color: Twitch purple, Blue, Green, Pink, Orange, Red or Teal (*Bleu, Vert, Rose, Orange, Rouge, Turquoise*). Applied at once. This device only.

#### Settings → Appearance → Header
- **Join the Discord**, **Support me on Ko-fi**, **Report a bug or suggest an idea** (*Rejoindre le Discord*, *Me soutenir sur Ko-fi*, *Signaler un bug ou proposer une idée*) — on by default · Shows or hides that button in the top bar (*Header*, *En-tête*: “Buttons at the top of the screen. Discord, Ko-fi and reports stay in the settings.”). A hidden button is still in Settings → About, and the report form also opens from the card at the top of Settings. With *Report a bug* hidden, the red badge of a new reply from the developer shows on the ⚙ of the top bar instead. On phones, the top bar never shows Ko-fi anyway. This device only; included in the backup file (`hiddenHeader`).

#### Settings → Player
- **Preferred quality** (*Qualité préférée*) — default: Auto (based on connection) (*Auto (selon la connexion)*) · The quality a live or VOD starts in: Auto, Source (original) (*Source (originale)*), 1080p, 720p, 480p, 360p, 160p or Audio only (*Audio uniquement*). If that quality isn't available, the closest one below is used. Picking a quality in the player replaces this setting. This device only.
- **Ad-free with my subscription** (*Sans pub avec mon abonnement*) — on by default · If you're subscribed to the channel or have Turbo, the whole live plays through your Twitch account, with no ads. Shown when the TwitchUnblock Connect extension 0.3.0 or later is logged in to twitch.tv in this browser.
- **Higher qualities (1440p and above)** (*Qualités supérieures (1440p et plus)*) — off by default · On channels using Enhanced Broadcasting, plays 1440p and above through your Twitch account, thanks to the extension. Without a sub or Turbo, playback switches to the usual source (1080p at most, without ads) during Twitch ad breaks, then comes back. Applies from the next live you open; not in multi-live. Needs the TwitchUnblock Connect extension 0.2.0 or later, logged in to twitch.tv in this browser. Without it, a line explains this, with **Install or update the extension** (*Installer ou mettre à jour l’extension*). 🧪 On Safari, iPhone and iPad, where the extension doesn't exist, the line says so (it installs in Chrome, Edge or Firefox on a computer), without the link.
- **During ad breaks: another source or 360p** (*Pendant les pubs : autre source ou 360p*) — on by default · When Twitch puts an ad break into the live, the player first tries the other source in your quality (official Twitch, or Moldova if you already watch through official Twitch); if it has an ad too, Twitch’s preview stream (“autoplay”, 360p at most), which almost never has ads. It comes back to your source and quality when the break is over. If both have an ad, nothing changes: banner and muted sound, as without this setting. Not with *Higher qualities*, *Ad-free with my subscription* or *My proxy*, which have their own switch; not in multi-live.
- **Click on video to pause** (*Clic sur la vidéo = pause*) — on by default · With a mouse, clicking the video pauses or resumes it. When it's off, a click only shows the controls. On a touch screen, a tap always shows the controls.
- **Theatre mode: hide the top bar** (*Mode Studio : cacher la barre du haut*) — on by default · In theatre mode, on a wide screen, the bar with the minimize, search, settings and close buttons sits on the picture and shows with the controls only (with the stream title next to the channel's name and the game next to Live); it stays while the live loads, after an error or when it's paused. Off, it stays above the video.
- **Low latency** (*Latence basse*) — on by default · Keeps the live as close as possible (about 4 s behind). Off: about 10 s behind, without stutters on a slow connection.
- **Live preview on a channel page** (*Aperçu du direct sur la page d'une chaîne*) — on by default · A live channel's page plays a muted preview instead of its thumbnail, like on Twitch; a click opens the live.
- **Save data in the background** (*Économiser les données en arrière-plan*) — off by default · Once the tab has been hidden for 10 s, the video drops to the lowest quality; your quality comes back as soon as you return. Not when paused, in audio only or in picture-in-picture.
- **Audio only instead of the lowest quality** (*Audio uniquement plutôt que la plus basse qualité*) — off by default · When the tab is hidden, only the sound is loaded: much better sound than the lowest quality's, with even less data. The picture comes back when you return. Shown when *Save data in the background* is on.
- **Live source order** (*Ordre des sources du direct*) — default: Moldova (test), then Official Twitch (ads) (*Moldavie (test)*, *Twitch officiel (pubs)*) · Sources are tried in this order: if one doesn't answer, the next takes over. **Move up** and **Move down** (*Monter*, *Descendre*) change the order; **Default order** (*Ordre par défaut*) resets it. When the first source changes, the live that's playing restarts with it. None of the sources blocks the channel's own ad breaks. This device only.
- **My source** (*Ma source*) — empty by default · The address of your own luminous-ttv server (https://…). It joins the order above as “My source”, at the top to begin with. Once it's filled in, **Add a source** (*Ajouter une source*) adds My source 2, up to My source 5. A wrong address shows “Address refused: https://, a domain name, no port or parameters.” This device only.
- **My proxy** (*Mon proxy*) — none by default · Your own HTTP proxies, set up in the TwitchUnblock Connect extension. The live's token and playlists go through them, but the video is still loaded directly. Each proxy joins the order above (“My proxy”, “My proxy 2”…), at the top to begin with. **Set up my proxies in the extension** (*Régler mes proxys dans l’extension*) opens the extension's window. Needs the extension 0.6.0 or later; otherwise the button is **See the extension** (*Voir l’extension*).

#### Settings → Chat
- **Turn off chat** (*Couper le chat*) — off by default · Video only: the chat is no longer shown, and neither is the player's chat button. C doesn't bring it back either; turn the setting off to see the chat again.
- **Chat identity** (*Identité dans le chat*) — Button **Choose** (*Choisir*) · The badge shown next to your name, on Twitch too. Needs the TwitchUnblock Connect extension 0.5.0 or later, logged in to twitch.tv in this browser.

#### Settings → Chat → Display
- **Text size** (*Taille du texte*) — default: 14 · Slider from 12 to 20 for the size of the chat's text. This device only.
- **Show timestamps** (*Afficher l’heure*) — off by default · Shows the time in front of each chat message. Turn it off to hide the time again. Synced with your Twitch account.
- **Alternating line background** (*Fond alterné des lignes*) — default: Off (*Non*) · Puts every other line on a tinted background, so the chat is easier to follow. Colors: Gray (*Gris*), Purple (*Violet*), Blue (*Bleu*), Green (*Vert*), Orange or Red (*Rouge*). Synced with your Twitch account.
- **Time format** (*Format de l’heure*) — default: Auto · Shows chat times in 12 h or 24 h; Auto follows your device. Channel schedules use it too. Synced with your Twitch account.
- **Chat in fullscreen** (*Chat en plein écran*) — default: Right, full height (*À droite, toute la hauteur*) · Where the chat sits on the video in fullscreen: on the right or the left, full height (*toute la hauteur*), at the top (*en haut*), at the bottom (*en bas*), or beside the picture (*à côté de l’image*). Beside the picture, the video makes room and nothing covers it. Drag the chat's edge to resize it; double-click it for the default size. Doesn't apply on iPhone, where fullscreen shows the video alone.
- **Hide the chat in fullscreen** (*Masquer le chat en plein écran*) — off by default · The chat hides when the player goes fullscreen and comes back when you leave it. C or the chat button brings it back. This device only; included in the backup file.
- **Keep deleted messages (struck through)** (*Garder les messages supprimés (barrés)*) — on by default · Messages removed by moderators stay, struck through, and a moderator's chat clear strikes everything through. When it's off, removed messages disappear and a chat clear empties the chat. Synced with your Twitch account.

#### Settings → Chat → Filtered messages
- **Hide bots** (*Masquer les bots*) — off by default · Hides messages from bots such as Nightbot, StreamElements and Fossabot. Synced with your Twitch account.
- **Hide gifted subs** (*Masquer les subs offerts*) — off by default · Hides the “X gifted a sub to Y” lines: one per person, so dozens at once when someone gifts a batch. The batch message stays. Synced with your Twitch account.
- **Hide watch streaks** (*Masquer les séries de visionnage*) — off by default · Hides the “X watched N streams in a row” lines that people share in the chat, and the message that goes with them, including those already shown. Synced with your Twitch account.
- **Plain highlighted messages** (*Messages mis en évidence sans couleur*) — off by default · Messages sent with “Highlight My Message” (Channel Points) look like the others, without their background or colored bar. Subs, announcements and mentions keep their color. Synced with your Twitch account.
- **Hide commands** (*Masquer les commandes*) — off by default · Hides messages starting with “!”. Synced with your Twitch account.
- **Muted words** (*Mots masqués*) — empty by default · Words separated by commas (50 at most); messages containing them aren't shown. Your own messages always show. Synced with your Twitch account.
- **{n} hidden user(s)** (*{n} personne(s) masquée(s)*) — nobody by default · The people you hid with **Hide** (*Masquer*) on their card in the chat. **Clear** (*Effacer*) shows them all again. Only shown when someone is hidden. Synced with your Twitch account.
- **Hidden emotes** (*Émoticônes masquées*) — none by default · Emotes you hid (click one in the chat, then **Hide this emote**) show as their name, in lives and in VODs. The ✕ on each one shows it again; **Show all again** (*Tout réafficher*) appears when two or more are hidden. 200 at most. Synced with your Twitch account.
- **Highlighted words** (*Mots surlignés*) — empty by default · Words separated by commas (30 at most); messages containing them, or mentioning you, stand out. Synced with your Twitch account.

#### Settings → Chat → Behavior
- **Chat synced with the video** (*Chat synchronisé avec la vidéo*) — on by default · Holds live messages back by the video's delay, so you read reactions when you see what caused them. The ⏱ above the chat shows that delay; click it to turn syncing off or back on.
- **Chat in multi-live** (*Chat dans le multi-live*) — on by default · Shows the chat of the video you hear (replayed for a VOD) next to the mosaic, or below it on a phone held upright. Its tabs show another video's chat. The chat button in the mosaic does the same.
- **A chat under each video** (*Un chat sous chaque vidéo*) — off by default · Multi-live with two videos, in landscape: each video has its own chat below it, instead of a single chat next to the mosaic. Needs *Chat in multi-live*, and applies when the screen is wider than it is tall. The two-column button at the top of the mosaic does the same (shown only when the mode can apply). The × of one of the two chats turns it off and keeps the other chat. Included in the backup file (`multiSplitChat`).
- **Follow raids** (*Suivre les raids*) — on by default · When the streamer raids another channel, you're taken to that channel automatically.
- **Load earlier messages** (*Charger les messages précédents*) — on by default · When you open a live, the chat starts with its latest messages instead of being empty. Synced with your Twitch account.

#### Settings → Notifications
- **Followed channels going live** (*Lives des chaînes suivies*) — off by default · A notification when a channel you follow goes live, even with the site closed (on a computer, as long as the browser is running), in the site's language. Up to 500 channels: pinned ones and those followed on this device first, then your account's. This device only. On iPhone and iPad, first add the site to your Home Screen (iOS 16.4 or later), then turn notifications on from its icon; **How to install it** (*Comment l’installer*) shows the steps. In Brave, first turn on *Use Google services for push messaging* (brave://settings/privacy) and restart Brave: the switch says so when Brave refuses.
- **Send a test notification** (*Envoyer une notification de test*) — Button · Sends a test notification to this device. Shown when notifications are on.
- **Notified channels** (*Chaînes notifiées*) — all on by default · One switch per followed channel: only the channels switched on notify you, and a channel you follow later is on by default. **Turn all on** and **Turn all off** (*Tout activer*, *Tout couper*) set them all at once. This device only; shown when notifications are on.
- **Open in the iPhone app** (*Ouvrir dans l’app iPhone*) — default: No, stay on the website (*Non, rester sur le site*) · Tapping a live notification opens the stream in TwitchUnblock or TU Test instead of on the website; iOS usually asks you to confirm. Only shown when the site is added to the Home Screen of an iPhone or iPad. This device only.

#### Settings → TwitchUnblock Connect (extension)
This page shows whether the extension is found in this browser (with its version), what it does and how your session stays private. It warns you when the extension's twitch.tv account isn't the one logged in on the site. The extension's own settings are changed in its own window, not here.
- **My drops** (*Mes drops*) — Button · Opens the My drops page. Shown when the extension 0.3.0 or later is logged in to twitch.tv.
- **Chat identity** (*Identité dans le chat*) — Button · Same as Settings → Chat → Chat identity. Shown when the extension 0.5.0 or later is logged in to the same twitch.tv account as the site.
- **Twitch Recap** (*Rétrospective Twitch*) — Button · Opens the yearly Twitch Recap of the extension's account (the newest year, past years as chips). Shown when the extension 0.7.0 or later is logged in to twitch.tv.
- **Extension page** (*Page de l’extension*) or **Install the extension** (*Installer l’extension*) — Link · Opens the extension's page for your browser: Firefox Add-ons, or the download for Chrome, Edge and Brave.

#### Settings → Backup and stats
- **Export** (*Exporter*) — Button · Saves your followed channels and categories, your hidden channels and categories, and your settings to a file, to import elsewhere (website or iOS app). Things that only make sense on one device are left out: volume, notifications, your own Worker, usage sharing, the sync switch and the detailed log.
- **Import a file** (*Importer un fichier*) — Button · Reads a TwitchUnblock backup (2 MB at most) and applies it at once. Its followed channels join the ones followed on this device (300 at most), its categories and hidden lists are added to yours, and the settings it contains replace yours. Another kind of file shows “This file is not a TwitchUnblock backup”.
- **Other website address** (*Autre adresse du site*) — shown only on https://twitchunblock.tech and https://twitchunblock-web.pages.dev, which keep separate data in the browser:
  - **Get my data from …** (*Récupérer mes données de …*) — Button · Opens a small window of the other address, which sends its data here (followed channels, settings, history, progress, Twitch login; not what belongs to one network or device), then the page reloads. The data received replaces the same data here. If the browser blocks the window, allow pop-ups for the site.
  - **Go to … with my data** (*Aller sur … avec mes données*) — Button · The same the other way: this address's data goes to the other one, then the page opens there.
- **Detailed statistics** (*Statistiques détaillées*) — Link · Opens the site's public usage statistics in a new tab.
- **Share my usage** (*Partager mon utilisation*) — on by default · Counts you in the usage statistics: a random ID when you're logged out, or your Twitch account when you're logged in (so you count once across your devices). It also sends your language, device type, number of plays, the ad breaks you saw and the extension's version, never the channels. Turning it off deletes all of it from the server. This device only.

#### Settings → Expert settings
- **Personal Worker** (*Worker personnel*) — empty by default · If TwitchUnblock's Worker goes down or disappears, the site can use yours instead (deployed from the site's repository, on Cloudflare or with Docker, over HTTPS). Yours is tried first for lives, VODs and playlists, and the official Workers stay as a fallback. **Check and use** (*Vérifier et utiliser*) tests it and reloads the page; **Back to the official Workers** (*Revenir aux Workers officiels*) undoes it. This device only.
- **Send everything through this Worker** (*Tout passer par ce Worker*) — off by default · Also sends history backups, reports, announcements, notifications and the usage count through your Worker. Your Twitch token is then sent to it, so only turn this on for a Worker you host yourself. Shown while a personal Worker is in use; the page reloads.

#### Settings → About
- **Website source code**, **iOS app source code**, **Join the Discord**, **Support me on Ko-fi** (*Code source du site*, *Code source de l’app iOS*, *Rejoindre le Discord*, *Me soutenir sur Ko-fi*) — Links · Open the site's and the iOS app's GitHub pages, the Discord server and the Ko-fi page. Discord and Ko-fi stay here when their top bar button is hidden (Settings → Appearance → Header)
- **Error log** (*Journal des erreurs*) — Button · The site's last 50 errors in this browser, which are attached to your reports. **Copy** (*Copier*) copies them; **Clear** (*Effacer*) erases them.
- **Detailed log** (*Journal détaillé*) — off by default · Records much more (player, network, chat) to help understand a bug. Turn it on before reproducing the bug: its last 400 lines go with your report (no passwords or tokens). It's inside **Error log**. This browser only. Once lines are recorded, the **Detail** (*Détail*) switch shows them in the log.
- **Changelog** (*Journal des modifications*) — Button · Shows what changed in each version of the site.
- **Replay the tutorial** (*Revoir le tutoriel*) — Button · Starts the site's guided tour again.

#### Other places
- **Quality** (*Qualité*) — default: your Preferred quality · In the player's ⚙ menu: the quality of what's playing. Picking one also makes it your Preferred quality.
- **Live source** (*Source du direct*) — default: the first source of your order · In the player's ⚙ menu, on a live: switches to that source and moves it to the top of the Live source order.
- **Speed** (*Vitesse*) — default: Normal (*Normale*) · In the player's ⚙ menu (or with the < and > keys), for VODs and clips: from 0.25× to 2×. The speed you pick on a VOD is kept for the next VODs; lives always play at 1×. Synced with your Twitch account.
- **Audio compressor** (*Compresseur audio*) — default: Off (*Non*) · In the player's ⚙ menu, On (*Oui*) or Off: evens out loud peaks and quiet parts, like FrankerFaceZ's. Remembered on this device. Not offered on iPhone.
- **Sleep timer** (*Minuteur de veille*) — default: Off (*Non*) · In the player's ⚙ menu: after 15, 30, 60 or 90 min, playback stops and the player closes. It carries on from one video to the next, but it isn't saved.
- **Chat settings** (*Réglages du chat*) and **All settings** (*Tous les réglages*) — Buttons · In the player's ⚙ menu: open Settings → Chat, or the Settings menu, over the video.
- **Theatre mode (t)** (*Mode Studio (t)*) — off by default · Button in the player bar (or the T key): the player takes over the page, and the header (it comes back with the controls), the info under the player and the followed channels column go out of sight. Remembered on this device.
- **Chat** (*Chat*) — open by default · Button in the player bar (or the C key): shows or hides the chat next to the player. Remembered on this device.
- **Mute** (*Couper le son*) and the volume slider — default: full volume · In the player bar (or the M, ↑ and ↓ keys). Both are remembered on this device; an automatic mute (a blocked autoplay, an ad break) isn't. 🧪 While you move the slider, its value (0 to 100) shows above it for a second.
- **Edge of the chat in fullscreen** — default size · Drag the chat's inner edge to change its width (180 px to 60 % of the screen). In a corner, drag its top or bottom edge to change its height. Double-click for the default size. Remembered on this device.
- **⏱ above the chat** — on by default · Shows how far the chat is held back to match the video. Click it to turn *Chat synced with the video* off or back on (it's the same setting).
- **Hide** and **Unhide** (*Masquer*, *Réafficher*) on someone's card in the chat — Buttons · Hide or show that person's messages; hidden people are listed under “{n} hidden user(s)” in Settings → Chat. Synced with your Twitch account.
- **In chat** (*Dans le chat*) — Button in the chat's header, during a live · Who's in the chat (the full list for the channel's moderators, otherwise the people who wrote). For a moderator, **Enable moderation tools** (*Activer les outils de modération*) shows there and on cards: it logs in again with the moderation permissions, asked again at later logins until you log out.
- **Delete message**, **1 min**, **10 min**, **1 h**, **1 day**, **Ban** and **Unban** (*Retirer le message*, *Bannir*, *Débannir*) on someone's card — Buttons · Moderators of the chat only, once the moderation tools are enabled: delete the message clicked, time the person out, ban them (a second tap confirms) or lift a ban or timeout.
- **Add to favorites** and **Remove from favorites** (*Ajouter aux favoris*, *Retirer des favoris*) on an emote's card — Buttons · Favorites get their own tab in the emote picker, which opens first (100 at most). Synced with your Twitch account.
- **Hide this emote** (*Masquer cette émoticône*) on an emote's card — Button · From then on, the emote shows as its name; it's listed in Settings → Chat → Hidden emotes. Synced with your Twitch account.
- **Following**, **Top streams**, **Offline** (*Suivis*, *Top des lives*, *Hors ligne*) — default: Following · Home's tabs. The one you pick is remembered on this device.
- **Show as list** / **Show as grid** (*Afficher en liste*, *Afficher en grille*) — grid by default · The button on Home; same as Settings → General → Streams as a list.
- **Globe menu next to Top streams** — default: Device · your device's language · On Home; same as Settings → General → Top streams. Synced with your Twitch account.
- **World** (*Monde*) — off by default · Next to Top streams: shows the top worldwide instead of in your language. Only for this visit.
- **Tag** (*Tag*) next to Top streams — empty by default · Only shows the top streams carrying this tag (several: separate them with a space; a stream must carry all of them). It suggests the tags of the loaded streams. Only for this visit.
- **Pin to the top of Following** and **Unpin** (*Épingler en tête des suivies*, *Ne plus épingler*) — not pinned by default · The pin on a followed channel's card keeps it at the top of Following. Synced with your Twitch account.
- **Hide…** (*Masquer…*) — Button · The crossed-out eye on a Top or category card: **Hide this channel**, **Hide the “{c}” category** or **Hide the “{t}” tag** (*Masquer cette chaîne*, *Masquer la catégorie « {c} »*, *Masquer le tag « {t} »*), with Undo. Hidden items are listed in Settings → General → Hidden channels and categories. Synced with your Twitch account.
- **Close the column** and **Show followed channels** (*Fermer la colonne*, *Afficher les chaînes suivies*) — shown by default · Hide or show the followed channels column on wide screens (1200 px or more). Remembered on this device.
- **Shrink to pictures** and **Expand the column** (*Réduire aux photos*, *Agrandir la colonne*) — full column by default · The arrow at the top of the followed channels column: only the profile pictures are left, and hovering one shows the channel's name, title, category and viewers. Remembered on this device.
- **Stream language** (*Langue des lives*) — default: All languages (*Toutes les langues*) · In a category: only shows lives in the language you pick. The same choice applies to every category. This device only.
- **Tag** (*Tag*) — empty by default · The field next to the language in a category: only shows lives carrying this tag (several: separate them with a space; a live must carry all of them). It suggests the tags of the loaded lives. Forgotten when you open another category.
- **Search a channel** (*Chercher une chaîne*) — Field in the player's bar (the magnifier on a narrow screen) · A live channel you pick opens in place of the video; otherwise its page opens, the video going to the mini player.
- **Follow** and **Following** (*Suivre*, *Suivi*) on a category — not followed by default · Adds the category to your followed categories, or removes it (200 at most). This device only; included in the backup file.
- **Follow · on this device** (*Suivre · sur cet appareil*) on a channel's page — not followed by default · Follows the channel without a Twitch account: it shows up in Followed channels as soon as it goes live (300 at most). This device only; included in the backup file.
- **Clear all** (*Tout effacer*) on Recent streamers (*Streamers récents*) — Button · In the Streamer tab: empties the row. The ✕ on a single channel removes just that one.
- **✕ on a Continue watching card** (*Reprendre*) — Button · Removes the VOD from the row and forgets its position, both here and on your account.
- **Sign with my Twitch account** (*Signer avec mon compte Twitch*) — on by default when logged in · In the report form: the developer knows it's you, and your reports come back when you log in again. When you're logged out, an optional nickname field takes its place. Both the choice and the nickname are remembered in this browser.

### LG TV app

Every setting of the LG TV app is on its **Settings** tab (press Up to reach the top bar, then pick *Settings*): one row of buttons per setting, with a check mark on the current value, kept on this TV only.

#### Twitch account (top bar → Settings → Twitch account)
- **Sign in with a code** (*Se connecter avec un code*) — Button · Shows a code to enter at twitch.tv/activate on a phone or a computer; once it's approved, the TV shows your Twitch follows and can write in the chat. Only shown when no account is signed in; if the code expires, **New code** (*Nouveau code*) gets another one. Without an account, the channels you follow stay on the TV.
- **Add an account** (*Ajouter un compte*) — Button · Signs another Twitch account in with a code: the current one is put aside on the TV, with its web session from the iPhone, and the app restarts for the new one. Only shown when signed in. Five accounts at most are put aside: a sixth pushes out the oldest one (its token is revoked), and a notice names it.
- **Switch to …** (*Passer à …*) — Button, one per account put aside · Brings that account back (the current one is put aside in turn) and restarts the app for it: follows, chat, channel points and its own web session.
- **Remove** (*Retirer*) — Button, one per account put aside · Forgets that account on the TV and revokes its token at Twitch. Its web session isn't revoked: it's the iPhone's.
- **Log out** (*Déconnexion*) — Button · Signs the account out of the TV and revokes its token at Twitch. Only shown when signed in; the channels followed on the TV and the web session from the iPhone stay.

#### Web session from the iPhone (top bar → Settings → Web session (from the iPhone))
- **Connect with the iPhone** (*Connecter avec l’iPhone*) — Button · Shows a QR code for 5 minutes; on the iPhone, open TwitchUnblock → Settings → Twitch Account → Connect a TV, then scan it. The session gives ad-free lives on the channels where that account is subscribed (or has Turbo), the account's followed channels on Home, and channel points. Shown without a session, or when Twitch refuses it; a session from another account than the one signed in on the TV is refused, and the settings say whose it was.
- **Forget the session** (*Oublier la session*) — Button · Erases the web session from the TV, along with the device ID that came with it. Shown once a session is there; it doesn't sign the iPhone out.
- **Channel points** (*Points de chaîne*) — On · While a live plays, sends Twitch a watched minute every minute (it earns points and keeps the watch streak going), shows your balance in the player's top bar and the chat, claims the bonus chest when Twitch accepts it from the TV, and shows the prediction under way above the chat. Only shown with a web session.
- **Watch streak** (*Série de visionnage*) — On · Shows your watch streak for the channel (a flame and a number) in the player's top bar and the chat, read every 5 minutes. Only shown with a web session; with both this and *Channel points* off, the TV sends and shows nothing.

#### Language (top bar → Settings → App language)
- **App language** (*Langue de l’app*) — Device · **Device** (*Appareil*: the TV's language when the app has it, English otherwise), Français, English, Español, Italiano, Русский, 繁體中文 or العربية. The app restarts to switch.

#### Playback (top bar → Settings)
- **Live source order** (*Ordre des sources du direct*) — Moldova (test), then Official Twitch (ads) · The sources are tried one after the other; the first one that answers plays the live. **Move up** / **Move down** (*Monter* / *Descendre*) change the order. With the web session, a channel where your account has no ads plays through your account first.
- **Preferred quality** (*Qualité préférée*) — Auto (based on connection) · The quality a live or VOD starts in: Auto, Source (original), 1080p, 720p, 480p, 360p, 160p or Audio only; when the channel doesn't have it, the closest one below. Picking a quality in the player replaces it.
- **Low latency** (*Latence basse*) — On · The live as close as possible (about 4 s behind). Off: about 10 s behind, without stutters on a slow connection.

#### Home (top bar → Settings → Top lives language)
- **Top lives language** (*Langue du top des lives*) — The TV’s (its language) · Home's top lives row: in the TV's language (all languages when Twitch doesn't offer it), or **All languages** (*Toutes les langues*).

#### Chat (top bar → Settings)
- **Chat shown when a video opens** (*Chat affiché à l’ouverture*) — On · Shows the chat beside the video when a live or VOD opens. The player's **Hide the chat** / **Show the chat** button changes this same setting.
- **Chat side** (*Côté du chat*) — Right · **Left** (*À gauche*) or **Right** (*À droite*) of the video.
- **Chat text size** (*Taille du texte du chat*) — Medium · **Small**, **Medium** or **Large** (*Petite*, *Moyenne*, *Grande*).
- **Chat synced with the video** (*Chat synchronisé avec la vidéo*) — On · On a live, holds messages back by the video's delay, so reactions show up when you see what caused them; your own messages show at once.
- **Show timestamps** (*Afficher l’heure*) — Off · The time before each message: the time of day on a live, the moment in the video on a VOD.
- **Hide bots** (*Masquer les bots*) — Off · Hides the messages of known bots (Nightbot, StreamElements, Moobot, Fossabot, Streamlabs…).

#### Other places
- **Follow on this TV** (*Suivre sur cette TV*) — Not followed · On a channel's page: adds the channel to the TV's own follows, shown in Home's *Followed channels live* row with or without a Twitch account; the button then reads **Followed on this TV** (*Suivie sur cette TV*), and pressing it again unfollows. Up to 300 channels, on this TV only (it doesn't follow on Twitch).
- **Quality** (*Qualité*) — Your preferred quality · In the player's control bar (Up or Down while watching): switches the video at once and becomes your *Preferred quality*, for every channel.
- **Live source** (*Source du direct*) — The source playing · In the player's control bar, on a live (the button shows the source's name): restarts the live from the chosen source and moves it to the top of the *Live source order*. **Twitch account (ad-free)** (*Compte Twitch (sans pub)*), listed first on channels where the web session's account has no ads, doesn't change the order.
- **Speed** (*Vitesse*) — Normal · In the player's control bar, on a VOD: 0.5× to 2×, kept for the next VODs. Lives always play at 1×.
- **Hide the chat** / **Show the chat** (*Masquer le chat* / *Afficher le chat*) — As set in *Chat shown when a video opens* · In the player's control bar: hides or shows the chat right away, and changes that setting for the next videos.

### TwitchUnblock Connect (extension)

The extension's own settings are in its window — click its icon in the browser's toolbar (the website's *Set up my proxies in the extension* opens it in a tab); they're kept in this browser, and the website can't change them. Its options on the website itself (*Higher qualities*, *Ad-free with my subscription*, *My proxy*, *Chat identity*) are in [Website](#website) above, under Settings → Player and Settings → Chat.

#### Settings (extension window → Settings)
- **Connection to the TwitchUnblock site** (*Connexion au site TwitchUnblock*) — On · Lets the site read your points, drops, rewards, predictions and polls, play lives through your account (1440p and above, ad-free with your sub, last resort) and use your session for the actions below. Off: the site only sees that the extension is there and turned off, the account's live events stop, your proxies leave the site's live sources, and the three settings below are greyed out.
- **Claim automatically (chests and drops)** (*Obtenir automatiquement (coffres et drops)*) — On · Claims the bonus chests of the live you watch on the site, and your finished drops (never one whose game account still has to be linked). Off: click the gift for a chest, and **Claim** in the chat's drops card for a drop.
- **Predictions, votes and rewards from the site** (*Prédictions, votes et récompenses depuis le site*) — On · Lets the site bet on predictions, vote in Twitch polls and redeem channel rewards — always after a real click on the site and its confirmation. Off: all three are refused; follows, clips and badge choices still work.
- **Open twitch.tv on TwitchUnblock** (*Ouvrir twitch.tv sur TwitchUnblock*) — Off · twitch.tv's home page, channel pages (with their About, Clips, Schedule and Videos tabs), clips (clips.twitch.tv too), VODs and categories open on the site, at the same path. Sign-in, settings, subscriptions, wallet, drops, inventory, search, the store and the other Twitch pages stay on Twitch, and so does a page opened from the site or with `?tu=0` in its address; only works while *Connection to the TwitchUnblock site* is on.

#### My proxies (extension window → My proxies)
- **Add a proxy** (*Ajouter un proxy*) — No proxy · Adds an HTTP proxy of your own (up to 5: *My proxy*, *My proxy 2*…), which becomes a live source of the site, placed in its source order (Settings → Player): the live's token and playlists go through it, the video is still read directly. Under Chrome, while a live goes through a proxy, Twitch's live addresses go through it for the whole browser (twitch.tv included); under Firefox, only the extension's requests do, and the first proxy asks Firefox's permission to use a proxy (from the window opened in a tab).
- **host:port** (*hôte:port*) — Empty · The proxy's address (`http://` optional). Pasting `user:password@host:port` or `host:port:user:password` fills the three fields; saved as you type.
- **Username (optional)** / **Password** (*Identifiant (facultatif)* / *Mot de passe*) — Empty · Given to the proxy only when it asks for them (407). Address, username and password stay in the extension, in this browser: the site only learns the proxy's number.
- **Test** (*Tester*) — Button · Sends a small request to Twitch through the proxy and says what happened: Twitch answers, no answer, credentials missing or refused (407), Twitch refuses (with its code), another proxy in use, another extension (VPN, TTV LOL PRO…) or a Chrome policy already holding the proxy, or Firefox's permission missing.
- **Remove** (*Retirer*) — Button · Deletes that proxy and its credentials from the extension; it leaves the site's source order.
- **Allow Firefox to use the proxy** (*Autoriser Firefox à passer par le proxy*) — Button · Asks Firefox for the permission to use a proxy, which can also be given later in about:addons; without it, Firefox doesn't let the extension use one. Firefox only, shown while a proxy is set and the permission is missing.

#### Status and diagnostic (extension window)
- **Allow access** (*Autoriser l’accès*) — Button · Asks the browser again for the extension's access to twitch.tv and the TwitchUnblock site. Only shown when some access is missing (mostly Firefox, where it can be withdrawn); if nothing happens: add-ons manager → TwitchUnblock Connect → Permissions, and allow every site.
- **Run the diagnostic** (*Lancer le diagnostic*) — Button · Checks the Twitch session again (@login, account ID, Client-ID, masked cookie) and gets a new integrity token (masked, expiry, device, and whether it came from an open twitch.tv tab or a temporary one closed afterwards), or says why it failed.

---

## Community

Questions, bugs, ideas: **[join the Discord](https://discord.gg/cEsMRdxsVq)** — the Discord
button in the website's top bar leads there too.

---

## Repository layout

```
public/              The website, served as-is by Cloudflare Pages (no build step)
  index.html
  apps.html          Apps page (/apps): features, a phone to tour the app, install on each device
  assets/
    styles.css
    js/
      main.js        Navigation, home, streamer page, settings
      player.js      Video player (hls.js)
      multi.js       Multi-live: up to four lives and VODs side by side
      download.js    Download a VOD or a part of it
      api.js         Worker, Helix and GQL access — configuration at the top
      proxytoken.js  Proxy session token: added to our servers' /api/proxy addresses, kept on the device, renewed before it expires
      usage.js       Anonymous usage count
      i18n.js        Translations (Russian in i18n-ru.js, Traditional Chinese in i18n-zh-Hant.js, Italian in i18n-it.js, Arabic in i18n-ar.js)
      store.js       History, progress, preferences (localStorage)
      util.js        Escaping, formatting, icons
      connect.js     TwitchUnblock Connect: bridge to the browser extension
      hq.js          Higher qualities (1440p+) through the extension, ad-break fallback
      journal.js     Detailed log (setting), page requests, “Page frozen” watch, “Page stopped on screen” heartbeat
      silence.js     VODs with no sound on Twitch (empty audio track): the probe
      slowrelay.js   Video relay too slow for a VOD: the detection (two segments in a row slower than their length), noted in the error log
      connect-update.js  Its “new version available” line
      tv.js          TV mode: remote control, focus, player keys (styles in assets/tv.css)
      chat/          Chat: IRC, emotes, badges, pinned message, hype train, VOD replay,
                     the extension's points, rewards, bets, polls, raids and drops (connect-live.js)
      dashboard/     The owner's dashboard: charts (charts.js), minutes (page.js), hours and days (history.js), live sources (sources.js), outside use of the proxy (outside.js), shared parts (base.js)
  dashboard.html     The owner's dashboard (/dashboard)
extension/           TwitchUnblock Connect, the browser extension (README.md, PROTOCOL.md)
webos/               LG TV app (webOS): appinfo.json, icons, its interface for the remote (src/)
worker.js            Backend: Cloudflare Worker
wrangler.toml        Worker configuration
docker/relay.mjs     Video relay for your own server (same proxy as the Worker)
docker/discord-bot.mjs  Discord bot (feedback, alerts, releases), run by the relay
docker/live-share.mjs   One live opening per channel, shared by its viewers (relay with LIVE_SOURCE=twitch)
docker/minutes.mjs   The relay's minute-by-minute counters, for the owner's dashboard
docker/clients.mjs   The proxy's clients by hour and the outside ones (salted fingerprints, never an address), for the owner's dashboard
docker/healthcheck.mjs  Container health check (site or relay)
relay/               Its docker-compose.yml and Caddyfile (HTTPS)
tools/reports.mjs    Reads bug reports (and their screenshots), suggestions and the bot's to-do list from the owner's computer, marks them done and replies to reports (reports key)
tools/apps-labels.mjs  Rebuilds the apps page phone's labels (assets/js/apps/tour-app.js) from the iPhone app's texts
tools/connect-check.mjs  Checks of the extension bridge (Node, no browser or network)
tools/build-webos.mjs    Builds the LG TV app: one script with the website's modules, hls.js, the .ipk and its Homebrew Channel manifest
tools/pair-check.mjs     Checks of the iPhone → TV web session: the Worker's /api/pair (in-memory D1), encryption, QR codes
tools/points-check.mjs   Checks of the TV's channel points: minute-watched (and the Worker's /api/spade), balance, streak, bonus chest
tools/live-breaks-check.mjs  Checks of a live's ad breaks (search that goes on, ads on the backup stream, longer stays) and of its sound format, with simulated playlists and segments
tools/live-share-check.mjs  Checks of the shared live openings on the relay (one per channel, replaced when the stream ends, restarts or freezes), with a simulated Twitch and the real worker.js
tools/sources-check.mjs  Checks of the live source list: the order rules shared with the apps, the Worker's route (in-memory D1), who can change it, refused addresses
tools/dashboard-check.mjs  Checks of the owner's dashboard: the relay's counters, their signed collection by the Worker (in-memory D1), who can read them
tools/proxy-token-check.mjs  Checks of the proxy session token on the website and the LG TV app (Node, no browser or network)
tools/proxy-token-server-check.mjs  Checks of the proxy session token on the Worker and the real relay (issue, check, expiry, modes, 403, key sent with the counters), of the outside clients' sorting and of their Discord alert
tools/slow-relay-check.mjs  Checks of the relay fallbacks: slow-relay detection (logged, no switch), the second relay when the main relay fails, back to the main relay when it returns, the Worker as the safety net
tools/retours-2111-check.mjs  Checks of the 21 November changes: relays blocked on the device, Moldova (then Bulgaria) segments through the relay, delay added by the channel, the LG TV's accounts and web session check, hidden tags and the texts in every language
tools/hide-settings-check.mjs  Checks of the hide settings: watch streaks and plain highlighted messages in the chat (real IRC lines, filter, lines already shown), their sync keys, and the top bar buttons hidden per device (inline script, styles, still in Settings → About, the new-reply badge on the ⚙ when *Bug or idea* is hidden)
tools/multi-split-check.mjs  Checks of “A chat under each video” fixes: the × of one chat, the layout of a phone held sideways, a VOD's info asked once by its tile and its chat, channel emotes and badges kept for a reopened chat (fake fetch, no network)
tools/quota-reserve-check.mjs  Checks of the daily quota reserve: the Worker's thresholds and answers (in-memory D1), the bot sending the day's count, the website's pause and the LG TV's channel points
tools/assistant-check.mjs  Checks of the Discord bot's assistant: the Worker's Workers AI actions and daily cap (in-memory D1, fake model), and the bot answering by itself — or staying quiet — on a fake gateway with a small inline doc
tools/shipped-check.mjs  Checks of the Discord bot's shipped announcements: short report titles, when to announce, the message and its mentions (muted people included), and the whole bot on a fake gateway (history, cards, reports, 🔕 / 🔔, /shipped-mentions)
.github/workflows/   Docker image (docker.yml), extension packages and release (extension.yml), LG TV app (webos.yml), daily database backup (d1-backup.yml)
vercel.json          Website configuration on Vercel (former host, see Deployment)
```

The website is plain JavaScript (ES modules) — no framework, no build step.

---

## How it works

```
Browser ──► Cloudflare Worker ──► Twitch (playlists, video segments), Moldova relay (second server, Chisinau), My source (luminous-ttv)
    │
    ├──► Twitch GQL     public data: streams, channels, VODs, VOD chat, schedules
    ├──► Twitch Helix   logged-in account: followed channels, schedules (public iCalendar export as a fallback)
    ├──► Twitch IRC     live chat (WebSocket)
    ├──► Twitch Hermes  real time: raids, predictions, hype train, viewers, stream end
    └──► BTTV / FFZ / 7TV / recent-messages   emotes and chat history
```

Video always goes through the Worker — or through your own [video relay](#video-relay-on-your-own-server-vps): Twitch's VOD CDN only accepts requests coming from `twitch.tv`, so a direct link would be blocked by the browser. The Worker also stores history backups, the usage count and announcements (Cloudflare D1).

The iOS app uses the same Worker.

**Live notifications** (Web Push): the browser subscribes with its push service (Apple, Google, Mozilla, Microsoft) and hands the Worker its delivery address, its keys and the followed channels. Every 2 minutes (Cron Trigger, every minute with the check every other one), the Worker asks Twitch which of them are live — 100 channels per GQL request, 1,200 per check; beyond that, the checks take turns, each one reading the next 1,200 channels from where the previous one stopped (a cursor kept in D1, back to the start at the end of the list), so up to 2,400 every channel is read at least every other check (about 4 minutes) — and a channel that just went live queues a notification for each of its followers, sent encrypted (RFC 8291) and signed (VAPID, keys created on first use and kept in D1). The number of runs doesn't depend on the number of subscribers. On the free plan a run gets about 10 ms of CPU and a notification costs about 0.7 ms, so they leave from a queue, about 480 an hour; the $5 plan lifts that. Web and ntfy notifications each read their own part of the queue through an index. Expired subscriptions are forgotten; every 6 hours the Worker also forgets ntfy topics the app hasn't heard from in 60 days and channels nobody follows any more.

The iOS app can't use Apple's push service (it needs a paid developer account). The apps now send people to the website installed as a web app (`/?install=notifications`, see [Features](#features)); an app that had ntfy on asks the Worker once to forget its topic (`POST /api/push/unsubscribe` with `{"ntfy": "<topic>"}`, retried until it answers). Older versions still subscribe through [ntfy](https://ntfy.sh): the app creates a secret topic and the user subscribes to it in the free ntfy app. The Worker no longer tells those topics about lives. On a day when one of a topic's channels goes live, the same scheduled check sends it instead one message, in the subscription's language, asking to switch to the website's notifications (one a day at most per topic; the old app's **Test** button sends it too). A tap on it, or its **Show me how** button, opens `/?install=notifications` on the website (the first of `SITE_ORIGINS`, so a self-hosted site's own). The address is also written in the text, for relays older than this change, which only let links into the app through. Topics the app hasn't refreshed for 60 days are dropped.

ntfy.sh's free tier counts messages per IP address (250 a day). Every Cloudflare Worker sends from the same shared addresses, so ntfy.sh answers them `429 Too Many Requests`. The Worker therefore hands its ntfy messages to the [video relay](#video-relay-on-your-own-server-vps) (`NTFY_RELAY` in `wrangler.toml`), which publishes them from its own address. Messages leave in one batch per run (12 at most, ntfy.sh's pace of one request every 5 seconds), signed with the Worker's VAPID key: the relay checks the signature against the Worker's public key (`/api/push/key`) and refuses anything else, so no secret needs to be shared. After a `429` the Worker stops sending to ntfy for 5 minutes, or until midnight UTC (when ntfy.sh resets its counters) once the daily quota is reached; the app's **Test** button says so. That quota is shared by every user of the app, so daily caps kept in D1 protect it: the **Test** button only works for a topic the app has already subscribed (5 tests a day per topic, 40 in all), new topics are capped (5 a day per IP address, 10 per network — a `/48` in IPv6 —, 40 in all), each topic gets at most one message a day (the invitation to switch), and all topics together at most 200 (below ntfy.sh's 250 with the tests), of which topics younger than 3 days get 100 at most — so new topics can't use up the day for everyone and trigger the pause (without `NTFY_TOKEN` only). Web notifications and ntfy messages are read from the queue separately, so neither can hold up the other. While the relay is down, messages wait in the queue (30 minutes at most): there is no fallback to sending directly, which ntfy.sh would refuse anyway. The relay logs one line per batch (`docker compose logs relay`). With `NTFY_TOKEN` (a paid ntfy account, counted per account rather than per address) the Worker publishes directly, like the Docker image does from your own server.

**Channel points relay** (apps): every minute, the app sends Twitch a *minute-watched* event — what credits channel points — at the analytics address read in the channel's page (`spade_url`, today `https://spade.twitch.tv/track`). Ad blockers and filtering DNS often cut that address, and then nothing is credited; the app can then send it through the Worker:

```
POST /api/spade
Content-Type: application/json
{ "url": "<spade_url>", "data": "<base64 of the JSON events>" }
```

The Worker sends it again the way the app does — `POST url`, body `data=<base64>` as `application/x-www-form-urlencoded`, an iPhone Safari User-Agent, redirects not followed — and answers `200 { "ok": true, "status": <Twitch's HTTP code> }`, `400` when the address is refused or the data is invalid, `429` for too many sends, `502` when Twitch can't be reached. It is not an open proxy (see [Security](#security)) and costs no D1 read or write. The [Docker image](#self-hosting-with-docker) has it too.

**Web session for the LG TV** (see [LG TV](#lg-tv-webos)): a mailbox for one encrypted packet, from the iPhone to the TV that showed the QR code.

```
POST /api/pair    {"id": "<22 base64url characters>", "blob": "<base64url: nonce ‖ ciphertext ‖ tag>"}
GET  /api/pair?id=<id>
```

`POST` answers `200 {"ok": true}`, `409` when that ID was already used (within its 5 minutes, picked up or not), `400` for an invalid ID or packet, `413` for a packet over 4,096 characters, `429` for too many requests (10 drops and 75 pick-ups a minute per address, 500 packets waiting at most for the whole Worker). `GET` answers `404` until the packet is there, then `200 {"blob": "…"}` once: the packet is erased in the same transaction and the ID stays marked as used until its 5 minutes are up. Packets live in the D1 `kv` table (key `tvpair_<id>`, 5 minutes at most), which reads back a write at once wherever the next request lands — Cloudflare KV can take a minute to show it elsewhere. No packet and no ID is ever logged.

### Security
- **History backups and synced settings are private**: every read or write must carry the owner's Twitch token. The Worker has Twitch confirm it and checks it belongs to that account — knowing someone's (public) Twitch ID is no longer enough.
- **The proxy only relays Twitch and the proxy sources** (`ttvnw.net`, `jtvnw.net`, `twitch.tv`, `twitchcdn.net`, `luminous.dev`, exactly `twitch-al.nadeko.net`, `twitch.nadeko.net` and `lb-as.cdn-perfprod.com`, and on `cloudfront.net` only Twitch's own VOD distributions — a new one is accepted once Twitch itself points to it), over HTTPS — it is not an open proxy. Redirects are followed one by one (4 at most), each new address checked the same way. What comes back is served as media with only the headers a player needs, never as a web page (`nosniff`, sandboxing CSP).
- **The channel points relay** (`POST /api/spade`) only sends to Twitch's analytics addresses — over HTTPS, host `spade.twitch.tv` or `video-edge-<…>.<…>.abs.hls.ttvnw.net`, no credentials, no port, a path (query included) of 2,000 characters at most — and only what the apps send there: base64 (8 KB at most) of a JSON list of 1 to 5 `minute-watched` events. Anything else gets `400` before any request; redirects aren't followed. 20 sends a minute per address (a `/64` in IPv6), counted in the instance's memory: no D1 read or write (one write a minute per viewer would eat the free quota), and nothing about the user is logged, errors included. CORS headers like the other `/api` routes: a browser can post to Twitch's address directly anyway.
- **The TV's web session mailbox** (`/api/pair`) never sees the session: the key that opens the packet only exists in the QR code the TV shows, and AES-GCM's tag makes any change to the packet fail on the TV. The Worker keeps one packet per ID, 5 minutes at most, hands it over once and erases it as it does, refuses a second packet for the same ID, logs neither packets nor IDs, and caps it all (per address and for the whole Worker) so the database can't fill up.
- **Reports linked to a Twitch account**: a report is linked only when it’s signed with the Twitch account and the token sent with it belongs to that login (Twitch confirms it); a nickname never links anything. `POST /api/feedback/mine` needs the account’s token (30 calls an hour per address) and returns its 30 latest reports, each with an access key of its own — derived from the report’s ID with a random key kept in D1, so it opens that report only — instead of the key held by the device that sent it. Reports signed under that login before this existed count as linked too (the Worker couldn’t check them then); since then, a login without the token’s proof links nothing, so nobody can slip messages into someone else’s **My reports**. The Twitch ID is never shown, not even to the developer’s tools (they only see that the name was checked).
- Usage pings only accept random UUIDs and store no IP address.
- Rate limits (feedback, replies, pings, notifications) count an IPv6 address by its `/64` block. Screenshots attached to feedback have a daily share per person (address or Discord account, counted in one of 65,536 anonymous buckets: no address is stored), per network (`/48`) and a daily cap for the whole Worker, and stop before the D1 database fills up; the message itself still goes through, and the website says the screenshots weren't kept.
- Per-address limits only hold in one Worker instance's memory, and a free IPv6 `/48` holds 65,536 `/64`s, so whatever writes to D1 also has daily caps kept in D1, for the whole Worker and per network: feedback (300 new reports a day, 30 per network; 1,000 replies a day; no new report or reply once the database passes 400 MB), Discord suggestions (one every 10 minutes per person, 5 a day per person, 50 a day in all, within the 300 reports) and their votes (5,000 a day, 60 an hour per member), new anonymous installs counted (1,000 a day, 100 per network), votes and reactions (2,000 a day per poll or announcement, 40 new devices per network), followed channels for live notifications (only the difference is written: 2,000 changes a day per subscription, 3,000 per network, 10,000 in all, and 1,000 channels new to the server a day). Over a cap the answer is `429` (an install is just not counted), and a cap already reached refuses without writing anything.
- The Discord bot's actions on the Worker all carry the shared secret (`FEEDBACK_BOT_SECRET`); `/live` and `/top` go through at most 120 Twitch lookups a minute, `/my-reports` and `/suggestions` 30 a minute per member — and as each of those two reads every report in D1, the bot keeps their answers 60 seconds (`/suggestions top` the same for everyone, `/my-reports` per member; read again once that member sends something or votes). `/api/open/live` (the **Open in the app** button) only takes a valid Twitch name and only redirects to `twitchunblock://live/<name>`.
- The developer tools only accept Twitch tokens issued to the official website and apps (or to `TWITCH_CLIENT_ID`): a token of the owner's account issued to another Twitch app doesn't open them.
- **Admin log**: every admin action — from `/stats`, the apps or Discord: deleting, closing or merging a report, replies and statuses, announcements, polls, erasing someone's data… — and everything done with the reports key (reading the reports or the bot's to-do list, a report's new status, to-do cards marked done or reopened) is kept 90 days (who, what, when, from where) and listed at the bottom of the developer tools on `/stats`.
- **Reports on the developer's computer** (`/api/admin/reports`, `tools/reports.mjs`): opened only by the `REPORTS_KEY` secret (constant-time check, 10 wrong keys an hour per address); it reads, and makes three changes only — a written reply to a report and its status (exactly as in `/stats`), and marking the Discord bot's to-do cards done or open again —: no deletion, no merge, no picture (a reply or a new status reaches the person just as after `/stats`). It never returns contacts, install IDs, addresses or tokens (only the name a person chose to sign with: their Twitch account — and whether Twitch confirmed it — or a nickname), and screenshots only one at a time, as a download checked to be a JPEG, PNG or WebP image; the same route and key (and nothing else but the bot's own secret) read the Discord bot's copy of its to-do list, with the Discord links of its cards' attachments (the files themselves never go through the Worker) — see [Reading reports from your computer](#reading-reports-from-your-computer).
- **Erasing someone's data** (`/stats` → developer tools, or `/forget-user` on Discord): shows what will go first — with the Twitch account found, ID and current username —, then erases exactly that; the admin log only notes what kind of data went and how much, nothing that identifies the person — see [Discord bot](#discord-bot-feedback-alerts-releases), *Operations*.

### Proxy session token

*Website, Worker and official relays: in production since 20/12/2026, in **Count** mode. The phone and Apple TV apps get it with their next update (their test builds already have it), the LG TV app since its package 0.4.7; nothing changes for viewers.*

The proxy (`/api/proxy`, on the Worker and on the relays) is public by nature: anyone who copies an address can play through it. A **session token** tells our own players from the rest, so their use can be counted — and refused if it ever needs to be.

- **The token:** `tu=<expiry in base36>.<6 random bytes>.<HMAC-SHA256, 16 bytes>` (base64url, under 80 characters), valid 24 hours, with 5 minutes of clock tolerance. Nothing about the viewer is in it. One key for every server: derived from the Worker's VAPID private key (`HMAC-SHA256(key, "tu-proxy-token-v1")`, so nothing new to store), or from the `PROXY_TOKEN_KEY` secret when set (32 characters at least). No key, no token: everything works as before. Changing the key makes every token in use wrong at once.
- **Getting one:** the JSON answers of `/api/get-live`, `/api/get-m3u8` and `/api/recover-resolve` carry `tu` and `tuExp` (milliseconds) at the top, and their links to that server's `/api/proxy` (and, for a live, to the live-source relays) already end with `&tu=…`. `GET /api/token` answers `200 {"tu": "…", "tuExp": …}`, or `404` when the token is off or there is no key yet; no database read per call (the key and the mode are kept a minute in memory). A playlist rewritten by the proxy copies a valid `tu` into each of its `/api/proxy` links, so segments carry it too; a wrong or expired one is never copied.
- **On the website, the LG TV app and the phone apps:** the latest token is kept per group of servers sharing a key (official servers, a self-hosted instance, your own Worker — never sent from one group to another) and added to the `/api/proxy` addresses the app builds or moves itself (relative init segments, relay switches, segments through the relay, clips, storyboards, the VOD sound probe, downloads, the ad-break backup, **Open in…**); the website swaps an expired one for a fresher one during sessions over 24 hours (`proxytoken.js`). With no token known, `/api/token` is asked once in the background (4 s at most; not again for 10 minutes on that server, 1 hour after a `404`) and the request leaves without it: nothing changes when servers hand out no token. On the website, a `403` with `X-TU-Token` is not counted as a relay failure: another token is asked for and the retry carries it. The LG TV app gets the token with its next package; for the ad-free live through the account, it asks for the token while Twitch is asked for the account's playback token.
- **Redirects** (like the phone apps): a request made by the website's own code (or the LG TV app's) with a token in its address follows no redirect — it fails, as if the server hadn't answered — and a token that came back from a server outside the group, after a redirect, isn't kept (`tokenInit` and `note`, `proxytoken.js`). The official servers never redirect `/api/proxy`; a self-hosted relay that does must be given by its final address. Not covered: what the video player loads (hls.js, the browser's own player) and thumbnail images, where a page can't stop a redirect. On the server side, the Worker and the relays never send the token to Twitch.
- **Modes** (`/dashboard#outside`, the owner only, written to the admin log): **Off** — nothing issued nor checked; **Count** (default) — issued, checked and counted, everything served exactly as before; **Block** — any `/api/proxy` request without a valid token gets `403`, body `Token required`, CORS headers and `X-TU-Token: none | bad | expired` (exposed to scripts). 🧪 When the request is for a playlist (usher's master playlist or a `.m3u8`) and doesn't come from the website or an up-to-date app, it gets instead a 10-second video played in a loop (`public/assets/msg/blocked.ts`, made by `tools/msg-blocked-video.py`): "This video can't play here — my servers only work with the TwitchUnblock website and apps. Using one of them? Update it to the latest version. Think this is a mistake? Tell me on Discord", with the invite link. Who gets it: a request without any token that isn't from the website (an older app version, or an outside program), and one with a wrong or expired token from anything but the website or a known app agent. The website (its origin, its previews and the LG TV app) and the apps keep the `403`, which makes them get a new token or try another source. A relay knows the viewer's origin and agent and tells the Worker code (internal `x-tu-ours` header, rebuilt by the relay); the Worker alone counts a request without `Origin` as an app. Segment requests always get the `403`. The Worker applies a change within a minute, the relays at once (the page triggers a collection) or at the next one (5 minutes at most).
- **Relays:** they receive the key and the mode from the Worker with the minute counters (`POST /minutes`, signed with the Worker's key; only over HTTPS or on the same machine), keep them in memory, never log the key, and answer `GET /api/token` themselves. A relay that hasn't received a key yet (just restarted, or not listed in the Worker's `STATS_RELAYS`) checks nothing. Internally the proxy tells the relay the token's status in an `x-tu-token` header that the relay removes before answering.
- **Fallback Worker:** without a database it has no key, so it issues nothing and blocks nothing — unless both Workers get the same `PROXY_TOKEN_KEY` (then its mode is `PROXY_TOKEN_MODE`, `count` by default).
- **Self-hosting:** a relay without a Worker, or whose Worker never sends it a key, works exactly as before. A self-hosted Worker (Docker image) counts tokens with its own key and only refuses anything if its owner picks **Block**.
- **What Block refuses:** app and website versions from before the token, VLC and other external players fed a copied link, and a player that stays more than 24 hours on the same live without renewing its token (the website renews it before it expires; reopening the live gets a new one).

### Outside use of the proxy

*The relays do the sorting: on the official relays since 20/12/2026 (evening); a self-hosted relay starts once it runs this version.*

Each relay sorts the clients of its proxy, in memory (`docker/clients.mjs`). A client is a fingerprint of its address and User-Agent, salted with a random value that changes every day (UTC) and with each restart: 8 characters, never the address, which is neither kept, sent nor shown. A client is **outside** when, within the hour:

- it sent wrong tokens (3 or more), or kept coming back with an expired one (60 requests or more);
- the token it uses came from more than 4 networks (a `/24` in IPv4, a `/48` in IPv6): a **shared** token, every client using it is outside;
- or its agent is unknown, without one of our origins, with volume (120 requests or more). Known agents without an origin: the iPhone and Apple TV players (`AppleCoreMedia`, `TwitchUnblock/… CFNetwork/… Darwin/…`), the Android app's player and requests (its fixed desktop User-Agent and `okhttp/…`, Media3/ExoPlayer), Safari, the LG TV (`Web0S`), VLC, and AirPlay receivers (`AirPlay/…`: a live sent to a TV from an iPhone, iPad or Mac, which the TV then fetches itself — counted with the iPhone). In **Count** mode, a known client without a token is never outside: older app versions don't have one.

A known client asking again and again for the same playlist that Twitch refuses (120 refusals or more, 90% of its requests, on one or two playlists: typically a player left on a live that ended) is shown apart as **loop on a dead playlist** — not outside, no alert.

- **Counters:** the minute counters get `tok`, `tnone`, `tbad`, `texp` (requests with a valid, no, wrong or expired token) and `ext` (requests from outside clients). Each hour also keeps the requests per kind of device and token status, and the 20 busiest outside (or looping) clients: fingerprint, User-Agent (120 characters), Origin (60), reasons, requests by token status, refusals, what they asked for (live playlist, segments, usher, VOD), first and last minute, and how many different channels (counted by salted fingerprint, never named). The Worker stores them with the minutes (`stats_clients`, kept 30 days).
- **Alert:** with `ALERT_WEBHOOK`, the Worker posts in that private channel one message per notable outside client — 300 requests in the hour, or 20 wrong tokens — at most once a day per relay and client (3 per collection), in English: relay, fingerprint, agent, reasons, requests, period, a link to `/dashboard#outside`. Never an address, no mention pings.
- **On the dashboard** (`/dashboard#outside`, *Utilisation extérieure*): the token mode and its switch (with a confirmation before **Block** that says what will be refused and the current share of requests without a valid token), requests per token status minute by minute, requests from outside clients, the share without a valid token per kind of device (once it's zero everywhere, **Block** breaks nothing), the table of outside clients over the period, the loops apart, and both in *What happened*.
- **Message to an outside program:** the `talk_agents` key of the Worker's database (a JSON list of up to 8 agent names, 3 to 60 characters, set by hand) lets me ask the people behind a program to come and talk to me. A request to `/api/proxy` whose User-Agent contains one of the names, in any case, gets a looping "live" playlist of a 10-second video (`public/assets/msg/talk.ts`: who I am and the Discord invite) instead of what it asked for, or a one-quality master playlist leading to it when it asked for usher's. Any address under `public/assets/msg/` sent to the proxy gets the message too, whatever the agent, since a player the program hands the playlist to may not send the same one. The relays get the list with the counters (`ta` in `POST /minutes`, every 5 minutes, or when the dashboard opens) and decide on their own, adding the program's network address, kept 24 hours as a salted fingerprint in memory only: the same connection still gets the message under another name — never with our website's Origin, a session token or a known agent (our apps, native players). An empty list `[]` stops everything at once, the remembered addresses included; the program still shows up among the outside clients.

---

## Usage count

To know whether people actually use the website and the apps, each browser (and each iPhone or Apple TV app install) sends a small signal to the Worker at most once an hour. Numbers are public at **[/stats](https://twitchunblock-web.pages.dev/stats)**: unique people today, over 7 and 30 days (each one counted once per period), iOS app vs Apple TV app vs website (someone seen on several counts once: the iPhone first, then the Apple TV), logged-in accounts vs anonymous, new vs returning people, active people per day, retention (back after 1, 7 and 14 days), live health (which source served each live, failures, channel ad breaks seen), ads detected (per day, and hour by hour over the last 7 days in your own time, with the busiest hour), filtered by source — the ad-free proxies by default, the account’s stream (1440p without a sub, where ads are expected) and official Twitch apart — and by type — the channel’s own breaks (`MIDROLL`, started by the streamer or their schedule) and Twitch’s pre-rolls (`PREROLL`), from `X-TV-TWITCH-AD-ROLL-TYPE` — with a table of the last 30 days per source, devices and languages, the TwitchUnblock Connect extension (people who have it, by version and by browser), and live notifications.

**Everyone, with an account, without an account**: a switch at the top of `/stats` shows every number counted per person — the tiles, platforms, active and new people per day, retention, loyalty, devices and languages, versions, the extension — for everyone, for Twitch accounts only (someone logged in, counted once across the website and the apps) or for people without an account only (a device or a browser). The Worker computes all three at once (`split.acct` and `split.anon` in `/api/stats`, same fields as the totals, which stay as they were). Active people per day are split by platform and account since 30 October 2026 (`a_<platform>_acct|anon` counters); before that, each type only has its total, shown as “Before the per-platform split”. Live health and notifications aren't per person: they stay the same, with a note. The choice is remembered in the browser.

| Sent | Never sent |
|---|---|
| Logged out: a random ID generated in the browser | Channels watched, history |
| Logged in: your Twitch token, so the Worker counts your **account** once across all your devices (its Twitch ID and username are kept, visible to the site owner only) | IP address (not stored by the Worker) |
| The website version, `web` or `ios` | |
| The interface language, the device type (phone or computer; iPhone or iPad) and, from the app, the iOS major version | Titles, searches |
| How many lives and VODs were started since the last signal: which source served each live, how many failed, how many channel ad breaks were shown, and, for each one, the hour (UTC) it came, the source of the live and its type (pre-roll or channel break) — counters only | |
| From the website: whether the [TwitchUnblock Connect](#twitchunblock-connect-browser-extension) extension is there — its version and its browser (Chrome, Firefox, other) —, or that it's missing | The extension's settings, your Twitch session |

**The extension on `/stats`**: someone counts once per period (today, 7 and 30 days) by the last day the website saw the extension — kept apart from their last visit, so an account that has it on a computer but not on its phone stays counted, and the phone's signals rewrite nothing —, then by version and by browser (the last ones seen). The Worker only keeps a version of the form `0.1.0` and a browser among `chrome`, `firefox` and `other`; when the extension has never been seen, it notes that the website looked for it, which gives how many people active over 30 days report it at all (website 2026.10.25c and later). No extra D1 read or write per signal: the extension rides along in the person's usage entry, which is still only written when something in it changes — once a day as before, plus the first time that day the website sees the extension when the person's first signal of the day came from elsewhere (an app, another browser), and when its version or browser changes.

Not counted: automated browsers and bots, copies of the site outside the official domain, private windows that can't keep the ID, visits shorter than 15 s. Keys expire on their own after 35 days. Anyone can turn it off in the settings, which also deletes their entry from the server.

**Live notifications** on `/stats` come from the Worker's own tables, not from the signal above: subscribers (website by push service — Apple, Google, Mozilla, Microsoft — and older app versions through ntfy), new ones today and over 7 days, channels watched and how many are live right now, notifications waiting, the ntfy route (relay or direct) with today's messages against ntfy.sh's 250 a day and any pause, and notifications sent per day with the last 7 days' totals (lives detected, tests, failures, refusals, expired subscriptions). Counts only: no channel name, nothing per subscriber. Channels watched and live ones come from the latest checks (at most one round of checks old), the average number of channels per subscriber from the last 6-hourly cleanup.

The Twitch accounts in `ADMIN_TWITCH_IDS` (the site owner's) get developer tools on `/stats` (delete entries, reset, erase someone's backup and synced settings); the Worker checks the token on every admin request.

**The owner's dashboard** (`/dashboard`, linked from the developer tools on `/stats`; in French): opens only with the owner's Twitch account, checked by the Worker on each request (`GET /api/admin/dashboard`). Anyone else gets a page without any number.

<a id="live-source-list"></a>
**Live source list** (`/dashboard#sources`): adds, names, moves or turns off a relay for everyone, without an app update. The website, the LG TV app and the iPhone, Apple TV and Android apps read `GET /api/sources` when they open (10 minutes apart at least; an hour on the website, and on the phone apps in their test builds 🧪), and again after a relay didn't answer, then keep the last list on the device.

- **Answer:** `{ v: 1, sources: [{ id, url?, country?, name? }] }`, the active ones only, in the automatic order; `country` (`RO`) is named in each viewer's language. Cached for a minute. 503 when the database can't be read: everyone keeps their list.
- **Changes:** `GET`/`POST /api/admin/sources`, the owner's Twitch account only, written to the admin log. Each relay's `/health` is checked first: one that doesn't answer, or doesn't share its live openings, is refused (409) unless confirmed. `{ "reset": true }` brings the original list back (Moldova, then official Twitch).
- **Addresses:** only `https://….twitchunblock.tech`, checked by the Worker and by every client; never the Worker's own name nor the main relay's. Official Twitch can't be removed. Eight sources at most.
- **Identifiers:** the Worker gives each new relay its own (`xro`, `xro2`…), which never changes: `/stats` and saved orders use it.
- **Each viewer's order:** one never changed (saved as `bg,twitch`) follows the list. In a changed one, a new relay goes after the one before it in the list, never ahead of the first choice; a relay turned off is skipped, and takes its place back if it returns. The rules are in `public/assets/js/sources.js`, the same in the apps.

To add a country: set up the second relay's server as in *Live source from the relay*, point `xx.twitchunblock.tech` at it, then add it on the page. The apps released before this list don't read it.

- **Minute by minute**, over 1, 6, 24 or 48 hours or any of the last 30 days: people watching through the video relays (by relay, by kind of device, lives or VODs), the share of them in an ad, data sent, Twitch's response time, errors, lives opened or shared, processor. Drag on a chart to zoom, click a box to open its hour; the page refreshes every minute.
- **What happened**: ad waves, relay restarts, Worker errors, reports received and admin actions, each opening the minutes around it.
- **Outside use** (`#outside`): the [proxy session token](#proxy-session-token)'s mode and the clients of the proxy that aren't ours — see [Outside use of the proxy](#outside-use-of-the-proxy).
- **Hour by hour**: days in boxes (active devices, lives started, peak on the relays, ad breaks), lives opened per hour against the limit seen on Twitch's side, their link with ads, the typical day.
- **Day by day**: the numbers of `/stats` in other charts (new people against those never seen again, ad breaks per 100 lives by source, failed starts, who comes back, versions…). Every chart has its **Table**.

The relays only cover what goes through them: VODs and lives on the website, and the Moldova source in the apps. A live the app reads straight from Twitch isn't in the minutes. They keep numbers only: no channel, no VOD, no address, no account. To count someone once per minute, the relay keeps a salted fingerprint of their address and browser in memory, with a new random salt every minute, then forgets both. The Worker collects these counters every 5 minutes and when the page opens (`STATS_RELAYS`), and keeps them 30 days, as it does how many devices were active and how many lives and VODs started or failed each hour, per platform (from the usage signal; nothing per person).

**Announcements** (developer tools on `/stats`): one at a time, for everyone, the iPhone app only, the website only, or **outdated iPhone apps** — those before a build number you give (1.6.0 = 352, see the releases on GitHub), read from the app's own request (`TwitchUnblock/<build> CFNetwork/…`, its default User-Agent, which even old versions send: no app update needed). A link to `https://twitchunblock-web.pages.dev/?update=ios` opens the website's **Update the iPhone app** window, which says what to do for each installer (AltStore, SideStore, Feather, LiveContainer, StikStore and TrollApps through altdirect; ESign, GBox, Scarlet, KSign with the source address or the IPA; TrollStore, Sideloadly with the IPA) — the app opens it too when it finds neither Feather, SideStore nor AltStore.

**Report buttons**: an announcement can also show **Report a bug**, **Suggest an idea** or both (*Buttons* on `/stats`, *Report buttons* in `/announce` on Discord: `bug`, `idea` or `both`). They open the report form of the website, the iPhone app or the Android app on that kind — the same form as *Report a problem*, with its details attached. Older app versions show the text only. The announcement keeps the field as `action` (`bug`, `idea`, or `feedback` for both).

**Announcement templates** fill the form in one click (on `/stats`, and with `/announce template:` on Discord): pick one, change it, then *Update template*; *Rename* and *Delete* are next to it, and *Save as template* keeps a new one (30 at most). Six come with the Worker: star the repo, join the Discord, and four that ask for bug reports and ideas (*🐞 Report a bug*, *💡 Suggest an idea*, *🆕 After an update*, *🙏 Bugs & ideas*), with their buttons. A template added to the Worker later joins a list you already saved, once: deleted on `/stats`, it doesn't come back (`announcement_templates_offered`).

Raw numbers: `GET https://test2.kurzmathis4.workers.dev/api/stats`. They are computed at most once every 10 minutes for everyone (the page shows when): each computation reads every usage entry, and D1's free plan allows 5 million rows read a day. **Refresh** on `/stats` with the owner's account recomputes them at once (`?fresh=1` with the admin token).

---

## Configuration

Everything lives at the top of `public/assets/js/api.js`:

| Constant | Purpose |
|---|---|
| `API_URL` | Worker address |
| `DEFAULT_FALLBACK_URLS` | Fallback Workers used when the main one hits its daily limit (see [Fallback Worker](#fallback-worker-daily-limit)) |
| `DEFAULT_RELAY_URL` | Video relay on your own server, used for playback instead of the Worker (see [Video relay](#video-relay-on-your-own-server-vps)). Empty: the Worker relays video |
| `HELIX_CLIENT_ID` | Twitch application ID (login) |
| `REDIRECT_URI` | Where Twitch sends you back after login: by default the site's own home page (`location.origin` + `/`), so the login popup and the page share an origin. Each address must be registered exactly as-is in the Twitch developer console (OAuth Redirect URLs): `https://twitchunblock.tech/`, `https://twitchunblock-web.pages.dev/` and the test branch's preview, `https://test-17d298.twitchunblock-web.pages.dev/` |
| `EXTERNAL_LINKS_VIA_PROXY` | Links handed to VLC / Outplayer / Infuse: through the Worker (`true`) or straight from Twitch (`false`) |

---

## Deployment

### Website (Cloudflare Pages)
The Cloudflare Pages project `twitchunblock-web` is connected to this repository: every push to `main` is deployed to https://twitchunblock-web.pages.dev, every other branch to its own preview (`test-17d298` → https://test-17d298.twitchunblock-web.pages.dev). Settings: no framework, no build command, **build output directory `public`** (without it, the whole repository is served and the home page is a 404). With no top-level `404.html`, Pages serves `index.html` for unknown paths (channels, VODs…) and drops `.html` from addresses, like `vercel.json` did.

**Domain (since 15 December 2026):** `twitchunblock.tech`, its DNS at Cloudflare. The apex is a custom domain of the Pages project (production), `www` too, sent to the apex by a Redirect Rule. `api.twitchunblock.tech` is a custom domain of the Worker, added in the dashboard (not in `wrangler.toml`: a deploy that declares routes replaces the dashboard's, and turns `workers.dev` off unless `workers_dev = true`). `relais.twitchunblock.tech` (Paris) and `bg.twitchunblock.tech` (the "bg" relay: Sofia until 15 December 2026, then Chisinau, Moldova) are DNS-only A records (never proxied: video through Cloudflare's proxy is against its terms), listed in each relay's `RELAY_ALIASES`. The free addresses (pages.dev, workers.dev, duckdns, sslip.io) stay in service for good, as fallbacks and for the day the domain expires.

The site was on Vercel (https://twitchunblock.vercel.app) until 21 November 2026, when Vercel paused the free account for going over its 1 million CDN requests a month. `vercel.json` now sends every address there to https://twitchunblock-web.pages.dev (permanent redirect, path and query kept), so old links and bookmarks land on the new site. In service since 22 December 2026. The home page `/` has its own rule: Vercel's `/:path*` doesn't match it, and the old site's home page stayed up while every other address already redirected. Any change goes out with a push to `main` (or **Redeploy** in Vercel). It stays far below the quota: one request per visit, nothing else.

### Worker (Cloudflare)
```bash
npx wrangler deploy
```
The `DB` D1 database (history backups, synced settings, usage count, announcements, feedback) is declared in `wrangler.toml`; the Worker creates its table on first use. So is the `AI` binding (Workers AI, for the Discord bot's [assistant](#discord-bot-feedback-alerts-releases)): nothing to create, it uses the account's free daily allowance.

Optional settings, in the Cloudflare dashboard under *Workers & Pages → your Worker → Settings → **Variables and Secrets*** — the block near the top of Settings, **not** the one inside the *Build* section (build variables are never visible to the running Worker):

| Name | Type | What it does |
|---|---|---|
| `FEEDBACK_WEBHOOK` | Secret | Discord webhook address: each bug report, idea and reply is posted there, screenshots attached. In a **forum** channel, each report gets its own post, where its replies land too. `/stats` shows whether the last delivery worked and has a **Test Discord delivery** button. |
| `FEEDBACK_BOT_SECRET` | Secret | Optional. Shared secret (32+ random characters) of the [Discord bot](#discord-bot-feedback-alerts-releases): the same value goes in the relay's `.env`. Without it, the bot's route is off. |
| `REPORTS_KEY` | Secret | Optional. Key (32+ characters: `openssl rand -hex 32`) for [reading reports from your computer](#reading-reports-from-your-computer) with `tools/reports.mjs` — marking them done (a report's status, the bot's to-do cards) and replying to a report in writing; nothing else. Without it, `/api/admin/reports` doesn't exist (404). |
| `ALERT_WEBHOOK` | Secret | Optional. Webhook of a private Discord channel: every 5 minutes the Worker checks the [video relay](#video-relay-on-your-own-server-vps) (`NTFY_RELAY`) and the Discord bot, and posts there when one goes down or comes back. Also where [outside use of the proxy](#outside-use-of-the-proxy) is reported. |
| `PROXY_TOKEN_KEY` | Secret | Optional. Key of the [proxy session token](#proxy-session-token) (32+ characters: `openssl rand -hex 32`). Without it, the Worker derives one from its VAPID key. Set the same value on the main and the fallback Worker so their tokens are valid on both; changing it makes every token in use wrong. |
| `PROXY_TOKEN_MODE` | Text | Optional, for a Worker without a database (the fallback Worker): `off`, `count` (default) or `enforce`. The main Worker keeps its mode in D1, set from `/dashboard#outside`. |
| `QUOTA_RESERVE`, `QUOTA_PLAYBACK_RESERVE`, `QUOTA_DAILY_LIMIT` | Text | Optional. The [daily quota reserve](#daily-quota-reserve): share kept from 80% (`20` by default) and from 95% (`5`), and the daily limit (`100000`). `0` turns a step off. |
| `AI_DAILY_NEURONS` | Text | Optional. Daily cap of the Discord bot's [assistant](#discord-bot-feedback-alerts-releases) on Workers AI, in "neurons": `9000` by default, just under the 10,000 a day Cloudflare gives each account for free. Raise it only on a paid plan (beyond the free ones, $0.011 per 1,000 neurons). |
| `ADMIN_TWITCH_IDS` | Text | Twitch user ID(s) of the site owner, comma-separated, for the developer tools on `/stats`. Optional: without it, the Worker uses `OFFICIAL_ADMIN_TWITCH_IDS` from `wrangler.toml` (the official Worker's owner; a different name, so a dashboard variable or secret never clashes with it on deploy). For your own Worker, set this or change `OFFICIAL_ADMIN_TWITCH_IDS`. With neither, nobody gets the tools. |
| `SITE_ORIGINS` | Text | Website address(es) whose usage pings are counted, comma-separated. |
| `TWITCH_CLIENT_ID` | Text | Optional. Client ID of your own website's Twitch app (its `twitchClientId`). The developer tools only accept Twitch tokens issued to the official website and apps; set this so tokens from your own site's login work too. |
| `NTFY_TOKEN` | Secret | Optional. Access token of a **paid** [ntfy](https://ntfy.sh) account, for the ntfy messages of older app versions (now only the invitation to switch to the website's notifications): ntfy.sh counts free use per IP address (250 messages a day), which the Worker's shared Cloudflare addresses don't get — hence the relay below. A paid account is counted per account (2,500 a day for $6/month) and lets the Worker publish directly. A free account changes nothing. |
| `STATS_RELAYS` | Text | Set in `wrangler.toml`: the video relays whose minute-by-minute counters feed the owner's dashboard (`/dashboard`), as `name=address`, comma-separated (the page knows `paris` and `moldova`). Empty: no minutes, the page still shows hours and days. |
| `NTFY_RELAY` | Text | Set in `wrangler.toml`: the [video relay](#video-relay-on-your-own-server-vps) that publishes the apps' ntfy messages (see [How it works](#how-it-works)). For your own Worker, point it to your own relay (with `NTFY_WORKER` set there) or remove it. |

`wrangler.toml` sets `keep_vars = true`, so deploying again doesn't wipe the ones set in the dashboard. It also declares the Cron Trigger (every minute) behind the live notifications, and binds the deployed version (`version_metadata`), which the [Discord bot](#discord-bot-feedback-alerts-releases) compares with GitHub — nothing to set up.

### Fallback Worker (daily limit)

The free Workers plan allows 100,000 requests per day **per Cloudflare
account**. Past that, the Worker answers `error code: 1027` (HTTP 429) until
midnight UTC. The website and the iOS app then switch to a second Worker,
deployed on **another** Cloudflare account, for everything that doesn't need
the D1 database: lives, VODs, the video relay and Moobot commands. Backups,
the usage count and announcements stay on the main Worker. A video that is
already playing switches over by itself and resumes where it was.

1. On the other Cloudflare account: *Workers & Pages → Create → Import a
   repository*, pick this repository and the `main` branch.
2. Name the Worker `test2-fallback` and set the deploy command to
   `npx wrangler deploy --env fallback`. The `fallback` environment in
   `wrangler.toml` has no D1 binding.
3. Add its address (`https://test2-fallback.<subdomain>.workers.dev`) to
   `DEFAULT_FALLBACK_URLS` in `public/assets/js/api.js`, and to
   `kAPIFallbackURLs` in the iOS app.

A copy of the site with its own Worker lists its fallbacks in
`public/config.js`: `window.TU_CONFIG = { apiUrl: '…', fallbackApiUrls: ['…'] }`.

### Daily quota reserve

Cloudflare counts **every** request the Worker receives, even one it refuses
straight away: the Worker alone can't save its quota, the website and the apps
have to stop sending. So past a threshold the main Worker tells them, and they
stop what can wait; versions already installed back off where they already
knew how to.

- **Where the count comes from**: the [Discord bot](#discord-bot-feedback-alerts-releases)
  reads the account's requests of the day (Cloudflare's GraphQL API,
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the relay's `.env`)
  every 15 minutes, every 5 past 70%, and sends it to the Worker (kept in D1).
  Without a recent count (bot stopped for 30 minutes, a Worker without a
  database such as the fallback), nothing changes.
- **Reserve, from 80%** (`QUOTA_RESERVE`, 20 by default): the counts, the
  announcement, the poll, `/stats` and Moobot still answer, with an
  `X-TU-Quota: reserve` header; the website and the new app versions then
  stop sending counts and reloading the announcement and the poll until
  midnight UTC (`Retry-After`). Pending counters wait on the device. Refusing
  them would have made older versions try again more often (on every launch,
  or every quarter of an hour on the website). `/api/spade` (channel points
  minutes) answers 429 `quota_reserve`: the iPhone, Android and LG TV apps
  leave this Worker 10 minutes (older versions) or until midnight UTC (new
  ones) and send them through the fallback.
- **Playback, from 95%** (`QUOTA_PLAYBACK_RESERVE`, 5 by default), on the
  Worker with the database only: lives, VODs and playlists get the same answer
  as Cloudflare's daily limit (429, `error code: 1027`, no CORS header), so
  every version — website and apps, new and old — switches to the fallback
  Worker and the relays until midnight UTC. The last 5% go to backups,
  reports, TV pairing, live notifications and the bot, which the fallback
  can't do.
- `QUOTA_DAILY_LIMIT` (100000 by default) for a paid plan. These three are
  optional *Text* variables in the dashboard; a percentage of 0 turns that
  step off.
- CORS preflight answers (`OPTIONS`) carry `Access-Control-Max-Age`: browsers
  keep them (Chrome 2 hours, Firefox a day, Safari 10 minutes) instead of
  asking again before each count, backup or poll, which each cost a request.
- **Fewer requests in the first place** (December 2026: the site's audience
  doubled and the Worker reached ~72,000 requests a day, two thirds of them
  from the website). The website asks for the announcement and the poll in
  one plain `GET /api/notices?p=web&device=…` (`{ announcement, poll }`, the
  same answers as `/api/announcement` and `/api/poll`, which stay for the
  apps and older pages), at most every 30 minutes, opening a page and coming
  back to the tab included: the last answer is kept in the browser
  (`tu_notices`) and shown in between; a vote, or a poll that has just ended,
  reads again at once. Its usage count goes as plain text with the Twitch
  token in the body (`auth`) rather than an `Authorization` header: like
  `/api/notices`, a request without custom headers needs no preflight. The
  live source list is read at most once an hour (sooner after a relay
  failure). A page opened again within 10 minutes of the last read of the
  backup and the synced settings, in that browser and for that account
  (`tu_sync_pulled`, `tu_prefs_pulled`), skips those two reads: nothing is
  sent without a read made in the page itself first. Hiding the tab sends
  the backup unless one left less than 2 minutes earlier (closing it always
  sends). The iPhone, Apple TV and Android apps 🧪 (test builds) read the
  announcement and the poll every 30 minutes at most, the source list every
  hour, the backup and settings when coming back every 30 minutes, and send
  channel points minutes through the fallback Worker first.

### Database backup (daily)

[`.github/workflows/d1-backup.yml`](.github/workflows/d1-backup.yml) exports
the Worker's D1 database every night (03:23 UTC, `wrangler d1 export
--remote`), encrypts it (`gpg --symmetric`, AES-256) and keeps it 14 days as
an artifact of the workflow run. Artifacts of a public repository can be
downloaded by anyone signed in to GitHub: only the passphrase protects them.
During the export (a few seconds for a small database), D1 doesn't serve other
queries. Each secret only reaches the step that uses it: the Cloudflare token
the export (wrangler and its npm dependencies), the passphrase the encryption
(gpg alone, through its standard input); the plain dump is then erased, and
only the encrypted file is uploaded.

Repository secrets (*Settings → Secrets and variables → Actions*):

| Name | What it is |
|---|---|
| `CLOUDFLARE_API_TOKEN` | A Cloudflare API token (*My Profile → API Tokens → Create Token → Custom*) with **Account → D1 → Edit** on the Worker's account only (exporting needs write access). Its own token, not the Discord bot's. |
| `CLOUDFLARE_ACCOUNT_ID` | That account's ID (*Workers & Pages*, right-hand column). |
| `BACKUP_PASSPHRASE` | A long random passphrase (`openssl rand -base64 32`). Keep a copy outside GitHub (a password manager): without it, the backups can't be read. |

Without them, the workflow stops with a notice instead of failing. Run it once
by hand (*Actions → D1 backup → Run workflow*) to check it.

**Restoring**

1. Download the artifact (*Actions → D1 backup →* the run *→ Artifacts*) and
   unzip it.
2. Decrypt it (asks for the passphrase):
   ```bash
   gpg --output backup.sql --decrypt d1-twitchunblock-YYYY-MM-DD.sql.gpg
   ```
3. Import it into a **new, empty** database (the dump creates its own tables),
   from a clone of the repository:
   ```bash
   npx wrangler d1 create twitchunblock-restored
   npx wrangler d1 execute twitchunblock-restored --remote --file backup.sql
   ```
   Then put the new `database_id` in `wrangler.toml` (`[[d1_databases]]`) and
   push it to `main`: the Worker deploys with the restored database. The old
   one stays untouched until you delete it.

**Or, without a backup — D1 Time Travel**: D1 can bring the database back to
any minute of the last 7 days (30 on the paid plan), in place:

```bash
npx wrangler d1 time-travel info twitchunblock --timestamp=2026-10-20T03:00:00Z
npx wrangler d1 time-travel restore twitchunblock --timestamp=2026-10-20T03:00:00Z
```

`restore` prints a bookmark of the state it replaced: `npx wrangler d1
time-travel restore twitchunblock --bookmark=<it>` undoes it.

### Your own Worker, from the settings (no rebuild)

If the official Workers go down — or the project disappears — anyone can
deploy this repository's Worker (Cloudflare as above, or the Docker image
below, over HTTPS) and enter its address in **Settings → Expert settings →
Personal Worker**, on the website or in the iOS app. The address is checked
first (a TwitchUnblock Worker answers an empty channel name with a JSON
error). It is then tried **first for playback** — lives, VODs, playlists —
with the official Workers as a fallback; the official video relay is not
used. **Send everything through this Worker** also moves history backups,
feedback, announcements, notifications and the usage count there: your
Twitch token is then sent to it (backups), so only turn it on for a Worker
you host yourself. The website reloads when the Worker changes. The personal
Worker is only set here: a backup file never exports or imports it (an
imported file only brings back a fixed list of settings, each one checked).

### Video relay on your own server (VPS)

Almost all of the Worker's requests come from video playback on the website:
every VOD segment goes through `/api/proxy`, and a live stream's playlist is
reloaded every ~2 s — roughly 360 requests per hour of VOD and 1,800 per hour
of live, per viewer. The video relay runs the same proxy (`worker.js`) on a
server of yours, with no request limit. The Worker keeps everything else
(backups, usage count, announcements, stream and VOD lookups).

The website sends playback through the relay when one is set
(`DEFAULT_RELAY_URL` in `public/assets/js/api.js`, or `relayUrl` in
`public/config.js`), and falls back on its own when the relay doesn't answer —
even in the middle of a video, multi-live tiles included: behind my official
relay, to my second relay first (lives and VODs alike, so lives
don't eat into the Workers' daily quota), and to the Worker if that one fails
too; with any other relay, straight to the Worker.
A relay that fails its `/health` check when the page opens is only set aside
(for 2 minutes) if a Worker answers meanwhile: a slow or offline phone
connection doesn't count against it, and neither does a missing segment or
playlist (404, as when a live ends). After a failure, `/health` is checked
again every 30 s (for 30 minutes at most): as soon as it answers, the video
playing through the second relay or a Worker goes back to the relay where it was, and so
do multi-live tiles (twice per video at most, so a relay that keeps dropping
doesn't make it jump back and forth — except a VOD on the second relay, which always
goes back: see below). A live from the **Moldova** source stays on the second relay,
which is its source, not a fallback. Restarting the relay — updating the
bot restarts it — used to leave viewers on the fallback Worker until their
next video, using up its daily quota. The iOS app reads Twitch's CDN directly
and doesn't need it.

**A slow relay.** None of the above kicks in when the relay is merely slow:
its `/health` still answers. My main relay's VPS tops out around 50 Mb/s
(measured on 19 November with its CPU idle); when it's saturated it keeps
answering but stops delivering — on 18 November a 9.4 MB 1080p60 VOD segment
came through it at 0.7 Mb/s. Every VOD segment goes through the relay
(Twitch's VOD CDN sends no CORS headers), so at peak times VODs stutter, and in
*Auto* hls.js lowers the quality. The player times each VOD segment that comes
through the main relay (`public/assets/js/slowrelay.js`): when two in a row
take longer to load than they last (load time above 1.0 × the segment's
duration), the error log gets the measurement once per VOD (size, load time,
throughput; no address), and the VOD stays where it is. From 18 to
19 November it moved to the second relay (then in Sofia) for 30 minutes instead, but at peak
times that sent nearly every VOD there — about 260 GB a day, while that VPS
has 3 TB a month, counted both ways (a relayed video counts twice: once from
Twitch, once to the viewer). So the second relay is now only a fallback for failures, and
a VOD that went there during one always comes back to the main relay as soon
as it answers again. This only applies behind my official relay (an instance
with its own `relayUrl` doesn't send its video to the second relay). The LG TV app
(0.4.2) does the same.

You need a server with Docker and a domain name pointing to it (a free
subdomain from [duckdns.org](https://www.duckdns.org) works — DuckDNS also
answers for any name under yours, like `relay.yourname.duckdns.org`).

1. In a folder on the server, put [`relay/docker-compose.yml`](relay/docker-compose.yml)
   and [`relay/Caddyfile`](relay/Caddyfile), and a `.env` file:
   ```
   RELAY_DOMAIN=myrelay.duckdns.org
   ```
2. Start it:
   - **A web server already uses ports 80/443** (Caddy, nginx…): run
     `docker compose up -d`, then have that server forward `RELAY_DOMAIN` to
     `127.0.0.1:8788`. With Caddy, add to its Caddyfile and reload it
     (`sudo systemctl reload caddy`):
     ```
     myrelay.duckdns.org {
         encode {
             zstd
             gzip
             match {
                 header Content-Type application/vnd.apple.mpegurl*
                 header Content-Type application/x-mpegurl*
                 header Content-Type application/json*
             }
         }
         reverse_proxy 127.0.0.1:8788 {
             flush_interval -1
         }
     }
     ```
     `encode` compresses playlists for the devices that ask (nearly all of
     them): a live media playlist goes from ~16 KB to ~8 KB, about half of
     what a relay sends. Video segments are never compressed (they already
     are, and players read them by byte ranges). The bundled
     [`relay/Caddyfile`](relay/Caddyfile) does the same.
   - **That web server is itself a Docker container** (a Caddy from another
     project, say): put the relay on that container's network with a
     `docker-compose.override.yml` next to `docker-compose.yml`, then forward
     to `twitchunblock-relay:8788` instead of `127.0.0.1:8788`
     (`docker inspect <container>` shows its network):
     ```yaml
     services:
       relay:
         container_name: twitchunblock-relay
         networks: [default, proxy]
     networks:
       proxy:
         external: true
         name: theirproject_default
     ```
   - **Ports 80/443 are free**: `docker compose --profile caddy up -d` — the
     bundled Caddy gets and renews the HTTPS certificate by itself (open ports
     80 and 443, see below).
3. Check that `https://myrelay.duckdns.org/health` answers
   `{"ok":true,"relay":"ok",…}` — with the image's commit (`version`) and,
   once the [Discord bot](#discord-bot-feedback-alerts-releases) is set up,
   its connection (`discord`). It answers 200 as long as the relay runs;
   `ok` turns `false` when the bot is stopped or disconnected for more than
   5 minutes, and `docker ps` then shows the container as `unhealthy`
   (the video relay keeps working).
4. Set `DEFAULT_RELAY_URL` (or `relayUrl`) to `https://myrelay.duckdns.org`.

To update: `docker compose pull && docker compose up -d` (add `--profile caddy`
if you use the bundled Caddy). The relay runs from
the website's image (`ghcr.io/twitchunblock/twitchunblock-web`), started with
`node /app/relay.mjs`.

**Live source from the relay (`LIVE_SOURCE=twitch`, test):** with this line in
`.env`, the relay also answers `GET /api/get-live?name=<channel>` like the
Worker, but everything comes from the relay's own address: the playback
token, the master playlist, and the stream's playlists (its links go through
the relay's `/api/proxy`); the video segments are still read straight from
Twitch's CDN. Only `name` is read — Twitch's own source, never a proxy or a
custom server — and it answers 404 when Twitch doesn't answer from there, so
the app moves on to its next source. This is the apps' **Moldova** test
source (`bg`; called Bulgaria while it ran in Sofia, until 15 December 2026): a
relay in Chisinau, to measure whether Twitch serves fewer ads to an address in
Moldova. Off by default.

**One opening per channel (`LIVE_SOURCE=twitch`, `docker/live-share.mjs`):**
Twitch keeps a counter for each address that reads live playlists, and starts
again at the top of every hour. Past a limit, part of the streams switch to
“Commercial break in progress” until the next hour, whatever the country.
Measured on 16 December 2026 with new openings in a row: roughly 280 to 420
within the hour. The following night, with real viewers: as early as 77 to 127
openings, after 4,300 to 5,000 minutes watched within the hour, so reading the
playlists probably counts too. The relay therefore opens a live once per channel
and gives it to everyone watching that channel, “Auto” included. Each newcomer still has
Twitch asked for a fresh master playlist (current title, end of the stream,
country restrictions), and gets the shared one only if it is the same broadcast
with the same qualities. The shared opening is read once more before being
handed out when nobody has read it for a minute, and given up when the stream
ends, when Twitch refuses it, when its playlist stops moving for 20 s, or (for
newcomers) after an hour. `/health` shows, under `live`, how many streams were
opened and shared this hour and the previous one (UTC). Many different channels
in the same hour can still go over the limit.

**Second address (`LIVE_IPV6=1`):** on a server reachable over both IPv4 and
IPv6, the channels are split between its two addresses, so each counter goes up
half as fast. A new channel goes to the address that has done the least this hour
(openings and playlists read), and keeps it. Everything else (tokens, master
playlists, video segments) stays on IPv4. If IPv6 fails where IPv4 works, the
playlist is read again over IPv4 straight away, and after three failures in a row
IPv6 is left alone for five minutes. `/health` gives the openings, the playlists
read and those ending in an ad for each address (`live.ways`, IPv4 first). The
container needs its own IPv6: put this next to `docker-compose.yml`, in
`docker-compose.override.yml` (Docker 27 or later), then run
`docker compose up -d relay`:

```yaml
services:
  relay:
    environment:
      LIVE_IPV6: "1"
    networks: [default, ipv6]
networks:
  ipv6:
    enable_ipv6: true
```

**Counters for the owner's dashboard (`docker/minutes.mjs`):** the relay
counts, minute by minute and in memory (26 hours; a restart loses them), what
goes through it: numbers only, see [Usage count](#usage-count). They are given
only to the Worker whose address is in `STATS_WORKER` (default: the official
Worker), on a request signed with its key (`POST /minutes`). An empty
`STATS_WORKER=` in `.env` turns that answer off. The same request brings
the [proxy session token](#proxy-session-token)'s key and mode, and the
answer also carries the hour's [outside clients](#outside-use-of-the-proxy)
(`docker/clients.mjs`); a relay that never gets a key checks no token. It
also brings the names of the [outside programs to show a message
to](#outside-use-of-the-proxy) (`ta`).

**Master playlist by channel (`LIVE_SOURCE=twitch`, test):** the relay
then also answers `GET /ping` and `GET /playlist/<channel>.m3u8?…` (the part
after `/playlist/` encoded like `encodeURIComponent`). A client can use it
in place of a live's master playlist address on Twitch, without its own
token: the relay asks for its own, exactly like `/api/get-live`, and returns
the rewritten master playlist (its playlists go through `/api/proxy`, the
segments still come straight from Twitch). Only the channel name is read.
VODs are never served (`/vod/…` answers 404).

**VOD links when no Worker answers:** the relay also answers
`GET /api/get-m3u8?id=<VOD>` like the Worker, from its own address (always
proxied: its links go through the relay's `/api/proxy`; only `id` is read,
and the same origin check as `/api/proxy` applies), and `GET /api/vod-master`,
the adaptive list of those links for VODs without a list from usher. The website and the TV
app only ask it when every Worker failed — the free plan's daily quota
(“error code: 1027”) left no VOD able to start until midnight UTC, as on
18 November: the main relay first, the second one when the main one is set
aside or doesn't answer. A real answer from a Worker, like 404
for a missing VOD, never goes to the relays. Always on.

**ntfy:** the relay also publishes the apps' ntfy messages (now the
invitation to switch to the website's notifications) to ntfy.sh for the
Worker (`POST /ntfy`), since ntfy.sh refuses Cloudflare's shared addresses.
It only accepts batches signed by the Worker whose address is in
`NTFY_WORKER` (default: the official Worker; its public key is read from
`<NTFY_WORKER>/api/push/key`), each signed batch once, and only for the
apps' topics; the only links it lets through open the app or the website's
notification guide (`https://…/?install=notifications`). An empty `NTFY_WORKER=` in `.env`
turns it off. Your server's address gets ntfy.sh's free quota: 250 messages a
day.

`RELAY_DOMAIN` is required: without it, `docker compose` stops with a message,
and the relay itself refuses to start with an invalid `PUBLIC_ORIGIN`.

Several names for the same relay (a free subdomain and your own domain, for example):
list the others in `.env` as `RELAY_ALIASES=relay.example.com` (space-separated: the
bundled Caddy rejects `a,b` without a space). The bundled Caddy (`--profile caddy`) serves
them too; with your own web server, forward them to `127.0.0.1:8788` like `RELAY_DOMAIN`. A request that comes through one
of them gets playlists rewritten with that name, so a network that blocks one name can
use the other all the way to the video segments. Only listed names count: any other
`Host` header gets `RELAY_DOMAIN`.

The relay only relays what the Worker's proxy accepts (see [Security](#security)),
and it never connects to an internal address of your server — loopback,
private networks, the Docker network, the cloud metadata service, also when
written as IPv6 (mapped, NAT64, 6to4, Teredo) — even if a name or a redirect
points there. Failed requests are logged (`docker compose logs relay`).

`ALLOWED_ORIGINS` (in `docker-compose.yml`) lists the websites allowed to use
the relay; other sites get a 403, so they can't use your bandwidth. Bandwidth:
every VOD watched on the website goes through the server (about 1.5–3.5 GB per
hour depending on quality); live video segments don't, only their playlists —
unless a browser can't reach Twitch's CDN (three segments in a row that never
arrive): that device then sends them through the relay for a week, and goes
back to direct as soon as the CDN answers again (checked every 10 minutes at
most). When it switches, a notice says what usually blocks Twitch's video
servers in that browser and how to let them through: Firefox's Enhanced
Tracking Protection (the shield), Brave Shields (the lion), otherwise an ad
blocker or a filtered network (an exception for the site).

**Oracle Cloud:** open ports 80 and 443 in two places — in the VCN's security
list (*Networking → Virtual cloud networks → your VCN → Security lists →
Add ingress rules*, source `0.0.0.0/0`, TCP, ports `80` and `443`), and in the
instance's firewall. On Oracle's Ubuntu images:

```bash
sudo iptables -I INPUT -p tcp -m multiport --dports 80,443 -m state --state NEW -j ACCEPT
sudo netfilter-persistent save
```

(Oracle Linux: `sudo firewall-cmd --permanent --add-service=http --add-service=https && sudo firewall-cmd --reload`.)

### Discord bot (feedback, alerts, releases)

A small bot runs inside the [video relay](#video-relay-on-your-own-server-vps).
Everything it writes is in English. Only the server owner and
`DISCORD_ADMIN_IDS` act as the developer; the developer commands are also
limited to server admins in Discord.

**Feedback bridge** (a private **forum** channel):

- Each bug report or idea gets its own post, where the person's replies land
  too; its title (and its **Name** field) carries the name the person signed
  with — Twitch account or nickname —, to spot who comes back. Writing in the post sends your reply, screenshots included (JPEG, PNG
  or WebP) — the person reads it in **My reports**, no account needed. The bot
  reacts ✅ once it's sent, ❌ with the reason otherwise; start a message with
  `//` for a private note.
- **Quick replies**: buttons under each new report ("Thanks, noted", "Send a
  screenshot", "More details", "Fixed next version" — which also marks it
  In test build —, "Already fixed", "Can't reproduce"). The server owner is pinged
  for a new report, once every 10 minutes at most. Links in reports show no
  preview.
- The post's **status tag** — New, Seen, Accepted, In progress, In test build (the fix or feature is in a test build; app versions from before 8 December 2026 show “In progress” instead), Done,
  Declined — sets the report's status (the bot creates missing tags and
  renames older ones). Replying to a "New" report marks it "Seen". What you do
  from `/stats` or the app is copied into the post.
- **"It's live"**: when a report becomes Done, the bot asks where the fix
  ships (app, website, both, Apple TV app, Android app); when that version is
  out, the person is told in **My reports** ("Good news: the fix is out…").
- `/delete` (report and post, after a confirmation), `/block` (the person can
  no longer write in it), `/merge into:<other post>` (a duplicate: the person
  is told and gets the other report's status updates).
- Done or Declined posts are archived after a day without activity; a reply
  from the person brings them back.
- `/bug` and `/idea`: any member can report from Discord, with an optional
  `screenshot`. Replies reach them in a direct message (their DMs from server
  members must be open), your screenshots attached as files — also those sent
  from `/stats` or the app, even without text. If Discord refuses the files,
  the text still goes and the post says so. Under each message, **Reply**
  answers with text and **Send screenshots** with up to 3 pictures (JPEG, PNG
  or WebP, stored downsized), shown in the post, on `/stats` and in the app.
  A message typed straight to the bot gets a pointer to those buttons (once an
  hour); the bot keeps nothing of it. 20 replies per hour per person.
- Update order: the **Worker first**, then the bot (`docker compose pull`). An
  older bot keeps working with a newer Worker (no pictures in DMs, as before);
  a newer bot with an older Worker can't store the person's screenshots and
  says so, and its `/live`, `/top`, `/my-reports` and `/suggest` answer with
  an error until the Worker is updated.
- Reports from before the bridge (or whose delivery failed) get their post
  too, oldest first: the original message with its screenshots, then the rest
  of the conversation in one message. A report is never kept longer because
  of it.
- Suggestions sent with `/suggest` (see *For everyone*) are ideas with a
  title: they get their post too, named "💡 Suggestion · title", tagged
  **Suggestion** (the bot creates that tag if it can, next to the status
  tags), with a link to their public card. Replies, statuses, quick replies,
  `/merge`, `/delete` and `/stats` work as for any report; the card follows
  the status. Deleting the suggestion (`/delete`, `/stats` — one report or
  *Erase all* —, `/forget-user`) deletes its card too, with the author's
  name, avatar and text: like the posts deleted in `/stats`, it goes through
  the bot's trash, and the bot first checks the message is one of its
  suggestion cards (that suggestion's, or one already without buttons).

**Alerts and daily summary** (a private channel, picked with `/setup`): main
or fallback Worker failing (daily request quota), ntfy notifications paused,
Discord webhook refused, iOS or website CI failing — once when it breaks, once
when it's back; and, at start, a reports forum that looks visible to everyone.
Every morning (9:00 Europe/Paris): reports awaiting your reply, yesterday's
users (iOS, web, Apple TV, Android) and notifications, current versions.
`/summary` posts it now.
The relay itself can't report its own outage: set the Worker's `ALERT_WEBHOOK`
secret to a webhook of that channel, and the Worker checks the relay and the
bot every 5 minutes.

**Operations** (same private channel; each alert once a day at most, or once
per version):

- **Daily caps at 80%**: new reports, replies, new installs counted, ntfy
  topics and tests, ntfy messages (invitations to switch), followed-channel changes, poll
  votes and announcement reactions, report screenshots — the Worker's own
  limits (see [Security](#security)): past them, more are refused until
  midnight UTC.
- **Database at 70%** of D1's 500 MB (free plan); reports stop at 400 MB.
- **Scheduled task silent for 5 minutes** (live notifications, relay watch),
  then back.
- **Cloudflare free quotas at 70%** — Worker requests (100,000 a day), D1 rows
  read (5 million) and written (100,000), for the main Worker's account — when
  `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` are in the relay's `.env`
  (below). Without them, this check is off. The bot reads them every 15
  minutes (every 5 past 70% of the requests) and sends the request count to
  the Worker, which keeps a [reserve](#daily-quota-reserve) for what matters;
  it also says when the reserve starts and when playback leaves the main
  Worker (once a day each).
- **"VPS not up to date"** when the relay's image is behind GitHub for its own
  files (`worker.js`, `docker/`, `Dockerfile`), **"Worker not up to date"**
  when `worker.js` changed on `main` after the deployed version — checked
  every 30 minutes with GitHub's public API, said 30 minutes after the delay
  is first seen (the time to build and deploy).
- `/status` (developer only): main and fallback Workers, database size, ntfy
  messages sent today against ntfy.sh's 250 and any pause, notification queue,
  the scheduled task's last run, relay and Worker versions, how long the bot
  has been connected, the assistant (its channels, answers of the day,
  Workers AI neurons used against the cap, when the docs were read), and the
  Cloudflare quotas when set (with the reserve, once it has started) — in one
  message,
  ending with the 5 D1 queries that read the most rows today (UTC): the start of
  each query, rows read and calls (D1 query insights, same token; if Cloudflare
  refuses, one short line says so).
- `/forget-user who:` (developer only) erases a person's data, after showing
  what will go: for a **Twitch account** (`@name` or numeric ID) its backup,
  synced settings and usage entry; for an **install ID** (random ID of an app
  install or a browser) its usage entry, poll votes and announcement
  reactions; **reports** (their `fb_…` key, or the link or ID of their
  Discord post; or a `@Discord user`, for what they sent with `/bug`, `/idea`
  or `/suggest`, and their suggestion votes) with their screenshots,
  conversation, Discord post, public card (a suggestion's) and the votes
  they got; **notification
  subscriptions** (an app's ntfy topic, `tu-…`). Reports and
  subscriptions aren't tied to an account or an install, so name them too.
  Up to 10 at once, separated by spaces. The preview shows the Twitch account
  it found — numeric ID and current username — and confirming erases that
  very account, by its ID: the username isn't looked up again, so it can't
  have moved to someone else in between (erasing without a preview takes IDs
  only). Same tool on `/stats`. Both go to the admin log with only what kind
  of data was erased and how much (and who erased it, from where, when) —
  never whose it was; same for erasing a backup and synced settings.
- What the bot does for the developer (replies, statuses, deletions, merges,
  announcements, polls, `/setup`, published release notes) goes to the
  [admin log](#security) with the member's name.

**Community**: `/announce` shows the developer banner in the app and on the
website (`/announce-clear` removes it); its form takes the title, message,
link, [report buttons](#usage-count) (`bug`, `idea` or `both`) and duration,
filled in by `template:`. `/app-announce post text: [duration]
[link] [title]` does the same from the command line, with the same fields,
limits and durations as `/stats` (title 80 characters, message 500, `https://`
link, 1 minute to 30 days — `30m`, `6h`, `3d`…, 24 hours by default): it
first shows a preview only you see — with the announcement it would replace —
and nothing goes out before **Publish** (**Cancel** drops it; a preview lasts
15 minutes). `/app-announce clear` removes it. Publishing and removing go to
the admin log, as from `/stats`. `/poll` starts a poll in the app and on the
website, as from `/stats` (2 to 20 choices, one or several per person, 24
hours by default; it replaces the one running), and `/poll-end` ends it: its
results come as a draft in the alerts channel. When a new app or website version is
out, a draft of its release notes appears in the private channel — **Publish**
posts it in the announcements channel, mentioning the release role if you
picked one, and the role of its platform (*iPhone & iPad* for the app,
*Website* for the website — see `/roles-setup`): someone who uses only one
app is only pinged for it. Members take or drop that role with `/release-pings` or the
**🔔 Release pings** button the bot posts there — so anyone can get it: the
bot refuses a role managed by an integration, with permissions, or allowed
into a channel. New test builds are posted in the test builds channel, one
message per platform (iPhone, Apple TV, Android) that mentions only that
platform's testers role: the iPhone ones point to the main source (it lists
TU Test), the Apple TV ones to its test source for ATVLoadly. Like the
release pings button, the bot keeps a message at the bottom of that channel
with one button per platform (📱 iPhone, 📺 Apple TV, 🤖 Android — each
testers role picked with `/setup`): tapping one takes or drops that role.

**For everyone** (answers only the person sees, in their Discord language
when it's French, Spanish or Russian, English otherwise; what the bot posts
in a channel stays in English):

- `/roles`: a menu of the roles on offer, the person's own ticked; ticking or
  unticking, then closing the menu, adds and removes them one by one (only
  those that changed; the person's other roles are never sent back), and the
  bot says what worked ("+A −B") and what didn't. One change every 5 seconds
  per person. The
  developer picks the roles with `/roles-config add role: [description]
  [emoji]` (again to change them), `remove` and `list`; the roles chosen with
  `/setup` — release pings, polls (*Polls role*), and the iPhone, Apple TV and
  Android testers — are always in the list (one that isn't safe is only used
  for mentions). One menu per group: pings and test builds (with those of
  `/roles-config`), the apps the person uses, the languages they speak, and
  helping out (Translator, Helper) — the last three made by `/roles-setup`;
  a menu never touches the roles of another. Only safe roles are taken, and they're checked
  again each time one is given: not managed by an integration, without
  permissions, not named in any channel's permissions, below the bot's own
  role. A role that stops being safe is no longer shown nor given, and the
  alerts channel is told (once a day). `/roles public:True` (developer only)
  posts a permanent message in the channel — the list with its descriptions
  and the same menu, where nothing is ticked: picking a role there gets it,
  or drops it if you had it, with an answer only you see. Posting it again
  replaces the previous one; it follows `/roles-config` and `/setup` changes.
- `/download`: every way to install — iPhone and iPad (the source for
  AltStore, SideStore or Feather, which also lists TU Test; the latest IPA),
  Apple TV (the ATVLoadly source of its stable releases — test builds go to
  testers, with their own source), Android (the APK releases, saying when
  there are only test builds so far), the website (and self-hosting), and the
  TwitchUnblock Connect extension (Firefox Add-ons, the Chrome, Edge and Brave
  zip, the install guide). `public:True` (developer only) posts it in the
  channel.
- `/version`: latest versions — iPhone app and TU Test, Apple TV (test, and
  stable once its source exists), Android, website, extension (and its
  Firefox Add-ons version while Mozilla reviews the newer ones) — read from
  the raw source files and the public releases API on GitHub (no token), the
  website and Firefox Add-ons, kept 10 minutes; one that can't be read shows
  as unknown.
- `/help`: the commands useful to the person (the developer's too, in a box below
  the list, for the developer).
- `/live channel:` (a name, `@name` or a twitch.tv link): if the channel is
  live, its title, category, viewers, uptime and thumbnail; otherwise
  "offline" with when its last live started. `/top [category] [language]`:
  the 10 biggest lives right now, of a category (found by its name, like the
  website's search) and a language if given, with a menu that opens one of
  them like `/live`. Both have buttons to the channel's page on the website
  and **Open in the app** — Discord only takes http(s) links, so it points to
  the Worker's `/api/open/live?channel=<name>`, which checks the name and
  redirects (302) to `twitchunblock://live/<name>` (no button when
  `FEEDBACK_WORKER` isn't an `https://` address). The data comes from the
  Worker (Twitch's public GQL, like the website), kept 60 seconds per channel
  or search; one new lookup every 5 seconds per person. The answer is for the
  person only; with `public:True`, it's for everyone in the channel (one
  public answer every 10 seconds per person — sooner, it's for the person
  only). The `/top` menu always answers just whoever picks a live.
- `/live-alerts add channel:` (a name, `@name` or a twitch.tv link): a direct
  message when that channel goes live — the `/live` card, in the person's
  language. The first one sends a test message: with direct messages closed,
  nothing is kept and the bot says how to open them. `remove` (the person's
  channels are suggested) and `list`. 25 channels per person, 500 on the
  server. Every 2 minutes the bot asks the Worker (`lives`: up to 100
  channels in one Twitch request) and alerts once per new live, recognized by
  its start time and kept in the bot's memory (`live_seen`), so a restart
  doesn't repeat it; a channel already live when added, or live again within
  30 minutes, doesn't alert.
- `/emote name:` posts a 7TV emote in the channel (a GIF when animated, a PNG
  otherwise), with its name and author. Names are suggested as you type
  (7TV's public search, kept 10 minutes); private, unlisted and flagged
  emotes (sexual, epilepsy, edgy, refused on Twitch) are left out. One emote
  every 10 seconds per person.
- `/suggest`: a form (title, description). The suggestion becomes a report
  (in the forum, `/stats` and `/my-reports`; the developer's replies come in
  a direct message, as for `/bug`) and a public card in the suggestions
  channel (`/setup`; without one, the channel where `/suggest` was used, if
  the person can write there — no card in a read-only channel):
  **👍 N** to vote — one vote per member, tapping again takes it back, counted
  by the Worker — and **Planned**, **Done**, **Declined** for the developer
  (the report's status — Accepted, Done, Declined —, so the post's tag, the
  card and a direct message to the author). One suggestion every 10 minutes
  per person, 5 a day per person, 50 a day in all. `/suggestions top`: the 10
  most voted open suggestions, with a link to their card — the same answer
  for everyone for 60 seconds, read again sooner after a vote, a new
  suggestion, a status change or a deletion.
- `/my-reports`: what the person sent with `/bug`, `/idea` and `/suggest`
  (only theirs: the bot takes their Discord ID from the command, never from
  an option) — short title, date, status, votes, a link to the card and, for
  those who can open the private forum, to the post. Kept 60 seconds per
  member (votes others give may show up to a minute late), read again once
  they send something or vote.

**Welcome messages** (`/setup use: Welcome messages for new members` in the
channel; *Stop the welcome messages* to turn them off): each newcomer gets a
message in English that mentions only them, with **Download** (the `/download`
answer), **Pick roles** (the `/roles` menu, when roles are offered) and
**Help** (`/help`) — answers only they see, in their language. No message for
bots; members who join within a few seconds of each other share one message;
more than 10 arrivals in a minute (a raid) means no message at all until 10
minutes after the last one, and the alerts channel is told once. This needs
the privileged **Server Members Intent** (step 2 below): the bot only asks for
it while a welcome channel is set. If it isn't enabled, Discord refuses the
connection (code 4014): the bot reconnects without it, turns the welcome off
and says so once in the alerts channel — enable the intent, then run `/setup`
again in the welcome channel.

**Votes** (`/setup use: Votes: ✅ and ❌ under every message` in the channel,
for example one where members suggest names; *Stop the votes in this channel*
to turn it off there): every message a member posts there gets ✅ then ❌ from
the bot — replies included, not bots or system messages — so the others vote
with a tap. Up to 10 channels (an 11th replaces the oldest, and the answer
says which one). When a channel is picked, its last 100
messages get them too; after a restart, so do those posted while the bot was
off.

**More roles** (`/roles-setup`, a preview first, then `apply:True`): creates
what's missing among the apps roles (*iPhone & iPad*, *Apple TV*, *Android*,
*Website* — the release notes of that platform mention it), the languages
(*English*, *Français*, *Español*, *Русский*, *Português*, *Deutsch*,
*Italiano*, *日本語*, *中文*), *Translator*, *Helper*, *Bug Hunter* and *Idea
Maker* — without permissions, at the bottom of the list — and a public
#translations channel. Unlike `/server-setup`, it moves, renames or changes
nothing that exists; it fills the bot settings still empty (these roles, the
support channel) and the roles menu follows. `/onboarding` then adds the
apps and languages questions.

**Earned roles**: *Bug Hunter* goes to whoever sent a `/bug` from Discord
that's marked Done, *Idea Maker* for an idea or a suggestion — once each
(`awards_given`, in the bot's memory: a role taken back by hand doesn't come
back). Reports done earlier are caught up at each connection and after
`/roles-setup` (the Worker's `awards`: the Discord authors of done reports).

**Helper pings** (`/setup use: Support` in the help channel — `/roles-setup`
picks #support if none is set; *Stop the Helper pings* to turn them off): a
question there — a member's message that doesn't reply to someone else —
still unanswered after 30 minutes gets a reply from the bot mentioning
*Helper* (several waiting ones share one message). It's answered when a
Helper or the developer writes, or when someone else replies to it or
mentions its author. Kept in memory only: a restart forgets the questions
waiting.

**Assistant** (`/setup use: Assistant: answer questions here by myself` in a
channel, up to 10; *Assistant test* answers admins too, for a private channel
to try it; *Stop the assistant in this channel*): the bot answers questions
about TwitchUnblock by itself, without a command, from the documentation —
the iPhone app's README and DOCUMENTATION, the Android README, this
repository's README and DOCUMENTATION, read from GitHub every 6 hours (the
build, signing, configuration and deployment sections left out). In those
channels and their threads, it replies to a member's message that looks like
a question or a problem (a `?`, a question word, *bug*, *crash*, *doesn't
work*… in English, French, Spanish, Portuguese, German, Italian and Russian)
when a passage of the docs is close enough; otherwise it stays quiet:
chatting, a reply to someone else, a message that mentions others, a role or
everyone, the developer and admins (except in a test channel), and whenever
the docs don't answer. Anywhere else on the server — not in the reports
forum, the alerts, to-do, announcements, test builds or suggestions channels
— it answers when mentioned (`@bot how do I…`) or when someone replies to one
of its answers (a follow-up: it gets the earlier question and answer too);
mentioned, it says when the docs don't cover the question and suggests
`/bug` or `/idea`. Answers come in the message's language, under 1,200
characters, mention no one and end with a small line: *Automatic answer from
the docs — it can be wrong. Still stuck? /bug*. Limits: 200 answers a day,
15 per person, one every 30 seconds per person (a ⏳ reaction on a mention
past a limit). How: the passages closest to the question (multilingual
embeddings, `@cf/baai/bge-m3`; those of the app it names first — Android,
iPhone, website) go with it to `@cf/google/gemma-4-26b-a4b-it`
on Cloudflare **Workers AI**, through the Worker (`ai-embed`, `ai-answer` and
`ai-usage` on the bot's route; the `AI` binding of `wrangler.toml`). Free:
10,000 "neurons" a day per Cloudflare account, about 30 per answer and 80 to
read all the docs; the Worker stops at `AI_DAILY_NEURONS` (9,000 by default)
until midnight UTC, and in the meantime whoever mentions the bot is told once
when it's back. The last 300 questions and answers stay in the bot's memory
for follow-ups (a restart forgets them); nothing is written to the database
and its log holds no message text. `/status` shows its channels, answers of
the day and neurons used. Only on the bot's own server. A Worker without the
binding (Docker, fallback) answers "AI not configured", and `/setup` says
so.

**Bot status**: a purple "streaming" badge — Discord only shows it with a
twitch.tv link, the one of the biggest live of the moment (the Watch button
of the bot's profile opens it) — and a line that changes every 2 minutes:
that live ("🔴 xQc · 21.5K viewers", read again every 10 minutes at most),
`/live-alerts`, then the website.

`/forget-user` also erases what the bot keeps itself about the person: live
alerts, earned roles given, and whether they turned off the shipped
announcements' notifications.

**To-do**: right-click a message (long-press on mobile) → *Apps* → **Add to
to-do** sends a good suggestion to the to-do channel as a card: the
message's first line as its title and the rest as its text, **Reported
by** (a mention of the author and their username), **Channel** (where the
message was sent, as a link that opens it: `#name`, or *Direct message* /
*Group DM*), **Source**
(*Jump to message*, and its number of attachments), **Status**, the message's first
image (not one hidden as a spoiler), and *Added by* with the adder's avatar
below. It also adds 📝 to the original message (on the bot's server; **Add to
to-do** also works on a message in another server or a direct message, see
below). The buttons follow the status — ⚪ Open: **In test build**, **Done**,
**Won't do**; 🧪 In test build (the fix is in a test build): **Done**, **Won't
do**, **Reopen**; ✅ Done or ⛔ Won't do: **Reopen** — and **Edit** always opens a form to change the title
and the text. For several messages at once (a conversation), use **Add
conversation to to-do** on its *first* message: the bot answers (for you only)
with a menu of the next 24 messages; pick the *last* one, and a single
**💬 Conversation** card holds them all — the first message as its title, who
said what, one line per message (texts shortened together to fit the card,
bots' messages left out), **People**, **Channel**, and links to the first and last
messages with the number of attachments in **Source**. `/todo text:` adds an
item by hand (title and text, no source). Developer only. Cards posted before
22 November 2026 (titled *Suggestion*, *To-do* or *Conversation*) are still
read, and take the new look at their first button or edit. The bot keeps a
copy of the list in the Worker, read from the owner's computer with
[`tools/reports.mjs --todo`](#reading-reports-from-your-computer) (*In test
build* shown, *Won't do* counted with the done ones as closed); cards can
also be marked done, reopened, put *In test build* or *Won't do* from there
(`--done`, `--reopen`, `--test`, `--wontdo`): the Worker keeps each request in the bot's memory
(`todo_actions`), and every 2 minutes — and before each read of the channel —
the bot updates those cards exactly like their **Done** / **Reopen** / **In
test build** button (a card it can't find in the to-do channel is dropped and
noted once in its log; a *Won't do* card already counts as closed, an *In
test build* one as open).

**Shipped announcements** (`/setup use: Shipped` in a channel you create,
read-only for members — the bot only needs to see it, send messages and embed
links; *Stop the shipped announcements* turns them off): every to-do card and
every report that goes to **In test build** or **Done** — from the card's
buttons, the post's tag, `/stats`, the apps or `tools/reports.mjs` — is
announced there once per status, so the channel becomes the history of what
shipped. Nothing for *Won't do*, *Declined*, *Reopen* or the other statuses,
and never the same status twice in a row for the same item (the last status
announced for each one is kept in the bot's memory, `shipped_seen`). Each
announcement is an embed — yellow for *In test build* (“It's in the test
builds now, and I'll ship it to everyone with the next release.”), green for
*Done* (“It's out now, available for everyone.”) — with the title, a link to
the to-do card (or to a `/suggest` suggestion's public card), and who asked:
the card's **Reported by**, the authors of a 💬 Conversation card (read back
from its messages; only the names if the bot can't read them), or the Discord
author of a `/bug`, `/idea` or `/suggest` report — mentioned in the message
with a thanks, which notifies them (never `@everyone` or a role); the
developer's own cards and reports mention no one. A report says “Thanks @… for
the idea / for the report” and *Suggested by* / *Reported by*; a to-do card,
which doesn't say whether it's an idea or a bug, just “Thanks @…!” and
*From*. A report sent from the apps
or the website shows only a short title — the start of its text, cleaned
(100 characters, no link, e-mail, mention, code or line break) — and *Sent
from: The app / The website*: never its full text, log, screenshots, key or
account. Under each announcement that mentions someone, **🔕 Stop mentioning
me** (for the people it mentions; anyone else is told to use the command)
stops the notifications in that channel and answers, for that person only,
with **🔔 Mention me again**; `/shipped-mentions off` / `on` does the same for
anyone. Muted people are still named, just not notified (`shipped_mute` in
the bot's memory). The first time a channel is picked, the bot posts the
to-do cards already done there, oldest first, one every 5 seconds, without
notifying anyone and with plain names instead of mentions (marked *From the
history*); stopped by a restart, it picks
up where it left off at the next start. It happens once: picking another
channel later doesn't repeat it, and older reports from the apps are never
posted.

**Other servers and direct messages**: `/help`, `/version`, `/download`,
`/live`, `/top`, `/emote`, `/live-alerts`, `/bug`, `/idea` and `/my-reports`
— and, developer only, `/todo`, **Add to to-do** and `/status` — are global
commands. They work on the bot's server and, for anyone who adds the app to
their Discord account, in other servers and in direct messages too: the bot
doesn't need to be there, Discord carries the answer. To allow it, in the
developer portal: *Installation → Installation Contexts*, tick **User
Install** and save; then open the *Install Link* (Discord Provided Link) and
pick **Add to My Apps**. The commands show up when typing `/`, in the *Apps*
button and, for **Add to to-do**, in a message's *Apps* menu. In a server
without the bot, others see the answers (`/emote`, and `/live` or `/top` with
`public:True`) only if that server allows *Use External Apps*; otherwise only
you see them. **Add to to-do** on a message from a direct message or another
server puts it in the to-do channel too, for everyone who can see that
channel, with a link that works for the people in that conversation. The
developer's three keep their admins-only setting, which hides them from the
bot's server members; in another server where you aren't an admin, Discord
may hide them too — in direct messages they're always there. The bot
registers its commands when it starts: if Discord refuses the global ones,
its log says `commands for other servers and DMs not registered` and they all
stay on the bot's server, as before, until it starts again. The others — the
rest of the developer's, `/roles`, `/release-pings`, `/suggest`,
`/suggestions` and `/shipped-mentions` — stay on the bot's server, and `/help` elsewhere lists only
the global ones.

Setting it up:

1. **Forum channel**: create a private Forum channel, then *Edit channel →
   Integrations → Webhooks → New webhook*. Put its URL in the Worker's
   `FEEDBACK_WEBHOOK` secret. (A webhook in a text channel still works: one
   message per report, without the bridge.)
2. **Bot**: in the [Discord developer portal](https://discord.com/developers/applications),
   *New Application → Bot*: *Reset Token* (keep it secret) and turn on
   **Message Content Intent** — and, for welcome messages only, **Server
   Members Intent** (same page, *Privileged Gateway Intents*; past 100
   servers it needs Discord's approval, not a concern for one server). Invite it with
   `https://discord.com/oauth2/authorize?client_id=<application ID>&scope=bot%20applications.commands&permissions=292326280272`
   (view channels, send messages, send messages in threads, read message
   history, add reactions, manage threads — to set the tags — manage
   channels — to create them — and manage roles — to give the release role
   and those of `/roles`; the bot's role must sit above them), then allow it
   in your private channels (*Edit channel → Permissions*). Already invited without
   `applications.commands`? Open the link again: the slash commands need it.
3. **Shared secret**: a random string (`openssl rand -hex 32`), in the
   Worker's `FEEDBACK_BOT_SECRET` secret **and** in the relay's `.env`.
4. **Relay**: in its `.env`, `DISCORD_BOT_TOKEN=…` and `FEEDBACK_BOT_SECRET=…`
   (for your own Worker, `FEEDBACK_WORKER=https://…`; for other people allowed
   to answer, `DISCORD_ADMIN_IDS=<Discord IDs, comma-separated>`; optional:
   `FALLBACK_WORKERS`, `SUMMARY_TZ`, `SUMMARY_HOUR`, and the two below), then
   `docker compose pull && docker compose up -d`. `docker compose logs relay`
   (in the relay's folder) shows `Discord bridge: connected` and `following forum
   “…”`, and `/stats` shows the bot as running.
   - `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` (optional, Cloudflare
     quota alerts): a token made in *My Profile → API Tokens → Create Token →
     Custom* with only **Account → Account Analytics → Read**, limited to the
     main Worker's account, and that account's ID (*Workers & Pages*,
     right-hand column). Read-only: it can't change anything. Not the same
     token as the database backup's.
5. **Whole layout at once** (optional): `/server-setup` shows a preview of the server layout — 📢 Info (rules, announcements, roles, and the project’s own channels), 💬 Community (general, the suggestions forum and per-platform channels, bot commands, clips, voice), 🆘 Help (support, bug reports, iPhone install), 🧪 Testing (test builds, testers’ chat) and 🔒 Staff (the reports forum, to-do, alerts, notes), with the roles Moderator, Contributor, Releases, and iOS, tvOS and Android testers. `/server-setup apply:True` then creates what’s missing, moves the existing channels into their category (their names and permissions are kept, a typo like “gerenal” is fixed; a staff channel visible to everyone is pointed out), renames a matching category (“Information” → “📢 Info”), fills the `/setup` choices still empty, posts the rules in a new #rules and the roles menu in #roles, where the tester roles can be picked. Nothing is deleted, and running it again only does what’s still missing. The bot only grants permissions it has: with the invite link above, the Moderator role is created without its moderation permissions (add them in *Server Settings → Roles*, or give the bot Administrator). Test builds mention the tester role of their platform (iPhone, Apple TV, Android; `/setup` *Apple TV testers role* / *Android testers role* to change them). **Onboarding** (Community servers): `/onboarding` previews up to four questions built from these roles — *What should we ping you for?* (every new version, polls, or nothing for now), *Which TwitchUnblock apps do you use?* (iPhone & iPad, Apple TV, Android, Website: pinged when that one updates), *Which languages do you speak?* (the language roles) and *Want to try test builds before everyone else?* (iPhone & iPad, Apple TV, Android, each opening the 🧪 Testing channels); the apps and languages ones need the roles of `/roles-setup` — in place of the questions that only gave those roles (the others stay). A role that every answer of a required question gave (like *Member*) is still given to everyone, and the public categories join the default channels (a category left out of the onboarding is hidden from new members). `/onboarding apply:True` applies it and fills the `/setup` roles still empty; the bot needs *Manage Server* and *Manage Roles* (or Administrator). The polls role is never created: pick yours with `/setup` *Polls role*.
6. **Channels**: run `/setup` in the private channel (*Alerts, daily summary
   and release drafts*), in the announcements channel (*Release
   announcements*, optionally with the role to mention at each release), in
   the test builds channel (*Test builds*, with the role to mention) and in
   the to-do channel (*To-do list*). Make the roles mentionable. Run again
   without `role:`, the role already picked stays; *Release announcements:
   stop mentioning a role* and *Test builds: stop mentioning the iPhone
   testers role* remove it. Optionally:
   the public suggestions channel (*Suggestions*), a read-only channel for
   what ships (*Shipped*), the welcome channel
   (*Welcome messages for new members*, once the Server Members Intent is on),
   channels where every message gets ✅ and ❌ (*Votes*), and a webhook of the private channel in the Worker's `ALERT_WEBHOOK`
   secret. The bot must be able to send messages with embeds in the
   suggestions and welcome channels.

Without *manage channels*, create the status tags by hand with those names
(Discord allows 20 tags per forum and 5 per post). The bot keeps its settings
and memory in the Worker's database, nothing on the server's disk, and takes
no new dependency: Discord's gateway over Node's built-in WebSocket, its REST
API, GitHub and the website over `fetch`.

### Reading reports from your computer

`tools/reports.mjs` lists the bug reports and suggestions on the owner's
computer — and, with `--todo`, the Discord bot's to-do list; with `--photos`,
it downloads a report's screenshots, and with `--files`, the attachments of a
to-do card's original message —, so the coding assistant reads (and sees)
them directly instead of having them copied by hand, and marks what it fixed
as done itself. It calls `/api/admin/reports` on the Worker with a dedicated
key, `REPORTS_KEY`, which reads them and makes three changes only: a written
reply to a report, its status, and to-do cards marked done or open again.

Setup, once:

1. Create a key, straight into its file so it never shows on screen (Git Bash
   on Windows has `openssl`):
   `mkdir -p ~/.twitchunblock && openssl rand -hex 32 > ~/.twitchunblock/reports-key`
   — that is `%USERPROFILE%\.twitchunblock\reports-key`, one line. (Or run
   `openssl rand -hex 32` and paste the result alone in that file, or in the
   `TU_REPORTS_KEY` environment variable.)
2. Cloudflare dashboard → *Workers & Pages* → the Worker → *Settings* →
   *Variables and Secrets* → *Add* → type **Secret**, name `REPORTS_KEY`,
   value: the same key (the content of that file).
3. Run `node tools/reports.mjs`.

The route only exists once the Worker is deployed from `main` with it; until
then, or without the secret, it answers `404` like an unknown address (the
Docker image doesn't set the secret: the route stays off there).

```bash
node tools/reports.mjs                 # open bug reports (newest first), then suggestions by votes
node tools/reports.mjs --all           # finished ones too (done, declined, merged)
node tools/reports.mjs --since=7d      # active in the last 7 days (30m, 24h, 2w, or a date: 2026-10-13)
node tools/reports.mjs --kind=bug      # bug | idea | suggestion | other | all
node tools/reports.mjs --platform=ios  # ios | web | tvos | android | discord
node tools/reports.mjs --id fb_…       # one report with its whole conversation
node tools/reports.mjs --json          # the Worker's answer as it is (JSON)
node tools/reports.mjs --todo          # the Discord bot's to-do list: open items, newest first
node tools/reports.mjs --todo --all    # … then the 50 latest done ones (--json: the answer as it is)
node tools/reports.mjs --photos fb_…   # the screenshots of a report and of its replies, saved to report-photos/fb_…/ in this repository
node tools/reports.mjs --journal fb_…  # the detailed logs attached to a report or its replies (the last three), saved as text to report-photos/fb_…/
node tools/reports.mjs --files <id>    # the attachments of a to-do card's original message (id shown by --todo; "all": every open card), saved to report-photos/todo-<id>/
node tools/reports.mjs --done fb_…,<id>  # marks done: reports (fb_…, status “Done”) and to-do cards (ids shown by --todo), mixed, comma-separated
node tools/reports.mjs --reopen <id>   # to-do cards open again
node tools/reports.mjs --wontdo <id>   # to-do cards set to "⛔ Won't do" (a duplicate, a refusal; for a report: --status fb_… --to refused)
node tools/reports.mjs --status fb_… --to progress  # another status: seen | accepted | progress | done | refused
node tools/reports.mjs --reply fb_… "text"       # the developer's reply, exactly as from /stats (the person reads it in their conversation, the report's Discord post copies it)
node tools/reports.mjs --reply fb_… --file <path>  # … from a UTF-8 text file (several lines); 2,000 characters at most, empty or longer: refused
node tools/reports.mjs --reply fb_… "text" --to done --dry  # --to: the status too, right after the reply; --dry: prints the request without sending it
```

Also `--limit=N` (200 at most) and `--url=<Worker>` (or `TU_WORKER_URL`;
default `https://test2.kurzmathis4.workers.dev`). Node 18 or later, no
dependency. The key is never printed, not even partly (errors included), and
only travels over HTTPS (plain `http://` only to this computer, for tests).

**Detailed logs** (`--journal fb_…`): with the *Detailed log* setting on (apps
and website, off by default), a report or a reply carries the last 400 lines
of that log (`journal`, one line each, 64 KB at most). The Worker removes
tokens, signatures and authorization headers again, keeps the last three of a
conversation under their own key (`fblog_<report>`, 60 days, never read by the
list, never posted to Discord: the post only says how many lines came) and
returns them with `?id=` only (`journals`: message number, date, lines,
text). `--id` lists them; `--journal` writes each one as
`report-photos/fb_…/journal-msgNN.txt`, to search or read whole.
`node tools/journal-check.mjs` checks the Worker side and the wiring of the
apps and the site.

**Screenshots** (`--photos fb_…`): the tool reads the report's conversation
(`id`), then asks for each picture by its number (`view=photo`) and saves it
to `report-photos/fb_…/` at the root of this repository, wherever the tool
is run from (ignored by git; `--out=<folder>` for another one), named after
the message and the number (`msg00-user-photo0.jpg`: the report itself,
`msg03-dev-photo5.png`: the developer's reply #3), then prints
the paths it wrote. Only JPEG, PNG and WebP images are written, checked from
their first bytes on both sides: the Worker refuses anything else (`415`) and
the tool checks again; a picture that's missing or refused is listed, the
others are still saved (exit code 2). One D1 read per picture.

**The to-do list** (`--todo`): the Discord bot keeps a copy of its to-do
channel in the Worker (its memory, key `todo_mirror`) — only the cards it
posted there (*Add to to-do*, *Add conversation to to-do*, `/todo`), open and done. It reads the channel
again (its last 500 messages) a few seconds after an add, a **Done** or a
**Reopen** (once for a burst of clicks), when it connects and every 15
minutes — so cards deleted or edited by hand follow —, and only writes the
copy when something changed (and once after a restart): one D1 write per
change, no read. `--todo` reads it through the same route and key
(`?view=todo`): for each item its type (to-do, suggestion or conversation),
open or done, date (for a suggestion, the quoted message's; for a conversation,
its first message's), author (for a conversation, everyone in it), who added
it, text (a conversation's transcript), number of attachments, the card's
Discord link and the original message's (for a conversation, its first and
last messages', and how many messages). All open items (300 at most) and the
50 latest done ones, texts cut at 1,500 characters (4,000 for a conversation);
but the copy holds 400,000 characters at
most (20,000 for the rest of the bot's memory), so a long list first gets
shorter texts (down to 80 characters), then leaves its oldest items out, done
ones first — counted in `omitted`, and the tool says so (`partial`: more than
500 messages in the channel). The date at the top is the copy's last change. A
card deleted in Discord leaves the copy at the next read.

**To-do attachments** (`--files <id>`, or `--files all`): the files stay on
Discord. For the 40 latest open cards that have some, the bot reads the
original message (a conversation's messages, in one request) and copies each
attachment's name, size, type, picture size and link (`cdn.discordapp.com` or
`media.discordapp.net`). Discord signs those
links for about 24 hours, so the bot reads the message again when less than 6
hours are left (15 messages at most per read of the channel; a message it
can't read — deleted, or in a channel the bot can't see — is retried every 30
minutes and noted once in its log). The Worker only passes links of that form,
30 per card at most. `--todo` shows each card's id and its attachments; the
tool then downloads them straight from Discord, without the key, to
`report-photos/todo-<id>/` (`--out=<folder>` for another one), named `file1.png`,
`file2.mov`… (extension from a closed list, `.bin` otherwise: nothing the user
wrote becomes a file name), 25 MB per file and 200 MB per run at most. An
expired link is refused before any request.

**Marking things done** (`--done`, `--reopen`, `--status … --to …`, which
can go together): every key or id is checked before any request (unknown
formats are refused, and so is the same card in both `--done` and
`--reopen`), then the tool prints what changed, report by report and card by
card.
- A **report** (`fb_…`) changes status at once, exactly as from `/stats`:
  the person sees it in the app or on the website, duplicates merged into it
  follow, and its Discord post gets `📌 Status: … (from the developer's
  tool)` — the bot sets the post's tag and, for *Done*, asks where the fix
  will ship (the person is told when it's live) — like after `/stats`.
  Already in that status: nothing changes. The tool shows the status before
  and after.
- A **to-do card** (an id from `--todo`): the Worker doesn't talk to
  Discord. It keeps the request in the bot's memory (`todo_actions`: one per
  card — the latest wins —, the 100 latest), and the bot applies it within 2
  minutes exactly like the card's **Done** / **Reopen** / **In test build**
  button (`--test`; reports have no such status, use `--status … --to
  progress`) / **Won't do** button (`--wontdo`, for a duplicate or a refusal;
  a report: `--status … --to refused`), then the `--todo` copy follows. *In
  test build* and *Won't do* requests carry no `done` field: a bot older
  than them leaves them waiting instead of reopening the card. The tool says what the copy knows of each card
  (text, open or done) and how many requests are waiting — and warns when
  one has been waiting for more than 10 minutes (bot stopped or not up to
  date?). A card the bot can't find in the to-do channel is dropped, noted
  once in its log.

The tool can't reply to anyone, delete or merge anything: the route doesn't
take it. With a Worker from before this (no `POST`), it says so plainly.

The route itself, `GET /api/admin/reports` with `Authorization: Bearer <key>`:

| Parameter | Values |
|---|---|
| `id` | One report (`fb_…`) with its whole conversation; the other parameters are ignored |
| `kind` | `bug`, `idea` (Discord suggestions included), `suggestion`, `other`, `all` (default) |
| `status` | `open` (default: not done, declined or merged), `all`, or one status: `new`, `seen`, `accepted`, `progress`, `done`, `refused` |
| `platform` | `ios`, `web`, `tvos`, `android`, `discord`, `all` (default) |
| `since` | ISO date or duration (`30m`, `24h`, `7d`, `2w`): reports created, answered or changed since then |
| `limit` | 50 by default, 200 at most: newest reports first, `more: true` when others are left |
| `view` | `reports` (default), `todo`: the bot's to-do list instead — `{ at, items, omitted?, partial? }`, the other parameters are ignored —, or `photo` with `id` and `n` |
| `n` | With `view=photo`: the number of a screenshot (`photoNumbers` of a message, 0 to 999). The picture itself, as a download (`Content-Disposition: attachment`, `Cache-Control: no-store`, `nosniff`, a CSP that runs nothing), only if its bytes are a JPEG, PNG or WebP image — the type noted when it was sent isn't trusted (`415` otherwise); `404` when there's no such picture. One D1 read |

Each report comes with its key, kind, platform, app version and build,
creation and last-activity dates, status, title, message, conversation (who —
user or developer —, text, date; in a list the last 5 messages, cut at 600
characters, all of them with `id`), votes for a suggestion, the number of
screenshots and, for each message, their numbers (`photoNumbers`; the
pictures themselves only one at a time with `view=photo`), the technical info shown before sending
(device, system, browser, page without its query string…), the attached
error log and the name the person signed with, if any (`name`; `nameSource`
is `twitch` for the account they were logged in with, `pseudo` for a nickname
typed in — neither is checked). Never: the contact (e-mail, Discord account), install ID, IP
address, token or its hash, Discord links (only the to-do list has some: its
cards and the messages they quote, which open only for the server's members).

`POST /api/admin/reports`, same key, JSON body — the only three changes:

| Body | What it does |
|---|---|
| `{ "action": "reply", "key": "fb_…", "message": "…", "status": "done" }` | The reply of `/stats` (above): added to the conversation, copied to the report's Discord post (*from the developer's tool*), delivered by the bot to whoever wrote from Discord. Text only, cleaned like `/stats`, 2,000 characters at most (longer: `400`, never cut). `status` is optional: set right after the reply, like the `status` action. Answers `{ ok, key, replied, n, status, previous, unchanged, kind, suggestion, title, dups }` (`statusError` if the reply went out but the status didn't change); `404` for an unknown report |
| `{ "action": "status", "key": "fb_…", "status": "done" }` | `done`, `refused`, `accepted`, `progress` or `seen` (not `new`): the status change of `/stats` (above). Answers `{ ok, key, status, previous, unchanged, kind, suggestion, title, dups }`; `404` for an unknown report. One D1 read before the change |
| `{ "action": "todo", "ids": ["<card id>", …], "done": true }` | 1 to 100 card ids (digits), `done: false` to reopen: queued for the bot (one D1 write, in place: a request arriving meanwhile, or one the bot is removing, is never lost). Answers `{ ok, done, cards: [{ id, known, wasDone, type, text }], mirrorAt, pending, oldest }` — what the bot's copy says of each card (one D1 read) and how many requests are waiting |

Any other action (delete, merge…) gets `400`.

The key is checked in constant time; a wrong one gets `401`, and after 10
wrong keys within an hour from one address (a `/64` in IPv6), that address
gets `429` until the hour is over. Besides those three changes it opens
nothing — no deletion, merge or picture, not the other `/stats` tools — and neither
a Twitch token nor the bot's secret opens this route. Everything goes to the
admin log, from *feedback key* (in `/stats`): `reports.read` (filters and number of
reports, nothing personal), `todo.read` for the to-do list (number of
items), `reports.photo` for a screenshot (the report and the number),
`report.reply` for a reply (the report and the start of the text), `report.status` for a status (the report and its new status), `todo.done` /
`todo.reopen` for cards (their ids). One D1 query per read, stopped at
`limit`; votes are only counted for the suggestions returned. Outside this
route, only the bot reads its copy of the to-do list and its requests (with
its own secret, `FEEDBACK_BOT_SECRET`). To revoke the key, delete or change
the secret.

### Locally
```bash
cd public
python3 -m http.server 8080
# then open http://localhost:8080
```
Twitch login only works at the address set in `REDIRECT_URI`.

### Self-hosting with Docker

The website and the Worker run together in one container, with a local D1
database (SQLite) for backups, usage count and announcements. No Cloudflare
account needed.

Only [`docker-compose.yml`](docker-compose.yml) is needed, no clone: put it in
a folder and run

```bash
docker compose up -d
# then open http://localhost:8787
```

To update:

```bash
docker compose pull && docker compose up -d
```

The image (`ghcr.io/twitchunblock/twitchunblock-web`, amd64 and arm64) is built by
GitHub Actions on every update of `main`: nothing to compile on your side.
From a clone, you can build it yourself with `build: .` instead of `image:`.

Older `docker-compose.yml` files built the image locally: download the new one
once, then update as above.

The image moved on 22 December 2026: in an older `docker-compose.yml`, replace
`ghcr.io/mxfia19/twitchunblock-web` with `ghcr.io/twitchunblock/twitchunblock-web`,
then update as above. The old name no longer gets updates.

Settings (in `docker-compose.yml`):

| Variable | What it does |
|---|---|
| `PUBLIC_URL` | Public address of your instance, without a trailing `/` (default `http://localhost:8787`). The `/stats` page of your instance counts the visitors of your site whether they open it at this address or another one (local network…). |
| `TWITCH_CLIENT_ID` | Optional. To log in with Twitch, create an app on [dev.twitch.tv/console](https://dev.twitch.tv/console) with `PUBLIC_URL/` as the redirect URL, and paste its Client ID. Its tokens are also the ones the developer tools accept. |
| `ADMIN_TWITCH_IDS` | Optional. Your Twitch user ID(s), comma-separated, for the developer tools on `/stats`. Empty: nobody gets them (`/stats` says so once you're logged in). |
| `TRUST_PROXY` | Optional. Set it to `1` only if the container sits behind your own reverse proxy (Caddy, nginx…) that appends the visitor's address to `X-Forwarded-For`: rate limits then count the last address of that header. Default (empty): the address of the connection itself, and any address a client claims (`X-Forwarded-For`, `CF-Connecting-IP`) is ignored — behind a proxy without this setting, all visitors share the proxy's limits. |
| `ALLOWED_ORIGINS` | Optional. Websites allowed to play video through your instance from a browser (`/api/proxy`), comma-separated; `*` inside a name stands for any part of it (`https://preview-*.example.com`). Empty: your own site (`PUBLIC_URL`, or whatever address you open it with) and the official website, which can use your instance as its *Personal Worker*; `*`: anyone. Other websites get a `403`, as on the [video relay](#video-relay-on-your-own-server-vps); apps and players that send no `Origin` (iOS, Android, VLC) aren't affected. |
| `SITE_DEFAULTS` | Optional. Default settings for your visitors, as a JSON object with the same names as the site's backup file (Settings → Backup), for example `{"lang":"en","homeList":true,"vodProgress":false,"showRecent":false,"fsChat":"left-bottom","qualityPref":"1080","shareUsage":false}`. Each value is checked like an imported backup (a wrong name or value is ignored), and applies to the settings a browser has never saved: the site saves them on the first visit, so a visitor keeps those values afterwards, and can still change them in Settings. Also accepts `"tour": false`: first-time visitors skip the guided tour (they can still open it from Settings, “Replay the tutorial”). Not valid JSON, or not an object: ignored, with a line in the container's log. |

Live notifications work too: the container runs the scheduled check itself,
every minute, through an internal route guarded by a random secret drawn at
each start (nobody else can trigger it). The front server fires it (no extra
process), and while no channel is followed for notifications the check is a
single database read: no write, no outside request.

Only the website and `/api` are reachable on the published port: `wrangler dev`
listens inside the container, behind a small front server
(`docker/front.mjs`), so its local tools under `/cdn-cgi/` — the scheduled
trigger, the D1 database explorer — can't be reached from outside. The
wrangler version is pinned in the `Dockerfile`.

The [channel points relay](#how-it-works) (`POST /api/spade`) is there too,
the same `worker.js` behind the same front server: *minute-watched* events
sent to your instance leave from your server's address. Its limit (20 a
minute) counts each address like the other limits: behind your own reverse
proxy, set `TRUST_PROXY`, or every viewer shares the proxy's.

The image has a health check (`docker ps` shows `healthy`): `/api/ping` for
the website, `/health` for the relay. Both `docker-compose.yml` files set
`init: true`, so a small init process forwards `docker stop` and cleans up
finished processes.

**Security.** The image is based on Debian 13 (`node:22-trixie-slim`) and only
runs Node: npm, corepack and yarn are removed once wrangler is installed, so
image scanners (Trivy, Grype) no longer report their dependencies. Both
`docker-compose.yml` files also set `no-new-privileges` and drop every Linux
capability (`cap_drop: ALL`); nothing in the container needs one (it runs as
the unprivileged `node` user, on ports above 1024). With an older compose
file, download the new one once to get these two settings. Every new image is
started by GitHub Actions with these settings, and the build fails if the
website, `/api/ping` or the relay's `/health` doesn't answer.

**Resource use.** With nobody watching, the container makes no outside
requests (with live notifications on: one Twitch request every 2 minutes per
100 followed channels). Memory sits around half a gigabyte, mostly
`wrangler dev` (Node) and its two `workerd` processes — the Worker, and
wrangler's own proxy in front of it. Video goes through the container: a VOD
costs about 1.5–3.5 GB per hour, received and sent again; a live stream only
its playlists, unless the browser can't reach Twitch's CDN (see
[Video relay](#video-relay-on-your-own-server-vps)). `docker stats` shows
network totals since the container started, not a rate: compare two readings
a few minutes apart. Once an hour, if anything was served, the log sums it up —
requests, video, MB sent, and how many addresses on the local network and on
the Internet, none written down (`docker logs twitchunblock | grep trafic`;
behind your own reverse proxy, only with `TRUST_PROXY`). Logs are capped at
3 × 10 MB (`logging` in `docker-compose.yml`).

Data lives in the `twitchunblock-data` volume. Watching lives, VODs and clips,
the chat (read-only without login), categories and device follows all work
out of the box; logging in needs your own Twitch app (see above). The iOS app
keeps using the official backend.

---

## Credits

Made by [MXFia19](https://github.com/MXFia19).

Thanks to [hls.js](https://github.com/video-dev/hls.js), [BetterTTV](https://betterttv.com), [FrankerFaceZ](https://www.frankerfacez.com), [7TV](https://7tv.app), [recent-messages](https://recent-messages.robotty.de), [Lucide](https://lucide.dev) for the icons and [Inter](https://rsms.me/inter/) for the font.

Traditional Chinese translation by [trend0522](https://github.com/trend0522), Arabic by [ipapplus](https://github.com/ipapplus).

Hover thumbnails (VOD progress bar and cards) by [CreepsoOff](https://github.com/CreepsoOff).

Independent project, not affiliated with Twitch.
