const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const GRAVITY = 0.8;
const JUMP_FORCE = -13;
const GROUND_Y = 320;
const OBSTACLE_SPEED = 6;
const TREAT_SPEED = 6;

const CAT_DRAW_W = 80;
const CAT_DRAW_H = 80;

const PARTICLES = [];

// Рождественная музыка (Web Audio API, без внешних файлов)
let audioCtx;
let isMusicPlaying = false;
let melodyTimeout;

const MELODY = [
    { note: 523, dur: 250 }, { note: 523, dur: 250 }, { note: 523, dur: 250 }, { note: 523, dur: 500 },
    { note: 587, dur: 250 }, { note: 587, dur: 250 }, { note: 587, dur: 500 },
    { note: 659, dur: 250 }, { note: 659, dur: 250 }, { note: 659, dur: 250 }, { note: 659, dur: 500 },
    { note: 587, dur: 250 }, { note: 587, dur: 250 }, { note: 587, dur: 500 },
    { note: 523, dur: 250 }, { note: 523, dur: 250 }, { note: 523, dur: 250 }, { note: 523, dur: 500 },
    { note: 494, dur: 250 }, { note: 494, dur: 250 }, { note: 494, dur: 250 }, { note: 494, dur: 500 },
    { note: 440, dur: 250 }, { note: 440, dur: 250 }, { note: 440, dur: 250 }, { note: 440, dur: 500 },
    { note: 392, dur: 250 }, { note: 392, dur: 250 }, { note: 392, dur: 250 }, { note: 392, dur: 500 }
];

function initAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
}

function playNote(freq, duration) {
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration / 1000);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration / 1000);
}

function startMusic() {
    if (isMusicPlaying || !audioCtx) return;
    isMusicPlaying = true;
    let i = 0;
    function next() {
        if (!isMusicPlaying) return;
        if (i < MELODY.length) {
            playNote(MELODY[i].note, MELODY[i].dur);
            i++;
            melodyTimeout = setTimeout(next, MELODY[i - 1].dur + 50);
        } else {
            i = 0;
            melodyTimeout = setTimeout(next, 500);
        }
    }
    next();
}

function stopMusic() {
    isMusicPlaying = false;
    if (melodyTimeout) clearTimeout(melodyTimeout);
}

const TREAT_TYPES = [
    { name: 'Мандарин', color: '#ffa500' },
    { name: 'Пряничный человечек', color: '#cd853f' },
    { name: 'Леденец', color: '#e91e63' }
];

let gameState = 'start';
let score = 0;
let highScore = 0;
let frameCount = 0;
let obstacleTimer = 0;

const cat = {
    x: 100,
    y: GROUND_Y - 60,
    width: 50,
    height: 60,
    vy: 0,
    grounded: true,
    crouching: false,
    frame: 0,
    animTimer: 0
};

const catImg = {
    run1: new Image(),
    run2: new Image(),
    jump: new Image(),
    low1: new Image(),
    low2: new Image()
};
catImg.run1.src = 'source/run 1.png';
catImg.run2.src = 'source/run 2.png';
catImg.jump.src = 'source/jump.png';
catImg.low1.src = 'source/low 1.png';
catImg.low2.src = 'source/low 2.png';

const obstacles = [];
const snowflakes = [];
const treats = [];
let treatTimer = 0;

function handleJump() {
    if (gameState === 'start') {
        startGame();
    } else if (gameState === 'playing' && cat.grounded && !cat.crouching) {
        cat.vy = JUMP_FORCE;
        cat.grounded = false;
    } else if (gameState === 'gameOver') {
        startGame();
    }
}

window.addEventListener('keydown', (e) => {
    if (e.code === 'Space' || e.code === 'ArrowUp') {
        e.preventDefault();
        handleJump();
    } else if (e.code === 'ArrowDown' && gameState === 'playing' && cat.grounded && !cat.crouching) {
        cat.crouching = true;
        cat.frame = 0;
        cat.animTimer = 0;
    }
});

window.addEventListener('keyup', (e) => {
    if (e.code === 'ArrowDown') {
        cat.crouching = false;
    }
});

document.getElementById('startBtn').addEventListener('click', handleJump);
document.getElementById('restartBtn').addEventListener('click', handleJump);

