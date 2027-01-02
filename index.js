"use strict";
/*
 * ShareMe v2 — QR-paired, per-screen link sharing.
 *
 * Receiver (TV / unknown laptop): open the page with no ?s= parameter.
 *   It mints a fresh 128-bit session id, shows it as a QR code, and
 *   listens only to that session. Nothing is listed publicly.
 * Sender (phone): scanning the QR opens the same page with ?s=<session>.
 *   Pasting a link writes it into that one session, so it appears only
 *   on the screen that showed the QR.
 *
 * The session id is the key: unguessable, short-lived (10 minutes),
 * erased when the session ends. Anyone who can see the QR while it is
 * alive can send to that screen, so the receiver rotates/expires it.
 */

// Keep the existing Firebase project config from the current repo when
// deploying (the apiKey already lives in index.js there). Until it is
// filled in, the page runs in same-browser demo mode (BroadcastChannel),
// which is enough to try the flow in two tabs.
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyA1VW2IWIirEJZXkPXm_SyRSCOEWctTZOU",
  authDomain: "linkshare-513e7.firebaseapp.com",
  databaseURL: "https://linkshare-513e7.firebaseio.com",
  projectId: "linkshare-513e7",
  storageBucket: "linkshare-513e7.appspot.com",
  messagingSenderId: "1032510796591",
};

const SESSION_MS = 10 * 60 * 1000;
const GRACE_MS = 2 * 60 * 1000;
const CAP_MS = 2 * 60 * 60 * 1000;
const MAX_URL_LENGTH = 2048;

