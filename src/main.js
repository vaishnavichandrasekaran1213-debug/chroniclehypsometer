const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");

const game = {
  width: 1280, height: 720, elapsed: 0, lastFrameTime: 0, running: false,
  screen: "menu", selectedButton: 0, hoverButton: -1, level: 1,
  settings: { sound: true, candlelight: true },
  instrument: { heat: 54, pressure: 760, calibrated: false, recorded: false, selected: "barometer", lastMeasurement: "No measurement taken", boilProgress: 0, boiling: false, bubbles: 0 },
  rhythm: { phase: 0, score: 0, streak: 0, activations: 0, feedback: "Strike when the marker enters the gold zone", feedbackTimer: 0, flash: 0 },
  elevation: { targets: [0.22, 0.48, 0.74], targetIndex: 0, indicator: 0.12, inputSide: 0, targetSides: [0, 0, 0], completed: 0, complete: false, feedback: "Align the marker with Target 1", feedbackTimer: 0 },
  environment: {
    selectedShaft: 0,
    draftActive: false,
    lanterns: [true, false, false],
    shafts: [
      { name: "North Shaft", altitude: 120, points: [0.2, 0.45, 0.7], color: "#a72f24" },
      { name: "Archive Shaft", altitude: 260, points: [0.3, 0.58, 0.82], color: "#426b55" },
      { name: "Bell Tower", altitude: 410, points: [0.16, 0.38, 0.68], color: "#7a4b26" },
    ],
  },
  conveyors: {
    selectedLane: 0,
    transfers: 0,
    cargoReady: false,
    lastTransfer: "No measurement in transit",
    reversalFlash: 0,
    lanes: [
      { direction: 1, speed: 0.16, offset: 0, active: true },
      { direction: -1, speed: 0.11, offset: 0.5, active: true },
    ],
  },
  ink: { progress: 0, pulse: 0, warningTimer: 0 },
  audio: { context: null, master: null, musicStarted: false, lastBoilSound: 0, lastInkSound: 0 },
  paperCanvas: null,
  transition: { lastScreen: "menu", fade: 0 },
  tutorial: { component: false, rhythm: false, boil: false, elevation: false, measurement: false, conveyor: false, complete: false },
  levelComplete: false,
};

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  game.width = Math.max(1, Math.floor(bounds.width));
  game.height = Math.max(1, Math.floor(bounds.height));
  canvas.width = Math.floor(game.width * pixelRatio);
  canvas.height = Math.floor(game.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function ensureAudio() {
  if (!game.settings.sound) return null;
  if (!game.audio.context) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    game.audio.context = new AudioContext();
    game.audio.master = game.audio.context.createGain();
    game.audio.master.gain.value = 0.18;
    game.audio.master.connect(game.audio.context.destination);
  }
  if (game.audio.context.state === "suspended") game.audio.context.resume();
  return game.audio.context;
}

function playTone(frequency, duration = 0.12, type = "sine", volume = 0.08, delay = 0) {
  const audioContext = ensureAudio();
  if (!audioContext) return;
  const now = audioContext.currentTime + delay;
  const oscillator = audioContext.createOscillator();
  const gain = audioContext.createGain();
  oscillator.type = type; oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.0001, now); gain.gain.exponentialRampToValueAtTime(volume, now + 0.015); gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  oscillator.connect(gain); gain.connect(game.audio.master); oscillator.start(now); oscillator.stop(now + duration + 0.02);
}

function startMusic() {
  const audioContext = ensureAudio();
  if (!audioContext || game.audio.musicStarted) return;
  const drone = audioContext.createOscillator(); const harmony = audioContext.createOscillator(); const musicGain = audioContext.createGain();
  drone.type = "sine"; harmony.type = "triangle"; drone.frequency.value = 110; harmony.frequency.value = 164.81; musicGain.gain.value = 0.035;
  drone.connect(musicGain); harmony.connect(musicGain); musicGain.connect(game.audio.master); drone.start(); harmony.start();
  game.audio.musicStarted = true;
}

function playActivationSound(success = true) {
  playTone(success ? 520 : 150, success ? 0.16 : 0.22, success ? "triangle" : "sawtooth", success ? 0.1 : 0.06);
  if (success) playTone(780, 0.12, "sine", 0.06, 0.06);
}

function playTransitionSound() { playTone(230, 0.18, "sine", 0.05); playTone(460, 0.16, "triangle", 0.04, 0.08); }

function drawParchment() {
  const { width, height } = game;
  if (!game.paperCanvas || game.paperCanvas.width !== width || game.paperCanvas.height !== height) {
    game.paperCanvas = document.createElement("canvas");
    game.paperCanvas.width = width; game.paperCanvas.height = height;
    const paperContext = game.paperCanvas.getContext("2d");
    const paper = paperContext.createRadialGradient(width * 0.45, height * 0.35, 0, width * 0.5, height * 0.5, width * 0.8);
    paper.addColorStop(0, "#f3d994"); paper.addColorStop(0.56, "#d6af64"); paper.addColorStop(1, "#8a5b32");
    paperContext.fillStyle = paper; paperContext.fillRect(0, 0, width, height);
    paperContext.globalAlpha = 0.13;
    for (let index = 0; index < 420; index += 1) {
      const x = (index * 83) % width; const y = (index * 47) % height; const size = 1 + ((index * 13) % 4);
      paperContext.fillStyle = index % 3 === 0 ? "#5f3822" : "#fff1b6"; paperContext.fillRect(x, y, size, size * 0.6);
    }
    paperContext.globalAlpha = 1;
  }
  context.drawImage(game.paperCanvas, 0, 0);
}

function drawLeaf(x, y, rotation) {
  context.save(); context.translate(x, y); context.rotate(rotation); context.beginPath();
  context.moveTo(0, 0); context.quadraticCurveTo(7, -8, 14, 0); context.quadraticCurveTo(7, 8, 0, 0);
  context.fill(); context.restore();
}

function drawCorner(x, y, directionX, directionY) {
  context.save(); context.translate(x, y); context.scale(directionX, directionY); context.strokeStyle = "#4c281b"; context.lineWidth = 3;
  context.beginPath(); context.moveTo(0, 42); context.bezierCurveTo(3, 14, 14, 3, 42, 0); context.stroke();
  context.beginPath(); context.arc(15, 15, 8, 0, Math.PI * 2); context.stroke(); context.restore();
}

function drawDecorativeBorder() {
  const { width, height } = game; const inset = Math.max(18, Math.min(width, height) * 0.035); const inner = inset + 13;
  context.strokeStyle = "#4c281b"; context.lineWidth = 3; context.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  context.strokeStyle = "#b77b32"; context.lineWidth = 2; context.strokeRect(inner, inner, width - inner * 2, height - inner * 2);
  context.fillStyle = "#63331d";
  for (let x = inner + 12; x < width - inner - 10; x += 24) { drawLeaf(x, inner - 5, 0); drawLeaf(x, height - inner + 5, Math.PI); }
  for (let y = inner + 16; y < height - inner - 10; y += 24) { drawLeaf(inner - 5, y, -Math.PI / 2); drawLeaf(width - inner + 5, y, Math.PI / 2); }
  drawCorner(inset + 1, inset + 1, 1, 1); drawCorner(width - inset - 1, inset + 1, -1, 1);
  drawCorner(inset + 1, height - inset - 1, 1, -1); drawCorner(width - inset - 1, height - inset - 1, -1, -1);
}

