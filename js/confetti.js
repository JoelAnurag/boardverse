/* Lightweight victory confetti animation */
window.Confetti = (function () {
  let canvas, ctx, particles = [], rafId = null;

  function resize() {
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }

  function burst() {
    canvas = document.getElementById("confetti-canvas");
    if (!canvas) return;
    ctx = canvas.getContext("2d");
    resize();
    const colors = ["#e2b45a", "#f5cd78", "#e35d5b", "#38b578", "#4a90e8", "#f3efe6"];
    particles = [];
    for (let i = 0; i < 130; i++) {
      particles.push({
        x: canvas.width * (0.25 + Math.random() * 0.5),
        y: canvas.height * 0.25,
        vx: (Math.random() - 0.5) * 14,
        vy: -Math.random() * 12 - 3,
        size: 5 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.22,
        color: colors[i % colors.length],
        life: 1
      });
    }
    if (rafId) cancelAnimationFrame(rafId);
    loop();
  }

  function loop() {
    if (!ctx || !canvas) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let alive = false;
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.28;
      p.vx *= 0.99;
      p.rot += p.vrot;
      p.life -= 0.0085;
      if (p.life > 0 && p.y < canvas.height + 30) {
        alive = true;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * 0.65);
        ctx.restore();
      }
    }
    if (alive) {
      rafId = requestAnimationFrame(loop);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      rafId = null;
    }
  }

  window.addEventListener("resize", resize);
  return { burst };
})();
