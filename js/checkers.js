/* Complete Checkers (English Draughts) Engine + Multi-Jump + Alpha-Beta AI + UI */
window.CheckersGame = (function () {
  const CROWN_SVG = `<svg viewBox="0 0 24 24" class="checker-crown" aria-hidden="true">
    <path d="M3 18L2 8l5.5 4L12 5l4.5 7L22 8l-1 10H3z" fill="#f5cd78" stroke="#4a2e00" stroke-width="1.4" stroke-linejoin="round"/>
    <rect x="3" y="18" width="18" height="2.8" rx="1.2" fill="#e2b45a" stroke="#4a2e00" stroke-width="1.2"/>
  </svg>`;

  const FILES = "abcdefgh";
  let state = null;
  let ui = { mode: "ai", difficulty: "medium" };
  let selected = null;
  let legalMoves = [];
  let aiTimer = null;
  let victoryTimer = null;
  let appRef = null;

  function clearTimers() {
    clearTimeout(aiTimer);
    clearTimeout(victoryTimer);
    aiTimer = null;
    victoryTimer = null;
  }

  function createInitialState() {
    // 'r' red man, 'R' red king, 'b' black man, 'B' black king
    // Black starts top (rows 0-2), Red starts bottom (rows 5-7); Red moves first
    const board = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) board[r][c] = "b";
      }
    }
    for (let r = 5; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if ((r + c) % 2 === 1) board[r][c] = "r";
      }
    }
    return {
      board,
      turn: "r",
      mustContinueFrom: null, // {r, c} during multi-jump chain
      noProgressPlies: 0,
      history: [],
      moveLog: [],
      lastMove: null,
      gameOver: false,
      resultText: ""
    };
  }

  function cloneBoard(b) { return b.map(r => r.slice()); }
  function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function colorOf(p) { return p ? p.toLowerCase() : null; }
  function isKing(p) { return p === "R" || p === "B"; }
  function enemy(color) { return color === "r" ? "b" : "r"; }

  function dirsFor(p) {
    if (isKing(p)) return [[-1,-1],[-1,1],[1,-1],[1,1]];
    return colorOf(p) === "r" ? [[-1,-1],[-1,1]] : [[1,-1],[1,1]];
  }

  function getJumpsFrom(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    const opp = enemy(colorOf(p));
    const jumps = [];
    for (const [dr, dc] of dirsFor(p)) {
      const mr = r + dr, mc = c + dc;
      const lr = r + dr * 2, lc = c + dc * 2;
      if (inBounds(lr, lc) && board[mr][mc] && colorOf(board[mr][mc]) === opp && !board[lr][lc]) {
        jumps.push({ fr: r, fc: c, tr: lr, tc: lc, capture: { r: mr, c: mc } });
      }
    }
    return jumps;
  }

  function getStepsFrom(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    const steps = [];
    for (const [dr, dc] of dirsFor(p)) {
      const nr = r + dr, nc = c + dc;
      if (inBounds(nr, nc) && !board[nr][nc]) {
        steps.push({ fr: r, fc: c, tr: nr, tc: nc, capture: null });
      }
    }
    return steps;
  }

  function getLegalMoves(board, turn, mustFrom = null) {
    if (mustFrom) {
      return getJumpsFrom(board, mustFrom.r, mustFrom.c);
    }
    const jumps = [];
    const steps = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || colorOf(p) !== turn) continue;
        jumps.push(...getJumpsFrom(board, r, c));
        if (jumps.length === 0) steps.push(...getStepsFrom(board, r, c));
      }
    }
    // Forced capture rule
    return jumps.length > 0 ? jumps : steps;
  }

  function coordStr(r, c) { return FILES[c] + (8 - r); }

  function applySingleMove(s, m, recordHistory = true) {
    if (recordHistory) {
      s.history.push({
        board: cloneBoard(s.board),
        turn: s.turn,
        mustContinueFrom: s.mustContinueFrom ? Object.assign({}, s.mustContinueFrom) : null,
        noProgressPlies: s.noProgressPlies,
        moveLog: s.moveLog.slice(),
        lastMove: s.lastMove ? Object.assign({}, s.lastMove) : null,
        gameOver: s.gameOver,
        resultText: s.resultText
      });
    }

    const p = s.board[m.fr][m.fc];
    const mover = colorOf(p);
    s.board[m.fr][m.fc] = null;
    if (m.capture) {
      s.board[m.capture.r][m.capture.c] = null;
    }

    let promoted = false;
    let placed = p;
    if (p === "r" && m.tr === 0) { placed = "R"; promoted = true; }
    if (p === "b" && m.tr === 7) { placed = "B"; promoted = true; }
    s.board[m.tr][m.tc] = placed;

    const note = `${mover === "r" ? "Red" : "Blk"} ${coordStr(m.fr, m.fc)}${m.capture ? "×" : "→"}${coordStr(m.tr, m.tc)}${promoted ? " (K)" : ""}`;
    if (recordHistory) s.moveLog.push(note);

    s.lastMove = { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc };
    s.noProgressPlies = (m.capture || promoted) ? 0 : s.noProgressPlies + 1;

    // Multi-jump check (ends immediately if promoted on American checkers rules)
    if (m.capture && !promoted) {
      const moreJumps = getJumpsFrom(s.board, m.tr, m.tc);
      if (moreJumps.length > 0) {
        s.mustContinueFrom = { r: m.tr, c: m.tc };
        return { continued: true, promoted, captured: !!m.capture };
      }
    }

    s.mustContinueFrom = null;
    s.turn = enemy(mover);
    return { continued: false, promoted, captured: !!m.capture };
  }

  function countPieces(board) {
    let r = 0, b = 0, rK = 0, bK = 0;
    for (let i = 0; i < 8; i++) {
      for (let j = 0; j < 8; j++) {
        const p = board[i][j];
        if (p === "r") r++;
        else if (p === "R") { r++; rK++; }
        else if (p === "b") b++;
        else if (p === "B") { b++; bK++; }
      }
    }
    return { r, b, rK, bK };
  }

  function executeMove(m) {
    const mover = state.turn;
    const res = applySingleMove(state, m, true);

    if (res.promoted) window.SoundFX.king();
    else if (res.captured) window.SoundFX.capture();
    else window.SoundFX.move();

    if (res.continued) {
      selected = { r: state.mustContinueFrom.r, c: state.mustContinueFrom.c };
      legalMoves = getLegalMoves(state.board, state.turn, state.mustContinueFrom);
      appRef.setToast("Multi-jump available! Continue jumping.", "highlight");
      render();
      if (ui.mode === "ai" && state.turn === "b") scheduleAI();
      return;
    }

    selected = null;
    legalMoves = [];

    // End conditions
    const counts = countPieces(state.board);
    const nextLegal = getLegalMoves(state.board, state.turn, null);

    if (counts.r === 0 || counts.b === 0 || nextLegal.length === 0) {
      state.gameOver = true;
      const winner = counts.r === 0 ? "b" : counts.b === 0 ? "r" : mover;
      const winnerName = winner === "r" ? "Red" : "Black";
      state.resultText = `${winnerName} wins!`;
      window.SoundFX.win();
      window.Confetti.burst();
      window.GameStorage.recordFinish("checkers", ui.mode === "pvp" || winner === "r");
      appRef.setToast(state.resultText, "highlight");
      render();
      clearTimeout(victoryTimer);
      victoryTimer = setTimeout(() => {
        appRef.showVictory({
          title: `${winnerName} Wins!`,
          subtitle: counts.r === 0 || counts.b === 0 ? "Captured all opponent pieces!" : "Opponent has no legal moves.",
          onPlayAgain: resetGame
        });
      }, 420);
      return;
    }

    if (state.noProgressPlies >= 80) {
      state.gameOver = true;
      state.resultText = "Draw — 40 moves without capture or promotion.";
      window.GameStorage.recordFinish("checkers", false);
      appRef.setToast(state.resultText, "highlight");
      render();
      appRef.showVictory({ title: "Draw", subtitle: "40 moves passed without capture or promotion.", trophy: "🤝", onPlayAgain: resetGame });
      return;
    }

    const nextJumps = nextLegal.some(x => x.capture);
    if (res.promoted) appRef.setToast("Crowned King!", "highlight");
    else if (nextJumps) appRef.setToast("Forced capture available!", "highlight");
    else appRef.setToast("");

    render();

    if (ui.mode === "ai" && state.turn === "b" && !state.gameOver) {
      scheduleAI();
    }
  }

  /* ---------- Alpha-Beta AI ---------- */
  function evaluate(board) {
    // Positive = good for Black (AI)
    let score = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const centerBonus = (c >= 2 && c <= 5 && r >= 2 && r <= 5) ? 10 : 0;
        if (p === "b") {
          const advance = r * 4;
          const backRow = r === 0 ? 12 : 0;
          score += 100 + advance + centerBonus + backRow;
        } else if (p === "B") {
          score += 175 + centerBonus;
        } else if (p === "r") {
          const advance = (7 - r) * 4;
          const backRow = r === 7 ? 12 : 0;
          score -= 100 + advance + centerBonus + backRow;
        } else if (p === "R") {
          score -= 175 + centerBonus;
        }
      }
    }
    return score;
  }

  function simClone(board, turn, mustFrom) {
    return { board: cloneBoard(board), turn, mustContinueFrom: mustFrom ? Object.assign({}, mustFrom) : null, noProgressPlies: 0, lastMove: null };
  }

  function alphaBeta(board, turn, mustFrom, depth, alpha, beta) {
    const moves = getLegalMoves(board, turn, mustFrom);
    if (moves.length === 0) {
      return turn === "b" ? -99999 - depth : 99999 + depth;
    }
    if (depth === 0) return evaluate(board);

    const maximizing = turn === "b";
    let best = maximizing ? -Infinity : Infinity;
    for (const m of moves) {
      const sim = simClone(board, turn, mustFrom);
      const res = applySingleMove(sim, m, false);
      const nextDepth = res.continued ? depth : depth - 1;
      const val = alphaBeta(sim.board, sim.turn, sim.mustContinueFrom, nextDepth, alpha, beta);
      if (maximizing) {
        if (val > best) best = val;
        if (val > alpha) alpha = val;
      } else {
        if (val < best) best = val;
        if (val < beta) beta = val;
      }
      if (beta <= alpha) break;
    }
    return best;
  }

  function pickAIMove() {
    const moves = getLegalMoves(state.board, "b", state.mustContinueFrom);
    if (moves.length === 0) return null;
    if (moves.length === 1) return moves[0];

    if (ui.difficulty === "easy") {
      return moves[Math.floor(Math.random() * moves.length)];
    }

    const depth = ui.difficulty === "hard" ? 5 : 3;
    let bestVal = -Infinity;
    let bestMoves = [];
    for (const m of moves) {
      const sim = simClone(state.board, "b", state.mustContinueFrom);
      const res = applySingleMove(sim, m, false);
      const val = alphaBeta(sim.board, sim.turn, sim.mustContinueFrom, res.continued ? depth : depth - 1, -Infinity, Infinity);
      if (val > bestVal) {
        bestVal = val;
        bestMoves = [m];
      } else if (val === bestVal) {
        bestMoves.push(m);
      }
    }
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  function scheduleAI() {
    clearTimeout(aiTimer);
    appRef.setToast("AI is thinking…");
    aiTimer = setTimeout(() => {
      if (state.gameOver || state.turn !== "b" || ui.mode !== "ai") return;
      const move = pickAIMove();
      if (move) executeMove(move);
    }, 340);
  }

  function undoMove() {
    clearTimers();
    if (state.history.length === 0) return;
    let snap = state.history.pop();
    if (ui.mode === "ai") {
      while (snap && snap.turn === "b" && state.history.length > 0) {
        snap = state.history.pop();
      }
    }
    if (snap) {
      Object.assign(state, snap);
      selected = state.mustContinueFrom ? Object.assign({}, state.mustContinueFrom) : null;
      legalMoves = selected ? getLegalMoves(state.board, state.turn, selected) : [];
      window.SoundFX.click();
      appRef.setToast("Move undone.");
      render();
    }
  }

  function onSquareClick(r, c) {
    if (state.gameOver) return;
    if (ui.mode === "ai" && state.turn === "b") return;

    const allLegal = getLegalMoves(state.board, state.turn, state.mustContinueFrom);
    const chosenMove = legalMoves.find(m => m.tr === r && m.tc === c);
    if (chosenMove) {
      executeMove(chosenMove);
      return;
    }

    if (state.mustContinueFrom) {
      // Must keep jumping with same piece
      if (r === state.mustContinueFrom.r && c === state.mustContinueFrom.c) {
        selected = { r, c };
        legalMoves = allLegal;
        render();
      } else {
        window.SoundFX.error();
        appRef.setToast("You must finish the multi-jump with the highlighted piece!", "highlight");
      }
      return;
    }

    const p = state.board[r][c];
    if (p && colorOf(p) === state.turn) {
      const pieceMoves = allLegal.filter(m => m.fr === r && m.fc === c);
      if (pieceMoves.length === 0) {
        window.SoundFX.error();
        const hasCapture = allLegal.some(m => m.capture);
        appRef.setToast(hasCapture ? "Capture is mandatory — pick a highlighted piece!" : "That piece has no legal moves.", "highlight");
        return;
      }
      selected = { r, c };
      legalMoves = pieceMoves;
      window.SoundFX.click();
      render();
    } else {
      selected = null;
      legalMoves = [];
      render();
    }
  }

  function render() {
    const mount = document.getElementById("board-mount");
    const panel = document.getElementById("side-panel");
    if (!mount || !panel) return;

    const counts = countPieces(state.board);
    const turnText = state.gameOver
      ? state.resultText
      : `${state.turn === "r" ? "Red" : "Black"}'s Turn${ui.mode === "ai" && state.turn === "b" ? " (AI)" : ""}`;
    appRef.setTurnBanner(turnText, state.turn === "r" ? "#e0483f" : "#262a34");

    const allLegal = state.gameOver ? [] : getLegalMoves(state.board, state.turn, state.mustContinueFrom);
    const forcedSquares = new Set();
    if (!state.gameOver && !(ui.mode === "ai" && state.turn === "b")) {
      allLegal.filter(m => m.capture).forEach(m => forcedSquares.add(`${m.fr},${m.fc}`));
    }

    const frame = document.createElement("div");
    frame.className = "board-frame";
    const wrap = document.createElement("div");
    wrap.className = "grid-8x8-wrap";
    const grid = document.createElement("div");
    grid.className = "grid-8x8 checkers-board";

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sq = document.createElement("div");
        const isLight = (r + c) % 2 === 0;
        sq.className = `sq ${isLight ? "light" : "dark"}`;
        if (state.lastMove && ((state.lastMove.fr === r && state.lastMove.fc === c) || (state.lastMove.tr === r && state.lastMove.tc === c))) {
          sq.classList.add("last-move");
        }
        if (selected && selected.r === r && selected.c === c) {
          sq.classList.add("selected");
        }
        if (forcedSquares.has(`${r},${c}`)) {
          sq.classList.add("forced");
        }

        const p = state.board[r][c];
        if (p) {
          const disc = document.createElement("div");
          disc.className = `checker-disc ${colorOf(p) === "r" ? "red" : "black"}${isKing(p) ? " king" : ""}`;
          if (isKing(p)) disc.innerHTML = CROWN_SVG;
          sq.appendChild(disc);
        }

        const moveHere = legalMoves.find(m => m.tr === r && m.tc === c);
        if (moveHere) {
          const dot = document.createElement("div");
          dot.className = "legal-dot";
          dot.style.background = "rgba(255, 224, 102, 0.85)";
          sq.appendChild(dot);
        }

        sq.addEventListener("click", () => onSquareClick(r, c));
        grid.appendChild(sq);
      }
    }

    wrap.appendChild(grid);
    frame.appendChild(wrap);
    mount.innerHTML = "";
    mount.appendChild(frame);

    const logHTML = state.moveLog.length
      ? state.moveLog.slice(-40).map((entry, idx) => `
          <div class="move-entry">
            <span class="move-num">${Math.max(1, state.moveLog.length - 40 + 1) + idx}.</span>
            <span class="move-white">${entry}</span>
          </div>`).join("")
      : `<div class="empty-hint">Click a red piece to start.</div>`;

    panel.innerHTML = `
      <div class="panel-card">
        <div class="panel-title">Game Mode</div>
        <div class="segmented">
          <button data-mode="ai" class="${ui.mode === "ai" ? "active" : ""}">vs AI</button>
          <button data-mode="pvp" class="${ui.mode === "pvp" ? "active" : ""}">Local 2P</button>
        </div>
        ${ui.mode === "ai" ? `
          <div style="margin-top:10px">
            <label class="field-label" for="chk-diff">AI Strength</label>
            <select id="chk-diff" class="select-input">
              <option value="easy" ${ui.difficulty === "easy" ? "selected" : ""}>Easy — Casual</option>
              <option value="medium" ${ui.difficulty === "medium" ? "selected" : ""}>Medium — Sharp</option>
              <option value="hard" ${ui.difficulty === "hard" ? "selected" : ""}>Hard — Deep Search</option>
            </select>
          </div>` : ""}
        <div class="control-row" style="margin-top:12px">
          <button id="chk-new" class="btn-primary btn-sm" style="flex:1">New Game</button>
          <button id="chk-undo" class="btn-secondary btn-sm" ${state.history.length === 0 ? "disabled" : ""}>Undo</button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title">Pieces Remaining</div>
        <div class="player-chip-list">
          <div class="player-chip ${state.turn === "r" && !state.gameOver ? "active" : ""}">
            <div class="player-chip-left">
              <span class="player-swatch" style="background:#e0483f"></span>
              <span>Red</span>
            </div>
            <span class="player-meta">${counts.r} pcs (${counts.rK} K)</span>
          </div>
          <div class="player-chip ${state.turn === "b" && !state.gameOver ? "active" : ""}">
            <div class="player-chip-left">
              <span class="player-swatch" style="background:#262a34"></span>
              <span>Black${ui.mode === "ai" ? " (AI)" : ""}</span>
            </div>
            <span class="player-meta">${counts.b} pcs (${counts.bK} K)</span>
          </div>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title">Move Log</div>
        <div class="move-log" id="chk-log">${logHTML}</div>
      </div>
    `;

    panel.querySelectorAll("[data-mode]").forEach(btn => {
      btn.onclick = () => { ui.mode = btn.dataset.mode; resetGame(); };
    });
    const diffSel = document.getElementById("chk-diff");
    if (diffSel) diffSel.onchange = () => { ui.difficulty = diffSel.value; };
    document.getElementById("chk-new").onclick = resetGame;
    document.getElementById("chk-undo").onclick = undoMove;

    const logEl = document.getElementById("chk-log");
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  function resetGame() {
    clearTimers();
    state = createInitialState();
    selected = null;
    legalMoves = [];
    appRef.setToast("Red moves first. Captures are mandatory!");
    render();
  }

  return {
    id: "checkers",
    title: "Checkers",
    subtitle: "8×8 English Draughts",
    rulesHTML: `
      <p>Capture all opponent pieces or trap them with no legal moves.</p>
      <ul>
        <li><strong>Movement:</strong> Regular pieces move diagonally forward onto dark squares. Reach the opposite back row to become a crowned <strong>King</strong> (moves forward and backward).</li>
        <li><strong>Forced Captures:</strong> If a jump is available, you must take it (highlighted with pulsing gold rings).</li>
        <li><strong>Multi-Jumps:</strong> If another jump is available right after capturing, you must continue jumping with the same piece (unless newly crowned King).</li>
      </ul>
    `,
    mount(app) {
      appRef = app;
      if (!state) state = createInitialState();
      if (state.gameOver) {
        appRef.setToast(state.resultText, "highlight");
      } else if (state.mustContinueFrom) {
        selected = Object.assign({}, state.mustContinueFrom);
        legalMoves = getLegalMoves(state.board, state.turn, state.mustContinueFrom);
        appRef.setToast("Multi-jump available! Continue jumping.", "highlight");
      } else {
        appRef.setToast(state.moveLog.length === 0 ? "Red moves first. Captures are mandatory!" : "");
      }
      render();
      if (ui.mode === "ai" && state.turn === "b" && !state.gameOver) {
        scheduleAI();
      }
    },
    unmount() {
      clearTimers();
    }
  };
})();