function drawAntiqueIllustrations() {
  const { width, height } = game; const ink = "#6a3821";
  context.save(); context.strokeStyle = ink; context.fillStyle = "rgba(106, 56, 33, 0.09)"; context.lineWidth = 2;
  context.beginPath(); context.arc(width * 0.13, height * 0.46, 42, 0, Math.PI * 2); context.fill(); context.stroke();
  context.beginPath(); context.moveTo(width * 0.1, height * 0.48); context.lineTo(width * 0.13, height * 0.4); context.lineTo(width * 0.17, height * 0.48);
  context.moveTo(width * 0.105, height * 0.48); context.lineTo(width * 0.14, height * 0.43); context.lineTo(width * 0.16, height * 0.48); context.stroke();
  const roseX = width * 0.87; const roseY = height * 0.48;
  context.beginPath(); context.arc(roseX, roseY, 42, 0, Math.PI * 2); context.stroke();
  for (let spoke = 0; spoke < 8; spoke += 1) { const angle = spoke * Math.PI / 4; context.beginPath(); context.moveTo(roseX, roseY); context.lineTo(roseX + Math.cos(angle) * 33, roseY + Math.sin(angle) * 33); context.stroke(); }
  context.fillStyle = ink; context.font = "bold 13px Georgia, serif"; context.textAlign = "center"; context.fillText("N", roseX, roseY - 49);
  context.fillStyle = "#a72f24"; context.font = "bold 58px Georgia, serif"; context.fillText("C", width * 0.29, height * 0.69);
  context.strokeStyle = ink; context.beginPath(); context.moveTo(width * 0.22, height * 0.72); context.bezierCurveTo(width * 0.2, height * 0.63, width * 0.25, height * 0.6, width * 0.22, height * 0.53); context.stroke();
  context.restore();
}

function drawCandlelight() {
  if (!game.settings.candlelight) return;
  const { width, height, elapsed } = game; const flicker = Math.sin(elapsed * 9) * 0.04 + Math.sin(elapsed * 17) * 0.025;
  const sources = [{ x: width * 0.2, y: height * 0.18, radius: height * (0.48 + flicker) }, { x: width * 0.8, y: height * 0.82, radius: height * (0.42 - flicker) }];
  context.save(); context.globalCompositeOperation = "multiply";
  const shade = context.createRadialGradient(width / 2, height / 2, height * 0.15, width / 2, height / 2, width * 0.75);
  shade.addColorStop(0, "rgba(255, 244, 177, 0)"); shade.addColorStop(1, "rgba(47, 20, 10, 0.52)"); context.fillStyle = shade; context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "screen";
  for (const source of sources) { const glow = context.createRadialGradient(source.x, source.y, 0, source.x, source.y, source.radius); glow.addColorStop(0, "rgba(255, 218, 112, 0.16)"); glow.addColorStop(0.35, "rgba(244, 142, 50, 0.07)"); glow.addColorStop(1, "rgba(244, 142, 50, 0)"); context.fillStyle = glow; context.fillRect(0, 0, width, height); }
  context.restore();
}

function drawBaseScene() { context.clearRect(0, 0, game.width, game.height); drawParchment(); drawAntiqueIllustrations(); drawDecorativeBorder(); drawCandlelight(); }

function drawText(text, x, y, font, color = "#512719") { context.fillStyle = color; context.font = font; context.textAlign = "center"; context.fillText(text, x, y); }

function rhythmTargetBounds() {
  const center = game.level === 2 ? 0.5 + Math.sin(game.elapsed * 1.35) * 0.16 : 0.5;
  const halfWidth = game.level === 2 ? Math.max(0.035, 0.075 - game.ink.progress * 0.0004) : Math.max(0.055, 0.1 - game.ink.progress * 0.00045);
  return { start: center - halfWidth, end: center + halfWidth, center };
}

function drawMarginaliaInk() {
  if (game.screen !== "play" || game.ink.progress <= 0) return;
  const { width, height, elapsed, ink } = game;
  const intensity = ink.progress / 100;
  context.save();
  context.globalCompositeOperation = "multiply";
  context.fillStyle = `rgba(42, 25, 37, ${0.04 + intensity * 0.2})`;
  context.beginPath(); context.ellipse(width * 0.08, height * (0.28 + Math.sin(elapsed * 0.2) * 0.03), width * (0.08 + intensity * 0.04), height * 0.22, -0.12, 0, Math.PI * 2); context.fill();
  context.beginPath(); context.ellipse(width * 0.92, height * (0.68 + Math.cos(elapsed * 0.24) * 0.03), width * (0.07 + intensity * 0.05), height * 0.25, 0.15, 0, Math.PI * 2); context.fill();
  for (let mark = 0; mark < 4; mark += 1) {
    const y = height * (0.3 + mark * 0.14);
    context.fillRect(width * (0.05 + intensity * 0.025), y, width * (0.025 + intensity * 0.04), 3 + intensity * 8);
    context.fillRect(width * (0.925 - intensity * 0.025), y + 12, width * (0.025 + intensity * 0.04), 3 + intensity * 8);
  }
  if (intensity > 0.45) {
    context.strokeStyle = `rgba(42, 25, 37, ${intensity * 0.28})`; context.lineWidth = 2 + intensity * 3;
    context.beginPath(); context.moveTo(width * 0.34, height * 0.31); context.bezierCurveTo(width * 0.42, height * 0.36, width * 0.37, height * 0.47, width * 0.43, height * 0.55); context.stroke();
    context.beginPath(); context.moveTo(width * 0.69, height * 0.37); context.bezierCurveTo(width * 0.64, height * 0.45, width * 0.7, height * 0.52, width * 0.66, height * 0.62); context.stroke();
  }
  context.restore();
  const warning = intensity > 0.8 ? "INK CRITICAL" : intensity > 0.5 ? "INK SPREADING" : "MARGINALIA INK";
  drawText(`${warning}  ${Math.round(ink.progress)}%`, width * 0.14, height * 0.16, "bold 11px Georgia, serif", intensity > 0.8 ? "#a72f24" : "#63331d");
}

function drawTutorialRoom() {
  const { width, height, tutorial } = game;
  context.save();
  context.strokeStyle = "rgba(99, 51, 29, 0.25)"; context.lineWidth = 2;
  context.beginPath(); context.moveTo(width * 0.1, height * 0.76); context.lineTo(width * 0.9, height * 0.76); context.stroke();
  context.beginPath(); context.moveTo(width * 0.1, height * 0.76); context.lineTo(width * 0.2, height * 0.84); context.lineTo(width * 0.8, height * 0.84); context.lineTo(width * 0.9, height * 0.76); context.stroke();
  drawText("TUTORIAL ROOM  •  THE SCRIBE'S FIRST MEASUREMENT", width / 2, height * 0.19, "bold 12px Georgia, serif", "#63331d");
  const checklist = [
    ["Select an instrument", tutorial.component],
    ["Strike the rhythm", tutorial.rhythm],
    ["Boil the tubes", tutorial.boil],
    ["Measure elevations", tutorial.elevation],
    ["Record the reading", tutorial.measurement],
    ["Deliver by conveyor", tutorial.conveyor],
  ];
  const completed = checklist.filter(([, done]) => done).length;
  const panelX = width * 0.72; const panelY = height * 0.68; const panelWidth = width * 0.22; const panelHeight = height * 0.19;
  context.fillStyle = "rgba(247, 224, 158, 0.92)"; context.strokeStyle = "#63331d"; context.lineWidth = 1;
  context.fillRect(panelX, panelY, panelWidth, panelHeight); context.strokeRect(panelX, panelY, panelWidth, panelHeight);
  drawText("LEVEL 1 OBJECTIVES", panelX + panelWidth / 2, panelY + 13, "bold 10px Georgia, serif", "#a72f24");
  checklist.forEach(([label, complete], index) => drawText(`${complete ? "✓" : "○"} ${label}`, panelX + panelWidth / 2, panelY + 28 + index * 11, "9px Georgia, serif", complete ? "#426b55" : "#63331d"));
  context.fillStyle = "rgba(99, 51, 29, 0.2)"; context.fillRect(panelX + 12, panelY + panelHeight - 17, panelWidth - 24, 5);
  context.fillStyle = "#426b55"; context.fillRect(panelX + 12, panelY + panelHeight - 17, (panelWidth - 24) * completed / checklist.length, 5);
  drawText(`${completed}/${checklist.length} complete`, panelX + panelWidth / 2, panelY + panelHeight - 5, "9px Georgia, serif", "#63331d");
  if (tutorial.complete) {
    context.fillStyle = "rgba(66, 107, 85, 0.18)"; context.fillRect(width * 0.25, height * 0.12, width * 0.5, 34);
    drawText("LEVEL 1 COMPLETE  •  THE FIRST MEASUREMENT IS SEALED", width / 2, height * 0.145, "bold 13px Georgia, serif", "#426b55");
  }
  context.restore();
}

