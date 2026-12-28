/* Persistent stats & settings in localStorage */
window.GameStorage = (function () {
  const KEY = "boardverse_stats_v1";

  function cloneDefaults() {
    return {
      muted: false,
      games: {
        chess:    { played: 0, wins: 0 },
        checkers: { played: 0, wins: 0 },
        ludo:     { played: 0, wins: 0 },
        snakes:   { played: 0, wins: 0 }
      }
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return cloneDefaults();
      const parsed = JSON.parse(raw);
      return {
        muted: !!parsed.muted,
        games: {
          chess:    Object.assign({ played: 0, wins: 0 }, parsed.games?.chess),
          checkers: Object.assign({ played: 0, wins: 0 }, parsed.games?.checkers),
          ludo:     Object.assign({ played: 0, wins: 0 }, parsed.games?.ludo),
          snakes:   Object.assign({ played: 0, wins: 0 }, parsed.games?.snakes)
        }
      };
    } catch {
      return cloneDefaults();
    }
  }

  function save(data) {
    try {
      localStorage.setItem(KEY, JSON.stringify(data));
    } catch {}
  }

  return {
    get() { return load(); },
    setMuted(muted) {
      const s = load();
      s.muted = !!muted;
      save(s);
    },
    recordFinish(gameId, isHumanWin) {
      const s = load();
      if (!s.games[gameId]) s.games[gameId] = { played: 0, wins: 0 };
      s.games[gameId].played += 1;
      if (isHumanWin) s.games[gameId].wins += 1;
      save(s);
    },
    reset() {
      const s = cloneDefaults();
      s.muted = load().muted;
      save(s);
      return s;
    }
  };
})();
