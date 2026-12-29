(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  // UI elements
  const scoreEl = document.getElementById("scoreVal");
  const comboEl = document.getElementById("comboVal");
  const waveEl = document.getElementById("waveVal");
  const stabilityBar = document.getElementById("stabilityBar");
  const ohmsEl = document.getElementById("ohmsVal");
  const targetEl = document.getElementById("targetVal");
  const slider = document.getElementById("rheostatSlider");
  const dischargeBtn = document.getElementById("dischargeBtn");
  const chargePctEl = document.getElementById("chargePct");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayDesc = document.getElementById("overlayDesc");
  const startBtn = document.getElementById("startBtn");
  const pauseBtn = document.getElementById("pauseBtn");
  const muteBtn = document.getElementById("muteBtn");

  // Audio synthesizer (Web Audio API)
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

  // Game state
  const state = {
    running: false,
    paused: false,
    score: 0,
    combo: 1,
    wave: 1,
    stability: 100,
    charge: 0,
    resistance: 50,
    targetResistance: 50,
    bandWidth: 14,
    time: 0,
    spawnTimer: 0,
    waveProgress: 0,
    wavesPerLevel: 10,
    pulses: [],
    particles: [],
    keys: { left: false, right: false },
    flashTimer: 0,
    flashColor: "#38e8ff",
  };

  function resetGame() {
    state.running = true;
    state.paused = false;
    state.score = 0;
    state.combo = 1;
    state.wave = 1;
    state.stability = 100;
    state.charge = 0;
    state.resistance = 50;
    state.targetResistance = 50;
    state.bandWidth = 14;
    state.time = 0;
    state.spawnTimer = 0.6;
    state.waveProgress = 0;
    state.pulses = [];
    state.particles = [];
    state.flashTimer = 0;
    slider.value = 50;
    pauseBtn.textContent = "⏸";
    overlay.classList.add("hidden");
    updateHUD();
  }

  function spawnPulse() {
    const margin = 12;
    const target = Math.floor(margin + Math.random() * (100 - margin * 2));
    const speed = 155 + state.wave * 18;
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

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 160;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        life: 0.4 + Math.random() * 0.4,
        maxLife: 0.8,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  function triggerDischarge() {
    if (!state.running || state.paused || state.charge < 100) return;
    state.charge = 0;
    state.stability = Math.min(100, state.stability + 20);
    state.flashTimer = 0.35;
    state.flashColor = "#ffb84d";
    playTone(520, 0.25, "triangle", 0.12);
    playTone(780, 0.3, "sine", 0.08);

    // Clear all active pulses with bonus points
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
    scoreEl.textContent = String(Math.floor(state.score)).padStart(5, "0");
    comboEl.textContent = `x${state.combo}`;
    waveEl.textContent = String(state.wave).padStart(2, "0");
    stabilityBar.style.width = `${Math.max(0, state.stability)}%`;
    stabilityBar.classList.toggle("low", state.stability < 35);
    ohmsEl.textContent = `${Math.round(state.resistance)} Ω`;

    const nextPulse = state.pulses.find((p) => !p.resolved);
    targetEl.textContent = nextPulse ? `${nextPulse.target} Ω` : "-- Ω";

    const pct = Math.floor(state.charge);
    chargePctEl.textContent = `${pct}%`;
    dischargeBtn.disabled = pct < 100;
    dischargeBtn.classList.toggle("ready", pct >= 100);
  }

  function gameOver() {
    state.running = false;
    playTone(140, 0.4, "sawtooth", 0.1);
    overlayTitle.textContent = "CORE DESTABILIZED";
    overlayDesc.innerHTML = `Final Score: <strong>${Math.floor(state.score)}</strong> &bull; Reached Wave <strong>${state.wave}</strong>`;
    startBtn.textContent = "REBOOT CORE";
    overlay.classList.remove("hidden");
  }

  function update(dt) {
    if (!state.running || state.paused) return;
    state.time += dt;

    // Keyboard resistance control
    const keySpeed = 68;
    if (state.keys.left) {
      state.resistance = Math.max(0, state.resistance - keySpeed * dt);
      slider.value = Math.round(state.resistance);
    }
    if (state.keys.right) {
      state.resistance = Math.min(100, state.resistance + keySpeed * dt);
      slider.value = Math.round(state.resistance);
    }

    // Spawn pulses
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnPulse();
      state.spawnTimer = Math.max(0.75, 2.0 - state.wave * 0.11);
    }

    const coreX = canvas.width - 130;
    const coreY = canvas.height / 2;

    // Update pulses
    for (const p of state.pulses) {
      if (p.resolved) continue;
      p.x += p.speed * dt;

      if (p.x >= coreX - 24) {
        p.resolved = true;
        const diff = Math.abs(state.resistance - p.target);
        if (diff <= p.band) {
          // Harmonized!
          const accuracyBonus = Math.round((1 - diff / p.band) * 50);
          state.score += (100 + accuracyBonus) * state.combo;
          state.combo = Math.min(12, state.combo + 1);
          state.stability = Math.min(100, state.stability + 2.5);
          state.charge = Math.min(100, state.charge + 18);
          state.flashTimer = 0.18;
          state.flashColor = "#34f5a8";
          spawnParticles(coreX, coreY, "#34f5a8", 16);
          playTone(360 + state.combo * 35, 0.12, "sine", 0.08);
        } else {
          // Mismatch!
          state.combo = 1;
          state.stability -= 16;
          state.flashTimer = 0.25;
          state.flashColor = "#ff4d6d";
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

    state.pulses = state.pulses.filter((p) => !p.resolved);

    // Update particles
    for (const pt of state.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.life -= dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);

    if (state.flashTimer > 0) state.flashTimer -= dt;

    if (state.stability <= 0) {
      state.stability = 0;
      updateHUD();
      gameOver();
      return;
    }

    updateHUD();
  }

  function drawGrid() {
    ctx.strokeStyle = "rgba(56, 232, 255, 0.05)";
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = 0; x < canvas.width; x += step) {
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
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawGrid();

    const midY = canvas.height / 2;
    const coreX = canvas.width - 130;

    // Main conduit line
    ctx.strokeStyle = "#1b2e42";
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(30, midY);
    ctx.lineTo(coreX, midY);
    ctx.stroke();

    // Animated oscilloscope wave along conduit
    ctx.strokeStyle = "rgba(56, 232, 255, 0.35)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 30; x <= coreX; x += 6) {
      const amp = 6 + (100 - state.resistance) * 0.14;
      const freq = 0.02 + state.resistance * 0.0005;
      const y = midY + Math.sin(x * freq - state.time * 7) * amp;
      if (x === 30) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Rheostat Resistance Gauge (bottom-left / center-left)
    const gaugeX = 90;
    const gaugeY = 70;
    const gaugeW = canvas.width - 280;
    const gaugeH = 18;

    ctx.fillStyle = "#0e1722";
    ctx.strokeStyle = "#23384f";
    ctx.lineWidth = 1.5;
    ctx.fillRect(gaugeX, gaugeY, gaugeW, gaugeH);
    ctx.strokeRect(gaugeX, gaugeY, gaugeW, gaugeH);

    // Draw target Halcyon Band for the nearest pulse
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

    // Current Rheostat needle
    const needleX = gaugeX + (state.resistance / 100) * gaugeW;
    ctx.fillStyle = "#38e8ff";
    ctx.fillRect(needleX - 3, gaugeY - 5, 6, gaugeH + 10);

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

    // Draw Halcyon Core
    ctx.save();
    const coreRadius = 46 + Math.sin(state.time * 4) * 2.5;
    const coreColor =
      state.flashTimer > 0
        ? state.flashColor
        : state.stability < 35
          ? "#ff4d6d"
          : "#38e8ff";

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

    // Draw particles
    for (const pt of state.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  }

  // Event listeners
  slider.addEventListener("input", (e) => {
    state.resistance = Number(e.target.value);
    updateHUD();
  });

  window.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = true;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = true;
    if (e.code === "Space") {
      e.preventDefault();
      triggerDischarge();
    }
  });

  window.addEventListener("keyup", (e) => {
    if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") state.keys.left = false;
    if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") state.keys.right = false;
  });

  dischargeBtn.addEventListener("click", triggerDischarge);

  startBtn.addEventListener("click", () => {
    ensureAudio();
    resetGame();
  });

  pauseBtn.addEventListener("click", () => {
    if (!state.running) return;
    state.paused = !state.paused;
    pauseBtn.textContent = state.paused ? "▶" : "⏸";
  });

  muteBtn.addEventListener("click", () => {
    muted = !muted;
    muteBtn.textContent = muted ? "🔇" : "🔊";
  });

  updateHUD();
  requestAnimationFrame(loop);
})();
