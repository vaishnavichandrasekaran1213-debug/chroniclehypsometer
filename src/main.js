const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");

const game = { width: 1280, height: 720, elapsed: 0, lastFrameTime: 0, running: false };

function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  game.width = Math.max(1, Math.floor(bounds.width));
  game.height = Math.max(1, Math.floor(bounds.height));
  canvas.width = Math.floor(game.width * pixelRatio);
  canvas.height = Math.floor(game.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

function drawParchment() {
  const { width, height } = game;
  const paper = context.createRadialGradient(width * 0.45, height * 0.35, 0, width * 0.5, height * 0.5, width * 0.8);
  paper.addColorStop(0, "#f3d994");
  paper.addColorStop(0.56, "#d6af64");
  paper.addColorStop(1, "#8a5b32");
  context.fillStyle = paper;
  context.fillRect(0, 0, width, height);
  context.globalAlpha = 0.13;
  for (let index = 0; index < 420; index += 1) {
    const x = (index * 83) % width;
    const y = (index * 47) % height;
    const size = 1 + ((index * 13) % 4);
    context.fillStyle = index % 3 === 0 ? "#5f3822" : "#fff1b6";
    context.fillRect(x, y, size, size * 0.6);
  }
  context.globalAlpha = 1;
}

function drawLeaf(x, y, rotation) {
  context.save();
  context.translate(x, y);
  context.rotate(rotation);
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(7, -8, 14, 0);
  context.quadraticCurveTo(7, 8, 0, 0);
  context.fill();
  context.restore();
}

function drawCorner(x, y, directionX, directionY) {
  context.save();
  context.translate(x, y);
  context.scale(directionX, directionY);
  context.strokeStyle = "#4c281b";
  context.lineWidth = 3;
  context.beginPath();
  context.moveTo(0, 42);
  context.bezierCurveTo(3, 14, 14, 3, 42, 0);
  context.stroke();
  context.beginPath();
  context.arc(15, 15, 8, 0, Math.PI * 2);
  context.stroke();
  context.restore();
}

function drawDecorativeBorder() {
  const { width, height } = game;
  const inset = Math.max(18, Math.min(width, height) * 0.035);
  const inner = inset + 13;
  context.strokeStyle = "#4c281b";
  context.lineWidth = 3;
  context.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  context.strokeStyle = "#b77b32";
  context.lineWidth = 2;
  context.strokeRect(inner, inner, width - inner * 2, height - inner * 2);
  context.fillStyle = "#63331d";
  for (let x = inner + 12; x < width - inner - 10; x += 24) {
    drawLeaf(x, inner - 5, 0);
    drawLeaf(x, height - inner + 5, Math.PI);
  }
  for (let y = inner + 16; y < height - inner - 10; y += 24) {
    drawLeaf(inner - 5, y, -Math.PI / 2);
    drawLeaf(width - inner + 5, y, Math.PI / 2);
  }
  drawCorner(inset + 1, inset + 1, 1, 1);
  drawCorner(width - inset - 1, inset + 1, -1, 1);
  drawCorner(inset + 1, height - inset - 1, 1, -1);
  drawCorner(width - inset - 1, height - inset - 1, -1, -1);
}

function drawAntiqueIllustrations() {
  const { width, height } = game;
  const ink = "#6a3821";
  context.save();
  context.strokeStyle = ink;
  context.fillStyle = "rgba(106, 56, 33, 0.09)";
  context.lineWidth = 2;
  context.beginPath();
  context.arc(width * 0.13, height * 0.46, 42, 0, Math.PI * 2);
  context.fill();
  context.stroke();
  context.beginPath();
  context.moveTo(width * 0.1, height * 0.48);
  context.lineTo(width * 0.13, height * 0.4);
  context.lineTo(width * 0.17, height * 0.48);
  context.moveTo(width * 0.105, height * 0.48);
  context.lineTo(width * 0.14, height * 0.43);
  context.lineTo(width * 0.16, height * 0.48);
  context.stroke();
  const roseX = width * 0.87;
  const roseY = height * 0.48;
  context.beginPath();
  context.arc(roseX, roseY, 42, 0, Math.PI * 2);
  context.stroke();
  for (let spoke = 0; spoke < 8; spoke += 1) {
    const angle = spoke * Math.PI / 4;
    context.beginPath();
    context.moveTo(roseX, roseY);
    context.lineTo(roseX + Math.cos(angle) * 33, roseY + Math.sin(angle) * 33);
    context.stroke();
  }
  context.fillStyle = ink;
  context.font = "bold 13px Georgia, serif";
  context.textAlign = "center";
  context.fillText("N", roseX, roseY - 49);
  context.fillStyle = "#a72f24";
  context.font = "bold 58px Georgia, serif";
  context.fillText("C", width * 0.29, height * 0.69);
  context.strokeStyle = ink;
  context.beginPath();
  context.moveTo(width * 0.22, height * 0.72);
  context.bezierCurveTo(width * 0.2, height * 0.63, width * 0.25, height * 0.6, width * 0.22, height * 0.53);
  context.stroke();
  context.restore();
}

function drawCandlelight() {
  const { width, height, elapsed } = game;
  const flicker = Math.sin(elapsed * 9) * 0.04 + Math.sin(elapsed * 17) * 0.025;
  const sources = [
    { x: width * 0.2, y: height * 0.18, radius: height * (0.48 + flicker) },
    { x: width * 0.8, y: height * 0.82, radius: height * (0.42 - flicker) },
  ];
  context.save();
  context.globalCompositeOperation = "multiply";
  const shade = context.createRadialGradient(width / 2, height / 2, height * 0.15, width / 2, height / 2, width * 0.75);
  shade.addColorStop(0, "rgba(255, 244, 177, 0)");
  shade.addColorStop(1, "rgba(47, 20, 10, 0.52)");
  context.fillStyle = shade;
  context.fillRect(0, 0, width, height);
  context.globalCompositeOperation = "screen";
  for (const source of sources) {
    const glow = context.createRadialGradient(source.x, source.y, 0, source.x, source.y, source.radius);
    glow.addColorStop(0, "rgba(255, 218, 112, 0.16)");
    glow.addColorStop(0.35, "rgba(244, 142, 50, 0.07)");
    glow.addColorStop(1, "rgba(244, 142, 50, 0)");
    context.fillStyle = glow;
    context.fillRect(0, 0, width, height);
  }
  context.restore();
}

function drawTitle() {
  const { width, height } = game;
  context.textAlign = "center";
  context.fillStyle = "#512719";
  context.font = "bold 43px Georgia, serif";
  context.fillText("Chronicle Hypsometer", width / 2, height / 2 - 25);
  context.strokeStyle = "#a72f24";
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(width / 2 - 175, height / 2 - 8);
  context.lineTo(width / 2 + 175, height / 2 - 8);
  context.stroke();
  context.fillStyle = "#6a3821";
  context.font = "16px Georgia, serif";
  context.fillText("An illuminated chronicle of measured heights", width / 2, height / 2 + 22);
}

function update(deltaTime) {
  game.elapsed += deltaTime;
}

function render() {
  context.clearRect(0, 0, game.width, game.height);
  drawParchment();
  drawAntiqueIllustrations();
  drawTitle();
  drawDecorativeBorder();
  drawCandlelight();
}

function gameLoop(timestamp) {
  if (!game.running) return;
  const deltaTime = Math.min((timestamp - game.lastFrameTime) / 1000, 0.1);
  game.lastFrameTime = timestamp;
  update(deltaTime);
  render();
  window.requestAnimationFrame(gameLoop);
}

function startGame() {
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);
  game.running = true;
  window.requestAnimationFrame((timestamp) => {
    game.lastFrameTime = timestamp;
    gameLoop(timestamp);
  });
}

startGame();
