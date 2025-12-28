const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const tile = 32;
const cols = Math.floor(canvas.width / tile);
const rows = Math.floor(canvas.height / tile);

const mapBlueprint = [
  '#############################',
  '#..I....#....#....I.....E...#',
  '#..###..#....#..###..###....#',
  '#..#....#....#..#K....#.....#',
  '#..#....#....#..#.....#.....#',
  '#..#....#....#..#.....#.....#',
  '#..#....#....#..#######.....#',
  '#..#....#....#..............#',
  '#..#....#######..######.....#',
  '#..#.............#....#.....#',
  '#..#..P....N.....#....#.....#',
  '#..###############....#.....#',
  '#..I..................#.....#',
  '#..........#########..#.....#',
  '#..........#.....#....#.....#',
  '#..........#.....#..........#',
  '#..........#.....##########.#',
  '#...........................#',
  '#############################'
];

const stateText = document.getElementById('state-status');
const intelText = document.getElementById('intel-status');
const keyText = document.getElementById('key-status');
const overlay = document.getElementById('overlay');
const closeOverlay = document.getElementById('close-overlay');
const resetBtn = document.getElementById('reset-btn');

const keysDown = new Set();
let lastTime = performance.now();

class Entity {
  constructor(x, y, color) {
    this.x = x;
    this.y = y;
    this.color = color;
    this.speed = 2.2;
    this.facing = { x: 1, y: 0 };
  }

  move(dx, dy, world) {
    const nextX = this.x + dx;
    const nextY = this.y + dy;
    if (!world.isBlocked(nextX, this.y)) {
      this.x = nextX;
    }
    if (!world.isBlocked(this.x, nextY)) {
      this.y = nextY;
    }
    if (dx || dy) {
      const mag = Math.hypot(dx, dy);
      this.facing = { x: dx / mag, y: dy / mag };
    }
  }
}

class World {
  constructor(layout) {
    this.layout = layout.map((row) => row.split(''));
    this.pickups = { intel: [], key: null, exit: null };
    this.playerSpawn = null;
    this.neighborSpawn = null;
    this.parseMap();
  }

  parseMap() {
    this.layout.forEach((row, y) => {
      row.forEach((cell, x) => {
        if (cell === 'P') this.playerSpawn = { x, y };
        if (cell === 'N') this.neighborSpawn = { x, y };
        if (cell === 'I') this.pickups.intel.push({ x, y, collected: false });
        if (cell === 'K') this.pickups.key = { x, y, taken: false };
        if (cell === 'E') this.pickups.exit = { x, y };
      });
    });
  }

  reset() {
    this.layout = mapBlueprint.map((row) => row.split(''));
    this.pickups = { intel: [], key: null, exit: null };
    this.playerSpawn = null;
    this.neighborSpawn = null;
    this.parseMap();
  }

  isBlocked(x, y) {
    const cx = Math.round(x);
    const cy = Math.round(y);
    if (cy < 0 || cy >= this.layout.length || cx < 0 || cx >= this.layout[0].length) return true;
    return this.layout[cy][cx] === '#';
  }

  lineOfSight(ax, ay, bx, by) {
    let x0 = Math.round(ax);
    let y0 = Math.round(ay);
    const x1 = Math.round(bx);
    const y1 = Math.round(by);
    const dx = Math.abs(x1 - x0);
    const dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;

    while (true) {
      if (this.isBlocked(x0, y0)) return false;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        y0 += sy;
      }
    }
    return true;
  }
}

class Neighbor extends Entity {
  constructor(x, y) {
    super(x, y, '#f45b69');
    this.speed = 1.8;
    this.visionRange = 8;
    this.visionAngle = Math.PI * 0.55;
    this.state = 'patrol';
    this.path = [];
    this.pathIndex = 0;
    this.patrolPoints = [
      { x: 6, y: 2 },
      { x: 21, y: 2 },
      { x: 21, y: 14 },
      { x: 5, y: 14 },
      { x: 5, y: 8 }
    ];
    this.target = { x, y };
    this.cooldown = 0;
  }

  update(dt, world, player) {
    this.cooldown -= dt;
    if (this.state !== 'chase' && this.canSee(player, world)) {
      this.state = 'chase';
    }

    if (this.state === 'chase') {
      this.chase(player, world, dt);
    } else if (this.state === 'investigate') {
      this.followTarget(world, dt);
      if (Math.hypot(this.x - this.target.x, this.y - this.target.y) < 0.4) {
        this.state = 'patrol';
      }
    } else {
      this.patrol(world, dt);
    }
  }

  patrol(world, dt) {
    const nextPoint = this.patrolPoints[this.pathIndex % this.patrolPoints.length];
    this.target = nextPoint;
    const arrived = this.followTarget(world, dt);
    if (arrived) {
      this.pathIndex += 1;
    }
  }

  chase(player, world, dt) {
    this.target = { x: player.x, y: player.y };
    this.followTarget(world, dt, 2.4);
    if (!this.canSee(player, world)) {
      this.cooldown = 2;
      this.state = 'investigate';
      this.target = { x: player.x, y: player.y };
    }
  }

