// particles.js — floating feedback: chop chips, pickup sparkles, hit
// flashes, fire embers and drifting leaves. Small, but it is what makes
// a hit or a pickup read instantly.

export function createParticles() {
  return [];
}

export function spawnBurst(list, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = (speed || 120) * (0.4 + Math.random() * 0.8);
    list.push({
      x, y,
      vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
      life: 0.5 + Math.random() * 0.4, maxLife: 0.9,
      size: 2 + Math.random() * 3.5,
      color, gravity: 260, kind: 'dot',
    });
  }
}

export function spawnText(list, x, y, text, color) {
  list.push({
    x, y, vx: 0, vy: -46, life: 1.1, maxLife: 1.1,
    size: 15, color, gravity: 0, kind: 'text', text,
  });
}

export function spawnEmber(list, x, y) {
  list.push({
    x: x + (Math.random() - 0.5) * 16, y: y - 6,
    vx: (Math.random() - 0.5) * 14, vy: -34 - Math.random() * 30,
    life: 0.9 + Math.random() * 0.7, maxLife: 1.6,
    size: 1.5 + Math.random() * 2,
    color: Math.random() < 0.5 ? '#ffb347' : '#ff7a2f',
    gravity: -30, kind: 'dot',
  });
}

export function spawnLeaf(list, x, y) {
  list.push({
    x, y,
    vx: -18 - Math.random() * 30, vy: 12 + Math.random() * 20,
    life: 3 + Math.random() * 2, maxLife: 5,
    size: 3 + Math.random() * 3,
    color: Math.random() < 0.5 ? '#7fae5a' : '#c9a227',
    gravity: 0, kind: 'leaf', spin: Math.random() * Math.PI * 2,
  });
}

export function updateParticles(list, dt) {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.life -= dt;
    if (p.life <= 0) { list.splice(i, 1); continue; }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.kind === 'leaf') p.spin += dt * 3;
  }
}

export function drawParticles(ctx, list, cam) {
  for (const p of list) {
    const a = Math.max(0, Math.min(1, p.life / p.maxLife));
    if (p.kind === 'text') {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x - cam.x, p.y - cam.y);
      ctx.globalAlpha = 1;
    } else if (p.kind === 'leaf') {
      ctx.save();
      ctx.globalAlpha = a * 0.85;
      ctx.translate(p.x - cam.x, p.y - cam.y);
      ctx.rotate(p.spin);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    } else {
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}