function configureLevel(level) {
  game.level = level;
  game.levelComplete = false;
  game.instrument.heat = 54;
  game.instrument.pressure = 760;
  game.instrument.calibrated = false;
  game.instrument.recorded = false;
  game.instrument.selected = "barometer";
  game.instrument.lastMeasurement = "No measurement taken";
  game.instrument.boilProgress = 0;
  game.instrument.boiling = false;
  game.instrument.bubbles = 0;
  game.rhythm.score = 0;
  game.rhythm.streak = 0;
  game.rhythm.activations = 0;
  game.rhythm.feedback = "Strike when the marker enters the gold zone";
  game.conveyors.transfers = 0;
  game.conveyors.cargoReady = false;
  game.conveyors.lastTransfer = "No measurement in transit";
  game.conveyors.reversalFlash = 0;
  game.ink.pulse = 0;
  game.ink.warningTimer = 0;
  game.environment.selectedShaft = 0;
  game.environment.draftActive = false;
  game.environment.lanterns = [true, false, false];
  game.elevation.targetIndex = 0;
  game.elevation.completed = 0;
  game.elevation.complete = false;
  game.elevation.feedback = level === 2 ? "Dual targets active - align the highlighted side" : "Align the marker with Target 1";
  if (level === 2) {
    game.elevation.targets = [0.14, 0.32, 0.5, 0.68, 0.86];
    game.elevation.indicator = 0.1;
    game.elevation.targetSides = [0, 1, 0, 1, 0];
    game.elevation.inputSide = 0;
    game.conveyors.lanes = [
      { direction: 1, speed: 0.22, offset: 0, active: true },
      { direction: -1, speed: 0.18, offset: 0.5, active: true },
      { direction: 1, speed: 0.25, offset: 0.25, active: true },
    ];
    game.conveyors.selectedLane = 0;
    game.ink.progress = 15;
  } else {
    game.elevation.targets = [0.22, 0.48, 0.74];
    game.elevation.indicator = 0.12;
    game.elevation.targetSides = [0, 0, 0];
    game.elevation.inputSide = 0;
    game.conveyors.lanes = [
      { direction: 1, speed: 0.16, offset: 0, active: true },
      { direction: -1, speed: 0.11, offset: 0.5, active: true },
    ];
    game.conveyors.selectedLane = 0;
    game.ink.progress = 0;
    if (level === 1) resetTutorial();
  }
}

function drawLevel2Room() {
  const { width, height } = game;
  context.save();
  context.strokeStyle = "rgba(66, 107, 85, 0.38)"; context.lineWidth = 2;
  context.beginPath(); context.moveTo(width * 0.1, height * 0.27); context.lineTo(width * 0.9, height * 0.27); context.stroke();
  context.beginPath(); context.moveTo(width * 0.5, height * 0.27); context.lineTo(width * 0.5, height * 0.7); context.stroke();
  drawText("LEVEL 2  •  SPLIT ARCHIVE CHAMBER", width / 2, height * 0.19, "bold 12px Georgia, serif", "#426b55");
  drawText("Targets alternate between the west and east shafts  •  [ ] switch side", width / 2, height * 0.215, "11px Georgia, serif", "#6a3821");
  context.restore();
}

function drawGameHUD() {
  if (game.screen !== "play") return;
  const { width, height, level, elevation, rhythm, conveyors, ink } = game;
  const x = width * 0.08;
  const y = height * 0.035;
  const hudWidth = width * 0.84;
  const hudHeight = Math.max(29, height * 0.07);
  const measurementPercent = elevation.targets.length ? Math.round((elevation.completed / elevation.targets.length) * 100) : 0;
  const inkStatus = ink.progress >= 80 ? "CRITICAL" : ink.progress >= 50 ? "SPREADING" : "STABLE";
  const directions = conveyors.lanes.map((lane) => lane.direction > 0 ? "->" : "<-").join(" ");
  context.save();
  context.fillStyle = "rgba(57, 30, 22, 0.86)";
  context.strokeStyle = "#d6af64";
  context.lineWidth = 1;
  context.fillRect(x, y, hudWidth, hudHeight);
  context.strokeRect(x, y, hudWidth, hudHeight);
  const fields = [
    [`LEVEL ${level}`, "#f3d994"],
    [`MEASURE ${measurementPercent}%`, measurementPercent === 100 ? "#9dd3a8" : "#f3d994"],
    [`ACT ${rhythm.activations % 3}/3`, "#f3d994"],
    [`LANES ${directions}`, conveyors.reversalFlash > 0 ? "#f0a08c" : "#f3d994"],
    [`INK ${Math.round(ink.progress)}% ${inkStatus}`, ink.progress >= 80 ? "#f0a08c" : "#f3d994"],
  ];
  fields.forEach(([label, color], index) => drawText(label, x + hudWidth * ((index + 0.5) / fields.length), y + hudHeight * 0.63, "bold 10px Georgia, serif", color));
  context.restore();
}

function drawTransitionOverlay() {
  if (game.transition.fade <= 0) return;
  context.save();
  context.fillStyle = `rgba(28, 12, 14, ${game.transition.fade * 0.28})`;
  context.fillRect(0, 0, game.width, game.height);
  context.restore();
}

function drawCompletionBanner() {
  if (!game.levelComplete) return;
  const x = game.width * 0.25;
  const y = game.height * 0.135;
  const bannerWidth = game.width * 0.5;
  context.save();
  context.fillStyle = "rgba(66, 107, 85, 0.9)";
  context.strokeStyle = "#f3d994";
  context.lineWidth = 2;
  context.fillRect(x, y, bannerWidth, 30); context.strokeRect(x, y, bannerWidth, 30);
  drawText(`LEVEL ${game.level} COMPLETE  •  MEASUREMENT ARCHIVED`, game.width / 2, y + 20, "bold 12px Georgia, serif", "#fff0b0");
  context.restore();
}

function drawPanel(x, y, width, height) {
  context.save(); context.fillStyle = "rgba(247, 224, 158, 0.93)"; context.strokeStyle = "#63331d"; context.lineWidth = 3;
  context.shadowColor = "rgba(61, 25, 12, 0.35)"; context.shadowBlur = 18; context.fillRect(x, y, width, height); context.shadowBlur = 0; context.strokeRect(x, y, width, height);
  context.strokeStyle = "#b77b32"; context.lineWidth = 1; context.strokeRect(x + 9, y + 9, width - 18, height - 18); context.restore();
}

function getButtons() {
  const { width, height } = game; const buttonWidth = Math.min(300, width * 0.42); const buttonHeight = Math.max(36, Math.min(48, height * 0.095));
  const left = (width - buttonWidth) / 2; const top = height * 0.43; const gap = Math.max(10, height * 0.018);
  if (game.screen === "menu") return ["Play", "Instructions", "Settings", "Level Selection"].map((label, index) => ({ label, x: left, y: top + index * (buttonHeight + gap), width: buttonWidth, height: buttonHeight, action: label.toLowerCase().replace(" ", "-") }));
  if (game.screen === "instructions") return [{ label: "Back to Menu", x: left, y: height * 0.78, width: buttonWidth, height: buttonHeight, action: "menu" }];
  if (game.screen === "settings") return [{ label: `Sound: ${game.settings.sound ? "On" : "Off"}`, x: left, y: height * 0.47, width: buttonWidth, height: buttonHeight, action: "toggle-sound" }, { label: `Candlelight: ${game.settings.candlelight ? "On" : "Off"}`, x: left, y: height * 0.47 + buttonHeight + gap, width: buttonWidth, height: buttonHeight, action: "toggle-candlelight" }, { label: "Back to Menu", x: left, y: height * 0.78, width: buttonWidth, height: buttonHeight, action: "menu" }];
  if (game.screen === "play") return [
    { label: game.instrument.boiling ? "Cool" : "Strike", x: width * 0.06, y: height * 0.8, width: width * 0.12, height: buttonHeight, action: game.instrument.boiling ? "toggle-boil" : "rhythm-strike" },
    { label: "Heat +", x: width * 0.2, y: height * 0.8, width: width * 0.12, height: buttonHeight, action: "heat-up" },
    { label: "Heat -", x: width * 0.34, y: height * 0.8, width: width * 0.12, height: buttonHeight, action: "heat-down" },
    { label: game.instrument.calibrated ? "Calibrated" : "Calibrate", x: width * 0.48, y: height * 0.8, width: width * 0.15, height: buttonHeight, action: "calibrate" },
    { label: "Measure", x: width * 0.65, y: height * 0.8, width: width * 0.12, height: buttonHeight, action: "measure" },
    { label: game.instrument.recorded ? "Recorded" : "Record", x: width * 0.79, y: height * 0.8, width: width * 0.12, height: buttonHeight, action: "record" },
    { label: "Menu", x: width * 0.43, y: height * 0.9, width: width * 0.14, height: buttonHeight, action: "menu" },
  ];
  if (game.screen === "levels") return [1, 2, 3].map((level, index) => ({ label: `Level ${level}`, x: left + (index - 1) * (buttonWidth + gap), y: height * 0.5, width: buttonWidth, height: buttonHeight, action: `level-${level}` })).concat([{ label: "Back to Menu", x: left, y: height * 0.78, width: buttonWidth, height: buttonHeight, action: "menu" }]);
  return [{ label: "Back to Menu", x: left, y: height * 0.78, width: buttonWidth, height: buttonHeight, action: "menu" }];
}

