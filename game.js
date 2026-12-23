// =========================================
// 1. DOM ELEMENTS & CANVAS SETUP
// =========================================
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const elScore = document.getElementById("hud-score");
const elHighScore = document.getElementById("hud-highscore");
const elWave = document.getElementById("hud-wave");
const elCombo = document.getElementById("hud-combo");
const elWeapon = document.getElementById("hud-weapon"); // Safe even if omitted in HTML
const elHpBar = document.getElementById("hp-bar");
const elEmpBar = document.getElementById("emp-bar");
const elDashBar = document.getElementById("dash-bar");

const overlayStart = document.getElementById("overlay-start");
const overlayPause = document.getElementById("overlay-pause");
const overlayGameOver = document.getElementById("overlay-gameover");
const elFinalScore = document.getElementById("final-score");
const elFinalWave = document.getElementById("final-wave");

const btnStart = document.getElementById("btn-start");
const btnPause = document.getElementById("btn-pause");
const btnResume = document.getElementById("btn-resume");
const btnRestart = document.getElementById("btn-restart");
const btnAutoFire = document.getElementById("btn-autofire");
const btnSound = document.getElementById("btn-sound");
const themeButtons = document.querySelectorAll(".theme-btn");

// =========================================
// 2. THEME SYNC (CSS Variables -> Canvas)
// =========================================
const theme = { primary: "#00f3ff", secondary: "#ff0055", accent: "#fcee0a", green: "#00ff66" };

function setTheme(name) {
  document.documentElement.setAttribute("data-theme", name);
  localStorage.setItem("cyberAttackTheme", name);
  themeButtons.forEach((b) => b.classList.toggle("active", b.dataset.theme === name));

  const styles = getComputedStyle(document.documentElement);
  theme.primary = styles.getPropertyValue("--cyan").trim();
  theme.secondary = styles.getPropertyValue("--magenta").trim();
  theme.accent = styles.getPropertyValue("--yellow").trim();
  theme.green = styles.getPropertyValue("--green").trim();
}

themeButtons.forEach((btn) => btn.addEventListener("click", () => setTheme(btn.dataset.theme)));
setTheme(localStorage.getItem("cyberAttackTheme") || "cyber");

// =========================================
// 3. SYNTH AUDIO ENGINE
// =========================================
let audioCtx = null;
let soundEnabled = true;

function playSound(type) {
  if (!soundEnabled) return;
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === "suspended") audioCtx.resume();

  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.connect(gain);
  gain.connect(audioCtx.destination);
  const now = audioCtx.currentTime;

  if (type === "shoot") {
    osc.type = "triangle";
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(180, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.start(now); osc.stop(now + 0.08);
  } else if (type === "laser") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(340, now + 0.06);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.start(now); osc.stop(now + 0.06);
  } else if (type === "dash") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(920, now + 0.12);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.start(now); osc.stop(now + 0.12);
  } else if (type === "explode") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.22);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now); osc.stop(now + 0.22);
  } else if (type === "boss") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(90, now);
    osc.frequency.linearRampToValueAtTime(55, now + 0.6);
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.start(now); osc.stop(now + 0.6);
  } else if (type === "pickup") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.1);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now); osc.stop(now + 0.1);
  } else if (type === "emp") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.45);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.start(now); osc.stop(now + 0.45);
  } else if (type === "hit") {
    osc.type = "square";
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.15);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now); osc.stop(now + 0.15);
  }
}

// =========================================
// 4. GAME STATE & ARRAYS
// =========================================
const state = {
  running: false,
  paused: false,
  score: 0,
  highScore: Number(localStorage.getItem("cyberAttackHighScore")) || 0,
  wave: 1,
  combo: 1,
  comboTimer: 0,
  emp: 25,
  autoFire: false,
  shake: 0,
  spawnTimer: 0,
  enemiesToSpawn: 0,
  breakTimer: 0,
  keys: {},
  mouse: { x: canvas.width / 2, y: canvas.height / 2, down: false }
};

let player = {};
let bullets = [];
let enemyBullets = [];
let enemies = [];
let boss = null;
let shards = [];
let powerups = [];
let particles = [];
let shockwaves = [];
let floatingTexts = [];
let dashTrails = [];

