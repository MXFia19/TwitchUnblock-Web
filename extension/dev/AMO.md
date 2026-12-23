# Publishing on addons.mozilla.org (AMO)

TwitchUnblock Connect is listed on addons.mozilla.org:
<https://addons.mozilla.org/firefox/addon/twitchunblock-connect/>. Firefox installs it
permanently from there and updates it automatically.

**New versions are submitted by the CI.** On every push to `main` that touches
`extension/`, the *Extension* workflow's **Publish on AMO** job (`dev/amo-publish.mjs`)
sends the version of `manifest.json` to AMO if it isn't there yet (awaiting review
included): the Firefox package, the source code zip, the version's
[release notes](#release-notes) and the [notes for reviewers](#notes-for-reviewers). Mozilla
then reviews it, and Firefox offers it to users by itself once approved. The job needs the
repository secrets `AMO_JWT_ISSUER` and `AMO_JWT_SECRET` (Developer Hub → **Tools → Manage
API Keys**). Add a version's release notes below before it reaches `main`: without them,
the job stops before sending anything (`node extension/dev/amo-publish.mjs --check` tells,
and the workflow runs it on every push).

The rest of this page is the manual way (first submission, or when the job can't run). It
follows Mozilla's
[Submitting an add-on](https://extensionworkshop.com/documentation/publish/submitting-an-add-on/)
guide: Developer Hub → **Submit a New Add-on** → **On this site**.

## Files

- **Add-on:** the Firefox package — the contents of `extension-firefox/` (built by
  `node extension/dev/build-firefox.mjs`), `manifest.json` at the root of the zip. The
  release's `twitchunblock-connect-firefox.zip` is the same package.
- **Source code** (asked on the page after the upload): a zip of the repository's `extension/` folder,
  with [BUILD.md](BUILD.md) at its root. It is needed because `build-firefox.mjs` generates
  the Firefox manifest; every JavaScript file is shipped as written.

Each new version on AMO must have a higher version number than the previous one and comes
with its own source code zip. Upload it from the add-on's page in the Developer Hub
(**Upload New Version**), not as a new add-on.

## Upload

- **Compatible platforms:** Firefox (desktop) only. Firefox for Android has not been tried.
- **Do you need to submit source code?** (the page after the upload, before **Describe
  Add-on**) Yes → the source code zip. If it was skipped, add it after submitting, see
  [After submitting](#after-submitting).

## Describe Add-on

**Name:** TwitchUnblock Connect

**Add-on URL:** `twitchunblock-connect`

**Summary** (250 characters at most):

> Lets the TwitchUnblock website use your Twitch session in this browser: channel points and
> chests, drops, predictions, polls, raids, rewards, follows, clips and lives in 1440p+.
> Your session never leaves the extension.

**Description:**

> TwitchUnblock Connect links the TwitchUnblock website (https://twitchunblock-web.pages.dev),
> a lightweight way to watch Twitch, with your Twitch account in this browser.
>
> With it, the website can:
> • show your channel points and claim bonus chests automatically (optional);
> • count your watch time for channel points, watch streaks and drops;
> • show your drops and claim them;
> • let you bet on predictions, vote in polls, join raids and redeem channel rewards — always
> with a real click on the website;
> • follow channels and clip the live with your account (a real click each time);
> • show all your drops campaigns on one page, and your points, chests, predictions and
> drops live;
> • play lives in higher qualities (1440p and above) when the streamer offers them, with the
> usual ad-free source during Twitch ad breaks.
>
> How it works
> You stay logged in on twitch.tv as usual. The extension uses that session for a closed list
> of actions asked by the website, and talks only to Twitch. Your session, cookies and tokens
> never leave the extension: the website only gets the results, such as your points balance.
>
> Privacy
> • Data goes only to Twitch, the way twitch.tv itself sends it: your session with each
> request, the actions you take, and a watch-presence event while you watch.
> • Nothing is sent to the developer: no server, no analytics, no ads.
> • In the extension's window, you can turn off the connection to the website, automatic
> claims, or bets, votes and rewards at any time.
>
> Open source (MIT): https://github.com/TwitchUnblock/TwitchUnblock-Web/tree/main/extension
>
> TwitchUnblock and this extension are not affiliated with or endorsed by Twitch.

- **This add-on is experimental:** no.
- **Requires payment, non-free services or software, or additional hardware:** no.
- **Firefox categories:** Photos, Music & Videos; Social & Communication.
- **Support email:** the developer's.
- **Support website:** https://github.com/TwitchUnblock/TwitchUnblock-Web/issues
- **License:** MIT License (see [LICENSE](../LICENSE)).
- **This add-on has a privacy policy:** yes → paste [PRIVACY.md](../PRIVACY.md).
- **Homepage** (in the listing's details, once submitted): https://twitchunblock-web.pages.dev
  (https://twitchunblock.vercel.app until 21 November 2026: change it by hand on AMO)

## Notes for Reviewers

> What it does: a bridge between https://twitchunblock-web.pages.dev (my website, a Twitch
> viewer) and the user's Twitch session in this browser. The website talks to a content
> script (top frame, website origin only); the background checks sender, origin, frame and
> arguments, and only performs a closed list of operations (PROTOCOL.md). No generic
> relay, no externally_connectable, no web_accessible_resources, no remote code, no
> analytics.
>
> Account events: while a website tab asks, one WebSocket to wss://hermes.twitch.tv
> (Twitch's own), subscribed only to the account's points, predictions and drops topics;
> the page gets numbers and ids. Closed 90 s after the last request.
>
> Data: requests go only to Twitch, with the existing session (auth-token cookie, read on
> each use, never copied or given to the page). Nothing goes to the developer. Declared
> data collection: authenticationInfo and websiteActivity, only sent to Twitch. Privacy
> policy: PRIVACY.md.
>
> Permissions:
> - cookies: read the Twitch session;
> - storage: settings (local) and session state (storage.session);
> - scripting: mutations need a Client-Integrity token; a www.twitch.tv tab (an open one,
>   or an inactive, muted one opened and closed for it) makes Twitch's own POST
>   https://gql.twitch.tv/integrity via executeScript (world MAIN, a function bundled in
>   background.js). No "tabs". With "Open twitch.tv on TwitchUnblock" on (off by default),
>   registerContentScripts adds redirect.js (channel/VOD/clip pages go to the website);
> - proxy (optional, 0.6.0): "My proxy", HTTP proxies the user adds in the popup. Only
>   while the website plays a live through one, the live's anonymous token, usher and
>   playlist requests go through it (proxy.onRequest: the extension's own requests only);
> - webRequest + webRequestAuthProvider: onAuthRequired gives that proxy its credentials
>   (isProxy, same host and port), once per request. Nothing else is intercepted;
> - hosts: *.twitch.tv; static.twitchcdn.net (watch statistics address); usher.ttvnw.net,
>   *.playlist.ttvnw.net (live playlists: drops, 1440p, proxies); *.hls.ttvnw.net (HEAD on
>   segments, drops); the website's origin (content script).
>
> Spending points (bets, votes, rewards), following, clips and the chat badge need a real
> click on the website (navigator.userActivation); spending also needs the website's
> confirmation and can be turned off in the popup.
>
> How to test: log in on https://www.twitch.tv in Firefox, then open
> https://twitchunblock-web.pages.dev and a live channel: the channel points button shows
> the balance read by the extension. Any free Twitch account works.
>
> Source code: the Firefox package is built from the Chrome folder by
> extension/dev/build-firefox.mjs (only manifest.json is rewritten, other files copied
> unchanged, without dev/ and tests/). The source package (BUILD.md at its root) is
> attached. Build: Node.js 22+, no npm dependencies: node extension/dev/build-firefox.mjs.
> Tests: node extension/tests/run.mjs.

Never put the developer's own Twitch login in these notes. If reviewers ask for an account,
create a dedicated test account for them.

## After submitting

After **Submit Version**: Developer Hub → **My Add-ons** → TwitchUnblock Connect →
**Manage Status & Versions** → open the version. Fill in **Release notes** and, if the source
code was not given during the submission, add it at the bottom (next to **Source code**,
**Browse**), then **Save changes**.

**Next versions by hand** (when the CI job can't run): Developer Hub → TwitchUnblock
Connect → **Upload New Version** (the Firefox zip of the release), then the source zip, the
version's release notes and the notes for reviewers.

## Release notes

One per version, under a `### <version>` heading, as a quote. The CI sends the one that
matches `manifest.json` (paragraphs joined, in English).

### 0.7.4

> Channel points: from the TwitchUnblock website you can now use two of Twitch's own
> rewards, "Highlight My Message" and "Send a Message in Sub-Only Mode", when the channel
> has them on — the message you write is sent to the channel's chat by Twitch, with the
> channel's price. Like the other rewards, only after a real click and with the "Bets,
> votes and rewards" setting on. No new permission. Arabic: two messages reworded.

### 0.7.3

> Live channels for you: the TwitchUnblock website can show, under your followed channels,
> the live channels Twitch recommends to your account (the list of twitch.tv's "Live
> channels" column), read from Twitch with your session. Read-only: nothing changes on
> your account, and no new permission.

### 0.7.2

> The extension's window is now also available in Arabic, following the browser's language.
> Nothing else changes.

### 0.7.1

> The TwitchUnblock website now also has its own address, https://twitchunblock.tech (the
> old address, https://twitchunblock-web.pages.dev, keeps working). This version lets the
> extension work on both. The browser may ask to allow the new address: it is the same
> website. Nothing else changes.

### 0.7.0

> Twitch Recap: the TwitchUnblock website can show your yearly Twitch Recap (hours watched,
> days, your most watched channels with their hours, categories, emotes, chat messages,
> gifted subs, hype trains, clips, and your streamer recap if you stream), read from Twitch
> with your session like the twitch.tv recap page. Read-only: nothing changes on your
> account, and no new permission. Each December, the new year is found on its own.

### 0.6.0

> My proxy, like in the TwitchUnblock apps: add up to 5 HTTP proxies of your own in the
> extension's window (address, optional username and password; Test button), and the
> TwitchUnblock website can play a live through them: the live's token and playlists go
> through your proxy, the video itself stays direct. Under Firefox, the first proxy you add
> asks for the "proxy" permission (optional: nothing to accept if you don't use it). Your
> proxies stay in the extension: the website only learns their numbers. Under Chrome, the
> proxy setting is browser-wide, so while a live plays through a proxy, the same Twitch
> live addresses opened elsewhere in Chrome go through it too; Firefox only sends the
> extension's own requests through it. New permissions: "proxy" (optional under Firefox),
> "webRequest" and "webRequestAuthProvider" (only to give your proxy its username and
> password when it asks).

### 0.5.1

> Fixes. A bet, vote or follow refused because too many requests were already on their
> way no longer asks you for a new click. The popup no longer offers "Open twitch.tv" when
> the session check failed for a network reason (signing in again would not change it).
> After you switch Twitch accounts, the site no longer sees the previous one for a few
> seconds, and a raid answer given for one account is no longer reused for another. Two
> tabs opening at once no longer leave a second events connection running. A failed read
> of a channel's points name and icon is tried again instead of being kept for 10 minutes.
> The bonus chest is now claimed automatically only for the channel you're watching on the
> website, as the help says (before: for any channel, as soon as a page of the site was
> open). Drops: a claim Twitch refuses now counts as a failure, a claimed drop is
> remembered for every tab of the same account, and automatic chest and drop claims no
> longer get in each other's way. Two settings changed quickly in the popup are both
> saved. "Open twitch.tv on TwitchUnblock" recognises the website only by its exact
> address, and sends a link to the website as a clip only when it really is one. No new
> permission.

### 0.5.0

> Chat identity from the TwitchUnblock website: pick the badge shown next to your name in
> chat, the global one (Prime Gaming, Turbo, an event…) and, for the channel you're
> watching, that channel's own (subscription, bits…). It changes on Twitch too. Like
> following, it takes a real click. No new permission.

### 0.4.2

> The TwitchUnblock website moved to https://twitchunblock-web.pages.dev (its old address,
> twitchunblock.vercel.app, is offline): the extension now works there, and "Open twitch.tv
> on TwitchUnblock" opens it. Your browser may ask you once to allow access to the new
> address. Nothing else changes.

### 0.4.1

> Fix: with "Open twitch.tv on TwitchUnblock" on, the Twitch tab the extension opens to get
> its integrity token was sent to the website too, so chests, bets, votes, rewards and
> drops failed. That tab now stays on Twitch.

### 0.4.0

> New option, off by default: open twitch.tv on TwitchUnblock. Channel, VOD, clip and
> category pages of twitch.tv then open on the website; sign-in, settings and other Twitch
> pages stay on Twitch, and ?tu=0 in the address keeps any page there. No new permission.

### 0.3.0

> Follow or unfollow a channel and clip the live from the TwitchUnblock website, a Drops
> page with all your campaigns, your points, chests, predictions and drops live, ad-free
> lives through your account when you're subscribed (or have Turbo), and your account's
> stream as a last resort when no other source answers. Drops whose game account isn't
> linked now show a link instead of Claim. Spending points now takes one real click per
> spend. One permission less: "tabs" is no longer requested, and the package no longer
> includes the website's test preview.

### 0.2.0

> First version on addons.mozilla.org: channel points and bonus chests, watch streaks,
> drops, predictions, polls, raids and channel rewards for the TwitchUnblock website, plus
> higher qualities (1440p and above).
