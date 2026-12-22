<div align="center">

<img src="https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock/master/assets/icons/previews/Purple.png" width="112" alt="TwitchUnblock icon">

# TwitchUnblock — Web

**Twitch lives and VODs in your browser: no subscription, nothing to install, and the real chat.**

<a href="https://twitchunblock-web.pages.dev"><img src="https://img.shields.io/badge/Open%20the%20website-twitchunblock--web.pages.dev-9146ff?style=for-the-badge" alt="Open the website"></a>

[![Discord](https://img.shields.io/badge/Discord-join%20the%20community-5865F2?logo=discord&logoColor=white)](https://discord.gg/cEsMRdxsVq)
[![Firefox Add-ons](https://img.shields.io/badge/extension-Firefox%20Add--ons-FF7139?logo=firefoxbrowser&logoColor=white)](https://addons.mozilla.org/firefox/addon/twitchunblock-connect/)
[![Self-host with Docker](https://img.shields.io/badge/self--host-Docker-2496ED?logo=docker&logoColor=white)](#self-hosting-with-docker)

[iPhone & iPad app](https://github.com/TwitchUnblock/TwitchUnblock) · [Android](https://github.com/TwitchUnblock/TwitchUnblock-Android) · [Full documentation](DOCUMENTATION.md) · [Discord](https://discord.gg/cEsMRdxsVq)

</div>

> [!NOTE]
> **New address since 21 November 2026:** twitchunblock-web.pages.dev (twitchunblock.vercel.app is paused by Vercel).
> **Vibe-coded project:** built with AI coding assistants, prompted, reviewed and tested by a human.
> Bug reports on Discord help a lot.

## Features

#### 📺 Player
- **Lives from the source you pick:** the Moldova relay (test) or official Twitch, a few seconds behind live. Channel ad breaks are explained, and the sound comes back after them; during a break, the live keeps going on your other source, or in 360p through Twitch’s preview stream.
- **Rewind a live**, pick the quality (Source, including 1440p on VODs, or 1440p and up on lives with the extension), change the speed, skip ±10 s, and use theatre mode, picture in picture or the mini player.
- **VODs** resume where you left off, with chapters, muted parts, preview thumbnails and the real time of day. Download a whole VOD or a part of it.
- **Multi-live:** up to four lives and VODs side by side, with the chat of the one you hear.

#### 💬 Chat
- **Straight from Twitch IRC:** Twitch, BTTV, FFZ and 7TV emotes, badges, recent messages, an emote picker and favorites.
- **Pinned messages, predictions, hype trains, the drops card and bot commands.** On VODs, the chat replays in sync.
- Highlights, filters, hidden emotes, and the chat of offline channels.
- **Who's in the chat**, and tools for moderators: delete a message, timeout, ban.

#### 🧭 Browse
- **Top streams without logging in**, your followed channels once logged in (by viewers or the ones you watch most), categories filtered by language or tag, search (even while watching), schedules and clips.
- Pin streamers, hide channels, categories or tags, and preview a card by hovering it.
- **Live channels for you** under your followed channels, and what a channel's viewers also watch, like Twitch's left column.
- **Twitch-style links:** replace `twitch.tv` with the site's address, as in `/xqc`, `/xqc/clips` or `/videos/…`.

#### ⚙️ And also
- **Live notifications**, even with the site closed. History, progress and settings are synced with your Twitch account.
- Themes, keyboard shortcuts, 7 languages, and you can **install it as an app** (PWA).

**Everything, in detail:** [DOCUMENTATION.md](DOCUMENTATION.md#features) · **every setting:** [Settings reference](DOCUMENTATION.md#settings-reference)

## TwitchUnblock Connect

A website can't use your twitch.tv session. This small browser extension lets the site use it, and the session never leaves the extension. It adds **channel points and bonus chests, drops, predictions, polls, raids, follows, clips, your chat badge, 1440p and ad-free lives with your sub, your yearly Twitch Recap, live channels picked for your account**.

**[Firefox Add-ons](https://addons.mozilla.org/firefox/addon/twitchunblock-connect/)** · **[Chrome, Edge, Brave](https://github.com/TwitchUnblock/TwitchUnblock-Web/releases/latest)** (zip) · [install guide](extension/INSTALL.md) · [more about it](extension/README.md)

## LG TV (webOS)

An app made for the remote, on webOS 6 or newer. It has your followed lives, search, categories, a full-screen player with the chat, and sign-in with a code. Install it from the Homebrew Channel with this source, or in Developer Mode ([steps](DOCUMENTATION.md#lg-tv-webos)):

```
https://raw.githubusercontent.com/TwitchUnblock/TwitchUnblock-Web/webos-repo/apps.json
```

## Self-hosting with Docker

The website and the Worker run in one container, with a local database, so you don't need a Cloudflare account. Put [`docker-compose.yml`](docker-compose.yml) in a folder, then:

```bash
docker compose up -d                          # then open http://localhost:8787
docker compose pull && docker compose up -d   # to update
```

> **The image moved** on 22 December 2026: if your `docker-compose.yml` still says `ghcr.io/mxfia19/twitchunblock-web`, change it to `ghcr.io/twitchunblock/twitchunblock-web`, then update as above. The old name no longer gets updates.

Settings and Twitch login are covered in [DOCUMENTATION.md](DOCUMENTATION.md#self-hosting-with-docker).

## Documentation

| Topic | What's inside |
|---|---|
| [Settings reference](DOCUMENTATION.md#settings-reference) | Every setting of the website, the LG TV app and the extension: where it is, its default, what it does |
| [How it works](DOCUMENTATION.md#how-it-works) | The website, the Worker, the relays, and security |
| [Configuration](DOCUMENTATION.md#configuration) | Worker, relay and Twitch app addresses (`api.js`) |
| [Deployment](DOCUMENTATION.md#deployment) | Cloudflare Pages and Worker, fallback Worker, daily quota reserve, database backup |
| [Video relay](DOCUMENTATION.md#video-relay-on-your-own-server-vps) | The video relay on your own server (VPS) |
| [Discord bot](DOCUMENTATION.md#discord-bot-feedback-alerts-releases) | Feedback, alerts, releases, to-do list, announcements of what ships, an assistant that answers questions from the docs |
| [Reading reports](DOCUMENTATION.md#reading-reports-from-your-computer) | Bug reports and ideas from your computer |
| [Usage count](DOCUMENTATION.md#usage-count) | What is counted, and how |
| [Repository layout](DOCUMENTATION.md#repository-layout) | Where everything is |

## Credits

Made by [MXFia19](https://github.com/MXFia19). Thanks to [hls.js](https://github.com/video-dev/hls.js), [BetterTTV](https://betterttv.com), [FrankerFaceZ](https://www.frankerfacez.com), [7TV](https://7tv.app), [recent-messages](https://recent-messages.robotty.de), [Lucide](https://lucide.dev) (icons) and [Inter](https://rsms.me/inter/) (font).
Traditional Chinese translation by [trend0522](https://github.com/trend0522), Italian by [Domenico-lel](https://github.com/Domenico-lel), Arabic by [ipapplus](https://github.com/ipapplus); hover thumbnails by [CreepsoOff](https://github.com/CreepsoOff).

<sub>Independent project, not affiliated with Twitch.</sub>
