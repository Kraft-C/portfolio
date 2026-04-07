/*******************************************/
/* Jeu De La Vie : John Horton Conway      */
/* Edite par     : KRAFT-VALENTIN Clément  */
/* Version       : 2                       */
/* Ajout         : Sélection/copié/collé   */
/*                 Supression/             */
/*******************************************/

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

function resizeCanvas() {
  canvas.width = canvas.clientWidth;
  canvas.height = canvas.clientHeight;
}
window.addEventListener("resize", resizeCanvas);
resizeCanvas();

/* ============================================ */
/* =================== STATE ================== */
/* ============================================ */

let isMovingSelection = false;
let movingCells = [];
let moveOffsetX = 0;
let moveOffsetY = 0;

let selectionStart = null;
let selectionEnd = null;
let selectedCells = new Set();
let isSelecting = false;

let aliveCells = new Set();

let zoom = 20;
let cameraX = 0;
let cameraY = 0;

let running = false;
let interval = 200;
let lastTime = 0;

let isMouseDown = false;
let isDragging = false;
let startX, startY;
let lastX, lastY;
let dragThreshold = 6;

let mouseWorldX = 0;
let mouseWorldY = 0;

let clipboard = [];

/* ============================================ */
/* ================= LIBRAIRY ================= */
/* ============================================ */

const patternLibrary = {
  StillLife: {
    block: [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ],
    beehive: [
      [1, 0],
      [2, 0],
      [0, 1],
      [3, 1],
      [1, 2],
      [2, 2],
    ],
    loaf: [
      [1, 0],
      [2, 0],
      [0, 1],
      [3, 1],
      [1, 2],
      [3, 2],
      [2, 3],
    ],
    boat: [
      [0, 0],
      [1, 0],
      [0, 1],
      [2, 1],
      [1, 2],
    ],
  },

  Oscillators: {
    blinker: [
      [0, 0],
      [0, 1],
      [0, 2],
    ],
    toad: [
      [1, 0],
      [2, 0],
      [3, 0],
      [0, 1],
      [1, 1],
      [2, 1],
    ],
    beacon: [
      [0, 0],
      [1, 0],
      [0, 1],
      [3, 2],
      [2, 3],
      [3, 3],
    ],
    pulsar: [
      [2, 0],
      [3, 0],
      [4, 0],
      [8, 0],
      [9, 0],
      [10, 0],
      [0, 2],
      [5, 2],
      [7, 2],
      [12, 2],
      [0, 3],
      [5, 3],
      [7, 3],
      [12, 3],
      [0, 4],
      [5, 4],
      [7, 4],
      [12, 4],
      [2, 5],
      [3, 5],
      [4, 5],
      [8, 5],
      [9, 5],
      [10, 5],
      [2, 7],
      [3, 7],
      [4, 7],
      [8, 7],
      [9, 7],
      [10, 7],
      [0, 8],
      [5, 8],
      [7, 8],
      [12, 8],
      [0, 9],
      [5, 9],
      [7, 9],
      [12, 9],
      [0, 10],
      [5, 10],
      [7, 10],
      [12, 10],
      [2, 12],
      [3, 12],
      [4, 12],
      [8, 12],
      [9, 12],
      [10, 12],
    ],
  },

  Spaceships: {
    glider: [
      [0, 1],
      [1, 2],
      [2, 0],
      [2, 1],
      [2, 2],
    ],
    LWSS: [
      [1, 0],
      [4, 0],
      [0, 1],
      [0, 2],
      [4, 2],
      [0, 3],
      [1, 3],
      [2, 3],
      [3, 3],
    ],
  },

  Guns: {
    gliderGun: [
      [1, 5],
      [1, 6],
      [2, 5],
      [2, 6],
      [11, 5],
      [11, 6],
      [11, 7],
      [12, 4],
      [12, 8],
      [13, 3],
      [13, 9],
      [14, 3],
      [14, 9],
      [15, 6],
      [16, 4],
      [16, 8],
      [17, 5],
      [17, 6],
      [17, 7],
      [18, 6],
      [21, 3],
      [21, 4],
      [21, 5],
      [22, 3],
      [22, 4],
      [22, 5],
      [23, 2],
      [23, 6],
      [25, 1],
      [25, 2],
      [25, 6],
      [25, 7],
      [35, 3],
      [35, 4],
      [36, 3],
      [36, 4],
    ],
  },
};

function populatePatternSelect() {
  const select = document.getElementById("patternSelect");

  for (const category in patternLibrary) {
    const optgroup = document.createElement("optgroup");
    optgroup.label = category;

    for (const pattern in patternLibrary[category]) {
      const option = document.createElement("option");
      option.value = category + "::" + pattern;
      option.textContent = pattern;
      optgroup.appendChild(option);
    }

    select.appendChild(optgroup);
  }
}

