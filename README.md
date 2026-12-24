<div align="center">

<img src=".github/images/banner.webp" width="100%" alt="The TwitchUnblock logo over soft patches of blue, violet and pink">

# TwitchUnblock

**Twitch lives and VODs in your browser: no subscription, nothing to install, and the real chat.**

[![Open the website](https://shieldcn.dev/badge/Open%20the%20website-7c3aed.svg?size=lg&logo=lu:Play)](https://twitchunblock-web.pages.dev)

[![Discord](https://shieldcn.dev/discord/online-members/cEsMRdxsVq.svg?variant=secondary)](https://discord.gg/cEsMRdxsVq)
[![GitHub stars](https://shieldcn.dev/github/stars/TwitchUnblock/TwitchUnblock-Web.svg?variant=secondary)](https://github.com/TwitchUnblock/TwitchUnblock-Web/stargazers)
[![Contributors](https://shieldcn.dev/github/contributors/TwitchUnblock/TwitchUnblock-Web.svg?variant=secondary)](https://github.com/TwitchUnblock/TwitchUnblock-Web/graphs/contributors)
[![Last commit](https://shieldcn.dev/github/last-commit/TwitchUnblock/TwitchUnblock-Web.svg?variant=secondary)](https://github.com/TwitchUnblock/TwitchUnblock-Web/commits)
[![Firefox extension](https://shieldcn.dev/amo/v/twitchunblock-connect.svg?variant=secondary&label=extension)](https://addons.mozilla.org/firefox/addon/twitchunblock-connect/)

[iPhone and iPad](https://github.com/MXFia19/TwitchUnblock) · [Android](https://github.com/MXFia19/TwitchUnblock-Android) · [LG TV](#lg-tv-webos) · [Docker](#self-hosting-with-docker) · [Documentation](DOCUMENTATION.md)

<br>

<img src=".github/images/home.webp" width="100%" alt="The home page: followed channels on the left, a live in the center and the trending categories below">

</div>

> [!NOTE]
> **New address since 21 November 2026:** twitchunblock-web.pages.dev (twitchunblock.vercel.app is paused by Vercel).
> **Vibe-coded project:** built with AI coding assistants, prompted, reviewed and tested by humans.
> Bug reports on Discord help a lot.

## Features

<table>
  <tr>
    <td width="50%"><img src=".github/images/channel.webp" alt="A channel page: the live, the channel’s description and the chat"></td>
    <td width="50%"><img src=".github/images/multi-live.webp" alt="Four lives playing side by side"></td>
  </tr>
  <tr>
    <td align="center"><b>Channel page</b>, with the real chat</td>
    <td align="center"><b>Multi-live</b>, up to nine at once</td>
  </tr>
</table>

### Player
- **Lives from the source you pick:** the Moldova relay (test) or official Twitch, a few seconds behind live. Channel ad breaks are explained, and the sound comes back after them; during a break, the live keeps going on your other source, or in 360p through Twitch’s preview stream.
- **Rewind a live**, pick the quality (Source, including 1440p on VODs, or 1440p and up on lives with the extension), change the speed, skip ±10 s, and use theatre mode or picture in picture.
- **VODs** resume where you left off, with chapters, muted parts, preview thumbnails and the real time of day. Download a whole VOD or a part of it.
- **Multi-live:** up to nine lives and VODs side by side (four on a phone), with the chat of the one you hear.

### Chat
- **Straight from Twitch IRC:** Twitch, BTTV, FFZ and 7TV emotes, badges, recent messages, an emote picker and favorites.
- **Pinned messages, predictions, hype trains, the drops card and bot commands.** On VODs, the chat replays in sync.
- Highlights, filters, hidden emotes, and the chat of offline channels.
- **Who's in the chat**, and tools for moderators: delete a message, timeout, ban.

### Browse
- **Top streams without logging in**, your followed channels once logged in (by viewers or the ones you watch most), categories filtered by language or tag, search (even while watching), schedules and clips.
- Pin streamers and preview a card by hovering it.
- **Live channels for you** under your followed channels, and what a channel's viewers also watch, like Twitch's left column.
- **Twitch-style links:** replace `twitch.tv` with the site's address, as in `/xqc`, `/xqc/clips` or `/videos/…`.

### And also
- **Live notifications**, even with the site closed. History, progress and settings are synced with your Twitch account.
- Themes, keyboard shortcuts, 7 languages, and you can **install it as an app** (PWA).

**Everything, in detail:** [DOCUMENTATION.md](DOCUMENTATION.md#features) · **every setting:** [Settings reference](DOCUMENTATION.md#settings-reference)

## TwitchUnblock Connect

A website can't use your twitch.tv session. This small browser extension lets the site use it, and the session never leaves the extension. It adds **channel points and bonus chests, drops, predictions, polls, raids, follows, clips, your chat badge, 1440p and ad-free lives with your sub, your yearly Twitch Recap, live channels picked for your account**.

[![Firefox Add-ons](https://shieldcn.dev/badge/Firefox%20Add--ons-ff7139.svg?logo=firefoxbrowser)](https://addons.mozilla.org/firefox/addon/twitchunblock-connect/)
[![Chrome, Edge and Brave](https://shieldcn.dev/badge/Chrome%2C%20Edge%2C%20Brave-27272a.svg?logo=googlechrome)](https://github.com/MXFia19/TwitchUnblock-Web/releases/latest)

[Install guide](extension/INSTALL.md) · [More about it](extension/README.md)

## LG TV (webOS)

An app made for the remote, on webOS 6 or newer. It has your followed lives, search, categories, a full-screen player with the chat, and sign-in with a code. Install it from the Homebrew Channel with this source, or in Developer Mode ([steps](DOCUMENTATION.md#lg-tv-webos)):

```
https://raw.githubusercontent.com/MXFia19/TwitchUnblock-Web/webos-repo/apps.json
```

## Self-hosting with Docker

The website and the Worker run in one container, with a local database, so you don't need a Cloudflare account. Put [`docker-compose.yml`](docker-compose.yml) in a folder, then:

```bash
docker compose up -d                          # then open http://localhost:8787
docker compose pull && docker compose up -d   # to update
```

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

Made by [MXFia19](https://github.com/MXFia19) and [contributors](https://github.com/TwitchUnblock/TwitchUnblock-Web/graphs/contributors). Thanks to [hls.js](https://github.com/video-dev/hls.js), [BetterTTV](https://betterttv.com), [FrankerFaceZ](https://www.frankerfacez.com), [7TV](https://7tv.app), [recent-messages](https://recent-messages.robotty.de), [Keyline](https://keylineicons.com) and [Lucide](https://lucide.dev) (icons), [Allo](https://allo.joshpuckett.me) and [Inter](https://rsms.me/inter/) (fonts), and [shieldcn](https://shieldcn.dev) (badges).
Traditional Chinese translation by [trend0522](https://github.com/trend0522), Italian by [Domenico-lel](https://github.com/Domenico-lel), Arabic by [ipapplus](https://github.com/ipapplus); hover thumbnails by [CreepsoOff](https://github.com/CreepsoOff).

<sub>Independent project, not affiliated with Twitch.</sub>
