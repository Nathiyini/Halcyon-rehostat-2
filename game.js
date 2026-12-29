(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // HUD & Controls
  const scoreEl = document.getElementById("scoreVal");
  const highScoreEl = document.getElementById("highScoreVal");
  const comboEl = document.getElementById("comboVal");
  const waveEl = document.getElementById("waveVal");
  const timerEl = document.getElementById("timerVal");
  const stabilityBar = document.getElementById("stabilityBar");
  const healthBar = document.getElementById("healthBar");
  const energyBar = document.getElementById("energyBar");
  const ohmsEl = document.getElementById("ohmsVal");
  const targetEl = document.getElementById("targetVal");
  const slider = document.getElementById("rheostatSlider");
  const dischargeBtn = document.getElementById("dischargeBtn");
  const chargePctEl = document.getElementById("chargePct");
  const pauseBtn = document.getElementById("pauseBtn");
  const restartBtn = document.getElementById("restartBtn");
  const muteBtn = document.getElementById("muteBtn");

  // Overlays & Menu Buttons
  const menuOverlay = document.getElementById("menuOverlay");
  const instructionsOverlay = document.getElementById("instructionsOverlay");
  const statusOverlay = document.getElementById("statusOverlay");
  const statusEyebrow = document.getElementById("statusEyebrow");
  const statusTitle = document.getElementById("statusTitle");
  const statusDesc = document.getElementById("statusDesc");
  const startBtn = document.getElementById("startBtn");
  const howToBtn = document.getElementById("howToBtn");
  const backToMenuBtn = document.getElementById("backToMenuBtn");
  const resumeOrRetryBtn = document.getElementById("resumeOrRetryBtn");
  const restartLevelBtn = document.getElementById("restartLevelBtn");
  const returnMenuBtn = document.getElementById("returnMenuBtn");
  const lvlBtns = document.querySelectorAll(".lvl-btn");

  // Web Audio API synthesizer
  let audioCtx = null;
  let muted = false;

  function ensureAudio() {
    if (!audioCtx && !muted) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
  }

  function playTone(freq, duration = 0.08, type = "sine", gainVal = 0.06) {
    if (muted || !audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(gainVal, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  }

  function playVictoryFanfare() {
    [523, 659, 784, 1046].forEach((freq, i) => {
      setTimeout(() => playTone(freq, 0.22, "triangle", 0.09), i * 95);
    });
  }

  function playGameOverSound() {
    [300, 210, 120].forEach((freq, i) => {
      setTimeout(() => playTone(freq, 0.28, "sawtooth", 0.09), i * 130);
    });
  }

  // Ambient futuristic motes
  const motes = Array.from({ length: 42 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * canvas.height,
    r: 1 + Math.random() * 2,
    vx: -12 - Math.random() * 24,
    alpha: 0.15 + Math.random() * 0.45,
  }));

  // Game state
  const state = {
    mode: "menu", // "menu" | "playing" | "paused" | "levelcomplete" | "gameover"
    level: 1,
    selectedLevel: Number(localStorage.getItem("halcyon_last_level") || 1),
    unlockedLevel: Number(localStorage.getItem("halcyon_unlocked_level") || 1),
    timeLeft: 60,
    score: 0,
    highScore: Number(localStorage.getItem("halcyon_high_score") || 0),
    combo: 1,
    wave: 1,
    stability: 100,
    charge: 0,
    resistance: 50,
    displayResistance: 50,
    bandWidth: 14,
    time: 0,
    spawnTimer: 0,
    orbTimer: 2.5,
    waveProgress: 0,
    wavesPerLevel: 10,
    pulses: [],
    orbs: [],
    walls: [],
    movingPlatforms: [],
    doors: [],
    timedDoors: [],
    movingObstacles: [],
    dynamicHazards: [],
    changingPlatforms: [],
    keyItems: [],
    hiddenWalls: [],
    switches: [],
    energyPuzzles: [],
    secretPassages: [],
    checkpoints: [],
    respawnPoint: { x: 80, y: canvas.height / 2 },
    lives: 3,
    collectedKeys: 0,
    exitPoint: {
      x: canvas.width - 72,
      y: 125,
      radius: 22,
    },
    particles: [],
    popups: [],
    shake: 0,
    flashTimer: 0,
    flashColor: "#38e8ff",
    keys: {
      up: false,
      down: false,
      left: false,
      right: false,
      tuneDown: false,
      tuneUp: false,
    },
    player: {
      x: 240,
      y: canvas.height / 2,
      vx: 0,
      vy: 0,
      radius: 18,
      tilt: 0,
      hp: 100,
      energy: 100,
      invuln: 0,
      shieldTimer: 0,
      shieldCooldown: 0,
      dashCooldown: 0,
      trail: [],
    },
  };

  function showOverlay(which) {
    menuOverlay.classList.toggle("hidden", which !== "menu");
    instructionsOverlay.classList.toggle("hidden", which !== "instructions");
    statusOverlay.classList.toggle("hidden", which !== "status");
  }

  function loadLevel(lvl) {
    state.level = lvl;
    state.timeLeft = lvl === 1 ? 60 : lvl === 2 ? 75 : lvl === 3 ? 90 : lvl === 4 ? 110 : 120;
    state.collectedKeys = 0;
    state.switches = [];
    state.energyPuzzles = [];
    state.secretPassages = [];
    state.timedDoors = [];
    state.movingObstacles = [];
    state.dynamicHazards = [];
    state.changingPlatforms = [];
    state.checkpoints = [];
    state.respawnPoint = { x: 80, y: canvas.height / 2 };
    if (lvl === 1) {
      state.walls = [
        { x: 165, y: 145, w: 22, h: 170 },
        { x: 350, y: 265, w: 180, h: 22 },
        { x: 480, y: 115, w: 22, h: 130 },
        { x: 640, y: 205, w: 22, h: 210 },
      ];
      state.movingPlatforms = [];
      state.doors = [
        { x: 760, y: 95, w: 20, h: 110, requiredKeys: 1, open: false },
      ];
      state.keyItems = [
        { x: 415, y: 175, radius: 12, collected: false },
      ];
      state.hiddenWalls = [
        { x: 165, y: 315, w: 22, h: 120 },
      ];
      state.timedDoors = [
        { x: 280, y: 120, w: 18, h: 120, cycle: 4.0, openDuration: 2.2, phase: 0, open: false },
      ];
      state.movingObstacles = [
        { baseX: 560, baseY: 220, x: 560, y: 220, radius: 13, axis: "y", range: 110, speed: 2.3, phase: 0 },
      ];
      state.checkpoints = [
        { x: 420, y: 390, radius: 18, active: false },
      ];
      state.exitPoint = { x: canvas.width - 72, y: 125, radius: 22 };
    } else if (lvl === 2) {
      // Level 2 with moving platforms, keys, locked doors & hidden path
      state.walls = [
        { x: 150, y: 110, w: 22, h: 140 },
        { x: 680, y: 290, w: 22, h: 170 },
      ];
      state.movingPlatforms = [
        { baseX: 290, baseY: 200, x: 290, y: 200, w: 120, h: 20, axis: "y", range: 95, speed: 1.8, phase: 0 },
        { baseX: 470, baseY: 320, x: 470, y: 320, w: 130, h: 20, axis: "x", range: 85, speed: 2.1, phase: 1.4 },
        { baseX: 560, baseY: 160, x: 560, y: 160, w: 22, h: 120, axis: "y", range: 70, speed: 2.4, phase: 0.7 },
      ];
      state.doors = [
        { x: 760, y: 360, w: 20, h: 120, requiredKeys: 1, open: false },
      ];
      state.keyItems = [
        { x: 350, y: 140, radius: 12, collected: false },
      ];
      state.hiddenWalls = [
        { x: 680, y: 160, w: 22, h: 130 },
      ];
      state.timedDoors = [
        { x: 240, y: 280, w: 18, h: 130, cycle: 3.6, openDuration: 1.8, phase: 1.0, open: false },
      ];
      state.movingObstacles = [
        { baseX: 430, baseY: 160, x: 430, y: 160, radius: 14, axis: "x", range: 120, speed: 2.6, phase: 0.5 },
      ];
      state.checkpoints = [
        { x: 420, y: 420, radius: 18, active: false },
      ];
      state.dynamicHazards = [
        { x: 520, y: 240, w: 90, h: 18, cycle: 4.2, warnStart: 1.8, activeStart: 2.8, phase: 0, state: "idle" },
      ];
      state.changingPlatforms = [
        { x: 250, y: 180, baseW: 90, baseH: 20, w: 90, h: 20, minScale: 0.4, maxScale: 1.4, speed: 2.2, axis: "w" },
      ];
      state.exitPoint = { x: canvas.width - 72, y: canvas.height - 95, radius: 22 };
    } else if (lvl === 3) {
      // Level 3: Switches & Energy Puzzles
      state.walls = [
        { x: 220, y: 120, w: 22, h: 190 },
        { x: 460, y: 230, w: 22, h: 210 },
      ];
      state.movingPlatforms = [
        { baseX: 340, baseY: 170, x: 340, y: 170, w: 20, h: 110, axis: "y", range: 80, speed: 2.0, phase: 0 },
      ];
      state.switches = [
        { x: 140, y: 150, radius: 16, active: false, label: "SW1" },
        { x: 390, y: 410, radius: 16, active: false, label: "T-SW", timed: true, duration: 12.0, timer: 0 },
      ];
      state.secretPassages = [
        { x1: 110, y: 430, x2: 520, y2: 130, radius: 16, cooldown: 0 },
      ];
      state.energyPuzzles = [
        { x: 610, y: 175, radius: 22, targetOhms: 75, band: 10, solved: false },
      ];
      state.doors = [
        { x: 740, y: 100, w: 20, h: 150, requiredKeys: 0, requiresSwitches: true, requiresPuzzle: true, open: false },
      ];
      state.keyItems = [];
      state.hiddenWalls = [
        { x: 460, y: 100, w: 22, h: 130 },
      ];
      state.timedDoors = [
        { x: 300, y: 320, w: 18, h: 120, cycle: 3.5, openDuration: 1.7, phase: 0.5, open: false },
      ];
      state.movingObstacles = [
        { baseX: 540, baseY: 310, x: 540, y: 310, radius: 15, axis: "x", range: 110, speed: 2.8, phase: 0 },
        { baseX: 670, baseY: 260, x: 670, y: 260, radius: 14, axis: "y", range: 110, speed: 2.4, phase: 1.2 },
      ];
      state.checkpoints = [
        { x: 390, y: 160, radius: 18, active: false },
      ];
      state.dynamicHazards = [
        { x: 260, y: 260, w: 110, h: 18, cycle: 3.8, warnStart: 1.5, activeStart: 2.5, phase: 0.6, state: "idle" },
      ];
      state.changingPlatforms = [
        { x: 520, y: 200, baseW: 20, baseH: 100, w: 20, h: 100, minScale: 0.35, maxScale: 1.35, speed: 2.5, axis: "h" },
      ];
      state.exitPoint = { x: canvas.width - 72, y: 160, radius: 22 };
    } else if (lvl === 4) {
      // Level 4: Complex Multi-Stage Puzzle Layout
      state.walls = [
        { x: 180, y: 100, w: 22, h: 160 },
        { x: 180, y: 340, w: 22, h: 140 },
        { x: 380, y: 200, w: 22, h: 200 },
        { x: 580, y: 100, w: 22, h: 160 },
        { x: 580, y: 340, w: 22, h: 140 },
      ];
      state.hiddenWalls = [
        { x: 180, y: 260, w: 22, h: 80 },
        { x: 580, y: 260, w: 22, h: 80 },
      ];
      state.movingPlatforms = [
        { baseX: 280, baseY: 160, x: 280, y: 160, w: 20, h: 110, axis: "y", range: 70, speed: 2.2, phase: 0 },
        { baseX: 480, baseY: 320, x: 480, y: 320, w: 110, h: 20, axis: "x", range: 70, speed: 2.4, phase: 1.0 },
      ];
      state.timedDoors = [
        { x: 380, y: 100, w: 18, h: 100, cycle: 3.4, openDuration: 1.6, phase: 0, open: false },
        { x: 380, y: 400, w: 18, h: 100, cycle: 3.4, openDuration: 1.6, phase: 1.7, open: false },
      ];
      state.movingObstacles = [
        { baseX: 290, baseY: 380, x: 290, y: 380, radius: 14, axis: "x", range: 75, speed: 2.6, phase: 0 },
        { baseX: 680, baseY: 260, x: 680, y: 260, radius: 15, axis: "y", range: 120, speed: 2.7, phase: 0.8 },
      ];
      state.switches = [
        { x: 115, y: 140, radius: 15, active: false, label: "SW1" },
        { x: 290, y: 440, radius: 15, active: false, label: "T-SW", timed: true, duration: 14.0, timer: 0 },
        { x: 490, y: 140, radius: 15, active: false, label: "SW3" },
      ];
      state.secretPassages = [
        { x1: 115, y: 430, x2: 650, y2: 130, radius: 16, cooldown: 0 },
      ];
      state.energyPuzzles = [
        { x: 290, y: 130, radius: 20, targetOhms: 25, band: 10, solved: false },
        { x: 670, y: 410, radius: 20, targetOhms: 85, band: 10, solved: false },
      ];
      state.keyItems = [
        { x: 490, y: 430, radius: 12, collected: false },
      ];
      state.doors = [
        { x: 750, y: 120, w: 20, h: 130, requiredKeys: 1, requiresSwitches: false, requiresPuzzle: false, open: false },
        { x: 750, y: 250, w: 20, h: 150, requiredKeys: 0, requiresSwitches: true, requiresPuzzle: true, open: false },
      ];
      state.dynamicHazards = [
        { x: 230, y: 230, w: 120, h: 18, cycle: 3.5, warnStart: 1.3, activeStart: 2.2, phase: 0, state: "idle" },
        { x: 615, y: 180, w: 18, h: 120, cycle: 3.5, warnStart: 1.3, activeStart: 2.2, phase: 1.7, state: "idle" },
      ];
      state.changingPlatforms = [
        { x: 430, y: 210, baseW: 100, baseH: 20, w: 100, h: 20, minScale: 0.35, maxScale: 1.4, speed: 2.8, axis: "w" },
      ];
      state.exitPoint = { x: canvas.width - 68, y: 260, radius: 22 };
    } else {
      // Level 5: Advanced Puzzle & Hazard Gauntlet
      state.walls = [
        { x: 170, y: 100, w: 22, h: 150 },
        { x: 170, y: 330, w: 22, h: 150 },
        { x: 360, y: 180, w: 22, h: 190 },
        { x: 560, y: 100, w: 22, h: 150 },
        { x: 560, y: 330, w: 22, h: 150 },
      ];
      state.hiddenWalls = [
        { x: 170, y: 250, w: 22, h: 80 },
        { x: 560, y: 250, w: 22, h: 80 },
      ];
      state.movingPlatforms = [
        { baseX: 265, baseY: 160, x: 265, y: 160, w: 20, h: 110, axis: "y", range: 75, speed: 2.5, phase: 0 },
        { baseX: 465, baseY: 320, x: 465, y: 320, w: 110, h: 20, axis: "x", range: 70, speed: 2.7, phase: 1.2 },
      ];
      state.changingPlatforms = [
        { x: 410, y: 170, baseW: 110, baseH: 20, w: 110, h: 20, minScale: 0.35, maxScale: 1.4, speed: 3.0, axis: "w" },
        { x: 640, y: 220, baseW: 20, baseH: 100, w: 20, h: 100, minScale: 0.35, maxScale: 1.35, speed: 2.8, axis: "h" },
      ];
      state.timedDoors = [
        { x: 360, y: 100, w: 18, h: 80, cycle: 3.2, openDuration: 1.5, phase: 0, open: false },
        { x: 360, y: 370, w: 18, h: 110, cycle: 3.2, openDuration: 1.5, phase: 1.6, open: false },
      ];
      state.movingObstacles = [
        { baseX: 270, baseY: 390, x: 270, y: 390, radius: 14, axis: "x", range: 75, speed: 2.9, phase: 0 },
        { baseX: 465, baseY: 230, x: 465, y: 230, radius: 14, axis: "y", range: 95, speed: 2.8, phase: 0.7 },
        { baseX: 690, baseY: 260, x: 690, y: 260, radius: 15, axis: "y", range: 130, speed: 3.0, phase: 1.4 },
      ];
      state.dynamicHazards = [
        { x: 215, y: 250, w: 120, h: 18, cycle: 3.2, warnStart: 1.2, activeStart: 2.0, phase: 0, state: "idle" },
        { x: 605, y: 160, w: 18, h: 130, cycle: 3.2, warnStart: 1.2, activeStart: 2.0, phase: 1.6, state: "idle" },
      ];
      state.switches = [
        { x: 110, y: 140, radius: 15, active: false, label: "SW1" },
        { x: 275, y: 440, radius: 15, active: false, label: "T-SW1", timed: true, duration: 13.0, timer: 0 },
        { x: 470, y: 130, radius: 15, active: false, label: "T-SW2", timed: true, duration: 13.0, timer: 0 },
      ];
      state.energyPuzzles = [
        { x: 270, y: 130, radius: 20, targetOhms: 15, band: 9, solved: false },
        { x: 650, y: 410, radius: 20, targetOhms: 90, band: 9, solved: false },
      ];
      state.keyItems = [
        { x: 110, y: 430, radius: 12, collected: false },
        { x: 470, y: 430, radius: 12, collected: false },
      ];
      state.secretPassages = [
        { x1: 110, y1: 290, x2: 470, y2: 290, radius: 15, cooldown: 0 },
        { x1: 275, y1: 290, x2: 650, y2: 130, radius: 15, cooldown: 0 },
      ];
      state.checkpoints = [
        { x: 390, y: 260, radius: 18, active: false },
      ];
      state.doors = [
        { x: 755, y: 120, w: 20, h: 130, requiredKeys: 2, requiresSwitches: false, requiresPuzzle: false, open: false },
        { x: 755, y: 250, w: 20, h: 150, requiredKeys: 0, requiresSwitches: true, requiresPuzzle: true, open: false },
      ];
      state.exitPoint = { x: canvas.width - 65, y: 260, radius: 22 };
    }
  }

  function updateLevelButtons() {
    lvlBtns.forEach((btn) => {
      const lvl = Number(btn.dataset.lvl);
      const unlocked = lvl <= state.unlockedLevel;
      btn.disabled = !unlocked;
      btn.textContent = unlocked ? `LVL 0${lvl}` : `LVL 0${lvl} 🔒`;
      btn.classList.toggle("active", lvl === state.selectedLevel);
    });
  }

  function resetGame(startLvl = state.selectedLevel) {
    state.mode = "playing";
    state.score = 0;
    state.combo = 1;
    state.wave = 1;
    state.stability = 100;
    state.lives = 3;
    state.charge = 0;
    state.resistance = 50;
    state.displayResistance = 50;
    state.spawnTimer = 0.6;
    state.orbTimer = 2.0;
    state.waveProgress = 0;
    state.pulses = [];
    state.orbs = [];
    state.particles = [];
    state.popups = [];
    state.shake = 0;
    state.flashTimer = 0;
    loadLevel(startLvl);
    state.player.x = 240;
    state.player.y = canvas.height / 2;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.tilt = 0;
    state.player.hp = 100;
    state.player.energy = 100;
    state.player.invuln = 0;
    state.player.shieldTimer = 0;
    state.player.shieldCooldown = 0;
    state.player.dashCooldown = 0;
    state.player.trail = [];
    slider.value = 50;
    pauseBtn.textContent = "⏸";
    showOverlay("none");
    updateHUD();
  }

  function spawnPulse() {
    const margin = 12;
    const target = Math.floor(margin + Math.random() * (100 - margin * 2));
    const speed = 150 + state.wave * 18;
    state.pulses.push({
      x: 40,
      y: canvas.height / 2,
      target,
      band: Math.max(7, state.bandWidth - Math.floor(state.wave * 0.6)),
      speed,
      resolved: false,
      radius: 16,
    });
  }

  function spawnOrb() {
    const isQuantum = Math.random() < 0.25;
    state.orbs.push({
      x: 110 + Math.random() * (canvas.width - 300),
      y: 120 + Math.random() * (canvas.height - 200),
      radius: isQuantum ? 14 : 11,
      life: 7.5,
      bobOffset: Math.random() * Math.PI * 2,
      type: isQuantum ? "quantum" : "energy",
    });
  }

  function spawnPopup(x, y, text, color = "#38e8ff") {
    state.popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9 });
  }

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 170;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.35 + Math.random() * 0.45,
        maxLife: 0.8,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function activateShield() {
    if (state.mode !== "playing") return;
    const p = state.player;
    if (p.shieldCooldown <= 0 && p.shieldTimer <= 0) {
      if (p.energy < 30) {
        spawnPopup(p.x, p.y - 16, "LOW ENERGY", "#ffb84d");
        return;
      }
      p.energy -= 30;
      p.shieldTimer = 3.0;
      p.shieldCooldown = 8.0;
      spawnParticles(p.x, p.y, "#34f5a8", 14);
      spawnPopup(p.x, p.y - 16, "SHIELD ON", "#34f5a8");
      playTone(580, 0.16, "sine", 0.08);
    }
  }

  function activateDash() {
    if (state.mode !== "playing") return;
    const p = state.player;
    if (p.dashCooldown <= 0) {
      if (p.energy < 20) {
        spawnPopup(p.x, p.y - 16, "LOW ENERGY", "#ffb84d");
        return;
      }
      p.energy -= 20;
      let dx = (state.keys.right ? 1 : 0) - (state.keys.left ? 1 : 0);
      let dy = (state.keys.down ? 1 : 0) - (state.keys.up ? 1 : 0);
      if (dx === 0 && dy === 0) dx = 1;
      const len = Math.hypot(dx, dy) || 1;
      p.vx = (dx / len) * 680;
      p.vy = (dy / len) * 680;
      p.invuln = Math.max(p.invuln, 0.25);
      p.dashCooldown = 2.5;
      spawnParticles(p.x, p.y, "#38e8ff", 12);
      playTone(720, 0.1, "triangle", 0.07);
    }
  }

  function triggerDischarge() {
    if (state.mode !== "playing" || state.charge < 100) return;
    state.charge = 0;
    state.stability = Math.min(100, state.stability + 20);
    state.flashTimer = 0.35;
    state.flashColor = "#ffb84d";
    state.shake = 9;
    playTone(520, 0.25, "triangle", 0.12);
    playTone(780, 0.3, "sine", 0.08);

    for (const p of state.pulses) {
      if (!p.resolved) {
        p.resolved = true;
        state.score += 150 * state.combo;
        spawnParticles(p.x, p.y, "#ffb84d", 18);
      }
    }
    state.pulses = [];
    updateHUD();
  }

  function updateHUD() {
    if (state.score > state.highScore) {
      state.highScore = Math.floor(state.score);
      localStorage.setItem("halcyon_high_score", String(state.highScore));
    }
    scoreEl.textContent = String(Math.floor(state.score)).padStart(5, "0");
    highScoreEl.textContent = String(Math.floor(state.highScore)).padStart(5, "0");
    comboEl.textContent = `x${state.combo}`;
    waveEl.textContent = String(state.wave).padStart(2, "0");
    timerEl.textContent = `${Math.ceil(state.timeLeft)}s`;
    timerEl.style.color = state.timeLeft <= 15 ? "#ff4d6d" : "";
    stabilityBar.style.width = `${Math.max(0, state.stability)}%`;
    stabilityBar.classList.toggle("low", state.stability < 35);
    healthBar.style.width = `${Math.max(0, state.player.hp)}%`;
    healthBar.classList.toggle("low", state.player.hp < 35);
    energyBar.style.width = `${Math.max(0, state.player.energy)}%`;
    energyBar.classList.toggle("low", state.player.energy < 25);
    ohmsEl.textContent = `${Math.round(state.resistance)} Ω`;

    const nextPulse = state.pulses.find((p) => !p.resolved);
    targetEl.textContent = nextPulse ? `${nextPulse.target} Ω` : "-- Ω";

    const pct = Math.floor(state.charge);
    chargePctEl.textContent = `${pct}%`;
    dischargeBtn.disabled = pct < 100;
    dischargeBtn.classList.toggle("ready", pct >= 100);
  }

  function triggerLevelComplete() {
    state.mode = "levelcomplete";
    const timeBonus = Math.ceil(state.timeLeft) * 10;
    state.score += timeBonus;
    if (state.level + 1 > state.unlockedLevel) {
      state.unlockedLevel = Math.min(5, state.level + 1);
      localStorage.setItem("halcyon_unlocked_level", String(state.unlockedLevel));
      updateLevelButtons();
    }
    updateHUD();
    playVictoryFanfare();
    if (state.level >= 5) {
      statusEyebrow.textContent = "ALL SECTORS STABILIZED";
      statusTitle.textContent = "HALCYON VICTORY";
      statusDesc.innerHTML = `Time Bonus: <strong>+${timeBonus}</strong> &bull; Final Score: <strong>${Math.floor(state.score)}</strong> &bull; Best: <strong>${state.highScore}</strong>`;
      resumeOrRetryBtn.textContent = "PLAY AGAIN";
    } else {
      statusEyebrow.textContent = `SECTOR LVL ${String(state.level).padStart(2, "0")} CLEARED`;
      statusTitle.textContent = "LEVEL COMPLETE";
      statusDesc.innerHTML = `Time Bonus: <strong>+${timeBonus}</strong> &bull; Total Score: <strong>${Math.floor(state.score)}</strong> &bull; Best: <strong>${state.highScore}</strong>`;
      resumeOrRetryBtn.textContent = "NEXT LEVEL";
    }
    showOverlay("status");
  }

  function triggerGameOver(title = "CORE DESTABILIZED") {
    state.mode = "gameover";
    playGameOverSound();
    statusEyebrow.textContent = "SYSTEM ALERT";
    statusTitle.textContent = title;
    statusDesc.innerHTML = `Final Score: <strong>${Math.floor(state.score)}</strong> &bull; Best: <strong>${state.highScore}</strong> &bull; Level <strong>${state.level}</strong>`;
    resumeOrRetryBtn.textContent = "REBOOT CORE";
    showOverlay("status");
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      pauseBtn.textContent = "▶";
      statusEyebrow.textContent = "SIMULATION PAUSED";
      statusTitle.textContent = "CORE STANDBY";
      statusDesc.textContent = "Take a breather or adjust your strategy before resuming.";
      resumeOrRetryBtn.textContent = "RESUME";
      showOverlay("status");
    } else if (state.mode === "paused") {
      state.mode = "playing";
      pauseBtn.textContent = "⏸";
      showOverlay("none");
    }
  }

  function update(dt) {
    state.time += dt;

    // Ambient motes always animate for a living background
    for (const m of motes) {
      m.x += m.vx * dt;
      if (m.x < -10) {
        m.x = canvas.width + 10;
        m.y = Math.random() * canvas.height;
      }
    }

    // Smooth needle interpolation
    state.displayResistance += (state.resistance - state.displayResistance) * Math.min(1, dt * 16);

    if (state.mode !== "playing") return;

    state.timeLeft = Math.max(0, state.timeLeft - dt);
    if (state.timeLeft <= 0) {
      updateHUD();
      triggerGameOver("TIME EXPIRED");
      return;
    }

    // Tune Rheostat with Q / E
    const tuneSpeed = 68;
    if (state.keys.tuneDown) {
      state.resistance = Math.max(0, state.resistance - tuneSpeed * dt);
      slider.value = Math.round(state.resistance);
    }
    if (state.keys.tuneUp) {
      state.resistance = Math.min(100, state.resistance + tuneSpeed * dt);
      slider.value = Math.round(state.resistance);
    }

    // Player Drone smooth physics
    const p = state.player;
    const accel = 1350;
    const friction = 0.86;
    if (state.keys.left) p.vx -= accel * dt;
    if (state.keys.right) p.vx += accel * dt;
    if (state.keys.up) p.vy -= accel * dt;
    if (state.keys.down) p.vy += accel * dt;

    p.vx *= Math.pow(friction, dt * 60);
    p.vy *= Math.pow(friction, dt * 60);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Clamp player inside chamber
    p.x = Math.max(40, Math.min(canvas.width - 55, p.x));
    p.y = Math.max(105, Math.min(canvas.height - 36, p.y));

    // Update moving platforms
    for (const mp of state.movingPlatforms) {
      const offset = Math.sin(state.time * mp.speed + mp.phase) * mp.range;
      if (mp.axis === "x") mp.x = mp.baseX + offset;
      else mp.y = mp.baseY + offset;
    }

    // Collect Keys & unlock Doors
    for (const keyItem of state.keyItems) {
      if (!keyItem.collected && Math.hypot(p.x - keyItem.x, p.y - keyItem.y) < p.radius + keyItem.radius + 4) {
        keyItem.collected = true;
        state.collectedKeys += 1;
        state.score += 200 * state.combo;
        spawnParticles(keyItem.x, keyItem.y, "#ffd700", 16);
        playTone(880, 0.14, "triangle", 0.09);
      }
    }

    // Activate Checkpoints
    for (const cp of state.checkpoints) {
      if (!cp.active && Math.hypot(p.x - cp.x, p.y - cp.y) < p.radius + cp.radius) {
        cp.active = true;
        state.respawnPoint = { x: cp.x, y: cp.y };
        spawnParticles(cp.x, cp.y, "#38e8ff", 16);
        spawnPopup(cp.x, cp.y - 14, "CHECKPOINT", "#38e8ff");
        playTone(660, 0.14, "sine", 0.08);
      }
    }

    // Secret Passages (linked warp conduits)
    for (const sp of state.secretPassages) {
      if (sp.cooldown > 0) sp.cooldown = Math.max(0, sp.cooldown - dt);
      if (sp.cooldown <= 0) {
        if (Math.hypot(p.x - sp.x1, p.y - sp.y1) < p.radius + sp.radius) {
          p.x = sp.x2;
          p.y = sp.y2;
          sp.cooldown = 1.2;
          spawnParticles(p.x, p.y, "#c084fc", 18);
          spawnPopup(p.x, p.y - 14, "SECRET WARP", "#c084fc");
          playTone(760, 0.14, "sine", 0.08);
        } else if (Math.hypot(p.x - sp.x2, p.y - sp.y2) < p.radius + sp.radius) {
          p.x = sp.x1;
          p.y = sp.y1;
          sp.cooldown = 1.2;
          spawnParticles(p.x, p.y, "#c084fc", 18);
          spawnPopup(p.x, p.y - 14, "SECRET WARP", "#c084fc");
          playTone(760, 0.14, "sine", 0.08);
        }
      }
    }

    // Activate Switches (including timed switches)
    for (const sw of state.switches) {
      if (sw.timed && sw.active) {
        sw.timer -= dt;
        if (sw.timer <= 0) {
          sw.active = false;
          sw.timer = 0;
        }
      }
      if (!sw.active && Math.hypot(p.x - sw.x, p.y - sw.y) < p.radius + sw.radius) {
        sw.active = true;
        if (sw.timed) sw.timer = sw.duration;
        state.score += 150 * state.combo;
        spawnParticles(sw.x, sw.y, "#34f5a8", 14);
        spawnPopup(sw.x, sw.y - 12, `${sw.label} ON`, "#34f5a8");
        playTone(620, 0.12, "triangle", 0.08);
      }
    }

    // Solve Energy Puzzles (drone near node + Rheostat tuned to targetOhms)
    for (const pz of state.energyPuzzles) {
      if (!pz.solved && Math.hypot(p.x - pz.x, p.y - pz.y) < p.radius + pz.radius + 8) {
        if (Math.abs(state.resistance - pz.targetOhms) <= pz.band) {
          pz.solved = true;
          const pts = 400 * state.combo;
          state.score += pts;
          spawnParticles(pz.x, pz.y, "#38e8ff", 22);
          spawnPopup(pz.x, pz.y - 14, `+${pts} SOLVED`, "#38e8ff");
          playTone(820, 0.2, "sine", 0.1);
        }
      }
    }

    const allSwitchesOn = state.switches.every((s) => s.active);
    const allPuzzlesSolved = state.energyPuzzles.every((pz) => pz.solved);

    for (const door of state.doors) {
      const keysOk = state.collectedKeys >= (door.requiredKeys || 0);
      const swOk = !door.requiresSwitches || allSwitchesOn;
      const pzOk = !door.requiresPuzzle || allPuzzlesSolved;
      if (!door.open && keysOk && swOk && pzOk) {
        door.open = true;
        spawnParticles(door.x + door.w / 2, door.y + door.h / 2, "#34f5a8", 18);
        playTone(540, 0.18, "sine", 0.09);
      }
    }

    // Update ability timers & passive energy regen
    p.energy = Math.min(100, p.energy + 4 * dt);
    if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.shieldCooldown > 0) p.shieldCooldown = Math.max(0, p.shieldCooldown - dt);
    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);

    // Update timed doors
    for (const td of state.timedDoors) {
      const t = (state.time + td.phase) % td.cycle;
      td.open = t < td.openDuration;
    }

    // Update changing platforms (dynamic size oscillation)
    for (const cp of state.changingPlatforms) {
      const t = (Math.sin(state.time * cp.speed) + 1) / 2;
      const scale = cp.minScale + t * (cp.maxScale - cp.minScale);
      if (cp.axis === "w") cp.w = cp.baseW * scale;
      else cp.h = cp.baseH * scale;
    }

    // Update dynamic hazards (idle -> warn -> active)
    for (const hz of state.dynamicHazards) {
      const t = (state.time + hz.phase) % hz.cycle;
      if (t >= hz.activeStart) hz.state = "active";
      else if (t >= hz.warnStart) hz.state = "warn";
      else hz.state = "idle";

      if (hz.state === "active" && p.invuln <= 0 && p.shieldTimer <= 0) {
        const cx = Math.max(hz.x, Math.min(p.x, hz.x + hz.w));
        const cy = Math.max(hz.y, Math.min(p.y, hz.y + hz.h));
        if (Math.hypot(p.x - cx, p.y - cy) < p.radius) {
          p.hp = Math.max(0, p.hp - 20);
          p.invuln = 0.75;
          state.shake = 8;
          state.flashTimer = 0.2;
          state.flashColor = "#ff4d6d";
          spawnParticles(p.x, p.y, "#ff4d6d", 14);
          spawnPopup(p.x, p.y - 14, "-20 HP", "#ff4d6d");
          playTone(150, 0.16, "sawtooth", 0.09);
        }
      }
    }

    // Update moving obstacles & check player collision
    for (const ob of state.movingObstacles) {
      const offset = Math.sin(state.time * ob.speed + ob.phase) * ob.range;
      if (ob.axis === "x") ob.x = ob.baseX + offset;
      else ob.y = ob.baseY + offset;

      if (p.invuln <= 0 && p.shieldTimer <= 0 && Math.hypot(p.x - ob.x, p.y - ob.y) < p.radius + ob.radius) {
        p.hp = Math.max(0, p.hp - 20);
        p.invuln = 0.75;
        state.shake = 8;
        state.flashTimer = 0.2;
        state.flashColor = "#ff4d6d";
        spawnParticles(p.x, p.y, "#ff4d6d", 14);
        spawnPopup(p.x, p.y - 14, "-20 HP", "#ff4d6d");
        playTone(150, 0.16, "sawtooth", 0.09);
      }
    }

    // Wall, Moving Platform, Timed Door & Locked Door collision detection (Circle vs AABB)
    if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

    const activeDoors = state.doors.filter((d) => !d.open);
    const activeTimedDoors = state.timedDoors.filter((td) => !td.open);
    const colliders = [
      ...state.walls.map((w) => ({ ...w, hazardous: false })),
      ...state.movingPlatforms.map((m) => ({ ...m, hazardous: true })),
      ...state.changingPlatforms.map((cp) => ({ ...cp, hazardous: false })),
      ...activeDoors.map((d) => ({ ...d, hazardous: true })),
      ...activeTimedDoors.map((td) => ({ ...td, hazardous: true })),
    ];
    for (const wall of colliders) {
      const closestX = Math.max(wall.x, Math.min(p.x, wall.x + wall.w));
      const closestY = Math.max(wall.y, Math.min(p.y, wall.y + wall.h));
      const dx = p.x - closestX;
      const dy = p.y - closestY;
      const distSq = dx * dx + dy * dy;
      if (distSq < p.radius * p.radius) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = p.radius - dist;
        p.x += (dx / dist) * overlap;
        p.y += (dy / dist) * overlap;
        if (Math.abs(dx) > Math.abs(dy)) p.vx *= -0.35;
        else p.vy *= -0.35;

        if (wall.hazardous && p.invuln <= 0 && p.shieldTimer <= 0) {
          p.hp = Math.max(0, p.hp - 20);
          p.invuln = 0.75;
          state.shake = 8;
          state.flashTimer = 0.2;
          state.flashColor = "#ff4d6d";
          spawnParticles(p.x, p.y, "#ff4d6d", 14);
          spawnPopup(p.x, p.y - 14, "-20 HP", "#ff4d6d");
          playTone(150, 0.16, "sawtooth", 0.09);
        }
      }
    }

    // Exit Point check
    const ex = state.exitPoint;
    if (Math.hypot(p.x - ex.x, p.y - ex.y) < p.radius + ex.radius) {
      const allKeys = state.collectedKeys >= state.keyItems.length;
      const allSw = state.switches.every((s) => s.active);
      const allPz = state.energyPuzzles.every((pz) => pz.solved);
      if (state.level === 5 && (!allKeys || !allSw || !allPz)) {
        spawnPopup(ex.x - 40, ex.y - 20, "COMPLETE OBJECTIVES!", "#ffb84d");
      } else {
        state.score += 300 * state.combo;
        state.stability = Math.min(100, state.stability + 15);
        state.wave += 1;
        state.waveProgress = 0;
        state.flashTimer = 0.25;
        state.flashColor = "#34f5a8";
        spawnParticles(ex.x, ex.y, "#34f5a8", 22);
        triggerLevelComplete();
        return;
      }
    }

    p.tilt += (p.vx * 0.0012 - p.tilt) * Math.min(1, dt * 12);

    p.trail.push({ x: p.x, y: p.y, life: 0.25 });
    for (const t of p.trail) t.life -= dt;
    p.trail = p.trail.filter((t) => t.life > 0);

    // Spawn & collect Energy Orbs
    state.orbTimer -= dt;
    if (state.orbTimer <= 0 && state.orbs.length < 3) {
      spawnOrb();
      state.orbTimer = 3.2 + Math.random() * 2.0;
    }

    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const orb = state.orbs[i];
      orb.life -= dt;
      const dist = Math.hypot(p.x - orb.x, p.y - orb.y);
      if (dist < p.radius + orb.radius + 4) {
        if (orb.type === "quantum") {
          const pts = 250 * state.combo;
          state.score += pts;
          state.charge = Math.min(100, state.charge + 30);
          state.stability = Math.min(100, state.stability + 5);
          p.energy = Math.min(100, p.energy + 50);
          spawnParticles(orb.x, orb.y, "#f472b6", 18);
          spawnPopup(orb.x, orb.y - 10, `+${pts} QUANTUM`, "#f472b6");
          playTone(880, 0.14, "triangle", 0.08);
        } else {
          const pts = 75 * state.combo;
          state.score += pts;
          state.charge = Math.min(100, state.charge + 14);
          p.energy = Math.min(100, p.energy + 25);
          spawnParticles(orb.x, orb.y, "#38e8ff", 12);
          spawnPopup(orb.x, orb.y - 10, `+${pts} +25E`, "#38e8ff");
          playTone(680, 0.09, "sine", 0.07);
        }
        state.orbs.splice(i, 1);
      } else if (orb.life <= 0) {
        state.orbs.splice(i, 1);
      }
    }

    // Spawn & update Halcyon Pulses
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPulse();
      state.spawnTimer = Math.max(0.75, 2.0 - state.wave * 0.11);
    }

    const coreX = canvas.width - 125;
    const coreY = canvas.height / 2;

    for (const pulse of state.pulses) {
      if (pulse.resolved) continue;
      pulse.x += pulse.speed * dt;

      if (pulse.x >= coreX - 24) {
        pulse.resolved = true;
        const diff = Math.abs(state.resistance - pulse.target);
        if (diff <= pulse.band) {
          const accuracyBonus = Math.round((1 - diff / pulse.band) * 50);
          state.score += (100 + accuracyBonus) * state.combo;
          state.combo = Math.min(12, state.combo + 1);
          state.stability = Math.min(100, state.stability + 2.5);
          state.charge = Math.min(100, state.charge + 18);
          state.flashTimer = 0.18;
          state.flashColor = "#34f5a8";
          spawnParticles(coreX, coreY, "#34f5a8", 16);
          playTone(360 + state.combo * 35, 0.12, "sine", 0.08);
        } else {
          state.combo = 1;
          state.stability -= 16;
          state.flashTimer = 0.25;
          state.flashColor = "#ff4d6d";
          state.shake = 7;
          spawnParticles(coreX, coreY, "#ff4d6d", 20);
          playTone(130, 0.18, "sawtooth", 0.09);
        }

        state.waveProgress += 1;
        if (state.waveProgress >= state.wavesPerLevel) {
          state.waveProgress = 0;
          state.wave += 1;
          playTone(620, 0.2, "triangle", 0.09);
        }
      }
    }

    state.pulses = state.pulses.filter((pulse) => !pulse.resolved);

    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);

    for (const pop of state.popups) {
      pop.y -= 28 * dt;
      pop.life -= dt;
    }
    state.popups = state.popups.filter((pop) => pop.life > 0);

    if (state.flashTimer > 0) state.flashTimer -= dt;
    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 28);

    if (p.hp <= 0) {
      if (state.lives > 1) {
        state.lives -= 1;
        p.hp = 100;
        p.x = state.respawnPoint.x;
        p.y = state.respawnPoint.y;
        p.vx = 0;
        p.vy = 0;
        p.invuln = 1.5;
        spawnParticles(p.x, p.y, "#38e8ff", 20);
        spawnPopup(p.x, p.y - 16, `RESPAWN (${state.lives} LEFT)`, "#38e8ff");
        playTone(480, 0.18, "triangle", 0.09);
      } else {
        state.lives = 0;
        updateHUD();
        triggerGameOver("DRONE DESTROYED");
        return;
      }
    }

    if (state.stability <= 0) {
      state.stability = 0;
      updateHUD();
      triggerGameOver("CORE DESTABILIZED");
      return;
    }

    updateHUD();
  }

  function drawEnvironment() {
    // Parallax cyber-grid
    ctx.strokeStyle = "rgba(56, 232, 255, 0.045)";
    ctx.lineWidth = 1;
    const step = 44;
    const offset = (state.time * 18) % step;
    for (let x = -offset; x < canvas.width; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, canvas.height);
      ctx.stroke();
    }
    for (let y = 0; y < canvas.height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvas.width, y);
      ctx.stroke();
    }

    // Ambient data motes
    for (const m of motes) {
      ctx.fillStyle = `rgba(56, 232, 255, ${m.alpha})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Futuristic conduit pillars
    ctx.fillStyle = "rgba(14, 24, 36, 0.7)";
    ctx.strokeStyle = "rgba(56, 232, 255, 0.14)";
    ctx.lineWidth = 1;
    for (const px of [180, 420, 660]) {
      ctx.fillRect(px - 10, 0, 20, 45);
      ctx.strokeRect(px - 10, 0, 20, 45);
      ctx.fillRect(px - 10, canvas.height - 32, 20, 32);
      ctx.strokeRect(px - 10, canvas.height - 32, 20, 32);
    }
  }

  function drawPlayer() {
    const p = state.player;
    if (p.invuln > 0 && Math.floor(state.time * 16) % 2 === 0) return;
    const bob = Math.sin(state.time * 5) * 3;

    // Thruster trail
    for (const t of p.trail) {
      const alpha = (t.life / 0.25) * 0.35;
      ctx.fillStyle = `rgba(56, 232, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(t.x, t.y, 7 * (t.life / 0.25), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.translate(p.x, p.y + bob);
    ctx.rotate(p.tilt);

    // Outer energy ring
    ctx.strokeStyle = "rgba(56, 232, 255, 0.55)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 4, 0, Math.PI * 2);
    ctx.stroke();

    // Active Energy Shield bubble
    if (p.shieldTimer > 0) {
      ctx.save();
      ctx.strokeStyle = "#34f5a8";
      ctx.fillStyle = "rgba(52, 245, 168, 0.14)";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#34f5a8";
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius + 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Drone chassis
    ctx.shadowColor = "#38e8ff";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#102033";
    ctx.strokeStyle = "#38e8ff";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(0, -15);
    ctx.lineTo(16, 4);
    ctx.lineTo(0, 14);
    ctx.lineTo(-16, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing visor core
    ctx.fillStyle = "#34f5a8";
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function draw() {
    ctx.save();
    if (state.shake > 0) {
      const sx = (Math.random() - 0.5) * state.shake;
      const sy = (Math.random() - 0.5) * state.shake;
      ctx.translate(sx, sy);
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawEnvironment();

    const midY = canvas.height / 2;
    const coreX = canvas.width - 125;

    // Main conduit line
    ctx.strokeStyle = "#1b2e42";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(30, midY);
    ctx.lineTo(coreX, midY);
    ctx.stroke();

    // Animated oscilloscope wave
    ctx.strokeStyle = "rgba(56, 232, 255, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 30; x <= coreX; x += 6) {
      const amp = 6 + (100 - state.displayResistance) * 0.14;
      const freq = 0.02 + state.displayResistance * 0.0005;
      const y = midY + Math.sin(x * freq - state.time * 7) * amp;
      if (x === 30) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Rheostat Resistance Gauge
    const gaugeX = 90;
    const gaugeY = 58;
    const gaugeW = canvas.width - 280;
    const gaugeH = 18;

    ctx.fillStyle = "#0e1722";
    ctx.strokeStyle = "#23384f";
    ctx.lineWidth = 1.5;
    ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);
    ctx.strokeRect(gaugeX, gaugeY, gaugeW, gaugeH);

    const nextPulse = state.pulses.find((p) => !p.resolved);
    if (nextPulse) {
      const bandLeft = ((nextPulse.target - nextPulse.band) / 100) * gaugeW;
      const bandRight = ((nextPulse.target + nextPulse.band) / 100) * gaugeW;
      const bx = gaugeX + Math.max(0, bandLeft);
      const bw = Math.min(gaugeW, bandRight) - Math.max(0, bandLeft);

      ctx.fillStyle = "rgba(52, 245, 168, 0.28)";
      ctx.fillRect(bx, gaugeY, bw, gaugeH);
      ctx.strokeStyle = "#34f5a8";
      ctx.strokeRect(bx, gaugeY, bw, gaugeH);
    }

    const needleX = gaugeX + (state.displayResistance / 100) * gaugeW;
    ctx.fillStyle = "#38e8ff";
    ctx.fillRect(needleX - 3, gaugeY - 5, 6, gaugeH + 10);

    // Draw Walls
    for (const wall of state.walls) {
      ctx.save();
      ctx.fillStyle = "rgba(15, 28, 43, 0.92)";
      ctx.strokeStyle = "#38e8ff";
      ctx.lineWidth = 1.8;
      ctx.shadowColor = "rgba(56, 232, 255, 0.35)";
      ctx.shadowBlur = 10;
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
      ctx.restore();
    }

    // Draw Moving Platforms
    for (const mp of state.movingPlatforms) {
      ctx.save();
      ctx.fillStyle = "rgba(38, 24, 14, 0.92)";
      ctx.strokeStyle = "#ffb84d";
      ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(255, 184, 77, 0.45)";
      ctx.shadowBlur = 12;
      ctx.fillRect(mp.x, mp.y, mp.w, mp.h);
      ctx.strokeRect(mp.x, mp.y, mp.w, mp.h);
      ctx.restore();
    }

    // Draw Hidden Paths (fade when player approaches)
    for (const hw of state.hiddenWalls) {
      const cx = hw.x + hw.w / 2;
      const cy = hw.y + hw.h / 2;
      const dist = Math.hypot(state.player.x - cx, state.player.y - cy);
      const alpha = dist < 95 ? 0.18 : 0.85;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(15, 28, 43, 0.92)";
      ctx.strokeStyle = dist < 95 ? "#34f5a8" : "#38e8ff";
      ctx.lineWidth = 1.8;
      ctx.setLineDash(dist < 95 ? [5, 5] : []);
      ctx.fillRect(hw.x, hw.y, hw.w, hw.h);
      ctx.strokeRect(hw.x, hw.y, hw.w, hw.h);
      ctx.restore();
    }

    // Draw Changing Platforms
    for (const cp of state.changingPlatforms) {
      ctx.save();
      ctx.fillStyle = "rgba(56, 232, 255, 0.18)";
      ctx.strokeStyle = "#38e8ff";
      ctx.lineWidth = 2;
      ctx.shadowColor = "rgba(56, 232, 255, 0.45)";
      ctx.shadowBlur = 12;
      ctx.fillRect(cp.x, cp.y, cp.w, cp.h);
      ctx.strokeRect(cp.x, cp.y, cp.w, cp.h);
      ctx.restore();
    }

    // Draw Dynamic Hazards
    for (const hz of state.dynamicHazards) {
      if (hz.state === "idle") continue;
      ctx.save();
      if (hz.state === "warn") {
        ctx.strokeStyle = "#ffb84d";
        ctx.lineWidth = 1.8;
        ctx.setLineDash([5, 5]);
        ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
      } else {
        ctx.fillStyle = "rgba(255, 77, 109, 0.55)";
        ctx.strokeStyle = "#ff4d6d";
        ctx.lineWidth = 2.5;
        ctx.shadowColor = "#ff4d6d";
        ctx.shadowBlur = 18;
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
        ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
      }
      ctx.restore();
    }

    // Draw Timed Doors
    for (const td of state.timedDoors) {
      ctx.save();
      if (td.open) {
        ctx.globalAlpha = 0.18;
        ctx.strokeStyle = "#34f5a8";
        ctx.setLineDash([4, 6]);
        ctx.strokeRect(td.x, td.y, td.w, td.h);
      } else {
        ctx.fillStyle = "rgba(255, 184, 77, 0.25)";
        ctx.strokeStyle = "#ffb84d";
        ctx.lineWidth = 2.2;
        ctx.shadowColor = "#ffb84d";
        ctx.shadowBlur = 12;
        ctx.fillRect(td.x, td.y, td.w, td.h);
        ctx.strokeRect(td.x, td.y, td.w, td.h);
      }
      ctx.restore();
    }

    // Draw Moving Obstacles (Plasma Hazards)
    for (const ob of state.movingObstacles) {
      ctx.save();
      ctx.translate(ob.x, ob.y);
      ctx.rotate(state.time * 4);
      ctx.shadowColor = "#ff4d6d";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ff4d6d";
      ctx.beginPath();
      ctx.arc(0, 0, ob.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#ffd0d8";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-ob.radius, 0);
      ctx.lineTo(ob.radius, 0);
      ctx.moveTo(0, -ob.radius);
      ctx.lineTo(0, ob.radius);
      ctx.stroke();
      ctx.restore();
    }

    // Draw Locked Doors
    for (const door of state.doors) {
      if (door.open) continue;
      ctx.save();
      ctx.fillStyle = "rgba(255, 77, 109, 0.22)";
      ctx.strokeStyle = "#ff4d6d";
      ctx.lineWidth = 2.5;
      ctx.shadowColor = "#ff4d6d";
      ctx.shadowBlur = 14;
      ctx.fillRect(door.x, door.y, door.w, door.h);
      ctx.strokeRect(door.x, door.y, door.w, door.h);
      ctx.fillStyle = "#ff4d6d";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText("🔒", door.x + door.w / 2, door.y + door.h / 2 + 4);
      ctx.restore();
    }

    // Draw Keys
    for (const keyItem of state.keyItems) {
      if (keyItem.collected) continue;
      const ky = keyItem.y + Math.sin(state.time * 4.5) * 4;
      ctx.save();
      ctx.shadowColor = "#ffd700";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ffd700";
      ctx.beginPath();
      ctx.arc(keyItem.x, ky, keyItem.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1a1000";
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("K", keyItem.x, ky + 1);
      ctx.restore();
    }

    // Draw Secret Passages
    for (const sp of state.secretPassages) {
      for (const [px, py] of [[sp.x1, sp.y1], [sp.x2, sp.y2]]) {
        ctx.save();
        ctx.shadowColor = "#c084fc";
        ctx.shadowBlur = 16;
        ctx.strokeStyle = "#c084fc";
        ctx.lineWidth = 2.2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(px, py, sp.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = "rgba(192, 132, 252, 0.16)";
        ctx.fill();
        ctx.fillStyle = "#c084fc";
        ctx.font = "bold 8px ui-monospace, monospace";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("WARP", px, py);
        ctx.restore();
      }
    }

    // Draw Switches
    for (const sw of state.switches) {
      const swColor = sw.active ? "#34f5a8" : "#ffb84d";
      ctx.save();
      ctx.shadowColor = swColor;
      ctx.shadowBlur = 14;
      ctx.strokeStyle = swColor;
      ctx.lineWidth = 2.5;
      ctx.fillStyle = sw.active ? "rgba(52, 245, 168, 0.22)" : "rgba(255, 184, 77, 0.12)";
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = swColor;
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(sw.timed && sw.active ? `${Math.ceil(sw.timer)}s` : sw.label, sw.x, sw.y);
      ctx.restore();
    }

    // Draw Energy Puzzles
    for (const pz of state.energyPuzzles) {
      const pzColor = pz.solved ? "#34f5a8" : "#38e8ff";
      ctx.save();
      ctx.shadowColor = pzColor;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = pzColor;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(pz.solved ? [] : [6, 4]);
      ctx.beginPath();
      ctx.arc(pz.x, pz.y, pz.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = pz.solved ? "rgba(52, 245, 168, 0.2)" : "rgba(56, 232, 255, 0.1)";
      ctx.fill();
      ctx.fillStyle = pzColor;
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pz.solved ? "OK" : `${pz.targetOhms}Ω`, pz.x, pz.y);
      ctx.restore();
    }

    // Draw Checkpoints
    for (const cp of state.checkpoints) {
      const cpColor = cp.active ? "#34f5a8" : "#38e8ff";
      ctx.save();
      ctx.strokeStyle = cpColor;
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(cp.x, cp.y, cp.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = cp.active ? "rgba(52, 245, 168, 0.2)" : "rgba(56, 232, 255, 0.08)";
      ctx.fill();
      ctx.fillStyle = cpColor;
      ctx.font = "bold 9px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(cp.active ? "SAVED" : "CP", cp.x, cp.y);
      ctx.restore();
    }

    // Dark lighting / atmospheric vignette with radial light around Player Drone
    if (state.mode === "playing" || state.mode === "paused") {
      const p = state.player;
      const lightGrad = ctx.createRadialGradient(p.x, p.y, 45, p.x, p.y, 340);
      lightGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
      lightGrad.addColorStop(0.55, "rgba(2, 5, 10, 0.38)");
      lightGrad.addColorStop(1, "rgba(2, 4, 8, 0.82)");
      ctx.fillStyle = lightGrad;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // Level indicator badge on canvas
    ctx.fillStyle = "rgba(56, 232, 255, 0.75)";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.textAlign = "left";
    ctx.fillText(`SECTOR LVL ${String(state.level).padStart(2, "0")}  |  LIVES: ${state.lives}`, 20, 28);

    // Level 5 Multi-Objective Checklist
    if (state.level === 5 && (state.mode === "playing" || state.mode === "paused")) {
      const keysDone = state.collectedKeys >= state.keyItems.length;
      const swCount = state.switches.filter((s) => s.active).length;
      const swDone = swCount >= state.switches.length;
      const pzCount = state.energyPuzzles.filter((pz) => pz.solved).length;
      const pzDone = pzCount >= state.energyPuzzles.length;

      const items = [
        { label: `KEYS (${state.collectedKeys}/${state.keyItems.length})`, done: keysDone },
        { label: `SWITCHES (${swCount}/${state.switches.length})`, done: swDone },
        { label: `PUZZLES (${pzCount}/${state.energyPuzzles.length})`, done: pzDone },
      ];
      ctx.save();
      ctx.fillStyle = "rgba(8, 15, 24, 0.82)";
      ctx.strokeStyle = "rgba(56, 232, 255, 0.35)";
      ctx.lineWidth = 1;
      ctx.fillRect(canvas.width - 185, 14, 170, 68);
      ctx.strokeRect(canvas.width - 185, 14, 170, 68);
      ctx.font = "bold 10px ui-monospace, monospace";
      ctx.textAlign = "left";
      items.forEach((it, idx) => {
        ctx.fillStyle = it.done ? "#34f5a8" : "#dce8f5";
        ctx.fillText(`${it.done ? "[✓]" : "[ ]"} ${it.label}`, canvas.width - 175, 32 + idx * 18);
      });
      ctx.restore();
    }

    // Abilities indicator
    const shText = state.player.shieldTimer > 0
      ? `SHIELD: ${state.player.shieldTimer.toFixed(1)}s`
      : state.player.shieldCooldown > 0
        ? `SHIELD: ${Math.ceil(state.player.shieldCooldown)}s`
        : "[F] SHIELD: READY";
    const dashText = state.player.dashCooldown > 0
      ? `DASH: ${state.player.dashCooldown.toFixed(1)}s`
      : "[SHIFT] DASH: READY";
    ctx.fillStyle = state.player.shieldTimer > 0 ? "#34f5a8" : "rgba(220, 232, 245, 0.75)";
    ctx.font = "bold 11px ui-monospace, monospace";
    ctx.fillText(`${shText}   |   ${dashText}`, 20, canvas.height - 14);

    // Draw Exit Point with radial glow halo
    const ex = state.exitPoint;
    const grad = ctx.createRadialGradient(ex.x, ex.y, 4, ex.x, ex.y, ex.radius * 2.2);
    grad.addColorStop(0, "rgba(52, 245, 168, 0.35)");
    grad.addColorStop(1, "rgba(52, 245, 168, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(ex.x, ex.y, ex.radius * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(ex.x, ex.y);
    ctx.rotate(-state.time * 1.4);
    ctx.shadowColor = "#34f5a8";
    ctx.shadowBlur = 20;
    ctx.strokeStyle = "#34f5a8";
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, ex.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(52, 245, 168, 0.18)";
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#34f5a8";
    ctx.font = "bold 10px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("EXIT", ex.x, ex.y + 3);

    // Draw Energy Orbs & Quantum Cores
    for (const orb of state.orbs) {
      const oy = orb.y + Math.sin(state.time * 4 + orb.bobOffset) * 4;
      const isQuantum = orb.type === "quantum";
      const orbColor = isQuantum ? "#f472b6" : "#38e8ff";
      ctx.save();
      ctx.shadowColor = orbColor;
      ctx.shadowBlur = isQuantum ? 22 : 16;
      ctx.fillStyle = orbColor;
      ctx.beginPath();
      ctx.arc(orb.x, oy, orb.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(orb.x, oy, isQuantum ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Draw incoming pulses
    for (const p of state.pulses) {
      const inBand = Math.abs(state.resistance - p.target) <= p.band;
      const color = inBand ? "#34f5a8" : "#ffb84d";

      ctx.save();
      ctx.shadowColor = color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = "#041018";
      ctx.font = "bold 11px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`${p.target}Ω`, p.x, p.y);
    }

    // Draw Halcyon Core with rotating rings
    ctx.save();
    const coreRadius = 46 + Math.sin(state.time * 4) * 2.5;
    const coreColor =
      state.flashTimer > 0
        ? state.flashColor
        : state.stability < 35
          ? "#ff4d6d"
          : "#38e8ff";

    ctx.translate(coreX, midY);
    ctx.rotate(state.time * 0.6);
    ctx.strokeStyle = "rgba(56, 232, 255, 0.25)";
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, coreRadius + 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = coreColor;
    ctx.shadowBlur = 28;
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(coreX, midY, coreRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(13, 24, 36, 0.9)";
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#dce8f5";
    ctx.font = "bold 12px ui-monospace, monospace";
    ctx.textAlign = "center";
    ctx.fillText("CORE", coreX, midY - 6);
    ctx.fillStyle = "#38e8ff";
    ctx.fillText(`${Math.round(state.stability)}%`, coreX, midY + 12);

    // Draw Player Drone
    if (state.mode === "playing" || state.mode === "paused") {
      drawPlayer();
    }

    // Draw particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw floating score popups
    for (const pop of state.popups) {
      ctx.globalAlpha = Math.max(0, pop.life / pop.maxLife);
      ctx.fillStyle = pop.color;
      ctx.font = "bold 12px ui-monospace, monospace";
      ctx.textAlign = "center";
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Event Listeners
  slider.addEventListener("input", (e) => {
    state.resistance = Number(e.target.value);
    updateHUD();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = true;
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") state.keys.up = true;
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") state.keys.down = true;
    if (e.key === "q" || e.key === "Q") state.keys.tuneDown = true;
    if (e.key === "e" || e.key === "E") state.keys.tuneUp = true;
    if (e.key === "f" || e.key === "F") activateShield();
    if (e.key === "Shift") activateDash();
    if (e.code === "Space") {
      e.preventDefault();
      triggerDischarge();
    }
    if (e.key === "Escape" && (state.mode === "playing" || state.mode === "paused")) {
      togglePause();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = false;
    if (e.key === "ArrowUp" || e.key === "w" || e.key === "W") state.keys.up = false;
    if (e.key === "ArrowDown" || e.key === "s" || e.key === "S") state.keys.down = false;
    if (e.key === "q" || e.key === "Q") state.keys.tuneDown = false;
    if (e.key === "e" || e.key === "E") state.keys.tuneUp = false;
  });

  dischargeBtn.addEventListener("click", triggerDischarge);

  startBtn.addEventListener("click", () => {
    ensureAudio();
    resetGame();
  });

  howToBtn.addEventListener("click", () => showOverlay("instructions"));
  backToMenuBtn.addEventListener("click", () => showOverlay("menu"));

  resumeOrRetryBtn.addEventListener("click", () => {
    ensureAudio();
    if (state.mode === "paused") {
      togglePause();
    } else if (state.mode === "levelcomplete") {
      if (state.level >= 5) {
        resetGame(1);
      } else {
        state.mode = "playing";
        loadLevel(state.level + 1);
        state.player.x = 80;
        state.player.y = canvas.height / 2;
        state.player.vx = 0;
        state.player.vy = 0;
        state.pulses = [];
        showOverlay("none");
        updateHUD();
      }
    } else {
      resetGame();
    }
  });

  returnMenuBtn.addEventListener("click", () => {
    state.mode = "menu";
    showOverlay("menu");
  });

  pauseBtn.addEventListener("click", togglePause);

  restartBtn.addEventListener("click", () => {
    if (state.mode === "menu") return;
    ensureAudio();
    resetGame(state.level);
  });

  restartLevelBtn.addEventListener("click", () => {
    ensureAudio();
    resetGame(state.level);
  });

  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  lvlBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const lvl = Number(btn.dataset.lvl);
      if (lvl <= state.unlockedLevel) {
        state.selectedLevel = lvl;
        localStorage.setItem("halcyon_last_level", String(lvl));
        updateLevelButtons();
      }
    });
  });

  showOverlay("menu");
  updateLevelButtons();
  updateHUD();
  requestAnimationFrame(loop);
})();