// =========================================
// 5. WAVE, SPAWNER & ABILITY FUNCTIONS
// =========================================
function startWave(waveNum) {
  state.wave = waveNum;
  if (waveNum % 5 === 0) {
    state.enemiesToSpawn = 0;
    spawnBoss(waveNum);
    playSound("boss");
    addFloatingText(canvas.width / 2, 100, `WARNING: BOSS MK-${waveNum / 5}`, theme.secondary);
  } else {
    state.enemiesToSpawn = 7 + waveNum * 3;
    addFloatingText(canvas.width / 2, 85, `WAVE ${waveNum} BREACH`, theme.accent);
  }
}

function resetGame() {
  state.score = 0;
  state.combo = 1;
  state.comboTimer = 0;
  state.emp = 25;
  state.shake = 0;
  state.spawnTimer = 30;
  state.breakTimer = 0;
  state.paused = false;

  // All player properties live cleanly inside this object:
  player = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    vx: 0,
    vy: 0,
    radius: 14,
    angle: 0,
    hp: 100,
    maxHp: 100,
    fireCooldown: 0,
    invuln: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashMaxCooldown: 90,
    weapon: "standard",
    weaponTimer: 0,
    laserActive: false,
    laserTick: 0
  };

  bullets = [];
  enemyBullets = [];
  enemies = [];
  boss = null;
  shards = [];
  powerups = [];
  particles = [];
  shockwaves = [];
  floatingTexts = [];
  dashTrails = [];

  startWave(1); // Sets Wave 1 enemy quota!
  updateHUD();
}

function startGame() {
  resetGame();
  state.running = true;
  overlayStart.classList.add("hidden");
  overlayPause.classList.add("hidden");
  overlayGameOver.classList.add("hidden");
  btnPause.classList.remove("active");
  btnPause.textContent = "PAUSE [P]";
  playSound("pickup");
}

function togglePause() {
  if (!state.running) return;
  state.paused = !state.paused;
  overlayPause.classList.toggle("hidden", !state.paused);
  btnPause.classList.toggle("active", state.paused);
  btnPause.textContent = state.paused ? "RESUME [P]" : "PAUSE [P]";
}

function gameOver() {
  state.running = false;
  state.paused = false;
  if (state.score > state.highScore) {
    state.highScore = state.score;
    localStorage.setItem("cyberAttackHighScore", state.highScore);
  }
  elFinalScore.textContent = state.score;
  elFinalWave.textContent = state.wave;
  updateHUD();
  overlayGameOver.classList.remove("hidden");
}

function updateHUD() {
  elScore.textContent = String(state.score).padStart(5, "0");
  elHighScore.textContent = String(state.highScore).padStart(5, "0");
  elWave.textContent = String(state.wave).padStart(2, "0");
  elCombo.textContent = `x${state.combo}`;
  elHpBar.style.width = `${Math.max(0, (player.hp / player.maxHp) * 100)}%`;
  elEmpBar.style.width = `${Math.min(100, state.emp)}%`;
  elDashBar.style.width = `${100 - (player.dashCooldown / player.dashMaxCooldown) * 100}%`;

  if (elWeapon) {
    if (player.weapon === "triple") elWeapon.textContent = `3X (${Math.ceil(player.weaponTimer / 60)}s)`;
    else if (player.weapon === "laser") elWeapon.textContent = `LASER (${Math.ceil(player.weaponTimer / 60)}s)`;
    else elWeapon.textContent = "PULSE";
  }
}

function spawnParticles(x, y, color, count = 12, speed = 4) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (Math.random() * 0.7 + 0.3) * speed;
    particles.push({
      x, y, vx: Math.cos(angle) * mag, vy: Math.sin(angle) * mag,
      life: 1, decay: Math.random() * 0.03 + 0.02, size: Math.random() * 3 + 1.5, color
    });
  }
}

