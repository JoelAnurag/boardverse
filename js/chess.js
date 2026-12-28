/* Complete Chess Engine + SVG Staunton Pieces + Alpha-Beta AI + UI */
window.ChessGame = (function () {
  const FILES = "abcdefgh";
  const PIECE_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
  const PIECE_MAT = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

  // Piece-square tables from White's perspective (row 0 = rank 8, row 7 = rank 1)
  const PST = {
    p: [
      [0,0,0,0,0,0,0,0],
      [50,50,50,50,50,50,50,50],
      [10,10,20,30,30,20,10,10],
      [5,5,10,27,27,10,5,5],
      [0,0,0,24,24,0,0,0],
      [5,-5,-10,0,0,-10,-5,5],
      [5,10,10,-20,-20,10,10,5],
      [0,0,0,0,0,0,0,0]
    ],
    n: [
      [-50,-40,-30,-30,-30,-30,-40,-50],
      [-40,-20,0,0,0,0,-20,-40],
      [-30,0,10,15,15,10,0,-30],
      [-30,5,15,20,20,15,5,-30],
      [-30,0,15,20,20,15,0,-30],
      [-30,5,10,15,15,10,5,-30],
      [-40,-20,0,5,5,0,-20,-40],
      [-50,-40,-30,-30,-30,-30,-40,-50]
    ],
    b: [
      [-20,-10,-10,-10,-10,-10,-10,-20],
      [-10,0,0,0,0,0,0,-10],
      [-10,0,5,10,10,5,0,-10],
      [-10,5,5,10,10,5,5,-10],
      [-10,0,10,10,10,10,0,-10],
      [-10,10,10,10,10,10,10,-10],
      [-10,5,0,0,0,0,5,-10],
      [-20,-10,-10,-10,-10,-10,-10,-20]
    ],
    r: [
      [0,0,0,0,0,0,0,0],
      [5,10,10,10,10,10,10,5],
      [-5,0,0,0,0,0,0,-5],
      [-5,0,0,0,0,0,0,-5],
      [-5,0,0,0,0,0,0,-5],
      [-5,0,0,0,0,0,0,-5],
      [-5,0,0,0,0,0,0,-5],
      [0,0,0,5,5,0,0,0]
    ],
    q: [
      [-20,-10,-10,-5,-5,-10,-10,-20],
      [-10,0,0,0,0,0,0,-10],
      [-10,0,5,5,5,5,0,-10],
      [-5,0,5,5,5,5,0,-5],
      [0,0,5,5,5,5,0,-5],
      [-10,5,5,5,5,5,0,-10],
      [-10,0,5,0,0,0,0,-10],
      [-20,-10,-10,-5,-5,-10,-10,-20]
    ],
    k: [
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-30,-40,-40,-50,-50,-40,-40,-30],
      [-20,-30,-30,-40,-40,-30,-30,-20],
      [-10,-20,-20,-20,-20,-20,-20,-10],
      [20,20,0,0,0,0,20,20],
      [20,30,10,0,0,10,30,20]
    ]
  };

  // Crisp inline SVG Staunton-inspired chess pieces
  function pieceSVG(piece) {
    const isW = piece[0] === "w";
    const t = piece[1];
    const fill = isW ? "#fff8ea" : "#22242c";
    const stroke = isW ? "#2b2016" : "#dfd2b5";
    const accent = isW ? "#d9c29b" : "#4b5060";
    let body = "";
    if (t === "p") {
      body = `
        <circle cx="22.5" cy="12" r="5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <path d="M16 20c0-2.5 2.5-4.5 6.5-4.5S29 17.5 29 20c0 2-1.8 3.6-3.5 4.2L29 33H16l3.5-8.8C17.8 23.6 16 22 16 20z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <rect x="11" y="33" width="23" height="5" rx="2.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
    } else if (t === "r") {
      body = `
        <path d="M11 10h5v4h4v-4h5v4h4v-4h5v7l-3 3v12l3 3v4H11v-4l3-3V20l-3-3v-7z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <line x1="14" y1="20" x2="31" y2="20" stroke="${accent}" stroke-width="2"/>
        <line x1="14" y1="32" x2="31" y2="32" stroke="${accent}" stroke-width="2"/>`;
    } else if (t === "n") {
      body = `
        <path d="M11 38v-4l4-3c0-6 2.5-10 3-13-3 1-5.5 2.5-7 1-1.2-1.2 0-5 2.5-8 2.2-2.6 5.5-5 8-5l1.2-2.5 2.8 3c5 0.5 8.5 5 8.5 12 0 5-2 9-2.5 12.5l3.5 3v4H11z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <circle cx="21" cy="13" r="1.5" fill="${stroke}"/>
        <path d="M18 33h13" stroke="${accent}" stroke-width="2" stroke-linecap="round"/>`;
    } else if (t === "b") {
      body = `
        <circle cx="22.5" cy="8.5" r="2.8" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <path d="M15 24c0-6 3.5-11 7.5-13 4 2 7.5 7 7.5 13 0 4-2.2 6.5-4.5 7.5L28 34H17l2.5-2.5C17.2 30.5 15 28 15 24z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <line x1="20" y1="16" x2="25" y2="21" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
        <line x1="25" y1="16" x2="20" y2="21" stroke="${stroke}" stroke-width="2" stroke-linecap="round"/>
        <rect x="11" y="34" width="23" height="4.5" rx="2.2" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
    } else if (t === "q") {
      body = `
        <circle cx="8" cy="13" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="15" cy="9.5" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="22.5" cy="8" r="2.6" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="30" cy="9.5" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <circle cx="37" cy="13" r="2.5" fill="${fill}" stroke="${stroke}" stroke-width="1.8"/>
        <path d="M9.5 15.5l4 14.5h18l4-14.5-6 7.5-2.5-11-4.5 10.5L18 12l-2.5 11-6-7.5z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <rect x="12" y="30" width="21" height="4" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <rect x="10" y="34.5" width="25" height="4.5" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
    } else if (t === "k") {
      body = `
        <path d="M22.5 4.5v7M19 8h7" stroke="${stroke}" stroke-width="2.6" stroke-linecap="round"/>
        <path d="M12 20c0-5 4.5-8 10.5-8S33 15 33 20c0 4-2.5 8-4.5 10.5H16.5C14.5 28 12 24 12 20z" fill="${fill}" stroke="${stroke}" stroke-width="2" stroke-linejoin="round"/>
        <path d="M22.5 12v18" stroke="${accent}" stroke-width="1.6"/>
        <rect x="12" y="30" width="21" height="4" rx="1.5" fill="${fill}" stroke="${stroke}" stroke-width="2"/>
        <rect x="10" y="34.5" width="25" height="4.5" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="2"/>`;
    }
    return `<svg viewBox="0 0 45 45" class="chess-piece" aria-hidden="true">${body}</svg>`;
  }

  let state = null;
  let ui = { mode: "ai", difficulty: "medium", flipped: false };
  let selected = null;
  let legalForSelected = [];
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
    const board = [
      ["br","bn","bb","bq","bk","bb","bn","br"],
      ["bp","bp","bp","bp","bp","bp","bp","bp"],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      [null,null,null,null,null,null,null,null],
      ["wp","wp","wp","wp","wp","wp","wp","wp"],
      ["wr","wn","wb","wq","wk","wb","wn","wr"]
    ];
    const s = {
      board,
      turn: "w",
      castling: { wK: true, wQ: true, bK: true, bQ: true },
      enPassant: null, // {r, c}
      halfMove: 0,
      fullMove: 1,
      history: [],     // snapshots for undo
      moveLog: [],     // [{num, w, b}]
      captured: { w: [], b: [] }, // pieces captured BY white, BY black
      lastMove: null,  // {fr, fc, tr, tc}
      posCounts: {},
      gameOver: false,
      resultText: ""
    };
    const key = positionKey(s);
    s.posCounts[key] = 1;
    return s;
  }

  function cloneBoard(b) {
    return b.map(row => row.slice());
  }

  function positionKey(s) {
    const rows = s.board.map(r => r.map(c => c || ".").join("")).join("/");
    const c = (s.castling.wK ? "K" : "") + (s.castling.wQ ? "Q" : "") +
              (s.castling.bK ? "k" : "") + (s.castling.bQ ? "q" : "") || "-";
    const ep = s.enPassant ? `${s.enPassant.r},${s.enPassant.c}` : "-";
    return `${rows}|${s.turn}|${c}|${ep}`;
  }

  function inBounds(r, c) { return r >= 0 && r < 8 && c >= 0 && c < 8; }
  function enemy(color) { return color === "w" ? "b" : "w"; }

  function findKing(board, color) {
    const target = color + "k";
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (board[r][c] === target) return { r, c };
      }
    }
    return null;
  }

  function isSquareAttacked(board, tr, tc, byColor) {
    // Pawns
    const pDir = byColor === "w" ? 1 : -1; // pawn attacking (tr,tc) sits at tr + pDir
    const pr = tr + pDir;
    if (inBounds(pr, tc - 1) && board[pr][tc - 1] === byColor + "p") return true;
    if (inBounds(pr, tc + 1) && board[pr][tc + 1] === byColor + "p") return true;

    // Knights
    const kJumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
    for (const [dr, dc] of kJumps) {
      const r = tr + dr, c = tc + dc;
      if (inBounds(r, c) && board[r][c] === byColor + "n") return true;
    }

    // King
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const r = tr + dr, c = tc + dc;
        if (inBounds(r, c) && board[r][c] === byColor + "k") return true;
      }
    }

    // Orthogonal (rook / queen)
    const orth = [[-1,0],[1,0],[0,-1],[0,1]];
    for (const [dr, dc] of orth) {
      let r = tr + dr, c = tc + dc;
      while (inBounds(r, c)) {
        const p = board[r][c];
        if (p) {
          if (p[0] === byColor && (p[1] === "r" || p[1] === "q")) return true;
          break;
        }
        r += dr; c += dc;
      }
    }

    // Diagonal (bishop / queen)
    const diag = [[-1,-1],[-1,1],[1,-1],[1,1]];
    for (const [dr, dc] of diag) {
      let r = tr + dr, c = tc + dc;
      while (inBounds(r, c)) {
        const p = board[r][c];
        if (p) {
          if (p[0] === byColor && (p[1] === "b" || p[1] === "q")) return true;
          break;
        }
        r += dr; c += dc;
      }
    }

    return false;
  }

  function isInCheck(board, color) {
    const k = findKing(board, color);
    if (!k) return false;
    return isSquareAttacked(board, k.r, k.c, enemy(color));
  }

  function generatePseudoMoves(s, color) {
    const moves = [];
    const board = s.board;
    const opp = enemy(color);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p || p[0] !== color) continue;
        const t = p[1];

        if (t === "p") {
          const dir = color === "w" ? -1 : 1;
          const startRow = color === "w" ? 6 : 1;
          const promoRow = color === "w" ? 0 : 7;
          const r1 = r + dir;
          if (inBounds(r1, c) && !board[r1][c]) {
            if (r1 === promoRow) {
              for (const pr of ["q","r","b","n"]) {
                moves.push({ fr: r, fc: c, tr: r1, tc: c, promo: pr });
              }
            } else {
              moves.push({ fr: r, fc: c, tr: r1, tc: c });
              const r2 = r + dir * 2;
              if (r === startRow && !board[r2][c]) {
                moves.push({ fr: r, fc: c, tr: r2, tc: c, doublePush: true });
              }
            }
          }
          for (const dc of [-1, 1]) {
            const nc = c + dc;
            if (!inBounds(r1, nc)) continue;
            const target = board[r1][nc];
            if (target && target[0] === opp) {
              if (r1 === promoRow) {
                for (const pr of ["q","r","b","n"]) {
                  moves.push({ fr: r, fc: c, tr: r1, tc: nc, capture: target, promo: pr });
                }
              } else {
                moves.push({ fr: r, fc: c, tr: r1, tc: nc, capture: target });
              }
            } else if (s.enPassant && s.enPassant.r === r1 && s.enPassant.c === nc) {
              moves.push({ fr: r, fc: c, tr: r1, tc: nc, capture: opp + "p", enPassant: true });
            }
          }
        } else if (t === "n") {
          const jumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
          for (const [dr, dc] of jumps) {
            const nr = r + dr, nc = c + dc;
            if (!inBounds(nr, nc)) continue;
            const target = board[nr][nc];
            if (!target || target[0] === opp) {
              moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: target || null });
            }
          }
        } else if (t === "b" || t === "r" || t === "q") {
          const dirs = [];
          if (t === "b" || t === "q") dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
          if (t === "r" || t === "q") dirs.push([-1,0],[1,0],[0,-1],[0,1]);
          for (const [dr, dc] of dirs) {
            let nr = r + dr, nc = c + dc;
            while (inBounds(nr, nc)) {
              const target = board[nr][nc];
              if (!target) {
                moves.push({ fr: r, fc: c, tr: nr, tc: nc });
              } else {
                if (target[0] === opp) moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: target });
                break;
              }
              nr += dr; nc += dc;
            }
          }
        } else if (t === "k") {
          for (let dr = -1; dr <= 1; dr++) {
            for (let dc = -1; dc <= 1; dc++) {
              if (dr === 0 && dc === 0) continue;
              const nr = r + dr, nc = c + dc;
              if (!inBounds(nr, nc)) continue;
              const target = board[nr][nc];
              if (!target || target[0] === opp) {
                moves.push({ fr: r, fc: c, tr: nr, tc: nc, capture: target || null });
              }
            }
          }
          // Castling
          const homeRow = color === "w" ? 7 : 0;
          if (r === homeRow && c === 4 && !isSquareAttacked(board, homeRow, 4, opp)) {
            const kRight = color === "w" ? s.castling.wK : s.castling.bK;
            const qRight = color === "w" ? s.castling.wQ : s.castling.bQ;
            if (kRight && !board[homeRow][5] && !board[homeRow][6] &&
                board[homeRow][7] === color + "r" &&
                !isSquareAttacked(board, homeRow, 5, opp) &&
                !isSquareAttacked(board, homeRow, 6, opp)) {
              moves.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 6, castle: "K" });
            }
            if (qRight && !board[homeRow][3] && !board[homeRow][2] && !board[homeRow][1] &&
                board[homeRow][0] === color + "r" &&
                !isSquareAttacked(board, homeRow, 3, opp) &&
                !isSquareAttacked(board, homeRow, 2, opp)) {
              moves.push({ fr: homeRow, fc: 4, tr: homeRow, tc: 2, castle: "Q" });
            }
          }
        }
      }
    }
    return moves;
  }

  function applyMoveRaw(s, m) {
    const nb = cloneBoard(s.board);
    const piece = nb[m.fr][m.fc];
    const color = piece[0];
    const opp = enemy(color);
    nb[m.fr][m.fc] = null;

    if (m.enPassant) {
      nb[m.fr][m.tc] = null;
    }
    if (m.castle === "K") {
      nb[m.fr][5] = nb[m.fr][7];
      nb[m.fr][7] = null;
    } else if (m.castle === "Q") {
      nb[m.fr][3] = nb[m.fr][0];
      nb[m.fr][0] = null;
    }
    nb[m.tr][m.tc] = m.promo ? color + m.promo : piece;

    const castling = Object.assign({}, s.castling);
    if (piece === "wk") { castling.wK = false; castling.wQ = false; }
    if (piece === "bk") { castling.bK = false; castling.bQ = false; }
    if (m.fr === 7 && m.fc === 7 || m.tr === 7 && m.tc === 7) castling.wK = false;
    if (m.fr === 7 && m.fc === 0 || m.tr === 7 && m.tc === 0) castling.wQ = false;
    if (m.fr === 0 && m.fc === 7 || m.tr === 0 && m.tc === 7) castling.bK = false;
    if (m.fr === 0 && m.fc === 0 || m.tr === 0 && m.tc === 0) castling.bQ = false;

    const enPassant = m.doublePush ? { r: (m.fr + m.tr) / 2, c: m.fc } : null;
    return {
      board: nb,
      turn: opp,
      castling,
      enPassant,
      halfMove: (piece[1] === "p" || m.capture) ? 0 : s.halfMove + 1,
      fullMove: color === "b" ? s.fullMove + 1 : s.fullMove
    };
  }

  function generateLegalMoves(s, color = s.turn) {
    return generatePseudoMoves(s, color).filter(m => {
      const next = applyMoveRaw(s, m);
      return !isInCheck(next.board, color);
    });
  }

  function isInsufficientMaterial(board) {
    const pieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p[1] !== "k") pieces.push({ p, sqColor: (r + c) % 2 });
      }
    }
    if (pieces.length === 0) return true;
    if (pieces.length === 1 && (pieces[0].p[1] === "n" || pieces[0].p[1] === "b")) return true;
    if (pieces.length === 2 &&
        pieces[0].p[1] === "b" && pieces[1].p[1] === "b" &&
        pieces[0].p[0] !== pieces[1].p[0] &&
        pieces[0].sqColor === pieces[1].sqColor) return true;
    return false;
  }

  function formatMoveNotation(s, m, nextState, legalNextCount, nextInCheck) {
    if (m.castle === "K") return nextInCheck ? (legalNextCount === 0 ? "O-O#" : "O-O+") : "O-O";
    if (m.castle === "Q") return nextInCheck ? (legalNextCount === 0 ? "O-O-O#" : "O-O-O+") : "O-O-O";
    const piece = s.board[m.fr][m.fc];
    const t = piece[1];
    const dest = FILES[m.tc] + (8 - m.tr);
    let str = "";
    if (t === "p") {
      str = m.capture ? FILES[m.fc] + "x" + dest : dest;
    } else {
      str = t.toUpperCase() + (m.capture ? "x" : "") + dest;
    }
    if (m.promo) str += "=" + m.promo.toUpperCase();
    if (nextInCheck) str += legalNextCount === 0 ? "#" : "+";
    return str;
  }

  function executeMove(m) {
    // Save snapshot for undo
    state.history.push({
      board: cloneBoard(state.board),
      turn: state.turn,
      castling: Object.assign({}, state.castling),
      enPassant: state.enPassant ? Object.assign({}, state.enPassant) : null,
      halfMove: state.halfMove,
      fullMove: state.fullMove,
      moveLog: state.moveLog.map(e => Object.assign({}, e)),
      captured: { w: state.captured.w.slice(), b: state.captured.b.slice() },
      lastMove: state.lastMove ? Object.assign({}, state.lastMove) : null,
      posCounts: Object.assign({}, state.posCounts),
      gameOver: state.gameOver,
      resultText: state.resultText
    });

    const mover = state.turn;
    const next = applyMoveRaw(state, m);
    const legalNext = generateLegalMoves(next, next.turn);
    const nextCheck = isInCheck(next.board, next.turn);
    const notation = formatMoveNotation(state, m, next, legalNext.length, nextCheck);

    if (m.capture) {
      state.captured[mover].push(m.capture);
    }
    if (mover === "w") {
      state.moveLog.push({ num: state.fullMove, w: notation, b: "" });
    } else {
      const last = state.moveLog[state.moveLog.length - 1];
      if (last) last.b = notation;
      else state.moveLog.push({ num: state.fullMove, w: "...", b: notation });
    }

    state.board = next.board;
    state.turn = next.turn;
    state.castling = next.castling;
    state.enPassant = next.enPassant;
    state.halfMove = next.halfMove;
    state.fullMove = next.fullMove;
    state.lastMove = { fr: m.fr, fc: m.fc, tr: m.tr, tc: m.tc };

    const pk = positionKey(state);
    state.posCounts[pk] = (state.posCounts[pk] || 0) + 1;

    selected = null;
    legalForSelected = [];

    // Sound effects
    if (m.castle) window.SoundFX.castle();
    else if (m.capture) window.SoundFX.capture();
    else window.SoundFX.move();

    // Check game end
    if (legalNext.length === 0) {
      state.gameOver = true;
      if (nextCheck) {
        const winnerName = mover === "w" ? "White" : "Black";
        state.resultText = `Checkmate! ${winnerName} wins.`;
        window.SoundFX.win();
        window.Confetti.burst();
        const isHumanWin = ui.mode === "pvp" || mover === "w";
        window.GameStorage.recordFinish("chess", isHumanWin);
        appRef.setToast(state.resultText, "highlight");
        render();
        clearTimeout(victoryTimer);
        victoryTimer = setTimeout(() => {
          appRef.showVictory({
            title: `${winnerName} Wins!`,
            subtitle: `Checkmate in ${state.moveLog.length} move${state.moveLog.length === 1 ? "" : "s"}.`,
            onPlayAgain: resetGame
          });
        }, 420);
        return;
      } else {
        state.resultText = "Stalemate — It's a draw!";
        window.GameStorage.recordFinish("chess", false);
        appRef.setToast(state.resultText, "highlight");
        render();
        clearTimeout(victoryTimer);
        victoryTimer = setTimeout(() => {
          appRef.showVictory({ title: "Stalemate Draw", subtitle: "No legal moves remain.", trophy: "🤝", onPlayAgain: resetGame });
        }, 380);
        return;
      }
    }

    if (isInsufficientMaterial(state.board)) {
      state.gameOver = true;
      state.resultText = "Draw — Insufficient material.";
      window.GameStorage.recordFinish("chess", false);
      appRef.setToast(state.resultText, "highlight");
      render();
      appRef.showVictory({ title: "Draw", subtitle: "Insufficient material to checkmate.", trophy: "🤝", onPlayAgain: resetGame });
      return;
    }

    if (state.halfMove >= 100) {
      state.gameOver = true;
      state.resultText = "Draw — 50-move rule.";
      window.GameStorage.recordFinish("chess", false);
      appRef.setToast(state.resultText, "highlight");
      render();
      appRef.showVictory({ title: "Draw", subtitle: "50-move rule reached.", trophy: "🤝", onPlayAgain: resetGame });
      return;
    }

    if (state.posCounts[pk] >= 3) {
      state.gameOver = true;
      state.resultText = "Draw — Threefold repetition.";
      window.GameStorage.recordFinish("chess", false);
      appRef.setToast(state.resultText, "highlight");
      render();
      appRef.showVictory({ title: "Draw", subtitle: "Threefold repetition.", trophy: "🤝", onPlayAgain: resetGame });
      return;
    }

    if (nextCheck) {
      window.SoundFX.check();
      appRef.setToast(`${state.turn === "w" ? "White" : "Black"} is in check!`, "danger");
    } else {
      appRef.setToast(m.enPassant ? "En passant capture!" : m.castle ? "Castled!" : "");
    }

    render();

    // Trigger AI move
    if (ui.mode === "ai" && state.turn === "b" && !state.gameOver) {
      scheduleAI();
    }
  }

  /* ---------- AI Evaluation & Search ---------- */
  function evaluate(board) {
    let score = 0; // positive = good for White
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (!p) continue;
        const isW = p[0] === "w";
        const t = p[1];
        const pstRow = isW ? r : 7 - r;
        const val = PIECE_VAL[t] + PST[t][pstRow][c];
        score += isW ? val : -val;
      }
    }
    return score;
  }

  function orderMoves(moves) {
    return moves.sort((a, b) => {
      const sa = (a.capture ? PIECE_VAL[a.capture[1]] * 10 - 100 : 0) + (a.promo ? 800 : 0);
      const sb = (b.capture ? PIECE_VAL[b.capture[1]] * 10 - 100 : 0) + (b.promo ? 800 : 0);
      return sb - sa;
    });
  }

  function alphaBeta(s, depth, alpha, beta, maximizing) {
    const moves = generateLegalMoves(s, s.turn);
    if (moves.length === 0) {
      if (isInCheck(s.board, s.turn)) {
        return maximizing ? -99999 - depth : 99999 + depth;
      }
      return 0; // stalemate
    }
    if (depth === 0) return evaluate(s.board);

    orderMoves(moves);
    if (maximizing) {
      let best = -Infinity;
      for (const m of moves) {
        const next = applyMoveRaw(s, m);
        const val = alphaBeta(next, depth - 1, alpha, beta, false);
        if (val > best) best = val;
        if (val > alpha) alpha = val;
        if (beta <= alpha) break;
      }
      return best;
    } else {
      let best = Infinity;
      for (const m of moves) {
        const next = applyMoveRaw(s, m);
        const val = alphaBeta(next, depth - 1, alpha, beta, true);
        if (val < best) best = val;
        if (val < beta) beta = val;
        if (beta <= alpha) break;
      }
      return best;
    }
  }

  function pickAIMove() {
    const moves = generateLegalMoves(state, "b");
    if (moves.length === 0) return null;

    if (ui.difficulty === "easy") {
      // Mostly random, slight capture preference
      const caps = moves.filter(m => m.capture);
      if (caps.length && Math.random() < 0.45) {
        return caps[Math.floor(Math.random() * caps.length)];
      }
      return moves[Math.floor(Math.random() * moves.length)];
    }

    const depth = ui.difficulty === "hard" ? 3 : 2;
    orderMoves(moves);
    let bestScore = Infinity;
    let bestMoves = [];
    for (const m of moves) {
      const next = applyMoveRaw(state, m);
      const score = alphaBeta(next, depth - 1, -Infinity, Infinity, true);
      if (score < bestScore) {
        bestScore = score;
        bestMoves = [m];
      } else if (score === bestScore) {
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
    // In AI mode, undo both AI move and player's move when possible
    let steps = 1;
    if (ui.mode === "ai" && state.turn === "w" && state.history.length >= 2) {
      steps = 2;
    }
    let snap = null;
    for (let i = 0; i < steps; i++) {
      if (state.history.length > 0) snap = state.history.pop();
    }
    if (snap) {
      Object.assign(state, snap);
      selected = null;
      legalForSelected = [];
      window.SoundFX.click();
      appRef.setToast("Move undone.");
      render();
    }
  }

  function onSquareClick(r, c) {
    if (state.gameOver) return;
    if (ui.mode === "ai" && state.turn === "b") return;

    const matching = legalForSelected.filter(m => m.tr === r && m.tc === c);
    if (matching.length > 0) {
      if (matching.length > 1 && matching[0].promo) {
        // Ask user which piece to promote to
        const color = state.turn;
        const body = document.createElement("div");
        body.innerHTML = `<p style="margin:0 0 6px;color:var(--text-muted)">Choose your pawn promotion:</p>`;
        const grid = document.createElement("div");
        grid.className = "promo-grid";
        const names = { q: "Queen", r: "Rook", b: "Bishop", n: "Knight" };
        for (const pr of ["q", "r", "b", "n"]) {
          const btn = document.createElement("button");
          btn.className = "promo-choice";
          btn.innerHTML = `${pieceSVG(color + pr)}<span>${names[pr]}</span>`;
          btn.onclick = () => {
            appRef.closeModal();
            const chosen = matching.find(x => x.promo === pr);
            if (chosen) executeMove(chosen);
          };
          grid.appendChild(btn);
        }
        body.appendChild(grid);
        appRef.openModal({ title: "Pawn Promotion", bodyEl: body, dismissible: false });
      } else {
        executeMove(matching[0]);
      }
      return;
    }

    const piece = state.board[r][c];
    if (piece && piece[0] === state.turn) {
      if (selected && selected.r === r && selected.c === c) {
        selected = null;
        legalForSelected = [];
      } else {
        selected = { r, c };
        legalForSelected = generateLegalMoves(state, state.turn).filter(m => m.fr === r && m.fc === c);
        window.SoundFX.click();
      }
      render();
    } else {
      selected = null;
      legalForSelected = [];
      render();
    }
  }

  function materialScore(color) {
    let total = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = state.board[r][c];
        if (p && p[0] === color) total += PIECE_MAT[p[1]];
      }
    }
    return total;
  }

  function render() {
    const mount = document.getElementById("board-mount");
    const panel = document.getElementById("side-panel");
    if (!mount || !panel) return;

    // Top bar turn banner
    const turnText = state.gameOver
      ? state.resultText
      : `${state.turn === "w" ? "White" : "Black"}'s Turn${ui.mode === "ai" && state.turn === "b" ? " (AI)" : ""}`;
    appRef.setTurnBanner(turnText, state.turn === "w" ? "#f6f0e2" : "#22252d");

    // Board
    const checkWhite = isInCheck(state.board, "w") ? findKing(state.board, "w") : null;
    const checkBlack = isInCheck(state.board, "b") ? findKing(state.board, "b") : null;

    const frame = document.createElement("div");
    frame.className = "board-frame";
    const wrap = document.createElement("div");
    wrap.className = "grid-8x8-wrap";
    const grid = document.createElement("div");
    grid.className = "grid-8x8 chess-board";

    for (let vr = 0; vr < 8; vr++) {
      for (let vc = 0; vc < 8; vc++) {
        const r = ui.flipped ? 7 - vr : vr;
        const c = ui.flipped ? 7 - vc : vc;
        const sq = document.createElement("div");
        const isLight = (r + c) % 2 === 0;
        sq.className = `sq ${isLight ? "light" : "dark"}`;

        if (state.lastMove && ((state.lastMove.fr === r && state.lastMove.fc === c) || (state.lastMove.tr === r && state.lastMove.tc === c))) {
          sq.classList.add("last-move");
        }
        if (selected && selected.r === r && selected.c === c) {
          sq.classList.add("selected");
        }
        if ((checkWhite && checkWhite.r === r && checkWhite.c === c) ||
            (checkBlack && checkBlack.r === r && checkBlack.c === c)) {
          sq.classList.add("in-check");
        }

        // Coordinates on board edges
        if (vc === 0) {
          const rankLabel = document.createElement("span");
          rankLabel.className = "sq-coord rank";
          rankLabel.textContent = String(8 - r);
          sq.appendChild(rankLabel);
        }
        if (vr === 7) {
          const fileLabel = document.createElement("span");
          fileLabel.className = "sq-coord file";
          fileLabel.textContent = FILES[c];
          sq.appendChild(fileLabel);
        }

        const p = state.board[r][c];
        if (p) sq.insertAdjacentHTML("beforeend", pieceSVG(p));

        // Move indicators
        const moveHere = legalForSelected.find(m => m.tr === r && m.tc === c);
        if (moveHere) {
          const ind = document.createElement("div");
          ind.className = moveHere.capture ? "legal-ring" : "legal-dot";
          sq.appendChild(ind);
        }

        sq.addEventListener("click", () => onSquareClick(r, c));
        grid.appendChild(sq);
      }
    }

    wrap.appendChild(grid);
    frame.appendChild(wrap);
    mount.innerHTML = "";
    mount.appendChild(frame);

    // Side panel
    const wMat = materialScore("w");
    const bMat = materialScore("b");
    const diff = wMat - bMat;

    const sortCap = arr => arr.slice().sort((a, b) => PIECE_MAT[b[1]] - PIECE_MAT[a[1]]);
    const capByW = sortCap(state.captured.w).map(pieceSVG).join("");
    const capByB = sortCap(state.captured.b).map(pieceSVG).join("");

    const logHTML = state.moveLog.length
      ? state.moveLog.map(e => `
          <div class="move-entry">
            <span class="move-num">${e.num}.</span>
            <span class="move-white">${e.w || ""}</span>
            <span class="move-black">${e.b || ""}</span>
          </div>`).join("")
      : `<div class="empty-hint">Click a piece to begin.</div>`;

    panel.innerHTML = `
      <div class="panel-card">
        <div class="panel-title">Game Mode</div>
        <div class="segmented">
          <button data-mode="ai" class="${ui.mode === "ai" ? "active" : ""}">vs AI</button>
          <button data-mode="pvp" class="${ui.mode === "pvp" ? "active" : ""}">Local 2P</button>
        </div>
        ${ui.mode === "ai" ? `
          <div style="margin-top:10px">
            <label class="field-label" for="chess-diff">AI Strength</label>
            <select id="chess-diff" class="select-input">
              <option value="easy" ${ui.difficulty === "easy" ? "selected" : ""}>Easy — Casual</option>
              <option value="medium" ${ui.difficulty === "medium" ? "selected" : ""}>Medium — Balanced</option>
              <option value="hard" ${ui.difficulty === "hard" ? "selected" : ""}>Hard — Tactical</option>
            </select>
          </div>` : ""}
        <div class="control-row" style="margin-top:12px">
          <button id="chess-new" class="btn-primary btn-sm" style="flex:1">New Game</button>
          <button id="chess-undo" class="btn-secondary btn-sm" ${state.history.length === 0 ? "disabled" : ""}>Undo</button>
          <button id="chess-flip" class="btn-secondary btn-sm" title="Flip Board">⇅</button>
        </div>
      </div>

      <div class="panel-card">
        <div class="panel-title">
          <span>Captured Pieces</span>
        </div>
        <div style="font-size:0.75rem;color:var(--text-muted);margin-bottom:4px">
          White captured ${diff > 0 ? `<span class="adv-badge">+${diff}</span>` : ""}
        </div>
        <div class="captured-row">${capByW || `<span style="color:var(--text-muted);font-size:0.76rem">—</span>`}</div>
        <div style="font-size:0.75rem;color:var(--text-muted);margin:8px 0 4px">
          Black captured ${diff < 0 ? `<span class="adv-badge">+${-diff}</span>` : ""}
        </div>
        <div class="captured-row">${capByB || `<span style="color:var(--text-muted);font-size:0.76rem">—</span>`}</div>
      </div>

      <div class="panel-card">
        <div class="panel-title">
          <span>Move History</span>
          <span style="font-variant-numeric:tabular-nums">${state.moveLog.length} moves</span>
        </div>
        <div class="move-log" id="chess-log">${logHTML}</div>
      </div>
    `;

    panel.querySelectorAll("[data-mode]").forEach(btn => {
      btn.onclick = () => {
        ui.mode = btn.dataset.mode;
        resetGame();
      };
    });
    const diffSel = document.getElementById("chess-diff");
    if (diffSel) diffSel.onchange = () => { ui.difficulty = diffSel.value; };
    document.getElementById("chess-new").onclick = resetGame;
    document.getElementById("chess-undo").onclick = undoMove;
    document.getElementById("chess-flip").onclick = () => { ui.flipped = !ui.flipped; render(); };

    const logEl = document.getElementById("chess-log");
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  }

  function resetGame() {
    clearTimers();
    state = createInitialState();
    selected = null;
    legalForSelected = [];
    appRef.setToast("White moves first.");
    render();
  }

  return {
    id: "chess",
    title: "Chess",
    subtitle: "8×8 Classic Strategy",
    rulesHTML: `
      <p>Outwit your opponent and checkmate their King.</p>
      <ul>
        <li><strong>White moves first.</strong> Click any piece to view its legal moves (dots) and captures (rings).</li>
        <li><strong>Special Moves:</strong> Full support for Castling (Kingside &amp; Queenside), En Passant pawn captures, and Pawn Promotion (choose Q, R, B, or N).</li>
        <li><strong>Draws:</strong> Stalemate, insufficient material, 50-move rule, and threefold repetition are automatically detected.</li>
        <li><strong>Undo:</strong> Steps back your turn cleanly (in vs AI mode it undoes both the AI response and your move).</li>
      </ul>
    `,
    mount(app) {
      appRef = app;
      if (!state) state = createInitialState();
      if (state.gameOver) {
        appRef.setToast(state.resultText, "highlight");
      } else if (isInCheck(state.board, state.turn)) {
        appRef.setToast(`${state.turn === "w" ? "White" : "Black"} is in check!`, "danger");
      } else {
        appRef.setToast(state.moveLog.length === 0 ? "White moves first." : "");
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
