const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const bananaCountEl = document.getElementById('bananaCount');
const bananaTotalEl = document.getElementById('bananaTotal');
const monsterCountEl = document.getElementById('monsterCount');

const TILE_SIZE = 24;
const COLS = 20;
const ROWS = 18;
const PLAYER_MOVE_MS = 120;
const MONSTER_MOVE_MS = 240;
const BALL_MOVE_MS = 70;

const MAP_BLUEPRINT = [
  'dddddddddddddddddddd',
  'd....dd.....dd....d',
  'd.dd.dd.ddddd.dd.dd',
  'd.ddd.ddd...dd.ddd',
  'd.dd.ddddddd.dd.dd',
  'd....dd.....dd....d',
  'dddddddddddddddddddd',
  'd....dd.....dd....d',
  'd.dd.ddddddd.dd.ddd',
  'd.ddd...dd...ddd.dd',
  'd.dddddddd.dddd.dd',
  'd....dd.....dd....d',
  'dddddddddddddddddddd',
  'd....dd.....dd....d',
  'd.dd.ddddddd.dd.ddd',
  'd.ddd...dd...ddd.dd',
  'd....dd.....dd....d',
  'dddddddddddddddddddd',
];

const state = {
  grid: [],
  bananas: [],
  monsters: [],
  player: null,
  ball: null,
  gameState: 'playing',
  lastPlayerMove: 0,
  lastMonsterMove: 0,
  lastBallMove: 0,
  input: { left: false, right: false, up: false, down: false },
  shootRequested: false,
};

function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function inside(x, y) {
  return x >= 0 && x < COLS && y >= 0 && y < ROWS;
}

function createLevel() {
  state.grid = Array.from({ length: ROWS }, (_, y) =>
    Array.from({ length: COLS }, (_, x) => (MAP_BLUEPRINT[y][x] === 'd' ? 'dirt' : 'open'))
  );
  state.bananas = [];
  state.monsters = [];
  state.ball = null;
  state.player = { x: 1, y: 1, dir: 'right' };
  state.gameState = 'playing';
  state.lastPlayerMove = 0;
  state.lastMonsterMove = 0;
  state.lastBallMove = 0;
  state.shootRequested = false;

  state.grid[state.player.y][state.player.x] = 'open';
  state.grid[state.player.y][state.player.x + 1] = 'open';
  state.grid[state.player.y + 1][state.player.x] = 'open';

  state.monsters.push({ x: COLS - 2, y: 1 });
  state.monsters.push({ x: COLS - 2, y: ROWS - 2 });
  state.monsters.push({ x: 1, y: ROWS - 2 });

  for (const monster of state.monsters) {
    state.grid[monster.y][monster.x] = 'open';
  }

  const pathTiles = state.grid.flatMap((row, y) =>
    row
      .map((cell, x) => ({ x, y, cell }))
      .filter((tile) => tile.cell === 'open')
  );

  for (let i = 0; i < 18; i += 1) {
    const index = rand(0, pathTiles.length - 1);
    const { x, y } = pathTiles[index];
    if (!state.bananas.some((item) => item.x === x && item.y === y) && !(x === state.player.x && y === state.player.y)) {
      state.bananas.push({ x, y });
    }
  }

  updateHud();
  hideOverlay();
}

function updateHud() {
  bananaCountEl.textContent = String(14 - state.bananas.length);
  bananaTotalEl.textContent = '14';
  monsterCountEl.textContent = String(state.monsters.length);
}

function showOverlay(title, message) {
  overlay.innerHTML = `<h2>${title}</h2><p>${message}</p>`;
  overlay.classList.add('visible');
}

function hideOverlay() {
  overlay.classList.remove('visible');
}

function getInputDirection() {
  let dx = 0;
  let dy = 0;
  if (state.input.left) dx -= 1;
  if (state.input.right) dx += 1;
  if (state.input.up) dy -= 1;
  if (state.input.down) dy += 1;
  return { dx, dy };
}

function collectBananaAt(x, y) {
  const match = state.bananas.findIndex((item) => item.x === x && item.y === y);
  if (match >= 0) {
    state.bananas.splice(match, 1);
    updateHud();
    if (state.bananas.length === 0) {
      state.gameState = 'win';
      showOverlay('¡Nivel completado!', 'Has recogido todos los plátanos. Presiona R para jugar otra vez.');
    }
  }
}

function loseGame() {
  state.gameState = 'lose';
  showOverlay('¡Has sido atrapado!', 'Los monstruos te han alcanzado. Presiona R para intentarlo de nuevo.');
}

function movePlayer() {
  if (state.gameState !== 'playing') return;
  const { dx, dy } = getInputDirection();
  if (dx === 0 && dy === 0) return;

  const nx = state.player.x + dx;
  const ny = state.player.y + dy;

  if (!inside(nx, ny)) return;

  if (state.grid[ny][nx] === 'dirt') {
    state.grid[ny][nx] = 'open';
  }

  state.player.x = nx;
  state.player.y = ny;
  state.player.dir = dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';

  if (state.monsters.some((monster) => monster.x === state.player.x && monster.y === state.player.y)) {
    loseGame();
    return;
  }

  collectBananaAt(state.player.x, state.player.y);
}

