/*
  Vault Technologies' Disaster Defense Simulation (DDS), browser edition
  Ported from textAdv.cpp (Brandon George, CISP360, 12/15/18).

  The rooms, their descriptions and connections, the five enemy tiers,
  the supplies rules and the escape story come from the original C++
  program. Each run now simulates one vault disaster, and fights are
  turn-based with action points. Spec labels from the assignment are
  kept next to the code they belong to.
*/
(() => {
  "use strict";

  // The company name in one place, so it's easy to change.
  const COMPANY = "Vault Technologies";

  // ------------------------------------------------------------------
  // World data (from textAdv.cpp main())
  // ------------------------------------------------------------------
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
  // health is the original 1-5 tier and still sets the loot (10 x health).
  const ENEMIES = [
    { name: "mutated insect", health: 1, hp: 6, dmg: [2, 4], acc: 75, reach: 1, speed: 2, evade: 15, glyph: "ж" },
    { name: "feral crawler", health: 2, hp: 12, dmg: [3, 5], acc: 70, reach: 1, speed: 2, evade: 5, glyph: "&" },
    { name: "glowing crawler", health: 3, hp: 16, dmg: [3, 6], acc: 65, reach: 3, speed: 1, evade: 5, glyph: "§" },
    { name: "legendary glowing crawler", health: 4, hp: 24, dmg: [4, 7], acc: 70, reach: 3, speed: 1, evade: 10, glyph: "Ж" },
    { name: "hulking mutant", health: 5, hp: 32, dmg: [6, 11], acc: 65, reach: 1, speed: 1, evade: 0, glyph: "M" },
  ];

  // Weapons trade action points, damage and range against each other.
  // falloff: hit chance lost per pace; close: penalty at point-blank range.
  const WEAPONS = {
    pistol: { name: "service pistol", short: "Pistol", ap: 3, dmg: [4, 7], falloff: 10, max: 6, close: 0, note: "all-rounder" },
    knife: { name: "combat knife", short: "Knife", ap: 2, dmg: [4, 6], falloff: 0, max: 1, close: 0, note: "cheap, point-blank only" },
    nailgun: { name: "nail gun", short: "Nail gun", ap: 2, dmg: [2, 5], falloff: 6, max: 5, close: 0, note: "cheap, light hits" },
    scatter: { name: "scattergun", short: "Scattergun", ap: 4, dmg: [7, 12], falloff: 22, max: 3, close: 0, note: "brutal up close" },
    rifle: { name: "hunting rifle", short: "Rifle", ap: 4, dmg: [8, 12], falloff: 3, max: 6, close: 20, note: "accurate at range" },
  };

  // Perks: pick one of three after every fight you win.
  const PERKS = {
    quick: { name: "Quick hands", text: "+1 AP every round" },
    steady: { name: "Steady aim", text: "Aim adds +25% instead of +15%" },
    tough: { name: "Thick skin", text: "+6 max HP, and heal 6 now" },
    medic: { name: "Field medic", text: "Patch up heals 12 instead of 8" },
    scav: { name: "Scavenger", text: "+10 supplies from every empty room" },
    feet: { name: "Light feet", text: "+20% to flee, and back off is free once a round" },
    marks: { name: "Marksman", text: "+10% critical hit chance" },
    hard: { name: "Hard target", text: "Enemies are 10% less likely to hit you" },
    brawl: { name: "Brawler", text: "+3 damage at point-blank range" },
    hazmat: { name: "Hazard training", text: "Take 1 less damage from the disaster, and air or contamination builds slower" },
  };

  // Words for the terminal access codes.
  const CODE_WORDS = [
    "VENT", "PUMP", "CODE", "LOCK", "DOOR", "FUSE", "CORE", "GRID", "SEAL", "WIRE", "TANK", "PIPE", "HULL",
    "BOLT", "GATE", "RAIL", "DUCT", "FLUX", "COIL", "LAMP", "SAFE", "BULB", "CELL", "VOLT", "WATT", "SUIT",
    "MASK", "BUNK", "FOOD", "DRUM", "BEAM", "DIAL", "PORT", "HOSE", "TAPE", "RUST", "KEYS", "WELD",
  ];

  const SAVE_KEY = "vtdds.save.v4";
  const BEST_KEY = "vtdds.best.v1";
  const DAILY_KEY = "vtdds.daily.v1";
  const SETTINGS_KEY = "vtdds.settings.v1";
  const LOG_CAP = 300;
  const PLAYER_MAX_HP = 30;
  const AP_PER_TURN = 6;
  const RANGE_MAX = 6;

  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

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
    "Emergency lights strobe across the walls.",
    "Water drips steadily from a cracked pipe overhead.",
    "The air smells of scorched wiring.",
    "Overturned chairs block half the floor.",
    "A ventilation fan rattles somewhere in the ceiling.",
    "Claw marks score the door frame.",
    "The overhead lights buzz and flicker.",
    "A warning klaxon wails in the distance.",
    "Papers are scattered everywhere, as if someone left in a hurry.",
    "A thin haze hangs near the floor.",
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

  // ------------------------------------------------------------------
  // Disaster scenarios: each run simulates one vault disaster.
  // ------------------------------------------------------------------
  // hazard: a room condition that spreads; meter: a gauge that runs down
  // or builds up; terminal: what the disaster-control terminal does.
  const SCENARIOS = {
    breach: {
      name: "Vault door breach",
      short: "BREACH",
      enemyOdds: 2 / 3,
      intro: (n) => `${n}, the vault door has been breached and mutated creatures are flooding inside! ${n}, we must escape or risk being trapped with limited supplies.`,
      goal: "Get out of the vault alive.",
      terminal: { name: "Security lockdown", text: "Seal the corridors behind you: fewer creatures in empty rooms." },
    },
    fire: {
      name: "Electrical fire",
      short: "FIRE",
      hazard: "fire", label: "FIRE", spread: 0.17, seeds: 1, dmg: [2, 4],
      enemyOdds: 1 / 3,
      intro: (n) => `${n}, a short in the main power bus has started an electrical fire, and it is spreading room to room! ${n}, get out before the flames reach you.`,
      goal: "Escape before the fire spreads. Burning rooms hurt every turn.",
      terminal: { name: "Sprinkler control", text: "Put out every fire and stop the spread." },
      sense: (r) => `Smoke alarms: the ${r} is on fire.`,
      hurt: "The flames sear you",
      death: "The fire closes in around you.",
    },
    flood: {
      name: "Burst water main",
      short: "FLOOD",
      hazard: "flood", label: "FLOOD", spread: 0.18, seeds: 1, dmg: [1, 2],
      enemyOdds: 1 / 3,
      intro: (n) => `${n}, the main water line has burst and the lower levels are flooding fast! ${n}, move before the water cuts us off.`,
      goal: "Escape the rising water. Flooded rooms hurt and take two turns to wade out of.",
      terminal: { name: "Pump control", text: "Drain every flooded room and stop the water." },
      sense: (r) => `Water sensors: the ${r} is flooding.`,
      hurt: "The icy water drags at you",
      death: "The water rises over your head.",
    },
    power: {
      name: "Reactor failure",
      short: "BLACKOUT",
      hazard: "dark", label: "DARK", allDark: true, sealed: true,
      enemyOdds: 1 / 2,
      intro: (n) => `${n}, the reactor has scrammed and the vault is in total darkness! ${n}, the exit seals without power. Restart the reactor in the power-room, then get out.`,
      goal: "Restart the reactor at the power-room terminal to unseal the exit. Fighting in the dark is harder.",
      terminal: { name: "Reactor restart", text: "Restore power, light the vault and unseal the exit." },
      death: "You collapse somewhere in the dark.",
    },
    air: {
      name: "Air system failure",
      short: "AIR",
      meter: "o2", o2: 40,
      enemyOdds: 1 / 3,
      intro: (n) => `${n}, the air scrubbers have failed and the oxygen is running out! ${n}, keep moving and find air wherever you can.`,
      goal: "Escape before the air runs out. Every turn uses oxygen; at zero you lose HP.",
      terminal: { name: "Scrubber override", text: "Restart a scrubber: +25 oxygen." },
      death: "Your lungs give out.",
    },
    contam: {
      name: "Contamination leak",
      short: "CONTAMINATION",
      hazard: "contam", label: "TOXIC", spread: 0.12, seeds: 2, meter: "rad",
      enemyOdds: 1 / 3,
      intro: (n) => `${n}, a containment tank has ruptured and toxic waste is leaking through the vents! ${n}, limit your exposure and get out.`,
      goal: "Escape while limiting exposure. Contaminated rooms raise your dose; every 25 dose costs max HP. The living quarters showers clean you off.",
      terminal: { name: "Decontamination cycle", text: "Purge the contamination and clear your dose." },
      sense: (r) => `Contamination alert: the ${r} is contaminated.`,
      death: "The contamination overwhelms you.",
    },
    collapse: {
      name: "Structural collapse",
      short: "COLLAPSE",
      rubble: 2,
      enemyOdds: 1 / 3,
      intro: (n) => `${n}, a quake has cracked the vault's support columns and the ceilings are coming down! ${n}, dig through and get out before the next aftershock.`,
      goal: "Escape the collapsing vault. Rubble blocks some corridors, and aftershocks hit without warning.",
      terminal: { name: "Seismic bracing", text: "Brace the structure: no more aftershocks." },
      hurt: "Falling debris strikes you",
      death: "The ceiling gives way on top of you.",
    },
  };
  const SCENARIO_IDS = Object.keys(SCENARIOS);

  // ------------------------------------------------------------------
  // Random events between rooms
  // ------------------------------------------------------------------
  // Each choice returns what happens next: "enter" (go on into the room),
  // "fight" (go on, and something attacks), "hack" (a terminal puzzle)
  // or "back" (stay where you are).
  const EVENTS = [
    {
      id: "jammed", text: "The door ahead is jammed halfway open.",
      choices: [
        { label: "Force it open", run: () => {
          if (roll(70)) { out("It grinds open."); return "enter"; }
          hurt(rand(2, 4), "You wrench your shoulder"); return "enter"; } },
        { label: "Squeeze through slowly (2 turns)", run: () => { out("You work your way through the gap."); tick(); tick(); return "enter"; } },
      ],
    },
    {
      id: "survivor", text: "A wounded resident is slumped against the wall, clutching a bag.",
      choices: [
        { label: "Share 20 supplies", ok: () => state.supplies >= 20, run: () => {
          state.supplies -= 20;
          out("They thank you and press something into your hands.", "good");
          if (!giveWeapon()) { addSupplies(35); }
          return "enter"; } },
        { label: "Leave them", run: () => { out("You keep moving. Their eyes follow you."); return "enter"; } },
      ],
    },
    {
      id: "locker", text: "A maintenance locker hangs open, its padlock rusted through.",
      choices: [
        { label: "Pry it open", run: () => {
          const r = rand(1, 100);
          if (r <= 50) { out("Inside: a stash someone forgot."); addSupplies(20); return "enter"; }
          if (r <= 75) { if (giveWeapon()) return "enter"; addSupplies(20); return "enter"; }
          out("The noise draws something out of the dark!", "danger"); return "fight"; } },
        { label: "Leave it", run: () => "enter" },
      ],
    },
    {
      id: "terminal", text: "A cracked wall terminal flickers in the corridor. Its supply cache is still locked.",
      choices: [
        { label: "Crack the access code", run: () => "hack" },
        { label: "Ignore it", run: () => "enter" },
      ],
    },
    {
      id: "aid", text: "A first-aid station hangs on the wall, mostly picked over.",
      choices: [
        { label: "Search it carefully (2 turns)", run: () => { tick(); tick(); heal(8); return "enter"; } },
        { label: "Grab what's on top", run: () => { heal(3); return "enter"; } },
      ],
    },
    {
      id: "claws", scen: ["breach"], text: "Fresh claw marks lead into a side room. Something is feeding in there.",
      choices: [
        { label: "Ambush it", run: () => { state.flags.bonusLoot = true; out("You creep in, weapon ready."); return "fight"; } },
        { label: "Sneak past", run: () => "enter" },
      ],
    },
    {
      id: "flames", scen: ["fire"], text: "Flames lick across the corridor ceiling. A fire extinguisher hangs on the wall.",
      choices: [
        { label: "Run through", run: () => { hurt(rand(2, 5), "The heat blisters your skin"); return "enter"; } },
        { label: "Use the extinguisher (2 turns)", run: () => { tick(); tick(); clearHazardAt(state.pending); out(`You smother the flames${state.pending ? " in the " + state.pending : ""}.`, "good"); return "enter"; } },
      ],
    },
    {
      id: "valve", scen: ["flood"], text: "Water is gushing from a ruptured pipe. A shutoff valve is half underwater.",
      choices: [
        { label: "Shut the valve (2 turns)", run: () => { tick(); tick(); if (roll(60)) { state.flags.calm = 5; out("The valve groans shut. The water slows.", "good"); } else out("It won't budge."); return "enter"; } },
        { label: "Wade on", run: () => "enter" },
      ],
    },
    {
      id: "dark", scen: ["power"], text: "Pitch black. Something is breathing nearby.",
      choices: [
        { label: "Wait for your eyes to adjust", run: () => { tick(); out("Shapes come into focus. Nothing's there. You think."); return "enter"; } },
        { label: "Push on", run: () => { if (roll(45)) { out("It lunges out of the dark!", "danger"); return "fight"; } return "enter"; } },
      ],
    },
    {
      id: "airlocker", scen: ["air"], text: "An emergency air locker, its seal still intact.",
      choices: [
        { label: "Break the seal properly (2 turns)", run: () => { tick(); tick(); addO2(18); return "enter"; } },
        { label: "Rip it open and run", run: () => { addO2(8); return "enter"; } },
      ],
    },
    {
      id: "shower", scen: ["contam"], text: "A decontamination stall, still running.",
      choices: [
        { label: "Scrub down (2 turns)", run: () => { tick(); tick(); state.rad = Math.max(0, state.rad - 30); applyRad(); out("You scrub off the worst of it.", "good"); return "enter"; } },
        { label: "Skip it", run: () => "enter" },
      ],
    },
    {
      id: "ceiling", scen: ["collapse"], text: "The ceiling groans and dust rains down on you.",
      choices: [
        { label: "Sprint", run: () => { if (roll(50)) hurt(rand(2, 5), "A slab clips you"); else out("You make it through as it comes down behind you."); return "enter"; } },
        { label: "Brace and wait it out (2 turns)", run: () => { tick(); tick(); out("It settles. You go on."); return "enter"; } },
      ],
    },
  ];

  // ------------------------------------------------------------------
  // State and randomness
  // ------------------------------------------------------------------
  let state = null;
  let settings = loadJSON(SETTINGS_KEY) || { sound: false, fast: false, mode: "generated" };
  if (!settings.mode) settings.mode = "generated";
  let busy = false;

  // All in-run randomness comes from the run's own seeded generator, so a
  // daily vault plays out the same for everyone who makes the same moves.
  function rnd() {
    if (!state) return Math.random();
    state.rs = (state.rs + 0x6d2b79f5) | 0;
    let t = Math.imul(state.rs ^ (state.rs >>> 15), 1 | state.rs);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const rand = (lo, hi) => lo + Math.floor(rnd() * (hi - lo + 1));
  const roll = (pct) => rand(1, 100) <= pct;
  const any = (arr) => arr[Math.floor(rnd() * arr.length)];

  const exitsOf = (id) => (state && state.layout.exits[id]) || {};
  const scen = () => SCENARIOS[state.scenario];
  const has = (perk) => state.perks.includes(perk);
  const weapon = () => WEAPONS[state.weapons[state.weapon]];
  const corridorKey = (a, b) => [a, b].sort().join("|");
  const isBlocked = (a, b) => !!state.layout.blocked && !!state.layout.blocked[corridorKey(a, b)];
  const roomName = (id) => (ROOMS[id] ? ROOMS[id].name : "exit");
  const seedLabel = (seed) => (seed >>> 0).toString(36).toUpperCase().padStart(6, "0").slice(-6);
  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }
  function hashString(s) {
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }

  function newState(name, mode) {
    const daily = mode === "daily" ? todayKey() : null;
    const seed = daily ? hashString("vtdds:" + daily) : (Math.random() * 0x7fffffff) | 0;
    const rng = mulberry32(seed);
    const layout = mode === "original" ? originalLayout() : generateLayout(rng);
    let scenario = mode === "original" ? "breach" : pick(rng, SCENARIO_IDS);
    // ?scenario=fire (etc.) picks the disaster for a generated run, for testing.
    const forced = new URLSearchParams(location.search).get("scenario");
    if (mode === "generated" && SCENARIOS[forced]) scenario = forced;
    const S = SCENARIOS[scenario];
    const rooms = {};
    const conditions = shuffle(rng, CONDITIONS);
    ROOM_IDS.forEach((id, i) => {
      // Specification B1 - Room Occupied (2 in 3 in a breach; fewer in other disasters)
      rooms[id] = { occupied: rng() < S.enemyOdds, visited: false, condition: conditions[i], hazard: false, terminal: null };
    });
    // The starting room is never already burning, flooded or contaminated.
    if (S.hazard && !S.allDark) {
      const candidates = shuffle(rng, ROOM_IDS.filter((id) => id !== "classroom"));
      for (let i = 0; i < S.seeds; i++) rooms[candidates[i]].hazard = true;
    }
    if (S.allDark) ROOM_IDS.forEach((id) => (rooms[id].hazard = true));
    // Terminals: one disaster-control terminal and one supply cache.
    const others = shuffle(rng, ROOM_IDS.filter((id) => id !== "classroom"));
    const controlRoom = scenario === "power" ? "power-room" : others[0];
    rooms[controlRoom].terminal = { kind: "control", used: false, locked: false };
    const cacheRoom = others.find((id) => id !== controlRoom);
    rooms[cacheRoom].terminal = { kind: "cache", used: false, locked: false };
    // Rubble across a few corridors.
    layout.blocked = {};
    if (S.rubble) {
      const pairs = [];
      for (const id of ROOM_IDS) for (const d of DIR_ORDER) {
        const to = layout.exits[id][d];
        if (to && to !== "exit" && id < to) pairs.push(corridorKey(id, to));
      }
      for (const k of shuffle(rng, pairs).slice(0, S.rubble)) layout.blocked[k] = true;
    }
    return {
      v: 4,
      name,
      mode,
      daily,
      seed,
      rs: seed ^ 0x5bd1e995,
      scenario,
      layout,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      o2: S.meter === "o2" ? S.o2 : null,
      rad: S.meter === "rad" ? 0 : null,
      supplies: 0,
      turn: 0,
      current: "classroom",
      prev: null,
      pending: null,
      rooms,
      perks: [],
      weapons: ["pistol"],
      weapon: 0,
      flags: { sealed: !!S.sealed, controlled: false, calm: 0, lockdown: false, bonusLoot: false },
      phase: "explore",
      combat: null,
      choice: null,
      hack: null,
      stats: { moves: 0, defeated: 0, lost: 0, found: 0, hacked: 0, events: 0, started: Date.now() },
      log: [],
    };
  }

  function loadJSON(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }
  function saveJSON(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* storage full or blocked */ }
  }
  function save() {
    if (!state || state.phase === "won" || state.phase === "dead") return;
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

  function hazardCount() { return ROOM_IDS.filter((id) => state.rooms[id].hazard).length; }

  function statusLine() {
    const S = scen();
    if (state.phase === "won") return "OUTSIDE THE VAULT";
    if (state.phase === "dead") return "SIMULATION ENDED";
    let s = `${S.short} · ${roomName(state.current)}`;
    if (state.phase === "combat") s += " · HOSTILE";
    return s;
  }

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
    const meterBox = $("hud-meter-box");
    if (state.o2 !== null) {
      meterBox.classList.remove("hidden");
      $("hud-meter-label").textContent = "O2";
      $("hud-meter").textContent = state.o2;
      $("hud-meter").classList.toggle("low", state.o2 <= 10);
    } else if (state.rad !== null) {
      meterBox.classList.remove("hidden");
      $("hud-meter-label").textContent = "DOSE";
      $("hud-meter").textContent = state.rad;
      $("hud-meter").classList.toggle("low", state.rad >= 50);
    } else meterBox.classList.add("hidden");
    $("hud-location").textContent = statusLine();

    const S = scen();
    $("sc-name").textContent = S.name;
    $("sc-goal").textContent = S.goal;
    const bits = [];
    if (S.hazard && S.hazard !== "dark") bits.push(state.flags.controlled ? "Contained" : `${hazardCount()} of 6 rooms: ${S.label.toLowerCase()}`);
    if (S.sealed) bits.push(state.flags.sealed ? "Exit: sealed" : "Exit: open");
    if (S.meter === "o2") bits.push(`Oxygen: ${state.o2}`);
    if (S.meter === "rad") bits.push(`Dose: ${state.rad} (max HP ${state.maxHp})`);
    if (S.rubble) bits.push(state.flags.controlled ? "Structure braced" : "Aftershocks possible");
    bits.push(`Weapon: ${weapon().name}`);
    if (state.perks.length) bits.push(`Perks: ${state.perks.map((p) => PERKS[p].name).join(", ")}`);
    $("sc-status").innerHTML = bits.map((b) => `<div>${escapeHtml(b)}</div>`).join("");
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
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
    const S = scen();
    const seen = (id) => id === state.current || (ROOMS[id] && state.rooms[id].visited);
    const sensors = S.hazard && S.hazard !== "dark";

    const done = new Set();
    for (const id of ROOM_IDS) {
      for (const dir of DIR_ORDER) {
        const to = exitsOf(id)[dir];
        if (!to) continue;
        const key = corridorKey(id, to);
        if (done.has(key)) continue;
        done.add(key);
        const [x1, y1] = center(id), [x2, y2] = center(to);
        let cls = "corr" + (seen(id) || seen(to) ? " known" : "");
        if (to !== "exit" && isBlocked(id, to)) cls += " blocked";
        if (to === "exit" && state.flags.sealed) cls += " blocked";
        svg("line", { x1, y1, x2, y2, class: cls }, map);
      }
    }
    for (const id of [...ROOM_IDS, "exit"]) {
      const [c, r] = state.layout.pos[id];
      const here = id === state.current;
      const room = ROOMS[id] ? state.rooms[id] : null;
      const visited = room ? room.visited : state.phase === "won";
      const hazard = room && room.hazard && (sensors || (S.hazard === "dark" && !state.flags.controlled));
      const g = svg("g", {
        class: "room" + (visited ? " visited" : "") + (here ? " here" : "") + (id === "exit" ? " exit" : "") +
          (hazard ? ` hz hz-${S.hazard}` : ""),
        "data-room": id,
      }, map);
      svg("rect", { x: c * 100 + 9, y: r * 100 + 9, width: 82, height: 82, rx: 6 }, g);
      const marks = [];
      if (room) {
        if (hazard && sensors) marks.push(S.label);
        if (visited && room.terminal && !room.terminal.used) marks.push(">_");
        if (visited) marks.push(room.occupied ? "☠" : "+");
      } else if (state.flags.sealed) marks.push("SEALED");
      const lines = MAP_LABEL[id];
      lines.forEach((t, i) => {
        const y = r * 100 + 50 + (i - (lines.length - 1) / 2) * 17 - (marks.length ? 7 : 0);
        svg("text", { x: c * 100 + 50, y }, g).textContent = t;
      });
      if (marks.length) svg("text", { x: c * 100 + 50, y: r * 100 + 77, class: "mark" }, g).textContent = marks.join(" ");
      if (here) svg("circle", { cx: c * 100 + 80, cy: r * 100 + 20, r: 5, class: "here-dot" }, g);
      svg("title", {}, g).textContent = id;
    }
  }

  function renderPanels() {
    const p = state ? state.phase : "explore";
    const over = p === "won" || p === "dead";
    $("panel-explore").classList.toggle("hidden", p !== "explore");
    $("panel-combat").classList.toggle("hidden", p !== "combat");
    $("panel-choice").classList.toggle("hidden", p !== "choice");
    $("panel-hack").classList.toggle("hidden", p !== "hack");
    $("panel-end").classList.toggle("hidden", !over);
    $("cmdline").classList.toggle("hidden", over || p === "choice");
    $("combat-card").classList.toggle("hidden", p !== "combat");
    $("btn-copy").classList.toggle("hidden", !(over && state.daily));

    if (p === "explore") {
      const exits = exitsOf(state.current);
      document.querySelectorAll("#panel-explore .dir").forEach((b) => {
        const to = exits[b.dataset.cmd];
        b.disabled = !to;
        b.title = to ? `${DIR_NAMES[b.dataset.cmd]}: ${to}` : `No exit ${DIR_NAMES[b.dataset.cmd].toLowerCase()}`;
        b.setAttribute("aria-label", b.title);
      });
      const t = state.rooms[state.current].terminal;
      $("btn-use").classList.toggle("hidden", !(t && !t.used && !t.locked));
      $("btn-gear").classList.toggle("hidden", state.weapons.length < 2);
    }
    if (p === "combat") renderCombat();
    if (p === "choice") renderChoice();
    if (p === "hack") renderHack();
  }

  function pips(have, total) { return "■".repeat(Math.max(0, have)) + "□".repeat(Math.max(0, total - have)); }
  function setBar(id, v, max) { $(id).firstElementChild.style.width = `${Math.round((100 * Math.max(0, v)) / max)}%`; }

  function renderCombat() {
    const c = state.combat;
    if (!c) return;
    $("you-hp").textContent = `${state.hp}/${state.maxHp}`;
    setBar("you-bar", state.hp, state.maxHp);
    $("foe-label").textContent = c.name.toUpperCase();
    $("foe-hp").textContent = `${c.hp}/${c.maxHp}`;
    setBar("foe-bar", c.hp, c.maxHp);
    $("ap-pips").textContent = pips(c.ap, c.apMax);
    $("ap-num").textContent = `${c.ap}/${c.apMax}`;
    const cells = [];
    for (let i = 0; i <= RANGE_MAX; i++) {
      const cls = i === 0 ? " you" : i === c.dist ? " foe" : "";
      const txt = i === 0 ? "@" : i === c.dist ? c.glyph : "·";
      const threat = i > 0 && i < c.dist && c.dist - i <= c.reach ? " threat" : "";
      cells.push(`<span class="cell${cls}${threat}">${txt}</span>`);
    }
    const w = weapon();
    const tags = [`range ${c.dist}`, w.short.toLowerCase()];
    if (c.brace) tags.push("braced");
    if (c.aim) tags.push(`aim +${c.aim}`);
    if (darkHere()) tags.push("dark");
    $("range").innerHTML = cells.join("") + `<span class="range-label">${tags.join(" · ")}</span>`;

    $("cc-name").textContent = c.name;
    $("cc-health").textContent = `${c.hp}/${c.maxHp}`;
    $("cc-points").textContent = c.reach > 1 ? `${c.reach} paces` : "close";
    $("cc-chances").textContent = `${c.dmg[0]}-${c.dmg[1]}`;

    const box = $("cbt-actions");
    box.textContent = "";
    for (const a of combatActions()) {
      const b = document.createElement("button");
      b.className = "key act" + (a.id === "end" ? " end" : "") + (a.id === "attack" ? " primary" : "");
      b.dataset.act = a.id;
      b.disabled = busy || !canDo(a, c);
      const cost = apCost(a, c);
      const extra = a.id === "attack" ? `${hitChance(c)}%` : a.id === "flee" ? `${fleeChance(c)}%` : a.id === "patch" ? "-15 sup" : "";
      b.innerHTML = `<span class="k">${a.key}</span><span class="n">${escapeHtml(a.label)}</span><span class="c">${cost ? cost + " AP" : a.id === "end" ? "" : "free"}${extra ? " · " + extra : ""}</span>`;
      box.appendChild(b);
    }
  }

  function renderChoice() {
    const ch = state.choice;
    const box = $("choice-buttons");
    box.textContent = "";
    $("choice-title").textContent = choiceTitle(ch);
    choiceOptions(ch).forEach((o, i) => {
      const b = document.createElement("button");
      b.className = "key wide choice" + (i === 0 ? " primary" : "");
      b.dataset.choice = i;
      b.disabled = busy || o.disabled;
      b.innerHTML = `<span class="k">${i + 1}</span><span class="n">${escapeHtml(o.label)}</span>${o.text ? `<span class="c">${escapeHtml(o.text)}</span>` : ""}`;
      box.appendChild(b);
    });
  }

  function renderHack() {
    const h = state.hack;
    $("hack-tries").textContent = `${h.tries} attempt${h.tries === 1 ? "" : "s"} left`;
    $("hack-board").innerHTML = h.guesses.map((g) =>
      `<div class="hack-row">${g.word.split("").map((ch, i) => `<span class="hc m${g.marks[i]}">${ch}</span>`).join("")}</div>`
    ).join("") || `<div class="hack-row empty">no attempts yet</div>`;
    const box = $("hack-words");
    box.textContent = "";
    h.words.forEach((wd, i) => {
      const b = document.createElement("button");
      b.className = "key word";
      b.dataset.word = wd;
      b.disabled = busy || h.guesses.some((g) => g.word === wd);
      b.innerHTML = `<span class="k">${i + 1}</span>${wd}`;
      box.appendChild(b);
    });
  }

  function renderAll(bumpSupplies) {
    renderHud(bumpSupplies);
    renderMap();
    renderPanels();
  }

  // ------------------------------------------------------------------
  // Shared effects
  // ------------------------------------------------------------------
  const alive = () => state && state.phase !== "dead";

  function hurt(n, msg) {
    if (!alive() || n <= 0) return;
    state.hp = Math.max(0, state.hp - n);
    out(`${msg} for ${n} damage.`, "danger");
    sfx.alarm();
    flash("you");
    if (state.hp <= 0) die(scen().death || "You don't make it.");
  }
  function heal(n) {
    const amt = Math.min(n, state.maxHp - state.hp);
    state.hp += amt;
    out(amt > 0 ? `You patch yourself up. +${amt} HP.` : "You're already in good shape.", "good");
  }
  function addO2(n) {
    if (state.o2 === null) return;
    state.o2 = Math.min(60, state.o2 + n);
    out(`You breathe deep. +${n} oxygen (${state.o2}).`, "good");
  }
  function applyRad() {
    if (state.rad === null) { state.maxHp = state.baseMax; return; }
    const penalty = Math.floor(state.rad / 25) * 4;
    const was = state.maxHp;
    state.maxHp = Math.max(10, state.baseMax - penalty);
    if (state.maxHp < was) out(`Your dose reaches ${state.rad}. Max HP drops to ${state.maxHp}.`, "danger");
    state.hp = Math.min(state.hp, state.maxHp);
  }
  function clearHazardAt(id) { if (id && state.rooms[id]) state.rooms[id].hazard = false; }
  const isNeighbor = (id) => DIR_ORDER.some((d) => exitsOf(state.current)[d] === id);
  const darkHere = () => scen().hazard === "dark" && !state.flags.controlled;

  function giveWeapon() {
    const missing = Object.keys(WEAPONS).filter((w) => !state.weapons.includes(w));
    if (!missing.length) return false;
    const w = any(missing);
    state.weapons.push(w);
    const W = WEAPONS[w];
    out(`You found a ${W.name}! (${W.note}: ${W.ap} AP, ${W.dmg[0]}-${W.dmg[1]} damage, range ${W.max})`, "good");
    out("Press G to switch weapons. In a fight, switching costs 1 AP.", "sys");
    return true;
  }

  // One turn passes: the disaster moves on.
  function tick() {
    if (!alive() || state.phase === "won") return;
    state.turn++;
    const S = scen();
    const less = has("hazmat") ? 1 : 0;
    if (S.spread && !state.flags.controlled) {
      if (state.flags.calm > 0) state.flags.calm--;
      else {
        const newly = [];
        for (const id of ROOM_IDS) {
          if (!state.rooms[id].hazard) continue;
          for (const d of DIR_ORDER) {
            const to = exitsOf(id)[d];
            if (to && to !== "exit" && !state.rooms[to].hazard && !newly.includes(to) && rnd() < S.spread) newly.push(to);
          }
        }
        for (const id of newly) {
          state.rooms[id].hazard = true;
          out(S.sense(roomName(id)), id === state.current || isNeighbor(id) ? "danger" : "sys");
        }
      }
    }
    // In a corridor between rooms, the room's own hazard can't reach you.
    const here = state.transit ? null : state.rooms[state.current];
    if (here && here.hazard && S.dmg && !state.flags.controlled) hurt(Math.max(1, rand(S.dmg[0], S.dmg[1]) - less), S.hurt);
    if (!alive()) return;
    if (S.meter === "o2") {
      const drain = has("hazmat") && state.turn % 2 === 0 ? 0 : 1;
      state.o2 = Math.max(0, state.o2 - drain);
      if (state.o2 === 0) hurt(3, "You can't breathe. You choke");
      else if (state.o2 === 10 && drain) out("Oxygen critical: 10 left.", "danger");
    }
    if (!alive()) return;
    if (S.meter === "rad" && here && here.hazard && !state.flags.controlled) {
      state.rad += has("hazmat") ? 5 : 9;
      applyRad();
    }
    if (S.rubble && !state.flags.controlled && rnd() < 0.08) {
      out("Aftershock! The vault shudders around you.", "danger");
      hurt(Math.max(1, rand(1, 4) - less), S.hurt);
      if (!alive()) return;
      const pairs = [];
      for (const id of ROOM_IDS) for (const d of DIR_ORDER) {
        const to = exitsOf(id)[d];
        if (to && to !== "exit" && id < to && !isBlocked(id, to)) pairs.push(corridorKey(id, to));
      }
      if (pairs.length && roll(50)) {
        const k = any(pairs);
        state.layout.blocked[k] = true;
        out(`Rubble now blocks the way between the ${k.split("|").join(" and the ")}.`, "sys");
      }
    }
  }

  // ------------------------------------------------------------------
  // Exploring (mirrors room / Game in textAdv.cpp)
  // ------------------------------------------------------------------
  function hazardLine(id) {
    const S = scen();
    if (!state.rooms[id].hazard || state.flags.controlled) return null;
    return { fire: "This room is on fire!", flood: "Freezing water swirls around your knees.", dark: "It's pitch dark in here.", contam: "Toxic sludge coats the floor. Your dosimeter clicks." }[S.hazard] || null;
  }
  function terminalLine(id) {
    const t = state.rooms[id].terminal;
    if (!t || t.used) return null;
    if (t.locked) return "A wall terminal here is locked out.";
    return `A wall terminal glows here: ${t.kind === "control" ? scen().terminal.name : "Supply cache"}. (U to use it)`;
  }

  // Specification C5 - Detailed Look
  function look() {
    const room = ROOMS[state.current];
    out(`NAME: ${room.name}`, "head");
    out(`DESCRIPTION: ${room.desc}`);
    out(state.rooms[state.current].condition, "sys");
    const hz = hazardLine(state.current);
    if (hz) out(hz, "danger");
    const tl = terminalLine(state.current);
    if (tl) out(tl, "good");
    blank();
    displayExits();
  }

  function displayExits() {
    out("EXITS:", "head");
    const exits = exitsOf(state.current);
    for (const d of DIR_ORDER) {
      const to = exits[d];
      if (!to) continue;
      let note = "";
      if (to === "exit" && state.flags.sealed) note = " (sealed)";
      else if (to !== "exit" && isBlocked(state.current, to)) note = " (blocked by rubble)";
      else if (to !== "exit" && state.rooms[to].hazard && scen().hazard !== "dark" && !state.flags.controlled) note = ` (${scen().label.toLowerCase()})`;
      out(`${DIR_NAMES[d]}: ${to}${note}`);
    }
    blank();
  }

  // Specification C4 - Abbreviated Room Description
  function displayCurrentRoom() {
    const r = state.rooms[state.current];
    if (r.visited) {
      out(`NAME: ${ROOMS[state.current].name}`, "head");
      const hz = hazardLine(state.current);
      if (hz) out(hz, "danger");
      const tl = terminalLine(state.current);
      if (tl) out(tl, "good");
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
    out(`You are currently in the ${roomName(state.current)}`, "sys");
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

  function lootLine() {
    const items = [...LOOT].sort(() => rnd() - 0.5).slice(0, rand(2, 3));
    return "Scavenged: " + items.slice(0, -1).join(", ") + " and " + items[items.length - 1] + ".";
  }

  function enterRoom() {
    displayCurrentRoom();
    const r = state.rooms[state.current];
    if (state.scenario === "contam" && state.current === "living quarters" && !r.hazard && state.rad > 0) {
      out("The living quarters showers still run clean. You wash off the contamination.", "good");
      state.rad = 0;
      applyRad();
    }
    if (r.occupied) {
      startCombat();
    } else {
      const amount = 15 + (has("scav") ? 10 : 0);
      out(`You found ${amount} supplies!`, "good");
      out(lootLine(), "sys");
      state.stats.found += amount;
      addSupplies(amount);
      if (state.o2 !== null && roll(40)) addO2(6);
      if (roll(12)) giveWeapon();
      promptPlayer();
      renderAll(true);
    }
    save();
  }

  function move(dir) {
    const to = exitsOf(state.current)[dir];
    if (!to) {
      out(`You can't go ${DIR_NAMES[dir].toLowerCase()} from the ${roomName(state.current)}.`, "sys");
      return;
    }
    if (to === "exit" && state.flags.sealed) {
      out("The vault exit is sealed tight. Restart the reactor at the power-room terminal to open it.", "danger");
      return;
    }
    if (to !== "exit" && isBlocked(state.current, to)) {
      return offerChoice({ kind: "rubble", to });
    }
    go(to);
  }

  function go(to, skipEvent) {
    sfx.move();
    state.stats.moves++;
    out("----------------------------", "rule");
    const S = scen();
    if (S.hazard === "flood" && state.rooms[state.current].hazard && !state.flags.controlled) {
      out(`You wade out of the flooded ${roomName(state.current)}.`, "sys");
      tick();
      if (!alive()) return;
    }
    state.transit = true;
    tick();
    state.transit = false;
    if (!alive()) return;
    if (to === "exit") return escape();
    state.prev = state.current;
    if (!skipEvent && rnd() < 0.24) {
      const pool = EVENTS.filter((e) => !e.scen || e.scen.includes(state.scenario));
      const ev = any(pool);
      state.pending = to;
      return offerChoice({ kind: "event", id: ev.id });
    }
    state.current = to;
    renderAll();
    enterRoom();
  }

  function resolveTravel(res) {
    if (!alive()) return;
    const to = state.pending;
    if (res === "hack") return startHack({ source: "event", kind: "cache" });
    state.pending = null;
    if (res === "back" || !to) { promptPlayer(); renderAll(); save(); return; }
    state.current = to;
    renderAll();
    if (res === "fight") {
      displayCurrentRoom();
      startCombat();
    } else {
      enterRoom();
    }
  }

  function escape() {
    state.current = "exit";
    state.phase = "won";
    out(EXIT.desc, "head");
    blank();
    out(`${state.name}, you have successfully escaped the vault with ${state.supplies} supplies!`, "win");
    out(`You survived the ${scen().name.toLowerCase()}.`, "good");
    blank();
    const s = state.stats;
    const explored = ROOM_IDS.filter((id) => state.rooms[id].visited).length;
    out(`Rooms explored: ${explored}/${ROOM_IDS.length}   Turns: ${state.turn}   HP left: ${state.hp}/${state.maxHp}`, "sys");
    out(`Enemies defeated: ${s.defeated}   Fights fled: ${s.lost}   Terminals cracked: ${s.hacked}   Events: ${s.events}`, "sys");
    const score = Math.max(0, state.supplies + 10 * state.hp - 2 * state.turn);
    state.score = score;
    out(`SCORE: ${score}  (supplies + 10 × HP left − 2 × turns)`, "head");
    if (state.daily) {
      const all = loadJSON(DAILY_KEY) || {};
      const prev = all[state.daily];
      if (!prev || score > prev.score) {
        all[state.daily] = { score, name: state.name, turns: state.turn, hp: state.hp };
        saveJSON(DAILY_KEY, all);
        out(prev ? `New best for today's vault! (previous: ${prev.score})` : "Today's vault: score saved.", "good");
      } else out(`Your best for today's vault: ${prev.score}`, "sys");
    } else {
      out(state.layout.mode === "original" ? "Vault: original layout" : `Vault: generated, seed ${seedLabel(state.seed)}`, "sys");
      const best = loadJSON(BEST_KEY);
      if (!best || score > (best.score || 0)) {
        saveJSON(BEST_KEY, { score, supplies: state.supplies, name: state.name, at: Date.now() });
        if (best) out("New best run on this device!", "good");
      }
    }
    sfx.win();
    clearSave();
    renderAll();
  }

  function die(cause) {
    state.phase = "dead";
    const was = state.combat;
    state.combat = null;
    state.choice = null;
    state.hack = null;
    blank();
    out(was && state.hp <= 0 && !cause ? `The ${was.name} is too much.` : cause, "danger");
    out(`${state.name}, you didn't make it out of the vault.`, "danger");
    out("SIMULATION FAILED", "win");
    blank();
    const s = state.stats;
    const explored = ROOM_IDS.filter((id) => state.rooms[id].visited).length;
    out(`Disaster: ${scen().name}   Rooms explored: ${explored}/${ROOM_IDS.length}   Turns: ${state.turn}`, "sys");
    out(`Enemies defeated: ${s.defeated}   Supplies: ${state.supplies}`, "sys");
    state.score = 0;
    sfx.miss();
    clearSave();
    renderAll();
  }

  // ------------------------------------------------------------------
  // Choices: events between rooms, perks, rubble
  // ------------------------------------------------------------------
  function offerChoice(ch) {
    state.choice = ch;
    state.phase = "choice";
    if (ch.kind === "event") { blank(); out(EVENTS.find((e) => e.id === ch.id).text, "head"); }
    if (ch.kind === "perk") out("Choose a perk:", "head");
    if (ch.kind === "rubble") out(`Rubble blocks the way to the ${ch.to}.`, "danger");
    renderAll();
    save();
  }
  function choiceTitle(ch) {
    if (ch.kind === "event") return EVENTS.find((e) => e.id === ch.id).text;
    if (ch.kind === "perk") return "You won the fight. Choose a perk:";
    return `Rubble blocks the way to the ${ch.to}.`;
  }
  function choiceOptions(ch) {
    if (ch.kind === "event") {
      return EVENTS.find((e) => e.id === ch.id).choices.map((c) => ({ label: c.label, disabled: c.ok && !c.ok() }));
    }
    if (ch.kind === "perk") return ch.options.map((p) => ({ label: PERKS[p].name, text: PERKS[p].text }));
    return [{ label: "Dig through (3 turns)", text: "Loose debris may fall" }, { label: "Turn back" }];
  }

  function choose(i) {
    const ch = state.choice;
    if (!ch || busy) return;
    const opts = choiceOptions(ch);
    if (!(i >= 0 && i < opts.length) || opts[i].disabled) return;
    flush();
    out(opts[i].label.toUpperCase(), "cmd");
    state.choice = null;
    state.phase = "explore";
    if (ch.kind === "event") {
      state.stats.events++;
      const res = EVENTS.find((e) => e.id === ch.id).choices[i].run();
      return resolveTravel(res);
    }
    if (ch.kind === "perk") {
      const p = ch.options[i];
      state.perks.push(p);
      out(`${PERKS[p].name}: ${PERKS[p].text}.`, "good");
      if (p === "tough") { state.baseMax += 6; applyRad(); state.hp = Math.min(state.maxHp, state.hp + 6); }
      blank();
      promptPlayer();
      renderAll();
      save();
      return;
    }
    // rubble
    if (i === 0) {
      out("You haul the debris aside.");
      tick(); if (!alive()) return;
      tick(); if (!alive()) return;
      tick(); if (!alive()) return;
      if (roll(30)) { hurt(rand(1, 3), "Loose debris falls on you"); if (!alive()) return; }
      delete state.layout.blocked[corridorKey(state.current, ch.to)];
      out("The way is clear.", "good");
      return go(ch.to, true);
    }
    out("You turn back.");
    promptPlayer();
    renderAll();
    save();
  }

  // ------------------------------------------------------------------
  // Terminals: crack a four-letter access code
  // ------------------------------------------------------------------
  function startHack(opts) {
    const words = [...CODE_WORDS].sort(() => rnd() - 0.5).slice(0, 8);
    state.hack = { ...opts, words, secret: any(words), tries: 4, guesses: [] };
    state.phase = "hack";
    const title = opts.kind === "control" ? scen().terminal.name.toUpperCase() : "SUPPLY CACHE";
    blank();
    out(`${COMPANY.toUpperCase()} DISASTER CONTROL // ${title}`, "head");
    out("Enter the four-letter access code. One of the words below is the code.", "sys");
    out("After each try: [X] right letter, right place · (x) in the code, wrong place · . not in the code", "sys");
    out("Each try takes a turn. 4 tries.", "sys");
    renderAll();
    save();
  }

  function codeMarks(word, secret) {
    const marks = [0, 0, 0, 0];
    const left = {};
    for (let i = 0; i < 4; i++) {
      if (word[i] === secret[i]) marks[i] = 2;
      else left[secret[i]] = (left[secret[i]] || 0) + 1;
    }
    for (let i = 0; i < 4; i++) {
      if (marks[i] === 0 && left[word[i]]) { marks[i] = 1; left[word[i]]--; }
    }
    return marks;
  }

  function guessCode(raw) {
    const h = state.hack;
    if (!h || busy) return;
    const word = String(raw).trim().toUpperCase();
    flush();
    out(word, "cmd");
    if (!/^[A-Z]{4}$/.test(word)) { out("The code is four letters.", "sys"); return; }
    if (h.guesses.some((g) => g.word === word)) { out("You already tried that one.", "sys"); return; }
    const marks = codeMarks(word, h.secret);
    h.guesses.push({ word, marks });
    out(word.split("").map((ch, i) => (marks[i] === 2 ? `[${ch}]` : marks[i] === 1 ? `(${ch.toLowerCase()})` : " . ")).join(" "));
    tick();
    if (!alive()) return;
    if (word === h.secret) return hackSuccess();
    h.tries--;
    if (h.tries <= 0) return hackFail();
    out(`${h.tries} tr${h.tries === 1 ? "y" : "ies"} left.`, "sys");
    renderAll();
    save();
  }

  function hackSuccess() {
    const h = state.hack;
    state.stats.hacked++;
    out("ACCESS GRANTED", "win");
    sfx.win();
    if (h.kind === "cache") {
      out("A supply hatch clanks open.", "good");
      addSupplies(30);
      if (roll(35)) giveWeapon();
    } else controlDisaster();
    if (h.room) state.rooms[h.room].terminal.used = true;
    finishHack();
  }

  function controlDisaster() {
    const S = scen();
    out(`${S.terminal.name}: ${S.terminal.text}`, "good");
    switch (state.scenario) {
      case "breach":
        state.flags.lockdown = true;
        for (const id of ROOM_IDS) if (id !== state.current && state.rooms[id].occupied && roll(50)) state.rooms[id].occupied = false;
        out("Security doors slam shut across the vault. Fewer creatures can reach you.", "good");
        break;
      case "fire": case "flood":
        state.flags.controlled = true;
        ROOM_IDS.forEach((id) => (state.rooms[id].hazard = false));
        out(state.scenario === "fire" ? "Sprinklers burst on. The fires die down to smoke." : "The pumps roar to life. The water drains away.", "good");
        break;
      case "power":
        state.flags.controlled = true;
        state.flags.sealed = false;
        ROOM_IDS.forEach((id) => (state.rooms[id].hazard = false));
        out("The reactor hums back to life. Lights flicker on room by room. The exit is unsealed!", "good");
        break;
      case "air":
        addO2(25);
        break;
      case "contam":
        state.flags.controlled = true;
        ROOM_IDS.forEach((id) => (state.rooms[id].hazard = false));
        state.rad = 0;
        applyRad();
        out("Purge cycle complete. The vents run clean and your dose is cleared.", "good");
        break;
      case "collapse":
        state.flags.controlled = true;
        out("Hydraulic braces lock into place. The groaning stops.", "good");
        break;
    }
  }

  function hackFail() {
    const h = state.hack;
    out("ACCESS DENIED. TERMINAL LOCKED.", "danger");
    out(`The code was ${h.secret}.`, "sys");
    if (h.room) {
      if (h.kind === "control" && state.scenario === "power") {
        out("The reactor terminal reboots. You can try again with a new code.", "sys");
      } else state.rooms[h.room].terminal.locked = true;
    }
    finishHack();
  }

  function finishHack() {
    const h = state.hack;
    state.hack = null;
    state.phase = "explore";
    if (h.source === "event") return resolveTravel("enter");
    blank();
    promptPlayer();
    renderAll(true);
    save();
  }

  function useTerminal() {
    const t = state.rooms[state.current].terminal;
    if (!t || t.used) return out("There's no working terminal here.", "sys");
    if (t.locked) return out("This terminal is locked out.", "sys");
    startHack({ source: "room", room: state.current, kind: t.kind });
  }

  function swapWeapon(inCombat) {
    if (state.weapons.length < 2) return out("You only have your " + weapon().name + ".", "sys");
    state.weapon = (state.weapon + 1) % state.weapons.length;
    const W = weapon();
    out(`You switch to the ${W.name}. (${W.ap} AP, ${W.dmg[0]}-${W.dmg[1]} damage, range ${W.max})`);
    if (!inCombat) renderAll();
  }

  // ------------------------------------------------------------------
  // Specification A3 - Combat, rebuilt as turn-based tactical combat.
  // Each round you spend action points (AP); then the enemy takes its turn.
  // ------------------------------------------------------------------
  function combatActions() {
    const w = weapon();
    const list = [
      { id: "attack", key: "1", label: `Attack (${w.short})`, ap: w.ap },
      { id: "aim", key: "2", label: "Aim", ap: 1 },
      { id: "close", key: "3", label: "Close in", ap: 1 },
      { id: "back", key: "4", label: "Back off", ap: 1 },
      { id: "brace", key: "5", label: "Brace", ap: 2 },
      { id: "patch", key: "6", label: "Patch up", ap: 2 },
      { id: "flee", key: "7", label: "Flee", ap: 3 },
    ];
    if (state.weapons.length > 1) list.push({ id: "swap", key: "8", label: "Switch weapon", ap: 1 });
    list.push({ id: "end", key: "0", label: "End turn", ap: 0 });
    return list;
  }
  const ACT_WORDS = {
    attack: ["a", "attack", "shoot", "fire", "hit"], aim: ["aim", "i"], close: ["close", "close in", "advance", "c"],
    back: ["back", "back off", "retreat", "b"], brace: ["brace", "defend", "guard", "d"], patch: ["patch", "patch up", "heal", "p"],
    flee: ["flee", "run", "f"], swap: ["swap", "switch", "g"], end: ["end", "end turn", "wait", "pass"],
  };
  function hitChance(c) {
    const w = weapon();
    if (c.dist > w.max) return 0;
    const aimStep = has("steady") ? 25 : 15;
    return clamp(92 - w.falloff * (c.dist - 1) - (c.dist === 1 ? w.close : 0) + aimStep * c.aim - c.evade - (darkHere() ? 15 : 0), 5, 95);
  }
  const fleeChance = (c) => clamp(20 + 12 * c.dist + (has("feet") ? 20 : 0), 10, 95);
  const apCost = (a, c) => (a.id === "back" && has("feet") && !c.freeBack ? 0 : a.ap);

  function canDo(a, c) {
    if (c.ap < apCost(a, c)) return false;
    switch (a.id) {
      case "attack": return c.dist <= weapon().max;
      case "aim": return c.aim < 2;
      case "close": return c.dist > 1;
      case "back": return c.dist < RANGE_MAX;
      case "brace": return !c.brace;
      case "patch": return state.supplies >= 15 && state.hp < state.maxHp;
      case "swap": return state.weapons.length > 1;
      default: return true;
    }
  }

  function startCombat() {
    const e = ENEMIES[rand(0, ENEMIES.length - 1)];
    out(any(AMBUSH).replace("{o}", any(OBJECTS)), "sys");
    out(`An enemy has been spotted! It is a ${e.name} with a health of ${e.hp}`, "danger");
    blank();
    const apMax = AP_PER_TURN + (has("quick") ? 1 : 0);
    const c = { ...e, maxHp: e.hp, dist: rand(2, 5), ap: apMax, apMax, aim: 0, brace: false, round: 1, freeBack: false };
    state.combat = c;
    state.phase = "combat";
    out(`It is ${c.dist} paces away. ${c.reach > 1 ? `It can strike from ${c.reach} paces.` : "It has to get close to hurt you."}`);
    if (darkHere()) out("In the dark, your shots are 15% less likely to land.", "sys");
    out(`Round 1. You have ${apMax} AP.`, "sys");
    sfx.alarm();
    renderAll();
    save();
  }

  async function act(id) {
    const c = state.combat;
    if (!c || busy) return;
    const a = combatActions().find((x) => x.id === id);
    if (!a) return;
    flush();
    out(a.label.toUpperCase(), "cmd");
    if (!canDo(a, c)) {
      const cost = apCost(a, c);
      out(c.ap < cost ? `Not enough AP for that (${cost} needed, ${c.ap} left).` :
        id === "attack" ? `Out of range: your ${weapon().name} reaches ${weapon().max} pace${weapon().max === 1 ? "" : "s"}.` :
        `You can't ${a.label.toLowerCase()} right now.`, "sys");
      return;
    }
    busy = true;
    const cost = apCost(a, c);
    c.ap -= cost;
    if (id === "back" && cost === 0) c.freeBack = true;

    if (id === "attack") {
      const w = weapon();
      const chance = hitChance(c);
      const crit = rnd() < 0.08 + 0.06 * c.aim + (has("marks") ? 0.1 : 0);
      c.aim = 0;
      if (roll(chance)) {
        let dmg = rand(w.dmg[0], w.dmg[1]) + (c.dist === 1 && has("brawl") ? 3 : 0);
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
      state.supplies -= 15;
      out("You spend 15 supplies on bandages.");
      heal(has("medic") ? 12 : 8);
      sfx.supplies();
    } else if (id === "swap") {
      swapWeapon(true);
    } else if (id === "flee") {
      const chance = fleeChance(c);
      if (roll(chance)) { busy = false; return fleeCombat(); }
      out(`You try to break away, but the ${c.name} cuts you off. (${chance}% chance)`, "danger");
    }

    if (c.hp <= 0) { busy = false; return winCombat(); }
    renderAll(id === "patch");
    const anyLeft = combatActions().some((x) => x.id !== "end" && canDo(x, c));
    if (c.ap === 0 || id === "end" || !anyLeft) {
      await sleep(settings.fast ? 40 : 450);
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
      const chance = clamp(c.acc - 5 * (c.dist - 1) - (has("hard") ? 10 : 0), 5, 95);
      if (roll(chance)) {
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
    if (state.hp <= 0) return die(`The ${c.name} is too much for you.`);
    tick(); // the disaster doesn't wait for the fight to end
    if (!alive()) return;
    c.round++;
    c.ap = c.apMax;
    c.brace = false;
    c.freeBack = false;
    out(`Round ${c.round}. You have ${c.apMax} AP.`, "sys");
    renderAll();
  }

  function winCombat() {
    const c = state.combat;
    const loot = 10 * c.health * (state.flags.bonusLoot ? 2 : 1);
    state.flags.bonusLoot = false;
    out(`The ${c.name} goes down.`, "good");
    out(`Congrats! You looted ${loot} supplies!`, "good");
    state.stats.defeated++;
    addSupplies(loot);
    if (roll(15)) giveWeapon();
    state.combat = null;
    state.phase = "explore";
    const left = Object.keys(PERKS).filter((p) => !state.perks.includes(p));
    if (left.length) {
      const options = [...left].sort(() => rnd() - 0.5).slice(0, 3);
      blank();
      return offerChoice({ kind: "perk", options });
    }
    blank();
    promptPlayer();
    renderAll(true);
    save();
  }

  function fleeCombat() {
    const c = state.combat;
    const exits = exitsOf(state.current);
    const options = DIR_ORDER.map((d) => exits[d]).filter((r) => r && r !== "exit" && !isBlocked(state.current, r));
    state.combat = null;
    state.phase = "explore";
    state.stats.lost++;
    if (!options.length) {
      out(`You break away from the ${c.name} and hide in a corner of the ${roomName(state.current)}.`, "good");
      state.rooms[state.current].occupied = false;
      promptPlayer();
      renderAll();
      save();
      return;
    }
    const dest = options.includes(state.prev) ? state.prev : any(options);
    out(`You break away from the ${c.name} and retreat to the ${dest}.`, "good");
    out("----------------------------", "rule");
    tick();
    if (!alive()) return;
    state.prev = state.current;
    state.current = dest;
    renderAll();
    enterRoom();
  }

  function flash(who) {
    const el = $(who === "you" ? "you-bar" : "foe-bar");
    if (el && el.animate && state && state.phase === "combat") el.animate([{ filter: "brightness(3)" }, { filter: "none" }], { duration: 350 });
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
    U: ["u", "use", "use terminal", "terminal", "hack"],
    G: ["g", "gear", "swap", "switch", "weapon"],
    H: ["h", "help", "?", "commands"],
  };
  function parse(raw) {
    const s = raw.trim().toLowerCase().replace(/\s+/g, " ");
    for (const k in ALIASES) if (ALIASES[k].includes(s)) return k;
    const first = s.charAt(0).toUpperCase();
    if ("NSEWLXMUG".includes(first) && s.length > 0 && !s.includes(" ")) return first;
    return null;
  }

  function showHelp() {
    out("COMMANDS", "head");
    out("To Move: (N, S, E, W)");
    out("To Look: (L)   To View Exits: (X)   To View Map: (M)");
    out("Use a terminal: (U)   Switch weapon: (G)");
    out(`This run: ${scen().name}. ${scen().goal}`, "sys");
    out("Fights are turn-based. Each round you spend AP, then the enemy acts:", "sys");
    out("1 Attack  2 Aim (1)  3 Close in (1)  4 Back off (1)  5 Brace (2)", "sys");
    out("6 Patch up (2 AP, 15 supplies)  7 Flee (3)  8 Switch weapon (1)  0 End turn", "sys");
    out("Closer is easier to hit, but most enemies only hurt you up close. Win a fight to pick a perk.", "sys");
    out("Terminals: pick the four-letter code from the list. Control terminals fight the disaster.", "sys");
    blank();
  }

  function command(raw) {
    if (!state) return;
    flush();
    const text = String(raw).trim();
    if (!text) return;
    sfx.key();
    const t = text.toLowerCase();

    if (state.phase === "combat") {
      const byKey = combatActions().find((a) => a.key === t);
      if (byKey) return act(byKey.id);
      for (const id in ACT_WORDS) if (ACT_WORDS[id].includes(t)) return act(id);
      const k = parse(text);
      if (k === "H") { out(text.toUpperCase(), "cmd"); return showHelp(); }
      if (k === "M") { out(text.toUpperCase(), "cmd"); return displayMap(); }
      out(text.toUpperCase(), "cmd");
      out("In a fight: 1 Attack, 2 Aim, 3 Close in, 4 Back off, 5 Brace, 6 Patch up, 7 Flee, 0 End turn.", "sys");
      return;
    }
    if (state.phase === "choice") {
      const n = parseInt(t, 10);
      if (!isNaN(n)) return choose(n - 1);
      return;
    }
    if (state.phase === "hack") {
      const n = parseInt(t, 10);
      if (!isNaN(n) && state.hack.words[n - 1]) return guessCode(state.hack.words[n - 1]);
      if (parse(text) === "H") { out("HELP", "cmd"); return showHelp(); }
      return guessCode(text);
    }
    if (state.phase !== "explore") return;

    const k = parse(text);
    out(k && k.length === 1 && text.length <= 2 ? k : text.toUpperCase(), "cmd");
    // Specification C3 - Input Validation
    switch (k) {
      case "L": look(); break;
      case "X": displayExits(); break;
      case "M": displayMap(); break;
      case "H": showHelp(); break;
      case "U": useTerminal(); break;
      case "G": swapWeapon(false); break;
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
    const canContinue = saved && saved.v === 4 && !["won", "dead"].includes(saved.phase);
    $("btn-continue").classList.toggle("hidden", !canContinue);
    if (canContinue) $("btn-continue").textContent = `Continue as ${saved.name}`;
    $("btn-new").classList.toggle("primary", !canContinue);
    $("title-actions").classList.remove("hidden");
    $("name-form").classList.add("hidden");
    const best = loadJSON(BEST_KEY);
    const daily = (loadJSON(DAILY_KEY) || {})[todayKey()];
    const bits = [];
    if (best && best.score) bits.push(`Best score on this device: ${best.score} (${best.name})`);
    if (daily) bits.push(`Today's vault: ${daily.score}`);
    $("best").textContent = bits.join(" · ");
    $("daily-date").textContent = new Date().toLocaleDateString(undefined, { month: "short", day: "numeric" });
    bootText();
  }

  async function bootText() {
    const el = $("boot-lines");
    const lines = [
      `${COMPANY.toUpperCase()} DDS TERMINAL`,
      "MEMORY CHECK ........................ 640K OK",
      "LIFE SUPPORT ........................ DEGRADED",
      "SECTOR SCAN ......................... 6 ROOMS",
      "DISASTER SCENARIOS LOADED ........... 7",
      "** EMERGENCY: LOADING SIMULATION **",
    ];
    el.textContent = "";
    for (const l of lines) {
      if (settings.fast) { el.textContent += l + "\n"; continue; }
      for (let i = 0; i <= l.length; i += 3) {
        el.textContent = el.textContent.replace(/[^\n]*$/, "") + l.slice(0, i);
        await sleep(10);
      }
      el.textContent = el.textContent.replace(/[^\n]*$/, "") + l + "\n";
      await sleep(110);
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
    state = newState(name, settings.mode);
    state.baseMax = PLAYER_MAX_HP;
    const S = scen();
    $("screen-title").classList.add("hidden");
    logEl.textContent = "";
    // Program Welcome
    out(`${COMPANY}' Disaster Defense Simulation (DDS)`, "head");
    out("=".repeat(COMPANY.length + 38), "rule");
    out(`SCENARIO: ${S.name.toUpperCase()}`, "danger");
    out("The vault has been compromised.");
    out(`Goal: ${S.goal}`);
    blank();
    // Specification C2 - Player Name
    out(S.intro(name));
    blank();
    out(state.mode === "original" ? "Loading the original vault layout."
      : state.daily ? `Daily vault for ${state.daily}. Everyone gets this same vault today.`
      : `Generating vault layout... seed ${seedLabel(state.seed)}.`, "sys");
    out("You carry a service pistol. Type HELP any time for commands.", "sys");
    out(`You are currently in the ${roomName(state.current)}`, "sys");
    blank();
    renderAll();
    enterRoom();
  }

  function resume() {
    const saved = loadJSON(SAVE_KEY);
    if (!saved || saved.v !== 4) return showTitle();
    state = saved;
    $("screen-title").classList.add("hidden");
    renderLogInstant();
    out("— session restored —", "sys");
    if (state.phase === "combat") out(`The ${state.combat.name} is still here. Round ${state.combat.round}, ${state.combat.ap} AP left.`, "danger");
    renderAll();
  }

  function resultText() {
    const S = scen();
    const outcome = state.phase === "won" ? `escaped with ${state.hp} HP in ${state.turn} turns, score ${state.score}` : `didn't make it out (turn ${state.turn})`;
    return `${COMPANY} DDS daily vault ${state.daily}: ${S.name}. I ${outcome}.`;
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
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    const cmd = t.closest("[data-cmd]");
    if (cmd && !cmd.disabled) { command(cmd.dataset.cmd); return; }
    const a = t.closest("[data-act]");
    if (a && !a.disabled) { sfx.key(); act(a.dataset.act); return; }
    const ch = t.closest("[data-choice]");
    if (ch && !ch.disabled) { sfx.key(); choose(+ch.dataset.choice); return; }
    const w = t.closest("[data-word]");
    if (w && !w.disabled) { sfx.key(); guessCode(w.dataset.word); return; }
    const room = t.closest(".map .room");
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
  $("btn-copy").addEventListener("click", async () => {
    const btn = $("btn-copy");
    try { await navigator.clipboard.writeText(resultText()); btn.textContent = "Copied"; }
    catch { btn.textContent = "Couldn't copy"; }
    setTimeout(() => (btn.textContent = "Copy today's result"), 2000);
  });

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
    if (state.phase === "combat" && /^[0-8]$/.test(e.key)) { e.preventDefault(); command(e.key); return; }
    if (state.phase === "choice" && /^[1-9]$/.test(e.key)) { e.preventDefault(); command(e.key); return; }
    if (state.phase === "hack" && /^[1-8]$/.test(e.key)) { e.preventDefault(); command(e.key); return; }
    if (state.phase === "explore") {
      const map = { ARROWUP: "N", ARROWDOWN: "S", ARROWRIGHT: "E", ARROWLEFT: "W" };
      const c = map[k] || ("NSEWLXMHUG".includes(k) && k.length === 1 ? k : null);
      if (c) {
        e.preventDefault();
        if ("NSEW".includes(c) && !exitsOf(state.current)[c]) {
          flush();
          out(c, "cmd");
          out(`You can't go ${DIR_NAMES[c].toLowerCase()} from the ${roomName(state.current)}.`, "sys");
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