function addFloatingText(x, y, text, color = theme.primary) {
  floatingTexts.push({ x, y, text, color, life: 1 });
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function spawnPowerup(x, y, forcedType = null) {
  const type = forcedType || (Math.random() < 0.5 ? "triple" : "laser");
  powerups.push({ x, y, type, life: 600, radius: 13 });
}

function spawnEnemy() {
  const side = Math.floor(Math.random() * 4);
  let x, y;
  const pad = 25;
  if (side === 0) { x = Math.random() * canvas.width; y = -pad; }
  else if (side === 1) { x = canvas.width + pad; y = Math.random() * canvas.height; }
  else if (side === 2) { x = Math.random() * canvas.width; y = canvas.height + pad; }
  else { x = -pad; y = Math.random() * canvas.height; }

  const roll = Math.random();
  let type = "seeker";
  if (state.wave >= 2 && roll > 0.72) type = "sentinel";
  else if (state.wave >= 3 && roll > 0.48 && roll <= 0.72) type = "phantom";

  const speedScale = 1 + (state.wave - 1) * 0.06;

  if (type === "seeker") {
    enemies.push({ type, x, y, radius: 13, hp: 1, maxHp: 1, speed: 2.0 * speedScale, color: theme.secondary, points: 100 });
  } else if (type === "sentinel") {
    enemies.push({ type, x, y, radius: 20, hp: 3, maxHp: 3, speed: 1.15 * speedScale, color: theme.accent, points: 250 });
  } else {
    enemies.push({ type, x, y, radius: 14, hp: 2, maxHp: 2, speed: 1.75 * speedScale, color: theme.primary, points: 180, phase: Math.random() * Math.PI * 2 });
  }
}

function spawnBoss(waveNum) {
  const maxHp = 45 + waveNum * 12;
  boss = {
    x: canvas.width / 2, y: -50, targetY: 110,
    radius: 38, hp: maxHp, maxHp,
    angle: 0, moveDir: 1, fireTimer: 60, points: 2000 + waveNum * 300
  };
}

function killEnemy(index) {
  const e = enemies[index];
  playSound("explode");
  state.shake = Math.max(state.shake, 5);
  spawnParticles(e.x, e.y, e.color, 16, 4.5);

  const gained = e.points * state.combo;
  state.score += gained;
  state.combo = Math.min(8, state.combo + 1);
  state.comboTimer = 150;
  state.emp = Math.min(100, state.emp + 8);

  addFloatingText(e.x, e.y, `+${gained}`, e.color);
  shards.push({ x: e.x, y: e.y, life: 480 });

  if (e.type === "sentinel") {
    shards.push({ x: e.x + 12, y: e.y - 8, life: 480 });
    if (Math.random() < 0.35) spawnPowerup(e.x, e.y);
  }
  enemies.splice(index, 1);
}

function damageBoss(amount) {
  if (!boss) return;
  boss.hp -= amount;
  if (boss.hp <= 0) {
    playSound("emp");
    state.shake = 22;
    spawnParticles(boss.x, boss.y, theme.secondary, 45, 7);
    shockwaves.push({ x: boss.x, y: boss.y, radius: 15, maxRadius: 340, life: 1 });
    const bonus = boss.points * state.combo;
    state.score += bonus;
    addFloatingText(boss.x, boss.y, `BOSS DEFEATED +${bonus}!`, theme.accent);
    spawnPowerup(boss.x - 25, boss.y, "triple");
    spawnPowerup(boss.x + 25, boss.y, "laser");
    boss = null;
  }
}

function triggerDash() {
  if (!state.running || state.paused || player.dashCooldown > 0) return;

  let dx = (state.keys["KeyD"] || state.keys["ArrowRight"] ? 1 : 0) - (state.keys["KeyA"] || state.keys["ArrowLeft"] ? 1 : 0);
  let dy = (state.keys["KeyS"] || state.keys["ArrowDown"] ? 1 : 0) - (state.keys["KeyW"] || state.keys["ArrowUp"] ? 1 : 0);

  if (dx === 0 && dy === 0) {
    dx = Math.cos(player.angle);
    dy = Math.sin(player.angle);
  } else {
    const len = Math.hypot(dx, dy);
    dx /= len; dy /= len;
  }

  player.vx = dx * 16;
  player.vy = dy * 16;
  player.dashTimer = 11;
  player.dashCooldown = player.dashMaxCooldown;
  player.invuln = Math.max(player.invuln, 14);
  playSound("dash");
}

function triggerEMP() {
  if (!state.running || state.paused || state.emp < 100) return;
  state.emp = 0;
  state.shake = 16;
  playSound("emp");

  shockwaves.push({ x: player.x, y: player.y, radius: 10, maxRadius: 280, life: 1 });
  addFloatingText(player.x, player.y - 25, "EMP OVERDRIVE!", theme.primary);
  enemyBullets = enemyBullets.filter((b) => Math.hypot(b.x - player.x, b.y - player.y) > 280);

  for (let i = enemies.length - 1; i >= 0; i--) {
    if (Math.hypot(enemies[i].x - player.x, enemies[i].y - player.y) < 280) {
      killEnemy(i);
    }
  }
  if (boss && Math.hypot(boss.x - player.x, boss.y - player.y) < 300) damageBoss(12);
  updateHUD();
}

// =========================================
// 6. INPUT LISTENERS (All events together)
// =========================================
window.addEventListener("keydown", (e) => {
  state.keys[e.code] = true;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    if (state.running && !state.paused) e.preventDefault();
  }
  // Key actions live INSIDE this listener where `e` exists!
  if (e.code === "Space") triggerEMP();
  if (e.code === "ShiftLeft" || e.code === "ShiftRight") triggerDash();
  if (e.code === "KeyP" || e.code === "Escape") togglePause();
});