populatePatternSelect();

let selectedPattern = null;
let placePatternMode = false;

/* ============================================ */
/* ================ COORDONNEES =============== */
/* ============================================ */

function worldToScreen(x, y) {
  return [
    (x - cameraX) * zoom + canvas.width / 2,
    (y - cameraY) * zoom + canvas.height / 2,
  ];
}

function screenToWorld(x, y) {
  return [
    Math.floor((x - canvas.width / 2) / zoom + cameraX),
    Math.floor((y - canvas.height / 2) / zoom + cameraY),
  ];
}

/* ============================================ */
/* ================== GRILLE ================== */
/* ============================================ */

function drawGrid() {
  ctx.strokeStyle = "#1e293b";
  ctx.lineWidth = 1;

  const left = cameraX - canvas.width / (2 * zoom);
  const right = cameraX + canvas.width / (2 * zoom);
  const top = cameraY - canvas.height / (2 * zoom);
  const bottom = cameraY + canvas.height / (2 * zoom);

  for (let x = Math.floor(left); x <= right; x++) {
    const [sx] = worldToScreen(x, 0);
    ctx.beginPath();
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx, canvas.height);
    ctx.stroke();
  }

  for (let y = Math.floor(top); y <= bottom; y++) {
    const [, sy] = worldToScreen(0, y);
    ctx.beginPath();
    ctx.moveTo(0, sy);
    ctx.lineTo(canvas.width, sy);
    ctx.stroke();
  }
}

function drawCells() {
  aliveCells.forEach((cell) => {
    const [x, y] = cell.split(",").map(Number);
    const [sx, sy] = worldToScreen(x, y);

    if (selectedCells.has(cell)) {
      ctx.fillStyle = "#00ffff";
    } else {
      ctx.fillStyle = "white";
    }

    ctx.fillRect(sx, sy, zoom, zoom);
  });
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawGrid();
  drawCells();

  if (isSelecting && selectionStart && selectionEnd) {
    const [sx1, sy1] = worldToScreen(selectionStart[0], selectionStart[1]);
    const [sx2, sy2] = worldToScreen(selectionEnd[0], selectionEnd[1]);

    ctx.strokeStyle = "rgba(0, 255, 255, 0.8)";
    ctx.lineWidth = 2;
    ctx.strokeRect(sx1, sy1, sx2 - sx1, sy2 - sy1);
  }
}

/* ============================================ */
/* =================== GAME =================== */
/* ============================================ */

function step() {
  const newAlive = new Set();
  const neighborCount = new Map();

  aliveCells.forEach((cell) => {
    const [x, y] = cell.split(",").map(Number);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        const key = `${x + dx},${y + dy}`;
        neighborCount.set(key, (neighborCount.get(key) || 0) + 1);
      }
    }
  });

  neighborCount.forEach((count, key) => {
    if (count === 3 || (count === 2 && aliveCells.has(key))) newAlive.add(key);
  });

  aliveCells = newAlive;
}

