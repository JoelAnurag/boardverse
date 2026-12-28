/* Complete Ludo Game Engine (2-4 Players, Human/Bot Toggle, Animated Dice, Safe Stars, Smart AI) */
window.LudoGame = (function () {
  const COLORS = [
    { id: "red",    name: "Red",    hex: "#e04f4f", startIdx: 0,  yardArea: "1 / 1 / 7 / 7" },
    { id: "green",  name: "Green",  hex: "#2ea86f", startIdx: 13, yardArea: "1 / 10 / 7 / 16" },
    { id: "yellow", name: "Yellow", hex: "#e8b31e", startIdx: 26, yardArea: "10 / 10 / 16 / 16" },
    { id: "blue",   name: "Blue",   hex: "#367fe0", startIdx: 39, yardArea: "10 / 1 / 16 / 7" }
  ];

  // 52-square clockwise outer track (row, col) on 15x15 grid
  const MAIN_PATH = [
    [6,1],[6,2],[6,3],[6,4],[6,5],
    [5,6],[4,6],[3,6],[2,6],[1,6],[0,6],
    [0,7],[0,8],
    [1,8],[2,8],[3,8],[4,8],[5,8],
    [6,9],[6,10],[6,11],[6,12],[6,13],[6,14],
    [7,14],[8,14],
    [8,13],[8,12],[8,11],[8,10],[8,9],
    [9,8],[10,8],[11,8],[12,8],[13,8],[14,8],
    [14,7],[14,6],
    [13,6],[12,6],[11,6],[10,6],[9,6],
    [8,5],[8,4],[8,3],[8,2],[8,1],[8,0],
    [7,0],[6,0]
  ];

  const HOME_PATH = {
    red:    [[7,1],[7,2],[7,3],[7,4],[7,5]],
    green:  [[1,7],[2,7],[3,7],[4,7],[5,7]],
    yellow: [[7,13],[7,12],[7,11],[7,10],[7,9]],
    blue:   [[13,7],[12,7],[11,7],[10,7],[9,7]]
  };

  const SAFE_INDICES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

  const PIP_MAP = {
    1: [4],
    2: [0, 8],
    3: [0, 4, 8],
    4: [0, 2, 6, 8],
    5: [0, 2, 4, 6, 8],
    6: [0, 2, 3, 5, 6, 8]
  };

  // Slot control: "human" | "bot" | "off"
  let slotConfig = ["human", "bot", "bot", "bot"];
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

  function createInitialState() {
    const active = [];
    slotConfig.forEach((ctrl, idx) => {
      if (ctrl !== "off") active.push(idx);
    });
    if (active.length < 2) {
      slotConfig = ["human", "bot", "off", "off"];
      active.length = 0;
      active.push(0, 1);
    }

    const tokens = COLORS.map(() => [-1, -1, -1, -1]); // -1 yard, 0..50 track, 51..55 home col, 56 finished
    return {
      active,
      turnPtr: 0,           // index into active[]
      tokens,
      diceValue: 6,
      rolling: false,
      phase: "roll",        // "roll" | "choose" | "animating" | "gameover"
      movable: [],          // token indices for current player
      consecutiveSixes: 0,
      log: [],
      standings: [],        // player indices in finish order
      winner: null
    };
  }

  function currentPlayerIdx() { return state.active[state.turnPtr]; }
  function isBot(pIdx) { return slotConfig[pIdx] === "bot"; }

  function globalIndexFor(pIdx, step) {
    if (step < 0 || step > 50) return -1;
    return (COLORS[pIdx].startIdx + step) % 52;
  }

  function getMovableTokens(pIdx, die) {
    const res = [];
    state.tokens[pIdx].forEach((step, tIdx) => {
      if (step === -1) {
        if (die === 6) res.push(tIdx);
      } else if (step < 56 && step + die <= 56) {
        res.push(tIdx);
      }
    });
    return res;
  }

  function addLog(msg) {
    state.log.push(msg);
    if (state.log.length > 40) state.log.shift();
  }

  function rollDice() {
    if (state.phase !== "roll" || state.rolling) return;
    const pIdx = currentPlayerIdx();
    state.rolling = true;
    window.SoundFX.dice();
    render();

    let ticks = 0;
    const spin = () => {
      state.diceValue = 1 + Math.floor(Math.random() * 6);
      ticks++;
      renderDiceOnly();
      if (ticks < 6) {
        later(spin, 65);
      } else {
        state.rolling = false;
        const val = 1 + Math.floor(Math.random() * 6);
        state.diceValue = val;
        onDiceResult(pIdx, val);
      }
    };
    spin();
  }

  function onDiceResult(pIdx, val) {
    const col = COLORS[pIdx];
    if (val === 6) {
      state.consecutiveSixes++;
      if (state.consecutiveSixes >= 3) {
        state.phase = "animating";
        addLog(`${col.name} rolled three 6s — turn forfeited!`);
        appRef.setToast(`${col.name} rolled three 6s in a row — turn skipped!`, "danger");
        window.SoundFX.error();
        state.consecutiveSixes = 0;
        render();
        later(() => advanceTurn(false), 1100);
        return;
      }
    } else {
      state.consecutiveSixes = 0;
    }

    const movable = getMovableTokens(pIdx, val);
    if (movable.length === 0) {
      state.phase = "animating";
      addLog(`${col.name} rolled ${val} — no legal moves.`);
      appRef.setToast(`${col.name} rolled ${val} — no legal moves.`);
      render();
      later(() => advanceTurn(val === 6), 800);
      return;
    }

    state.movable = movable;
    state.phase = "choose";
    addLog(`${col.name} rolled ${val}.`);

    if (isBot(pIdx)) {
      appRef.setToast(`${col.name} (Bot) rolled ${val}…`);
      render();
      later(() => {
        const chosen = pickBotToken(pIdx, val, movable);
        moveToken(pIdx, chosen);
      }, 520);
    } else if (movable.length === 1) {
      // Tactile auto-move when only one token can legally move (still briefly shows the die!)
      appRef.setToast(`${col.name} rolled ${val} — moving token…`);
      render();
      later(() => {
        if (state.phase === "choose" && currentPlayerIdx() === pIdx) {
          moveToken(pIdx, movable[0]);
        }
      }, 420);
    } else {
      appRef.setToast(`${col.name} rolled ${val}! Click a pulsing token to move.`, "highlight");
      render();
    }
  }

  function moveToken(pIdx, tIdx) {
    if (state.phase !== "choose" || pIdx !== currentPlayerIdx() || !state.movable.includes(tIdx)) return;
    const col = COLORS[pIdx];
    const die = state.diceValue;
    const oldStep = state.tokens[pIdx][tIdx];
    const newStep = oldStep === -1 ? 0 : oldStep + die;

    state.tokens[pIdx][tIdx] = newStep;
    state.movable = [];
    state.phase = "animating";

    let captured = false;
    let reachedHome = false;

    if (newStep === 56) {
      reachedHome = true;
      window.SoundFX.king();
      addLog(`${col.name} brought a token home! (${state.tokens[pIdx].filter(x => x === 56).length}/4)`);
      appRef.setToast(`${col.name} reached HOME! Bonus turn!`, "highlight");
    } else if (oldStep === -1) {
      window.SoundFX.hop();
      addLog(`${col.name} deployed a token to start!`);
    } else {
      window.SoundFX.hop();
    }

    // Check capture on main track
    if (newStep >= 0 && newStep <= 50) {
      const gIdx = globalIndexFor(pIdx, newStep);
      if (!SAFE_INDICES.has(gIdx)) {
        state.active.forEach(otherIdx => {
          if (otherIdx === pIdx) return;
          state.tokens[otherIdx].forEach((otherStep, otIdx) => {
            if (otherStep >= 0 && otherStep <= 50 && globalIndexFor(otherIdx, otherStep) === gIdx) {
              state.tokens[otherIdx][otIdx] = -1;
              captured = true;
              addLog(`${col.name} captured ${COLORS[otherIdx].name}'s token!`);
            }
          });
        });
        if (captured) {
          window.SoundFX.capture();
          appRef.setToast(`${col.name} captured a rival! Bonus turn!`, "highlight");
        }
      }
    }

    // Check win
    if (state.tokens[pIdx].every(s => s === 56)) {
      state.phase = "gameover";
      state.winner = pIdx;
      if (!state.standings.includes(pIdx)) state.standings.push(pIdx);
      // Rank remaining players by progress
      const remaining = state.active
        .filter(id => !state.standings.includes(id))
        .sort((a, b) => playerProgress(b) - playerProgress(a));
      const fullStandings = state.standings.concat(remaining);

      window.SoundFX.win();
      window.Confetti.burst();
      const humanWin = !isBot(pIdx);
      window.GameStorage.recordFinish("ludo", humanWin);
      appRef.setToast(`${col.name} wins Ludo!`, "highlight");
      render();
      later(() => {
        appRef.showVictory({
          title: `${col.name} Wins Ludo!`,
          subtitle: `${col.name} got all 4 tokens home first!`,
          standings: fullStandings.map((id, rank) => ({
            label: `#${rank + 1} ${COLORS[id].name}${isBot(id) ? " (Bot)" : ""}`,
            value: `${state.tokens[id].filter(x => x === 56).length}/4 home`,
            color: COLORS[id].hex
          })),
          onPlayAgain: resetGame
        });
      }, 450);
      return;
    }

    render();
    const extraTurn = die === 6 || captured || reachedHome;
    if (die !== 6 && (captured || reachedHome)) state.consecutiveSixes = 0;
    later(() => advanceTurn(extraTurn), captured || reachedHome ? 760 : 360);
  }

  function advanceTurn(keepTurn) {
    if (state.phase === "gameover") return;
    if (!keepTurn) {
      state.turnPtr = (state.turnPtr + 1) % state.active.length;
      state.consecutiveSixes = 0;
    }
    state.phase = "roll";
    state.movable = [];
    const pIdx = currentPlayerIdx();
    const col = COLORS[pIdx];
    render();

    if (isBot(pIdx)) {
      appRef.setToast(`${col.name} (Bot) is rolling…`);
      later(rollDice, 540);
    } else {
      appRef.setToast(keepTurn ? `${col.name} gets a bonus roll!` : `${col.name}'s turn — roll the die!`, keepTurn ? "highlight" : "");
    }
  }

  function playerProgress(pIdx) {
    return state.tokens[pIdx].reduce((sum, s) => sum + (s < 0 ? 0 : s + 1), 0);
  }

  function pickBotToken(pIdx, die, movable) {
    let bestToken = movable[0];
    let bestScore = -Infinity;
    for (const tIdx of movable) {
      const oldStep = state.tokens[pIdx][tIdx];
      const newStep = oldStep === -1 ? 0 : oldStep + die;
      let score = 0;
      if (newStep === 56) score += 200;
      if (oldStep === -1) score += 110;
      if (newStep > 50 && newStep < 56) score += 65;

      if (newStep >= 0 && newStep <= 50) {
        const gIdx = globalIndexFor(pIdx, newStep);
        if (SAFE_INDICES.has(gIdx)) {
          score += 45;
        } else {
          // Check capture opportunity
          for (const otherIdx of state.active) {
            if (otherIdx === pIdx) continue;
            for (const os of state.tokens[otherIdx]) {
              if (os >= 0 && os <= 50 && globalIndexFor(otherIdx, os) === gIdx) {
                score += 180;
              }
            }
          }
        }
      }
      // Slight preference to advance leading piece
      score += newStep * 0.6 + Math.random() * 5;
      if (score > bestScore) {
        bestScore = score;
        bestToken = tIdx;
      }
    }
    return bestToken;
  }

  function dieHTML(val) {
    const on = new Set(PIP_MAP[val] || [4]);
    let pips = "";
    for (let i = 0; i < 9; i++) {
      pips += `<span class="die-pip${on.has(i) ? " on" : ""}"></span>`;
    }
    return pips;
  }

  function renderDiceOnly() {
    const btn = document.getElementById("ludo-die-btn");
    if (btn) btn.innerHTML = dieHTML(state.diceValue);
  }

  function render() {
    const mount = document.getElementById("board-mount");
    const panel = document.getElementById("side-panel");
    if (!mount || !panel) return;

    const curIdx = currentPlayerIdx();
    const curCol = COLORS[curIdx];
    appRef.setTurnBanner(
      state.phase === "gameover" ? `${COLORS[state.winner].name} Wins!` : `${curCol.name}'s Turn${isBot(curIdx) ? " (Bot)" : ""}`,
      curCol.hex
    );

    // Map cell tokens keyed by "r,c"
    const cellTokens = new Map();
    state.active.forEach(pIdx => {
      state.tokens[pIdx].forEach((step, tIdx) => {
        if (step >= 0 && step <= 50) {
          const [r, c] = MAIN_PATH[globalIndexFor(pIdx, step)];
          const key = `${r},${c}`;
          if (!cellTokens.has(key)) cellTokens.set(key, []);
          cellTokens.get(key).push({ pIdx, tIdx });
        } else if (step >= 51 && step <= 55) {
          const [r, c] = HOME_PATH[COLORS[pIdx].id][step - 51];
          const key = `${r},${c}`;
          if (!cellTokens.has(key)) cellTokens.set(key, []);
          cellTokens.get(key).push({ pIdx, tIdx });
        }
      });
    });

    const frame = document.createElement("div");
    frame.className = "ludo-frame";
    const grid = document.createElement("div");
    grid.className = "ludo-grid";

    // Build lookup sets for special cells
    const startCellMap = new Map();
    COLORS.forEach(col => {
      const [r, c] = MAIN_PATH[col.startIdx];
      startCellMap.set(`${r},${c}`, col.id);
    });
    const safeCellSet = new Set();
    SAFE_INDICES.forEach(idx => {
      const [r, c] = MAIN_PATH[idx];
      safeCellSet.add(`${r},${c}`);
    });
    const homeColMap = new Map();
    Object.entries(HOME_PATH).forEach(([cid, coords]) => {
      coords.forEach(([r, c]) => homeColMap.set(`${r},${c}`, cid));
    });

    function isInsideRect(r, c, r0, c0, r1, c1) {
      return r >= r0 && r <= r1 && c >= c0 && c <= c1;
    }

    // 4 Corner Yards
    COLORS.forEach((col, pIdx) => {
      const yard = document.createElement("div");
      yard.className = `ludo-yard ${col.id}${curIdx === pIdx && state.phase !== "gameover" ? " active-turn" : ""}`;
      yard.style.gridArea = col.yardArea;
      const inner = document.createElement("div");
      inner.className = "ludo-yard-inner";
      for (let slot = 0; slot < 4; slot++) {
        const slotEl = document.createElement("div");
        slotEl.className = `ludo-slot ${col.id}`;
        if (state.active.includes(pIdx) && state.tokens[pIdx][slot] === -1) {
          const tok = document.createElement("div");
          const canMove = state.phase === "choose" && pIdx === curIdx && !isBot(pIdx) && state.movable.includes(slot);
          tok.className = `ludo-token ${col.id}${canMove ? " movable" : ""}`;
          if (canMove) tok.addEventListener("click", () => moveToken(pIdx, slot));
          slotEl.appendChild(tok);
        }
        inner.appendChild(slotEl);
      }
      yard.appendChild(inner);
      grid.appendChild(yard);
    });

    // Center 3x3 Finish Hub
    const center = document.createElement("div");
    center.className = "ludo-center";
    center.style.gridArea = "7 / 7 / 10 / 10";
    center.innerHTML = `
      <svg viewBox="0 0 90 90" aria-hidden="true">
        <polygon points="0,0 45,45 0,90" fill="#e04f4f"/>
        <polygon points="0,0 90,0 45,45" fill="#2ea86f"/>
        <polygon points="90,0 90,90 45,45" fill="#e8b31e"/>
        <polygon points="0,90 90,90 45,45" fill="#367fe0"/>
        <circle cx="45" cy="45" r="13" fill="#fffaf0" stroke="#2c2118" stroke-width="2"/>
        <text x="45" y="49.5" text-anchor="middle" font-size="11" font-weight="800" fill="#2c2118">★</text>
      </svg>
    `;
    grid.appendChild(center);

    // Track & Home Column cells
    for (let r = 0; r < 15; r++) {
      for (let c = 0; c < 15; c++) {
        if (isInsideRect(r, c, 0, 0, 5, 5) ||
            isInsideRect(r, c, 0, 9, 5, 14) ||
            isInsideRect(r, c, 9, 0, 14, 5) ||
            isInsideRect(r, c, 9, 9, 14, 14) ||
            isInsideRect(r, c, 6, 6, 8, 8)) continue;

        const cell = document.createElement("div");
        const key = `${r},${c}`;
        cell.className = "ludo-cell";
        cell.style.gridArea = `${r + 1} / ${c + 1}`;
        if (startCellMap.has(key)) cell.classList.add(`start-${startCellMap.get(key)}`, "safe-star");
        else if (homeColMap.has(key)) cell.classList.add(`path-${homeColMap.get(key)}`);
        else if (safeCellSet.has(key)) cell.classList.add("safe-star");

        const list = cellTokens.get(key);
        if (list && list.length > 0) {
          const stack = document.createElement("div");
          const multiCls = list.length >= 4 ? " multi-4" : list.length === 3 ? " multi-3" : list.length === 2 ? " multi-2" : "";
          stack.className = `token-stack${multiCls}`;
          list.forEach(({ pIdx, tIdx }) => {
            const tok = document.createElement("div");
            const canMove = state.phase === "choose" && pIdx === curIdx && !isBot(pIdx) && state.movable.includes(tIdx);
            tok.className = `ludo-token ${COLORS[pIdx].id}${canMove ? " movable" : ""}`;
            if (canMove) tok.addEventListener("click", () => moveToken(pIdx, tIdx));
            stack.appendChild(tok);
          });
          cell.appendChild(stack);
        }
        grid.appendChild(cell);
      }
    }

    frame.appendChild(grid);
    mount.innerHTML = "";
    mount.appendChild(frame);

    // Side panel
    const canRoll = state.phase === "roll" && !state.rolling && !isBot(curIdx);
    const setupRows = COLORS.map((col, idx) => {
      const mode = slotConfig[idx];
      const label = mode === "human" ? "Human" : mode === "bot" ? "Bot AI" : "Off";
      return `
        <div class="slot-setup-row">
          <div class="player-chip-left">
            <span class="player-swatch" style="background:${col.hex}"></span>
            <span>${col.name}</span>
          </div>
          <button class="slot-toggle ${mode}" data-slot="${idx}">${label}</button>
        </div>`;
    }).join("");

    const standingsRows = state.active.map(idx => {
      const col = COLORS[idx];
      const homeCount = state.tokens[idx].filter(s => s === 56).length;
      const yardCount = state.tokens[idx].filter(s => s === -1).length;
      return `
        <div class="player-chip ${idx === curIdx && state.phase !== "gameover" ? "active" : ""}">
          <div class="player-chip-left">
            <span class="player-swatch" style="background:${col.hex}"></span>
            <span>${col.name}${isBot(idx) ? " 🤖" : ""}</span>
          </div>
          <span class="player-meta">${homeCount}/4 home • ${yardCount} yard</span>
        </div>`;
    }).join("");

    const logHTML = state.log.length
      ? state.log.slice(-16).map(line => `<div class="move-entry"><span>${line}</span></div>`).join("")
      : `<div class="empty-hint">Roll a 6 to bring a token out!</div>`;

    panel.innerHTML = `
      <div class="panel-card">
        <div class="panel-title">
          <span>Dice Roll</span>
          <span style="color:${curCol.hex}">${curCol.name}</span>
        </div>
        <div class="dice-widget">
          <button id="ludo-die-btn" class="die-btn${state.rolling ? " rolling" : ""}" ${canRoll ? "" : "disabled"} aria-label="Roll dice">
            ${dieHTML(state.diceValue)}
          </button>
          <button id="ludo-roll-text" class="btn-primary btn-block btn-sm" ${canRoll ? "" : "disabled"}>
            ${state.rolling ? "Rolling…" : state.phase === "choose" && !isBot(curIdx) ? "Pick a pulsing token" : canRoll ? "Roll Die (Space)" : isBot(curIdx) ? `${curCol.name} Bot Playing…` : "Moving…"}
          </button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title">Standings</div>
        <div class="player-chip-list">${standingsRows}</div>
      </div>

      <div class="panel-card">
        <div class="panel-title">
          <span>Players (click to toggle)</span>
        </div>
        ${setupRows}
        <div class="control-row" style="margin-top:10px">
          <button id="ludo-new" class="btn-secondary btn-block btn-sm">New Game</button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title">Turn Log</div>
        <div class="move-log" id="ludo-log">${logHTML}</div>
      </div>
    `;

    const dieBtn = document.getElementById("ludo-die-btn");
    const rollBtn = document.getElementById("ludo-roll-text");
    if (dieBtn) dieBtn.onclick = rollDice;
    if (rollBtn) rollBtn.onclick = rollDice;
    document.getElementById("ludo-new").onclick = resetGame;

    panel.querySelectorAll("[data-slot]").forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.dataset.slot);
        const cur = slotConfig[idx];
        const next = cur === "human" ? "bot" : cur === "bot" ? "off" : "human";
        const activeCount = slotConfig.filter((m, i) => (i === idx ? next : m) !== "off").length;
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

    const logEl = document.getElementById("ludo-log");
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  function onKey(e) {
    if (e.code === "Space" && appRef && appRef.getActiveGameId() === "ludo") {
      const targetTag = (e.target && e.target.tagName) || "";
      if (targetTag === "BUTTON" || targetTag === "SELECT") return;
      if (state.phase === "roll" && !isBot(currentPlayerIdx())) {
        e.preventDefault();
        rollDice();
      }
    }
  }

  function resetGame() {
    clearTimers();
    state = createInitialState();
    appRef.setToast(`${COLORS[currentPlayerIdx()].name} starts! Roll a 6 to leave the yard.`);
    render();
    if (isBot(currentPlayerIdx())) {
      later(rollDice, 600);
    }
  }

  return {
    id: "ludo",
    title: "Ludo",
    subtitle: "2–4 Players • Dice Race",
    rulesHTML: `
      <p>Be the first player to move all 4 tokens around the board and into the center finish triangle!</p>
      <ul>
        <li><strong>Leaving the Yard:</strong> Roll a <strong>6</strong> to place a token on your colored start square.</li>
        <li><strong>Bonus Rolls:</strong> Rolling a 6, capturing an opponent's token, or getting a token home awards an extra roll. Three consecutive 6s forfeit your turn!</li>
        <li><strong>Capturing &amp; Safe Zones:</strong> Landing on an opponent sends them back to their yard — unless they are on a colored start square or a <strong>★ star</strong> safe square.</li>
        <li><strong>Exact Home Roll:</strong> You must roll the exact number needed to enter the center triangle.</li>
      </ul>
    `,
    mount(app) {
      appRef = app;
      if (!state) state = createInitialState();
      // Recover cleanly if unmounted mid-roll or mid-animation
      if (state.rolling || state.phase === "animating") {
        state.rolling = false;
        state.phase = "roll";
        state.movable = [];
      }
      window.addEventListener("keydown", onKey);
      render();
      const curIdx = currentPlayerIdx();
      if (state.phase === "choose" && isBot(curIdx) && state.movable.length > 0) {
        later(() => {
          const chosen = pickBotToken(curIdx, state.diceValue, state.movable);
          moveToken(curIdx, chosen);
        }, 480);
      } else if (state.phase === "choose" && !isBot(curIdx) && state.movable.length === 1) {
        later(() => {
          if (state.phase === "choose" && currentPlayerIdx() === curIdx) moveToken(curIdx, state.movable[0]);
        }, 420);
      } else if (state.phase === "roll" && isBot(curIdx)) {
        later(rollDice, 650);
      } else if (state.phase === "gameover") {
        appRef.setToast(`${COLORS[state.winner].name} wins Ludo!`, "highlight");
      } else if (state.phase === "choose") {
        appRef.setToast(`${COLORS[curIdx].name} rolled ${state.diceValue}! Click a pulsing token to move.`, "highlight");
      } else {
        appRef.setToast(`${COLORS[curIdx].name}'s turn — roll the die!`);
      }
    },
    unmount() {
      clearTimers();
      window.removeEventListener("keydown", onKey);
    }
  };
})();
