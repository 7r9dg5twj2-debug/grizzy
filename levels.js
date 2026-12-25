(() => {
  const BASE_COLS = 10;
  const BASE_ROWS = 7;

  const SIZE_SCALE = {
    small: 1,
    medium: 2,
    large: 4
  };

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function clearBox(grid, cols, rows, c0, r0, c1, r1) {
    for (let r = Math.max(1, r0); r <= Math.min(rows - 2, r1); r++) {
      for (let c = Math.max(1, c0); c <= Math.min(cols - 2, c1); c++) {
        grid[r][c] = ".";
      }
    }
  }

  function stampBox(grid, cols, rows, c0, r0, w, h) {
    for (let r = r0; r < r0 + h; r++) {
      for (let c = c0; c < c0 + w; c++) {
        if (r > 1 && r < rows - 2 && c > 2 && c < cols - 3) {
          grid[r][c] = "#";
        }
      }
    }
  }

  function bfs(grid, cols, rows, start) {
    const seen = new Set([`${start.col},${start.row}`]);
    const q = [start];
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ];

    while (q.length) {
      const cur = q.shift();
      for (const [dc, dr] of dirs) {
        const nc = cur.col + dc;
        const nr = cur.row + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        if (grid[nr][nc] === "#") continue;
        const key = `${nc},${nr}`;
        if (!seen.has(key)) {
          seen.add(key);
          q.push({ col: nc, row: nr });
        }
      }
    }
    return seen;
  }

  // Baut eine vertikale Hinderniswand mit Lücke zwischen zwei Spalten,
  // sodass man drumherum/hindurch muss, aber der Raum lösbar bleibt.
  function placeBarrierBetween(grid, cols, rows, leftCol, rightCol, forbiddenCells) {
    const minC = Math.min(leftCol, rightCol) + 1;
    const maxC = Math.max(leftCol, rightCol) - 1;
    if (minC > maxC) return;

    const wallCol = randInt(minC, maxC);
    const gapRow = randInt(1, rows - 2);
    const gapSize = rows >= 20 ? 2 : 1;

    for (let r = 1; r < rows - 1; r++) {
      const isGap = r >= gapRow && r < gapRow + gapSize;
      const key = `${wallCol},${r}`;
      if (!isGap && !forbiddenCells.has(key)) {
        grid[r][wallCol] = "#";
      }
    }

    // Sicherstellen, dass mindestens ein Hindernis-Feld tatsächlich steht
    let hasObstacle = false;
    for (let r = 1; r < rows - 1; r++) {
      if (grid[r][wallCol] === "#") {
        hasObstacle = true;
        break;
      }
    }
    if (!hasObstacle) {
      const fallbackRow = gapRow > 1 ? gapRow - 1 : Math.min(rows - 2, gapRow + gapSize);
      const key = `${wallCol},${fallbackRow}`;
      if (!forbiddenCells.has(key)) grid[fallbackRow][wallCol] = "#";
    }
  }

  // Öffnet im Notfall den kürzesten Weg zu einem Ziel, ohne ganze Räume zu leeren.
  function ensureReachableWithGap(grid, cols, rows, start, target) {
    const seen = bfs(grid, cols, rows, start);
    if (seen.has(`${target.col},${target.row}`)) return;

    let c = start.col;
    let r = start.row;
    while (c !== target.col) {
      c += c < target.col ? 1 : -1;
      if (grid[r][c] === "#") {
        grid[r][c] = ".";
        if (bfs(grid, cols, rows, start).has(`${target.col},${target.row}`)) return;
      }
    }
    while (r !== target.row) {
      r += r < target.row ? 1 : -1;
      if (grid[r][c] === "#") {
        grid[r][c] = ".";
        if (bfs(grid, cols, rows, start).has(`${target.col},${target.row}`)) return;
      }
    }
  }

  function buildRoom(cols, rows, isLast, scale) {
    // Genau 1 Feld Außenwand
    const grid = Array.from({ length: rows }, (_, r) =>
      Array.from({ length: cols }, (_, c) =>
        r === 0 || r === rows - 1 || c === 0 || c === cols - 1 ? "#" : "."
      )
    );

    const midRow = Math.floor(rows / 2);
    const spawn = { col: 1, row: midRow };
    const doorPos = isLast ? null : { col: cols - 1, row: midRow };
    const switchPos = {
      col: Math.min(cols - 5, Math.max(4, Math.floor(cols * 0.45))),
      row: midRow
    };
    const goalPos = isLast ? { col: cols - 3, row: midRow } : null;
    const exitCheckPos = goalPos || { col: cols - 2, row: midRow };

    // Deutlich mehr Hindernisse (Blöcke, Säulen & Einzelkisten)
    const count = scale === 1 ? 5 : scale === 2 ? 11 : 22;
    for (let i = 0; i < count; i++) {
      const c = randInt(2, Math.max(2, cols - 4));
      const r = randInt(1, Math.max(1, rows - 3));
      const mode = i % 3;
      if (mode === 0) {
        stampBox(grid, cols, rows, c, r, 2, 2);
      } else if (mode === 1) {
        stampBox(grid, cols, rows, c, r, 1, randInt(2, Math.min(4, rows - r - 2)));
      } else {
        stampBox(grid, cols, rows, c, r, randInt(2, Math.min(3, cols - c - 3)), 1);
      }
    }

    // Geschützte Zellen (Start, Schalter, Tür/Ziel + direktes Blickkontakt-Feld)
    const forbidden = new Set([
      `${spawn.col},${spawn.row}`,
      `${spawn.col + 1},${spawn.row}`,
      `${switchPos.col},${switchPos.row}`,
      `${exitCheckPos.col},${exitCheckPos.row}`
    ]);
    if (doorPos) {
      forbidden.add(`${doorPos.col},${doorPos.row}`);
      forbidden.add(`${doorPos.col - 1},${doorPos.row}`);
    }
    if (goalPos) {
      forbidden.add(`${goalPos.col},${goalPos.row}`);
      forbidden.add(`${goalPos.col - 1},${goalPos.row}`);
    }

    // Pflicht-Hindernis zwischen Start und Schalter
    placeBarrierBetween(grid, cols, rows, spawn.col, switchPos.col, forbidden);

    // Pflicht-Hindernis zwischen Schalter und Ziel/Tür
    placeBarrierBetween(grid, cols, rows, switchPos.col, exitCheckPos.col, forbidden);

    // Freizonen nur direkt an Spawn, Schalter, Tür & Ziel (ohne ganze Räume zu leeren)
    clearBox(grid, cols, rows, spawn.col, midRow - 1, spawn.col + 1, midRow + 1);
    clearBox(grid, cols, rows, switchPos.col - 1, switchPos.row, switchPos.col + 1, switchPos.row);
    if (doorPos) {
      grid[doorPos.row][doorPos.col] = "D";
      grid[doorPos.row][doorPos.col - 1] = ".";
    }
    if (goalPos) {
      grid[goalPos.row][goalPos.col] = "G";
      grid[goalPos.row][goalPos.col - 1] = ".";
    }

    grid[switchPos.row][switchPos.col] = "S";
    if (goalPos) grid[goalPos.row][goalPos.col] = "G";

    // Sicherstellen, dass Schalter und Ziel/Tür erreichbar bleiben
    ensureReachableWithGap(grid, cols, rows, spawn, switchPos);
    ensureReachableWithGap(grid, cols, rows, spawn, exitCheckPos);

    // Gegner & Herzen nur auf erreichbaren freien Feldern
    const finalReach = bfs(grid, cols, rows, spawn);
    const candidates = [];
    for (const key of finalReach) {
      const [c, r] = key.split(",").map(Number);
      if (grid[r][c] !== ".") continue;
      if (Math.hypot(c - spawn.col, r - spawn.row) < 4) continue;
      if (goalPos && Math.hypot(c - goalPos.col, r - goalPos.row) < 2) continue;
      candidates.push({ col: c, row: r });
    }
    const shuffled = shuffle(candidates);

    const grizzy = shuffled[0] || { col: Math.max(4, cols - 6), row: Math.max(2, midRow - 1) };
    const vacuum = isLast
      ? shuffled[1] || { col: Math.max(4, Math.floor(cols * 0.55)), row: Math.max(2, midRow + 1) }
      : null;

    const heartCount = scale === 1 ? 2 : scale === 2 ? 4 : 7;
    let placed = 0;
    for (const pos of shuffled.slice(isLast ? 2 : 1)) {
      if (placed >= heartCount) break;
      if (Math.abs(pos.col - switchPos.col) + Math.abs(pos.row - switchPos.row) >= 2) {
        grid[pos.row][pos.col] = "H";
        placed++;
      }
    }

    return {
      grid,
      spawn,
      grizzy: { ...grizzy, dir: "left" },
      vacuum: vacuum ? { ...vacuum, dir: "right" } : null
    };
  }

  window.generateLevels = function generateLevels(roomCount = 3, sizeKey = "small") {
    const count = Math.max(1, Math.min(10, Number(roomCount) || 3));
    const scale = SIZE_SCALE[sizeKey] || 1;
    const cols = BASE_COLS * scale;
    const rows = BASE_ROWS * scale;
    const levels = [];

    for (let i = 0; i < count; i++) {
      const isLast = i === count - 1;
      const { grid, spawn, grizzy, vacuum } = buildRoom(cols, rows, isLast, scale);
      levels.push({
        name: isLast ? `Raum ${i + 1} – Schokocreme!` : `Raum ${i + 1}`,
        cols,
        rows,
        spawn,
        doorTarget: isLast ? null : i + 1,
        grizzy,
        vacuum,
        map: grid.map((row) => row.join(""))
      });
    }
    return levels;
  };

  window.LEVELS = window.generateLevels(3, "small");
})();
