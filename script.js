// ==========================================
// IMÁGENES DE OBSTÁCULOS
// ==========================================
const obstacleImages = [
    'images/obstacle1.png',
    'images/obstacle2.png',
    'images/obstacle3.png',
    'images/obstacle4.png',
    'images/obstacle5.jpeg',
    'images/obstacle6.png'
];

// ==========================================
// ELEMENTOS DEL DOM
// ==========================================
const world = document.getElementById('world');
const trafficLayer = document.getElementById('traffic-layer');
const ground = document.getElementById('ground');
const laneLines = document.querySelectorAll('.lane-line');
const playerElement = document.getElementById('player');
const scoreElement = document.getElementById('score-value');
const speedElement = document.getElementById('speed-value');
const highscoreElement = document.getElementById('highscore-value');
const gameOverScreen = document.getElementById('game-over');
const pauseScreen = document.getElementById('pause-screen');
const finalScoreElement = document.getElementById('final-score');
const finalHighscoreElement = document.getElementById('final-highscore');
const newRecordElement = document.getElementById('new-record');
const restartButton = document.getElementById('restart-button');
const resumeButton = document.getElementById('resume-button');
const pauseButton = document.getElementById('pause-button');
const startScreen = document.getElementById('start-screen');
const startButton = document.getElementById('start-button');
const collisionFlash = document.getElementById('collision-flash');
const gameContainer = document.getElementById('game-container');
const touchControls = document.getElementById('touch-controls');
const bgCanvas = document.getElementById('bg-canvas');
const crashedFace = document.getElementById('crashed-face');
const playerShadow = document.getElementById('player-shadow');
const shieldIndicator = document.getElementById('shield-indicator');
const dangerWarning = document.getElementById('danger-warning');

const btnLeft = document.getElementById('btn-left');
const btnRight = document.getElementById('btn-right');
const btnJump = document.getElementById('btn-jump');

// ==========================================
// VARIABLES DEL JUEGO
// ==========================================
let isGameRunning = false;
let isPaused = false;
let resumeAfterVisibility = false;
let focusBeforePause = null;
let score = 0;
let highScore = parseInt(localStorage.getItem('fuckPeladasHighScore')) || 0;
let gameSpeed = 8;
const BASE_SPEED = 8;
const MAX_SPEED = 18;
const TARGET_FRAME_MS = 1000 / 60;
let obstacleTimer = null;
let pickupTimer = null;
let nextObstacleAt = 0;
let nextPickupAt = 0;
let remainingSpawnDelay = 0;
let remainingPickupDelay = 0;
let gameLoop = null;
let lastFrameTime = 0;
let lastObstacleImageIndex = -1;
let lastCrashedImage = '';
let lastObstacleLane = null;
let repeatedObstacleLaneCount = 0;
let recentObstacleLanes = [];
let hasShield = false;

// Jugador
let playerX = 0;
let playerY = 0;
let velocityY = 0;
let velocityX = 0;
const gravity = 1.4;
const jumpPower = 22;
const playerSpeed = 13;
const groundY = 0;
const lanes = [-180, 0, 180];
const swipeThreshold = 32;
const PLAYER_HALF_WIDTH = 28;
const PLAYER_HALF_HEIGHT = 40;
const OBSTACLE_HALF_WIDTH = 46;
const OBSTACLE_HALF_HEIGHT = 58;
const OBSTACLE_SPAWN_Z = -1500;
const OBSTACLE_WARNING_Z = -900;
const OBSTACLE_IMMINENT_Z = -300;
const RUNNER_CENTER_FROM_BOTTOM = 66;

// Teclas
const keys = { left: false, right: false };
let touchStart = null;

// Obstáculos
let obstacles = [];
let pickups = [];
let groundOffsetZ = 0;

// ==========================================
// FONDO ANIMADO — ESTRELLAS (suave)
// ==========================================
const bgCtx = bgCanvas.getContext('2d');
let stars = [];
let backgroundFrame = null;
let backgroundWidth = 0;
let backgroundHeight = 0;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function initBackground() {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    backgroundWidth = window.innerWidth;
    backgroundHeight = window.innerHeight;
    bgCanvas.width = Math.round(backgroundWidth * pixelRatio);
    bgCanvas.height = Math.round(backgroundHeight * pixelRatio);
    bgCtx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    stars = [];

    const count = Math.min(180, Math.floor((backgroundWidth * backgroundHeight) / 6500));
    for (let i = 0; i < count; i++) {
        stars.push({
            x: Math.random() * backgroundWidth,
            y: Math.random() * backgroundHeight,
            r: Math.random() * 1.4 + 0.3,
            twinkleSpeed: Math.random() * 0.008 + 0.002, // MUY suave
            twinklePhase: Math.random() * Math.PI * 2,
            baseAlpha: Math.random() * 0.5 + 0.15
        });
    }
}

