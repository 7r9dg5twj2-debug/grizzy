(() => {
  const canvas = document.getElementById("gameCanvas");
  const ctx = canvas.getContext("2d");

  const TILE = 48;

  const roomLabel = document.getElementById("roomLabel");
  const heartsLabel = document.getElementById("heartsLabel");
  const statusBar = document.getElementById("statusBar");
  const btnDifficulty = document.getElementById("btnDifficulty");
  const btnRestart = document.getElementById("btnRestart");
  const btnAction = document.getElementById("btnAction");

  const roomCountInput = document.getElementById("roomCountInput");
  const roomSizeSelect = document.getElementById("roomSizeSelect");

  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlayTitle");
  const overlayText = document.getElementById("overlayText");
  const overlayBtn = document.getElementById("overlayBtn");

  const joystickZone = document.getElementById("joystickZone");
  const joystickKnob = document.getElementById("joystickKnob");

  const STORAGE_KEY = "grizzy_lemminge_quest_v2";

  const sprites = {
    grizzy: new Image(),
    lemming: new Image()
  };
  sprites.grizzy.src = "assets/grizzy.jpeg";
  sprites.lemming.src = "assets/lemming.jpeg";

  let levels = window.generateLevels(3, "small");

  let state = {
    roomCount: 3,
    roomSize: "small",
    cols: 10,
    rows: 7,
    levelIndex: 0,
    lives: 3,
    difficulty: "normal", // "normal" | "hard"
    paused: true,
    doorOpen: false,
    switchPressed: false,
    invulnTimer: 0,
    alertTimer: 0,
    map: [],
    hearts: [],
    player: { x: 0, y: 0, dir: "right", speed: 165, radius: 15 },
    grizzy: { x: 0, y: 0, dir: "left", speed: 78, chaseSpeed: 96, radius: 17, turnTimer: 0 },
    vacuum: null // nur im letzten Raum aktiv: { x, y, dir, speed, radius, turnTimer }
  };

  const input = { x: 0, y: 0 };
  const keys = {};

  function loadProgress() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (saved.difficulty === "normal" || saved.difficulty === "hard") {
        state.difficulty = saved.difficulty;
      }
      if (Number.isInteger(saved.roomCount)) {
        state.roomCount = Math.max(1, Math.min(10, saved.roomCount));
      }
      if (["small", "medium", "large"].includes(saved.roomSize)) {
        state.roomSize = saved.roomSize;
      }
    } catch (_) {}

    roomCountInput.value = String(state.roomCount);
    roomSizeSelect.value = state.roomSize;
    levels = window.generateLevels(state.roomCount, state.roomSize);
    updateDifficultyBtn();
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        difficulty: state.difficulty,
        roomCount: state.roomCount,
        roomSize: state.roomSize
      }));
    } catch (_) {}
  }

  function updateDifficultyBtn() {
    btnDifficulty.textContent = `Modus: ${state.difficulty === "normal" ? "Normal" : "Schwer"}`;
  }

  function updateHud() {
    roomLabel.textContent = `Raum ${state.levelIndex + 1} / ${levels.length}`;
    heartsLabel.textContent = "❤️".repeat(Math.max(0, state.lives)) + "🖤".repeat(Math.max(0, 3 - state.lives));
  }

  function setStatus(msg) {
    statusBar.textContent = msg;
  }

  function loadLevel(idx, keepLives = false) {
    state.levelIndex = Math.max(0, Math.min(levels.length - 1, idx));
    const lvl = levels[state.levelIndex];

    state.cols = lvl.cols;
    state.rows = lvl.rows;
    canvas.width = state.cols * TILE;
    canvas.height = state.rows * TILE;

    state.map = lvl.map.map((row) => row.split(""));
    state.hearts = [];
    state.doorOpen = false;
    state.switchPressed = false;
    state.invulnTimer = 0.8;
    state.alertTimer = state.difficulty === "hard" ? 0.7 : 0;

    if (!keepLives) {
      state.lives = 3;
    }

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        if (state.map[r][c] === "H") {
          state.hearts.push({ col: c, row: r, collected: false });
          state.map[r][c] = ".";
        }
      }
    }

    state.player.x = (lvl.spawn.col + 0.5) * TILE;
    state.player.y = (lvl.spawn.row + 0.5) * TILE;
    state.player.dir = "right";

    state.grizzy.x = (lvl.grizzy.col + 0.5) * TILE;
    state.grizzy.y = (lvl.grizzy.row + 0.5) * TILE;
    state.grizzy.dir = lvl.grizzy.dir || "left";
    state.grizzy.turnTimer = 1.0;

    if (lvl.vacuum) {
      state.vacuum = {
        x: (lvl.vacuum.col + 0.5) * TILE,
        y: (lvl.vacuum.row + 0.5) * TILE,
        dir: lvl.vacuum.dir || "right",
        speed: 88,
        radius: 15,
        turnTimer: 0.9
      };
    } else {
      state.vacuum = null;
    }

    updateHud();
    saveProgress();
    setStatus(
      state.vacuum
        ? `${lvl.name}: Vorsicht vor Grizzy UND dem Saugroboter!`
        : `${lvl.name}: Drücke den Schalter (S) und öffne dann die Tür.`
    );
  }

  function showOverlay(title, text, btnText, onClick, applySetup = false) {
    state.paused = true;
    overlayTitle.textContent = title;
    overlayText.textContent = text;
    overlayBtn.textContent = btnText;
    overlayBtn.onclick = () => {
      if (applySetup) {
        state.roomCount = Math.max(1, Math.min(10, Number(roomCountInput.value) || 3));
        state.roomSize = roomSizeSelect.value;
        roomCountInput.value = String(state.roomCount);
        levels = window.generateLevels(state.roomCount, state.roomSize);
        saveProgress();
        loadLevel(0, false);
      }
      overlay.classList.add("hidden");
      state.paused = false;
      if (onClick && !applySetup) onClick();
    };
    overlay.classList.remove("hidden");
  }

  function isWall(col, row) {
    if (col < 0 || row < 0 || col >= state.cols || row >= state.rows) return true;
    const tile = state.map[row][col];
    return tile === "#" || (tile === "D" && !state.doorOpen);
  }

  function canMoveTo(x, y, radius) {
    const points = [
      [x - radius, y - radius],
      [x + radius, y - radius],
      [x - radius, y + radius],
      [x + radius, y + radius]
    ];
    return points.every(([px, py]) => !isWall(Math.floor(px / TILE), Math.floor(py / TILE)));
  }

  function getFacingTile() {
    const col = Math.floor(state.player.x / TILE);
    const row = Math.floor(state.player.y / TILE);
    if (state.player.dir === "up") return { col, row: row - 1 };
    if (state.player.dir === "down") return { col, row: row + 1 };
    if (state.player.dir === "left") return { col: col - 1, row };
    return { col: col + 1, row };
  }

  function triggerAction() {
    if (state.paused) return;
    const target = getFacingTile();
    if (target.col < 0 || target.row < 0 || target.col >= state.cols || target.row >= state.rows) return;

    const tile = state.map[target.row][target.col];
    if (tile === "S" && !state.switchPressed) {
      state.switchPressed = true;
      state.doorOpen = true;
      setStatus("Schalter gedrückt! Der Weg / die Tür ist jetzt frei.");
      return;
    }

    if (tile === "D") {
      if (!state.doorOpen) {
        setStatus("Die Tür ist noch zu. Drücke erst den Schalter (S)!");
      } else {
        const next = levels[state.levelIndex].doorTarget;
        if (next !== null && next !== undefined) {
          loadLevel(next, true);
        }
      }
      return;
    }

    if (tile === "G") {
      if (!state.switchPressed) {
        setStatus("Erst den Schalter (S) in diesem Raum auslösen!");
      } else {
        showOverlay(
          "Geschafft!",
          "Du hast die Schokocreme geschnappt und bist dem Saugroboter entwischt!",
          "Neu starten",
          null,
          true
        );
      }
      return;
    }

    setStatus("Hier ist nichts zum Auslösen.");
  }

  function applyDamage(sourceName) {
    if (state.invulnTimer > 0) return;
    state.lives -= 1;
    state.invulnTimer = 1.2;
    updateHud();
    if (state.lives <= 0) {
      showOverlay(
        "Oh nein!",
        `${sourceName} hat dich erwischt. Der Raum startet neu – alle Herzen sind wieder da.`,
        "Raum neu starten",
        () => loadLevel(state.levelIndex, false),
        false
      );
    } else {
      setStatus(`Autsch! ${sourceName} hat dich erwischt. Noch ${state.lives} Leben.`);
    }
  }

  function updatePlayer(dt) {
    let dx = input.x;
    let dy = input.y;

    if (dx === 0 && dy === 0) {
      if (keys.ArrowLeft || keys.KeyA) dx -= 1;
      if (keys.ArrowRight || keys.KeyD) dx += 1;
      if (keys.ArrowUp || keys.KeyW) dy -= 1;
      if (keys.ArrowDown || keys.KeyS) dy += 1;
    }

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      dx /= len;
      dy /= len;

      if (Math.abs(dx) > Math.abs(dy)) {
        state.player.dir = dx > 0 ? "right" : "left";
      } else {
        state.player.dir = dy > 0 ? "down" : "up";
      }

      const nextX = state.player.x + dx * state.player.speed * dt;
      const nextY = state.player.y + dy * state.player.speed * dt;

      if (canMoveTo(nextX, state.player.y, state.player.radius)) {
        state.player.x = nextX;
      }
      if (canMoveTo(state.player.x, nextY, state.player.radius)) {
        state.player.y = nextY;
      }
    }

    state.hearts.forEach((h) => {
      if (h.collected) return;
      const hx = (h.col + 0.5) * TILE;
      const hy = (h.row + 0.5) * TILE;
      if (Math.hypot(state.player.x - hx, state.player.y - hy) < 26) {
        h.collected = true;
        if (state.lives < 3) {
          state.lives += 1;
          updateHud();
          setStatus("Herz eingesammelt! +1 Leben.");
        } else {
          setStatus("Herz eingesammelt (schon volle Leben).");
        }
      }
    });
  }

  function dirVec(dir) {
    if (dir === "up") return { x: 0, y: -1 };
    if (dir === "down") return { x: 0, y: 1 };
    if (dir === "left") return { x: -1, y: 0 };
    return { x: 1, y: 0 };
  }

  function updateEnemies(dt) {
    if (state.alertTimer > 0) {
      state.alertTimer -= dt;
    } else {
      const g = state.grizzy;
      if (state.difficulty === "hard") {
        const dx = state.player.x - g.x;
        const dy = state.player.y - g.y;
        const dist = Math.hypot(dx, dy) || 1;
        const vx = (dx / dist) * g.chaseSpeed * dt;
        const vy = (dy / dist) * g.chaseSpeed * dt;
        if (Math.abs(vx) > Math.abs(vy)) g.dir = vx > 0 ? "right" : "left";
        else if (Math.abs(vy) > 0) g.dir = vy > 0 ? "down" : "up";
        if (canMoveTo(g.x + vx, g.y, g.radius)) g.x += vx;
        if (canMoveTo(g.x, g.y + vy, g.radius)) g.y += vy;
      } else {
        g.turnTimer -= dt;
        const v = dirVec(g.dir);
        const nx = g.x + v.x * g.speed * dt;
        const ny = g.y + v.y * g.speed * dt;
        if (canMoveTo(nx, ny, g.radius) && g.turnTimer > 0) {
          g.x = nx;
          g.y = ny;
        } else {
          const dirs = ["up", "down", "left", "right"];
          g.dir = dirs[Math.floor(Math.random() * dirs.length)];
          g.turnTimer = 0.8 + Math.random() * 1.4;
        }
      }

      if (Math.hypot(state.player.x - g.x, state.player.y - g.y) < state.player.radius + g.radius - 4) {
        applyDamage("Grizzy");
      }
    }

    // Saugroboter im letzten Raum (nur zufällige Bewegung)
    if (state.vacuum) {
      const vBot = state.vacuum;
      vBot.turnTimer -= dt;
      const v = dirVec(vBot.dir);
      const nx = vBot.x + v.x * vBot.speed * dt;
      const ny = vBot.y + v.y * vBot.speed * dt;
      if (canMoveTo(nx, ny, vBot.radius) && vBot.turnTimer > 0) {
        vBot.x = nx;
        vBot.y = ny;
      } else {
        const dirs = ["up", "down", "left", "right"];
        vBot.dir = dirs[Math.floor(Math.random() * dirs.length)];
        vBot.turnTimer = 0.5 + Math.random() * 1.1;
      }

      if (Math.hypot(state.player.x - vBot.x, state.player.y - vBot.y) < state.player.radius + vBot.radius - 4) {
        applyDamage("Der Saugroboter");
      }
    }

    if (state.invulnTimer > 0) {
      state.invulnTimer -= dt;
    }
  }

  function drawSpriteOrCircle(img, x, y, radius, fallbackColor, strokeColor, flipX = false) {
    if (img.complete && img.naturalWidth > 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.translate(x, y);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(img, -radius, -radius, radius * 2, radius * 2);
      ctx.restore();

      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = fallbackColor;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    for (let r = 0; r < state.rows; r++) {
      for (let c = 0; c < state.cols; c++) {
        const x = c * TILE;
        const y = r * TILE;
        const tile = state.map[r][c];

        ctx.fillStyle = (r + c) % 2 === 0 ? "#4e6e43" : "#48663e";
        ctx.fillRect(x, y, TILE, TILE);

        if (tile === "#") {
          ctx.fillStyle = "#6e4526";
          ctx.fillRect(x, y, TILE, TILE);
          ctx.strokeStyle = "#422714";
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 2, y + 2, TILE - 4, TILE - 4);
        } else if (tile === "S") {
          ctx.fillStyle = state.switchPressed ? "#2ecc71" : "#f1c40f";
          ctx.beginPath();
          ctx.arc(x + TILE / 2, y + TILE / 2, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = "#222";
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (tile === "D") {
          ctx.fillStyle = state.doorOpen ? "#2ecc71" : "#8b3a2b";
          ctx.fillRect(x + 6, y + 4, TILE - 12, TILE - 8);
          ctx.fillStyle = "#fff";
          ctx.font = "bold 11px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(state.doorOpen ? "AUF" : "ZU", x + TILE / 2, y + TILE / 2 + 4);
        } else if (tile === "G") {
          ctx.fillStyle = "#5b3216";
          ctx.fillRect(x + 12, y + 12, TILE - 24, TILE - 24);
          ctx.fillStyle = "#f2c94c";
          ctx.fillRect(x + 10, y + 8, TILE - 20, 6);
        }
      }
    }

    state.hearts.forEach((h) => {
      if (h.collected) return;
      ctx.font = "22px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("❤️", (h.col + 0.5) * TILE, (h.row + 0.5) * TILE + 8);
    });

    const face = getFacingTile();
    if (face.col >= 0 && face.row >= 0 && face.col < state.cols && face.row < state.rows) {
      ctx.strokeStyle = "rgba(242, 201, 76, 0.9)";
      ctx.lineWidth = 3;
      ctx.strokeRect(face.col * TILE + 4, face.row * TILE + 4, TILE - 8, TILE - 8);
    }

    // Saugroboter
    if (state.vacuum) {
      const vBot = state.vacuum;
      ctx.fillStyle = "#2c3e50";
      ctx.beginPath();
      ctx.arc(vBot.x, vBot.y, vBot.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#95a5a6";
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = "#e74c3c";
      ctx.beginPath();
      ctx.arc(vBot.x, vBot.y, 5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grizzy
    drawSpriteOrCircle(
      sprites.grizzy,
      state.grizzy.x,
      state.grizzy.y,
      state.grizzy.radius,
      "#6d4c41",
      "#2b1b16",
      state.grizzy.dir === "left"
    );

    if (state.alertTimer > 0) {
      ctx.fillStyle = "#ffeb3b";
      ctx.font = "bold 20px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("!", state.grizzy.x, state.grizzy.y - 22);
    }

    // Lemming
    if (state.invulnTimer <= 0 || Math.floor(state.invulnTimer * 10) % 2 === 0) {
      drawSpriteOrCircle(
        sprites.lemming,
        state.player.x,
        state.player.y,
        state.player.radius,
        "#3498db",
        "#0e2f44",
        state.player.dir === "left"
      );
    }
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    if (!state.paused) {
      updatePlayer(dt);
      updateEnemies(dt);
    }
    draw();
    requestAnimationFrame(loop);
  }

  window.addEventListener("keydown", (e) => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) {
      e.preventDefault();
    }
    keys[e.code] = true;
    if (e.code === "Space" || e.code === "Enter") triggerAction();
  });
  window.addEventListener("keyup", (e) => {
    keys[e.code] = false;
  });

  let dragging = false;
  const maxDist = 36;

  function updateJoystick(clientX, clientY) {
    const rect = joystickZone.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxDist) {
      dx = (dx / dist) * maxDist;
      dy = (dy / dist) * maxDist;
    }
    joystickKnob.style.transform = `translate(${dx}px, ${dy}px)`;
    input.x = dx / maxDist;
    input.y = dy / maxDist;
  }

  function resetJoystick() {
    dragging = false;
    input.x = 0;
    input.y = 0;
    joystickKnob.style.transform = "translate(0, 0)";
  }

  joystickZone.addEventListener("pointerdown", (e) => {
    dragging = true;
    joystickZone.setPointerCapture(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  });
  joystickZone.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    updateJoystick(e.clientX, e.clientY);
  });
  joystickZone.addEventListener("pointerup", resetJoystick);
  joystickZone.addEventListener("pointercancel", resetJoystick);

  btnAction.addEventListener("click", triggerAction);
  btnRestart.addEventListener("click", () => loadLevel(state.levelIndex, false));
  btnDifficulty.addEventListener("click", () => {
    state.difficulty = state.difficulty === "normal" ? "hard" : "normal";
    updateDifficultyBtn();
    saveProgress();
    loadLevel(state.levelIndex, false);
  });

  loadProgress();
  loadLevel(0, false);
  showOverlay(
    "Hütten-Quest",
    "Wähle Räume (1–10) und Raumgröße. Im letzten Raum fährt zusätzlich ein Saugroboter.",
    "Los geht's!",
    null,
    true
  );
  requestAnimationFrame(loop);
})();
