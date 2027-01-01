# ShareMe v2 — QR-paired sessions

Idea (Rutviz, Jan 1, 2027): open ShareMe on a TV or an unknown laptop,
it shows a QR code; scan it with your phone, paste a link, and the link
appears on that screen to open. Every user gets their own session, so
nobody sees anyone else's links.

## Flow

1. Screen opens `rutviz.github.io/shareme/` (no parameters).
   The page mints a random 128-bit session id and shows a QR code
   encoding `…/shareme/?s=<session>`, plus a 6-character session code.
2. Phone scans the QR → same page in sender mode. It shows the same
   6-character code so the user can confirm it is the right screen,
   and announces "phone connected" on the screen.
3. Phone pastes a link → written to `sessions/<session>/links` in
   Firebase Realtime Database → appears on that screen only, as a big
   tappable/clickable card.
4. Opening a link erases it (one-time by default). The session expires
   after 10 minutes, the QR rotates to a fresh session, and the old
   session data is erased. "End & erase" does the same immediately.

## Why this is secure enough (and its honest limit)

- Old ShareMe: one public list (`users/101`) everyone reads and writes.
- v2: there is no public list. The database rules deny reading or
  listing `sessions/`; you can only touch `sessions/<id>` if you
  already know the 128-bit id, which only the QR on that screen reveals.
- Links are validated (http/https only, length-capped, in the client
  *and* in database rules) and rendered with `textContent`, so a sent
  "link" cannot inject script into the receiving screen.
- Limit: the QR is a bearer key. Anyone who sees/photographs it while
  it is alive (10 minutes) can send a link to that screen. Mitigations
  in place: short expiry, rotation, one-time links, erase on end.
  Stronger options if ever needed: a pairing PIN shown on the screen
  but *not* in the QR, enforced by a small backend (Cloud Function /
  Cloudflare Worker) — client-only checks cannot truly enforce a PIN
  against someone writing to the database directly.

## What changes in the repo

- `index.html`, `index.js`, `index.css` — rewritten (receiver + sender
  in one page; no jQuery/Materialize; Firebase compat SDK 10.12.2;
  QRCode.js from cdnjs). Keep the existing Firebase `apiKey` from the
  current `index.js` when deploying — it is a project identifier, not
  a secret, and is already public in the repo.
- `index1.html` — delete (dead prototype).
- `database.rules.json` — new; must also be pasted into the Firebase
  console (Realtime Database → Rules) for `linkshare-513e7`, since
  GitHub Pages cannot deploy rules. This also locks the old public
  `users/` list.
- Old links under `users/101` are abandoned (not migrated — they were
  public and anonymous by design).

## Open decisions

1. Session length: 10 minutes (current draft) vs longer.
2. One-time links (erase on open) vs keep until session ends.
3. Stay on the existing Firebase project vs a small backend for
   PIN-enforced pairing.
