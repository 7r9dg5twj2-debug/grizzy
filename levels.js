// Erzeugt dynamisch 1..10 Räume in den Größen:
// - small:  10x7  (Basis)
// - medium: 20x14 (doppelt so groß)
// - large:  40x28 (4-mal so groß wie Basis)
(() => {
  const BASE_COLS = 10;
  const BASE_ROWS = 7;

  const SIZE_SCALE = {
    small: 1,
    medium: 2,
    large: 4
  };

  function scaleRow(rowStr, scale) {
    return rowStr
      .split("")
      .map((ch) => ch.repeat(scale))
      .join("");
  }

  function buildScaledBase(scale) {
    const base = [
      "##########",
      "#...H....#",
      "#..##....#",
      "#..#.....D",
      "#..#..S..#",
      "#........#",
      "##########"
    ];

    const grid = [];
    for (let r = 0; r < BASE_ROWS; r++) {
      const scaledRow = scaleRow(base[r], scale).split("");
      for (let s = 0; s < scale; s++) {
        grid.push([...scaledRow]);
      }
    }

    const cols = BASE_COLS * scale;
    const rows = BASE_ROWS * scale;

    // Mehrfache S/D/H-Marker aus der Skalierung auf je einen klaren Punkt reduzieren
    const clearDuplicateMarkers = (char, keepFirst = true) => {
      let found = false;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (grid[r][c] === char) {
            if (keepFirst && !found) {
              found = true;
            } else {
              grid[r][c] = ".";
            }
          }
        }
      }
    };

    clearDuplicateMarkers("S", true);
    clearDuplicateMarkers("H", true);

    // Tür D an den rechten Rand zentrieren
    const midRow = Math.floor(rows / 2);
    for (let r = 0; r < rows; r++) {
      if (grid[r][cols - 1] === "D") grid[r][cols - 1] = "#";
    }
    grid[midRow][cols - 1] = "D";
    grid[midRow][cols - 2] = ".";

    // Spawn links frei halten
    const spawn = { col: 1, row: midRow };
    grid[spawn.row][spawn.col] = ".";
    grid[spawn.row][spawn.col + 1] = ".";

    return { grid, cols, rows, spawn, midRow };
  }

  window.generateLevels = function generateLevels(roomCount = 3, sizeKey = "small") {
    const count = Math.max(1, Math.min(10, Number(roomCount) || 3));
    const scale = SIZE_SCALE[sizeKey] || 1;
    const levels = [];

    for (let i = 0; i < count; i++) {
      const isLast = i === count - 1;
      const { grid, cols, rows, spawn, midRow } = buildScaledBase(scale);

      // Zusätzliches Herz in größeren Räumen
      if (scale >= 2) {
        grid[rows - 2][cols - 3] = "H";
      }

      if (isLast) {
        // Tür entfernen, Ziel (Schokocreme G) im letzten Raum platzieren
        grid[midRow][cols - 1] = "#";
        const goalCol = cols - 3;
        const goalRow = midRow;
        grid[goalRow][goalCol] = "G";
        grid[goalRow - 1][goalCol] = ".";
        grid[goalRow + 1][goalCol] = ".";
      }

      const grizzy = {
        col: Math.min(cols - 4, Math.floor(cols * 0.6)),
        row: Math.min(rows - 2, Math.max(1, midRow - 1)),
        dir: "left"
      };
      grid[grizzy.row][grizzy.col] = ".";

      const vacuum = isLast
        ? {
            col: Math.min(cols - 3, Math.max(2, Math.floor(cols * 0.45))),
            row: rows - 2,
            dir: "right"
          }
        : null;

      if (vacuum) {
        grid[vacuum.row][vacuum.col] = ".";
      }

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