function newSessionId() {
  const bytes = new Uint8Array(16); // 128 bits
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function shortCode(sessionId) {
  return sessionId.slice(0, 6).toUpperCase();
}

// Accept only http/https. Bare domains get https://. Everything else
// (javascript:, data:, file:, …) is rejected, so a sent "link" can
// never execute script on the receiving screen.
function normalizeUrl(raw) {
  const text = String(raw || "").trim();
  if (!text || text.length > MAX_URL_LENGTH) return null;
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : "https://" + text;
  let url;
  try { url = new URL(candidate); } catch { return null; }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (!url.hostname.includes(".")) return null;
  return url.href;
}

/* ---------- transport: Firebase, or same-browser demo ---------- */
function makeTransport(sessionId) {
  const configured = !FIREBASE_CONFIG.apiKey.startsWith("PASTE_");
  if (configured && typeof firebase !== "undefined") {
    if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
    const ref = firebase.database().ref("sessions/" + sessionId);
    return {
      setMeta: (meta) => ref.child("meta").set(meta),
      getMeta: () => ref.child("meta").once("value").then((s) => s.val()),
      announceSender: (id) => {
        const p = ref.child("presence/" + id);
        p.onDisconnect().remove();
        p.set(Date.now());
        setInterval(() => p.set(Date.now()).catch(() => {}), 20000);
      },
      onPresence: (cb) => ref.child("presence").on("value", (s) => cb(s.numChildren())),
      sendLink: async (url, keep) => (await ref.child("links").push({ url, createdAt: Date.now(), keep: !!keep })).key,
      onLink: (cb) => ref.child("links").on("child_added", (s) => cb(s.key, s.val())),
      onLinkRemoved: (cb) => ref.child("links").on("child_removed", (s) => cb(s.key)),
      removeLink: (key) => ref.child("links/" + key).remove(),
      erase: () => ref.remove(),
    };
  }
  // Demo mode: two tabs of the same browser.
  const channel = new BroadcastChannel("shareme-" + sessionId);
  const storeKey = "shareme-demo-" + sessionId;
  const read = () => JSON.parse(localStorage.getItem(storeKey) || "{}");
  const write = (data) => localStorage.setItem(storeKey, JSON.stringify(data));
  return {
    setMeta: async (meta) => { const d = read(); d.meta = meta; write(d); },
    getMeta: async () => read().meta || null,
    announceSender: async () => channel.postMessage({ type: "presence" }),
    onPresence: (cb) => channel.addEventListener("message", (e) => {
      if (e.data.type === "presence") cb(1);
    }),
    sendLink: async (url, keep) => {
      const key = newSessionId().slice(0, 12);
      const d = read(); d.links = d.links || {};
      d.links[key] = { url, createdAt: Date.now(), keep: !!keep }; write(d);
      channel.postMessage({ type: "link", key, value: d.links[key] });
      return key;
    },
    onLink: (cb) => channel.addEventListener("message", (e) => {
      if (e.data.type === "link") cb(e.data.key, e.data.value);
    }),
    onLinkRemoved: (cb) => channel.addEventListener("message", (e) => {
      if (e.data.type === "link-removed") cb(e.data.key);
    }),
    removeLink: async (key) => { const d = read(); if (d.links) delete d.links[key]; write(d); channel.postMessage({ type: "link-removed", key }); },
    erase: async () => localStorage.removeItem(storeKey),
  };
}

/* ---------- receiver (the screen) ---------- */
function startReceiver() {
  document.getElementById("receiver").hidden = false;
  let sessionId, transport, expiresAt, timer, sessionStart;
  let mode = localStorage.getItem("shareme-mode") || "auto";
  let phoneConnected = false, graceUntil = 0, remainingAtHold = SESSION_MS;

  function renderLink(key, value) {
    const url = value && normalizeUrl(value.url);
    if (!url) return; // never render anything that is not a plain web link
    document.getElementById("no-links").hidden = true;
    document.getElementById("receiver").classList.add("has-links");
    const li = document.createElement("li");
    li.dataset.key = key;
    const domain = new URL(url).hostname.replace(/^www\./, "");
    const avatar = document.createElement("span");
    avatar.className = "avatar";
    const fav = document.createElement("img");
    fav.src = "https://www.google.com/s2/favicons?domain=" + domain + "&sz=64";
    fav.alt = "";
    fav.onerror = () => { avatar.textContent = domain.charAt(0).toUpperCase(); };
    avatar.append(fav);
    const label = document.createElement("span");
    label.className = "url";
    const domainEl = document.createElement("div");
    domainEl.className = "domain";
    domainEl.textContent = domain; // textContent, never innerHTML: no script injection
    const fullEl = document.createElement("div");
    fullEl.className = "full";
    fullEl.textContent = url;
    label.append(domainEl, fullEl);
    const open = document.createElement("a");
    open.className = "open";
    open.href = url;
    open.target = "_blank";
    open.rel = "noopener noreferrer";
    open.textContent = "OPEN →";
    open.addEventListener("click", (e) => {
      if (window.ShareMeAndroid) { e.preventDefault(); ShareMeAndroid.openLink(url); }
      if (value.keep) return; // keep-until-deleted
      transport.removeLink(key);
      li.remove();
      syncLinkState();
    });
    const copy = document.createElement("button");
    copy.type = "button";
    copy.className = "btn outline mono";
    copy.textContent = "COPY";
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(url); copy.textContent = "COPIED ✓"; }
      catch { copy.textContent = "COPY FAILED"; }
      setTimeout(() => { copy.textContent = "COPY"; }, 2000);
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn outline red-text mono";
    remove.textContent = "DELETE";
    remove.addEventListener("click", () => { transport.removeLink(key); li.remove(); syncLinkState(); });
    const qnum = document.createElement("span"); qnum.className = "queue-num";
    if (/drive\.google|docs\.google|\.pdf($|\?)/i.test(url)) {
      const hint = document.createElement("div"); hint.className = "print-hint";
      hint.textContent = "PRINT: OPEN, THEN CTRL+P / \u2318P"; label.append(hint);
    }
    li.append(qnum, avatar, label, open, copy, remove);
    if ((window.ShareMeAndroid && localStorage.getItem("shareme-auto-open") !== "off")
        || localStorage.getItem("shareme-auto-open") === "on") {
      const autoHosts = ["youtube.com","youtu.be","netflix.com","primevideo.com","spotify.com"];
      if (autoHosts.some((h) => domain === h || domain.endsWith("." + h))) {
        if (window.ShareMeAndroid) ShareMeAndroid.openLink(url);
        else window.open(url, "_blank", "noopener");
        if (!value.keep) { transport.removeLink(key); li.remove(); syncLinkState(); }
      }
    }
    li.classList.add("arrived");
    syncLinkState();
    document.getElementById("links").append(li);
  }

  function syncLinkState() {
    const items = [...document.getElementById("links").children];
    items.forEach((li, i) => {
      li.classList.toggle("up-next", i === 0);
      const num = li.querySelector(".queue-num");
      if (num) num.textContent = String(i + 1).padStart(2, "0") + (i === 0 ? " UP NEXT" : "");
    });
    const has = items.length > 0;
    document.getElementById("receiver").classList.toggle("has-links", has);
    document.getElementById("no-links").hidden = has;
  }

  async function newSession(restore) {
    if (transport && !restore) await transport.erase().catch(() => {});
    const saved = localStorage.getItem("shareme-session");
    sessionId = (restore && mode === "keep" && saved && /^[A-Za-z0-9_-]{16,64}$/.test(saved))
      ? saved : newSessionId();
    if (mode === "keep") localStorage.setItem("shareme-session", sessionId);
    transport = makeTransport(sessionId);
    sessionStart = Date.now(); expiresAt = sessionStart + SESSION_MS; phoneConnected = false; graceUntil = 0; remainingAtHold = SESSION_MS;
    await transport.setMeta({ createdAt: Date.now(), expiresAt });
    document.getElementById("session-code").textContent = shortCode(sessionId);
    document.getElementById("presence").textContent = "WAITING FOR A PHONE";
    document.getElementById("presence-dot").classList.remove("live");
    document.getElementById("links").replaceChildren();
    document.getElementById("no-links").hidden = false;
    document.getElementById("receiver").classList.remove("has-links", "connected");
    const senderUrl = location.origin + location.pathname + "?s=" + sessionId;
    const qrBox = document.getElementById("qr");
    qrBox.replaceChildren();
    if (typeof QRCode !== "undefined") {
      new QRCode(qrBox, { text: senderUrl, width: 260, height: 260,
                          correctLevel: QRCode.CorrectLevel.M });
    } else {
      qrBox.textContent = senderUrl;
    }
    transport.onPresence((count) => {
      const was = phoneConnected;
      phoneConnected = count > 0;
      if (phoneConnected && !was) {
        remainingAtHold = Math.max(0, expiresAt - Date.now());
        graceUntil = 0;
      }
      if (!phoneConnected && was) graceUntil = Date.now() + GRACE_MS;
      document.getElementById("presence").textContent =
        phoneConnected ? "PHONE CONNECTED" : "WAITING FOR A PHONE";
      document.getElementById("presence-dot").classList.toggle("live", phoneConnected);
      document.getElementById("receiver").classList.toggle("connected", phoneConnected);
    });
    transport.onLink(renderLink);
    if (transport.onLinkRemoved) transport.onLinkRemoved((key) => {
      const li = document.querySelector('#links li[data-key="' + key + '"]');
      if (li) { li.remove(); syncLinkState(); }
    });
    clearInterval(timer);
    timer = setInterval(tick, 500);
    tick();
  }

  function tick() {
    const now = Date.now();
    const held = mode === "keep" ? phoneConnected
      : phoneConnected || now < graceUntil;
    if (held) expiresAt = now + remainingAtHold;
    if (mode === "auto" && now - sessionStart >= CAP_MS) { newSession(false); return; }
    const left = Math.max(0, expiresAt - now);
    const m = Math.floor(left / 60000), s = Math.floor((left % 60000) / 1000);
    document.getElementById("countdown").textContent =
      mode === "keep" ? (phoneConnected ? "HELD" : "KEEP ALWAYS")
      : held ? m + ":" + String(s).padStart(2, "0") + " HELD"
      : m + ":" + String(s).padStart(2, "0");
    document.getElementById("progress-bar").style.width =
      (mode === "keep" ? 100 : 100 * left / SESSION_MS) + "%";
    if (mode === "auto" && left === 0) newSession(false);
  }
  function syncMode() {
    document.getElementById("mode-auto").classList.toggle("active", mode === "auto");
    document.getElementById("mode-keep").classList.toggle("active", mode === "keep");
  }
  function setMode(next) {
    mode = next;
    localStorage.setItem("shareme-mode", mode);
    syncMode();
    const banner = document.getElementById("mode-banner");
    if (mode === "keep") {
      if (sessionId) localStorage.setItem("shareme-session", sessionId);
      banner.hidden = false;
      clearTimeout(setMode._t);
      setMode._t = setTimeout(() => { banner.hidden = true; }, 3000);
    } else banner.hidden = true;
    tick();
  }
  document.getElementById("mode-auto").addEventListener("click", () => setMode("auto"));
  document.getElementById("mode-keep").addEventListener("click", () => setMode("keep"));
  syncMode();

  document.getElementById("new-session").addEventListener("click", () => newSession(false));
  document.getElementById("end-session").addEventListener("click", async () => {
    localStorage.removeItem("shareme-session");
    await transport.erase().catch(() => {});
    newSession(false);
  });
  const aoBtn = document.getElementById("auto-open");
  function syncAutoOpen() {
    const on = localStorage.getItem("shareme-auto-open") === "on"
      || (window.ShareMeAndroid && localStorage.getItem("shareme-auto-open") !== "off");
    aoBtn.textContent = "AUTO-OPEN: " + (on ? "ON" : "OFF");
  }
  aoBtn.addEventListener("click", () => {
    const on = aoBtn.textContent.endsWith("ON");
    localStorage.setItem("shareme-auto-open", on ? "off" : "on");
    syncAutoOpen();
  });
  syncAutoOpen();
  document.getElementById("share-session").addEventListener("click", async (e) => {
    const link = location.origin + location.pathname + "?s=" + sessionId;
    const btn = e.currentTarget;
    try {
      if (navigator.share) await navigator.share({ title: "ShareMe", text: "Send a link to my screen:", url: link });
      else { await navigator.clipboard.writeText(link); btn.textContent = "LINK COPIED ✓"; }
    } catch { btn.textContent = "SHARE SESSION"; return; }
    setTimeout(() => { btn.textContent = "SHARE SESSION"; }, 2500);
  });
  window.addEventListener("beforeunload", () => {
    if (mode !== "keep") transport.erase().catch(() => {});
  });
  newSession(true);
}

