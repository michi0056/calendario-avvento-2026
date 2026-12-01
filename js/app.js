import { isConfigured, db } from "./firebase.js";
import { watchUser, login, logout, signup } from "./auth.js";
import { openDoors, assignRandom } from "./schedule.js";
import { TOTAL_DAYS, MIN_REUSE_GAP, ALLOW_SIGNUP } from "./firebase-config.js";
import {
  doc, getDoc, setDoc, collection, addDoc, getDocs, onSnapshot, deleteDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const $ = id => document.getElementById(id);
const ICON = { foto: "📷", frase: "✉️", audio: "🎵", link: "🔗", dedica: "💌", testo: "🎁" };
const ALLOWED = Object.keys(ICON);

let uid = null;
let gifts = [];          // regali caricati
let setupDoc = null;     // { locked, assignments }
let phrases = [];        // frasi benvenuto { id, text }
let draftPhrases = [];   // frasi scritte durante la configurazione iniziale
let days = {};           // giorni già sbloccati { day: { phraseId, giftId } }
let unsubs = [];

// ---------- Avvio ----------
if (!isConfigured) {
  show("setup-needed");
} else {
  watchUser(async user => {
    unsubs.forEach(u => u());
    unsubs = [];
    if (!user) { hideAll(); show("login"); return; }
    uid = user.uid;
    await loadSetup();
  });
}

if (ALLOW_SIGNUP) $("signup-btn").classList.remove("hidden");
$("signup-btn").addEventListener("click", async () => {
  $("login-error").textContent = "";
  try {
    await signup($("email").value.trim(), $("password").value);
  } catch (err) {
    $("login-error").textContent = err.code === "auth/weak-password"
      ? "La password deve avere almeno 6 caratteri."
      : "Non è stato possibile creare l'account (forse esiste già).";
  }
});

$("login-form").addEventListener("submit", async e => {
  e.preventDefault();
  $("login-error").textContent = "";
  try {
    await login($("email").value.trim(), $("password").value);
  } catch {
    $("login-error").textContent = "Email o password non corrette.";
  }
});

// ---------- Helpers di visualizzazione ----------
function hideAll() {
  ["login", "setup-needed", "gift-setup", "calendar-section", "welcome-section", "archive-section", "open-extras"]
    .forEach(id => $(id).classList.add("hidden"));
}
function show(id) { $(id).classList.remove("hidden"); }

// ---------- Firestore: percorsi ----------
const setupRef = () => doc(db, "users", uid, "meta", "setup");
const giftsCol = () => collection(db, "users", uid, "gifts");
const phrasesCol = () => collection(db, "users", uid, "phrases");
const dayRef = d => doc(db, "users", uid, "days", String(d));

// ---------- Primo accesso: configurazione regali ----------
async function loadSetup() {
  const snap = await getDoc(setupRef());
  setupDoc = snap.exists() ? snap.data() : null;
  hideAll();
  if (!setupDoc || !setupDoc.locked) {
    await renderGiftSetup();
    show("gift-setup");
    return;
  }
  startCalendar();
}

let draftGifts = [];
async function renderGiftSetup() {
  const existing = await getDocs(giftsCol());
  draftGifts = existing.docs.map(d => ({ id: d.id, ...d.data() }));
  paintDrafts();
  paintPhraseDraft();
}

function paintPhraseDraft() {
  $("phrase-draft").innerHTML = draftPhrases.map((t, i) =>
    `<li>${esc(t)} <button data-pi="${i}">✕</button></li>`).join("");
  $("phrase-draft").querySelectorAll("button").forEach(b => b.addEventListener("click", () => {
    draftPhrases.splice(Number(b.dataset.pi), 1);
    paintPhraseDraft();
  }));
}

$("phrase-new-add").addEventListener("click", () => {
  const t = $("phrase-new").value.trim();
  if (!t) return;
  draftPhrases.push(t);
  $("phrase-new").value = "";
  paintPhraseDraft();
});

function paintDrafts() {
  const list = $("gift-list");
  list.innerHTML = "";
  draftGifts.forEach((g, i) => {
    const row = document.createElement("div");
    row.className = "gift-item";
    row.innerHTML = `
      <select data-k="type">${ALLOWED.map(t => `<option value="${t}" ${g.type === t ? "selected" : ""}>${t}</option>`).join("")}</select>
      <input data-k="title" placeholder="Titolo" value="${esc(g.title || "")}">
      <textarea data-k="content" rows="2" placeholder="Frase, dedica o testo">${esc(g.content || "")}</textarea>
      <input data-k="link" placeholder="Link (foto, audio su Drive, ecc.)" value="${esc(g.link || "")}">
      <input type="file" accept="image/*,audio/*" data-file="1">
      <span class="meta">${g.fileName ? "📎 " + esc(g.fileName) : "Nessun file caricato (max 500 KB)"}</span>
      <label class="meta"><input type="checkbox" data-k="last" ${g.last ? "checked" : ""}> Questo è il regalo del 25 (fisso)</label>
      <button data-rm="${i}">Rimuovi</button>`;
    list.appendChild(row);
  });
  list.querySelectorAll("[data-k]").forEach(el => el.addEventListener("input", syncDraft));
  list.querySelectorAll("[data-k=last]").forEach(el => el.addEventListener("change", e => {
    draftGifts.forEach(g => g.last = false);
    syncDraft(e);
    paintDrafts();
  }));
  list.querySelectorAll("[data-file]").forEach(el => el.addEventListener("change", loadFile));
  list.querySelectorAll("[data-rm]").forEach(b => b.addEventListener("click", () => {
    draftGifts.splice(Number(b.dataset.rm), 1);
    paintDrafts();
  }));
}

const MAX_FILE_BYTES = 500 * 1024;

function readAsDataUrl(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

// Riduce la foto finché entra nel limite (lato massimo e qualità diminuiscono a ogni passo)
async function shrinkImage(file) {
  const img = await new Promise((res, rej) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = rej;
    i.src = URL.createObjectURL(file);
  });
  let url = "";
  for (const [side, q] of [[1280, 0.8], [1024, 0.7], [800, 0.6], [640, 0.5]]) {
    const r = Math.min(1, side / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * r);
    c.height = Math.round(img.height * r);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    url = c.toDataURL("image/jpeg", q);
    if (url.length * 0.75 <= MAX_FILE_BYTES) break;
  }
  return url;
}

async function loadFile(e) {
  const err = $("gift-error");
  err.textContent = "";
  const file = e.target.files[0];
  if (!file) return;
  const idx = [...$("gift-list").children].indexOf(e.target.closest(".gift-item"));
  if (!file.type.startsWith("image/") && file.size > MAX_FILE_BYTES) {
    err.textContent = `"${file.name}" supera 500 KB. Comprimilo o usa un link.`;
    e.target.value = "";
    return;
  }
  try {
    const dataUrl = file.type.startsWith("image/") ? await shrinkImage(file) : await readAsDataUrl(file);
    if (dataUrl.length * 0.75 > MAX_FILE_BYTES) {
      err.textContent = `"${file.name}" è ancora troppo grande dopo la compressione. Usa un file più piccolo o un link.`;
      e.target.value = "";
      return;
    }
    draftGifts[idx].link = dataUrl;
    draftGifts[idx].fileName = file.name;
    paintDrafts();
  } catch {
    err.textContent = "File non leggibile.";
    e.target.value = "";
  }
}

function syncDraft(e) {
  const card = e.target.closest(".gift-item");
  const idx = [...$("gift-list").children].indexOf(card);
  const g = draftGifts[idx];
  const k = e.target.dataset.k;
  g[k] = k === "last" ? e.target.checked : e.target.value;
}

$("gift-add").addEventListener("click", () => {
  draftGifts.push({ type: "testo", title: "", content: "", link: "", last: false });
  paintDrafts();
});

$("gift-save").addEventListener("click", async () => {
  const err = $("gift-error");
  err.textContent = "";
  const valid = draftGifts.filter(g => g.title || g.content || g.link);
  if (valid.length < 2) { err.textContent = "Inserisci almeno 2 regali."; return; }
  const fixed = valid.filter(g => g.last);
  if (fixed.length !== 1) { err.textContent = "Scegli esattamente un regalo per il 25."; return; }
  if (draftPhrases.length < 4) { err.textContent = "Scrivi almeno 4 frasi benvenuto."; return; }
  if (!confirm("Salvo e blocco la configurazione? Dopo non sarà più modificabile.")) return;

  $("gift-save").disabled = true;
  // Salva i regali
  const ids = [];
  for (const g of valid) {
    const ref = await addDoc(giftsCol(), {
      type: g.type, title: g.title, content: g.content, link: g.link, last: !!g.last
    });
    ids.push({ id: ref.id, last: !!g.last });
  }
  for (const t of draftPhrases) await addDoc(phrasesCol(), { text: t });
  // Assegnazione: 25 fisso, 1–24 casuali tra gli altri (con intervallo minimo se pochi regali)
  const fixedId = ids.find(x => x.last).id;
  const others = ids.filter(x => !x.last).map(x => x.id);
  const assignments = assignRandom(others, { [TOTAL_DAYS]: fixedId });
  const createdAt = Date.now();
  await setDoc(setupRef(), { locked: true, assignments, createdAt });
  setupDoc = { locked: true, assignments, createdAt };
  hideAll();
  startCalendar();
});

// ---------- Calendario ----------
function startCalendar() {
  show("calendar-section");
  buildGrid();
  listenDays();
  listenPhrases();
  tick();
  setInterval(tick, 60 * 1000);
}

function buildGrid() {
  const grid = $("grid");
  grid.querySelectorAll(".day").forEach(n => n.remove());
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const el = document.createElement("div");
    el.className = "day";
    el.dataset.day = d;
    el.innerHTML = `<span class="n">${d}</span><span class="ic"></span>`;
    el.addEventListener("click", () => openDay(d));
    grid.appendChild(el);
  }
}
function emptyCell() { const e = document.createElement("div"); e.className = "day empty"; return e; }

