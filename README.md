# ShareMe

Send a link from your phone to a TV or any other screen — no typing, no account.

1. Open ShareMe on the screen. It shows a QR code for a unique, short-lived session.
2. Scan the QR code with your phone.
3. Paste a link on your phone. It appears only on that screen, ready to open.

Sessions expire after 10 minutes and links are erased once opened, so nothing
lingers on a shared or unknown screen. See [DESIGN.md](DESIGN.md) for how the
session security works.

Built with plain HTML/CSS/JavaScript and Firebase Realtime Database.
Hosted on GitHub Pages at https://rutviz.github.io/shareme/

> Maintainer note: after merging, paste `database.rules.json` into the
> Firebase console (Realtime Database → Rules) for the `linkshare-513e7`
> project. GitHub Pages cannot deploy database rules.
