/* Complete Snakes & Ladders Engine (10x10 Serpentine, Dynamic SVG Snakes & Ladders, 2-4 Players + Bots) */
window.SnakesGame = (function () {
  const PLAYERS = [
    { name: "Coral",  hex: "#e35d5b", tag: "P1" },
    { name: "Mint",   hex: "#2ca36a", tag: "P2" },
    { name: "Azure",  hex: "#3a86e8", tag: "P3" },
    { name: "Amber",  hex: "#e8b31e", tag: "P4" }
  ];

  const PRESETS = {
    classic: {
      name: "Classic",
      ladders: { 4: 14, 9: 31, 20: 38, 28: 84, 40: 59, 51: 67, 63: 81, 71: 91 },
      snakes:  { 17: 7, 54: 34, 62: 19, 64: 60, 87: 24, 93: 73, 95: 75, 99: 78 }
    },
    turbo: {
      name: "Turbo Twist",
      ladders: { 3: 24, 11: 49, 22: 43, 35: 76, 44: 65, 57: 85, 68: 90, 79: 97 },
      snakes:  { 26: 6, 47: 15, 52: 29, 69: 33, 74: 38, 88: 51, 94: 58, 98: 41 }
    }
  };

  const SNAKE_PALETTES = [
    { body: "#16a34a", stripe: "#86efac", head: "#15803d" },
    { body: "#dc2626", stripe: "#fca5a5", head: "#991b1b" },
    { body: "#7c3aed", stripe: "#c4b5fd", head: "#5b21b6" },
    { body: "#0891b2", stripe: "#67e8f9", head: "#155e75" },
    { body: "#ea580c", stripe: "#fdba74", head: "#9a3412" }
  ];

  const PIP_MAP = {
    1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8]
  };

  let slotConfig = ["human", "bot", "off", "off"];
  let presetKey = "classic";
  let state = null;
  let timers = [];
  let appRef = null;

  function clearTimers() {
    while (timers.length) clearTimeout(timers.pop());
  }

  function later(fn, ms) {
    const id = setTimeout(fn, ms);
    timers.push(id);
    return id;
  }

  function activeMap() { return PRESETS[presetKey]; }

  // Return square number's center in 0..100 coordinates (1 = bottom-left, 100 = top-left)
  function squareCenter(num) {
    const idx = num - 1;
    const rowFromBottom = Math.floor(idx / 10); // 0..9
    const posInRow = idx % 10;                  // 0..9
    const col = rowFromBottom % 2 === 0 ? posInRow : 9 - posInRow;
    const rowFromTop = 9 - rowFromBottom;
    return {
      x: (col + 0.5) * 10,
      y: (rowFromTop + 0.5) * 10
    };
  }

  function createInitialState() {
    const active = [];
    slotConfig.forEach((m, i) => { if (m !== "off") active.push(i); });
    if (active.length < 2) {
      slotConfig = ["human", "bot", "off", "off"];
      active.length = 0;
      active.push(0, 1);
    }
    return {
      active,
      turnPtr: 0,
      positions: PLAYERS.map(() => 0), // 0 = off-board start, 1..100
      laddersClimbed: PLAYERS.map(() => 0),
      snakesBitten: PLAYERS.map(() => 0),
      slidingIdx: -1,
      diceValue: 6,
      rolling: false,
      phase: "roll", // "roll" | "moving" | "gameover"
      winner: null,
      log: []
    };
  }

  function curPlayerIdx() { return state.active[state.turnPtr]; }
  function isBot(pIdx) { return slotConfig[pIdx] === "bot"; }

  function addLog(msg) {
    state.log.push(msg);
    if (state.log.length > 40) state.log.shift();
  }

  function dieHTML(val) {
    const on = new Set(PIP_MAP[val] || [4]);
    let s = "";
    for (let i = 0; i < 9; i++) s += `<span class="die-pip${on.has(i) ? " on" : ""}"></span>`;
    return s;
  }

  function rollDice() {
    if (state.phase !== "roll" || state.rolling) return;
    const pIdx = curPlayerIdx();
    state.rolling = true;
    window.SoundFX.dice();
    render();

    let ticks = 0;
    const spin = () => {
      state.diceValue = 1 + Math.floor(Math.random() * 6);
      ticks++;
      const btn = document.getElementById("sn-die-btn");
      if (btn) btn.innerHTML = dieHTML(state.diceValue);
      if (ticks < 6) {
        later(spin, 65);
      } else {
        state.rolling = false;
        const val = 1 + Math.floor(Math.random() * 6);
        state.diceValue = val;
        handleRoll(pIdx, val);
      }
    };
    spin();
  }

  function handleRoll(pIdx, val) {
    const p = PLAYERS[pIdx];
    const startPos = state.positions[pIdx];
    const targetPos = startPos + val;

    if (targetPos > 100) {
      state.phase = "moving";
      addLog(`${p.name} rolled ${val} — needs exact ${100 - startPos} to reach 100.`);
      appRef.setToast(`${p.name} rolled ${val} — need exact ${100 - startPos} to land on 100!`);
      render();
      later(() => advanceTurn(val === 6), 850);
      return;
    }

    state.phase = "moving";
    addLog(`${p.name} rolled ${val} (${startPos || "Start"} → ${targetPos}).`);
    appRef.setToast(`${p.name} rolled ${val}!`);
    render();

    // Step-by-step hop animation
    let step = startPos;
    const hopNext = () => {
      step++;
      state.positions[pIdx] = step;
      window.SoundFX.hop();
      updateTokensLayer();
      if (step < targetPos) {
        later(hopNext, 180);
      } else {
        later(() => checkSpecialOrWin(pIdx, val), 220);
      }
    };
    later(hopNext, 120);
  }

  function checkSpecialOrWin(pIdx, dieVal) {
    const p = PLAYERS[pIdx];
    const pos = state.positions[pIdx];
    const map = activeMap();

    if (map.ladders[pos]) {
      const dest = map.ladders[pos];
      state.laddersClimbed[pIdx]++;
      state.slidingIdx = pIdx;
      state.positions[pIdx] = dest;
      window.SoundFX.ladder();
      addLog(`${p.name} climbed a ladder! (${pos} → ${dest})`);
      appRef.setToast(`🪜 ${p.name} climbed a ladder to ${dest}!`, "highlight");
      updateTokensLayer();
      later(() => {
        state.slidingIdx = -1;
        finishMove(pIdx, dieVal);
      }, 650);
      return;
    }

    if (map.snakes[pos]) {
      const dest = map.snakes[pos];
      state.snakesBitten[pIdx]++;
      state.slidingIdx = pIdx;
      state.positions[pIdx] = dest;
      window.SoundFX.snake();
      addLog(`${p.name} slid down a snake! (${pos} → ${dest})`);
      appRef.setToast(`🐍 Oh no! ${p.name} slid down to ${dest}!`, "danger");
      updateTokensLayer();
      later(() => {
        state.slidingIdx = -1;
        finishMove(pIdx, dieVal);
      }, 650);
      return;
    }

    finishMove(pIdx, dieVal);
  }

  function finishMove(pIdx, dieVal) {
    const p = PLAYERS[pIdx];
    if (state.positions[pIdx] === 100) {
      state.phase = "gameover";
      state.winner = pIdx;
      const sorted = state.active.slice().sort((a, b) => state.positions[b] - state.positions[a]);
      window.SoundFX.win();
      window.Confetti.burst();
      window.GameStorage.recordFinish("snakes", !isBot(pIdx));
      appRef.setToast(`${p.name} reached 100 and won!`, "highlight");
      render();
      later(() => {
        appRef.showVictory({
          title: `${p.name} Wins!`,
          subtitle: `Reached square 100 first!`,
          standings: sorted.map((id, rank) => ({
            label: `#${rank + 1} ${PLAYERS[id].name}${isBot(id) ? " (Bot)" : ""}`,
            value: `Sq ${state.positions[id]} • 🪜${state.laddersClimbed[id]} 🐍${state.snakesBitten[id]}`,
            color: PLAYERS[id].hex
          })),
          onPlayAgain: resetGame
        });
      }, 420);
      return;
    }

    advanceTurn(dieVal === 6);
  }

  function advanceTurn(keepTurn) {
    if (state.phase === "gameover") return;
    if (!keepTurn) state.turnPtr = (state.turnPtr + 1) % state.active.length;
    state.phase = "roll";
    const pIdx = curPlayerIdx();
    const p = PLAYERS[pIdx];
    render();
    if (isBot(pIdx)) {
      appRef.setToast(`${p.name} (Bot) is rolling…`);
      later(rollDice, 540);
    } else if (keepTurn) {
      appRef.setToast(`${p.name} rolled a 6 — bonus roll!`, "highlight");
    } else {
      appRef.setToast(`${p.name}'s turn — roll the die!`);
    }
  }

  /* ---------- Dynamic SVG Rendering of Ladders & Snakes ---------- */
  function buildOverlaySVG() {
    const map = activeMap();
    let out = "";

    // Ladders first (under snakes)
    Object.entries(map.ladders).forEach(([fromStr, toNum]) => {
      const a = squareCenter(Number(fromStr));
      const b = squareCenter(toNum);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      const nx = -dy / len;
      const ny = dx / len;
      const halfW = 1.65;

      const x1a = a.x + nx * halfW, y1a = a.y + ny * halfW;
      const x1b = a.x - nx * halfW, y1b = a.y - ny * halfW;
      const x2a = b.x + nx * halfW, y2a = b.y + ny * halfW;
      const x2b = b.x - nx * halfW, y2b = b.y - ny * halfW;

      // Shadow
      out += `<line x1="${x1a + 0.5}" y1="${y1a + 0.6}" x2="${x2a + 0.5}" y2="${y2a + 0.6}" stroke="rgba(0,0,0,0.22)" stroke-width="1.3" stroke-linecap="round"/>`;
      out += `<line x1="${x1b + 0.5}" y1="${y1b + 0.6}" x2="${x2b + 0.5}" y2="${y2b + 0.6}" stroke="rgba(0,0,0,0.22)" stroke-width="1.3" stroke-linecap="round"/>`;

      // Rungs
      const rungs = Math.max(3, Math.floor(len / 5.5));
      for (let i = 1; i < rungs; i++) {
        const t = i / rungs;
        const rx1 = x1a + (x2a - x1a) * t;
        const ry1 = y1a + (y2a - y1a) * t;
        const rx2 = x1b + (x2b - x1b) * t;
        const ry2 = y1b + (y2b - y1b) * t;
        out += `<line x1="${rx1}" y1="${ry1}" x2="${rx2}" y2="${ry2}" stroke="#b46a2c" stroke-width="0.95" stroke-linecap="round"/>`;
        out += `<line x1="${rx1}" y1="${ry1}" x2="${rx2}" y2="${ry2}" stroke="#e3a966" stroke-width="0.35" stroke-linecap="round"/>`;
      }

      // Rails
      out += `<line x1="${x1a}" y1="${y1a}" x2="${x2a}" y2="${y2a}" stroke="#7c4215" stroke-width="1.25" stroke-linecap="round"/>`;
      out += `<line x1="${x1b}" y1="${y1b}" x2="${x2b}" y2="${y2b}" stroke="#7c4215" stroke-width="1.25" stroke-linecap="round"/>`;
      out += `<line x1="${x1a}" y1="${y1a}" x2="${x2a}" y2="${y2a}" stroke="#c77d3b" stroke-width="0.5" stroke-linecap="round"/>`;
      out += `<line x1="${x1b}" y1="${y1b}" x2="${x2b}" y2="${y2b}" stroke="#c77d3b" stroke-width="0.5" stroke-linecap="round"/>`;
    });

    // Snakes (curved Bezier bodies with stripes, head, eyes, forked tongue)
    Object.entries(map.snakes).forEach(([headStr, tailNum], idx) => {
      const h = squareCenter(Number(headStr));
      const t = squareCenter(tailNum);
      const pal = SNAKE_PALETTES[idx % SNAKE_PALETTES.length];
      const dx = t.x - h.x;
      const dy = t.y - h.y;
      const len = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / len;
      const ny = dx / len;
      const amp = Math.min(11, Math.max(5.5, len * 0.22)) * (idx % 2 === 0 ? 1 : -1);

      const c1x = h.x + dx * 0.30 + nx * amp;
      const c1y = h.y + dy * 0.30 + ny * amp;
      const c2x = h.x + dx * 0.68 - nx * amp;
      const c2y = h.y + dy * 0.68 - ny * amp;
      const d = `M ${h.x} ${h.y} C ${c1x} ${c1y}, ${c2x} ${c2y}, ${t.x} ${t.y}`;

      // Shadow
      out += `<path d="${d}" fill="none" stroke="rgba(0,0,0,0.2)" stroke-width="3.2" stroke-linecap="round" transform="translate(0.5,0.7)"/>`;
      // Body outline
      out += `<path d="${d}" fill="none" stroke="rgba(0,0,0,0.45)" stroke-width="3.2" stroke-linecap="round"/>`;
      // Body fill
      out += `<path d="${d}" fill="none" stroke="${pal.body}" stroke-width="2.5" stroke-linecap="round"/>`;
      // Pattern stripe
      out += `<path d="${d}" fill="none" stroke="${pal.stripe}" stroke-width="0.9" stroke-dasharray="1.8 2.8" stroke-linecap="round"/>`;

      // Tail tip
      out += `<circle cx="${t.x}" cy="${t.y}" r="0.8" fill="${pal.head}"/>`;

      // Head angle facing away from curve start
      const angle = Math.atan2(c1y - h.y, c1x - h.x) * (180 / Math.PI);
      out += `
        <g transform="translate(${h.x},${h.y}) rotate(${angle})">
          <path d="M -2.2 0 L -4.2 -1 M -2.2 0 L -4.2 1" stroke="#ff4d4d" stroke-width="0.45" fill="none" stroke-linecap="round"/>
          <ellipse cx="0" cy="0" rx="2.5" ry="2.0" fill="${pal.head}" stroke="#1a1a1a" stroke-width="0.35"/>
          <circle cx="-0.7" cy="-0.85" r="0.58" fill="#fff"/>
          <circle cx="-0.7" cy="0.85" r="0.58" fill="#fff"/>
          <circle cx="-0.85" cy="-0.85" r="0.28" fill="#111"/>
          <circle cx="-0.85" cy="0.85" r="0.28" fill="#111"/>
        </g>`;
    });

    return `<svg viewBox="0 0 100 100" class="snakes-svg-overlay" aria-hidden="true">${out}</svg>`;
  }

  function updateTokensLayer() {
    const layer = document.getElementById("snakes-tokens-layer");
    if (!layer) return;
    const cur = curPlayerIdx();

    // Group active players sharing the same square to offset cleanly
    const bySq = new Map();
    state.active.forEach(pIdx => {
      const pos = state.positions[pIdx];
      if (!bySq.has(pos)) bySq.set(pos, []);
      bySq.get(pos).push(pIdx);
    });

    const offsets = {
      1: [[0, 0]],
      2: [[-2.0, 0], [2.0, 0]],
      3: [[-2.0, -1.5], [2.0, -1.5], [0, 2.0]],
      4: [[-2.0, -1.8], [2.0, -1.8], [-2.0, 1.8], [2.0, 1.8]]
    };

    // Reuse persistent token elements so CSS hop & slide transitions play smoothly
    const activeSet = new Set(state.active);
    layer.querySelectorAll(".sn-token").forEach(el => {
      if (!activeSet.has(Number(el.dataset.pidx))) el.remove();
    });

    state.active.forEach(pIdx => {
      const pos = state.positions[pIdx];
      const group = bySq.get(pos);
      const gi = group.indexOf(pIdx);
      const [ox, oy] = (offsets[group.length] || offsets[4])[gi] || [0, 0];

      let cx, cy;
      if (pos === 0) {
        // Neat staging row right at the bottom-left start corner
        cx = 3.8 + pIdx * 2.2;
        cy = 95.6;
      } else {
        const pt = squareCenter(pos);
        cx = pt.x + ox;
        cy = pt.y + oy;
      }

      let tok = layer.querySelector(`.sn-token[data-pidx="${pIdx}"]`);
      if (!tok) {
        tok = document.createElement("div");
        tok.dataset.pidx = String(pIdx);
        tok.style.background = PLAYERS[pIdx].hex;
        tok.textContent = PLAYERS[pIdx].tag;
        layer.appendChild(tok);
      }
      tok.className = `sn-token${pIdx === cur && state.phase !== "gameover" ? " current-player" : ""}${state.slidingIdx === pIdx ? " slide-fast" : ""}`;
      tok.style.left = `${cx}%`;
      tok.style.top = `${cy}%`;
    });
  }

  function render() {
    const mount = document.getElementById("board-mount");
    const panel = document.getElementById("side-panel");
    if (!mount || !panel) return;

    const cur = curPlayerIdx();
    const curP = PLAYERS[cur];
    appRef.setTurnBanner(
      state.phase === "gameover" ? `${PLAYERS[state.winner].name} Wins!` : `${curP.name}'s Turn${isBot(cur) ? " (Bot)" : ""}`,
      curP.hex
    );

    // Only rebuild the static board + SVG overlay if missing or preset changed;
    // keeps token DOM nodes alive so CSS hop & slide transitions never snap!
    const existingWrap = mount.querySelector(".snakes-board-wrap");
    if (!existingWrap || existingWrap.dataset.preset !== presetKey) {
      const frame = document.createElement("div");
      frame.className = "snakes-frame";
      const wrap = document.createElement("div");
      wrap.className = "snakes-board-wrap";
      wrap.dataset.preset = presetKey;
      const grid = document.createElement("div");
      grid.className = "snakes-grid";

      for (let r = 0; r < 10; r++) {
        const rowFromBottom = 9 - r;
        for (let c = 0; c < 10; c++) {
          const colInRow = rowFromBottom % 2 === 0 ? c : 9 - c;
          const num = rowFromBottom * 10 + colInRow + 1;
          const cell = document.createElement("div");
          const colorCls = num === 100 ? "goal" : `c${(num + rowFromBottom) % 5}`;
          cell.className = `sn-cell ${colorCls}`;
          cell.innerHTML = `<span class="sn-num">${num === 100 ? "🏆 100" : num}</span>`;
          grid.appendChild(cell);
        }
      }

      wrap.appendChild(grid);
      wrap.insertAdjacentHTML("beforeend", buildOverlaySVG());

      const tokLayer = document.createElement("div");
      tokLayer.id = "snakes-tokens-layer";
      tokLayer.className = "snakes-tokens-layer";
      wrap.appendChild(tokLayer);

      frame.appendChild(wrap);
      mount.innerHTML = "";
      mount.appendChild(frame);
    }
    updateTokensLayer();

    const canRoll = state.phase === "roll" && !state.rolling && !isBot(cur);
    const setupRows = PLAYERS.map((pl, idx) => {
      const mode = slotConfig[idx];
      const label = mode === "human" ? "Human" : mode === "bot" ? "Bot AI" : "Off";
      return `
        <div class="slot-setup-row">
          <div class="player-chip-left">
            <span class="player-swatch" style="background:${pl.hex}"></span>
            <span>${pl.name}</span>
          </div>
          <button class="slot-toggle ${mode}" data-slot="${idx}">${label}</button>
        </div>`;
    }).join("");

    const boardRows = state.active.slice().sort((a, b) => state.positions[b] - state.positions[a]).map(idx => {
      const pl = PLAYERS[idx];
      return `
        <div class="player-chip ${idx === cur && state.phase !== "gameover" ? "active" : ""}">
          <div class="player-chip-left">
            <span class="player-swatch" style="background:${pl.hex}"></span>
            <span>${pl.name}${isBot(idx) ? " 🤖" : ""}</span>
          </div>
          <span class="player-meta">${state.positions[idx]}/100</span>
        </div>`;
    }).join("");

    const logHTML = state.log.length
      ? state.log.slice(-16).map(line => `<div class="move-entry"><span>${line}</span></div>`).join("")
      : `<div class="empty-hint">Roll the die to step onto the board!</div>`;

    panel.innerHTML = `
      <div class="panel-card">
        <div class="panel-title">
          <span>Dice Roll</span>
          <span style="color:${curP.hex}">${curP.name}</span>
        </div>
        <div class="dice-widget">
          <button id="sn-die-btn" class="die-btn${state.rolling ? " rolling" : ""}" ${canRoll ? "" : "disabled"} aria-label="Roll dice">
            ${dieHTML(state.diceValue)}
          </button>
          <button id="sn-roll-btn" class="btn-primary btn-block btn-sm" ${canRoll ? "" : "disabled"}>
            ${state.rolling ? "Rolling…" : canRoll ? "Roll Die (Space)" : isBot(cur) ? `${curP.name} Bot Playing…` : "Moving…"}
          </button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title">Race Progress</div>
        <div class="player-chip-list">${boardRows}</div>
      </div>

      <div class="panel-card">
        <div class="panel-title">Board &amp; Players</div>
        <div class="segmented" style="margin-bottom:10px">
          <button data-preset="classic" class="${presetKey === "classic" ? "active" : ""}">Classic</button>
          <button data-preset="turbo" class="${presetKey === "turbo" ? "active" : ""}">Turbo Twist</button>
        </div>
        ${setupRows}
        <div class="control-row" style="margin-top:10px">
          <button id="sn-new" class="btn-secondary btn-block btn-sm">New Game</button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title">Turn Log</div>
        <div class="move-log" id="sn-log">${logHTML}</div>
      </div>
    `;

    const dieBtn = document.getElementById("sn-die-btn");
    const rollBtn = document.getElementById("sn-roll-btn");
    if (dieBtn) dieBtn.onclick = rollDice;
    if (rollBtn) rollBtn.onclick = rollDice;
    document.getElementById("sn-new").onclick = resetGame;

    panel.querySelectorAll("[data-preset]").forEach(btn => {
      btn.onclick = () => { presetKey = btn.dataset.preset; window.SoundFX.click(); resetGame(); };
    });

    panel.querySelectorAll("[data-slot]").forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.slot);
        const m = slotConfig[idx];
        const next = m === "human" ? "bot" : m === "bot" ? "off" : "human";
        const activeCount = slotConfig.filter((x, i) => (i === idx ? next : x) !== "off").length;
        if (activeCount < 2) {
          appRef.setToast("At least 2 players must be active.", "danger");
          window.SoundFX.error();
          return;
        }
        slotConfig[idx] = next;
        window.SoundFX.click();
        resetGame();
      };
    });

    const logEl = document.getElementById("sn-log");
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  function onKey(e) {
    if (e.code === "Space" && appRef && appRef.getActiveGameId() === "snakes") {
      const tag = (e.target && e.target.tagName) || "";
      if (tag === "BUTTON" || tag === "SELECT") return;
      if (state.phase === "roll" && !isBot(curPlayerIdx())) {
        e.preventDefault();
        rollDice();
      }
    }
  }

  function resetGame() {
    clearTimers();
    state = createInitialState();
    appRef.setToast(`${PLAYERS[curPlayerIdx()].name} starts! Reach square 100 first.`);
    render();
    if (isBot(curPlayerIdx())) later(rollDice, 600);
  }

  return {
    id: "snakes",
    title: "Snakes & Ladders",
    subtitle: "10×10 Classic Family Race",
    rulesHTML: `
      <p>Race your token from square 1 to square 100 — watch out for snakes!</p>
      <ul>
        <li><strong>Ladders:</strong> Land on the bottom of a ladder to climb straight up to its top.</li>
        <li><strong>Snakes:</strong> Land on a snake's head and slide all the way down to its tail.</li>
        <li><strong>Bonus Roll:</strong> Rolling a <strong>6</strong> grants an extra roll!</li>
        <li><strong>Exact Finish:</strong> You must roll the exact number needed to land on square 100.</li>
      </ul>
    `,
    mount(app) {
      appRef = app;
      if (!state) state = createInitialState();
      // Recover cleanly if unmounted mid-roll or mid-hop/slide
      if (state.rolling || state.phase === "moving") {
        state.rolling = false;
        state.slidingIdx = -1;
        state.phase = "roll";
      }
      window.addEventListener("keydown", onKey);
      render();
      const cur = curPlayerIdx();
      if (state.phase === "gameover") {
        appRef.setToast(`${PLAYERS[state.winner].name} reached 100 and won!`, "highlight");
      } else if (state.phase === "roll" && isBot(cur)) {
        later(rollDice, 650);
      } else {
        appRef.setToast(`${PLAYERS[cur].name}'s turn — roll the die!`);
      }
    },
    unmount() {
      clearTimers();
      window.removeEventListener("keydown", onKey);
    }
  };
})();