function drawButton(button, index) {
  const active = index === game.hoverButton || index === game.selectedButton;
  context.save(); context.fillStyle = active ? "#a72f24" : "#7a4425"; context.strokeStyle = active ? "#4c281b" : "#b77b32"; context.lineWidth = active ? 3 : 2;
  context.fillRect(button.x, button.y, button.width, button.height); context.strokeRect(button.x, button.y, button.width, button.height);
  drawText(button.label, button.x + button.width / 2, button.y + button.height * 0.64, `bold ${Math.max(14, button.height * 0.38)}px Georgia, serif`, "#fff0b0"); context.restore();
}

function drawTube(x, top, width, height, mercuryHeight, label, selected) {
  context.save();
  context.strokeStyle = selected ? "#a72f24" : "#63331d"; context.fillStyle = selected ? "rgba(255, 243, 188, 0.7)" : "rgba(255, 243, 188, 0.35)"; context.lineWidth = selected ? 5 : 3;
  context.beginPath(); context.roundRect(x, top, width, height, width / 2); context.fill(); context.stroke();
  const level = top + height - mercuryHeight;
  context.fillStyle = "rgba(153, 45, 34, 0.82)";
  context.beginPath(); context.roundRect(x + 5, level, width - 10, top + height - level - 5, (width - 10) / 2); context.fill();
  context.strokeStyle = "#8c3425"; context.lineWidth = 1;
  for (let tick = 0; tick <= 5; tick += 1) { const y = top + height - tick * height / 5; context.beginPath(); context.moveTo(x + width + 5, y); context.lineTo(x + width + 17, y); context.stroke(); }
  drawText(label, x + width / 2, top - 12, "bold 14px Georgia, serif", selected ? "#a72f24" : "#63331d");
  context.restore();
}

function drawBubbles(x, top, width, height, intensity) {
  context.save();
  context.fillStyle = "rgba(255, 245, 188, 0.9)";
  for (let index = 0; index < 7; index += 1) {
    const phase = game.instrument.bubbles + index * 1.7;
    const bubbleX = x + width * (0.25 + ((index * 0.19) % 0.5));
    const bubbleY = top + height - ((phase * (10 + index * 2)) % (height * 0.72));
    const radius = 1.2 + (index % 3) * 0.7;
    context.beginPath(); context.arc(bubbleX, bubbleY, radius * intensity, 0, Math.PI * 2); context.fill();
  }
  context.restore();
}

function drawRhythmIndicator() {
  const { width, height, rhythm } = game;
  const barX = width * 0.32;
  const barY = height * 0.255;
  const barWidth = width * 0.36;
  const barHeight = 10;
  const { start: targetStart, end: targetEnd } = rhythmTargetBounds();
  context.save();
  context.fillStyle = "rgba(76, 40, 27, 0.22)";
  context.fillRect(barX, barY, barWidth, barHeight);
  context.fillStyle = "rgba(194, 126, 35, 0.85)";
  context.fillRect(barX + barWidth * targetStart, barY, barWidth * (targetEnd - targetStart), barHeight);
  context.fillStyle = rhythm.flash > 0 ? "#a72f24" : "#512719";
  context.beginPath();
  context.arc(barX + barWidth * rhythm.phase, barY + barHeight / 2, 7 + rhythm.flash * 3, 0, Math.PI * 2);
  context.fill();
  drawText("RHYTHM", barX - 34, barY + 10, "bold 10px Georgia, serif", "#63331d");
  drawText(`Score ${rhythm.score}  |  Streak ${rhythm.streak}  |  Activations ${rhythm.activations % 3}/3`, width / 2, barY - 9, "12px Georgia, serif", "#6a3821");
  drawText(rhythm.feedback, width / 2, barY + 30, "12px Georgia, serif", rhythm.feedbackTimer > 0 ? (rhythm.streak > 0 ? "#8b4f20" : "#a72f24") : "#6a3821");
  context.restore();
}

function drawElevationGauge() {
  const { width, height, elevation } = game;
  const x = width * 0.78;
  const dual = game.level === 2;
  const eastX = width * 0.88;
  const top = height * 0.34;
  const gaugeHeight = height * 0.32;
  const target = elevation.targets[elevation.targetIndex];
  context.save();
  context.strokeStyle = "#63331d"; context.lineWidth = 4;
  context.beginPath(); context.moveTo(x, top); context.lineTo(x, top + gaugeHeight); context.stroke();
  if (dual) { context.beginPath(); context.moveTo(eastX, top); context.lineTo(eastX, top + gaugeHeight); context.stroke(); }
  for (let index = 0; index < elevation.targets.length; index += 1) {
    const targetY = top + gaugeHeight * elevation.targets[index];
    const active = index === elevation.targetIndex && !elevation.complete;
    const targetX = dual && elevation.targetSides[index] === 1 ? eastX : x;
    context.strokeStyle = active ? "#a72f24" : "#8b6a42"; context.lineWidth = active ? 4 : 2;
    context.beginPath(); context.moveTo(targetX - 25, targetY); context.lineTo(targetX + 25, targetY); context.stroke();
    drawText(`T${index + 1}`, targetX + 42, targetY + 4, "bold 11px Georgia, serif", active ? "#a72f24" : "#6a3821");
  }
  const indicatorY = top + gaugeHeight * elevation.indicator;
  const indicatorX = dual && elevation.targetSides[elevation.targetIndex] === 1 ? eastX : x;
  context.fillStyle = elevation.complete ? "#8d6a2b" : "#c64a26";
  context.beginPath(); context.moveTo(indicatorX - 34, indicatorY); context.lineTo(indicatorX - 8, indicatorY - 8); context.lineTo(indicatorX - 8, indicatorY + 8); context.closePath(); context.fill();
  context.beginPath(); context.moveTo(indicatorX + 34, indicatorY); context.lineTo(indicatorX + 8, indicatorY - 8); context.lineTo(indicatorX + 8, indicatorY + 8); context.closePath(); context.fill();
  drawText(dual ? "WEST" : "ELEVATION", x, top - 18, "bold 12px Georgia, serif", "#63331d");
  if (dual) drawText("EAST", eastX, top - 18, "bold 12px Georgia, serif", "#63331d");
  drawText(elevation.complete ? "SEQUENCE COMPLETE" : `ALIGN TARGET ${elevation.targetIndex + 1}`, dual ? width * 0.8 : x, top + gaugeHeight + 24, "bold 11px Georgia, serif", elevation.complete ? "#8d6a2b" : "#a72f24");
  drawText(elevation.feedback, dual ? width * 0.8 : x, top + gaugeHeight + 42, "11px Georgia, serif", "#6a3821");
  context.restore();
}

function shaftGeometry(index) {
  const shaftTop = game.height * 0.32;
  const shaftHeight = game.height * 0.31;
  return { x: game.width * (0.16 + index * 0.07), top: shaftTop, height: shaftHeight, width: game.width * 0.028 };
}