function listenDays() {
  const col = collection(db, "users", uid, "days");
  unsubs.push(onSnapshot(col, snap => {
    days = {};
    snap.forEach(d => days[d.id] = d.data());
    paintGrid();
  }));
}

function paintGrid() {
  const open = openDoors();
  document.querySelectorAll(".day[data-day]").forEach(el => {
    const d = Number(el.dataset.day);
    const isOpen = d <= open;
    el.classList.toggle("open", isOpen);
    el.classList.toggle("lock", !isOpen);
    el.classList.toggle("special", d === TOTAL_DAYS);
    el.classList.toggle("today", d === open);
    el.querySelector(".ic").textContent = isOpen ? ICON[giftTypeOf(d)] || "🎁" : "🔒";
  });
  // Apre automaticamente la porta di oggi la prima volta che la vedi
}

function giftTypeOf(d) {
  const id = setupDoc?.assignments?.[d];
  const g = gifts.find(x => x.id === id);
  return g?.type || "testo";
}

function listenPhrases() {
  unsubs.push(onSnapshot(phrasesCol(), snap => {
    phrases = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    phraseCache = null;
    paintPhrases();
  }));
  unsubs.push(onSnapshot(giftsCol(), snap => {
    gifts = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    renderArchive();
  }));
}

function paintPhrases() {
  const ul = $("phrase-list");
  ul.innerHTML = "";
  phrases.forEach(p => {
    const li = document.createElement("li");
    li.textContent = p.text;
    ul.appendChild(li);
  });
}


