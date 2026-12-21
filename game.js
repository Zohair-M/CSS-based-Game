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
  waveTimer: 0,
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
  state.waveTimer++;
  if (state.waveTimer > 900) { // New wave every ~15 seconds
    state.wave++;
    state.waveTimer = 0;
    addFloatingText(canvas.width / 2, 70, `WAVE ${state.wave} BREACH`, "#fcee0a");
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

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

// Initialize ambient loop
resetGame();
loop();