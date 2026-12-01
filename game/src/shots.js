// The screenshot scenes behind ?shot=start|play|end. Each one plays the real rules forward
// from a fresh world for a fixed number of steps, steered by a simple autopilot (chase the
// nearest hazard and fire at it), so the frame is what a short game really looks like and the
// same seed always gives the same frame. The end scene's pilot never fires and drifts slowly,
// so it is caught out once the drones arrive, as a hurried player is.
import { FIELD, STEP } from './config.js';
import { EVENT_OVER, KIND_DRONE, KIND_MINE } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 20;
const END_LIMIT_SECONDS = 600;

/**
 * The play scene's pilot: it picks the nearest hazard (mines and drones count as farther
 * than they are, so it prefers easy salvage) and holds a firing position below it — never
 * flying up into the spawn stream — while strafing and fleeing anything that gets close, so
 * it survives the scene and the frame shows real mid-action play instead of a game over.
 */
function autopilot(state) {
  const player = state.player;
  let target = null;
  let targetWeight = Infinity;
  for (let index = 0; index < state.enemies.length; index += 1) {
    const enemy = state.enemies[index];
    if (!enemy.active) continue;
    const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y);
    const weight = distance + (enemy.kind === KIND_MINE ? 500 : enemy.kind === KIND_DRONE ? 120 : 0);
    if (weight < targetWeight) {
      targetWeight = weight;
      target = enemy;
    }
  }
  // The firing position: under the target, in the lower part of the field, never above y=380.
  let wantX = FIELD.width / 2;
  let wantY = 560;
  if (target !== null) {
    wantX = target.x;
    wantY = Math.min(640, Math.max(380, target.y + 260));
  }
  // Flee anything close: hazards and aimed drone shots push the firing position away.
  for (let index = 0; index < state.enemies.length; index += 1) {
    const enemy = state.enemies[index];
    if (!enemy.active) continue;
    const dx = player.x - enemy.x;
    const dy = player.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 150 && distance > 0) {
      wantX += (dx / distance) * 130;
      wantY += (dy / distance) * 130;
    }
  }
  for (let index = 0; index < state.enemyBullets.length; index += 1) {
    const shot = state.enemyBullets[index];
    if (!shot.active) continue;
    const dx = player.x - shot.x;
    const dy = player.y - shot.y;
    const distance = Math.hypot(dx, dy);
    if (distance < 150 && distance > 0) {
      wantX += (dx / distance) * 180;
      wantY += (dy / distance) * 180;
    }
  }
  wantX = Math.min(FIELD.width - 40, Math.max(40, wantX));
  wantY = Math.min(660, Math.max(300, wantY));
  const kx = Math.min(1, Math.max(-1, (wantX - player.x) / 80));
  const ky = Math.min(1, Math.max(-1, (wantY - player.y) / 80));
  // Lead the target: bullets take time to arrive, and the hazard keeps drifting.
  let aimX = player.x;
  let aimY = player.y - 100;
  if (target !== null) {
    const flight = Math.hypot(target.x - player.x, target.y - player.y) / 820;
    aimX = target.x + target.vx * flight;
    aimY = target.y + target.vy * flight;
  }
  return {
    kx,
    ky,
    firing: target !== null,
    aimX,
    aimY,
    // Aimed fire, but keyboard steering: mouseActive would make the ship chase the target.
    mouseActive: false,
    aimed: target !== null,
  };
}

/** The end scene's pilot drifts toward the middle and never fires. */
function weakPilot(state) {
  const dx = FIELD.width / 2 - state.player.x;
  const dy = 560 - state.player.y;
  const distance = Math.hypot(dx, dy) || 1;
  return {
    kx: (dx / distance) * 0.4,
    ky: (dy / distance) * 0.4,
    firing: false,
    aimX: state.player.x,
    aimY: state.player.y - 100,
    mouseActive: false,
  };
}

/**
 * Set `world` to the named scene (start, play or end; any other name is start) and return the
 * screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, autopilot(world.state), true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const pilot = name === 'end' ? weakPilot : autopilot;
  for (let index = 0; index < limit / STEP; index += 1) {
    if (world.step(STEP, pilot(world.state), false) & EVENT_OVER) break;
  }
  const over = world.state.lives === 0;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: world.state.score };
}
