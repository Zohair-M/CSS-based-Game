// Game Engine //

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// HUD Elements
const elScore = document.getElementById("hud-score");
const elHighScore = document.getElementById("hud-highscore");
const elWave = document.getElementById("hud-wave");
const elCombo = document.getElementById("hud-combo");
const elHpBar = document.getElementById("hp-bar");
const elEmpBar = document.getElementById("emp-bar");

const overlayStart = document.getElementById("overlay-start");
const overlayGameOver = document.getElementById("overlay-gameover");
const elFinalScore = document.getElementById("final-score");
const elFinalWave = document.getElementById("final-wave");

const btnStart = document.getElementById("btn-start");
const btnRestart = document.getElementById("btn-restart");
const btnAutoFire = document.getElementById("btn-autofire");
const btnSound = document.getElementById("btn-sound");

// Audio
let audioCtx = null;
let soundEnabled = true;

function playSound(type) {
  if (!soundEnabled) return;
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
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
    osc.start(now);
    osc.stop(now + 0.08);
  } else if (type === "explode") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.22);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.22);
  } else if (type === "pickup") {
    osc.type = "sine";
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(1040, now + 0.1);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === "emp") {
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.45);
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.start(now);
    osc.stop(now + 0.45);
  } else if (type === "hit") {
    osc.type = "square";
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.15);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}

// Game State
const state = {
  running: false,
  score: 0,
  highScore: Number(localStorage.getItem("cyberAttackHighScore")) || 0,
  wave: 1,
  combo: 1,
  comboTimer: 0,
  emp: 0,
  autoFire: false,
  shake: 0,
  spawnTimer: 0,
  enemiesToSpawn: 0,
  breakTimer: 0,
  keys: {},
  mouse: { x: canvas.width / 2, y: canvas.height / 2, down: false }
};

elHighScore.textContent = String(state.highScore).padStart(5, "0");

// Entities
let player = {};
let bullets = [];
let enemies = [];
let shards = [];
let particles = [];
let shockwaves = [];
let floatingTexts = [];

function resetGame() {
  state.score = 0;
  state.wave = 1;
  state.combo = 1;
  state.comboTimer = 0;
  state.emp = 25;
  state.shake = 0;
  state.spawnTimer = 30;
  state.waveTimer = 0;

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
    invuln: 0
  };

  bullets = [];
  enemies = [];
  shards = [];
  particles = [];
  shockwaves = [];
  floatingTexts = [];

  updateHUD();
}

function startGame() {
  resetGame();
  state.running = true;
  overlayStart.classList.add("hidden");
  overlayGameOver.classList.add("hidden");
  playSound("pickup");
}

// New helper to initialize any wave cleanly:
function startWave(waveNum) {
  state.wave = waveNum;
  if (waveNum % 5 === 0) {
    // Every 5th wave (5, 10, 15...) is a Boss wave!
    state.enemiesToSpawn = 0;
    spawnBoss(waveNum);
    addFloatingText(canvas.width / 2, 100, `WARNING: BOSS MK-${waveNum / 5}`, theme.secondary);
  } else {
    state.enemiesToSpawn = 7 + waveNum * 3;
    addFloatingText(canvas.width / 2, 85, `WAVE ${waveNum} BREACH`, theme.accent);
  }
}

function gameOver() {
  state.running = false;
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
}

// Helper Functions to get particles, floating text, and spawn enemies
function spawnParticles(x, y, color, count = 12, speed = 4) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (Math.random() * 0.7 + 0.3) * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag,
      life: 1,
      decay: Math.random() * 0.03 + 0.02,
      size: Math.random() * 3 + 1.5,
      color
    });
  }
}

function addFloatingText(x, y, text, color = "#00f3ff") {
  floatingTexts.push({ x, y, text, color, life: 1 });
}