function shootBall() {
  if (state.gameState !== 'playing' || state.ball) return;
  const dir = state.player.dir;
  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  state.ball = {
    x: state.player.x,
    y: state.player.y,
    dx,
    dy,
    life: 10,
  };
}

function moveBall() {
  if (!state.ball) return;
  const nextX = state.ball.x + state.ball.dx;
  const nextY = state.ball.y + state.ball.dy;

  if (!inside(nextX, nextY)) {
    state.ball = null;
    return;
  }

  const hitMonster = state.monsters.findIndex((monster) => monster.x === nextX && monster.y === nextY);
  if (hitMonster >= 0) {
    state.monsters.splice(hitMonster, 1);
    state.ball = null;
    updateHud();
    return;
  }

  state.ball.x = nextX;
  state.ball.y = nextY;
  state.ball.life -= 1;
  if (state.ball.life <= 0) {
    state.ball = null;
  }
}

function moveMonsters() {
  if (state.gameState !== 'playing') return;
  for (const monster of state.monsters) {
    const directions = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];

    let best = null;
    let bestDist = Infinity;

    for (const dir of directions) {
      const nx = monster.x + dir.dx;
      const ny = monster.y + dir.dy;
      if (!inside(nx, ny)) continue;
      if (state.grid[ny][nx] !== 'open') continue;
      if (state.monsters.some((item) => item.x === nx && item.y === ny && item !== monster)) continue;
      const dist = Math.abs(state.player.x - nx) + Math.abs(state.player.y - ny);
      if (dist < bestDist) {
        bestDist = dist;
        best = dir;
      }
    }

    if (best) {
      monster.x += best.dx;
      monster.y += best.dy;
    }

    if (monster.x === state.player.x && monster.y === state.player.y) {
      loseGame();
      return;
    }
  }
}

function update(timestamp) {
  if (state.gameState === 'playing') {
    if (timestamp - state.lastPlayerMove >= PLAYER_MOVE_MS) {
      movePlayer();
      state.lastPlayerMove = timestamp;
    }

    if (timestamp - state.lastMonsterMove >= MONSTER_MOVE_MS) {
      moveMonsters();
      state.lastMonsterMove = timestamp;
    }

    if (timestamp - state.lastBallMove >= BALL_MOVE_MS) {
      moveBall();
      state.lastBallMove = timestamp;
    }

    if (state.shootRequested) {
      shootBall();
      state.shootRequested = false;
    }
  }

  render();
  requestAnimationFrame(update);
}

function render() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#1d140e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < ROWS; y += 1) {
    for (let x = 0; x < COLS; x += 1) {
      const isOpen = state.grid[y][x] === 'open';
      ctx.fillStyle = isOpen ? '#5d3f1d' : '#23140b';
      ctx.fillRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.strokeRect(x * TILE_SIZE, y * TILE_SIZE, TILE_SIZE, TILE_SIZE);
    }
  }

  for (const banana of state.bananas) {
    ctx.fillStyle = '#f4d03f';
    ctx.beginPath();
    ctx.arc(banana.x * TILE_SIZE + TILE_SIZE / 2, banana.y * TILE_SIZE + TILE_SIZE / 2, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  if (state.ball) {
    ctx.fillStyle = '#fefefe';
    ctx.beginPath();
    ctx.arc(state.ball.x * TILE_SIZE + TILE_SIZE / 2, state.ball.y * TILE_SIZE + TILE_SIZE / 2, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const monster of state.monsters) {
    ctx.fillStyle = '#d64545';
    ctx.beginPath();
    ctx.arc(monster.x * TILE_SIZE + TILE_SIZE / 2, monster.y * TILE_SIZE + TILE_SIZE / 2, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#7ed957';
  ctx.fillRect(
    state.player.x * TILE_SIZE + 4,
    state.player.y * TILE_SIZE + 4,
    TILE_SIZE - 8,
    TILE_SIZE - 8,
  );
  ctx.fillStyle = '#1a1a1a';
  ctx.fillRect(state.player.x * TILE_SIZE + 8, state.player.y * TILE_SIZE + 8, 4, 4);
  ctx.fillRect(state.player.x * TILE_SIZE + TILE_SIZE - 12, state.player.y * TILE_SIZE + 8, 4, 4);
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'Left') {
    state.input.left = true;
  } else if (event.key === 'ArrowRight' || event.key === 'Right') {
    state.input.right = true;
  } else if (event.key === 'ArrowUp' || event.key === 'Up') {
    state.input.up = true;
  } else if (event.key === 'ArrowDown' || event.key === 'Down') {
    state.input.down = true;
  } else if (event.key === ' ' || event.key === 'Spacebar') {
    event.preventDefault();
    state.shootRequested = true;
  } else if (event.key.toLowerCase() === 'r') {
    createLevel();
  }
});

window.addEventListener('keyup', (event) => {
  if (event.key === 'ArrowLeft' || event.key === 'Left') {
    state.input.left = false;
  } else if (event.key === 'ArrowRight' || event.key === 'Right') {
    state.input.right = false;
  } else if (event.key === 'ArrowUp' || event.key === 'Up') {
    state.input.up = false;
  } else if (event.key === 'ArrowDown' || event.key === 'Down') {
    state.input.down = false;
  }
});

createLevel();
requestAnimationFrame(update);
