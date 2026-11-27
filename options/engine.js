// Stesso motore del sito: 25 porte, apertura, frase benvenuto, regalo, esplosione una sola volta.
const DAYS = 25, OPEN_UNTIL = 4; // anteprima: porte 1–4 aperte
const ICON = {1:"📷",2:"✉️",3:"🎵",4:"💌",5:"🎁",6:"🔗",7:"💌"};
const PHRASES = ["Buon inizio di settimana, con un po' di magia ✨","Oggi il cuore è più caldo del camino 🔥","Piccoli passi, grandi sorprese 🎁","Chi ama aspetta anche le cose semplici."];
const GIFTS = {1:"Una foto della nostra prima passeggiata",2:"Una dedica vocale, 30 secondi",3:"Il tuo film preferito, questa sera",4:"Una lettera scritta a mano",25:"Una cena insieme, scegli tu il posto"};
const root = document.getElementById("app");
const theme = new URLSearchParams(location.search).get("theme") || "pocket";
document.body.className = "theme-" + theme;
document.body.insertAdjacentHTML("afterbegin", `<header><h1>🎄 Calendario dell'Avvento 2026</h1><p>Una sorpresa ogni giorno, fino a Natale</p></header><main><div class="grid" id="grid"></div><div class="panel card" id="panel"></div><footer>Sito privato · 04:00 ora di Roma</footer></main>`);
const grid = document.getElementById("grid");
grid.appendChild(Object.assign(document.createElement("div"), {className:"day empty"}));
for (let d=1; d<=DAYS; d++) {
  const el = document.createElement("div");
  const open = d <= OPEN_UNTIL;
  el.className = "day " + (open ? "open" : "lock") + (d===OPEN_UNTIL ? " today":"") + (d===DAYS ? " special":"");
  el.dataset.day = d;
  el.innerHTML = `<span class="deco"></span><span class="n">${d}</span><span class="ic">${open ? (ICON[d]||"🎁") : ""}</span>`;
  el.onclick = () => show(d);
  grid.appendChild(el);
}
function show(d) {
  const p = document.getElementById("panel");
  if (d > OPEN_UNTIL) { p.innerHTML = `<span class="tag">Si apre il ${d} dicembre alle 04:00</span><blockquote>Pazienta ancora un po' ✨</blockquote>`; return; }
  const phrase = PHRASES[d % PHRASES.length];
  const gift = GIFTS[d] || "Un piccolo regalo in arrivo";
  p.innerHTML = `<span class="tag">Aperto</span><h2>Giorno ${d}${d===DAYS?" · regalo fisso":""}</h2><p class="phrase">${phrase}</p><div class="photo">${ICON[d]||"🎁"} ${gift}</div><blockquote>${gift}</blockquote>`;
  burst();
}
function burst() {
  const w = document.createElement("div"); w.className = "burst";
  const e = ["✨","🎄","❄️","⭐","🎁"];
  for (let i=0;i<12;i++){ const s=document.createElement("span"); s.textContent=e[i%5];
    s.style.setProperty("--x",((Math.random()-.5)*320)+"px"); s.style.setProperty("--y",((Math.random()-.8)*260)+"px"); w.appendChild(s); }
  document.body.appendChild(w); setTimeout(()=>w.remove(),1200);
}
show(OPEN_UNTIL);