function drawBackground(time) {
    bgCtx.clearRect(0, 0, backgroundWidth, backgroundHeight);

    const nebGrad = bgCtx.createRadialGradient(
        backgroundWidth * 0.3, backgroundHeight * 0.35, 0,
        backgroundWidth * 0.3, backgroundHeight * 0.35, backgroundWidth * 0.45
    );
    nebGrad.addColorStop(0, 'rgba(40, 0, 80, 0.06)');
    nebGrad.addColorStop(1, 'transparent');
    bgCtx.fillStyle = nebGrad;
    bgCtx.fillRect(0, 0, bgCanvas.width, bgCanvas.height);

    stars.forEach(s => {
        const alpha = reducedMotion.matches
            ? s.baseAlpha
            : s.baseAlpha + Math.sin(time * s.twinkleSpeed + s.twinklePhase) * 0.15;
        bgCtx.beginPath();
        bgCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        bgCtx.fillStyle = `rgba(255,255,255,${Math.max(0.05, alpha)})`;
        bgCtx.fill();
    });

    if (!reducedMotion.matches && !document.hidden) {
        backgroundFrame = requestAnimationFrame(drawBackground);
    }
}

initBackground();
drawBackground(performance.now());
window.addEventListener('resize', () => {
    initBackground();
    if (backgroundFrame !== null) cancelAnimationFrame(backgroundFrame);
    drawBackground(performance.now());
});
reducedMotion.addEventListener('change', () => {
    if (backgroundFrame !== null) cancelAnimationFrame(backgroundFrame);
    drawBackground(performance.now());
});

// ==========================================
// INIT
// ==========================================
highscoreElement.innerText = highScore;

function init() {
    cancelAnimationFrame(gameLoop);
    clearTimeout(obstacleTimer);
    clearTimeout(pickupTimer);
    isGameRunning = true;
    isPaused = false;
    resumeAfterVisibility = false;
    remainingSpawnDelay = 0;
    remainingPickupDelay = 0;
    score = 0;
    gameSpeed = BASE_SPEED;
    playerX = 0;
    playerY = groundY;
    velocityY = 0;
    velocityX = 0;
    playerElement.classList.add('running');
    lastCrashedImage = '';
    lastObstacleLane = null;
    repeatedObstacleLaneCount = 0;
    recentObstacleLanes = [];
    hasShield = false;
    keys.left = false;
    keys.right = false;
    touchStart = null;

    obstacles.forEach(obs => obs.element.remove());
    obstacles = [];
    pickups.forEach(pickup => pickup.element.remove());
    pickups = [];

    document.querySelectorAll('.collision-particle').forEach(p => p.remove());

    playerElement.classList.remove('shielded');
    shieldIndicator.classList.add('hidden');
    dangerWarning.classList.add('hidden');
    dangerWarning.classList.remove('imminent');
    dangerWarning.textContent = '';
    scoreElement.innerText = '0';
    speedElement.innerText = '1.0x';
    gameOverScreen.classList.add('hidden');
    pauseScreen.classList.add('hidden');
    startScreen.classList.add('hidden');
    touchControls.classList.remove('hidden');
    updatePauseButton();

    collisionFlash.classList.remove('active');
    collisionFlash.classList.remove('shield-break');
    collisionFlash.style.opacity = '0';
    gameContainer.classList.remove('screen-shake');

    lastFrameTime = performance.now();
    gameLoop = requestAnimationFrame(update);
    scheduleNextObstacle(0);
    scheduleNextPickup();
}

function updatePauseButton() {
    pauseButton.textContent = isPaused ? '▶' : 'Ⅱ';
    pauseButton.setAttribute('aria-label', isPaused ? 'Reanudar partida' : 'Pausar partida');
    pauseButton.setAttribute('aria-pressed', String(isPaused));
}

