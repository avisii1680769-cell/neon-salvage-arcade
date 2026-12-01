// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A pre-rendered nebula, three parallax star layers, neon glow on the ship, bullets
// and hazards, particles, floating score popups and a HUD with the score on top, lives in the
// top-left corner and the wave number top-right.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_DEBRIS, KIND_DRONE, KIND_MINE, KIND_ROCK, KIND_SMALL_ROCK, POWER_LIFE, POWER_RAPID, POWER_SHIELD } from './world.js';
import { createRandom } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function glow(context, color, blur) {
  context.shadowColor = color;
  context.shadowBlur = blur;
}

function noGlow(context) {
  context.shadowBlur = 0;
}

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('FINAL SCORE ');
  const bestLabel = cachedLabel('BEST ');
  const comboLabel = cachedLabel('COMBO x');

  // The starfield is seeded, so the title backdrop is the same every visit.
  const starRandom = createRandom(1337);
  const stars = [];
  for (let layer = 0; layer < 3; layer += 1) {
    const count = [70, 50, 30][layer];
    for (let index = 0; index < count; index += 1) {
      stars.push({
        x: starRandom() * FIELD.width, y: starRandom() * FIELD.height,
        size: 0.6 + layer * 0.7 + starRandom() * 0.8, speed: 12 + layer * 22,
        twinkle: starRandom() * Math.PI * 2,
      });
    }
  }

  // The nebula is painted once to an offscreen canvas and blitted every frame.
  const nebula = document.createElement('canvas');
  nebula.width = FIELD.width;
  nebula.height = FIELD.height;
  const nebulaContext = nebula.getContext('2d');
  const nebulaRandom = createRandom(4242);
  const nebulaColors = [PALETTE.nebulaA, PALETTE.nebulaB, PALETTE.nebulaC];
  for (let index = 0; index < 9; index += 1) {
    const x = nebulaRandom() * FIELD.width;
    const y = nebulaRandom() * FIELD.height;
    const radius = 180 + nebulaRandom() * 260;
    const gradient = nebulaContext.createRadialGradient(x, y, 0, x, y, radius);
    const color = nebulaColors[index % nebulaColors.length];
    gradient.addColorStop(0, `${color}55`);
    gradient.addColorStop(1, `${color}00`);
    nebulaContext.fillStyle = gradient;
    nebulaContext.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** Map a client (mouse) point to playfield coordinates. */
  function toField(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    return {
      x: ((clientX - rect.left) * ratio - view.x) / view.scale,
      y: ((clientY - rect.top) * ratio - view.y) / view.scale,
    };
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight = 700) {
    if (!fonts.has(`${size}-${weight}`)) fonts.set(`${size}-${weight}`, `${weight} ${size}px ${FONT}`);
    context.font = fonts.get(`${size}-${weight}`);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawBackground(state) {
    const gradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    gradient.addColorStop(0, PALETTE.deep);
    gradient.addColorStop(1, PALETTE.backdrop);
    context.fillStyle = gradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    context.drawImage(nebula, 0, 0);
    for (let index = 0; index < stars.length; index += 1) {
      const star = stars[index];
      const y = (star.y + state.elapsed * star.speed) % FIELD.height;
      const alpha = 0.45 + 0.35 * Math.sin(state.elapsed * 2 + star.twinkle);
      context.globalAlpha = alpha;
      context.fillStyle = '#dfe8ff';
      context.fillRect(star.x, y, star.size, star.size);
    }
    context.globalAlpha = 1;
  }

  function drawShip(x, y, angle, color, scale = 1, flame = true) {
    context.save();
    context.translate(x, y);
    context.rotate(angle + Math.PI / 2);
    context.scale(scale, scale);
    if (flame) {
      const flicker = 10 + Math.random() * 8;
      const flameGradient = context.createLinearGradient(0, 12, 0, 12 + flicker + 10);
      flameGradient.addColorStop(0, '#ffe14d');
      flameGradient.addColorStop(1, '#ff5b3b00');
      context.fillStyle = flameGradient;
      context.beginPath();
      context.moveTo(-5, 12);
      context.lineTo(0, 12 + flicker + 8);
      context.lineTo(5, 12);
      context.closePath();
      context.fill();
    }
    glow(context, color, 16);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(0, -18);
    context.lineTo(13, 12);
    context.lineTo(5, 7);
    context.lineTo(-5, 7);
    context.lineTo(-13, 12);
    context.closePath();
    context.fill();
    noGlow(context);
    context.fillStyle = PALETTE.playerCore;
    context.beginPath();
    context.arc(0, -4, 4.5, 0, Math.PI * 2);
    context.fill();
    context.restore();
  }

  function drawEnemy(enemy, time) {
    const { x, y, kind, radius } = enemy;
    context.save();
    context.translate(x, y);
    if (kind === KIND_DEBRIS) {
      context.rotate(enemy.phase);
      glow(context, PALETTE.debris, 12);
      context.fillStyle = PALETTE.debris;
      context.beginPath();
      for (let side = 0; side < 6; side += 1) {
        const angle = (side / 6) * Math.PI * 2;
        const px = Math.cos(angle) * radius;
        const py = Math.sin(angle) * radius;
        if (side === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      noGlow(context);
      context.fillStyle = '#7a4d00';
      context.beginPath();
      context.arc(0, 0, radius * 0.38, 0, Math.PI * 2);
      context.fill();
    } else if (kind === KIND_DRONE) {
      context.rotate(Math.sin(enemy.phase * 2.2) * 0.35);
      glow(context, PALETTE.drone, 14);
      context.fillStyle = PALETTE.drone;
      context.beginPath();
      context.moveTo(0, radius);
      context.lineTo(radius * 0.9, -radius * 0.6);
      context.lineTo(0, -radius * 0.25);
      context.lineTo(-radius * 0.9, -radius * 0.6);
      context.closePath();
      context.fill();
      noGlow(context);
      context.fillStyle = '#2a001f';
      context.beginPath();
      context.arc(0, 2, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ff9de9';
      context.beginPath();
      context.arc(0, 2, 2.2, 0, Math.PI * 2);
      context.fill();
    } else if (kind === KIND_ROCK || kind === KIND_SMALL_ROCK) {
      context.rotate(enemy.spin * time);
      glow(context, '#5b6b85', 8);
      context.fillStyle = PALETTE.rock;
      context.beginPath();
      for (let side = 0; side < 8; side += 1) {
        const angle = (side / 8) * Math.PI * 2;
        const wobble = radius * (0.82 + 0.18 * Math.sin(side * 2.7 + enemy.phase));
        const px = Math.cos(angle) * wobble;
        const py = Math.sin(angle) * wobble;
        if (side === 0) context.moveTo(px, py);
        else context.lineTo(px, py);
      }
      context.closePath();
      context.fill();
      noGlow(context);
      context.fillStyle = '#6b7a92';
      context.beginPath();
      context.arc(-radius * 0.3, -radius * 0.2, radius * 0.22, 0, Math.PI * 2);
      context.arc(radius * 0.35, radius * 0.3, radius * 0.16, 0, Math.PI * 2);
      context.fill();
    } else if (kind === KIND_MINE) {
      const pulse = 1 + 0.18 * Math.sin(time * 6 + enemy.phase);
      context.scale(pulse, pulse);
      glow(context, PALETTE.mine, 16);
      context.fillStyle = PALETTE.mine;
      context.beginPath();
      context.arc(0, 0, radius * 0.8, 0, Math.PI * 2);
      context.fill();
      noGlow(context);
      context.strokeStyle = '#ffd2d2';
      context.lineWidth = 2;
      for (let spike = 0; spike < 8; spike += 1) {
        const angle = (spike / 8) * Math.PI * 2 + enemy.phase * 0.4;
        context.beginPath();
        context.moveTo(Math.cos(angle) * radius * 0.8, Math.sin(angle) * radius * 0.8);
        context.lineTo(Math.cos(angle) * radius * 1.25, Math.sin(angle) * radius * 1.25);
        context.stroke();
      }
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(0, 0, 4, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function drawHud(state) {
    // Score, top centre, big.
    text(scoreLabel(state.score), FIELD.width / 2, 44, 34, PALETTE.text, 'center', 800);
    if (state.multiplier > 1) {
      text(comboLabel(state.multiplier), FIELD.width / 2, 72, 18, PALETTE.gold, 'center');
      context.fillStyle = 'rgba(255, 215, 94, 0.35)';
      context.fillRect(FIELD.width / 2 - 60, 80, 120 * Math.max(0, state.comboTimer / 2.5), 4);
    }
    // Lives, top-left corner, as little ships.
    text('LIVES', 24, 30, 15, PALETTE.muted, 'left');
    for (let index = 0; index < Math.max(state.lives, 0); index += 1) {
      drawShip(36 + index * 30, 52, -Math.PI / 2, PALETTE.player, 0.62, false);
    }
    // Wave number, top-right.
    text(waveLabel(state.wave), FIELD.width - 24, 44, 26, PALETTE.text, 'right', 800);
    text('WAVE', FIELD.width - 24, 22, 13, PALETTE.muted, 'right');
    // Active power-ups, bottom-left.
    let powerY = FIELD.height - 24;
    if (state.player.shield) {
      text('SHIELD', 24, powerY, 15, PALETTE.shield, 'left');
      powerY -= 22;
    }
    if (state.player.rapid > 0) {
      text(`RAPID ${Math.ceil(state.player.rapid)}s`, 24, powerY, 15, PALETTE.rapid, 'left');
      powerY -= 22;
    }
    text('P pause · M mute', FIELD.width - 24, FIELD.height - 24, 13, PALETTE.muted, 'right', 400);
  }

  function drawPanel(lines, prompt) {
    const width = 640;
    const lineHeight = 36;
    const height = 150 + lines.length * lineHeight + 64;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(5, 8, 20, 0.78)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = 'rgba(77, 243, 255, 0.55)';
    context.lineWidth = 2;
    context.strokeRect(x, y, width, height);
    let cursor = y + 78;
    for (const line of lines) {
      text(line.text, FIELD.width / 2, cursor, line.size, line.color, 'center', line.weight ?? 700);
      cursor += lineHeight;
    }
    if (prompt) text(prompt, FIELD.width / 2, y + height - 30, 18, PALETTE.muted, 'center', 400);
  }

  function drawWorld(state, time) {
    // Bullets.
    for (let index = 0; index < state.bullets.length; index += 1) {
      const bullet = state.bullets[index];
      if (!bullet.active) continue;
      glow(context, PALETTE.bullet, 10);
      context.strokeStyle = PALETTE.bullet;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(bullet.x - bullet.vx * 0.016, bullet.y - bullet.vy * 0.016);
      context.lineTo(bullet.x, bullet.y);
      context.stroke();
      noGlow(context);
    }
    for (let index = 0; index < state.enemyBullets.length; index += 1) {
      const shot = state.enemyBullets[index];
      if (!shot.active) continue;
      glow(context, PALETTE.enemyBullet, 12);
      context.fillStyle = PALETTE.enemyBullet;
      context.beginPath();
      context.arc(shot.x, shot.y, 5.5, 0, Math.PI * 2);
      context.fill();
      noGlow(context);
    }
    // Power-ups.
    for (let index = 0; index < state.powers.length; index += 1) {
      const power = state.powers[index];
      if (!power.active) continue;
      const color = power.kind === POWER_SHIELD ? PALETTE.shield : power.kind === POWER_RAPID ? PALETTE.rapid : PALETTE.life;
      const bob = Math.sin(time * 4 + power.x) * 3;
      glow(context, color, 14);
      context.fillStyle = 'rgba(5, 8, 20, 0.85)';
      context.beginPath();
      context.arc(power.x, power.y + bob, 15, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.stroke();
      noGlow(context);
      text(power.kind === POWER_SHIELD ? 'S' : power.kind === POWER_RAPID ? 'R' : '+', power.x, power.y + bob + 6, 18, color, 'center', 800);
    }
    for (let index = 0; index < state.enemies.length; index += 1) {
      const enemy = state.enemies[index];
      if (enemy.active) drawEnemy(enemy, time);
    }
    // Particles.
    for (let index = 0; index < state.particles.length; index += 1) {
      const particle = state.particles[index];
      if (!particle.active) continue;
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x - particle.size / 2, particle.y - particle.size / 2, particle.size, particle.size);
    }
    context.globalAlpha = 1;
    // Score popups.
    for (let index = 0; index < state.popups.length; index += 1) {
      const popup = state.popups[index];
      if (!popup.active) continue;
      context.globalAlpha = Math.min(1, popup.life / 0.4);
      text(popup.text, popup.x, popup.y, 20, popup.color, 'center', 800);
    }
    context.globalAlpha = 1;
  }

  function drawPlayer(state) {
    const player = state.player;
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0) return;
    drawShip(player.x, player.y, player.angle, PALETTE.player, 1, true);
    if (player.shield) {
      context.strokeStyle = 'rgba(77, 255, 136, 0.85)';
      context.lineWidth = 2.5;
      glow(context, PALETTE.shield, 12);
      context.beginPath();
      context.arc(player.x, player.y, 30, 0, Math.PI * 2);
      context.stroke();
      noGlow(context);
    }
  }

  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);
    drawBackground(state);
    if (screen === SCREEN_TITLE) {
      drawWorld(state, time);
      drawPlayer(state);
      text('NEON SALVAGE', FIELD.width / 2, 190, 84, PALETTE.player, 'center', 800);
      glow(context, PALETTE.player, 24);
      text('NEON SALVAGE', FIELD.width / 2, 190, 84, PALETTE.player, 'center', 800);
      noGlow(context);
      text('Blast the wreckage. Dodge the drones. Chain the salvage.', FIELD.width / 2, 238, 22, PALETTE.text, 'center', 400);
      text('WASD / ARROWS move  ·  MOUSE steers  ·  SPACE / CLICK fires', FIELD.width / 2, 300, 18, PALETTE.muted, 'center', 400);
      text('Salvage chains build your multiplier  ·  Grab S for shield, R for rapid fire', FIELD.width / 2, 332, 18, PALETTE.muted, 'center', 400);
      if (best > 0) text(bestLabel(best), FIELD.width / 2, 392, 22, PALETTE.gold, 'center');
      const pulse = 0.65 + 0.35 * Math.sin(time * 3);
      context.globalAlpha = pulse;
      text('PRESS SPACE OR CLICK TO START', FIELD.width / 2, 470, 26, PALETTE.text, 'center', 800);
      context.globalAlpha = 1;
      drawHud({ ...state, score: 0, wave: 1, lives: LIVES, multiplier: 1, comboTimer: 0, player: state.player });
    } else {
      drawWorld(state, time);
      drawPlayer(state);
      drawHud(state);
      if (state.waveState === 'banner' && screen === SCREEN_PLAY) {
        const pulse = 0.7 + 0.3 * Math.sin(time * 5);
        context.globalAlpha = pulse;
        text(`WAVE ${state.wave}`, FIELD.width / 2, 330, 56, PALETTE.gold, 'center', 800);
        context.globalAlpha = 1;
        text('GET READY', FIELD.width / 2, 372, 20, PALETTE.text, 'center', 400);
      }
      if (screen === SCREEN_PAUSED) {
        context.fillStyle = 'rgba(5, 6, 15, 0.6)';
        context.fillRect(0, 0, FIELD.width, FIELD.height);
        drawPanel([{ text: 'PAUSED', size: 52, color: PALETTE.text }], 'Press P or click to resume');
      }
      if (screen === SCREEN_OVER) {
        context.fillStyle = 'rgba(5, 6, 15, 0.72)';
        context.fillRect(0, 0, FIELD.width, FIELD.height);
        const isBest = state.score >= best && state.score > 0;
        const lines = [
          { text: 'GAME OVER', size: 56, color: '#ff5b7a' },
          { text: finalLabel(state.score), size: 32, color: PALETTE.text },
          { text: bestLabel(best), size: 24, color: PALETTE.gold },
        ];
        if (isBest) lines.push({ text: 'NEW BEST!', size: 26, color: PALETTE.gold });
        lines.push({ text: `WAVE ${state.wave}  ·  ${state.kills} SALVAGED`, size: 20, color: PALETTE.muted, weight: 400 });
        drawPanel(lines, 'Press R or click to play again');
      }
    }
  }

  resize();
  window.addEventListener('resize', resize);

  return { draw, resize, toField, view };
}