function drawVerticalShafts() {
  const { environment, width, height, elapsed } = game;
  context.save();
  context.fillStyle = "rgba(95, 48, 27, 0.08)";
  context.fillRect(width * 0.1, height * 0.27, width * 0.28, height * 0.42);
  drawText("VERTICAL SHAFTS", width * 0.24, height * 0.285, "bold 12px Georgia, serif", "#63331d");
  environment.shafts.forEach((shaft, index) => {
    const geometry = shaftGeometry(index);
    const selected = index === environment.selectedShaft;
    context.strokeStyle = selected ? shaft.color : "#63331d";
    context.fillStyle = selected ? "rgba(255, 238, 167, 0.55)" : "rgba(255, 243, 188, 0.3)";
    context.lineWidth = selected ? 4 : 2;
    context.beginPath(); context.roundRect(geometry.x, geometry.top, geometry.width, geometry.height, geometry.width / 2); context.fill(); context.stroke();
    shaft.points.forEach((point, pointIndex) => {
      const pointY = geometry.top + geometry.height * point;
      context.fillStyle = selected && pointIndex === 0 ? "#c64a26" : "#b77b32";
      context.beginPath(); context.arc(geometry.x + geometry.width / 2, pointY, selected ? 5 : 3, 0, Math.PI * 2); context.fill();
    });
    const lanternOn = environment.lanterns[index];
    context.fillStyle = lanternOn ? "#f3bd4d" : "#63331d";
    context.beginPath(); context.arc(geometry.x + geometry.width / 2, geometry.top - 12, lanternOn ? 6 + Math.sin(elapsed * 8 + index) : 4, 0, Math.PI * 2); context.fill();
    drawText(shaft.name, geometry.x + geometry.width / 2, geometry.top + geometry.height + 18, "10px Georgia, serif", selected ? shaft.color : "#6a3821");
    drawText(`${shaft.altitude}m`, geometry.x + geometry.width / 2, geometry.top + geometry.height + 31, "10px Georgia, serif", "#6a3821");
  });
  if (environment.draftActive) {
    context.strokeStyle = "rgba(66, 107, 85, 0.75)"; context.lineWidth = 2;
    for (let line = 0; line < 3; line += 1) {
      const y = height * (0.38 + line * 0.08);
      context.beginPath(); context.moveTo(width * 0.11, y); context.bezierCurveTo(width * 0.17, y - 8, width * 0.25, y + 8, width * 0.34, y); context.stroke();
    }
    drawText("DRAFT ACTIVE", width * 0.24, height * 0.67, "10px Georgia, serif", "#426b55");
  }
  drawText(`Selected: ${environment.shafts[environment.selectedShaft].name}`, width * 0.24, height * 0.705, "11px Georgia, serif", "#63331d");
  drawText("Click shafts • Q/R route • L lantern • V draft", width * 0.24, height * 0.73, "10px Georgia, serif", "#6a3821");
  context.restore();
}

function drawConveyors() {
  const { width, height, conveyors } = game;
  const laneX = width * 0.39;
  const laneWidth = width * 0.28;
  const laneHeight = 12;
  const firstY = height * 0.575;
  context.save();
  if (conveyors.reversalFlash > 0) {
    const pulse = 0.12 + Math.min(1, conveyors.reversalFlash) * 0.12;
    context.fillStyle = `rgba(167, 47, 36, ${pulse})`;
    context.fillRect(width * 0.22, height * 0.125, width * 0.56, 28);
    context.strokeStyle = "#a72f24"; context.lineWidth = 2;
    context.strokeRect(width * 0.22, height * 0.125, width * 0.56, 28);
    drawText("SPECIAL MECHANIC  •  CONVEYOR DIRECTIONS REVERSED", width / 2, height * 0.16, "bold 12px Georgia, serif", "#a72f24");
  }
  drawText("MEASUREMENT TRANSFER", laneX + laneWidth / 2, firstY - 15, "bold 10px Georgia, serif", "#63331d");
  conveyors.lanes.forEach((lane, index) => {
    const y = firstY + index * 25;
    const selected = index === conveyors.selectedLane;
    context.fillStyle = lane.active ? (selected ? "rgba(66, 107, 85, 0.35)" : "rgba(95, 48, 27, 0.2)") : "rgba(95, 48, 27, 0.08)";
    context.strokeStyle = conveyors.reversalFlash > 0 ? "#a72f24" : (selected ? "#426b55" : "#63331d");
    context.lineWidth = conveyors.reversalFlash > 0 ? 4 : (selected ? 3 : 2);
    context.fillRect(laneX, y, laneWidth, laneHeight); context.strokeRect(laneX, y, laneWidth, laneHeight);
    for (let marker = 0; marker < 6; marker += 1) {
      const position = (lane.offset + marker / 6) % 1;
      const markerX = lane.direction > 0 ? laneX + position * laneWidth : laneX + (1 - position) * laneWidth;
      context.fillStyle = lane.active ? "#b77b32" : "#8a6c4a";
      context.beginPath(); context.arc(markerX, y + laneHeight / 2, selected ? 3 : 2, 0, Math.PI * 2); context.fill();
    }
    const arrowX = lane.direction > 0 ? laneX + laneWidth - 9 : laneX + 9;
    context.fillStyle = selected ? "#a72f24" : "#63331d";
    context.beginPath(); context.moveTo(arrowX, y - 5); context.lineTo(arrowX + (lane.direction > 0 ? 8 : -8), y + laneHeight / 2); context.lineTo(arrowX, y + laneHeight + 5); context.fill();
    drawText(`${index + 1} ${lane.direction > 0 ? "->" : "<-"}`, laneX + laneWidth + 27, y + 9, "10px Georgia, serif", selected ? "#a72f24" : "#6a3821");
  });
  if (conveyors.cargoReady) {
    const lane = conveyors.lanes[conveyors.selectedLane];
    const y = firstY + conveyors.selectedLane * 25 + laneHeight / 2;
    const cargoX = lane.direction > 0 ? laneX + lane.offset * laneWidth : laneX + (1 - lane.offset) * laneWidth;
    context.fillStyle = "#a72f24"; context.beginPath(); context.arc(cargoX, y, 6, 0, Math.PI * 2); context.fill();
    drawText("sample", cargoX, y - 11, "9px Georgia, serif", "#a72f24");
  }
  drawText(conveyors.lastTransfer, laneX + laneWidth / 2, firstY + 58, "10px Georgia, serif", conveyors.reversalFlash > 0 ? "#a72f24" : "#6a3821");
  drawText("Click lane • Z switch • C reverse • X pause", laneX + laneWidth / 2, firstY + 72, "9px Georgia, serif", "#6a3821");
  context.restore();
}

