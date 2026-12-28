/*
  Vault Technologies' Disaster Defense Simulation (DDS), browser edition
  Ported from textAdv.cpp (Brandon George, CISP360, 12/15/18).

  The rooms, their descriptions and connections, the enemies, the dice
  combat and the supplies rules all come from the original C++ program.
  The spec labels from the assignment are kept next to the code they
  belong to.
*/
(() => {
  "use strict";

  // ------------------------------------------------------------------
  // World data (from textAdv.cpp main())
  // ------------------------------------------------------------------
  // The company name in one place, so it's easy to change.
  const COMPANY = "Vault Technologies";

  const ROOMS = {
    classroom: {
      name: "classroom",
      desc: "to obtain knowledge that will help rebuild after nuclear fallout",
      exits: { N: "cafeteria", E: "living quarters", W: "power-room" },
    },
    "power-room": {
      name: "power-room",
      desc: "to maintain life support systems.",
      exits: { E: "classroom" },
    },
    "living quarters": {
      name: "living quarters",
      desc: "where the residents rest.",
      exits: { N: "armory", W: "classroom" },
    },
    armory: {
      name: "armory",
      desc: "for protection.",
      exits: { S: "living quarters", W: "cafeteria" },
    },
    // Specification C1 - Five Rooms
    cafeteria: {
      name: "cafeteria",
      desc: "delicious food",
      exits: { N: "commons", S: "classroom", E: "armory" },
    },
    // Specification B7 - Add Rooms
    commons: {
      name: "commons",
      desc: "the lounge for residents.",
      exits: { N: "exit", S: "cafeteria" },
    },
  };
  const EXIT = { name: "exit", desc: "You left the vault." };
  const ROOM_IDS = Object.keys(ROOMS);
  const DIR_NAMES = { N: "North", S: "South", E: "East", W: "West" };
  const DIR_ORDER = ["N", "S", "E", "W"];

  // The original vault: a grid laid out so every exit in textAdv.cpp
  // points the right way. [column, row], row 0 at the top.
  const ORIGINAL_POS = {
    exit: [1, 0],
    commons: [1, 1],
    cafeteria: [1, 2],
    armory: [2, 2],
    "power-room": [0, 3],
    classroom: [1, 3],
    "living quarters": [2, 3],
  };
  const MAP_LABEL = {
    exit: ["EXIT"],
    commons: ["commons"],
    cafeteria: ["cafeteria"],
    armory: ["armory"],
    "power-room": ["power", "room"],
    classroom: ["classroom"],
    "living quarters": ["living", "quarters"],
  };

  // Specification B10 - Monster Class / A1 - Add an enemy
  // hp/dmg/acc/reach/speed/evade drive the turn-based fights; health is the
  // original 1-5 tier and still sets the loot (10 x health).
  const ENEMIES = [
    { name: "mutated insect", health: 1, hp: 6, dmg: [2, 4], acc: 75, reach: 1, speed: 2, evade: 15, glyph: "ж" },
    { name: "feral crawler", health: 2, hp: 12, dmg: [3, 5], acc: 70, reach: 1, speed: 2, evade: 5, glyph: "&" },
    { name: "glowing crawler", health: 3, hp: 16, dmg: [3, 6], acc: 65, reach: 3, speed: 1, evade: 5, glyph: "§" },
    { name: "legendary glowing crawler", health: 4, hp: 24, dmg: [4, 7], acc: 70, reach: 3, speed: 1, evade: 10, glyph: "Ж" },
    { name: "hulking mutant", health: 5, hp: 32, dmg: [6, 11], acc: 65, reach: 1, speed: 1, evade: 0, glyph: "M" },
  ];

  const SAVE_KEY = "vtdds.save.v3";
  const BEST_KEY = "vtdds.best.v1";
  const SETTINGS_KEY = "vtdds.settings.v1";
  const LOG_CAP = 300;

  const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  // ------------------------------------------------------------------
  // Procedural generation
  // ------------------------------------------------------------------
  // Small seeded generator, so a vault can be described by its seed.
  function mulberry32(a) {
    return () => {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (rng, arr) => arr[Math.floor(rng() * arr.length)];
  function shuffle(rng, arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const STEP = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
  const OPP = { N: "S", S: "N", E: "W", W: "E" };

  function originalLayout() {
    const exits = {};
    for (const id of ROOM_IDS) exits[id] = { ...ROOMS[id].exits };
    return { mode: "original", pos: { ...ORIGINAL_POS }, exits, cols: 3, rows: 4 };
  }

  // Grow a new vault from the classroom: each room is dug next to one that
  // is already placed, a corridor or two may loop back, and the way out
  // opens off whichever room is farthest from the start.
  function generateLayout(rng) {
    for (let attempt = 0; attempt < 200; attempt++) {
      const pos = { classroom: [0, 0] };
      const exits = { classroom: {} };
      const taken = new Map([["0,0", "classroom"]]);
      const order = shuffle(rng, ROOM_IDS.filter((id) => id !== "classroom"));
      let ok = true;
      for (const id of order) {
        const spots = [];
        for (const from of Object.keys(pos)) {
          for (const d of DIR_ORDER) {
            const [x, y] = [pos[from][0] + STEP[d][0], pos[from][1] + STEP[d][1]];
            if (!taken.has(`${x},${y}`)) spots.push({ from, d, x, y });
          }
        }
        if (!spots.length) { ok = false; break; }
        const s = pick(rng, spots);
        pos[id] = [s.x, s.y];
        taken.set(`${s.x},${s.y}`, id);
        exits[id] = { [OPP[s.d]]: s.from };
        exits[s.from][s.d] = id;
      }
      if (!ok) continue;
      // extra corridors between neighbours that aren't joined yet
      for (const id of ROOM_IDS) {
        for (const d of DIR_ORDER) {
          const n = taken.get(`${pos[id][0] + STEP[d][0]},${pos[id][1] + STEP[d][1]}`);
          if (n && !exits[id][d] && rng() < 0.18) { exits[id][d] = n; exits[n][OPP[d]] = id; }
        }
      }
      // distances from the start
      const dist = { classroom: 0 };
      const q = ["classroom"];
      while (q.length) {
        const cur = q.shift();
        for (const d of DIR_ORDER) {
          const n = exits[cur][d];
          if (n && dist[n] === undefined) { dist[n] = dist[cur] + 1; q.push(n); }
        }
      }
      const byFar = ROOM_IDS.slice().sort((a, b) => dist[b] - dist[a] || rng() - 0.5);
      let placedExit = false;
      for (const id of byFar) {
        if (dist[id] < 2) break;
        const free = DIR_ORDER.filter((d) => !taken.has(`${pos[id][0] + STEP[d][0]},${pos[id][1] + STEP[d][1]}`));
        if (!free.length) continue;
        const d = pick(rng, free);
        pos.exit = [pos[id][0] + STEP[d][0], pos[id][1] + STEP[d][1]];
        exits[id][d] = "exit";
        placedExit = true;
        break;
      }
      if (!placedExit) continue;
      // normalise to a grid starting at 0,0 and keep it phone sized
      const xs = Object.values(pos).map((p) => p[0]);
      const ys = Object.values(pos).map((p) => p[1]);
      const minX = Math.min(...xs), minY = Math.min(...ys);
      const cols = Math.max(...xs) - minX + 1, rows = Math.max(...ys) - minY + 1;
      if (cols > 4 || rows > 4) continue;
      for (const id in pos) pos[id] = [pos[id][0] - minX, pos[id][1] - minY];
      return { mode: "generated", pos, exits, cols, rows };
    }
    return originalLayout();
  }

  // Per-run details layered on top of the original descriptions.
  const CONDITIONS = [
    "Emergency lights strobe red across the walls.",
    "Water drips steadily from a cracked pipe overhead.",
    "The air smells of scorched wiring.",
    "Overturned chairs block half the floor.",
    "A ventilation fan rattles somewhere in the ceiling.",
    "Claw marks score the door frame.",
    "The overhead lights buzz and flicker.",
    "A warning klaxon wails in the distance.",
    "Papers are scattered everywhere, as if someone left in a hurry.",
    "A thin green haze hangs near the floor.",
    "The intercom crackles with static.",
    "Something has torn the bulkhead panels loose.",
    "It's quiet here. Too quiet.",
    "Your boots crunch on broken glass.",
  ];
  const LOOT = [
    "a dented can of beans", "two bottles of clean water", "a roll of gauze", "a box of batteries",
    "a pack of iodine tablets", "a roll of duct tape", "a working flashlight", "three protein bars",
    "a first-aid kit", "a box of matches", "a wrench", "two water filter cartridges",
    "a sealed ration pack", "a coil of copper wire", "a spare gas mask filter", "a jar of peanut butter",
  ];
  const AMBUSH = [
    "Something skitters out from behind the {o}.",
    "A shape lurches out of the shadows near the {o}.",
    "You hear breathing from behind the {o}.",
    "The {o} topples over and something crawls out.",
  ];
  const OBJECTS = ["lockers", "supply crates", "far doorway", "vending machine", "desk", "maintenance hatch", "pile of debris"];

  function lootLine() {
    const items = shuffle(Math.random, LOOT).slice(0, rand(2, 3));
    return "Scavenged: " + items.slice(0, -1).join(", ") + " and " + items[items.length - 1] + ".";
  }

  // ------------------------------------------------------------------
  // State
  // ------------------------------------------------------------------
  let state = null;
  let settings = loadJSON(SETTINGS_KEY) || { sound: false, fast: false, mode: "generated" };
  if (!settings.mode) settings.mode = "generated";
  let busy = false;

  const exitsOf = (id) => (state && state.layout.exits[id]) || {};

  function newState(name, mode, seed) {
    const rng = mulberry32(seed);
    const layout = mode === "original" ? originalLayout() : generateLayout(rng);
    const rooms = {};
    const conditions = shuffle(rng, CONDITIONS);
    ROOM_IDS.forEach((id, i) => {
      // Specification B1 - Room Occupied: two in three rooms hold an enemy.
      const n = 1 + Math.floor(rng() * 3);
      rooms[id] = { occupied: n === 1 || n === 3, visited: false, condition: conditions[i] };
    });
    return {
      v: 3,
      name,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      prev: null,
      seed,
      layout,
      supplies: 0,
      turn: 0,
      current: "classroom",
      rooms,
      phase: "explore",
      combat: null,
      stats: { moves: 0, defeated: 0, lost: 0, found: 0, started: Date.now() },
      log: [],
    };
  }
  const seedLabel = (seed) => seed.toString(36).toUpperCase().padStart(6, "0").slice(-6);

  function loadJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage full or blocked */ }
  }
  function save() {
    if (!state || state.phase === "won") return;
    if (state.log.length > LOG_CAP) state.log = state.log.slice(-LOG_CAP);
    saveJSON(SAVE_KEY, state);
  }
  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch { /* ignore */ }
  }

  // ------------------------------------------------------------------
  // Terminal output with a typewriter effect
  // ------------------------------------------------------------------
  const logEl = $("log");
  const queue = [];
  let typing = false;
  let typingEl = null;

  function out(text, cls = "") {
    if (state) state.log.push([cls, text]);
    queue.push({ text, cls });
    if (!typing) pump();
  }
  function blank() { out("", ""); }

  function makeLine(cls) {
    const el = document.createElement("div");
    el.className = "line" + (cls ? " " + cls : "");
    logEl.appendChild(el);
    return el;
  }
  function scrollDown() { logEl.scrollTop = logEl.scrollHeight; }

  async function pump() {
    typing = true;
    while (queue.length) {
      const { text, cls } = queue.shift();
      const el = makeLine(cls);
      const instant = settings.fast || queue.length > 14 || cls === "ascii" || cls === "rule" || !text;
      if (instant) {
        el.textContent = text;
        scrollDown();
        continue;
      }
      typingEl = el;
      el.classList.add("cursor");
      const step = Math.max(1, Math.round(text.length / 45));
      for (let i = 0; i < text.length && typingEl === el; i += step) {
        el.textContent = text.slice(0, i + step);
        scrollDown();
        await sleep(14);
      }
      el.textContent = text;
      el.classList.remove("cursor");
      typingEl = null;
      scrollDown();
    }
    typing = false;
  }

  // Finish all pending text at once.
  function flush() {
    if (typingEl) {
      typingEl = null;
    }
    while (queue.length) {
      const { text, cls } = queue.shift();
      makeLine(cls).textContent = text;
    }
    logEl.querySelectorAll(".cursor").forEach((el) => el.classList.remove("cursor"));
    // let the pump loop notice the cancelled line and fill it in
    setTimeout(scrollDown, 0);
  }

  function renderLogInstant() {
    logEl.textContent = "";
    for (const [cls, text] of state.log) makeLine(cls).textContent = text;
    scrollDown();
  }

  // ------------------------------------------------------------------
  // Sound (tiny synth blips, off by default)
  // ------------------------------------------------------------------
  let audio = null;
  function beep(freq = 440, dur = 0.07, type = "square", vol = 0.04, when = 0) {
    if (!settings.sound) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      const t = audio.currentTime + when;
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(audio.destination);
      o.start(t); o.stop(t + dur + 0.02);
    } catch { /* no audio */ }
  }
  const sfx = {
    key: () => beep(880, 0.03, "square", 0.025),
    move: () => { beep(220, 0.06, "triangle", 0.05); beep(330, 0.06, "triangle", 0.05, 0.06); },
    supplies: () => { beep(660, 0.06); beep(990, 0.09, "square", 0.04, 0.07); },
    alarm: () => { beep(180, 0.18, "sawtooth", 0.05); beep(140, 0.22, "sawtooth", 0.05, 0.2); },
    hit: () => { beep(784, 0.07); beep(1175, 0.12, "square", 0.04, 0.08); },
    miss: () => beep(110, 0.14, "sawtooth", 0.04),
    tick: () => beep(300 + Math.random() * 400, 0.02, "square", 0.015),
    win: () => [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.16, "triangle", 0.06, i * 0.14)),
  };

  // ------------------------------------------------------------------
  // HUD, map and panels
  // ------------------------------------------------------------------
  function bump(el) { el.classList.remove("bump"); void el.offsetWidth; el.classList.add("bump"); }

  function renderHud(bumpSupplies = false) {
    const sup = $("hud-supplies");
    sup.textContent = state.supplies;
    if (bumpSupplies) bump(sup);
    const explored = ROOM_IDS.filter((id) => state.rooms[id].visited).length;
    $("hud-rooms").textContent = `${explored}/${ROOM_IDS.length}`;
    $("hud-turn").textContent = state.turn;
    const hp = $("hud-hp");
    hp.textContent = `${state.hp}/${state.maxHp}`;
    hp.classList.toggle("low", state.hp <= 10);
    $("hud-location").textContent =
      state.phase === "won" ? "OUTSIDE THE VAULT" :
      state.phase === "dead" ? "SIMULATION ENDED" :
      state.phase === "combat" ? `${state.current} · HOSTILE PRESENT` : state.current;
  }

  const SVGNS = "http://www.w3.org/2000/svg";
  function svg(tag, attrs, parent) {
    const el = document.createElementNS(SVGNS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }
  const center = (id) => [state.layout.pos[id][0] * 100 + 50, state.layout.pos[id][1] * 100 + 50];

  function renderMap() {
    const map = $("map");
    map.textContent = "";
    map.setAttribute("viewBox", `0 0 ${state.layout.cols * 100} ${state.layout.rows * 100}`);
    const seen = (id) => id === state.current || (ROOMS[id] && state.rooms[id].visited);

    // corridors
    const done = new Set();
    for (const id of ROOM_IDS) {
      for (const dir of DIR_ORDER) {
        const to = exitsOf(id)[dir];
        if (!to) continue;
        const key = [id, to].sort().join("|");
        if (done.has(key)) continue;
        done.add(key);
        const [x1, y1] = center(id), [x2, y2] = center(to);
        svg("line", { x1, y1, x2, y2, class: "corr" + (seen(id) || seen(to) ? " known" : "") }, map);
      }
    }
    // rooms
    for (const id of [...ROOM_IDS, "exit"]) {
      const [c, r] = state.layout.pos[id];
      const here = id === state.current;
      const visited = ROOMS[id] ? state.rooms[id].visited : state.phase === "won";
      const g = svg("g", {
        class: "room" + (visited ? " visited" : "") + (here ? " here" : "") + (id === "exit" ? " exit" : ""),
        "data-room": id,
      }, map);
      svg("rect", { x: c * 100 + 9, y: r * 100 + 9, width: 82, height: 82, rx: 6 }, g);
      const lines = MAP_LABEL[id];
      lines.forEach((t, i) => {
        const y = r * 100 + 50 + (i - (lines.length - 1) / 2) * 17 - (visited && ROOMS[id] ? 6 : 0);
        const tx = svg("text", { x: c * 100 + 50, y }, g);
        tx.textContent = t;
      });
      if (ROOMS[id] && visited) {
        const mark = svg("text", { x: c * 100 + 50, y: r * 100 + 76, class: "mark" }, g);
        mark.textContent = state.rooms[id].occupied ? "☠ hostile" : "+ supplies";
      }
      if (here) svg("circle", { cx: c * 100 + 80, cy: r * 100 + 20, r: 5, class: "here-dot" }, g);
      const title = svg("title", {}, g);
      title.textContent = id === "exit" ? "exit" : id;
    }
  }

  function renderPanels() {
    const p = state ? state.phase : "explore";
    const over = p === "won" || p === "dead";
    $("panel-explore").classList.toggle("hidden", p !== "explore");
    $("panel-combat").classList.toggle("hidden", p !== "combat");
    $("panel-end").classList.toggle("hidden", !over);
    $("cmdline").classList.toggle("hidden", over);
    $("combat-card").classList.toggle("hidden", p !== "combat");

    if (p === "explore") {
      const exits = exitsOf(state.current);
      document.querySelectorAll("#panel-explore .dir").forEach((b) => {
        const to = exits[b.dataset.cmd];
        b.disabled = !to;
        b.title = to ? `${DIR_NAMES[b.dataset.cmd]}: ${to}` : `No exit ${DIR_NAMES[b.dataset.cmd].toLowerCase()}`;
        b.setAttribute("aria-label", b.title);
      });
    }
    if (p === "combat") renderCombat();
  }

  function pips(have, total) { return "■".repeat(have) + "□".repeat(Math.max(0, total - have)); }
  function setBar(id, v, max) { $(id).firstElementChild.style.width = `${Math.round((100 * v) / max)}%`; }

  function renderCombat() {
    const c = state.combat;
    if (!c) return;
    $("you-hp").textContent = `${state.hp}/${state.maxHp}`;
    setBar("you-bar", state.hp, state.maxHp);
    $("foe-label").textContent = c.name.toUpperCase();
    $("foe-hp").textContent = `${c.hp}/${c.maxHp}`;
    setBar("foe-bar", c.hp, c.maxHp);
    $("ap-pips").textContent = pips(c.ap, AP_PER_TURN);
    $("ap-num").textContent = `${c.ap}/${AP_PER_TURN}`;
    const cells = [];
    for (let i = 0; i <= RANGE_MAX; i++) {
      const cls = i === 0 ? "you" : i === c.dist ? "foe" : i <= c.reach && i < c.dist ? "" : "";
      const txt = i === 0 ? "@" : i === c.dist ? c.glyph : "·";
      const threat = i > 0 && i < c.dist && c.dist - i <= c.reach ? " threat" : "";
      cells.push(`<span class="cell ${cls}${threat}">${txt}</span>`);
    }
    $("range").innerHTML = cells.join("") + `<span class="range-label">range ${c.dist}${c.brace ? " · braced" : ""}${c.aim ? ` · aim +${c.aim}` : ""}</span>`;

    $("cc-name").textContent = c.name;
    $("cc-health").textContent = `${c.hp}/${c.maxHp}`;
    $("cc-points").textContent = c.reach > 1 ? `${c.reach} paces` : "close";
    $("cc-chances").textContent = `${c.dmg[0]}-${c.dmg[1]}`;

    const box = $("cbt-actions");
    box.textContent = "";
    for (const a of ACTIONS) {
      const b = document.createElement("button");
      b.className = "key act" + (a.id === "end" ? " end" : "") + (a.id === "attack" ? " primary" : "");
      b.dataset.act = a.id;
      b.disabled = busy || !canDo(a, c);
      const extra = a.id === "attack" ? `${hitChance(c)}%` : a.id === "flee" ? `${fleeChance(c)}%` : a.id === "patch" ? "-10 sup" : "";
      b.innerHTML = `<span class="k">${a.key}</span><span class="n">${a.label}</span><span class="c">${a.ap ? a.ap + " AP" : ""}${extra ? " · " + extra : ""}</span>`;
      box.appendChild(b);
    }
  }

  function renderAll(bumpSupplies) {
    renderHud(bumpSupplies);
    renderMap();
    renderPanels();
  }

  // ------------------------------------------------------------------
  // Game logic (mirrors room / enemy / Game in textAdv.cpp)
  // ------------------------------------------------------------------

  // Specification C5 - Detailed Look
  function look() {
    const room = ROOMS[state.current];
    out(`NAME: ${room.name}`, "head");
    out(`DESCRIPTION: ${room.desc}`);
    out(state.rooms[state.current].condition, "sys");
    blank();
    displayExits();
  }

  function displayExits() {
    out("EXITS:", "head");
    const exits = exitsOf(state.current);
    for (const d of DIR_ORDER) if (exits[d]) out(`${DIR_NAMES[d]}: ${exits[d]}`);
    blank();
  }

  // Specification C4 - Abbreviated Room Description
  function displayCurrentRoom() {
    const r = state.rooms[state.current];
    if (r.visited) {
      out(`NAME: ${ROOMS[state.current].name}`, "head");
      blank();
    } else {
      look();
      r.visited = true;
    }
  }

  // Specification A4 - Treasure (Supplies)
  function addSupplies(n) {
    state.supplies += n;
    out(`${n} supplies were added for a new total of ${state.supplies} supplies`, "good");
    sfx.supplies();
  }

  function displayMap() {
    out(`You are currently in the ${ROOMS[state.current] ? ROOMS[state.current].name : "exit"}`, "sys");
    if (window.matchMedia("(max-width: 820px)").matches) openMap();
    else {
      const here = document.querySelector(".map .room.here rect");
      if (here && here.animate) here.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: 300, iterations: 3 });
    }
  }

  // Specification A2 - Add More Commands
  function promptPlayer() {
    out("Where would you like to go?", "sys");
  }

  function enterRoom() {
    displayCurrentRoom();
    if (state.rooms[state.current].occupied) {
      startCombat();
    } else {
      out("You found 15 supplies!", "good");
      out(lootLine(), "sys");
      state.stats.found += 15;
      addSupplies(15);
      promptPlayer();
      renderAll(true);
    }
    save();
  }

  function move(dir) {
    const to = exitsOf(state.current)[dir];
    if (!to) {
      out(`You can't go ${DIR_NAMES[dir].toLowerCase()} from the ${ROOMS[state.current].name}.`, "sys");
      return;
    }
    sfx.move();
    state.stats.moves++;
    out("----------------------------", "rule");
    if (to === "exit") return escape();
    state.prev = state.current;
    state.current = to;
    renderAll();
    enterRoom();
  }

  function escape() {
    state.current = "exit";
    state.phase = "won";
    out(EXIT.desc, "head");
    blank();
    out(`${state.name}, you have successfully escaped the vault with ${state.supplies} supplies!`, "win");
    blank();
    const s = state.stats;
    const explored = ROOM_IDS.filter((id) => state.rooms[id].visited).length;
    out(`Rooms explored: ${explored}/${ROOM_IDS.length}   Moves: ${s.moves}   Turns: ${state.turn}`, "sys");
    out(`Enemies defeated: ${s.defeated}   Fights fled: ${s.lost}   HP left: ${state.hp}/${state.maxHp}   Supplies scavenged: ${s.found}`, "sys");
    out(state.layout.mode === "original" ? "Vault: original layout" : `Vault: generated, seed ${seedLabel(state.seed)}`, "sys");
    const best = loadJSON(BEST_KEY);
    if (!best || state.supplies > best.supplies) {
      saveJSON(BEST_KEY, { supplies: state.supplies, name: state.name, at: Date.now() });
      if (best) out(`New best run! (previous: ${best.supplies} supplies)`, "good");
    } else {
      out(`Best run on this device: ${best.supplies} supplies (${best.name})`, "sys");
    }
    sfx.win();
    clearSave();
    renderAll();
  }

  // Specification A3 - Combat, rebuilt as turn-based tactical combat.
  // Each round you spend action points (AP); then the enemy takes its turn.
  const PLAYER_MAX_HP = 30;
  const AP_PER_TURN = 6;
  const RANGE_MAX = 6;
  const ACTIONS = [
    { id: "attack", key: "1", label: "Attack", ap: 3 },
    { id: "aim", key: "2", label: "Aim", ap: 1 },
    { id: "close", key: "3", label: "Close in", ap: 1 },
    { id: "back", key: "4", label: "Back off", ap: 1 },
    { id: "brace", key: "5", label: "Brace", ap: 2 },
    { id: "patch", key: "6", label: "Patch up", ap: 2 },
    { id: "flee", key: "7", label: "Flee", ap: 3 },
    { id: "end", key: "0", label: "End turn", ap: 0 },
  ];
  const ACT_WORDS = {
    attack: ["a", "attack", "shoot", "fire", "hit"], aim: ["aim", "i"], close: ["close", "close in", "advance", "c"],
    back: ["back", "back off", "retreat", "b"], brace: ["brace", "defend", "guard", "d"], patch: ["patch", "patch up", "heal", "p"],
    flee: ["flee", "run", "f"], end: ["end", "end turn", "wait", "pass"],
  };
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const hitChance = (c) => clamp(92 - 10 * (c.dist - 1) + 15 * c.aim - c.evade, 5, 95);
  const fleeChance = (c) => clamp(20 + 12 * c.dist, 10, 90);

  function canDo(a, c) {
    if (c.ap < a.ap) return false;
    switch (a.id) {
      case "aim": return c.aim < 2;
      case "close": return c.dist > 1;
      case "back": return c.dist < RANGE_MAX;
      case "brace": return !c.brace;
      case "patch": return state.supplies >= 10 && state.hp < state.maxHp;
      default: return true;
    }
  }

  function startCombat() {
    const e = ENEMIES[rand(0, ENEMIES.length - 1)];
    out(pick(Math.random, AMBUSH).replace("{o}", pick(Math.random, OBJECTS)), "sys");
    out(`An enemy has been spotted! It is a ${e.name} with a health of ${e.hp}`, "danger");
    blank();
    const c = {
      ...e,
      maxHp: e.hp,
      dist: rand(2, 5),
      ap: AP_PER_TURN,
      aim: 0,
      brace: false,
      round: 1,
    };
    state.combat = c;
    state.phase = "combat";
    out(`It is ${c.dist} paces away. ${c.reach > 1 ? `It can strike from ${c.reach} paces.` : "It has to get close to hurt you."}`);
    out(`Round 1. You have ${AP_PER_TURN} AP.`, "sys");
    sfx.alarm();
    renderAll();
    save();
  }

  async function act(id) {
    const c = state.combat;
    if (!c || busy) return;
    const a = ACTIONS.find((x) => x.id === id);
    if (!a) return;
    flush();
    if (!canDo(a, c)) {
      out(a.label.toUpperCase(), "cmd");
      out(c.ap < a.ap ? `Not enough AP for that (${a.ap} needed, ${c.ap} left).` : `You can't ${a.label.toLowerCase()} right now.`, "sys");
      return;
    }
    busy = true;
    out(a.label.toUpperCase(), "cmd");
    c.ap -= a.ap;

    if (id === "attack") {
      const chance = hitChance(c);
      const crit = Math.random() < 0.08 + 0.06 * c.aim;
      c.aim = 0;
      if (rand(1, 100) <= chance) {
        let dmg = rand(4, 7);
        if (crit) dmg *= 2;
        c.hp = Math.max(0, c.hp - dmg);
        out(`${crit ? "Critical hit! " : ""}You hit the ${c.name} for ${dmg} damage. (${chance}% shot)`, "good");
        sfx.hit();
        flash("foe");
      } else {
        out(`You miss. (${chance}% shot)`, "sys");
        sfx.miss();
      }
    } else if (id === "aim") {
      c.aim++;
      out(`You steady your aim. Next shot: ${hitChance(c)}%.`);
    } else if (id === "close") {
      c.dist--;
      out(`You close in. Range ${c.dist}.`);
      sfx.move();
    } else if (id === "back") {
      c.dist++;
      out(`You back off. Range ${c.dist}.`);
      sfx.move();
    } else if (id === "brace") {
      c.brace = true;
      out("You brace behind cover. Incoming damage is halved this round.");
    } else if (id === "patch") {
      const heal = Math.min(8, state.maxHp - state.hp);
      state.supplies -= 10;
      state.hp += heal;
      out(`You spend 10 supplies to patch yourself up. +${heal} HP.`, "good");
      sfx.supplies();
    } else if (id === "flee") {
      const chance = fleeChance(c);
      if (rand(1, 100) <= chance) {
        busy = false;
        return fleeCombat();
      }
      out(`You try to break away, but the ${c.name} cuts you off. (${chance}% chance)`, "danger");
    }

    if (c.hp <= 0) { busy = false; return winCombat(); }
    renderAll(id === "patch");
    if (c.ap === 0 || id === "end" || !ACTIONS.some((x) => x.id !== "end" && canDo(x, c))) {
      await sleep(settings.fast ? 60 : 450);
      enemyTurn();
    }
    busy = false;
    if (state.phase === "combat") renderCombat();
    save();
  }

  function enemyTurn() {
    const c = state.combat;
    out(`— ${c.name} —`, "rule");
    if (c.dist > c.reach) {
      const steps = Math.min(c.speed, c.dist - c.reach);
      c.dist -= steps;
      out(`The ${c.name} closes in. Range ${c.dist}.`);
    }
    if (c.dist <= c.reach) {
      const chance = clamp(c.acc - 5 * (c.dist - 1), 5, 95);
      if (rand(1, 100) <= chance) {
        let dmg = rand(c.dmg[0], c.dmg[1]);
        if (c.brace) dmg = Math.ceil(dmg / 2);
        state.hp = Math.max(0, state.hp - dmg);
        out(`The ${c.name} hits you for ${dmg} damage${c.brace ? " (braced)" : ""}.`, "danger");
        sfx.alarm();
        flash("you");
      } else {
        out(`The ${c.name} misses.`, "sys");
      }
    }
    if (state.hp <= 0) return die();
    c.round++;
    c.ap = AP_PER_TURN;
    c.brace = false;
    state.turn++;
    out(`Round ${c.round}. You have ${AP_PER_TURN} AP.`, "sys");
    renderAll();
  }

  function winCombat() {
    const c = state.combat;
    const loot = 10 * c.health;
    out(`The ${c.name} goes down.`, "good");
    out(`Congrats! You looted ${loot} supplies!`, "good");
    state.stats.defeated++;
    state.turn++;
    addSupplies(loot);
    state.combat = null;
    state.phase = "explore";
    blank();
    promptPlayer();
    renderAll(true);
    save();
  }

  function fleeCombat() {
    const c = state.combat;
    const exits = exitsOf(state.current);
    const options = DIR_ORDER.map((d) => exits[d]).filter((r) => r && r !== "exit");
    const dest = options.includes(state.prev) ? state.prev : pick(Math.random, options);
    out(`You break away from the ${c.name} and retreat to the ${dest}.`, "good");
    state.stats.lost++;
    state.turn++;
    state.combat = null;
    state.phase = "explore";
    out("----------------------------", "rule");
    state.prev = state.current;
    state.current = dest;
    renderAll();
    enterRoom();
  }

  function die() {
    state.phase = "dead";
    const c = state.combat;
    state.combat = null;
    blank();
    out(`The ${c.name} is too much. ${state.name}, you didn't make it out of the vault.`, "danger");
    out("SIMULATION FAILED", "win");
    blank();
    const s = state.stats;
    const explored = ROOM_IDS.filter((id) => state.rooms[id].visited).length;
    out(`Rooms explored: ${explored}/${ROOM_IDS.length}   Turns: ${state.turn}   Supplies: ${state.supplies}`, "sys");
    out(`Enemies defeated: ${s.defeated}   Fights fled: ${s.lost}`, "sys");
    sfx.miss();
    clearSave();
    renderAll();
  }

  function flash(who) {
    const el = $(who === "you" ? "you-bar" : "foe-bar");
    if (el && el.animate) el.animate([{ filter: "brightness(3)" }, { filter: "none" }], { duration: 350 });
  }

  // ------------------------------------------------------------------
  // Commands
  // ------------------------------------------------------------------
  const ALIASES = {
    N: ["n", "north", "go north", "up"],
    S: ["s", "south", "go south", "down"],
    E: ["e", "east", "go east", "right"],
    W: ["w", "west", "go west", "left"],
    L: ["l", "look", "look around"],
    X: ["x", "exits", "exit", "doors"],
    M: ["m", "map"],
    H: ["h", "help", "?", "commands"],
  };
  function parse(raw) {
    const s = raw.trim().toLowerCase().replace(/\s+/g, " ");
    for (const k in ALIASES) if (ALIASES[k].includes(s)) return k;
    // Original behaviour: only the first character counts.
    const first = s.charAt(0).toUpperCase();
    if ("NSEWLXM".includes(first) && s.length > 0 && !s.includes(" ")) return first;
    return null;
  }

  function showHelp() {
    out("COMMANDS", "head");
    out("To Move: (N, S, E, W)");
    out("To Look: (L)");
    out("To View Exits: (X)");
    out("To View Map: (M)");
    out("Fights are turn-based. Each round you get 6 AP to spend, then the enemy acts:", "sys");
    out("1 Attack (3 AP)  2 Aim (1)  3 Close in (1)  4 Back off (1)", "sys");
    out("5 Brace (2)  6 Patch up (2 AP, 10 supplies)  7 Flee (3)  0 End turn", "sys");
    out("Closer is easier to hit, but most enemies can only hurt you up close.", "sys");
    out("Keyboard: press the letter keys directly, or / to type.", "sys");
    blank();
  }

  function command(raw) {
    if (!state) return;
    flush();
    const text = String(raw).trim();
    if (!text) return;
    sfx.key();

    if (state.phase === "combat") {
      const t = text.toLowerCase();
      const byKey = ACTIONS.find((a) => a.key === t);
      if (byKey) return act(byKey.id);
      for (const id in ACT_WORDS) if (ACT_WORDS[id].includes(t)) return act(id);
      const k = parse(text);
      if (k === "H") { out(text.toUpperCase(), "cmd"); return showHelp(); }
      if (k === "M") { out(text.toUpperCase(), "cmd"); return displayMap(); }
      out(text.toUpperCase(), "cmd");
      out("In a fight: 1 Attack, 2 Aim, 3 Close in, 4 Back off, 5 Brace, 6 Patch up, 7 Flee, 0 End turn.", "sys");
      return;
    }
    if (state.phase !== "explore") return;

    const k = parse(text);
    if (k && k !== "H" && k !== "M") state.turn++;
    out(k && k.length === 1 && text.length <= 2 ? k : text.toUpperCase(), "cmd");
    // Specification C3 - Input Validation
    switch (k) {
      case "L": look(); break;
      case "X": displayExits(); break;
      case "M": displayMap(); break;
      case "H": showHelp(); break;
      case "N": case "S": case "E": case "W": move(k); break;
      default:
        out("Please enter a valid command (N, S, E, W, L, X, or M), or HELP.", "sys");
    }
    save();
  }

  // ------------------------------------------------------------------
  // Screens
  // ------------------------------------------------------------------
  const side = $("side");
  function openMap() { side.classList.add("open"); }
  function closeMap() { side.classList.remove("open"); }

  function showTitle() {
    $("screen-title").classList.remove("hidden");
    const saved = loadJSON(SAVE_KEY);
    const canContinue = saved && saved.v === 3 && (saved.phase === "explore" || saved.phase === "combat");
    $("btn-continue").classList.toggle("hidden", !canContinue);
    if (canContinue) $("btn-continue").textContent = `Continue as ${saved.name}`;
    $("btn-new").classList.toggle("primary", !canContinue);
    $("title-actions").classList.remove("hidden");
    $("name-form").classList.add("hidden");
    const best = loadJSON(BEST_KEY);
    $("best").textContent = best ? `Best escape on this device: ${best.supplies} supplies (${best.name})` : "";
    bootText();
  }

  async function bootText() {
    const el = $("boot-lines");
    const lines = [
      `${COMPANY.toUpperCase()} DDS TERMINAL`,
      "MEMORY CHECK ........................ 640K OK",
      "LIFE SUPPORT ........................ ONLINE",
      "SECTOR SCAN ......................... 6 ROOMS",
      "VAULT DOOR INTEGRITY ................ 0%",
      "** BREACH DETECTED: LOADING SIMULATION **",
    ];
    el.textContent = "";
    for (const l of lines) {
      if (settings.fast) { el.textContent += l + "\n"; continue; }
      for (let i = 0; i <= l.length; i += 3) {
        el.textContent = el.textContent.replace(/[^\n]*$/, "") + l.slice(0, i);
        await sleep(10);
      }
      el.textContent = el.textContent.replace(/[^\n]*$/, "") + l + "\n";
      await sleep(120);
    }
  }

  function askName() {
    $("title-actions").classList.add("hidden");
    $("name-form").classList.remove("hidden");
    const input = $("name-input");
    input.value = "";
    const radio = document.querySelector(`input[name="mode"][value="${settings.mode}"]`);
    if (radio) radio.checked = true;
    input.focus();
  }

  function begin(name) {
    clearSave();
    const seed = (Math.random() * 0x7fffffff) | 0;
    state = newState(name, settings.mode, seed);
    $("screen-title").classList.add("hidden");
    logEl.textContent = "";
    // Program Welcome
    out(`${COMPANY}' Disaster Defense Simulation (DDS)`, "head");
    out("=".repeat(COMPANY.length + 38), "rule");
    out("The vault has been compromised.");
    out("Goal: get out of the vault alive.");
    blank();
    // Specification C2 - Player Name
    out(`${name}, the vault door has been breached and mutated creatures are flooding inside! ${name}, we must escape or risk being trapped with limited supplies.`);
    blank();
    out(state.layout.mode === "original"
      ? "Loading the original vault layout."
      : `Generating vault layout... seed ${seedLabel(state.seed)}. No two vaults are alike.`, "sys");
    out(`You are currently in the ${ROOMS[state.current].name}`, "sys");
    blank();
    renderAll();
    enterRoom();
  }

  function resume() {
    const saved = loadJSON(SAVE_KEY);
    if (!saved || saved.v !== 3) return showTitle();
    state = saved;
    $("screen-title").classList.add("hidden");
    renderLogInstant();
    out("— session restored —", "sys");
    if (state.phase === "combat") out(`The ${state.combat.name} is still here. Round ${state.combat.round}, ${state.combat.ap} AP left.`, "danger");
    renderAll();
  }

  function openMenu() {
    $("m-sound").checked = !!settings.sound;
    $("m-fast").checked = !!settings.fast;
    $("screen-menu").classList.remove("hidden");
    $("m-resume").focus();
  }
  function closeMenu() { $("screen-menu").classList.add("hidden"); }

  // ------------------------------------------------------------------
  // Wiring
  // ------------------------------------------------------------------
  document.addEventListener("click", (e) => {
    const cmd = e.target.closest("[data-cmd]");
    if (cmd && !cmd.disabled) { command(cmd.dataset.cmd); return; }
    const a = e.target.closest("[data-act]");
    if (a && !a.disabled) { sfx.key(); act(a.dataset.act); return; }
    const room = e.target.closest(".map .room");
    if (room && state && state.phase === "explore") {
      const target = room.dataset.room;
      const exits = exitsOf(state.current);
      const dir = DIR_ORDER.find((d) => exits[d] === target);
      if (dir) { closeMap(); command(dir); }
    }
  });

  logEl.addEventListener("click", flush);

  $("cmdline").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = $("cmd");
    const v = input.value;
    input.value = "";
    command(v);
  });

  $("btn-new").addEventListener("click", askName);
  $("btn-continue").addEventListener("click", resume);
  $("name-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const modeEl = document.querySelector('input[name="mode"]:checked');
    settings.mode = modeEl ? modeEl.value : "generated";
    saveJSON(SETTINGS_KEY, settings);
    const raw = $("name-input").value.trim();
    // "What is your name? (1 word)": like cin >> playerName, keep the first word.
    const name = (raw.split(/\s+/)[0] || "").replace(/[<>]/g, "").slice(0, 16);
    if (!name) return;
    begin(name);
  });
  $("btn-again").addEventListener("click", () => { state = null; showTitle(); });

  $("btn-map-toggle").addEventListener("click", () => side.classList.toggle("open"));
  $("btn-map-close").addEventListener("click", closeMap);
  $("btn-menu").addEventListener("click", openMenu);
  $("m-resume").addEventListener("click", closeMenu);
  $("m-help").addEventListener("click", () => { closeMenu(); if (state) showHelp(); });
  $("m-sound").addEventListener("change", (e) => { settings.sound = e.target.checked; saveJSON(SETTINGS_KEY, settings); sfx.key(); });
  $("m-fast").addEventListener("change", (e) => { settings.fast = e.target.checked; saveJSON(SETTINGS_KEY, settings); });
  // Two-step confirm built into the button (no browser dialogs needed).
  let restartArmed = null;
  $("m-restart").addEventListener("click", () => {
    const btn = $("m-restart");
    if (!restartArmed) {
      btn.textContent = "Tap again to erase this run";
      restartArmed = setTimeout(() => { restartArmed = null; btn.textContent = "Abandon run and start over"; }, 4000);
      return;
    }
    clearTimeout(restartArmed); restartArmed = null;
    btn.textContent = "Abandon run and start over";
    closeMenu();
    clearSave();
    state = null;
    logEl.textContent = "";
    showTitle();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { closeMenu(); closeMap(); return; }
    const inField = e.target instanceof Element && e.target.matches("input, textarea");
    if (inField || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!$("screen-title").classList.contains("hidden") || !$("screen-menu").classList.contains("hidden")) return;
    if (!state) return;
    if (e.key === "/" || e.key === "Enter") {
      if (!$("cmdline").classList.contains("hidden")) { e.preventDefault(); $("cmd").focus(); }
      return;
    }
    const k = e.key.toUpperCase();
    if (state.phase === "combat" && /^[0-7]$/.test(e.key)) { e.preventDefault(); command(e.key); return; }
    if (state.phase === "explore") {
      const map = { ARROWUP: "N", ARROWDOWN: "S", ARROWRIGHT: "E", ARROWLEFT: "W" };
      const c = map[k] || ("NSEWLXMH".includes(k) && k.length === 1 ? k : null);
      if (c) {
        e.preventDefault();
        if ("NSEW".includes(c) && !exitsOf(state.current)[c]) {
          flush();
          out(c, "cmd");
          out(`You can't go ${DIR_NAMES[c].toLowerCase()} from the ${ROOMS[state.current].name}.`, "sys");
          return;
        }
        command(c);
      }
    }
  });

  // Save on the way out, in case the tab closes mid-typing.
  window.addEventListener("pagehide", save);

  showTitle();
})();