function spawnEnemy() {
  // Spawn along the edges of the arena
  const side = Math.floor(Math.random() * 4);
  let x, y;
  const pad = 25;
  if (side === 0) { x = Math.random() * canvas.width; y = -pad; }
  else if (side === 1) { x = canvas.width + pad; y = Math.random() * canvas.height; }
  else if (side === 2) { x = Math.random() * canvas.width; y = canvas.height + pad; }
  else { x = -pad; y = Math.random() * canvas.height; }

  const roll = Math.random();
  let type = "seeker";
  if (state.wave >= 2 && roll > 0.75) type = "sentinel";
  else if (state.wave >= 3 && roll > 0.5 && roll <= 0.75) type = "phantom";

  const speedScale = 1 + (state.wave - 1) * 0.08;

  if (type === "seeker") {
    enemies.push({
      type, x, y, radius: 13, hp: 1, maxHp: 1,
      speed: 2.0 * speedScale, color: "#ff0055", points: 100
    });
  } else if (type === "sentinel") {
    enemies.push({
      type, x, y, radius: 20, hp: 3, maxHp: 3,
      speed: 1.15 * speedScale, color: "#fcee0a", points: 250
    });
  } else {
    enemies.push({
      type, x, y, radius: 14, hp: 2, maxHp: 2,
      speed: 1.75 * speedScale, color: "#00f3ff", points: 180,
      phase: Math.random() * Math.PI * 2
    });
  }
}

function triggerEMP() {
  if (!state.running || state.emp < 100) return;
  state.emp = 0;
  state.shake = 16;
  playSound("emp");

  shockwaves.push({ x: player.x, y: player.y, radius: 10, maxRadius: 280, color: "#00f3ff", life: 1 });
  addFloatingText(player.x, player.y - 25, "EMP OVERDRIVE!", "#00f3ff");

  // Vaporize enemies within blast radius
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const dist = Math.hypot(e.x - player.x, e.y - player.y);
    if (dist < 280) {
      spawnParticles(e.x, e.y, e.color, 18, 5);
      state.score += e.points * state.combo;
      shards.push({ x: e.x, y: e.y, life: 480 });
      enemies.splice(i, 1);
    }
  }
  updateHUD();
}

// Input Listeners
window.addEventListener("keydown", (e) => {
  state.keys[e.code] = true;
  if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
    if (state.running) e.preventDefault();
  }
  if (e.code === "Space") triggerEMP();
});

window.addEventListener("keyup", (e) => {
  state.keys[e.code] = false;
});

canvas.addEventListener("mousemove", (e) => {
  const rect = canvas.getBoundingClientRect();
  state.mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
  state.mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
});

canvas.addEventListener("mousedown", () => { state.mouse.down = true; });
window.addEventListener("mouseup", () => { state.mouse.down = false; });

btnStart.addEventListener("click", startGame);
btnRestart.addEventListener("click", startGame);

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