/* ---------- sender (the phone) ---------- */
async function startSender(sessionId) {
  document.getElementById("sender").hidden = false;
  document.getElementById("sender-session-code").textContent = shortCode(sessionId);
  document.getElementById("sender-session-code-2").textContent = shortCode(sessionId);
  const transport = makeTransport(sessionId);
  const status = document.getElementById("send-status");
  const meta = await transport.getMeta().catch(() => null);
  if (meta && meta.createdAt && Date.now() - meta.createdAt > CAP_MS && meta.expiresAt < Date.now()) {
    status.textContent = "This session has expired. Scan the fresh QR code on the screen.";
    document.getElementById("send").disabled = true;
    return;
  }
  transport.announceSender(newSessionId().slice(0, 12));
  document.getElementById("invite").addEventListener("click", async () => {
    const box = document.getElementById("join-qr");
    if (box.hidden) {
      box.hidden = false; box.replaceChildren();
      if (typeof QRCode !== "undefined")
        new QRCode(box, { text: location.href, width: 180, height: 180, correctLevel: QRCode.CorrectLevel.M });
    } else box.hidden = true;
    try { if (navigator.share) await navigator.share({ title: "ShareMe", text: "Send a link to the screen:", url: location.href }); } catch {}
  });
  document.getElementById("erase-all").addEventListener("click", async () => {
    await transport.erase().catch(() => {});
    document.getElementById("sent-links").replaceChildren();
    document.getElementById("sent-title").hidden = true;
    status.textContent = "Everything erased. Session ended — scan a fresh QR to start again.";
    document.getElementById("send").disabled = true;
  });
  document.getElementById("paste").addEventListener("click", async () => {
    try {
      document.getElementById("url").value = await navigator.clipboard.readText();
      status.textContent = "";
    } catch {
      status.textContent = "Clipboard access was blocked — long-press the field to paste.";
    }
  });
  document.getElementById("url").addEventListener("keydown", (e) => {
    if (e.key === "Enter") document.getElementById("send").click();
  });
  function addSentLink(key, url) {
    document.getElementById("sent-title").hidden = false;
    const li = document.createElement("li");
    li.dataset.key = key;
    const label = document.createElement("span");
    label.className = "sent-url";
    label.textContent = url;
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn outline red-text mono";
    del.textContent = "DELETE";
    del.addEventListener("click", async () => {
      await transport.removeLink(key).catch(() => {});
      li.remove();
      if (!document.getElementById("sent-links").children.length)
        document.getElementById("sent-title").hidden = true;
      status.textContent = "Deleted from the screen.";
      status.className = "";
    });
    li.append(label, del);
    document.getElementById("sent-links").prepend(li);
  }
  // TV opened/deleted a link -> remove it from this phone's sent list too
  if (transport.onLinkRemoved) transport.onLinkRemoved((key) => {
    const li = document.querySelector('#sent-links li[data-key="' + key + '"]');
    if (!li) return;
    li.remove();
    if (!document.getElementById("sent-links").children.length)
      document.getElementById("sent-title").hidden = true;
    status.textContent = "Opened on the screen ✓";
    status.className = "ok";
  });
  document.getElementById("send-clipboard").addEventListener("click", async (e) => {
    const btn = e.currentTarget;
    let url = btn.dataset.url;
    if (!url) {
      try { url = normalizeUrl(await navigator.clipboard.readText()); } catch { url = null; }
      if (!url) { status.textContent = "No link in clipboard — copy a link first, or paste below."; return; }
    }
    try {
      const key = await transport.sendLink(url, document.getElementById("keep-link").checked);
      addSentLink(key, url);
      status.textContent = "Sent ✓ It should be on the screen now.";
      status.className = "ok";
      delete btn.dataset.url;
    } catch (err) { status.textContent = "Couldn't send (" + (err && err.code || err && err.message || "error") + "). Try again."; }
  });
  document.getElementById("send").addEventListener("click", async () => {
    const input = document.getElementById("url");
    const url = normalizeUrl(input.value);
    if (!url) {
      status.textContent = "That doesn't look like a web link. Paste a full link and try again.";
      return;
    }
    status.textContent = "Sending…";
    try {
      const key = await transport.sendLink(url, document.getElementById("keep-link").checked);
      addSentLink(key, url);
      input.value = "";
      status.textContent = "Sent ✓ It should be on the screen now.";
      status.className = "ok";
    } catch {
      status.textContent = "Couldn't send. Check the session hasn't expired and try again.";
    }
  });
}

/* ---------- boot ---------- */
if (typeof document !== "undefined") {
  const sessionId = new URLSearchParams(location.search).get("s");
  if (sessionId && /^[A-Za-z0-9_-]{16,64}$/.test(sessionId)) {
    startSender(sessionId);
  } else {
    startReceiver();
  }
}

if (typeof module !== "undefined") {
  module.exports = { normalizeUrl, shortCode };
}