function loop(timestamp) {
  if (!lastTime) lastTime = timestamp;

  if (running && timestamp - lastTime > interval) {
    step();
    lastTime = timestamp;
  }

  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

/* ============================================ */
/* ================== MOUSE =================== */
/* ============================================ */

canvas.addEventListener("mousedown", (e) => {
  const [wx, wy] = screenToWorld(e.offsetX, e.offsetY);

  // ===== DEPLACEMENT SELECTION =====
  const key = `${wx},${wy}`;
  if (selectedCells.has(key)) {
    isMovingSelection = true;
    movingCells = [];

    selectedCells.forEach((cell) => {
      const [x, y] = cell.split(",").map(Number);
      movingCells.push([x, y]);
      aliveCells.delete(cell); // on retire temporairement
    });

    moveOffsetX = wx;
    moveOffsetY = wy;

    return;
  }

  // ===== MODE SELECTION =====
  if (e.ctrlKey) {
    isSelecting = true;
    selectionStart = [wx, wy];
    selectionEnd = [wx, wy];
    return;
  }

  // ===== MODE NORMAL =====
  isMouseDown = true;
  isDragging = false;
  startX = e.clientX;
  startY = e.clientY;
  lastX = e.clientX;
  lastY = e.clientY;
});

canvas.addEventListener("mousemove", (e) => {
  // ===== DEPLACEMENT EN COURS =====
  if (isMovingSelection) {
    const dx = wx - moveOffsetX;
    const dy = wy - moveOffsetY;

    selectedCells.clear();

    movingCells.forEach(([x, y]) => {
      const newX = x + dx;
      const newY = y + dy;
      const key = `${newX},${newY}`;
      aliveCells.add(key);
      selectedCells.add(key);
    });

    moveOffsetX = wx;
    moveOffsetY = wy;

    return;
  }

  const [wx, wy] = screenToWorld(e.offsetX, e.offsetY);
  mouseWorldX = wx;
  mouseWorldY = wy;

  // ===== SELECTION =====
  if (isSelecting) {
    selectionEnd = [wx, wy];
    return;
  }

  if (!isMouseDown) return;

  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  if (Math.abs(dx) > dragThreshold || Math.abs(dy) > dragThreshold)
    isDragging = true;

  if (isDragging) {
    cameraX -= (e.clientX - lastX) / zoom;
    cameraY -= (e.clientY - lastY) / zoom;
    lastX = e.clientX;
    lastY = e.clientY;
  }
});

canvas.addEventListener("mouseup", (e) => {
  // ===== FIN DEPLACEMENT =====
  if (isMovingSelection) {
    isMovingSelection = false;
    return;
  }

  const [wx, wy] = screenToWorld(e.offsetX, e.offsetY);

  // ===== FIN SELECTION =====
  if (isSelecting) {
    selectedCells.clear();

    const minX = Math.min(selectionStart[0], selectionEnd[0]);
    const maxX = Math.max(selectionStart[0], selectionEnd[0]);
    const minY = Math.min(selectionStart[1], selectionEnd[1]);
    const maxY = Math.max(selectionStart[1], selectionEnd[1]);

    aliveCells.forEach((cell) => {
      const [x, y] = cell.split(",").map(Number);
      if (x >= minX && x <= maxX && y >= minY && y <= maxY) {
        selectedCells.add(cell);
      }
    });

    isSelecting = false;
    return;
  }

  isMouseDown = false;

  // ===== DRAG CAMERA =====
  if (isDragging) {
    isDragging = false;
    return;
  }

  // ===== PLACEMENT PATTERN =====
  if (placePatternMode && selectedPattern) {
    selectedPattern.forEach(([dx, dy]) => {
      aliveCells.add(`${wx + dx},${wy + dy}`);
    });
    placePatternMode = false;
    return;
  }

  // ===== PLACEMENT CELLULE SIMPLE =====
  const key = `${wx},${wy}`;

  if (aliveCells.has(key)) {
    aliveCells.delete(key);
  } else {
    aliveCells.add(key);
  }
});

/* ============================================ */
/* =================== ZOOM =================== */
/* ============================================ */

canvas.addEventListener("wheel", (e) => {
  e.preventDefault();
  zoom *= e.deltaY > 0 ? 0.9 : 1.1;
});

/* ============================================ */
/* ================= KEYBOARD ================= */
/* ============================================ */

document.addEventListener("keydown", (e) => {
  // ===== COPY =====
  if (e.ctrlKey && e.key === "c") {
    clipboard = [];

    selectedCells.forEach((cell) => {
      const [x, y] = cell.split(",").map(Number);
      clipboard.push([x - mouseWorldX, y - mouseWorldY]);
    });
  }

  // ===== PASTE =====
  if (e.ctrlKey && e.key === "v") {
    clipboard.forEach(([dx, dy]) => {
      aliveCells.add(`${mouseWorldX + dx},${mouseWorldY + dy}`);
    });
  }

  // ===== DELETE =====
  if (e.key === "Delete") {
    selectedCells.forEach((cell) => {
      aliveCells.delete(cell);
    });
    selectedCells.clear();
  }
});

/* ============================================ */
/* ================== BUTTONS ================= */
/* ============================================ */

document.getElementById("startBtn").addEventListener("click", () => {
  running = !running;
});

document.getElementById("clearBtn").addEventListener("click", () => {
  aliveCells.clear();
});

document.getElementById("randomBtn").addEventListener("click", () => {
  let percent = parseInt(document.getElementById("randomPercent").value) || 30;
  aliveCells.clear();
  const range = 50;
  for (let x = Math.floor(cameraX - range); x < cameraX + range; x++) {
    for (let y = Math.floor(cameraY - range); y < cameraY + range; y++) {
      if (Math.random() * 100 < percent) aliveCells.add(`${x},${y}`);
    }
  }
});

document.getElementById("placePatternBtn").addEventListener("click", () => {
  const select = document.getElementById("patternSelect");
  const value = select.value;

  if (!value) return;

  const [category, name] = value.split("::");
  selectedPattern = patternLibrary[category][name];
  placePatternMode = true;
});

document.getElementById("speedSlider").addEventListener("input", (e) => {
  interval = parseInt(e.target.value);
});