function pauseGame() {
    if (!isGameRunning) return;

    focusBeforePause = document.activeElement;
    isGameRunning = false;
    isPaused = true;
    cancelAnimationFrame(gameLoop);
    clearTimeout(obstacleTimer);
    clearTimeout(pickupTimer);
    remainingSpawnDelay = Math.max(0, nextObstacleAt - performance.now());
    remainingPickupDelay = Math.max(0, nextPickupAt - performance.now());
    keys.left = false;
    keys.right = false;
    playerElement.classList.remove('running');
    touchStart = null;
    pauseScreen.classList.remove('hidden');
    updatePauseButton();
    resumeButton.focus({ preventScroll: true });
}

function resumeGame() {
    if (!isPaused) return;

    const elementToRestoreFocus = focusBeforePause;
    focusBeforePause = null;
    isPaused = false;
    isGameRunning = true;
    playerElement.classList.add('running');
    pauseScreen.classList.add('hidden');
    lastFrameTime = performance.now();
    gameLoop = requestAnimationFrame(update);
    scheduleNextObstacle(remainingSpawnDelay);
    scheduleNextPickup(remainingPickupDelay);
    remainingSpawnDelay = 0;
    remainingPickupDelay = 0;
    updatePauseButton();
    if (elementToRestoreFocus instanceof HTMLElement
        && elementToRestoreFocus !== document.body
        && elementToRestoreFocus !== document.documentElement
        && elementToRestoreFocus.getClientRects().length > 0) {
        elementToRestoreFocus.focus({ preventScroll: true });
    } else if (pauseButton.getClientRects().length > 0) {
        pauseButton.focus({ preventScroll: true });
    }
}

