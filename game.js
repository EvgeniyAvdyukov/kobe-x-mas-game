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
    { name: 'Мандарин' },
    { name: 'Пряничный человечек' },
    { name: 'Леденец' }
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
const snowflakes = Array.from({ length: 50 }, (_, i) => ({
    x: (i * 149 + 31) % canvas.width,
    y: (i * 67 + 9) % canvas.height,
    size: 1 + (i % 5) * 0.4,
    speed: 1 + (i % 7) * 0.24
}));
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
    PARTICLES.length = 0;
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
                color: '#fff5f8',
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
                color: '#ffe3ab',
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
            for (let spark = 0; spark < 7; spark++) {
                const angle = spark * Math.PI * 2 / 7;
                PARTICLES.push({
                    x: treat.x + treat.width / 2,
                    y: treat.y + treat.height / 2,
                    vx: Math.cos(angle) * 2.2,
                    vy: Math.sin(angle) * 2.2 - 1,
                    life: 24,
                    maxLife: 24,
                    color: spark % 2 === 0 ? '#ffe0a0' : '#fff4e5',
                    size: 3.4
                });
            }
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
        ctx.save();
        ctx.shadowColor = '#f6e8ffb0';
        ctx.shadowBlur = 3;
        ctx.drawImage(img, drawX, drawY, CAT_DRAW_W, CAT_DRAW_H);
        ctx.restore();
    }
}

function ellipse(x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
}

function polygon(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath();
    ctx.fill();
}

function roundedRect(x, y, width, height, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
}

function sparkle(x, y, size, color) {
    polygon([
        [x, y - size], [x + size * 0.23, y - size * 0.23],
        [x + size, y], [x + size * 0.23, y + size * 0.23],
        [x, y + size], [x - size * 0.23, y + size * 0.23],
        [x - size, y], [x - size * 0.23, y - size * 0.23]
    ], color);
}

function drawPine(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x - width * 0.07, y - height * 0.18, width * 0.14, height * 0.18);
    polygon([
        [x, y - height], [x + width * 0.26, y - height * 0.63],
        [x + width * 0.16, y - height * 0.64], [x + width * 0.39, y - height * 0.4],
        [x + width * 0.25, y - height * 0.42], [x + width * 0.5, y - height * 0.15],
        [x, y - height * 0.11], [x - width * 0.5, y - height * 0.15],
        [x - width * 0.25, y - height * 0.42], [x - width * 0.39, y - height * 0.4],
        [x - width * 0.16, y - height * 0.64], [x - width * 0.26, y - height * 0.63]
    ], color);
}

function drawHouse(x, y, size, wallColor) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size, size);
    roundedRect(-25, -28, 50, 28, 2, wallColor);
    ctx.fillStyle = '#624b62';
    ctx.fillRect(11, -53, 8, 20);
    roundedRect(10, -55, 10, 4, 1, '#e6deef');
    polygon([[-32, -25], [0, -56], [32, -25]], '#57445e');
    polygon([[-32, -25], [0, -58], [32, -25], [24, -28], [0, -49], [-26, -26]], '#e6dfef');

    for (const windowX of [-17, 7]) {
        const glow = ctx.createRadialGradient(windowX + 5, -15, 1, windowX + 5, -15, 17);
        glow.addColorStop(0, '#ffbd6d75');
        glow.addColorStop(1, '#ffbd6d00');
        ellipse(windowX + 5, -15, 17, 17, glow);
        roundedRect(windowX, -21, 10, 12, 2, '#ffd390');
        ctx.fillStyle = '#a16b63';
        ctx.fillRect(windowX + 4.5, -21, 1, 12);
        ctx.fillRect(windowX, -16, 10, 1);
    }
    ctx.restore();
}