function startGame() {
    initAudio();
    gameState = 'playing';
    score = 0;
    frameCount = 0;
    obstacleTimer = 0;
    obstacles.length = 0;
    treats.length = 0;
    treatTimer = 0;
    cat.y = GROUND_Y - cat.height;
    cat.vy = 0;
    cat.grounded = true;
    cat.crouching = false;
    cat.frame = 0;
    cat.animTimer = 0;
    document.getElementById('startScreen').classList.add('hidden');
    document.getElementById('gameOverScreen').classList.add('hidden');
    document.getElementById('score').textContent = '0';
    startMusic();
    gameLoop();
}

function gameOver() {
    gameState = 'gameOver';
    stopMusic();
    if (score > highScore) {
        highScore = score;
        document.getElementById('highScore').textContent = Math.floor(highScore);
    }
    document.getElementById('finalScore').textContent = Math.floor(score);
    document.getElementById('gameOverScreen').classList.remove('hidden');
}

function spawnObstacle() {
    const types = ['tree', 'gift'];
    const type = types[Math.floor(Math.random() * types.length)];
    let width, height;

    if (type === 'ball') {
        width = 32;
        height = 32;
    } else if (type === 'tree') {
        width = 42;
        height = 52;
    } else {
        width = 42;
        height = 32;
    }

    obstacles.push({
        x: canvas.width,
        y: GROUND_Y - height,
        width,
        height,
        type,
        passed: false
    });
}

function spawnTreat() {
    const type = TREAT_TYPES[Math.floor(Math.random() * TREAT_TYPES.length)];
    const size = 26;
    const groundOffset = Math.floor(Math.random() * 60);

    treats.push({
        x: canvas.width,
        y: GROUND_Y - size - groundOffset,
        width: size,
        height: size,
        type
    });
}

