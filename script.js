// ===== 1. Canvas setup =====
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

// ===== 2. Game variables =====
let level = 1, score = 0, lives = 3;
let state = "ready";               // "ready", "playing", "over" or "won"
let bricks = [];
let keys = {};

const paddle = { x: 240, y: 470, w: 120, h: 12 };
const ball = { x: 300, y: 462, r: 8, dx: 0, dy: 0, speed: 4 };

const COLORS = ["#ff004d", "#ffa300", "#ffec27", "#00e436", "#29adff", "#ff77a8"];

// ===== 3. Create a level =====
function loadLevel() {
  // Difficulty: more rows, faster ball, smaller paddle
  const rows = Math.min(3 + Math.floor((level - 1) / 3), 8);
  const cols = 10;
  ball.speed = 4 + (level - 1) * 0.25;
  paddle.w = 120 - (level - 1) * 3;

  bricks = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // 4 patterns that repeat
      const pattern = level % 4;
      if (pattern === 2 && (r + c) % 2 === 1) continue;            // checkerboard
      if (pattern === 3 && c % 3 === 2) continue;                  // columns
      if (pattern === 0 && (c < r / 2 || c >= cols - r / 2)) continue; // funnel

      // From level 6, some top rows need 2 hits
      const hits = (level >= 6 && r < Math.floor(level / 5)) ? 2 : 1;

      bricks.push({ x: 5 + c * 59, y: 40 + r * 24, w: 55, h: 20,
                    hits: hits, color: COLORS[r % COLORS.length] });
    }
  }
  resetBall();
  updateInfo();
}

// Put the ball back on the paddle
function resetBall() {
  state = "ready";
  ball.dx = 0;
  ball.dy = 0;
}

function updateInfo() {
  document.getElementById("level").textContent = level;
  document.getElementById("score").textContent = score;
  document.getElementById("lives").textContent = lives;
}

// ===== 4. Start, restart, next level =====
function start() {
  if (state === "ready") {
    state = "playing";
    ball.dx = ball.speed * 0.5;
    ball.dy = -ball.speed * 0.866;
  } else if (state === "over") {   // retry the same level
    lives = 3;
    score = 0;
    loadLevel();
  } else if (state === "won") {    // play again from level 1
    level = 1;
    lives = 3;
    score = 0;
    loadLevel();
  }
}

function nextLevel() {
  if (level === 20) {
    state = "won";
  } else {
    level++;
    loadLevel();
  }
}

// ===== 5. Update positions (60 times per second) =====
function update() {
  if (keys["ArrowLeft"]) paddle.x -= 8;
  if (keys["ArrowRight"]) paddle.x += 8;
  // keep paddle inside the screen
  paddle.x = Math.max(0, Math.min(canvas.width - paddle.w, paddle.x));

  if (state === "ready") {         // ball follows the paddle
    ball.x = paddle.x + paddle.w / 2;
    ball.y = paddle.y - ball.r;
  }
  if (state !== "playing") return;

  const oldX = ball.x;
  ball.x += ball.dx;
  ball.y += ball.dy;

  // Wall bounce
  if (ball.x < ball.r) ball.dx = Math.abs(ball.dx);
  if (ball.x > canvas.width - ball.r) ball.dx = -Math.abs(ball.dx);
  if (ball.y < ball.r) ball.dy = Math.abs(ball.dy);

  // Paddle bounce: the angle depends on where the ball hits
  if (ball.dy > 0 && touches(paddle)) {
    let hit = (ball.x - (paddle.x + paddle.w / 2)) / (paddle.w / 2);
    hit = Math.max(-1, Math.min(1, hit));    // -1 = left end, 1 = right end
    const angle = hit * Math.PI / 3;         // maximum 60 degrees
    ball.dx = ball.speed * Math.sin(angle);
    ball.dy = -ball.speed * Math.cos(angle);
  }

  // Brick collision
  for (let i = 0; i < bricks.length; i++) {
    const b = bricks[i];
    if (touches(b)) {
      // came from the side -> flip dx, otherwise flip dy
      if (oldX < b.x || oldX > b.x + b.w) ball.dx = -ball.dx;
      else ball.dy = -ball.dy;

      b.hits--;
      score += 10;
      if (b.hits === 0) bricks.splice(i, 1);   // remove brick
      updateInfo();
      break;                                   // one brick per frame
    }
  }

  // Ball fell down
  if (ball.y > canvas.height) {
    lives--;
    updateInfo();
    if (lives === 0) state = "over";
    else resetBall();
  }

  if (bricks.length === 0) nextLevel();
}

// Does the ball (circle) touch a rectangle?
function touches(rect) {
  // find the point of the rectangle closest to the ball
  const x = Math.max(rect.x, Math.min(ball.x, rect.x + rect.w));
  const y = Math.max(rect.y, Math.min(ball.y, rect.y + rect.h));
  return (ball.x - x) ** 2 + (ball.y - y) ** 2 <= ball.r ** 2;
}

// ===== 6. Draw everything =====
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (const b of bricks) {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, b.y, b.w, b.h);
    if (b.hits === 2) {            // white border = strong brick
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 3;
      ctx.strokeRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4);
    }
  }

  ctx.fillStyle = "#fff1e8";
  ctx.fillRect(paddle.x, paddle.y, paddle.w, paddle.h);

  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = "22px Verdana";
  ctx.textAlign = "center";
  if (state === "ready") ctx.fillText("Level " + level + " - Click or press Space", 300, 340);
  if (state === "over") ctx.fillText("Game Over - Click to retry this level", 300, 340);
  if (state === "won") ctx.fillText("You finished all 20 levels!", 300, 340);
}

// ===== 7. Controls =====
document.addEventListener("keydown", function (e) {
  keys[e.key] = true;
  if (e.code === "Space") { e.preventDefault(); start(); }
  if ((e.key === "n" || e.key === "N") && (state === "ready" || state === "playing")) nextLevel();
});
document.addEventListener("keyup", function (e) { keys[e.key] = false; });

function movePaddle(e) {
  const box = canvas.getBoundingClientRect();
  const x = (e.clientX - box.left) * (canvas.width / box.width);
  paddle.x = x - paddle.w / 2;
}
canvas.addEventListener("pointermove", movePaddle);
canvas.addEventListener("pointerdown", function (e) { movePaddle(e); start(); });

// ===== 8. Game loop =====
// Runs update() at the same speed on 60Hz and 120Hz screens
let last = 0, waiting = 0;
function gameLoop(time) {
  waiting += Math.min(time - last, 100);
  last = time;
  while (waiting >= 1000 / 60) {
    update();
    waiting -= 1000 / 60;
  }
  draw();
  requestAnimationFrame(gameLoop);
}

loadLevel();
requestAnimationFrame(gameLoop);
