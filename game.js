(() => {
  const SNAP = 55;            // how close (in board pixels) a piece must be to snap in
  const $ = id => document.getElementById(id);
  const stage = $("stage"), rock = $("rock"), tray = $("tray"), topbar = $("topbar");
  const placedLayer = $("placed"), hintLayer = $("hint"), slotsEl = $("slots");
  const board = $("board"), photo = $("photo");

  // ---------- the two parts ----------
  const M = 40;
  const LEVELS = [
    { key: "part1", name: "Part 1 · The Sages", trayLabel: "Carvings",
      board: "assets/board.jpg", photo: "assets/photo.jpg", w: BOARD.w, h: BOARD.h, pieces: PIECES,
      // play area = the left rock: bounding box of all pieces plus a margin
      view: [Math.max(0, Math.min(...PIECES.map(p => p.x)) - M), Math.max(0, Math.min(...PIECES.map(p => p.y)) - M),
             Math.min(BOARD.w, Math.max(...PIECES.map(p => p.x + p.w)) + M), Math.min(BOARD.h, Math.max(...PIECES.map(p => p.y + p.h)) + M)],
      prompt: "Drag each carving onto its matching dark shadow on the rock.",
      miss: ["Very close! Line it up with its shadow.", "Not there — find the shadow with the same shape."],
      hint: "Hint: the glowing spot is where the bouncing carving belongs.",
      winTitle: "You rebuilt the left rock!",
      winText: "This giant open-air relief, also called the <i>Descent of the Ganges</i>, was carved into huge granite boulders at Mahabalipuram in the 7th century under the Pallava kings. The natural cleft in the rock stands for the river Ganga, with serpent gods (nagas) in it. It is part of the Mahabalipuram monuments, a UNESCO World Heritage Site." },
    { key: "part2", name: "Part 2 · The Elephants", trayLabel: "Jigsaw",
      board: "assets/part2/board.jpg", photo: "assets/part2/photo.jpg", w: PART2.w, h: PART2.h, pieces: PART2.pieces,
      view: [0, 0, PART2.w, PART2.h],
      prompt: "Put the jigsaw together — match each piece to the faded picture.",
      miss: ["Very close! Nudge it into place.", "Not there — look at the faded picture for a match."],
      hint: "Hint: the glowing spot is where the bouncing piece belongs.",
      winTitle: "You rebuilt the elephants!",
      winText: "The great elephant family on the right rock is carved almost life-size, with little calves sheltering under the adults. Close by is the famous cat standing on its hind legs as if doing penance, while mice play around it — a gentle joke carved in stone by the Pallava sculptors 1,300 years ago." },
  ];
  let L = LEVELS[0], level = 0, VX = 0, VY = 0, RW = 0, RH = 0;

  let scale = 1, SW = 0, SH = 0, RX = 0, RY = 0, mode = "", slotCount = 6;
  let remaining = [], trayItems = [], placedCount = 0, lastTouched = null;
  let startTime = 0, timerId = null, finished = false, started = false;

  const place = (el, x, y, w, h) => Object.assign(el.style, { left: x + "px", top: y + "px", width: w + "px", height: h + "px" });

  function setLevel(i) {
    level = i; L = LEVELS[i];
    [VX, VY] = L.view; RW = L.view[2] - VX; RH = L.view[3] - VY;
    board.src = L.board; photo.src = L.photo;
    [board, photo].forEach(el => place(el, -VX, -VY, L.w, L.h));
    $("levelName").textContent = L.name;
    document.querySelector(".tray-head span").textContent = L.trayLabel;
    mode = "";            // force the tray to be rebuilt for the new play area
    layout();
  }

  // ---------- layout: phone (portrait) or wide screen (landscape) ----------
  function layout() {
    const portrait = innerHeight > innerWidth;
    const pad = 24;
    let cols, rows;
    if (portrait) {
      const topH = 270;
      SW = RW + pad * 2;
      const minTray = 640;
      SH = Math.max(pad + topH + RH + pad + minTray + pad, Math.round(SW * innerHeight / innerWidth));
      RX = pad; RY = pad + topH;
      place(topbar, pad + 10, pad, SW - pad * 2 - 20, topH - 20);
      const ty = RY + RH + pad, th = SH - ty - pad;
      place(tray, pad, ty, SW - pad * 2, th);
      cols = 3; rows = th > 1100 ? 3 : 2;
    } else {
      const topH = 110, trayW = 540;
      SW = pad + RW + pad + trayW + pad;
      SH = Math.max(pad + topH + RH + pad, Math.round(SW * innerHeight / innerWidth));
      RX = pad; RY = Math.round((SH - (topH + RH + pad)) / 2) + topH;
      place(topbar, pad + 10, RY - topH, RW - 20, topH);
      place(tray, RX + RW + pad, pad, trayW, SH - pad * 2);
      cols = 2; rows = 3;
    }
    stage.classList.toggle("portrait", portrait);
    place(rock, RX, RY, RW, RH);
    $("toast").style.top = RY + RH - 110 + "px";
    stage.style.width = SW + "px"; stage.style.height = SH + "px";
    scale = Math.min(innerWidth / SW, innerHeight / SH);
    stage.style.transform = `scale(${scale})`;
    stage.style.left = (innerWidth - SW * scale) / 2 + "px";
    stage.style.top = (innerHeight - SH * scale) / 2 + "px";

    const newMode = `${portrait}-${cols}x${rows}`;
    slotsEl.style.gridTemplateColumns = `repeat(${cols}, 1fr)`;
    slotsEl.style.gridTemplateRows = `repeat(${rows}, 1fr)`;
    if (newMode !== mode) {
      mode = newMode; slotCount = cols * rows;
      // return tray pieces to the pile and rebuild the slots for the new shape
      trayItems.forEach(it => { if (it) { remaining.unshift(it.p); it.el.remove(); } });
      trayItems = [];
      slotsEl.innerHTML = "";
      for (let i = 0; i < slotCount; i++) { const s = document.createElement("div"); s.className = "slot"; slotsEl.appendChild(s); }
      if (started) fillTray();
    } else {
      trayItems.forEach(it => it && putInTray(it, false));
    }
  }
  addEventListener("resize", () => setTimeout(layout, 50));

  // ---------- sound ----------
  let ac;
  function tone(freqs, dur = 0.18, type = "sine", vol = 0.15) {
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      freqs.forEach((f, i) => {
        const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.09;
        o.type = type; o.frequency.value = f;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
        o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
      });
    } catch (e) {}
  }
  const sndSnap = () => tone([660, 880], 0.22);
  const sndMiss = () => tone([200], 0.2, "triangle", 0.12);
  const sndWin = () => tone([523, 659, 784, 1047], 0.5, "sine", 0.18);
  const buzz = ms => { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} };

  // ---------- helpers ----------
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
  function say(text, cls = "") { const p = $("prompt"); p.textContent = text; p.className = cls; }
  let toastT;
  function toast(text) { const t = $("toast"); t.textContent = text; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 1800); }
  function toStage(e) { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; }
  const target = p => ({ x: RX + p.x - VX, y: RY + p.y - VY });   // correct spot in stage pixels

  // ---------- tray ----------
  function slotRect(i) {
    const r = slotsEl.children[i].getBoundingClientRect(), sr = stage.getBoundingClientRect();
    return { x: (r.left - sr.left) / scale, y: (r.top - sr.top) / scale, w: r.width / scale, h: r.height / scale };
  }
  function putInTray(item, animate) {
    const r = slotRect(item.slot), pad = 14, p = item.p;
    const k = Math.min(1.6, (r.w - pad * 2) / p.w, (r.h - pad * 2) / p.h);
    const w = p.w * k, h = p.h * k, el = item.el;
    el.classList.toggle("back", !!animate);
    place(el, r.x + (r.w - w) / 2, r.y + (r.h - h) / 2, w, h);
    el.style.zIndex = 50000;
    if (animate) setTimeout(() => el.classList.remove("back"), 380);
  }

  function fillTray() {
    for (let i = 0; i < slotCount; i++) {
      if (trayItems[i] || !remaining.length) continue;
      const p = remaining.shift();
      const el = document.createElement("img");
      el.src = p.src; el.className = "piece"; el.draggable = false; el.alt = "puzzle piece";
      stage.appendChild(el);
      const item = { p, el, slot: i };
      trayItems[i] = item;
      putInTray(item, false);
      el.addEventListener("pointerdown", e => startDrag(e, item));
    }
    const left = remaining.length + trayItems.filter(Boolean).length;
    $("count").textContent = placedCount;
    $("total").textContent = L.pieces.length;
    $("left").textContent = `${left} left`;
  }

  // ---------- dragging ----------
  function startDrag(e, item) {
    if (finished) return;
    e.preventDefault();
    const el = item.el, p = item.p;
    lastTouched = item;
    try { el.setPointerCapture(e.pointerId); } catch (err) {}
    el.classList.remove("back");
    el.classList.add("dragging");
    const m = toStage(e);
    // grow to real size; on touch screens lift it above the finger so it stays visible
    const cur = { x: parseFloat(el.style.left), y: parseFloat(el.style.top), w: parseFloat(el.style.width) };
    const k = p.w / cur.w;
    const lift = e.pointerType === "touch" ? Math.min(p.h * 0.5, 90) : 0;
    const off = { x: (m.x - cur.x) * k, y: (m.y - cur.y) * k + lift };
    place(el, m.x - off.x, m.y - off.y, p.w, p.h);

    const move = ev => { const q = toStage(ev); el.style.left = q.x - off.x + "px"; el.style.top = q.y - off.y + "px"; };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      el.classList.remove("dragging");
      drop(item);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  }

  function drop(item) {
    const el = item.el, p = item.p, t = target(p);
    const x = parseFloat(el.style.left), y = parseFloat(el.style.top);
    const d = Math.hypot(x - t.x, y - t.y);
    if (d <= SNAP) {
      placedLayer.appendChild(el);
      place(el, p.x - VX, p.y - VY, p.w, p.h);
      el.style.zIndex = 10 + Math.round(1e6 / p.area);     // small carvings sit on top of big ones
      el.classList.add("locked");
      trayItems[item.slot] = null;
      placedCount++;
      sndSnap(); buzz(25);
      const msgs = ["Perfect fit!", "Well placed!", "Exactly right!", "Beautiful!", "That's the spot!"];
      say(msgs[placedCount % msgs.length] + " Keep going.", "good");
      fillTray();
      if (placedCount === L.pieces.length) win();
    } else {
      const cx = x + p.w / 2, cy = y + p.h / 2;
      const onRock = cx > RX && cx < RX + RW && cy > RY && cy < RY + RH;
      if (onRock) {
        sndMiss(); buzz([30, 40, 30]);
        say(d < 180 ? L.miss[0] : L.miss[1], "bad");
      }
      putInTray(item, true);
    }
  }

  // ---------- buttons ----------
  $("btnHint").onclick = () => {
    const item = (lastTouched && trayItems.includes(lastTouched)) ? lastTouched : trayItems.find(Boolean);
    if (!item) return;
    hintLayer.innerHTML = "";
    const g = document.createElement("img");
    g.src = item.p.src; g.className = "ghost";
    place(g, item.p.x - VX, item.p.y - VY, item.p.w, item.p.h);
    hintLayer.appendChild(g);
    item.el.animate([{ transform: "scale(1)" }, { transform: "scale(1.15)" }, { transform: "scale(1)" }], { duration: 500, iterations: 3 });
    say(L.hint);
    setTimeout(() => g.remove(), 3400);
  };
  $("btnShuffle").onclick = () => {
    trayItems.forEach(it => { if (it) { remaining.push(it.p); it.el.remove(); } });
    trayItems = [];
    fillTray();
    toast("New pieces in the tray");
  };
  $("btnPeek").addEventListener("pointerdown", () => { photo.style.transition = "opacity .3s"; photo.classList.add("show"); });
  ["pointerup", "pointerleave", "pointercancel"].forEach(ev =>
    $("btnPeek").addEventListener(ev, () => { if (!finished) photo.classList.remove("show"); }));
  $("btnRestart").onclick = () => { if (placedCount === 0 || confirm("Start this part again?")) newGame(); };
  $("btnAgain").onclick = newGame;
  $("btnNext").onclick = () => startLevel(level === 0 ? 1 : 0);
  $("btnParts").onclick = () => { $("win").classList.add("hidden"); $("start").classList.remove("hidden"); };
  document.querySelectorAll("[data-level]").forEach(b =>
    b.onclick = () => { tone([440], 0.05, "sine", 0.01); startLevel(+b.dataset.level); });

  // ---------- game flow ----------
  function startLevel(i) {
    $("start").classList.add("hidden");
    started = false;
    document.querySelectorAll(".piece").forEach(el => el.remove());
    trayItems = []; remaining = [];
    setLevel(i);
    newGame();
  }

  function newGame() {
    started = true; finished = false;
    document.querySelectorAll(".piece").forEach(el => el.remove());
    hintLayer.innerHTML = "";
    $("win").classList.add("hidden");
    photo.style.transition = "none"; photo.classList.remove("show");
    void photo.offsetWidth; photo.style.transition = "";
    remaining = shuffle(L.pieces.slice());
    trayItems = []; placedCount = 0; lastTouched = null;
    fillTray();
    say(L.prompt);
    startTime = Date.now();
    clearInterval(timerId);
    timerId = setInterval(() => { $("time").textContent = fmt(Math.floor((Date.now() - startTime) / 1000)); }, 500);
    $("time").textContent = "0:00";
  }

  function win() {
    finished = true;
    clearInterval(timerId);
    const secs = Math.floor((Date.now() - startTime) / 1000);
    $("winTime").textContent = fmt(secs); $("time").textContent = fmt(secs);
    $("winTitle").textContent = L.winTitle;
    $("winText").innerHTML = L.winText;
    $("btnNext").textContent = level === 0 ? "Next: Part 2 →" : "← Back to Part 1";
    say("You did it! The rock is whole again.", "good");
    sndWin(); buzz([60, 60, 120]);
    photo.style.transition = ""; photo.classList.add("show");
    setTimeout(() => $("win").classList.remove("hidden"), 2200);
  }

  // debug helper for testing: solve all but n pieces  (type  __solve(1)  in the console)
  window.__solve = (n = 0) => {
    while (L.pieces.length - placedCount > n) {
      const it = trayItems.find(Boolean); if (!it) break;
      const t = target(it.p); place(it.el, t.x, t.y, it.p.w, it.p.h); drop(it);
    }
  };

  setLevel(0);
  $("total").textContent = L.pieces.length;
})();