// ==========================================
// GAME LOOP
// ==========================================
function update(timestamp) {
    if (!isGameRunning) return;

    const frameScale = clamp((timestamp - lastFrameTime) / TARGET_FRAME_MS, 0, 3);
    lastFrameTime = timestamp;
    const previousX = playerX;
    const previousY = playerY;

    // Movimiento lateral suave
    const steering = 1 - Math.pow(0.78, frameScale);
    if (keys.left) velocityX = lerp(velocityX, -playerSpeed, steering);
    else if (keys.right) velocityX = lerp(velocityX, playerSpeed, steering);
    else velocityX *= Math.pow(0.8, frameScale);

    if (Math.abs(velocityX) < 0.4) velocityX = 0;

    playerX += velocityX * frameScale;
    playerX = clamp(playerX, -280, 280);

    // Salto
    velocityY -= gravity * frameScale;
    playerY += velocityY * frameScale;

    if (playerY <= groundY) {
        playerY = groundY;
        velocityY = 0;
        playerElement.classList.remove('jumping');
    }

    // Actualizar mundo 3D — mover la cámara lateral
    world.style.transform = `translate3d(${-playerX}px, ${playerY}px, 0)`;

    // Jugador visual (inclinación)
    const tilt = clamp(velocityX * 1.2, -20, 20);
    playerElement.style.transform = `translateY(${-playerY}px) rotateZ(${tilt}deg)`;

    // Sombra del jugador
    if (playerShadow) {
        const shadowScale = Math.max(0.3, 1 - (playerY / 250));
        playerShadow.style.transform = `translateX(-50%) scale(${shadowScale})`;
        playerShadow.style.opacity = shadowScale * 0.7;
    }

    // Mover suelo — velocidad reducida para no marear
    groundOffsetZ = (groundOffsetZ + gameSpeed * 1.1 * frameScale) % 70;
    ground.style.transform = `rotateX(85deg) translateZ(-50px) translateY(${groundOffsetZ}px)`;
    laneLines.forEach(line => { line.style.backgroundPositionY = `${groundOffsetZ}px`; });

    // Los núcleos de escudo se pueden recoger aunque el obstáculo esté pasando en el mismo fotograma.
    for (let i = pickups.length - 1; i >= 0; i--) {
        const pickup = pickups[i];
        pickup.previousZ = pickup.z;
        pickup.z += gameSpeed * frameScale;
        pickup.element.style.transform = getProjectedTransform(pickup.x, pickup.y, pickup.z);
        pickup.element.style.opacity = getDepthOpacity(pickup.z);

        const crossingProgress = getCrossingProgress(pickup.previousZ, pickup.z);
        if (crossingProgress !== null) {
            const playerXAtCrossing = lerp(previousX, playerX, crossingProgress);
            if (Math.abs(pickup.x - playerXAtCrossing) <= 45) {
                pickup.element.remove();
                pickups.splice(i, 1);
                collectShield();
                continue;
            }
        }

        if (pickup.z > 500) {
            pickup.element.remove();
            pickups.splice(i, 1);
        }
    }

    // ==========================================
    // ACTUALIZAR OBSTÁCULOS
    // ==========================================
    for (let i = obstacles.length - 1; i >= 0; i--) {
        let obs = obstacles[i];
        obs.previousZ = obs.z;
        obs.z += gameSpeed * frameScale;

        // Keep the obstacle on the runner's ground line; perspective carries it
        // from the horizon down to the player as it approaches the camera.
        obs.element.style.transform = getProjectedTransform(obs.x, obs.y, obs.z);
        obs.element.style.opacity = getObstacleOpacity(obs.z);
        obs.element.classList.toggle('approaching', obs.z >= OBSTACLE_WARNING_Z);
        obs.element.classList.toggle('imminent', obs.z >= OBSTACLE_IMMINENT_Z);

        // ==========================================
        // COLISIÓN
        // ==========================================
        // Comprueba el volumen de profundidad para no omitir colisiones entre fotogramas.
        const crossingProgress = getCrossingProgress(obs.previousZ, obs.z);
        if (crossingProgress !== null && !obs.hit) {
            const playerXAtCrossing = lerp(previousX, playerX, crossingProgress);
            const playerYAtCrossing = lerp(previousY, playerY, crossingProgress);
            const hitX = Math.abs(obs.x - playerXAtCrossing)
                <= PLAYER_HALF_WIDTH + OBSTACLE_HALF_WIDTH;
            const hitY = playerYAtCrossing < PLAYER_HALF_HEIGHT + OBSTACLE_HALF_HEIGHT;

            if (hitX && hitY) {
                obs.hit = true;
                obs.element.classList.add('hit');
                if (hasShield) {
                    consumeShield();
                } else {
                    lastCrashedImage = obs.imageSrc;
                    triggerCollision();
                    return;
                }
            }
        }

        // Eliminar si ya pasó la cámara
        if (obs.z > 500) {
            obs.element.remove();
            obstacles.splice(i, 1);
        }
    }

    const activeThreat = obstacles.find(obs => {
        if (obs.z < OBSTACLE_WARNING_Z
            || obs.z > 80
            || Math.abs(obs.x - playerX) > PLAYER_HALF_WIDTH + OBSTACLE_HALF_WIDTH) {
            return false;
        }

        const framesToImpact = Math.max(0, -obs.z / gameSpeed);
        const projectedPlayerY = playerY + velocityY * framesToImpact
            - gravity * framesToImpact * (framesToImpact + 1) / 2;
        return projectedPlayerY < PLAYER_HALF_HEIGHT + OBSTACLE_HALF_HEIGHT;
    });
    if (activeThreat) {
        const imminent = activeThreat.z >= OBSTACLE_IMMINENT_Z;
        dangerWarning.textContent = imminent
            ? '¡PELIGRO! A PUNTO DE CHOCAR'
            : 'OBSTÁCULO EN TU CARRIL';
        dangerWarning.classList.toggle('imminent', imminent);
        dangerWarning.classList.remove('hidden');
    } else {
        dangerWarning.classList.add('hidden');
        dangerWarning.classList.remove('imminent');
        dangerWarning.textContent = '';
    }

    // Puntuación y dificultad
    score += 0.1 * frameScale;
    const displayScore = Math.floor(score);
    scoreElement.innerText = displayScore;

    // Dificultad aumenta muy gradualmente
    gameSpeed = Math.min(BASE_SPEED + score * 0.03, MAX_SPEED);
    speedElement.innerText = (gameSpeed / BASE_SPEED).toFixed(1) + 'x';

    gameLoop = requestAnimationFrame(update);
}

// ==========================================
// HELPERS
// ==========================================
function lerp(a, b, t) { return a + (b - a) * t; }
function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }

function getProjectedTransform(x, y, z) {
    const height = gameContainer.clientHeight;
    const perspective = 700 / (700 - z);
    const perspectiveOriginY = height * 0.42;
    const objectCenterY = height / 2 - y + playerY;
    const projectedY = perspectiveOriginY + (objectCenterY - perspectiveOriginY) * perspective;
    return `translate3d(${(x - playerX) * perspective}px, ${projectedY - height / 2}px, 0) scale(${perspective})`;
}

