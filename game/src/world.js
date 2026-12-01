// The game's rules and state, with no drawing and no browser in it: the salvage ship, its
// bullets, five kinds of drifting hazard, power-ups, waves, combos and score. step() advances
// one fixed step and returns what happened as bit flags, so the caller can react (sounds,
// announcements) without the world knowing about screens or sound. Nothing here allocates
// after createWorld returns, except one spawn list per wave.
import {
  BULLET, COMBO_PER_MULTIPLIER, COMBO_WINDOW, ENEMY, ENEMY_BULLET, FIELD, LIVES,
  MAX_LIVES, MAX_MULTIPLIER, PLAYER, POINTS, POOL, WAVE,
} from './config.js';

export const KIND_DEBRIS = 0;
export const KIND_DRONE = 1;
export const KIND_ROCK = 2;
export const KIND_SMALL_ROCK = 3;
export const KIND_MINE = 4;

export const POWER_SHIELD = 0;
export const POWER_RAPID = 1;
export const POWER_LIFE = 2;

export const EVENT_SHOOT = 1;
export const EVENT_ENEMY_SHOT = 2;
export const EVENT_KILL = 4;
export const EVENT_HIT = 8;
export const EVENT_SHIELD_BREAK = 16;
export const EVENT_OVER = 32;
export const EVENT_WAVE = 64;
export const EVENT_POWER = 128;

const KIND_RADIUS = [ENEMY.debris.radius, ENEMY.drone.radius, ENEMY.rock.radius, ENEMY.smallRock.radius, ENEMY.mine.radius];
const KIND_HP = [1, ENEMY.drone.hp, ENEMY.rock.hp, ENEMY.smallRock.hp, ENEMY.mine.hp];
const KIND_POINTS = [POINTS.debris, POINTS.drone, POINTS.rock, POINTS.smallRock, POINTS.mine];
const KIND_COLORS = ['#ffb347', '#ff4fd8', '#b8c4d4', '#8b98ac', '#ff3b30'];

function buildWave(number, random) {
  const queue = [];
  const debris = 5 + number * 2;
  const drones = 1 + Math.floor(number / 2);
  const rocks = Math.floor(number / 2);
  const mines = number >= 3 ? Math.floor((number - 1) / 2) : 0;
  const counts = [debris, drones, rocks, 0, mines];
  let remaining = debris + drones + rocks + mines;
  while (remaining > 0) {
    const kind = Math.floor(random() * 5);
    if (kind === KIND_SMALL_ROCK || counts[kind] === 0) continue;
    counts[kind] -= 1;
    queue.push(kind);
    remaining -= 1;
  }
  return queue;
}

function overlap(ax, ay, ar, bx, by, br) {
  const dx = ax - bx;
  const dy = ay - by;
  const reach = ar + br;
  return dx * dx + dy * dy < reach * reach;
}