// Main update and loop
function update() {
  if (!state.running) return;

  // Wave progression
  if (state.breakTimer > 0) {
  // Currently in the 3-second break between waves
  state.breakTimer--;
  if (state.breakTimer === 0) startWave(state.wave + 1);
} else if (state.enemiesToSpawn > 0) {
  // Still spawning enemies for this wave
  state.spawnTimer--;
  if (state.spawnTimer <= 0) {
    spawnEnemy();
    state.enemiesToSpawn--;
    state.spawnTimer = Math.max(18, 56 - state.wave * 4);
  }
} else if (enemies.length === 0 && !boss) {
  // Quota is 0 AND arena is empty -> Wave Cleared!
  state.breakTimer = 180; // 180 frames = ~3 seconds at 60fps
  player.hp = Math.min(player.maxHp, player.hp + 15);
  addFloatingText(player.x, player.y - 25, "+15 HULL REPAIR", theme.green);
}

  // Combo decay
  if (state.combo > 1) {
    state.comboTimer--;
    if (state.comboTimer <= 0) state.combo = 1;
  }

  // Player Movement
  let mx = 0, my = 0;
  if (state.keys["KeyW"] || state.keys["ArrowUp"]) my -= 1;
  if (state.keys["KeyS"] || state.keys["ArrowDown"]) my += 1;
  if (state.keys["KeyA"] || state.keys["ArrowLeft"]) mx -= 1;
  if (state.keys["KeyD"] || state.keys["ArrowRight"]) mx += 1;

  if (mx !== 0 && my !== 0) {
    mx *= 0.7071;
    my *= 0.7071;
  }

  const accel = 0.75;
  player.vx = (player.vx + mx * accel) * 0.86;
  player.vy = (player.vy + my * accel) * 0.86;
  player.x = Math.max(20, Math.min(canvas.width - 20, player.x + player.vx));
  player.y = Math.max(20, Math.min(canvas.height - 20, player.y + player.vy));

  player.angle = Math.atan2(state.mouse.y - player.y, state.mouse.x - player.x);

  if (player.invuln > 0) player.invuln--;
  if (state.shake > 0) state.shake *= 0.88;

  // Firing Laser Bolts
  if (player.fireCooldown > 0) player.fireCooldown--;
  if ((state.mouse.down || state.autoFire) && player.fireCooldown <= 0) {
    const speed = 10.5;
    bullets.push({
      x: player.x + Math.cos(player.angle) * 18,
      y: player.y + Math.sin(player.angle) * 18,
      vx: Math.cos(player.angle) * speed,
      vy: Math.sin(player.angle) * speed,
      radius: 4
    });
    player.fireCooldown = 8;
    playSound("shoot");
  }

  // Update Bullets
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.x += b.vx;
    b.y += b.vy;
    if (b.x < -20 || b.x > canvas.width + 20 || b.y < -20 || b.y > canvas.height + 20) {
      bullets.splice(i, 1);
    }
  }

  // Enemy Spawning
  state.spawnTimer--;
  if (state.spawnTimer <= 0) {
    spawnEnemy();
    state.spawnTimer = Math.max(18, 62 - state.wave * 5);
  }

  // Update Enemies & Collisions
  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];
    const angle = Math.atan2(player.y - e.y, player.x - e.x);

    if (e.type === "phantom") {
      e.phase += 0.1;
      const perp = angle + Math.PI / 2;
      e.x += Math.cos(angle) * e.speed + Math.cos(perp) * Math.sin(e.phase) * 2.2;
      e.y += Math.sin(angle) * e.speed + Math.sin(perp) * Math.sin(e.phase) * 2.2;
    } else {
      e.x += Math.cos(angle) * e.speed;
      e.y += Math.sin(angle) * e.speed;
    }

    // Bullet vs Enemy
    let destroyed = false;
    for (let j = bullets.length - 1; j >= 0; j--) {
      const b = bullets[j];
      if (Math.hypot(e.x - b.x, e.y - b.y) < e.radius + b.radius) {
        bullets.splice(j, 1);
        e.hp--;
        spawnParticles(b.x, b.y, "#00f3ff", 5, 2.5);

        if (e.hp <= 0) {
          destroyed = true;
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
          }

          enemies.splice(i, 1);
          break;
        }
      }
    }
    if (destroyed) continue;

    // Player vs Enemy
    if (player.invuln <= 0 && Math.hypot(e.x - player.x, e.y - player.y) < e.radius + player.radius) {
      player.hp -= 20;
      player.invuln = 45;
      state.combo = 1;
      state.shake = 14;
      playSound("hit");
      spawnParticles(player.x, player.y, "#ff0055", 20, 5);
      enemies.splice(i, 1);

      if (player.hp <= 0) {
        player.hp = 0;
        gameOver();
        return;
      }
    }
  }

  // Data Shards (Magnetized pickup)
  for (let i = shards.length - 1; i >= 0; i--) {
    const s = shards[i];
    s.life--;
    const dist = Math.hypot(player.x - s.x, player.y - s.y);
    if (dist < 130) {
      s.x += ((player.x - s.x) / dist) * 6;
      s.y += ((player.y - s.y) / dist) * 6;
    }
    if (dist < player.radius + 10) {
      state.score += 50 * state.combo;
      state.emp = Math.min(100, state.emp + 12);
      player.hp = Math.min(player.maxHp, player.hp + 2);
      playSound("pickup");
      shards.splice(i, 1);
    } else if (s.life <= 0) {
      shards.splice(i, 1);
    }
  }

  // Particles & Effects
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx;
    p.y += p.vy;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= p.decay;
    if (p.life <= 0) particles.splice(i, 1);
  }

  for (let i = shockwaves.length - 1; i >= 0; i--) {
    const sw = shockwaves[i];
    sw.radius += 14;
    sw.life = 1 - sw.radius / sw.maxRadius;
    if (sw.life <= 0) shockwaves.splice(i, 1);
  }

  for (let i = floatingTexts.length - 1; i >= 0; i--) {
    const ft = floatingTexts[i];
    ft.y -= 0.8;
    ft.life -= 0.025;
    if (ft.life <= 0) floatingTexts.splice(i, 1);
  }

  updateHUD();
}