// Sblocca il giorno di oggi: sceglie frase e regalo una sola volta, poi restano fissi
async function ensureDayUnlocked(d) {
  if (days[d]) return;
  const phraseId = pickPhrase(d);
  days[d] = { phraseId: phraseId || null, opened: true };
  await setDoc(dayRef(d), days[d], { merge: true });
}

// Frase di ogni giorno, calcolata in modo fisso dalla configurazione (stesso risultato su tutti i dispositivi).
// Nessuna scrittura nel database. Una frase non torna prima di MIN_REUSE_GAP giorni.
let phraseCache = null;
function phraseMap() {
  if (phraseCache) return phraseCache;
  if (!phrases.length || !setupDoc?.createdAt) return {};
  let seed = Number(setupDoc.createdAt) % 2147483647 || 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const map = {};
  const hist = [];
  for (let d = 1; d <= TOTAL_DAYS; d++) {
    const recent = new Set(hist.slice(-(MIN_REUSE_GAP - 1)));
    let pool = phrases.filter(p => !recent.has(p.id));
    if (!pool.length) pool = phrases;
    const pick = pool[Math.floor(rnd() * pool.length)].id;
    map[d] = pick;
    hist.push(pick);
  }
  return (phraseCache = map);
}

let ensuring = false;
async function ensureDaysUnlocked(open) {
  if (ensuring) return;
  ensuring = true;
  try {
    for (let d = 1; d <= open; d++) await ensureDayUnlocked(d);
  } finally {
    ensuring = false;
  }
}

