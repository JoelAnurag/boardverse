/* BoardVerse Shell Controller — Hub Navigation, Modals, Audio, Stats */
(function () {
  const GAMES = {
    chess: window.ChessGame,
    checkers: window.CheckersGame,
    ludo: window.LudoGame,
    snakes: window.SnakesGame
  };

  let activeGame = null;
  let modalDismissible = true;

  const hubView = document.getElementById("hub-view");
  const gameView = document.getElementById("game-view");
  const btnHome = document.getElementById("btn-home");
  const btnRules = document.getElementById("btn-rules");
  const btnSound = document.getElementById("btn-sound");
  const brandLogo = document.getElementById("brand-logo");
  const subtitleEl = document.getElementById("topbar-subtitle");
  const turnBanner = document.getElementById("turn-banner");
  const turnDot = document.getElementById("turn-dot");
  const turnText = document.getElementById("turn-text");
  const toastEl = document.getElementById("status-toast");

  const modalOverlay = document.getElementById("modal-overlay");
  const modalTitle = document.getElementById("modal-title");
  const modalBody = document.getElementById("modal-body");
  const modalFooter = document.getElementById("modal-footer");
  const modalClose = document.getElementById("modal-close");

  function syncSoundIcon() {
    const muted = window.SoundFX.isMuted();
    document.getElementById("icon-sound-on").classList.toggle("hidden", muted);
    document.getElementById("icon-sound-off").classList.toggle("hidden", !muted);
  }

  function refreshHubStats() {
    const stats = window.GameStorage.get();
    let totalPlayed = 0, totalWins = 0;
    ["chess", "checkers", "ludo", "snakes"].forEach(id => {
      const g = stats.games[id] || { played: 0, wins: 0 };
      totalPlayed += g.played;
      totalWins += g.wins;
      const pill = document.getElementById(`stat-${id}`);
      if (pill) pill.textContent = g.wins > 0 ? `${g.wins}W / ${g.played}P` : `${g.played} played`;
    });
    document.getElementById("total-played").textContent = String(totalPlayed);
    document.getElementById("total-wins").textContent = String(totalWins);
  }

  function openModal({ title, bodyHTML, bodyEl, footerButtons, dismissible = true }) {
    modalDismissible = dismissible;
    modalTitle.textContent = title;
    modalBody.innerHTML = "";
    if (bodyEl) modalBody.appendChild(bodyEl);
    else if (bodyHTML) modalBody.innerHTML = bodyHTML;
    modalFooter.innerHTML = "";
    modalClose.classList.toggle("hidden", !dismissible);

    if (footerButtons && footerButtons.length) {
      modalFooter.classList.remove("hidden");
      footerButtons.forEach(cfg => {
        const b = document.createElement("button");
        b.className = cfg.className || "btn-secondary";
        b.textContent = cfg.label;
        b.onclick = cfg.onClick;
        modalFooter.appendChild(b);
      });
    } else if (dismissible) {
      modalFooter.classList.remove("hidden");
      const ok = document.createElement("button");
      ok.className = "btn-primary btn-sm";
      ok.textContent = "Got it";
      ok.onclick = closeModal;
      modalFooter.appendChild(ok);
    } else {
      modalFooter.classList.add("hidden");
    }
    modalOverlay.classList.remove("hidden");
  }

  function closeModal() {
    modalOverlay.classList.add("hidden");
  }

  function showVictory({ title, subtitle, trophy = "🏆", standings, onPlayAgain }) {
    const body = document.createElement("div");
    let html = `<div class="victory-trophy">${trophy}</div>`;
    if (subtitle) html += `<p class="victory-subtitle">${subtitle}</p>`;
    if (standings && standings.length) {
      html += `<div class="victory-standings">`;
      standings.forEach(s => {
        html += `
          <div class="standing-row">
            <div class="player-chip-left">
              <span class="player-swatch" style="background:${s.color}"></span>
              <span>${s.label}</span>
            </div>
            <span class="player-meta">${s.value}</span>
          </div>`;
      });
      html += `</div>`;
    }
    body.innerHTML = html;

    openModal({
      title,
      bodyEl: body,
      dismissible: true,
      footerButtons: [
        {
          label: "All Games",
          className: "btn-secondary",
          onClick: () => { closeModal(); goHome(); }
        },
        {
          label: "Play Again",
          className: "btn-primary",
          onClick: () => { closeModal(); if (onPlayAgain) onPlayAgain(); }
        }
      ]
    });
  }

  const appAPI = {
    getActiveGameId: () => activeGame ? activeGame.id : null,
    setTurnBanner(text, dotColor) {
      turnText.textContent = text;
      turnDot.style.background = dotColor || "#fff";
    },
    setToast(text, style = "") {
      toastEl.textContent = text || "";
      toastEl.className = "status-toast" + (style ? ` ${style}` : "");
      toastEl.style.visibility = text ? "visible" : "hidden";
    },
    openModal,
    closeModal,
    showVictory
  };

  function openGame(gameId) {
    const game = GAMES[gameId];
    if (!game) return;
    closeModal();
    if (activeGame && activeGame.unmount) activeGame.unmount();

    activeGame = game;
    hubView.classList.add("hidden");
    gameView.classList.remove("hidden");
    btnHome.classList.remove("hidden");
    btnRules.classList.remove("hidden");
    turnBanner.classList.remove("hidden");
    subtitleEl.textContent = `${game.title} — ${game.subtitle}`;
    window.SoundFX.click();
    game.mount(appAPI);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function goHome() {
    closeModal();
    if (activeGame && activeGame.unmount) activeGame.unmount();
    activeGame = null;
    gameView.classList.add("hidden");
    hubView.classList.remove("hidden");
    btnHome.classList.add("hidden");
    btnRules.classList.add("hidden");
    turnBanner.classList.add("hidden");
    subtitleEl.textContent = "Classic Tabletop Collection";
    refreshHubStats();
    window.SoundFX.click();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // Event bindings
  document.querySelectorAll(".game-card").forEach(card => {
    card.addEventListener("click", () => openGame(card.dataset.game));
    card.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openGame(card.dataset.game);
      }
    });
  });

  btnHome.addEventListener("click", goHome);
  brandLogo.addEventListener("click", goHome);
  brandLogo.addEventListener("keydown", e => {
    if (e.key === "Enter" || e.key === " ") { e.preventDefault(); goHome(); }
  });

  btnRules.addEventListener("click", () => {
    if (!activeGame) return;
    openModal({ title: `${activeGame.title} — Rules`, bodyHTML: activeGame.rulesHTML });
  });

  btnSound.addEventListener("click", () => {
    const muted = window.SoundFX.toggle();
    window.GameStorage.setMuted(muted);
    syncSoundIcon();
  });

  document.getElementById("btn-reset-stats").addEventListener("click", () => {
    window.GameStorage.reset();
    refreshHubStats();
    window.SoundFX.click();
  });

  modalClose.addEventListener("click", () => { if (modalDismissible) closeModal(); });
  modalOverlay.addEventListener("click", e => {
    if (e.target === modalOverlay && modalDismissible) closeModal();
  });
  window.addEventListener("keydown", e => {
    if (e.key === "Escape" && !modalOverlay.classList.contains("hidden") && modalDismissible) {
      closeModal();
    }
  });

  // Initialize saved preferences
  const initialStats = window.GameStorage.get();
  window.SoundFX.setMuted(initialStats.muted);
  syncSoundIcon();
  refreshHubStats();

  // PWA Service Worker & Install prompt (active when served over http/https)
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.protocol === "http:")) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch(() => {});
    });
  }

  let deferredInstallPrompt = null;
  const btnInstall = document.getElementById("btn-install");
  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (btnInstall) btnInstall.classList.remove("hidden");
  });
  window.addEventListener("appinstalled", () => {
    deferredInstallPrompt = null;
    if (btnInstall) btnInstall.classList.add("hidden");
  });
  if (btnInstall) {
    btnInstall.addEventListener("click", async () => {
      if (!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      try { await deferredInstallPrompt.userChoice; } catch {}
      deferredInstallPrompt = null;
      btnInstall.classList.add("hidden");
    });
  }
})();