function drawLandscape() {
    const sky = ctx.createLinearGradient(0, 0, 0, GROUND_Y);
    sky.addColorStop(0, '#171f3e');
    sky.addColorStop(0.53, '#3f517e');
    sky.addColorStop(1, '#bd9ab8');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const aurora = ctx.createLinearGradient(0, 90, 0, 240);
    aurora.addColorStop(0, '#68d7c000');
    aurora.addColorStop(0.52, '#91e3d238');
    aurora.addColorStop(1, '#c3a3ef00');
    ctx.beginPath();
    ctx.moveTo(0, 144);
    ctx.bezierCurveTo(183, 210, 325, 38, 525, 104);
    ctx.bezierCurveTo(653, 146, 725, 170, 800, 102);
    ctx.lineTo(800, 170);
    ctx.bezierCurveTo(705, 219, 650, 201, 516, 166);
    ctx.bezierCurveTo(330, 116, 178, 261, 0, 215);
    ctx.closePath();
    ctx.fillStyle = aurora;
    ctx.fill();

    for (let i = 0; i < 88; i++) {
        const x = (i * 193 + 19) % canvas.width;
        const y = 13 + (i * i * 11 + i * 53) % 184;
        ellipse(x, y, i % 7 === 0 ? 1.3 : 0.7, i % 7 === 0 ? 1.3 : 0.7,
            i % 4 === 0 ? '#ffe6c8b8' : '#dceafa76');
    }
    sparkle(99, 49, 6, '#ffdfa8');
    sparkle(201, 109, 4, '#fff0d0');
    sparkle(569, 57, 6, '#ffe4bd');
    sparkle(745, 102, 4, '#fff0d0');

    const moonlight = ctx.createRadialGradient(665, 79, 17, 665, 79, 82);
    moonlight.addColorStop(0, '#ffdfbb81');
    moonlight.addColorStop(1, '#ffdfbb00');
    ellipse(665, 79, 82, 82, moonlight);
    ellipse(665, 79, 29, 29, '#ffedcf');
    ellipse(659, 72, 8, 5, '#f3d9ba80');
    ellipse(672, 92, 5, 4, '#f3d9ba70');

    polygon([[0, 263], [95, 173], [154, 211], [245, 142], [361, 243], [426, 211],
        [473, 256], [586, 155], [650, 213], [714, 179], [800, 252], [800, 339], [0, 339]], '#69769e');
    polygon([[95, 173], [154, 211], [113, 195], [97, 201], [80, 191], [57, 209]], '#c8d5ea');
    polygon([[245, 142], [306, 195], [265, 173], [247, 180], [227, 168], [187, 188]], '#dce3f1');
    polygon([[586, 155], [650, 213], [603, 180], [588, 184], [574, 178], [540, 197]], '#d7deee');
    polygon([[714, 179], [760, 218], [719, 195], [698, 204], [680, 199]], '#c8d3e9');

    ctx.beginPath();
    ctx.moveTo(0, 257);
    ctx.bezierCurveTo(213, 224, 238, 323, 445, 266);
    ctx.bezierCurveTo(630, 210, 743, 229, 800, 267);
    ctx.lineTo(800, 355);
    ctx.lineTo(0, 355);
    ctx.closePath();
    ctx.fillStyle = '#a3adcc';
    ctx.fill();

    for (let i = 0; i < 63; i++) {
        const x = i * 13 + (i * 7 % 13);
        const y = 292 + Math.sin(i * 0.3) * 15;
        const height = 14 + (i * 13 % 22);
        drawPine(x, y, height * 0.56, height, i % 3 === 0 ? '#68799e' : '#8696b7');
    }

    drawHouse(59, 285, 0.75, '#7b6580');
    drawHouse(105, 300, 1.1, '#9b697b');
    drawHouse(161, 292, 0.67, '#796784');
    drawHouse(565, 290, 0.7, '#886b87');
    drawHouse(616, 298, 0.92, '#a37380');
    drawHouse(673, 291, 0.77, '#886880');

    ctx.beginPath();
    ctx.moveTo(0, 298);
    ctx.bezierCurveTo(190, 281, 294, 321, 459, 299);
    ctx.bezierCurveTo(586, 280, 676, 296, 800, 283);
    ctx.lineTo(800, 346);
    ctx.lineTo(0, 346);
    ctx.closePath();
    ctx.fillStyle = '#c0cde5';
    ctx.fill();

    drawPine(18, 321, 49, 87, '#657ba1');
    drawPine(47, 322, 30, 53, '#8296b7');
    drawPine(781, 325, 61, 99, '#62799d');
    drawPine(743, 325, 34, 58, '#8096b9');

    const snow = ctx.createLinearGradient(0, GROUND_Y, 0, canvas.height);
    snow.addColorStop(0, '#faf3ff');
    snow.addColorStop(0.46, '#d7e4f8');
    snow.addColorStop(1, '#9facd0');
    ctx.fillStyle = snow;
    ctx.fillRect(0, GROUND_Y, canvas.width, canvas.height - GROUND_Y);
    ctx.fillStyle = '#a2aeca';
    ctx.fillRect(0, GROUND_Y - 1, canvas.width, 1);
    ctx.fillStyle = '#fff9f2';
    ctx.fillRect(0, GROUND_Y, canvas.width, 2);
}

