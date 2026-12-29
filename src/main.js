const canvas = document.querySelector("#game-canvas");
const context = canvas.getContext("2d");

const game = {
  width: 1280,
  height: 720,
  elapsed: 0,
  lastFrameTime: 0,
  running: false,
};

/** Resize the internal canvas while keeping rendering crisp on high-DPI screens. */
function resizeCanvas() {
  const bounds = canvas.getBoundingClientRect();
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  game.width = Math.max(1, Math.floor(bounds.width));
  game.height = Math.max(1, Math.floor(bounds.height));
  canvas.width = Math.floor(game.width * pixelRatio);
  canvas.height = Math.floor(game.height * pixelRatio);
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
}

/** Update game state. The first scene intentionally contains only a subtle ambient animation. */
function update(deltaTime) {
  game.elapsed += deltaTime;
}

/** Render the current game state to the canvas. */
function render() {
  const { width, height, elapsed } = game;
  const pulse = (Math.sin(elapsed * 1.5) + 1) / 2;

  context.clearRect(0, 0, width, height);
  context.fillStyle = "#11182d";
  context.fillRect(0, 0, width, height);

  context.strokeStyle = `rgba(113, 161, 224, ${0.08 + pulse * 0.04})`;
  context.lineWidth = 1;
  const gridSize = Math.max(32, Math.round(width / 24));
  for (let x = 0; x <= width; x += gridSize) {
    context.beginPath();
    context.moveTo(x, 0);
    context.lineTo(x, height);
    context.stroke();
  }
  for (let y = 0; y <= height; y += gridSize) {
    context.beginPath();
    context.moveTo(0, y);
    context.lineTo(width, y);
    context.stroke();
  }

  context.textAlign = "center";
  context.fillStyle = "#eaf2ff";
  context.font = "700 42px Georgia, serif";
  context.fillText("Chronicle Hypsometer", width / 2, height / 2 - 24);

  context.fillStyle = "#9db8dd";
  context.font = "16px Inter, system-ui, sans-serif";
  context.fillText("Phase 1 · Canvas initialized", width / 2, height / 2 + 16);
}

/** Fixed entry point for the requestAnimationFrame loop. */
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