function drawHypsometer() {
  const { width, height, elapsed, instrument } = game;
  const centerX = width / 2;
  const deviceTop = height * 0.3;
  const tubeHeight = height * 0.34;
  const barometerX = centerX - width * 0.14;
  const thermometerX = centerX + width * 0.105;
  drawRhythmIndicator();
  drawVerticalShafts();
  drawConveyors();
  drawElevationGauge();
  context.save();
  context.fillStyle = "rgba(93, 47, 27, 0.12)"; context.strokeStyle = "#63331d"; context.lineWidth = 2;
  context.beginPath(); context.arc(centerX, height * 0.51, Math.min(width, height) * 0.22, 0, Math.PI * 2); context.fill(); context.stroke();
  context.strokeStyle = "#a72f24"; context.lineWidth = 5;
  context.beginPath(); context.arc(centerX, height * 0.51, Math.min(width, height) * 0.19, 0.3, Math.PI * 1.8); context.stroke();
  drawTube(barometerX, deviceTop, width * 0.035, tubeHeight, height * (0.08 + instrument.pressure / 7600), "BAROMETER", instrument.selected === "barometer");
  drawTube(thermometerX, deviceTop, width * 0.035, tubeHeight, height * (0.06 + instrument.heat / 2300), "THERMOMETER", instrument.selected === "thermometer");
  if (instrument.boiling) {
    drawBubbles(barometerX, deviceTop, width * 0.035, tubeHeight, 1);
    drawBubbles(thermometerX, deviceTop, width * 0.035, tubeHeight, 1.2);
    context.save(); context.strokeStyle = "rgba(199, 67, 35, 0.75)"; context.lineWidth = 3;
    context.beginPath(); context.arc(centerX, height * 0.51, Math.min(width, height) * 0.22 + 8 + Math.sin(elapsed * 8) * 2, 0, Math.PI * 2); context.stroke(); context.restore();
  }
  context.strokeStyle = "#4c281b"; context.lineWidth = 4;
  context.beginPath(); context.moveTo(centerX - width * 0.115, deviceTop + height * 0.34); context.lineTo(centerX - width * 0.115, height * 0.69); context.quadraticCurveTo(centerX, height * 0.77, centerX + width * 0.12, height * 0.69); context.lineTo(centerX + width * 0.12, deviceTop + height * 0.34); context.stroke();
  const flame = (instrument.boiling ? 1.35 : 1) + Math.sin(elapsed * 11) * 0.15;
  context.fillStyle = instrument.selected === "heater" ? "#a72f24" : "#c64a26"; context.beginPath(); context.ellipse(centerX, height * 0.71, width * 0.055 * flame, height * 0.035 * flame, 0, 0, Math.PI * 2); context.fill();
  context.fillStyle = "#f3bd4d"; context.beginPath(); context.ellipse(centerX, height * 0.7, width * 0.025 * flame, height * 0.022 * flame, 0, 0, Math.PI * 2); context.fill();
  if (instrument.boiling) {
    context.strokeStyle = "rgba(255, 244, 177, 0.85)"; context.lineWidth = 2;
    for (let steam = 0; steam < 3; steam += 1) {
      const steamX = centerX + (steam - 1) * width * 0.025;
      context.beginPath(); context.moveTo(steamX, height * 0.67); context.bezierCurveTo(steamX - 8, height * 0.62, steamX + 8, height * 0.59, steamX, height * 0.54); context.stroke();
    }
  }
  context.restore();
  drawText(`Altitude: ${instrument.calibrated ? Math.round((instrument.pressure - 720) * 11) : "--"} m`, centerX, height * 0.39, "bold 18px Georgia, serif", "#512719");
  drawText(`Pressure ${instrument.pressure} hPa  |  Heat ${instrument.heat}%`, centerX, height * 0.66, "15px Georgia, serif", "#6a3821");
  drawText(`Selected: ${instrument.selected}  |  ${instrument.lastMeasurement}`, centerX, height * 0.72, "14px Georgia, serif", instrument.recorded ? "#a72f24" : "#6a3821");
  context.fillStyle = "rgba(94, 48, 28, 0.2)"; context.fillRect(width * 0.3, height * 0.755, width * 0.4, 7);
  context.fillStyle = instrument.boilProgress >= 100 ? "#a72f24" : "#c66b2a"; context.fillRect(width * 0.3, height * 0.755, width * 0.4 * instrument.boilProgress / 100, 7);
  drawText(`Boiling progress: ${Math.round(instrument.boilProgress)}%${instrument.boiling ? "  ACTIVE" : instrument.boilProgress >= 100 ? "  COMPLETE" : ""}`, centerX, height * 0.755, "12px Georgia, serif", instrument.boiling ? "#a72f24" : "#6a3821");
  drawText("Click a tube or the flame to select it. Keys 1, 2, 3 also select components.", centerX, height * 0.84, "12px Georgia, serif", "#6a3821");
}

function drawScreen() {
  const { width, height } = game; drawBaseScene();
  if (game.screen === "play" && game.level === 1) drawTutorialRoom();
  if (game.screen === "play" && game.level === 2) drawLevel2Room();
  if (game.screen === "menu") {
    drawPanel(width * 0.27, height * 0.1, width * 0.46, height * 0.82);
    drawText("Chronicle Hypsometer", width / 2, height * 0.24, `bold ${Math.max(28, width * 0.038)}px Georgia, serif`);
    drawText("An illuminated chronicle of measured heights", width / 2, height * 0.3, "16px Georgia, serif", "#6a3821");
  } else {
    drawPanel(width * 0.18, height * 0.1, width * 0.64, height * 0.82);
    const titles = { instructions: "Instructions", settings: "Settings", levels: "Choose a Level", play: game.level === 1 ? "Level 1  •  Tutorial Room" : game.level === 2 ? "Level 2  •  Dual Target Layout" : `Level ${game.level}` };
    drawText(titles[game.screen], width / 2, height * 0.23, `bold ${Math.max(27, width * 0.036)}px Georgia, serif`);
    if (game.screen === "instructions") { drawText("Study each height, then record its place in the chronicle.", width / 2, height * 0.36, "17px Georgia, serif"); drawText("Select tubes with the mouse or keys 1, 2, 3. Use arrows and Enter for controls.", width / 2, height * 0.42, "15px Georgia, serif"); drawText("Strike inside the gold rhythm zone to activate the heating seal.", width / 2, height * 0.48, "15px Georgia, serif"); drawText("Align each elevation target with the gauge, then press Measure or E.", width / 2, height * 0.54, "15px Georgia, serif"); drawText("Select conveyor lanes with the mouse. Use Z, C, and X to switch, reverse, or pause them.", width / 2, height * 0.6, "15px Georgia, serif"); drawText("Every third accurate activation reverses both conveyor directions and grants a bonus.", width / 2, height * 0.66, "15px Georgia, serif"); drawText("Fading marginalia ink spreads over time, narrowing timing and alignment zones.", width / 2, height * 0.72, "15px Georgia, serif"); }
    if (game.screen === "play") { drawHypsometer(); }
  }
  for (const [index, button] of getButtons().entries()) drawButton(button, index);
  drawMarginaliaInk();
  drawGameHUD();
  drawCompletionBanner();
  drawTransitionOverlay();
}