function getCrossingProgress(previousZ, currentZ) {
    if (previousZ > 50 || currentZ < -50) return null;

    const distance = currentZ - previousZ;
    if (distance === 0) return 0;
    const collisionZ = clamp(0, previousZ, currentZ);
    return clamp((collisionZ - previousZ) / distance, 0, 1);
}

function getDepthOpacity(z) {
    if (z < -1800) return '0';
    if (z < -800) return ((z + 1800) / 1000).toFixed(2);
    return '1';
}

function getObstacleOpacity(z) {
    if (z < OBSTACLE_SPAWN_Z) return '0';
    const approachProgress = clamp((z - OBSTACLE_SPAWN_Z) / 800, 0, 1);
    return (0.52 + approachProgress * 0.48).toFixed(2);
}

function collectShield() {
    hasShield = true;
    playerElement.classList.add('shielded');
    shieldIndicator.classList.remove('hidden');
    score += 10;
    scoreElement.innerText = Math.floor(score);
    if (navigator.vibrate) navigator.vibrate(24);
}

function consumeShield() {
    hasShield = false;
    playerElement.classList.remove('shielded');
    shieldIndicator.classList.add('hidden');
    score += 5;
    scoreElement.innerText = Math.floor(score);

    collisionFlash.classList.remove('shield-break');
    void collisionFlash.offsetWidth;
    collisionFlash.classList.add('shield-break');
    setTimeout(() => collisionFlash.classList.remove('shield-break'), 500);
    if (navigator.vibrate) navigator.vibrate([35, 25, 55]);
}

// ==========================================
// SALTO
// ==========================================
function jump() {
    if (!isGameRunning) return;
    if (playerY === groundY) {
        velocityY = jumpPower;
        playerElement.classList.add('jumping');
    }
}

// ==========================================
// SPAWN DE OBSTÁCULOS
// ==========================================
function getRandomObstacleImage() {
    let index;
    do {
        index = Math.floor(Math.random() * obstacleImages.length);
    } while (index === lastObstacleImageIndex && obstacleImages.length > 1);
    lastObstacleImageIndex = index;
    return obstacleImages[index];
}

function spawnObstacle() {
    if (!isGameRunning) return;

    const obstacleEl = document.createElement('div');
    obstacleEl.classList.add('obstacle');

    const imageSrc = getRandomObstacleImage();
    const img = document.createElement('img');
    img.src = imageSrc;
    img.alt = 'Pelada';
    img.draggable = false;
    obstacleEl.appendChild(img);

    const lastTwoLanesDiffer = recentObstacleLanes.length === 2
        && recentObstacleLanes[0] !== recentObstacleLanes[1];
    let availableLanes = lastTwoLanesDiffer
        ? lanes.filter(lane => recentObstacleLanes.includes(lane))
        : lanes;
    if (repeatedObstacleLaneCount >= 2) {
        availableLanes = availableLanes.filter(lane => lane !== lastObstacleLane);
    }
    const randomLane = availableLanes[Math.floor(Math.random() * availableLanes.length)];
    repeatedObstacleLaneCount = randomLane === lastObstacleLane
        ? repeatedObstacleLaneCount + 1
        : 1;
    lastObstacleLane = randomLane;
    recentObstacleLanes.push(randomLane);
    if (recentObstacleLanes.length > 2) recentObstacleLanes.shift();

    // At z=0, align the obstacle center with the runner's center. Negative z
    // naturally projects it toward the horizon through the container perspective.
    const obstacleY = gameContainer.clientHeight / 2
        - (gameContainer.clientHeight - RUNNER_CENTER_FROM_BOTTOM);
    obstacleEl.style.opacity = '0.52';

    trafficLayer.appendChild(obstacleEl);

    obstacles.push({
        element: obstacleEl,
        x: randomLane,
        y: obstacleY,
        z: OBSTACLE_SPAWN_Z,
        previousZ: OBSTACLE_SPAWN_Z,
        hit: false,
        imageSrc: imageSrc
    });

    scheduleNextObstacle();
}

function scheduleNextObstacle(delay = getObstacleDelay()) {
    if (!isGameRunning) return;

    clearTimeout(obstacleTimer);
    nextObstacleAt = performance.now() + delay;
    obstacleTimer = setTimeout(spawnObstacle, delay);
}