function drawObstacle(obs) {
    const x = obs.x + obs.width / 2;
    ellipse(x, GROUND_Y + 2, obs.width * 0.55, 4, '#525d8445');
    if (obs.type === 'tree') {
        drawPine(x, GROUND_Y, obs.width, obs.height - 4, '#135a56');
        drawPine(x - 1, GROUND_Y - 2, obs.width * 0.77, obs.height - 5, '#28796b');
        polygon([[x, obs.y + 5], [x - 10, obs.y + 23], [x, obs.y + 20],
            [x + 8, obs.y + 23]], '#e2f4e9');
        sparkle(x, obs.y + 4, 6, '#ffce72');
        ellipse(x - 8, obs.y + 31, 2.6, 2.6, '#ff9c9c');
        ellipse(x + 8, obs.y + 35, 2.4, 2.4, '#ffd788');
        ellipse(x - 3, obs.y + 42, 2.1, 2.1, '#93deee');
        return;
    }

    roundedRect(obs.x + 2, obs.y + 8, obs.width - 4, obs.height - 8, 4, '#993954');
    roundedRect(obs.x + 2, obs.y + 11, obs.width - 12, obs.height - 14, 3, '#c65d71');
    roundedRect(obs.x, obs.y + 5, obs.width, 10, 3, '#ef8b8d');
    roundedRect(x - 3, obs.y + 4, 6, obs.height - 4, 2, '#ffca84');
    ellipse(x - 5, obs.y + 2, 5.5, 2.8, '#ffc47e');
    ellipse(x + 5, obs.y + 2, 5.5, 2.8, '#ffe0a5');
}

function drawTreat(treat) {
    const x = treat.x + treat.width / 2;
    const y = treat.y + treat.height / 2 + Math.sin(frameCount * 0.1 + treat.y) * 1.5;
    ellipse(x, y, 15, 15, '#57476950');
    ellipse(x, y, 13, 13, '#344261');
    sparkle(x + 10, y - 10, 4, '#fff0b6');

    switch (treat.type.name) {
        case 'Мандарин':
            ellipse(x, y + 2, 8.5, 7.2, '#ff9c4b');
            ellipse(x - 3, y - 0.5, 2.5, 1.6, '#ffd589');
            polygon([[x, y - 4], [x + 4, y - 9], [x + 8, y - 8], [x + 5, y - 4]], '#a5d69a');
            break;
        case 'Пряничный человечек':
            roundedRect(x - 7, y, 14, 4, 2, '#db995e');
            roundedRect(x - 4, y + 1, 8, 8, 2, '#db995e');
            ellipse(x, y - 3, 4.8, 5, '#edb67b');
            ellipse(x - 1.6, y - 3.5, 0.8, 0.8, '#76474b');
            ellipse(x + 1.6, y - 3.5, 0.8, 0.8, '#76474b');
            ellipse(x, y + 4, 1.1, 1.1, '#fff1da');
            break;
        case 'Леденец':
            polygon([[x - 5, y - 3], [x - 10, y - 5], [x - 10, y + 5], [x - 5, y + 3]], '#ffa1a7');
            polygon([[x + 5, y - 3], [x + 10, y - 5], [x + 10, y + 5], [x + 5, y + 3]], '#ffa1a7');
            ellipse(x, y, 6, 6, '#e9768c');
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(0.5);
            roundedRect(-1.5, -5.5, 3, 11, 1.5, '#fff1e3');
            ctx.restore();
            break;
    }
}

const landscape = document.createElement('canvas');
landscape.width = canvas.width;
landscape.height = canvas.height;
drawLandscape();
landscape.getContext('2d').drawImage(canvas, 0, 0);

function draw() {
    ctx.drawImage(landscape, 0, 0);

    for (let i = 0; i < 20; i++) {
        const x = ((i * 127 - frameCount * OBSTACLE_SPEED) % 840 + 840) % 840 - 20;
        const y = GROUND_Y + 8 + (i * 23 % 66);
        ellipse(x, y, 2 + (i * 7 % 12), 0.7 + i % 2 * 0.5,
            i % 3 === 0 ? '#869ac04d' : '#fbf6ffd1');
    }

    for (const s of snowflakes) {
        ellipse(s.x, s.y, s.size * 0.6, s.size * 0.6, '#faf4edb0');
    }

    for (const p of PARTICLES) {
        const alpha = p.life / p.maxLife;
        ctx.globalAlpha = alpha * 0.75;
        ellipse(p.x, p.y, p.size * alpha, p.size * alpha, p.color);
    }
    ctx.globalAlpha = 1;

    for (const obs of obstacles) drawObstacle(obs);
    for (const treat of treats) drawTreat(treat);

    const jumpHeight = GROUND_Y - cat.y - cat.height;
    ctx.globalAlpha = 1 - Math.min(jumpHeight / 115, 0.8);
    ellipse(cat.x + cat.width / 2, GROUND_Y + 2, 25 - Math.min(jumpHeight / 8, 12), 4, '#39436955');
    ctx.globalAlpha = 1;
    drawCat();
}

function gameLoop() {
    if (gameState !== 'playing') return;
    update();
    draw();
    requestAnimationFrame(gameLoop);
}

for (const img of Object.values(catImg)) {
    img.addEventListener('load', () => {
        if (gameState === 'start') draw();
    }, { once: true });
}

draw();