function activateButton(button) {
  if (!button) return;
  const action = button.action;
  if (action === "play") { game.screen = "play"; configureLevel(game.level); }
  else if (action === "instructions") game.screen = "instructions";
  else if (action === "settings") game.screen = "settings";
  else if (action === "level-selection") game.screen = "levels";
  else if (action === "menu") game.screen = "menu";
  else if (action === "toggle-sound") { game.settings.sound = !game.settings.sound; if (game.audio.master) game.audio.master.gain.value = game.settings.sound ? 0.18 : 0; if (game.settings.sound) startMusic(); }
  else if (action === "toggle-candlelight") game.settings.candlelight = !game.settings.candlelight;
  else if (action === "toggle-boil") {
    if (game.instrument.boiling) {
      game.instrument.boiling = false;
      game.instrument.lastMeasurement = "Boil paused";
    } else if (game.instrument.heat < 40) {
      game.instrument.lastMeasurement = "Increase heat before boiling";
    } else {
      if (game.instrument.boilProgress >= 100) game.instrument.boilProgress = 0;
      game.instrument.boiling = true;
      game.instrument.selected = "heater";
      game.instrument.lastMeasurement = "Boiling active - tubes responding";
      playTone(180, 0.2, "sine", 0.05);
    }
  }
  else if (action === "rhythm-strike") {
    const rhythmBounds = rhythmTargetBounds();
    const accuracy = Math.abs(game.rhythm.phase - rhythmBounds.center);
    if (game.rhythm.phase >= rhythmBounds.start && game.rhythm.phase <= rhythmBounds.end) {
      const perfect = accuracy <= Math.max(0.018, 0.035 - game.ink.progress * 0.00015);
      game.rhythm.streak += 1;
      game.rhythm.activations += 1;
      markTutorial("rhythm");
      game.rhythm.score += perfect ? 150 + game.rhythm.streak * 25 : 75 + game.rhythm.streak * 10;
      game.rhythm.feedback = perfect ? `Perfect strike! +${150 + game.rhythm.streak * 25}` : `Good strike! +${75 + game.rhythm.streak * 10}`;
      game.rhythm.feedbackTimer = 1.6;
      game.rhythm.flash = 1;
      playActivationSound(true);
      if (game.rhythm.activations % 3 === 0) {
        game.conveyors.lanes.forEach((lane) => { lane.direction *= -1; });
        game.conveyors.reversalFlash = 2.4;
        game.conveyors.lastTransfer = "Special mechanic: directions reversed";
        game.rhythm.feedback = "THIRD ACTIVATION - CONVEYORS REVERSED!";
        game.rhythm.score += 200;
      } else if (game.level === 2) {
        const lane = game.conveyors.lanes[game.conveyors.selectedLane];
        lane.direction *= -1;
        game.conveyors.reversalFlash = 0.9;
        game.conveyors.lastTransfer = `Lane ${game.conveyors.selectedLane + 1} direction changed`;
      }
      if (game.instrument.heat >= 40) {
        if (game.instrument.boilProgress >= 100) game.instrument.boilProgress = 0;
        game.instrument.boiling = true;
        game.instrument.selected = "heater";
        game.instrument.lastMeasurement = "Rhythm activated the heating seal";
      } else {
        game.rhythm.feedback = "Perfect strike - increase heat to activate";
      }
    } else {
      game.rhythm.streak = 0;
      game.ink.progress = Math.min(100, game.ink.progress + 3);
      game.rhythm.feedback = accuracy < 0.22 ? "Close - strike inside the gold zone" : "Missed timing - follow the marker";
      game.rhythm.feedbackTimer = 1.6;
      game.rhythm.flash = 0;
      playActivationSound(false);
    }
  }
  else if (action === "heat-up") { game.instrument.heat = Math.min(100, game.instrument.heat + 5); game.instrument.lastMeasurement = `Heat adjusted to ${game.instrument.heat}%`; }
  else if (action === "heat-down") { game.instrument.heat = Math.max(0, game.instrument.heat - 5); game.instrument.lastMeasurement = `Heat adjusted to ${game.instrument.heat}%`; }
  else if (action === "calibrate") { game.instrument.calibrated = true; game.instrument.pressure = Math.round(700 + game.instrument.heat * 1.1); game.instrument.lastMeasurement = "Tubes calibrated"; }
  else if (action === "measure") {
    if (!game.elevation.complete) {
      const target = game.elevation.targets[game.elevation.targetIndex];
      const offset = Math.abs(game.elevation.indicator - target);
      const alignmentTolerance = Math.max(0.035, 0.065 - game.ink.progress * 0.0003);
      const targetSide = game.elevation.targetSides[game.elevation.targetIndex] || 0;
      if (game.level === 2 && targetSide !== game.elevation.inputSide) {
        game.ink.progress = Math.min(100, game.ink.progress + 2);
        game.elevation.feedback = `Wrong shaft - target ${game.elevation.targetIndex + 1} is on the ${targetSide === 0 ? "west" : "east"} side`;
        game.elevation.feedbackTimer = 1.8;
      } else if (offset <= alignmentTolerance) {
        game.elevation.completed += 1;
        game.rhythm.score += 100;
        if (game.elevation.completed >= game.elevation.targets.length) {
          game.elevation.complete = true;
          markTutorial("elevation");
          game.elevation.feedback = "All vertical targets measured";
          game.instrument.lastMeasurement = "Elevation sequence complete";
          game.conveyors.cargoReady = true;
          game.conveyors.lastTransfer = "Measurement loaded on lane";
        } else {
          game.elevation.targetIndex += 1;
          game.elevation.feedback = `Target ${game.elevation.targetIndex} aligned - continue`;
          game.instrument.lastMeasurement = `Elevation target ${game.elevation.completed} measured`;
        }
        game.elevation.feedbackTimer = 1.8;
      } else {
        game.ink.progress = Math.min(100, game.ink.progress + 2);
        game.elevation.feedback = offset <= 0.14 ? "Close alignment - adjust the marker" : "Incorrect elevation - try again";
        game.elevation.feedbackTimer = 1.8;
      }
    } else if (game.instrument.boilProgress < 100) game.instrument.lastMeasurement = "Complete a boil cycle first";
    else if (!game.instrument.calibrated) game.instrument.lastMeasurement = "Calibrate before measuring";
    else if (game.instrument.selected === "thermometer") game.instrument.lastMeasurement = `Temperature ${game.instrument.heat} C`;
    else if (game.instrument.selected === "heater") game.instrument.lastMeasurement = `Seal heat ${game.instrument.heat}%`;
    else game.instrument.lastMeasurement = `Barometric reading ${game.instrument.pressure} hPa`;
  }
  else if (action === "record") { game.instrument.recorded = game.instrument.calibrated && game.instrument.boilProgress >= 100; game.instrument.lastMeasurement = game.instrument.recorded ? "Measurement sealed in the chronicle" : "Boil and calibrate before recording"; if (game.instrument.recorded) markTutorial("measurement"); checkLevelCompletion(); }
  else if (action.startsWith("level-")) { configureLevel(Number(action.split("-")[1])); game.screen = "play"; }
  game.selectedButton = 0; game.hoverButton = -1;
}

function resetTutorial() {
  game.tutorial = { component: false, rhythm: false, boil: false, elevation: false, measurement: false, conveyor: false, complete: false };
  game.ink.progress = 0;
}

function markTutorial(step) {
  if (game.level !== 1) return;
  game.tutorial[step] = true;
  game.tutorial.complete = game.tutorial.component && game.tutorial.rhythm && game.tutorial.boil && game.tutorial.elevation && game.tutorial.measurement && game.tutorial.conveyor;
  checkLevelCompletion();
}

function checkLevelCompletion() {
  if (game.level === 1) game.levelComplete = game.tutorial.complete;
  if (game.level === 2) game.levelComplete = game.elevation.complete && game.instrument.recorded && game.conveyors.transfers > 0;
}

function buttonAt(x, y) { return getButtons().find((button) => x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height); }

function componentAt(x, y) {
  if (game.screen !== "play") return null;
  const { width, height } = game; const centerX = width / 2; const top = height * 0.3;
  if (x >= centerX - width * 0.16 && x <= centerX - width * 0.08 && y >= top - 24 && y <= top + height * 0.37) return "barometer";
  if (x >= centerX + width * 0.08 && x <= centerX + width * 0.16 && y >= top - 24 && y <= top + height * 0.37) return "thermometer";
  if (Math.hypot(x - centerX, y - height * 0.71) < width * 0.08) return "heater";
  return null;
}

function elevationGaugeAt(x, y) {
  if (game.screen !== "play") return null;
  const gaugeX = game.width * 0.78;
  const eastGaugeX = game.width * 0.88;
  const top = game.height * 0.34;
  const gaugeHeight = game.height * 0.32;
  if (Math.abs(x - gaugeX) <= 45 && y >= top - 10 && y <= top + gaugeHeight + 10) { game.elevation.inputSide = 0; return Math.max(0, Math.min(1, (y - top) / gaugeHeight)); }
  if (game.level === 2 && Math.abs(x - eastGaugeX) <= 45 && y >= top - 10 && y <= top + gaugeHeight + 10) { game.elevation.inputSide = 1; return Math.max(0, Math.min(1, (y - top) / gaugeHeight)); }
  return null;
}

function environmentAt(x, y) {
  if (game.screen !== "play") return null;
  for (let index = 0; index < game.environment.shafts.length; index += 1) {
    const geometry = shaftGeometry(index);
    if (x >= geometry.x - 12 && x <= geometry.x + geometry.width + 12 && y >= geometry.top - 28 && y <= geometry.top + geometry.height + 36) {
      return { type: y < geometry.top ? "lantern" : "shaft", index };
    }
  }
  if (x >= game.width * 0.1 && x <= game.width * 0.38 && y >= game.height * 0.34 && y <= game.height * 0.68) return { type: "draft" };
  return null;
}

function selectShaft(index) {
  const shaft = game.environment.shafts[index];
  game.environment.selectedShaft = index;
  game.elevation.targets = [...shaft.points];
  game.elevation.targetIndex = 0;
  game.elevation.indicator = shaft.points[0] - 0.12;
  game.elevation.completed = 0;
  game.elevation.complete = false;
  game.elevation.feedback = `${shaft.name} selected - align Target 1`;
  game.instrument.lastMeasurement = `${shaft.name} route selected`;
}

function conveyorAt(x, y) {
  if (game.screen !== "play") return null;
  const laneX = game.width * 0.39;
  const laneWidth = game.width * 0.28;
  const firstY = game.height * 0.575;
  if (x < laneX || x > laneX + laneWidth) return null;
  for (let index = 0; index < game.conveyors.lanes.length; index += 1) {
    const laneY = firstY + index * 25;
    if (y >= laneY - 8 && y <= laneY + 20) return index;
  }
  return null;
}

function canvasPosition(event) { const bounds = canvas.getBoundingClientRect(); return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }; }