  followTarget(world, dt, overrideSpeed) {
    const speed = overrideSpeed ?? this.speed;
    const path = findPath(world, { x: this.x, y: this.y }, this.target);
    if (!path || path.length < 2) return false;
    const [_, next] = path;
    const dirX = next.x - this.x;
    const dirY = next.y - this.y;
    const mag = Math.hypot(dirX, dirY) || 1;
    this.move((dirX / mag) * speed * dt, (dirY / mag) * speed * dt, world);
    return Math.hypot(this.x - this.target.x, this.y - this.target.y) < 0.3;
  }

  canSee(player, world) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const dist = Math.hypot(dx, dy);
    if (dist > this.visionRange) return false;
    const dir = Math.atan2(dy, dx);
    const facingAngle = Math.atan2(this.facing.y, this.facing.x);
    let delta = Math.abs(dir - facingAngle);
    if (delta > Math.PI) delta = Math.PI * 2 - delta;
    if (delta > this.visionAngle / 2) return false;
    return world.lineOfSight(this.x, this.y, player.x, player.y);
  }
}

class Player extends Entity {
  constructor(x, y) {
    super(x, y, '#7bf7ff');
    this.speed = 2.2;
    this.sprint = 3.5;
    this.hasKey = false;
    this.intel = 0;
    this.noiseTime = 0;
  }

  update(dt, world) {
    let dx = 0;
    let dy = 0;
    const isSprinting = keysDown.has('Shift');
    if (keysDown.has('KeyZ')) dy -= 1;
    if (keysDown.has('KeyS')) dy += 1;
    if (keysDown.has('KeyQ')) dx -= 1;
    if (keysDown.has('KeyD')) dx += 1;
    const mag = Math.hypot(dx, dy) || 1;
    const speed = isSprinting ? this.sprint : this.speed;
    this.move((dx / mag) * speed * dt, (dy / mag) * speed * dt, world);
    if ((dx || dy) && isSprinting) {
      this.noiseTime = 0.2;
    } else {
      this.noiseTime = Math.max(0, this.noiseTime - dt);
    }
  }
}

const world = new World(mapBlueprint);
let player = new Player(world.playerSpawn.x + 0.5, world.playerSpawn.y + 0.5);
let neighbor = new Neighbor(world.neighborSpawn.x + 0.5, world.neighborSpawn.y + 0.5);

function resetGame() {
  world.reset();
  player = new Player(world.playerSpawn.x + 0.5, world.playerSpawn.y + 0.5);
  neighbor = new Neighbor(world.neighborSpawn.x + 0.5, world.neighborSpawn.y + 0.5);
  updateUI();
}

function findPath(world, start, end) {
  const key = (x, y) => `${Math.round(x)}:${Math.round(y)}`;
  const startKey = key(start.x, start.y);
  const goalKey = key(end.x, end.y);
  const frontier = [startKey];
  const cameFrom = { [startKey]: null };
  while (frontier.length) {
    const currentKey = frontier.shift();
    const [cx, cy] = currentKey.split(':').map(Number);
    if (currentKey === goalKey) break;
    const neighbors = [
      [cx + 1, cy],
      [cx - 1, cy],
      [cx, cy + 1],
      [cx, cy - 1]
    ];
    for (const [nx, ny] of neighbors) {
      const nk = key(nx, ny);
      if (cameFrom[nk] !== undefined) continue;
      if (world.isBlocked(nx, ny)) continue;
      cameFrom[nk] = currentKey;
      frontier.push(nk);
    }
  }
  if (!cameFrom[goalKey]) return null;
  const path = [];
  let current = goalKey;
  while (current) {
    const [x, y] = current.split(':').map(Number);
    path.unshift({ x: x + 0.5, y: y + 0.5 });
    current = cameFrom[current];
  }
  return path;
}

function updateUI() {
  intelText.textContent = `Intel: ${player.intel}/3`;
  keyText.textContent = `Clé: ${player.hasKey ? '✅' : '❌'}`;
  stateText.textContent = `Etat: ${neighbor.state === 'chase' ? 'Repéré !' : 'Caché'}`;
}

function drawGrid() {
  world.layout.forEach((row, y) => {
    row.forEach((cell, x) => {
      const px = x * tile;
      const py = y * tile;
      if (cell === '#') {
        ctx.fillStyle = '#0c1119';
        ctx.fillRect(px, py, tile, tile);
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.strokeRect(px, py, tile, tile);
      } else {
        ctx.fillStyle = y < rows / 2 ? '#1e3042' : '#142031';
        ctx.fillRect(px, py, tile, tile);
      }
    });
  });
}

