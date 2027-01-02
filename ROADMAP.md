# ShareMe — Product Roadmap

_Last updated: Jan 2, 2027_

## The promise

**Get any link from your phone to any screen. No app, no login, no typing,
nothing left behind.**

Links live on phones (WhatsApp, email, Drive, browser). The action happens on
a bigger screen. Typing a long URL with a TV remote, or signing into a
personal Google account on a stranger's laptop, are both bad options.
ShareMe is the bridge: the screen shows a QR code for a unique, expiring
session; the phone scans it, pastes a link, and the link appears only on
that screen.

ShareMe is built for everyone, not one user. It must work for a stranger in
10 seconds, on a screen they have never touched, with zero trust.

## Where it stands (v2, live Jan 1, 2027)

- Receiver (TV / unknown laptop): one screen, no scroll. QR + session code +
  10-minute countdown. Explanation steps back when a phone connects; when a
  link arrives it takes over the screen and the QR minimizes to a corner.
- Sender (phone): minimal page after scanning — paste, send, list of sent
  links with delete (deleting removes it from the screen live).
- Sessions: 128-bit random ID, 10-minute expiry with auto-rotation, links
  one-time by default (opening erases), "End & erase" wipes immediately.
- Only http/https links; bare domains normalized to https; rendering is
  injection-safe.
- Design: light Swiss signage — warm paper, ink, Swiss red. Sharp corners,
  mono labels, no gradients/glass (the generic "AI look" was rejected).
- Live at https://rutviz.github.io/shareme/ (repo: rutviz/shareme, public,
  master protected). TV pairing verified on a real TCL TV.

### Known open item

- **Firebase rules**: `database.rules.json` must be pasted into the Firebase
  console (project `linkshare-513e7`, Realtime Database → Rules). Until then
  the database is not fully locked to per-session access. This is a launch
  blocker for public promotion.

## Use cases

### Confirmed (founder's own)

1. **Watch** — YouTube/video link from phone to TV. Needs speed: one tap,
   ideally auto-open.