function getObstacleDelay() {
    const minDelay = Math.max(950, 1200 - score * 2.5);
    const maxDelay = Math.max(1600, 2200 - score * 4);
    return Math.random() * (maxDelay - minDelay) + minDelay;
}

function spawnShieldPickup() {
    if (!isGameRunning) return;

    const element = document.createElement('div');
    element.className = 'shield-pickup';
    element.setAttribute('aria-hidden', 'true');
    const symbol = document.createElement('span');
    symbol.textContent = '✦';
    element.appendChild(symbol);
    element.style.opacity = '0';

    const availableLanes = lanes.filter(lane => lane !== lastObstacleLane);
    const x = availableLanes[Math.floor(Math.random() * availableLanes.length)];
    trafficLayer.appendChild(element);
    pickups.push({
        element,
        x,
        y: 45,
        z: -2000,
        previousZ: -2000
    });

    scheduleNextPickup();
}

function scheduleNextPickup(delay = getPickupDelay()) {
    if (!isGameRunning) return;

    clearTimeout(pickupTimer);
    nextPickupAt = performance.now() + delay;
    pickupTimer = setTimeout(spawnShieldPickup, delay);
}

function getPickupDelay() {
    const minDelay = Math.max(5000, 7500 - score * 5);
    const maxDelay = Math.max(7500, 10000 - score * 4);
    return Math.random() * (maxDelay - minDelay) + minDelay;
}

// ==========================================
// COLISIÓN
// ==========================================
function triggerCollision() {
    isGameRunning = false;
    isPaused = false;
    playerElement.classList.remove('running');
    remainingSpawnDelay = 0;
    remainingPickupDelay = 0;
    keys.left = false;
    keys.right = false;
    touchStart = null;
    cancelAnimationFrame(gameLoop);
    clearTimeout(obstacleTimer);
    clearTimeout(pickupTimer);
    pauseScreen.classList.add('hidden');
    updatePauseButton();

    // Flash rojo
    collisionFlash.classList.add('active');

    // Screen shake
    gameContainer.classList.add('screen-shake');

    // Partículas de explosión
    spawnCollisionParticles();

    // Vibración en móvil
    if (navigator.vibrate) {
        navigator.vibrate([80, 40, 150, 30, 80]);
    }

    setTimeout(() => {
        gameOver();
    }, 600);
}

function spawnCollisionParticles() {
    const container = document.getElementById('ui-layer');
    const colors = ['#ff1744', '#ff6d00', '#ffd600', '#fff', '#ff4081'];
    const playerRect = playerElement.getBoundingClientRect();
    const containerRect = gameContainer.getBoundingClientRect();
    const cx = playerRect.left - containerRect.left + playerRect.width / 2;
    const cy = playerRect.top - containerRect.top + playerRect.height / 2;

    for (let i = 0; i < 18; i++) {
        const p = document.createElement('div');
        p.className = 'collision-particle';
        const angle = (Math.PI * 2 * i) / 18;
        const dist = 30 + Math.random() * 70;
        const tx = Math.cos(angle) * dist;
        const ty = Math.sin(angle) * dist;
        const size = 3 + Math.random() * 5;

        p.style.width = size + 'px';
        p.style.height = size + 'px';
        p.style.left = cx + 'px';
        p.style.top = cy + 'px';
        p.style.background = colors[Math.floor(Math.random() * colors.length)];
        p.style.boxShadow = `0 0 6px ${p.style.background}`;
        p.style.transition = `all ${0.3 + Math.random() * 0.3}s cubic-bezier(0.25, 1, 0.5, 1)`;
        p.style.opacity = '1';

        container.appendChild(p);
        p.offsetHeight; // force reflow

        requestAnimationFrame(() => {
            p.style.transform = `translate(${tx}px, ${ty}px) scale(0.1)`;
            p.style.opacity = '0';
        });

        setTimeout(() => p.remove(), 800);
    }
}