function drawPickups() {
  ctx.lineWidth = 2;
  world.pickups.intel.forEach((note) => {
    if (!note.collected) {
      ctx.fillStyle = '#f5b21a';
      ctx.fillRect(note.x * tile + 8, note.y * tile + 8, tile - 16, tile - 16);
      ctx.strokeStyle = 'rgba(0,0,0,0.35)';
      ctx.strokeRect(note.x * tile + 8, note.y * tile + 8, tile - 16, tile - 16);
    }
  });
  if (world.pickups.key && !world.pickups.key.taken) {
    const { x, y } = world.pickups.key;
    ctx.fillStyle = '#f3d546';
    ctx.beginPath();
    ctx.arc(x * tile + tile / 2, y * tile + tile / 2, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8f6b00';
    ctx.stroke();
  }
  if (world.pickups.exit) {
    const { x, y } = world.pickups.exit;
    ctx.fillStyle = '#b6c5d7';
    ctx.fillRect(x * tile, y * tile, tile, tile);
    ctx.fillStyle = '#2e3f54';
    ctx.fillRect(x * tile + 10, y * tile + 6, tile - 20, tile - 12);
  }
}

function drawEntity(entity, pulse = false) {
  ctx.fillStyle = entity.color;
  ctx.beginPath();
  const size = pulse ? tile / 2 + Math.sin(performance.now() / 120) * 2 : tile / 2 - 2;
  ctx.arc(entity.x * tile, entity.y * tile, size, 0, Math.PI * 2);
  ctx.fill();
}

function drawVision(cone) {
  ctx.fillStyle = 'rgba(244, 91, 105, 0.16)';
  ctx.beginPath();
  ctx.moveTo(cone.origin.x * tile, cone.origin.y * tile);
  ctx.arc(
    cone.origin.x * tile,
    cone.origin.y * tile,
    cone.range * tile,
    cone.start,
    cone.end
  );
  ctx.closePath();
  ctx.fill();
}

function render(dt) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawPickups();

  const cone = getVisionCone();
  drawVision(cone);

  drawEntity(neighbor);
  drawEntity(player, neighbor.state === 'chase');

  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.fillRect(0, canvas.height - 70, canvas.width, 70);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '16px "Segoe UI"';
  ctx.fillText('Fouille les coffres: E', 16, canvas.height - 44);
  ctx.fillText('Cassé de vision = sécurité. Bruit = danger.', 16, canvas.height - 22);

  if (neighbor.state === 'chase') {
    ctx.fillStyle = '#ef584a';
    ctx.font = '20px "Segoe UI"';
    ctx.fillText('REPÉRÉ !', canvas.width - 140, 32);
  }
}

function getVisionCone() {
  const facingAngle = Math.atan2(neighbor.facing.y, neighbor.facing.x);
  const start = facingAngle - neighbor.visionAngle / 2;
  const end = facingAngle + neighbor.visionAngle / 2;
  return {
    origin: { x: neighbor.x, y: neighbor.y },
    start,
    end,
    range: neighbor.visionRange
  };
}

function checkPickups() {
  world.pickups.intel.forEach((note) => {
    if (!note.collected && Math.hypot(player.x - (note.x + 0.5), player.y - (note.y + 0.5)) < 0.6) {
      note.collected = true;
      player.intel += 1;
      player.noiseTime = 0.25;
    }
  });
  if (world.pickups.key && !world.pickups.key.taken) {
    const { x, y } = world.pickups.key;
    if (Math.hypot(player.x - (x + 0.5), player.y - (y + 0.5)) < 0.6) {
      world.pickups.key.taken = true;
      player.hasKey = true;
      player.noiseTime = 0.25;
    }
  }
}

function tryInteract() {
  checkPickups();
  const exit = world.pickups.exit;
  if (exit && Math.hypot(player.x - (exit.x + 0.5), player.y - (exit.y + 0.5)) < 0.8) {
    if (player.hasKey && player.intel === 3) {
      alert('Victoire ! Tu as volé les secrets du voisin.');
      resetGame();
    } else {
      alert('Il manque encore des éléments...');
    }
  }
  updateUI();
}

function triggerNoiseIfNeeded() {
  if (player.noiseTime > 0 && neighbor.state !== 'chase') {
    const distance = Math.hypot(player.x - neighbor.x, player.y - neighbor.y);
    if (distance < 8) {
      neighbor.state = 'investigate';
      neighbor.target = { x: player.x, y: player.y };
    }
  }
}

function checkCapture() {
  if (Math.hypot(player.x - neighbor.x, player.y - neighbor.y) < 0.5) {
    alert('Attrapé ! Le voisin t\'a vu.');
    resetGame();
  }
}

function gameLoop(timestamp) {
  const dt = Math.min((timestamp - lastTime) / 16, 1); // normalized to ~60fps
  lastTime = timestamp;

  player.update(dt, world);
  neighbor.update(dt, world, player);

  triggerNoiseIfNeeded();
  checkPickups();
  checkCapture();
  updateUI();
  render(dt);

  requestAnimationFrame(gameLoop);
}

function handleKey(e) {
  if (e.code === 'KeyE') {
    e.preventDefault();
    tryInteract();
  }
  if (e.key === '?') {
    overlay.classList.toggle('hidden');
  }
}

document.addEventListener('keydown', (e) => {
  keysDown.add(e.code);
  handleKey(e);
});

document.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

closeOverlay.addEventListener('click', () => overlay.classList.add('hidden'));
resetBtn.addEventListener('click', resetGame);

requestAnimationFrame(gameLoop);
updateUI();
overlay.classList.remove('hidden');