2. **Print / work** — Google Drive doc link from phone to an unknown laptop
   (office, library, hotel, friend's place) for printing, without signing
   into a personal account on that machine. Needs: link stays until printed,
   session survives printer delays, everything wipeable when leaving.

### The wider map, by person

- **Home viewer** — video to TV; guests send to the host's TV without the
  host's remote or accounts.
- **Worker / student** — doc to a shared laptop for printing; slides link to
  a meeting-room screen without dongle hunting.
- **Traveler** — content to a hotel TV; documents to a business-center PC;
  session dies when they leave the room.
- **Presenter / teacher** — link to classroom/projector screen; audience can
  send resource links *to* the screen.
- **Family** — send a photo/video link to a TV at a parent's place; no
  account setup for seniors.
- **Remote support** — "open this page" delivered to the screen of the person
  being helped, no spelling out URLs over the phone.

### Adjacent jobs the same bridge can do

- **Text bridge** — not just links: an address, Wi-Fi password, code snippet,
  typed on the phone, readable/copyable on screen.
- **Reverse bridge** — screen to phone: take a link you're viewing on a big
  screen away on your phone.
- **Queue** — multiple links/people lined up: movie-night playlist, print
  batch, classroom resources.
- **File drop** — an actual PDF/photo from phone to laptop, self-destructing
  after download. The endgame for the printing use case (skip Drive entirely).

## Why not the alternatives

- **Email/message yourself** — requires signing into your account on the
  unknown machine. That is exactly what printing use cases must avoid.
- **AirDrop / Nearby Share** — same ecosystem, same network, app/OS limits;
  useless on a library PC or hotel TV.
- **Chromecast / AirPlay** — needs compatible hardware on the same Wi-Fi and
  usually the host's setup; video-only thinking.
- **URL shorteners / typing** — long URLs, typos, no privacy, link persists.

ShareMe's edge: **any screen with a browser, no account, no app, no same
network, ephemeral by design.** Privacy is the brand.

## Design principles (public product)

1. **Receiver explains itself in 3 seconds.** A stranger must understand it
   without anyone standing next to them.
2. **Sender is one action.** Paste → send. Ideally it appears in the OS
   share sheet ("Share to ShareMe") from any app.
3. **Ephemeral by default.** Expiry, one-time links, wipe. Nothing left
   behind on screens you don't own.
4. **Works on bad browsers.** Old smart TVs, library PCs, locked-down
   machines. No install, ever.
5. **Abuse-proof.** Someone will try sending spam or shock links to a public
   screen. The receiver previews the domain first; auto-open is opt-in on
   the receiver, never default on unknown screens.
6. **One copy of the code, one canonical URL.** No duplicates to drift.

## Roadmap

### Tier 1 — Quick wins (small, high value)

- [ ] **One-tap clipboard paste** on sender: if a link is on the clipboard,
      offer it as one big button instead of paste-then-send.
- [ ] **Keep-until-deleted toggle** on sender: link survives opening (for
      printing twice, wrong printer, page ranges).
- [ ] **Session stays alive while a phone is connected** (printing takes
      longer than 10 minutes when printers misbehave).
- [ ] **Phone-side "erase everything"**: wipe the session remotely when
      walking away from an unknown laptop.
- [ ] **COPY button on receiver**: copy the link to that machine's clipboard.
- [ ] **Link preview**: title/favicon (e.g. YouTube thumbnail) so the card
      shows what it is, not just a domain.
- [ ] **Arrival ping**: subtle sound/flash when a link lands.

### Tier 2 — Doc / print mode + watch mode

- [ ] **Multi-link queue with checklist**: send several Drive links; the
      laptop shows them as a list to tick off as each prints.
- [ ] **Print hint** on receiver for doc links ("Ctrl+P to print"), big and
      obvious on unfamiliar machines.
- [ ] **Auto-open (opt-in on receiver)**: toggle "open links automatically"
      for your own TV; off by default everywhere else.
- [ ] **Second-phone join**: QR on the sender so another person can join the
      same session without walking to the TV.

### Tier 3 — Bridge expansion

- [ ] **Text snippets**: send plain text, copyable on screen.
- [ ] **File drop**: PDF/photo from phone, download/print on screen,
      self-destruct after. Needs storage + size/type limits + abuse controls.
- [ ] **Reverse bridge**: screen → phone.
- [ ] **Multi-sender queue**: several phones, one screen, ordered playlist.

### Android TV app (lightweight receiver)

A thin Android TV app wrapping the receiver — the TV is the one screen
people own and reuse daily, so it deserves a home-screen presence:

- **One-tap launch** from the TV home screen; no browser, no typing the URL.
- **Keep-awake + fullscreen**: no screensaver mid-session, no browser chrome.
- **D-pad friendly**: focus states for OPEN/DELETE with the remote.
- **Native intents**: a YouTube link opens in the YouTube app, not a web
  player — the single biggest quality jump for the watch use case.
- **Auto-open** becomes safe here: it is *your* TV, opt-in per device.
- Distribution: sideloadable APK first (free, instant), Play Store later
  ($25 one-time developer fee, review, TV form-factor requirements).
- Implementation: WebView/TWA shell around the same receiver page first;
  native only where intents/focus demand it. One codebase stays the rule.
- Phone companion app is lower priority: the sender already works via QR +
  browser; a share-sheet target (Tier 4 PWA) covers most of the value.

### Tier 4 — Product / public launch

- [ ] **Firebase rules pasted + rate limits** (launch blocker; see above).
- [ ] **Own domain** (sayable out loud to guests) + landing page explaining
      use cases with the receiver one click away.
- [ ] **PWA + share target**: installable, appears in Android/iOS share
      sheets; saved shortcut for your own TV.
- [ ] **Abuse & cost guardrails**: per-session link caps, payload validation
      in rules, monitoring for spam patterns and Firebase usage/billing.
- [ ] **Accessibility pass**: large-type receiver mode, keyboard-only laptop
      flow, color-contrast check.

## Risks and open questions

- **Abuse**: public screens attract spam/shock links. Mitigations: domain
  preview before opening, no default auto-open, short sessions, rate limits.
- **Phishing lookalikes**: a fake ShareMe page could harvest links. Own
  domain + consistent design help; never ask for credentials anywhere.
- **Cost**: Firebase free tier is fine for personal use; a viral moment
  needs caps before promotion, not after.
- **Browser quirks**: TV browsers vary wildly; test on real TVs, not just
  desktop Chrome. (Already caught: hidden receiver rendering above sender,
  overlap at TV resolutions, halftone behind text.)
- **Open**: Should sessions be extendable by the receiver too? Should the
  sender remember "my TV" for repeat use? Is file drop worth the storage
  and abuse surface, or do Drive links cover printing well enough?

## Decision log

- Jan 1, 2027: v2 direction chosen — QR-paired per-screen sessions,
  secure per user; old public anonymous list abandoned.
- Jan 1, 2027: dark aurora/glass UI rejected as generic AI look; light
  Swiss signage (paper/ink/red) chosen, B2 graphics in B1 colors.
- Jan 1, 2027: repo renamed to lowercase `shareme` so the canonical URL is
  rutviz.github.io/shareme/ served by its own repo; kept public (private
  would unpublish Pages on the free plan).
- Jan 1, 2027: receiver must fit one screen, no scroll; link becomes the
  main thing; sender minimal with phone-side delete.
- Jan 2, 2027: lightweight Android TV receiver app added to roadmap (WebView shell, native intents for YouTube, sideload first).
- Jan 2, 2027: confirmed as a product for everyone; use cases include
  video-to-TV and Drive-docs-to-unknown-laptop printing. Roadmap written.