window.addEventListener("keyup", (e) => { state.keys[e.code] = false; });

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  state.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
  state.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
});

canvas.addEventListener("mousedown", (e) => {
  if (e.button === 0) state.mouse.down = true;
  if (e.button === 2) triggerDash();
});
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
window.addEventListener("mouseup", (e) => { if (e.button === 0) state.mouse.down = false; });

btnStart.addEventListener("click", startGame);
btnRestart.addEventListener("click", startGame);
btnPause.addEventListener("click", togglePause);
btnResume.addEventListener("click", togglePause);

btnAutoFire.addEventListener("click", () => {
  state.autoFire = !state.autoFire;
  btnAutoFire.textContent = `AUTO-FIRE: ${state.autoFire ? "ON" : "OFF"}`;
  btnAutoFire.classList.toggle("active", state.autoFire);
});

btnSound.addEventListener("click", () => {
  soundEnabled = !soundEnabled;
  btnSound.textContent = `SFX: ${soundEnabled ? "ON" : "OFF"}`;
  btnSound.classList.toggle("active", soundEnabled);
});

// =========================================
// 7. UPDATE (Runs 60 times/sec)
// =========================================
function update() {
  if (!state.running || state.paused) return;

  // Wave Breaks & Spawning
  if (state.breakTimer > 0) {
    state.breakTimer--;
    if (state.breakTimer === 0) startWave(state.wave + 1);
  } else if (state.enemiesToSpawn > 0) {
    state.spawnTimer--;
    if (state.spawnTimer <= 0) {
      spawnEnemy();
      state.enemiesToSpawn--;
      state.spawnTimer = Math.max(18, 56 - state.wave * 4);
    }
  } else if (enemies.length === 0 && !boss) {
    state.breakTimer = 180;
    player.hp = Math.min(player.maxHp, player.hp + 15);
    playSound("pickup");
    addFloatingText(player.x, player.y - 25, "+15 HULL REPAIR", theme.green);
  }

  // Timers
  if (state.combo > 1) { state.comboTimer--; if (state.comboTimer <= 0) state.combo = 1; }
  if (player.weapon !== "standard") {
    player.weaponTimer--;
    if (player.weaponTimer <= 0) player.weapon = "standard";
  }
  if (player.dashCooldown > 0) player.dashCooldown--;
  if (player.invuln > 0) player.invuln--;
  if (state.shake > 0) state.shake *= 0.88;

  // Movement or Dash
  if (player.dashTimer > 0) {
    player.dashTimer--;
    dashTrails.push({ x: player.x, y: player.y, angle: player.angle, life: 1 });
    player.x = Math.max(20, Math.min(canvas.width - 20, player.x + player.vx));
    player.y = Math.max(20, Math.min(canvas.height - 20, player.y + player.vy));
  } else {
    let mx = (state.keys["KeyD"] || state.keys["ArrowRight"] ? 1 : 0) - (state.keys["KeyA"] || state.keys["ArrowLeft"] ? 1 : 0);
    let my = (state.keys["KeyS"] || state.keys["ArrowDown"] ? 1 : 0) - (state.keys["KeyW"] || state.keys["ArrowUp"] ? 1 : 0);
    if (mx !== 0 && my !== 0) { mx *= 0.7071; my *= 0.7071; }
    player.vx = (player.vx + mx * 0.75) * 0.86;
    player.vy = (player.vy + my * 0.75) * 0.86;
    player.x = Math.max(20, Math.min(canvas.width - 20, player.x + player.vx));
    player.y = Math.max(20, Math.min(canvas.height - 20, player.y + player.vy));
  }
  player.angle = Math.atan2(state.mouse.y - player.y, state.mouse.x - player.x);

  // Firing Weapons (inside update!)
  const isFiring = state.mouse.down || state.autoFire;
  if (player.fireCooldown > 0) player.fireCooldown--;
  player.laserActive = false;

  if (isFiring) {
    if (player.weapon === "laser") {
      player.laserActive = true;
      player.laserTick++;
      if (player.laserTick % 5 === 0) playSound("laser");
      if (player.laserTick % 4 === 0) {
        const endX = player.x + Math.cos(player.angle) * 1000;
        const endY = player.y + Math.sin(player.angle) * 1000;
        for (let i = enemies.length - 1; i >= 0; i--) {
          if (distToSegment(enemies[i].x, enemies[i].y, player.x, player.y, endX, endY) < enemies[i].radius + 10) {
            enemies[i].hp--;
            if (enemies[i].hp <= 0) killEnemy(i);
          }
        }
        if (boss && distToSegment(boss.x, boss.y, player.x, player.y, endX, endY) < boss.radius + 10) {
          damageBoss(1);
        }
      }
    } else if (player.fireCooldown <= 0) {
      const angles = player.weapon === "triple" ? [player.angle - 0.18, player.angle, player.angle + 0.18] : [player.angle];
      angles.forEach((a) => bullets.push({
        x: player.x + Math.cos(a) * 18, y: player.y + Math.sin(a) * 18,
        vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, radius: 4,
        color: player.weapon === "triple" ? theme.accent : theme.primary
      }));
      player.fireCooldown = 8;
      playSound("shoot");
    }
  }

  // Update Player Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx; b.y += b.vy;
    if (b.x < -20 || b.x > canvas.width + 20 || b.y < -20 || b.y > canvas.height + 20) bullets.splice(i, 1);
  }

  // Update Boss (inside update!)
  if (boss) {
    boss.angle += 0.025;
    if (boss.y < boss.targetY) boss.y += 2;
    else {
      boss.x += boss.moveDir * 1.8;
      if (boss.x > canvas.width - 70 || boss.x < 70) boss.moveDir *= -1;
      boss.fireTimer--;
      if (boss.fireTimer <= 0) {
        for (let k = 0; k < 10; k++) {
          const a = (Math.PI * 2 * k) / 10 + boss.angle;
          enemyBullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 3.8, vy: Math.sin(a) * 3.8, radius: 5 });
        }
        boss.fireTimer = 65;
      }
    }
    for (let j = bullets.length - 1; j >= 0; j--) {
      if (boss && Math.hypot(boss.x - bullets[j].x, boss.y - bullets[j].y) < boss.radius + bullets[j].radius) {
        bullets.splice(j, 1);
        damageBoss(1);
      }
    }
  }

  // Update Boss Bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const eb = enemyBullets[i];
    eb.x += eb.vx; eb.y += eb.vy;
    if (eb.x < -20 || eb.x > canvas.width + 20 || eb.y < -20 || eb.y > canvas.height + 20) {
      enemyBullets.splice(i, 1);
      continue;
    }
    if (player.invuln <= 0 && Math.hypot(eb.x - player.x, eb.y - player.y) < eb.radius + player.radius - 2) {
      enemyBullets.splice(i, 1);
      player.hp -= 15; player.invuln = 40; state.combo = 1; state.shake = 12;
      playSound("hit");
      if (player.hp <= 0) { player.hp = 0; gameOver(); return; }
    }
  }

  // Update Enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const angle = Math.atan2(player.y - e.y, player.x - e.x);
    if (e.type === "phantom") {
      e.phase += 0.1;
      const perp = angle + Math.PI / 2;
      e.x += Math.cos(angle) * e.speed + Math.cos(perp) * Math.sin(e.phase) * 2.2;
      e.y += Math.sin(angle) * e.speed + Math.sin(perp) * Math.sin(e.phase) * 2.2;
    } else {
      e.x += Math.cos(angle) * e.speed; e.y += Math.sin(angle) * e.speed;
    }

    let destroyed = false;
    for (let j = bullets.length - 1; j >= 0; j--) {
      if (Math.hypot(e.x - bullets[j].x, e.y - bullets[j].y) < e.radius + bullets[j].radius) {
        bullets.splice(j, 1);
        e.hp--;
        if (e.hp <= 0) { destroyed = true; killEnemy(i); break; }
      }
    }
    if (destroyed) continue;

    if (player.invuln <= 0 && Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius) {
      player.hp -= 20; player.invuln = 45; state.combo = 1; state.shake = 14;
      playSound("hit");
      spawnParticles(player.x, player.y, theme.secondary, 20, 5);
      enemies.splice(i, 1);
      if (player.hp <= 0) { player.hp = 0; gameOver(); return; }
    }
  }

  // Pickups (Powerups & Shards)
  for (let i = powerups.length - 1; i >= 0; i--) {
    const p = powerups[i];
    p.life--;
    if (Math.hypot(player.x - p.x, player.y - p.y) < player.radius + p.radius + 4) {
      player.weapon = p.type;
      player.weaponTimer = 720;
      playSound("pickup");
      addFloatingText(p.x, p.y, p.type === "triple" ? "TRIPLE-SHOT!" : "LASER BEAM!", theme.accent);
      powerups.splice(i, 1);
    } else if (p.life <= 0) powerups.splice(i, 1);
  }

  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.life--;
    const dist = Math.hypot(player.x - s.x, player.y - s.y);
    if (dist < 130) { s.x += ((player.x - s.x) / dist) * 6; s.y += ((player.y - s.y) / dist) * 6; }
    if (dist < player.radius + 10) {
      state.score += 50 * state.combo;
      state.emp = Math.min(100, state.emp + 12);
      player.hp = Math.min(player.maxHp, player.hp + 2);
      playSound("pickup");
      shards.splice(i, 1);
    } else if (s.life <= 0) shards.splice(i, 1);
  }

  // Visual Effects Cleanup
  for (let i = dashTrails.length - 1; i >= 0; i--) { dashTrails[i].life -= 0.08; if (dashTrails[i].life <= 0) dashTrails.splice(i, 1); }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx; p.y += p.vy; p.vx *= 0.94; p.vy *= 0.94; p.life -= p.decay;
    if (p.life <= 0) particles.splice(i, 1);
  }
  for (let i = shockwaves.length - 1; i >= 0; i--) {
    shockwaves[i].radius += 14; shockwaves[i].life = 1 - shockwaves[i].radius / shockwaves[i].maxRadius;
    if (shockwaves[i].life <= 0) shockwaves.splice(i, 1);
  }
  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    floatingTexts[i].y -= 0.8; floatingTexts[i].life -= 0.025;
    if (floatingTexts[i].life <= 0) floatingTexts.splice(i, 1);
  }

  updateHUD();
}

