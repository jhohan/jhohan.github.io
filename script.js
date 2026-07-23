(() => {
  const toggle = document.querySelector('.nav-toggle');
  const navigation = document.querySelector('#main-nav');
  const canvas = document.querySelector('#game-canvas');
  const context = canvas ? canvas.getContext('2d') : null;
  const CELL = 20;
  const GRID = 25;
  const STEP_MS = 120;
  const ENEMY_LIMIT = 4;
  const ENEMY_SPAWN_MS = 10000;
  const ENEMY_LIFETIME_MS = 6000;
  const EXPLOSION_RADIUS = 2;
  const HIGH_SCORE_KEY = 'quiet-backend-worm-high-score';
  const directions = {
    up: { x: 0, y: -1 }, down: { x: 0, y: 1 }, left: { x: -1, y: 0 }, right: { x: 1, y: 0 }
  };
  const keyDirections = { ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down', ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right' };
  const state = {
    snake: [], direction: 'right', nextDirection: 'right', food: null, enemies: [], score: 0, lives: 3,
    highScore: Number(localStorage.getItem(HIGH_SCORE_KEY)) || 0, running: false, paused: false, gameOver: false,
    gameTimer: null, enemyTimer: null, spawnClock: 0, enemyId: 0, enemyStep: 0, lastHitAt: 0
  };
  const scoreElement = document.querySelector('#score');
  const highScoreElement = document.querySelector('#high-score');
  const livesElement = document.querySelector('#lives');
  const statusElement = document.querySelector('#game-status');
  const startButton = document.querySelector('#start-button');
  const pauseButton = document.querySelector('#pause-button');
  const restartButton = document.querySelector('#restart-button');
  const overlay = document.querySelector('#game-overlay');
  const overlayTitle = document.querySelector('#overlay-title');
  const overlayMessage = document.querySelector('#overlay-message');
  const overlayRestart = document.querySelector('#overlay-restart');
  const gameStage = document.querySelector('.game-stage');

  function sameCell(a, b) { return a && b && a.x === b.x && a.y === b.y; }
  function randomCell() { return { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) }; }
  function distance(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
  function isOccupied(cell) { return state.snake.some((part) => sameCell(part, cell)) || state.enemies.some((enemy) => sameCell(enemy, cell)); }

  function placeFood() {
    let next = randomCell();
    for (let attempt = 0; attempt < 100 && isOccupied(next); attempt += 1) next = randomCell();
    state.food = next;
  }

  function updateStats() {
    scoreElement.textContent = String(state.score);
    highScoreElement.textContent = String(state.highScore);
    livesElement.textContent = String(state.lives);
  }

  function setStatus(message) { statusElement.textContent = message; }

  function drawPixelCell(cell, color, inset = 2) {
    context.fillStyle = color;
    context.fillRect(cell.x * CELL + inset, cell.y * CELL + inset, CELL - inset * 2, CELL - inset * 2);
  }

  function draw() {
    if (!context) return;
    context.fillStyle = '#223238';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.strokeStyle = 'rgba(232, 232, 227, .06)';
    context.lineWidth = 1;
    for (let line = 0; line <= GRID; line += 1) {
      context.beginPath(); context.moveTo(line * CELL, 0); context.lineTo(line * CELL, canvas.height); context.stroke();
      context.beginPath(); context.moveTo(0, line * CELL); context.lineTo(canvas.width, line * CELL); context.stroke();
    }
    if (state.food) drawPixelCell(state.food, '#f1b37c', 4);
    state.enemies.forEach((enemy) => {
      const pulse = enemy.explodeAt - Date.now() < 1000;
      drawPixelCell(enemy, pulse ? '#f1b37c' : '#a9c4a2', 3);
      if (pulse) { context.fillStyle = '#242424'; context.fillRect(enemy.x * CELL + 7, enemy.y * CELL + 7, 6, 6); }
    });
    state.snake.forEach((part, index) => drawPixelCell(part, index === 0 ? '#f4f4ef' : '#8ab6ad', index === 0 ? 2 : 3));
  }

  function setDirection(next) {
    const current = directions[state.direction];
    const candidate = directions[next];
    if (!candidate || (current.x + candidate.x === 0 && current.y + candidate.y === 0)) return;
    state.nextDirection = next;
  }

  function resetSnake() {
    state.snake = [{ x: 12, y: 12 }, { x: 11, y: 12 }, { x: 10, y: 12 }];
    state.direction = 'right';
    state.nextDirection = 'right';
  }

  function clearTimers() {
    if (state.gameTimer) clearInterval(state.gameTimer);
    if (state.enemyTimer) clearInterval(state.enemyTimer);
    state.gameTimer = null;
    state.enemyTimer = null;
  }

  function resetGame() {
    clearTimers();
    resetSnake();
    state.food = null; state.enemies = []; state.score = 0; state.lives = 3; state.running = false;
    state.paused = false; state.gameOver = false; state.spawnClock = 0; state.enemyStep = 0; state.lastHitAt = 0;
    placeFood(); updateStats(); draw();
    overlay.hidden = true; pauseButton.disabled = true; pauseButton.textContent = '일시정지';
    startButton.disabled = false; setStatus('시작 버튼을 누르면 자동으로 움직입니다. 방향키, WASD 또는 스와이프를 사용하세요.');
  }

  function startGame() {
    if (state.gameOver) resetGame();
    if (state.running) return;
    state.running = true; state.paused = false;
    startButton.disabled = true; pauseButton.disabled = false; setStatus('게임 진행 중 · 방향을 바꿔 보세요.');
    state.gameTimer = setInterval(step, STEP_MS);
    state.enemyTimer = setInterval(enemyClock, 250);
  }

  function togglePause() {
    if (!state.running || state.gameOver) return;
    state.paused = !state.paused;
    pauseButton.textContent = state.paused ? '계속하기' : '일시정지';
    setStatus(state.paused ? '일시정지 중입니다.' : '게임 진행 중 · 방향을 바꿔 보세요.');
  }

  function finishGame() {
    clearTimers(); state.running = false; state.gameOver = true; state.paused = false;
    pauseButton.disabled = true; startButton.disabled = false; overlayTitle.textContent = '게임 오버';
    overlayMessage.textContent = `최종 점수 ${state.score} · 최고 점수 ${state.highScore}`; overlay.hidden = false;
    setStatus('게임이 끝났습니다. 재시작 버튼으로 다시 도전하세요.');
  }

  function loseLife(reason) {
    const now = Date.now();
    if (now - state.lastHitAt < 800 || state.gameOver) return;
    state.lastHitAt = now; state.lives -= 1; updateStats();
    if (state.lives <= 0) { finishGame(); return; }
    resetSnake(); setStatus(`${reason} 목숨이 1개 줄었습니다.`);
  }

  function moveEnemies() {
    const moves = Object.values(directions);
    state.enemies.forEach((enemy) => {
      const options = moves.map((move) => ({ x: enemy.x + move.x, y: enemy.y + move.y })).filter((cell) => cell.x >= 0 && cell.x < GRID && cell.y >= 0 && cell.y < GRID);
      const next = options[Math.floor(Math.random() * options.length)];
      if (next && !state.snake.some((part) => sameCell(part, next))) { enemy.x = next.x; enemy.y = next.y; }
    });
  }

  function spawnEnemy() {
    if (state.enemies.length >= ENEMY_LIMIT) return;
    let cell = randomCell();
    for (let attempt = 0; attempt < 100 && isOccupied(cell); attempt += 1) cell = randomCell();
    state.enemies.push({ id: state.enemyId++, x: cell.x, y: cell.y, explodeAt: Date.now() + ENEMY_LIFETIME_MS });
  }

  function enemyClock() {
    if (!state.running || state.paused) return;
    state.spawnClock += 250;
    if (state.spawnClock >= ENEMY_SPAWN_MS) { state.spawnClock = 0; spawnEnemy(); }
    const now = Date.now();
    state.enemies = state.enemies.filter((enemy) => {
      if (now < enemy.explodeAt) return true;
      if (distance(state.snake[0], enemy) <= EXPLOSION_RADIUS) loseLife('적이 가까이에서 폭발했습니다.');
      return false;
    });
    state.enemyStep += 1;
    if (state.enemyStep >= 4) { state.enemyStep = 0; moveEnemies(); }
    draw();
  }

  function step() {
    if (!state.running || state.paused || state.gameOver) return;
    state.direction = state.nextDirection;
    const vector = directions[state.direction];
    const head = { x: state.snake[0].x + vector.x, y: state.snake[0].y + vector.y };
    if (head.x < 0 || head.x >= GRID || head.y < 0 || head.y >= GRID) { loseLife('벽에 부딪혔습니다.'); draw(); return; }
    const willEat = sameCell(head, state.food);
    const bodyToCheck = willEat ? state.snake : state.snake.slice(0, -1);
    if (bodyToCheck.some((part) => sameCell(part, head))) { loseLife('몸에 부딪혔습니다.'); draw(); return; }
    if (state.enemies.some((enemy) => sameCell(enemy, head))) { loseLife('적과 부딪혔습니다.'); draw(); return; }
    state.snake.unshift(head);
    if (willEat) { state.score += 10; if (state.score > state.highScore) { state.highScore = state.score; localStorage.setItem(HIGH_SCORE_KEY, String(state.highScore)); } placeFood(); updateStats(); }
    else state.snake.pop();
    draw();
  }

  function handleKey(event) {
    const next = keyDirections[event.key];
    if (next) { event.preventDefault(); setDirection(next); }
    if (event.key === ' ' && state.running) { event.preventDefault(); togglePause(); }
  }

  function handleSwipe(start, end) {
    const dx = end.x - start.x; const dy = end.y - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) setDirection(dx > 0 ? 'right' : 'left');
    else setDirection(dy > 0 ? 'down' : 'up');
  }

  if (toggle && navigation) {
    toggle.addEventListener('click', () => { const open = navigation.classList.toggle('is-open'); toggle.setAttribute('aria-expanded', String(open)); });
    navigation.addEventListener('click', (event) => { if (event.target.matches('a')) { navigation.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); } });
  }
  document.addEventListener('keydown', handleKey);
  startButton.addEventListener('click', startGame);
  pauseButton.addEventListener('click', togglePause);
  restartButton.addEventListener('click', resetGame);
  overlayRestart.addEventListener('click', () => { resetGame(); startGame(); });
  document.querySelectorAll('.direction-button').forEach((button) => button.addEventListener('click', () => setDirection(button.dataset.direction)));
  let touchStart = null;
  gameStage.addEventListener('touchstart', (event) => { const touch = event.changedTouches[0]; touchStart = { x: touch.clientX, y: touch.clientY }; }, { passive: true });
  gameStage.addEventListener('touchend', (event) => { if (!touchStart) return; const touch = event.changedTouches[0]; handleSwipe(touchStart, { x: touch.clientX, y: touch.clientY }); touchStart = null; }, { passive: true });
  resetGame();
})();