function draw() {
  ctx.save();

  if (state.running && state.breakTimer > 0) {
  const secs = Math.ceil(state.breakTimer / 60); // Convert frames to seconds (3, 2, 1)
  ctx.font = "bold 16px 'Orbitron', monospace";
  ctx.fillStyle = theme.green;
  ctx.textAlign = "center";
  ctx.fillText(`WAVE ${state.wave} CLEARED // NEXT IN ${secs}...`, canvas.width / 2, 70);
}

  // Screen Shake
  if (state.shake > 0.4) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }

  // Dark trail clear
  ctx.fillStyle = "rgba(3, 4, 10, 0.45)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Arena Grid Lines
  ctx.strokeStyle = "rgba(0, 243, 255, 0.06)";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 40) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 40) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
  }

  // Shockwaves
  shockwaves.forEach((sw) => {
    ctx.beginPath();
    ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(0, 243, 255, ${sw.life})`;
    ctx.lineWidth = 4;
    ctx.stroke();
  });

  // Shards
  shards.forEach((s) => {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(Date.now() * 0.005);
    ctx.fillStyle = "#00ff66";
    ctx.shadowColor = "#00ff66";
    ctx.shadowBlur = 10;
    ctx.fillRect(-4, -4, 8, 8);
    ctx.restore();
  });

  // Bullets
  bullets.forEach((b) => {
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#00f3ff";
    ctx.shadowColor = "#00f3ff";
    ctx.shadowBlur = 12;
    ctx.fill();
  });

  // Enemies
  enemies.forEach((e) => {
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.strokeStyle = e.color;
    ctx.fillStyle = "rgba(5, 5, 12, 0.85)";
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 14;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    if (e.type === "seeker") {
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(e.radius, 0);
      ctx.lineTo(0, e.radius);
      ctx.lineTo(-e.radius, 0);
    } else if (e.type === "sentinel") {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
    } else {
      ctx.rect(-e.radius + 2, -e.radius + 2, (e.radius - 2) * 2, (e.radius - 2) * 2);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });

  // Player Ship
  if (state.running && (player.invuln % 6 < 4)) {
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.rotate(player.angle);
    ctx.strokeStyle = "#00f3ff";
    ctx.fillStyle = "#08121e";
    ctx.shadowColor = "#00f3ff";
    ctx.shadowBlur = 16;
    ctx.lineWidth = 2.5;

    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Particles
  particles.forEach((p) => {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;

  // Floating Texts
  ctx.font = "bold 14px 'Orbitron', monospace";
  ctx.textAlign = "center";
  floatingTexts.forEach((ft) => {
    ctx.globalAlpha = Math.max(0, ft.life);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
  });
  ctx.globalAlpha = 1;

  ctx.restore();
}
// Holds the active canvas colors so the game matches whichever CSS theme is picked
const theme = { primary: "#00f3ff", secondary: "#ff0055", accent: "#fcee0a", green: "#00ff66" };
const themeButtons = document.querySelectorAll(".theme-btn");

function setTheme(name) {
  // 1. Update <html data-theme="..."> so CSS swaps immediately
  document.documentElement.setAttribute("data-theme", name);
  localStorage.setItem("cyberAttackTheme", name);
  themeButtons.forEach((b) => b.classList.toggle("active", b.dataset.theme === name));

  // 2. Read the new CSS variables back into JavaScript for canvas drawing
  const styles = getComputedStyle(document.documentElement);
  theme.primary = styles.getPropertyValue("--cyan").trim();
  theme.secondary = styles.getPropertyValue("--magenta").trim();
  theme.accent = styles.getPropertyValue("--yellow").trim();
  theme.green = styles.getPropertyValue("--green").trim();
}

themeButtons.forEach((btn) => btn.addEventListener("click", () => setTheme(btn.dataset.theme)));
setTheme(localStorage.getItem("cyberAttackTheme") || "cyber");

//Pause 
const overlayPause = document.getElementById("overlay-pause");
const btnPause = document.getElementById("btn-pause");
const btnResume = document.getElementById("btn-resume");

// Add `paused: false` inside your `state` object, then add this function:
function togglePause() {
  if (!state.running) return; // Don't pause on the Start or Game Over screen
  state.paused = !state.paused;
  overlayPause.classList.toggle("hidden", !state.paused);
  btnPause.classList.toggle("active", state.paused);
  btnPause.textContent = state.paused ? "RESUME [P]" : "PAUSE [P]";
}

btnPause.addEventListener("click", togglePause);
btnResume.addEventListener("click", togglePause);
// Inside your window "keydown" listener, add:
if (e.code === "KeyP" || e.code === "Escape") togglePause();

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

const elDashBar = document.getElementById("dash-bar");
let dashTrails = []; // Stores ghost silhouettes during a dash

// Add to `player` inside resetGame():
dashTimer: 0, dashCooldown; 0, dashMaxCooldow; 90, // 90 frames = 1.5s cooldown

function triggerDash() {
  if (!state.running || state.paused || player.dashCooldown > 0) return;

  // Dash in the direction of movement keys, or toward mouse if standing still
  let dx = (state.keys["KeyD"] || state.keys["ArrowRight"] ? 1 : 0) - (state.keys["KeyA"] || state.keys["ArrowLeft"] ? 1 : 0);
  let dy = (state.keys["KeyS"] || state.keys["ArrowDown"] ? 1 : 0) - (state.keys["KeyW"] || state.keys["ArrowUp"] ? 1 : 0);

  if (dx === 0 && dy === 0) {
    dx = Math.cos(player.angle);
    dy = Math.sin(player.angle);
  } else {
    const len = Math.hypot(dx, dy);
    dx /= len; dy /= len; // Normalize diagonal speed so it's not 1.4x faster
  }

  player.vx = dx * 16;
  player.vy = dy * 16;
  player.dashTimer = 11;
  player.dashCooldown = player.dashMaxCooldown;
  player.invuln = Math.max(player.invuln, 14); // Invincible during dash!
}

// Listen for Shift key and Right-Click (button === 2):
// In keydown: if (e.code === "ShiftLeft" || e.code === "ShiftRight") triggerDash();
// On canvas: canvas.addEventListener("contextmenu", (e) => e.preventDefault());
// In canvas mousedown: if (e.button === 2) triggerDash();

let powerups = []; // Pickups dropped by Sentinels/Bosses

// Math helper: calculates shortest distance from point (px,py) to line segment (x1,y1)->(x2,y2)
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

// Inside firing logic in update():
if (isFiring) {
  if (player.weapon === "laser") {
    player.laserActive = true; // Tells draw() to paint the glowing beam
    player.laserTick++;
    if (player.laserTick % 4 === 0) { // Deal 1 damage every 4 frames (15 hits/sec)
      const endX = player.x + Math.cos(player.angle) * 1000;
      const endY = player.y + Math.sin(player.angle) * 1000;
      for (let i = enemies.length - 1; i >= 0; i--) {
        if (distToSegment(enemies[i].x, enemies[i].y, player.x, player.y, endX, endY) < enemies[i].radius + 10) {
          enemies[i].hp--;
          if (enemies[i].hp <= 0) killEnemy(i); // Move your enemy-death code into a reusable killEnemy(i) function!
        }
      }
    }
  } else if (player.fireCooldown <= 0) {
    const angles = player.weapon === "triple"
      ? [player.angle - 0.18, player.angle, player.angle + 0.18]
      : [player.angle];
    angles.forEach((a) => bullets.push({ x: player.x, y: player.y, vx: Math.cos(a) * 11, vy: Math.sin(a) * 11, radius: 4 }));
    player.fireCooldown = 8;
    playSound("shoot");
  }
}

let boss = null;
let enemyBullets = [];

function spawnBoss(waveNum) {
  const maxHp = 45 + waveNum * 12; // Scales harder every 5 waves
  boss = {
    x: canvas.width / 2, y: -50, targetY: 110,
    radius: 38, hp: maxHp, maxHp,
    angle: 0, moveDir: 1, fireTimer: 60, points: 2000 + waveNum * 300
  };
}

// Inside update() when boss exists:
if (boss) {
  boss.angle += 0.025;
  if (boss.y < boss.targetY) boss.y += 2; // Enter arena smoothly
  else {
    boss.x += boss.moveDir * 1.8;
    if (boss.x > canvas.width - 70 || boss.x < 70) boss.moveDir *= -1; // Bounce off walls

    boss.fireTimer--;
    if (boss.fireTimer <= 0) {
      // Fire a 10-bullet radial ring around the boss
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * 2 * k) / 10 + boss.angle;
        enemyBullets.push({ x: boss.x, y: boss.y, vx: Math.cos(a) * 3.8, vy: Math.sin(a) * 3.8, radius: 5 });
      }
      boss.fireTimer = 65;
    }
  }
}

// Initialize ambient loop
resetGame();
loop();