// =========================================
// 8. DRAW (Runs 60 times/sec)
// =========================================
function draw() {
  ctx.save();
  if (state.shake > 0.4) ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);

  ctx.fillStyle = "rgba(3, 4, 10, 0.45)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Arena Grid
  ctx.strokeStyle = `${theme.primary}14`;
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke(); }
  for (let y = 0; y < canvas.height; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke(); }

  // Shockwaves
  shockwaves.forEach((sw) => {
    ctx.save();
    ctx.globalAlpha = Math.max(0, sw.life);
    ctx.beginPath(); ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.strokeStyle = theme.primary; ctx.lineWidth = 4; ctx.stroke();
    ctx.restore();
  });

  // Shards & Powerups
  shards.forEach((s) => {
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(Date.now() * 0.005);
    ctx.fillStyle = theme.green; ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  });

  powerups.forEach((p) => {
    const color = p.type === "triple" ? theme.accent : theme.secondary;
    ctx.save(); ctx.translate(p.x, p.y);
    ctx.strokeStyle = color; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, p.radius, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color; ctx.font = "bold 10px 'Orbitron', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(p.type === "triple" ? "3X" : "LZR", 0, 1);
    ctx.restore();
  });

  // Laser Beam
  if (state.running && player.laserActive) {
    const endX = player.x + Math.cos(player.angle) * 1000;
    const endY = player.y + Math.sin(player.angle) * 1000;
    ctx.save(); ctx.lineCap = "round";
    ctx.strokeStyle = theme.secondary; ctx.lineWidth = 12; ctx.globalAlpha = 0.55;
    ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 4; ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.moveTo(player.x, player.y); ctx.lineTo(endX, endY); ctx.stroke();
    ctx.restore();
  }

  // Bullets
  bullets.forEach((b) => {
    ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fillStyle = b.color || theme.primary; ctx.fill();
  });
  enemyBullets.forEach((eb) => {
    ctx.beginPath(); ctx.arc(eb.x, eb.y, eb.radius, 0, Math.PI * 2);
    ctx.fillStyle = theme.secondary; ctx.fill();
  });

  // Enemies
  enemies.forEach((e) => {
    ctx.save(); ctx.translate(e.x, e.y);
    ctx.strokeStyle = e.color; ctx.fillStyle = "rgba(5, 5, 12, 0.85)"; ctx.lineWidth = 2.5;
    ctx.beginPath();
    if (e.type === "seeker") {
      ctx.moveTo(0, -e.radius); ctx.lineTo(e.radius, 0); ctx.lineTo(0, e.radius); ctx.lineTo(-e.radius, 0);
    } else if (e.type === "sentinel") {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        if (i === 0) ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        else ctx.lineTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
      }
    } else {
      ctx.rect(-e.radius + 2, -e.radius + 2, (e.radius - 2) * 2, (e.radius - 2) * 2);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  });

  // Boss + Boss HP Bar
  if (boss) {
    ctx.save(); ctx.translate(boss.x, boss.y); ctx.rotate(boss.angle);
    ctx.strokeStyle = theme.secondary; ctx.fillStyle = "#120612"; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      if (i === 0) ctx.moveTo(Math.cos(a) * boss.radius, Math.sin(a) * boss.radius);
      else ctx.lineTo(Math.cos(a) * boss.radius, Math.sin(a) * boss.radius);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();

    const barW = 340, barX = canvas.width / 2 - barW / 2;
    ctx.fillStyle = "rgba(0,0,0,0.7)"; ctx.fillRect(barX, 16, barW, 12);
    ctx.fillStyle = theme.secondary; ctx.fillRect(barX, 16, barW * Math.max(0, boss.hp / boss.maxHp), 12);
    ctx.strokeStyle = theme.secondary; ctx.strokeRect(barX, 16, barW, 12);
  }

  // Dash Trails & Player
  dashTrails.forEach((dt) => {
    ctx.save(); ctx.globalAlpha = dt.life * 0.45; ctx.translate(dt.x, dt.y); ctx.rotate(dt.angle);
    ctx.strokeStyle = theme.accent; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
    ctx.closePath(); ctx.stroke(); ctx.restore();
  });

  if (state.running && (player.invuln % 6 < 4)) {
    ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(player.angle);
    ctx.strokeStyle = player.dashTimer > 0 ? theme.accent : theme.primary;
    ctx.fillStyle = "#08121e"; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(18, 0); ctx.lineTo(-12, -11); ctx.lineTo(-6, 0); ctx.lineTo(-12, 11);
    ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }

  // Particles, Wave Break Banner & Floating Text
  particles.forEach((p) => { ctx.globalAlpha = Math.max(0, p.life); ctx.fillStyle = p.color; ctx.fillRect(p.x, p.y, p.size, p.size); });
  ctx.globalAlpha = 1;

  if (state.running && state.breakTimer > 0) {
    ctx.font = "bold 16px 'Orbitron', monospace"; ctx.fillStyle = theme.green; ctx.textAlign = "center";
    ctx.fillText(`WAVE ${state.wave} CLEARED // NEXT IN ${Math.ceil(state.breakTimer / 60)}...`, canvas.width / 2, 70);
  }

  ctx.font = "bold 14px 'Orbitron', monospace"; ctx.textAlign = "center";
  floatingTexts.forEach((ft) => { ctx.globalAlpha = Math.max(0, ft.life); ctx.fillStyle = ft.color; ctx.fillText(ft.text, ft.x, ft.y); });
  ctx.globalAlpha = 1;

  ctx.restore();
}

// =========================================
// 9. START ENGINE
// =========================================
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

resetGame();
loop();