function update() {
    cat.vy += GRAVITY;
    cat.y += cat.vy;

    if (cat.y > GROUND_Y - cat.height) {
        cat.y = GROUND_Y - cat.height;
        cat.vy = 0;
        cat.grounded = true;
    }

    cat.animTimer++;
    if (cat.animTimer > 4) {
        cat.animTimer = 0;
        cat.frame = cat.frame === 0 ? 1 : 0;
    }

    // Эффекты при беге и прыжке
    if (cat.grounded && !cat.crouching && frameCount % 3 === 0) {
        for (let k = 0; k < 2; k++) {
            PARTICLES.push({
                x: cat.x + cat.width / 2 + (Math.random() - 0.5) * 20,
                y: GROUND_Y + 5,
                vx: (Math.random() - 0.5) * 2,
                vy: -2 - Math.random() * 2,
                life: 20 + Math.random() * 15,
                maxLife: 35,
                color: 'rgba(200, 200, 200, 0.6)',
                size: 2 + Math.random() * 3
            });
        }
    }

    if (!cat.grounded && frameCount % 2 === 0) {
        for (let k = 0; k < 3; k++) {
            PARTICLES.push({
                x: cat.x + cat.width / 2,
                y: cat.y + cat.height / 2,
                vx: (Math.random() - 0.5) * 4,
                vy: (Math.random() - 0.5) * 4 - 1,
                life: 30 + Math.random() * 20,
                maxLife: 50,
                color: 'rgba(255, 215, 0, 0.8)',
                size: 3 + Math.random() * 3
            });
        }
    }

    frameCount++;
    obstacleTimer++;

    if (obstacleTimer > 80 + Math.random() * 100) {
        spawnObstacle();
        obstacleTimer = 0;
    }

    treatTimer++;

    if (treatTimer > 40 + Math.random() * 90) {
        spawnTreat();
        treatTimer = 0;
    }

    for (let i = obstacles.length - 1; i >= 0; i--) {
        const obs = obstacles[i];
        obs.x -= OBSTACLE_SPEED;

        if (!obs.passed && obs.x + obs.width < cat.x) {
            obs.passed = true;
        }

        if (obs.x + obs.width < 0) {
            obstacles.splice(i, 1);
        }

        if (
            cat.x < obs.x + obs.width - 12 &&
            cat.x + cat.width - 12 > obs.x &&
            cat.y < obs.y + obs.height - 12 &&
            cat.y + cat.height - 12 > obs.y
        ) {
            gameOver();
        }
    }

    for (let i = treats.length - 1; i >= 0; i--) {
        const treat = treats[i];
        treat.x -= TREAT_SPEED;

        if (
            cat.x < treat.x + treat.width &&
            cat.x + cat.width > treat.x &&
            cat.y < treat.y + treat.height &&
            cat.y + cat.height > treat.y
        ) {
            score += 1;
            document.getElementById('score').textContent = Math.floor(score);
            treats.splice(i, 1);
        } else if (treat.x + treat.width < 0) {
            treats.splice(i, 1);
        }
    }

    if (snowflakes.length < 60) {
        snowflakes.push({
            x: Math.random() * canvas.width,
            y: -10,
            size: Math.random() * 3 + 1,
            speed: Math.random() * 2 + 1
        });
    }

    for (let i = snowflakes.length - 1; i >= 0; i--) {
        const s = snowflakes[i];
        s.y += s.speed;
        s.x += Math.sin(s.y * 0.05) * 0.5;
        if (s.y > canvas.height) {
            snowflakes.splice(i, 1);
        }
    }

    for (let i = PARTICLES.length - 1; i >= 0; i--) {
        const p = PARTICLES[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.15;
        p.life--;
        if (p.life <= 0) {
            PARTICLES.splice(i, 1);
        }
    }
}

function drawCat() {
    let img;
    if (!cat.grounded) {
        img = catImg.jump;
    } else if (cat.crouching) {
        img = cat.frame === 0 ? catImg.low1 : catImg.low2;
    } else {
        img = cat.frame === 0 ? catImg.run1 : catImg.run2;
    }

    const drawX = cat.x - (CAT_DRAW_W - cat.width) / 2;
    const drawY = cat.y + cat.height - CAT_DRAW_H;

    if (img.complete && img.naturalWidth > 0) {
        ctx.drawImage(img, drawX, drawY, CAT_DRAW_W, CAT_DRAW_H);
    } else {
        ctx.fillStyle = '#a8b2b8';
        ctx.fillRect(drawX, drawY, CAT_DRAW_W, CAT_DRAW_H);
    }
}

function drawObstacle(obs) {
    ctx.save();
    ctx.translate(obs.x + obs.width / 2, obs.y + obs.height / 2);

    if (obs.type === 'ball') {
        ctx.fillStyle = '#e91e63';
        ctx.beginPath();
        ctx.arc(0, 0, obs.width / 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.beginPath();
        ctx.arc(-6, -6, 5, 0, Math.PI * 2);
        ctx.fill();
    } else if (obs.type === 'tree') {
        // Ствол
        ctx.fillStyle = '#5d4037';
        ctx.fillRect(-obs.width / 6, obs.height / 4, obs.width / 3, obs.height * 3 / 4);
        // Многослойная ёлка
        const layers = 3;
        for (let l = 0; l < layers; l++) {
            const scale = 1 - l * 0.18;
            const layerW = obs.width * scale;
            const layerH = obs.height * 0.55 / layers;
            const layerY = -obs.height / 2 + l * layerH * 0.9;
            ctx.fillStyle = '#2e7d32';
            ctx.beginPath();
            ctx.moveTo(0, layerY);
            ctx.lineTo(-layerW / 2, layerY + layerH);
            ctx.lineTo(layerW / 2, layerY + layerH);
            ctx.fill();
            // Украшения на слое
            ctx.fillStyle = '#e91e63';
            ctx.beginPath();
            ctx.arc(-layerW / 4, layerY + layerH / 2, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffd700';
            ctx.beginPath();
            ctx.arc(layerW / 4, layerY + layerH / 2 + 4, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#2196f3';
            ctx.beginPath();
            ctx.arc(0, layerY + layerH / 2 - 6, 3, 0, Math.PI * 2);
            ctx.fill();
        }
        // Звезда на вершине
        ctx.fillStyle = '#ffd700';
        ctx.beginPath();
        for (let s = 0; s < 5; s++) {
            const angle = (s * 4 * Math.PI) / 5;
            const r = s % 2 === 0 ? obs.width / 4 : obs.width / 8;
            ctx.lineTo(Math.cos(angle) * r, Math.sin(angle) * r - obs.height / 2 - obs.width / 6);
        }
        ctx.closePath();
        ctx.fill();
    } else {
        ctx.fillStyle = '#2196f3';
        ctx.fillRect(-obs.width / 2, -obs.height / 2, obs.width, obs.height);
        ctx.fillStyle = '#fff';
        ctx.fillRect(-3, -obs.height / 2, 6, obs.height);
        ctx.fillRect(-obs.width / 2, -3, obs.width, 6);
    }

    ctx.restore();
}

function drawTreat(treat) {
    ctx.save();
    const cx = treat.x + treat.width / 2;
    const cy = treat.y + treat.height / 2;
    const w = treat.width;
    const h = treat.height;

    switch (treat.type.name) {
        case 'Мандарин':
    ctx.fillStyle = '#ffa500';
    ctx.beginPath();
    ctx.arc(cx, cy, w / 2, 0, Math.PI * 2);
    ctx.fill();
    // подсветка мандарина
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(cx - w / 5, cy - h / 5, w / 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e68a00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, w / 2 - 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#4caf50';
    ctx.beginPath();
    ctx.moveTo(cx, cy - w / 2);
    ctx.lineTo(cx - 3, cy - w / 2 - 6);
    ctx.lineTo(cx + 3, cy - w / 2 - 6);
    ctx.fill();
    break;

        case 'Пряничный человечек':
            ctx.fillStyle = '#cd853f';
            ctx.beginPath();
            ctx.arc(cx, cy - h / 4, w / 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillRect(cx - w / 4, cy, w / 2, h / 2);
            ctx.fillRect(cx - w / 3, cy + h / 4, w / 6, h / 4);
            ctx.fillRect(cx + w / 6, cy + h / 4, w / 6, h / 4);
            // подсветка пряничного человечка
            ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
            ctx.beginPath();
            ctx.arc(cx - w / 8, cy - h / 4 - w / 8, w / 10, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f0f0f0';
            ctx.beginPath();
            ctx.arc(cx - 4, cy - h / 4 - 2, 2, 0, Math.PI * 2);
            ctx.arc(cx + 4, cy - h / 4 - 2, 2, 0, Math.PI * 2);
            ctx.fill();
            break;

        case 'Леденец': {
            const stripeCount = 8;
            const stripeH = h / stripeCount;
            const hookR = w / 2.5;
            ctx.lineWidth = w / 2;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';

            // Красно-белые полоски тела трости
            for (let k = 0; k < stripeCount; k++) {
                ctx.strokeStyle = k % 2 === 0 ? '#ff4d6d' : '#ffffff';
                ctx.beginPath();
                ctx.moveTo(cx, cy - h / 2 + k * stripeH + stripeH / 2);
                ctx.lineTo(cx, cy + h / 2 - k * stripeH - stripeH / 2);
                ctx.stroke();
            }

            // Крючок трости
            ctx.strokeStyle = '#ff4d6d';
            ctx.lineWidth = w / 2;
            ctx.beginPath();
            ctx.arc(cx, cy - h / 2 + hookR, hookR, 0, Math.PI);
            ctx.stroke();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = w / 4;
            ctx.beginPath();
            ctx.arc(cx, cy - h / 2 + hookR, hookR - w / 8, 0, Math.PI);
            ctx.stroke();

            // Лицо (глаза, рот, щёчки)
            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(cx - w / 5, cy - h / 4, w / 16, 0, Math.PI * 2);
            ctx.arc(cx + w / 5, cy - h / 4, w / 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(cx - w / 5 + w / 32, cy - h / 4 - w / 32, w / 32, 0, Math.PI * 2);
            ctx.arc(cx + w / 5 + w / 32, cy - h / 4 - w / 32, w / 32, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffb6c1';
            ctx.beginPath();
            ctx.arc(cx - w / 4, cy - h / 6, w / 14, 0, Math.PI * 2);
            ctx.arc(cx + w / 4, cy - h / 6, w / 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#000';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(cx, cy - h / 8, w / 8, 0.2 * Math.PI, 0.8 * Math.PI);
            ctx.stroke();

            // Санти-шапка на изгибе трости
            const hatX = cx;
            const hatY = cy - h / 2 + hookR - hookR / 2;
            ctx.fillStyle = '#ff4d6d';
            ctx.beginPath();
            ctx.arc(hatX, hatY, hookR / 2, Math.PI, 2 * Math.PI);
            ctx.lineTo(hatX - hookR / 2, hatY);
            ctx.lineTo(hatX - hookR / 3, hatY - hookR / 2);
            ctx.lineTo(hatX + hookR / 3, hatY - hookR / 2);
            ctx.lineTo(hatX + hookR / 2, hatY);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.moveTo(hatX - hookR / 2, hatY);
            ctx.lineTo(hatX + hookR / 2, hatY);
            ctx.lineTo(hatX, hatY + hookR / 4);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.beginPath();
            ctx.arc(hatX, hatY - hookR / 2 - hookR / 6, hookR / 6, 0, Math.PI * 2);
            ctx.fill();

            // Бант посередине трости
            const bowX = cx;
            const bowY = cy + h / 6;
            ctx.fillStyle = '#4caf50';
            ctx.beginPath();
            ctx.arc(bowX - hookR / 2, bowY, hookR / 3, 0, Math.PI * 2);
            ctx.arc(bowX + hookR / 2, bowY, hookR / 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(bowX - hookR / 2, bowY);
            ctx.lineTo(bowX - hookR, bowY + hookR / 2);
            ctx.lineTo(bowX - hookR / 2, bowY + hookR / 3);
            ctx.fill();
            ctx.beginPath();
            ctx.moveTo(bowX + hookR / 2, bowY);
            ctx.lineTo(bowX + hookR, bowY + hookR / 2);
            ctx.lineTo(bowX + hookR / 2, bowY + hookR / 3);
            ctx.fill();
            // Центр банта
            ctx.fillStyle = '#2e7d32';
            ctx.beginPath();
            ctx.arc(bowX, bowY, hookR / 5, 0, Math.PI * 2);
            ctx.fill();
            break;
        }

        default:
            ctx.fillStyle = treat.type.color || '#fff';
            ctx.beginPath();
            ctx.arc(cx, cy, w / 2, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
            ctx.beginPath();
            ctx.arc(cx - w / 5, cy - h / 5, w / 6, 0, Math.PI * 2);
            ctx.fill();
    }

    ctx.restore();
}

function draw() {
    // Дневной фон: яркое голубое небо
    const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
    grad.addColorStop(0, '#87ceeb');
    grad.addColorStop(1, '#e0f7fa');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Солнце
    ctx.fillStyle = '#ffd700';
    ctx.beginPath();
    ctx.arc(650, 60, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 215, 0, 0.3)';
    ctx.beginPath();
    ctx.arc(650, 60, 55, 0, Math.PI * 2);
    ctx.fill();

    // Облака
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    const clouds = [
        { x: 120, y: 70, r: 30 },
        { x: 170, y: 80, r: 35 },
        { x: 220, y: 70, r: 30 },
        { x: 400, y: 100, r: 28 },
        { x: 450, y: 110, r: 33 },
        { x: 500, y: 100, r: 28 },
        { x: 700, y: 140, r: 30 },
        { x: 750, y: 150, r: 25 },
        { x: 800, y: 140, r: 30 }
    ];
    for (const c of clouds) {
        ctx.beginPath();
        ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.fillStyle = '#ffffff';
    for (const s of snowflakes) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fill();
    }

    // Декоративная земля
    ctx.fillStyle = '#ecf0f1';
    ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
    ctx.fillStyle = '#bdc3c7';
    ctx.fillRect(0, GROUND_Y, canvas.width, 4);
    ctx.fillStyle = '#d5dbdb';
    ctx.fillRect(0, GROUND_Y + 4, canvas.width, 6);

    drawCat();

    // Частицы эффектов (под объектами)
    for (const p of PARTICLES) {
        const alpha = p.life / p.maxLife;
        ctx.fillStyle = p.color.replace('0.6', alpha.toString()).replace('0.8', alpha.toString());
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * alpha, 0, Math.PI * 2);
        ctx.fill();
    }

    for (const obs of obstacles) {
        drawObstacle(obs);
    }

    for (const treat of treats) {
        drawTreat(treat);
    }
}

function gameLoop() {
    if (gameState !== 'playing') return;
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

draw();