canvas.addEventListener("pointerdown", () => { startMusic(); });
canvas.addEventListener("pointermove", (event) => { const point = canvasPosition(event); game.hoverButton = getButtons().findIndex((button) => buttonAt(point.x, point.y) === button); });
canvas.addEventListener("pointerleave", () => { game.hoverButton = -1; });
canvas.addEventListener("click", (event) => { const point = canvasPosition(event); const button = buttonAt(point.x, point.y); const elevationPosition = elevationGaugeAt(point.x, point.y); const environment = environmentAt(point.x, point.y); const conveyor = conveyorAt(point.x, point.y); if (button) activateButton(button); else if (elevationPosition !== null) { game.elevation.indicator = elevationPosition; game.elevation.feedback = "Marker positioned - press Measure"; } else if (conveyor !== null) { game.conveyors.selectedLane = conveyor; game.elevation.feedback = `Conveyor lane ${conveyor + 1} selected`; } else if (environment?.type === "shaft") selectShaft(environment.index); else if (environment?.type === "lantern") { game.environment.lanterns[environment.index] = !game.environment.lanterns[environment.index]; game.elevation.feedback = game.environment.lanterns[environment.index] ? "Lantern lit - shaft visible" : "Lantern dimmed"; } else if (environment?.type === "draft") { game.environment.draftActive = !game.environment.draftActive; game.elevation.feedback = game.environment.draftActive ? "Draft revealed in the shafts" : "Draft settled"; } else { const component = componentAt(point.x, point.y); if (component) { game.instrument.selected = component; game.selectedButton = 0; markTutorial("component"); } } });
canvas.addEventListener("keydown", (event) => {
  startMusic();
  const buttons = getButtons();
  if (game.screen === "play" && (event.key === "ArrowUp" || event.key === "ArrowDown")) { event.preventDefault(); game.elevation.indicator = Math.max(0, Math.min(1, game.elevation.indicator + (event.key === "ArrowUp" ? -0.03 : 0.03))); game.elevation.feedback = "Marker adjusted - press Measure"; }
  else if (event.key === "ArrowDown" || event.key === "ArrowRight") { event.preventDefault(); game.selectedButton = (game.selectedButton + 1) % buttons.length; }
  else if (event.key === "ArrowUp" || event.key === "ArrowLeft") { event.preventDefault(); game.selectedButton = (game.selectedButton - 1 + buttons.length) % buttons.length; }
  else if (event.key === "Enter" || event.key === " ") { event.preventDefault(); activateButton(buttons[game.selectedButton]); }
  else if (event.key === "1") { game.instrument.selected = "barometer"; markTutorial("component"); }
  else if (event.key === "2") { game.instrument.selected = "thermometer"; markTutorial("component"); }
  else if (event.key === "3") { game.instrument.selected = "heater"; markTutorial("component"); }
  else if (event.key.toLowerCase() === "b" && game.screen === "play") { activateButton({ action: game.instrument.boiling ? "toggle-boil" : "rhythm-strike" }); }
  else if (event.key.toLowerCase() === "m" && game.screen === "play") { activateButton({ action: "measure" }); }
  else if (event.key.toLowerCase() === "e" && game.screen === "play") { activateButton({ action: "measure" }); }
  else if (event.key.toLowerCase() === "q" && game.screen === "play") { selectShaft((game.environment.selectedShaft + game.environment.shafts.length - 1) % game.environment.shafts.length); }
  else if (event.key.toLowerCase() === "r" && game.screen === "play") { selectShaft((game.environment.selectedShaft + 1) % game.environment.shafts.length); }
  else if (event.key.toLowerCase() === "l" && game.screen === "play") { const index = game.environment.selectedShaft; game.environment.lanterns[index] = !game.environment.lanterns[index]; }
  else if (event.key.toLowerCase() === "v" && game.screen === "play") { game.environment.draftActive = !game.environment.draftActive; }
  else if (event.key.toLowerCase() === "z" && game.screen === "play") { game.conveyors.selectedLane = (game.conveyors.selectedLane + 1) % game.conveyors.lanes.length; }
  else if (event.key.toLowerCase() === "c" && game.screen === "play") { game.conveyors.lanes[game.conveyors.selectedLane].direction *= -1; }
  else if (event.key.toLowerCase() === "x" && game.screen === "play") { const lane = game.conveyors.lanes[game.conveyors.selectedLane]; lane.active = !lane.active; }
  else if (event.key === "[") { game.elevation.inputSide = 0; game.elevation.feedback = "West target side selected"; }
  else if (event.key === "]") { game.elevation.inputSide = 1; game.elevation.feedback = "East target side selected"; }
  else if (event.key === "Escape" && game.screen !== "menu") { game.screen = "menu"; game.selectedButton = 0; }
});

function update(deltaTime) {
  game.elapsed += deltaTime;
  if (game.transition.lastScreen !== game.screen) {
    game.transition.lastScreen = game.screen;
    game.transition.fade = 1;
    playTransitionSound();
  }
  game.transition.fade = Math.max(0, game.transition.fade - deltaTime * 2.8);
  game.rhythm.phase = (game.elapsed * (game.level === 2 ? 1.05 : 0.72)) % 1;
  game.rhythm.feedbackTimer = Math.max(0, game.rhythm.feedbackTimer - deltaTime);
  game.rhythm.flash = Math.max(0, game.rhythm.flash - deltaTime * 2.5);
  game.conveyors.reversalFlash = Math.max(0, game.conveyors.reversalFlash - deltaTime);
  if (game.screen === "play") {
    game.ink.progress = Math.min(100, game.ink.progress + deltaTime * (game.level === 2 ? 1.2 : 0.75));
    game.ink.pulse += deltaTime;
    game.ink.warningTimer = Math.max(0, game.ink.warningTimer - deltaTime);
    if (game.ink.progress >= 80 && game.ink.warningTimer === 0) {
      game.ink.warningTimer = 2;
      game.elevation.feedback = "Marginalia ink is obscuring the page";
      if (game.audio.lastInkSound <= game.elapsed) { playTone(120, 0.3, "sawtooth", 0.035); game.audio.lastInkSound = game.elapsed + 2; }
    }
  }
  game.elevation.feedbackTimer = Math.max(0, game.elevation.feedbackTimer - deltaTime);
  game.conveyors.lanes.forEach((lane) => {
    if (!lane.active) return;
    const previousOffset = lane.offset;
    lane.offset = (lane.offset + lane.direction * lane.speed * deltaTime) % 1;
    if (lane.offset < 0) lane.offset += 1;
    const wrapped = lane.direction > 0 ? lane.offset < previousOffset : lane.offset > previousOffset;
    if (wrapped && game.conveyors.cargoReady) {
      game.conveyors.cargoReady = false;
      game.conveyors.transfers += 1;
      game.rhythm.score += 50;
      game.conveyors.lastTransfer = `Sample delivered (${game.conveyors.transfers})`;
      game.elevation.feedback = "Measurement delivered through the conveyor";
      markTutorial("conveyor");
      checkLevelCompletion();
      playTone(680, 0.1, "square", 0.045);
    }
  });
  if (game.instrument.boiling) {
    game.instrument.boilProgress = Math.min(100, game.instrument.boilProgress + deltaTime * (4 + game.instrument.heat * 0.08));
    game.instrument.bubbles += deltaTime * 8;
    if (game.elapsed >= game.audio.lastBoilSound) { playTone(210 + Math.random() * 90, 0.08, "sine", 0.025); game.audio.lastBoilSound = game.elapsed + 0.32; }
    if (game.instrument.boilProgress >= 100) {
      game.instrument.boiling = false;
      game.instrument.calibrated = true;
      markTutorial("boil");
      game.instrument.pressure = Math.round(700 + game.instrument.heat * 1.1);
      game.instrument.lastMeasurement = "Boil complete - tubes stabilized";
    }
  }
}

function gameLoop(timestamp) {
  if (!game.running) return;
  const deltaTime = Math.min((timestamp - game.lastFrameTime) / 1000, 0.1); game.lastFrameTime = timestamp; update(deltaTime); drawScreen(); window.requestAnimationFrame(gameLoop);
}

function startGame() { resizeCanvas(); window.addEventListener("resize", resizeCanvas); canvas.focus(); game.running = true; window.requestAnimationFrame((timestamp) => { game.lastFrameTime = timestamp; gameLoop(timestamp); }); }

startGame();