// Frase casuale che non torna nei 3 giorni precedenti (MIN_REUSE_GAP)
function pickPhrase(d) {
  if (!phrases.length) return null;
  const recent = new Set();
  for (let back = 1; back < MIN_REUSE_GAP; back++) {
    if (days[d - back]?.phraseId) recent.add(days[d - back].phraseId);
  }
  let pool = phrases.filter(p => !recent.has(p.id));
  if (!pool.length) pool = phrases;
  return pool[Math.floor(Math.random() * pool.length)].id;
}

// ---------- Apertura porta ----------
function openDay(d) {
  const open = openDoors();
  const panel = $("pbody");
  $("tag").textContent = d <= open ? "Aperto" : `Si apre il ${d} dicembre alle 04:00`;
  $("ptitle").textContent = d <= open ? `Giorno ${d}` : `Porta ${d}`;
  if (d > open) {
    panel.innerHTML = `<blockquote>Pazienta ancora un po' ✨</blockquote>`;
    $("panel").classList.remove("hidden");
    return;
  }

  const giftId = setupDoc?.assignments?.[d];
  const g = gifts.find(x => x.id === giftId);
  const phraseId = phraseMap()[d];
  const p = phrases.find(x => x.id === phraseId);

  let html = "";
  if (p) html += `<p class="welcome-line">${esc(p.text)}</p>`;
  if (!g) {
    html += `<blockquote>Regalo in arrivo…</blockquote>`;
  } else {
    burst();
    if (g.title) html += `<h3>${esc(g.title)}</h3>`;
    if (g.type === "foto" && g.link) html += `<img class="photo" src="${esc(g.link)}" alt="">`;
    if (g.type === "audio" && g.link) html += `<audio controls src="${esc(g.link)}"></audio>`;
    if (g.content) html += `<blockquote>${esc(g.content)}</blockquote>`;
    if (g.link && g.type !== "foto" && g.type !== "audio") {
      html += `<a class="link-btn" href="${esc(g.link)}" target="_blank" rel="noopener">Apri</a>`;
    }
  }
  panel.innerHTML = html;
  $("panel").classList.remove("hidden");
}

function closePanel() { $("panel").classList.add("hidden"); }
$("close").addEventListener("click", closePanel);
$("panel").addEventListener("click", e => { if (e.target.id === "panel") closePanel(); });
document.addEventListener("keydown", e => { if (e.key === "Escape") closePanel(); });

// Piccola esplosione di emoji una sola volta: leggera, senza animazioni continue
function burst() {
  const wrap = document.createElement("div");
  wrap.className = "burst";
  const emojis = ["✨", "🎄", "❄️", "⭐", "🎁"];
  for (let i = 0; i < 12; i++) {
    const s = document.createElement("span");
    s.textContent = emojis[i % emojis.length];
    s.style.setProperty("--x", `${(Math.random() - 0.5) * 320}px`);
    s.style.setProperty("--y", `${(Math.random() - 0.8) * 260}px`);
    wrap.appendChild(s);
  }
  document.body.appendChild(wrap);
  setTimeout(() => wrap.remove(), 1200);
}

// ---------- Archivio (a calendario completato) ----------
function renderArchive() {
  const open = openDoors();
  if (open < TOTAL_DAYS) { $("archive-section").classList.add("hidden"); return; }
  show("archive-section");
  const list = $("archive-list");
  list.innerHTML = gifts.map(g =>
    `<div class="archive-item"><strong>${ICON[g.type] || "🎁"} ${esc(g.title || "Senza titolo")}</strong>
     ${g.content ? `<div>${esc(g.content)}</div>` : ""}
     ${g.link ? `<a href="${esc(g.link)}" target="_blank" rel="noopener">Apri</a>` : ""}</div>`
  ).join("") || "<p>Nessun regalo.</p>";
}

// ---------- Aggiornamento periodico ----------
function tick() {
  if (!setupDoc?.locked) return;
  paintGrid();
  renderArchive();
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Logout non ancora nell'interfaccia: disponibile se serve, es. da console
window.logout = logout;

// Finestra frasi e archivio
$("open-extras").addEventListener("click", () => $("extras-modal").classList.remove("hidden"));
$("close-extras").addEventListener("click", () => $("extras-modal").classList.add("hidden"));
$("extras-modal").addEventListener("click", e => { if (e.target.id === "extras-modal") $("extras-modal").classList.add("hidden"); });
