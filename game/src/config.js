// Every tuning number and colour for Neon Salvage, in one place. The playfield is a fixed
// 1280x720 logical area; the renderer scales it to the window, so no rule below depends on the
// screen size.
export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  radius: 16,
  accel: 2800,
  maxSpeed: 470,
  fireInterval: 0.17,
  rapidInterval: 0.085,
  invulnerable: 2,
  rapidSeconds: 8,
};

export const LIVES = 3;
export const MAX_LIVES = 5;

export const BULLET = { speed: 820, radius: 4, life: 1.1 };
export const ENEMY_BULLET = { speed: 310, radius: 5, life: 4 };

/** Points for each salvage: debris, drone, rock, small rock, mine. */
export const POINTS = { debris: 10, drone: 25, rock: 15, smallRock: 5, mine: 20 };

/** A kill chain inside this window raises the combo; every 5 chained kills raises the multiplier. */
export const COMBO_WINDOW = 2.5;
export const COMBO_PER_MULTIPLIER = 5;
export const MAX_MULTIPLIER = 5;

export const WAVE = {
  /** Seconds the "WAVE N" banner shows before the spawns start. */
  bannerSeconds: 2,
  clearBonus: 100,
  spawnInterval: 0.55,
};

/** Enemy tunings: speed grows with the wave, spawn counts grow with it. */
export const ENEMY = {
  debris: { radius: 15, speed: 130, speedPerWave: 9 },
  drone: { radius: 17, speed: 150, speedPerWave: 8, hp: 2, fireInterval: 2.4 },
  rock: { radius: 30, speed: 85, speedPerWave: 5, hp: 3 },
  smallRock: { radius: 14, speed: 150, speedPerWave: 7, hp: 1 },
  mine: { radius: 15, speed: 60, speedPerWave: 4, hp: 1 },
};

/** How many things can exist at once; the pools are allocated once, at boot. */
export const POOL = { bullets: 64, enemyBullets: 48, enemies: 48, particles: 256, popups: 24, powers: 8 };

export const PALETTE = {
  backdrop: '#05060f',
  deep: '#0a0d24',
  nebulaA: '#1b2a6b',
  nebulaB: '#5b1b6b',
  nebulaC: '#0b4b5b',
  player: '#4df3ff',
  playerCore: '#eafcff',
  bullet: '#7df9ff',
  enemyBullet: '#ff5b7a',
  debris: '#ffb347',
  drone: '#ff4fd8',
  rock: '#b8c4d4',
  mine: '#ff3b30',
  shield: '#4dff88',
  rapid: '#ffe14d',
  life: '#ff6b9d',
  text: '#f2f6ff',
  muted: '#8b93b8',
  gold: '#ffd75e',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'neon-salvage.best';