export function createWorld(random) {
  const player = {
    x: FIELD.width / 2, y: 600, vx: 0, vy: 0, angle: -Math.PI / 2,
    invulnerable: 0, shield: false, rapid: 0, fireTimer: 0,
  };
  const bullets = [];
  for (let index = 0; index < POOL.bullets; index += 1) bullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  const enemyBullets = [];
  for (let index = 0; index < POOL.enemyBullets; index += 1) enemyBullets.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0 });
  const enemies = [];
  for (let index = 0; index < POOL.enemies; index += 1) {
    enemies.push({ active: false, kind: KIND_DEBRIS, x: 0, y: 0, vx: 0, vy: 0, hp: 1, radius: 10, spin: 0, phase: 0, fireTimer: 0 });
  }
  const particles = [];
  for (let index = 0; index < POOL.particles; index += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff' });
  }
  const popups = [];
  for (let index = 0; index < POOL.popups; index += 1) popups.push({ active: false, x: 0, y: 0, life: 0, text: '', color: '#ffffff' });
  const powers = [];
  for (let index = 0; index < POOL.powers; index += 1) powers.push({ active: false, kind: POWER_SHIELD, x: 0, y: 0, vy: 0 });

  const state = {
    player, bullets, enemyBullets, enemies, particles, popups, powers,
    score: 0, lives: LIVES, wave: 1, combo: 0, comboTimer: 0, multiplier: 1,
    kills: 0, elapsed: 0, waveState: 'banner', waveTimer: WAVE.bannerSeconds,
    spawnQueue: [], spawnTimer: 0, shake: 0, over: false,
  };

  function free(pool) {
    for (let index = 0; index < pool.length; index += 1) if (!pool[index].active) return pool[index];
    return null;
  }

  function explode(x, y, color, count, speed) {
    for (let index = 0; index < count; index += 1) {
      const particle = free(particles);
      if (particle === null) return;
      const angle = random() * Math.PI * 2;
      const velocity = (0.3 + random() * 0.7) * speed;
      particle.active = true;
      particle.x = x;
      particle.y = y;
      particle.vx = Math.cos(angle) * velocity;
      particle.vy = Math.sin(angle) * velocity;
      particle.life = 0.4 + random() * 0.5;
      particle.maxLife = particle.life;
      particle.size = 2 + random() * 3;
      particle.color = color;
    }
  }

  function addPopup(x, y, text, color) {
    const popup = free(popups);
    if (popup === null) return;
    popup.active = true;
    popup.x = x;
    popup.y = y;
    popup.life = 0.9;
    popup.text = text;
    popup.color = color;
  }

  function reset() {
    player.x = FIELD.width / 2;
    player.y = 600;
    player.vx = 0;
    player.vy = 0;
    player.angle = -Math.PI / 2;
    player.invulnerable = 0;
    player.shield = false;
    player.rapid = 0;
    player.fireTimer = 0;
    for (const bullet of bullets) bullet.active = false;
    for (const bullet of enemyBullets) bullet.active = false;
    for (const enemy of enemies) enemy.active = false;
    for (const particle of particles) particle.active = false;
    for (const popup of popups) popup.active = false;
    for (const power of powers) power.active = false;
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 0;
    state.comboTimer = 0;
    state.multiplier = 1;
    state.kills = 0;
    state.elapsed = 0;
    state.waveState = 'banner';
    state.waveTimer = WAVE.bannerSeconds;
    state.spawnQueue = buildWave(1, random);
    state.spawnTimer = 0;
    state.shake = 0;
    state.over = false;
  }

  function spawnEnemy(kind) {
    const enemy = free(enemies);
    if (enemy === null) return;
    const wave = state.wave;
    enemy.active = true;
    enemy.kind = kind;
    enemy.hp = KIND_HP[kind];
    enemy.radius = KIND_RADIUS[kind];
    enemy.phase = random() * Math.PI * 2;
    enemy.spin = (random() - 0.5) * 2.4;
    enemy.fireTimer = 1 + random() * 1.5;
    if (kind === KIND_DRONE && random() < 0.4) {
      // Drones sometimes sweep in from a side.
      enemy.x = random() < 0.5 ? -40 : FIELD.width + 40;
      enemy.y = 60 + random() * 240;
      enemy.vx = (enemy.x < 0 ? 1 : -1) * (ENEMY.drone.speed + ENEMY.drone.speedPerWave * (wave - 1));
      enemy.vy = 30 + random() * 40;
    } else {
      enemy.x = 40 + random() * (FIELD.width - 80);
      enemy.y = -50;
      enemy.vx = (random() - 0.5) * 60;
      const base = kind === KIND_DEBRIS ? ENEMY.debris : kind === KIND_ROCK || kind === KIND_SMALL_ROCK
        ? (kind === KIND_ROCK ? ENEMY.rock : ENEMY.smallRock)
        : kind === KIND_MINE ? ENEMY.mine : ENEMY.drone;
      enemy.vy = base.speed + base.speedPerWave * (wave - 1) + random() * 40;
    }
  }

  function spawnPower(x, y) {
    const power = free(powers);
    if (power === null) return;
    const roll = random();
    power.kind = roll < 0.12 && state.lives < MAX_LIVES ? POWER_LIFE : roll < 0.5 ? POWER_SHIELD : POWER_RAPID;
    power.active = true;
    power.x = x;
    power.y = y;
    power.vy = 90;
  }

  function killEnemy(enemy, events) {
    const kind = enemy.kind;
    const gained = KIND_POINTS[kind] * state.multiplier;
    state.score += gained;
    state.kills += 1;
    state.combo += 1;
    state.comboTimer = COMBO_WINDOW;
    state.multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor(state.combo / COMBO_PER_MULTIPLIER));
    addPopup(enemy.x, enemy.y, `+${gained}`, KIND_COLORS[kind]);
    explode(enemy.x, enemy.y, KIND_COLORS[kind], kind === KIND_ROCK ? 26 : 14, 260);
    if (kind === KIND_ROCK) {
      for (let index = 0; index < 2; index += 1) {
        const small = free(enemies);
        if (small === null) break;
        small.active = true;
        small.kind = KIND_SMALL_ROCK;
        small.hp = KIND_HP[KIND_SMALL_ROCK];
        small.radius = KIND_RADIUS[KIND_SMALL_ROCK];
        small.x = enemy.x + (index === 0 ? -18 : 18);
        small.y = enemy.y;
        small.vx = (index === 0 ? -1 : 1) * (90 + random() * 60);
        small.vy = 120 + random() * 60;
        small.phase = random() * Math.PI * 2;
        small.spin = (random() - 0.5) * 4;
        small.fireTimer = 0;
      }
    }
    if (random() < 0.12) spawnPower(enemy.x, enemy.y);
    return events | EVENT_KILL;
  }

  function damagePlayer(events) {
    if (player.invulnerable > 0) return events;
    if (player.shield) {
      player.shield = false;
      player.invulnerable = 1;
      state.shake = 10;
      explode(player.x, player.y, '#4dff88', 18, 240);
      return events | EVENT_SHIELD_BREAK;
    }
    state.lives -= 1;
    player.invulnerable = PLAYER.invulnerable;
    state.shake = 16;
    state.combo = 0;
    state.multiplier = 1;
    explode(player.x, player.y, '#4df3ff', 30, 320);
    events |= EVENT_HIT;
    if (state.lives <= 0) {
      state.over = true;
      events |= EVENT_OVER;
    }
    return events;
  }

  function anyEnemyAlive() {
    for (let index = 0; index < enemies.length; index += 1) if (enemies[index].active) return true;
    return false;
  }

  /**
   * One fixed step. `input` is { kx, ky, firing, aimX, aimY, mouseActive }. With `harmless`
   * set (the title screen's backdrop) debris drifts but nothing touches the player and
   * nothing scores.
   */
  function step(dt, input, harmless) {
    let events = 0;
    state.elapsed += dt;
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) {
        state.combo = 0;
        state.multiplier = 1;
      }
    }
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 40);
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
    if (player.rapid > 0) player.rapid = Math.max(0, player.rapid - dt);

    // --- Steering: the mouse pulls the ship toward the pointer; the keys drive it directly.
    let desiredX = 0;
    let desiredY = 0;
    if (!harmless && input.mouseActive) {
      const dx = input.aimX - player.x;
      const dy = input.aimY - player.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 10) {
        desiredX = (dx / distance) * PLAYER.maxSpeed * Math.min(1, distance / 90);
        desiredY = (dy / distance) * PLAYER.maxSpeed * Math.min(1, distance / 90);
      }
      player.angle = Math.atan2(dy, dx);
      if (distance <= 10) player.angle = -Math.PI / 2;
    } else {
      desiredX = input.kx * PLAYER.maxSpeed;
      desiredY = input.ky * PLAYER.maxSpeed;
      if (input.kx !== 0 || input.ky !== 0) player.angle = Math.atan2(input.ky, input.kx);
      else if (input.mouseActive) player.angle = Math.atan2(input.aimY - player.y, input.aimX - player.x);
    }
    const approach = (value, target, rate) => (value < target ? Math.min(target, value + rate) : Math.max(target, value - rate));
    player.vx = approach(player.vx, desiredX, PLAYER.accel * dt);
    player.vy = approach(player.vy, desiredY, PLAYER.accel * dt);
    player.x = Math.min(FIELD.width - 24, Math.max(24, player.x + player.vx * dt));
    player.y = Math.min(FIELD.height - 24, Math.max(72, player.y + player.vy * dt));

    // --- Firing: toward the pointer when the mouse steers, toward the aim point when the
    // caller aims (the screenshot autopilot), straight up for keyboard-only play.
    player.fireTimer -= dt;
    if (!harmless && input.firing && player.fireTimer <= 0) {
      const bullet = free(bullets);
      if (bullet !== null) {
        const aimed = input.mouseActive || input.aimed;
        const aimX = aimed ? input.aimX : player.x;
        const aimY = aimed ? input.aimY : player.y - 100;
        const dx = aimX - player.x;
        const dy = aimY - player.y;
        const distance = Math.hypot(dx, dy) || 1;
        bullet.active = true;
        bullet.x = player.x + (dx / distance) * (PLAYER.radius + 6);
        bullet.y = player.y + (dy / distance) * (PLAYER.radius + 6);
        bullet.vx = (dx / distance) * BULLET.speed;
        bullet.vy = (dy / distance) * BULLET.speed;
        bullet.life = BULLET.life;
        player.fireTimer = player.rapid > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
        events |= EVENT_SHOOT;
      }
    }

    // --- Waves.
    if (!harmless) {
      if (state.waveState === 'banner') {
        state.waveTimer -= dt;
        if (state.waveTimer <= 0) state.waveState = 'fight';
      } else {
        state.spawnTimer -= dt;
        if (state.spawnTimer <= 0 && state.spawnQueue.length > 0) {
          spawnEnemy(state.spawnQueue.shift());
          state.spawnTimer = Math.max(0.3, WAVE.spawnInterval - state.wave * 0.03);
        }
        if (state.spawnQueue.length === 0 && !anyEnemyAlive()) {
          const bonus = WAVE.clearBonus * state.wave;
          state.score += bonus;
          addPopup(FIELD.width / 2, 300, `WAVE BONUS +${bonus}`, '#ffd75e');
          state.wave += 1;
          state.waveState = 'banner';
          state.waveTimer = WAVE.bannerSeconds;
          state.spawnQueue = buildWave(state.wave, random);
          events |= EVENT_WAVE;
        }
      }
    } else if (random() < dt * 2) {
      spawnEnemy(KIND_DEBRIS);
    }

    // --- Enemies.
    for (let index = 0; index < enemies.length; index += 1) {
      const enemy = enemies[index];
      if (!enemy.active) continue;
      enemy.phase += dt;
      if (enemy.kind === KIND_DRONE) {
        enemy.x += enemy.vx * dt + Math.sin(enemy.phase * 2.2) * 60 * dt;
        enemy.y += enemy.vy * dt;
        enemy.fireTimer -= dt;
        if (!harmless && enemy.fireTimer <= 0 && enemy.y > 0 && enemy.y < 420) {
          const shot = free(enemyBullets);
          if (shot !== null) {
            const dx = player.x - enemy.x;
            const dy = player.y - enemy.y;
            const distance = Math.hypot(dx, dy) || 1;
            shot.active = true;
            shot.x = enemy.x;
            shot.y = enemy.y;
            shot.vx = (dx / distance) * ENEMY_BULLET.speed;
            shot.vy = (dy / distance) * ENEMY_BULLET.speed;
            shot.life = ENEMY_BULLET.life;
            enemy.fireTimer = ENEMY.drone.fireInterval + random();
            events |= EVENT_ENEMY_SHOT;
          }
        }
      } else if (enemy.kind === KIND_MINE) {
        enemy.x += Math.sin(enemy.phase * 1.4) * 30 * dt;
        enemy.y += enemy.vy * dt;
      } else {
        enemy.x += enemy.vx * dt + Math.sin(enemy.phase * 1.6) * 24 * dt;
        enemy.y += enemy.vy * dt;
      }
      if (enemy.y > FIELD.height + 60 || enemy.x < -80 || enemy.x > FIELD.width + 80) enemy.active = false;
    }

    // --- Bullets.
    for (let index = 0; index < bullets.length; index += 1) {
      const bullet = bullets[index];
      if (!bullet.active) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -20 || bullet.x > FIELD.width + 20 || bullet.y < -20 || bullet.y > FIELD.height + 20) {
        bullet.active = false;
        continue;
      }
      for (let other = 0; other < enemies.length; other += 1) {
        const enemy = enemies[other];
        if (!enemy.active) continue;
        if (!overlap(bullet.x, bullet.y, BULLET.radius, enemy.x, enemy.y, enemy.radius)) continue;
        bullet.active = false;
        enemy.hp -= 1;
        explode(bullet.x, bullet.y, '#7df9ff', 4, 140);
        if (enemy.hp <= 0) {
          enemy.active = false;
          events = killEnemy(enemy, events);
        }
        break;
      }
    }

    // --- Enemy bullets and power-ups.
    for (let index = 0; index < enemyBullets.length; index += 1) {
      const shot = enemyBullets[index];
      if (!shot.active) continue;
      shot.x += shot.vx * dt;
      shot.y += shot.vy * dt;
      shot.life -= dt;
      if (shot.life <= 0 || shot.x < -20 || shot.x > FIELD.width + 20 || shot.y < -20 || shot.y > FIELD.height + 20) {
        shot.active = false;
        continue;
      }
      if (!harmless && player.invulnerable === 0 && overlap(shot.x, shot.y, ENEMY_BULLET.radius, player.x, player.y, PLAYER.radius)) {
        shot.active = false;
        events = damagePlayer(events);
        if (events & EVENT_OVER) return events;
      }
    }
    for (let index = 0; index < powers.length; index += 1) {
      const power = powers[index];
      if (!power.active) continue;
      power.y += power.vy * dt;
      if (power.y > FIELD.height + 20) {
        power.active = false;
        continue;
      }
      if (!harmless && overlap(power.x, power.y, 16, player.x, player.y, PLAYER.radius + 6)) {
        power.active = false;
        if (power.kind === POWER_SHIELD) {
          player.shield = true;
          addPopup(player.x, player.y - 30, 'SHIELD UP', '#4dff88');
        } else if (power.kind === POWER_RAPID) {
          player.rapid = PLAYER.rapidSeconds;
          addPopup(player.x, player.y - 30, 'RAPID FIRE', '#ffe14d');
        } else {
          state.lives = Math.min(MAX_LIVES, state.lives + 1);
          addPopup(player.x, player.y - 30, '+1 SHIP', '#ff6b9d');
        }
        events |= EVENT_POWER;
      }
    }

    // --- Collisions with the ship.
    if (!harmless) {
      for (let index = 0; index < enemies.length; index += 1) {
        const enemy = enemies[index];
        if (!enemy.active) continue;
        if (!overlap(enemy.x, enemy.y, enemy.radius * 0.85, player.x, player.y, PLAYER.radius * 0.9)) continue;
        if (player.invulnerable > 0) continue;
        enemy.active = false;
        explode(enemy.x, enemy.y, KIND_COLORS[enemy.kind], 16, 260);
        if (enemy.kind === KIND_MINE) {
          events = damagePlayer(events);
        } else {
          // Ramming a hazard still salvages it, but costs a life: the reason for every death.
          events = killEnemy(enemy, events);
          events = damagePlayer(events);
        }
        if (events & EVENT_OVER) return events;
      }
    }

    // --- Particles and popups.
    for (let index = 0; index < particles.length; index += 1) {
      const particle = particles[index];
      if (!particle.active) continue;
      particle.life -= dt;
      if (particle.life <= 0) {
        particle.active = false;
        continue;
      }
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 1 - 1.6 * dt;
      particle.vy *= 1 - 1.6 * dt;
    }
    for (let index = 0; index < popups.length; index += 1) {
      const popup = popups[index];
      if (!popup.active) continue;
      popup.life -= dt;
      if (popup.life <= 0) popup.active = false;
      else popup.y -= 42 * dt;
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