function gameOver() {
    const finalScore = Math.floor(score);
    finalScoreElement.innerText = finalScore;

    obstacles.forEach(obs => obs.element.remove());
    obstacles = [];
    pickups.forEach(pickup => pickup.element.remove());
    pickups = [];

    let isNewRecord = false;
    if (finalScore > highScore) {
        highScore = finalScore;
        localStorage.setItem('fuckPeladasHighScore', highScore);
        highscoreElement.innerText = highScore;
        isNewRecord = true;
    }

    finalHighscoreElement.innerText = highScore;

    // Mostrar la cara que te mató
    crashedFace.innerHTML = '';
    if (lastCrashedImage) {
        const img = document.createElement('img');
        img.src = lastCrashedImage;
        img.alt = 'La pelada que te mató';
        crashedFace.appendChild(img);
    }

    if (isNewRecord) {
        newRecordElement.classList.remove('hidden');
    } else {
        newRecordElement.classList.add('hidden');
    }

    gameOverScreen.classList.remove('hidden');
    pauseScreen.classList.add('hidden');
    touchControls.classList.add('hidden');
}

// ==========================================
// CONTROLES
// ==========================================
window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') {
        e.preventDefault();
        if (isGameRunning) pauseGame();
        else if (isPaused) resumeGame();
        return;
    }

    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        if (isGameRunning) {
            jump();
        } else if (isPaused) {
            resumeGame();
        } else if (!startScreen.classList.contains('hidden')) {
            init();
        } else if (!gameOverScreen.classList.contains('hidden')) {
            init();
        }
        return;
    }

    if (!isGameRunning) return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = true;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = true;
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
    if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
});

gameContainer.addEventListener('pointerdown', (e) => {
    if (!isGameRunning || e.pointerType === 'mouse') return;
    touchStart = { x: e.clientX, y: e.clientY, pointerId: e.pointerId };
    gameContainer.setPointerCapture(e.pointerId);
});

gameContainer.addEventListener('pointerup', (e) => {
    if (!touchStart || touchStart.pointerId !== e.pointerId) return;
    const deltaX = e.clientX - touchStart.x;
    const deltaY = e.clientY - touchStart.y;
    touchStart = null;

    if (Math.max(Math.abs(deltaX), Math.abs(deltaY)) < swipeThreshold) return;
    if (Math.abs(deltaX) > Math.abs(deltaY)) {
        const laneIndex = lanes.reduce((nearest, lane, index) =>
            Math.abs(lane - playerX) < Math.abs(lanes[nearest] - playerX) ? index : nearest, 0);
        const nextLane = clamp(laneIndex + (deltaX < 0 ? -1 : 1), 0, lanes.length - 1);
        playerX = lanes[nextLane];
        velocityX = 0;
        keys.left = false;
        keys.right = false;
    } else if (deltaY < 0) {
        jump();
    }
});

gameContainer.addEventListener('pointercancel', () => { touchStart = null; });

function bindDirectionButton(button, direction) {
    const release = (e) => {
        keys[direction] = false;
        if (button.hasPointerCapture(e.pointerId)) button.releasePointerCapture(e.pointerId);
    };

    button.addEventListener('pointerdown', (e) => {
        if (!isGameRunning) return;
        e.preventDefault();
        keys[direction] = true;
        button.setPointerCapture(e.pointerId);
    });
    button.addEventListener('pointerup', release);
    button.addEventListener('pointercancel', release);
    button.addEventListener('lostpointercapture', () => { keys[direction] = false; });
}

bindDirectionButton(btnLeft, 'left');
bindDirectionButton(btnRight, 'right');
btnJump.addEventListener('pointerdown', (e) => {
    if (!isGameRunning) return;
    e.preventDefault();
    jump();
});
btnJump.addEventListener('click', jump);

// Botones
startButton.addEventListener('click', init);
restartButton.addEventListener('click', init);
pauseButton.addEventListener('click', () => {
    if (isPaused) resumeGame();
    else pauseGame();
});
resumeButton.addEventListener('click', resumeGame);
pauseScreen.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') {
        e.preventDefault();
        resumeButton.focus({ preventScroll: true });
    }
});

document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (backgroundFrame !== null) cancelAnimationFrame(backgroundFrame);
        if (isGameRunning) {
            resumeAfterVisibility = true;
            pauseGame();
        }
        return;
    }

    drawBackground(performance.now());
    if (resumeAfterVisibility) {
        resumeAfterVisibility = false;
        resumeGame();
    }
});

window.addEventListener('blur', () => {
    if (isGameRunning) {
        resumeAfterVisibility = true;
        pauseGame();
    }
});

window.addEventListener('focus', () => {
    if (!document.hidden && resumeAfterVisibility) {
        resumeAfterVisibility = false;
        resumeGame();
    }
});
