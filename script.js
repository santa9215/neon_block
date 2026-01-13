const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const livesEl = document.getElementById('lives');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const titleEl = document.getElementById('title');
const subtitleEl = document.getElementById('subtitle');
const startBtn = document.getElementById('startBtn');
const exitBtn = document.getElementById('exitBtn');

// --- Audio System ---
class SoundManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.3;
        this.masterGain.connect(this.ctx.destination);
        this.isPlayingBGM = false;
        this.bgmInterval = null;
        this.beatCount = 0;
    }

    resume() {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    }

    playTone(freq, type, duration, startTime = 0, volume = 0.5) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + startTime);
        gain.gain.setValueAtTime(volume, this.ctx.currentTime + startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + startTime + duration);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(this.ctx.currentTime + startTime);
        osc.stop(this.ctx.currentTime + startTime + duration);
    }

    playPaddleHit() {
        this.playTone(600, 'square', 0.1, 0, 0.3);
        this.playTone(1200, 'sawtooth', 0.05, 0, 0.2);
    }

    playBrickHit() {
        this.playTone(800 + Math.random() * 400, 'square', 0.1, 0, 0.2);
    }

    playPowerupHit() {
        this.playTone(1500, 'sine', 0.1, 0, 0.4);
        this.playTone(2000, 'square', 0.1, 0.05, 0.3);
    }

    playPowerupActivate() {
        // Ascending power sound
        this.playTone(400, 'sawtooth', 0.2, 0, 0.4);
        this.playTone(800, 'sawtooth', 0.2, 0.1, 0.4);
        this.playTone(1200, 'sawtooth', 0.4, 0.2, 0.4);
        this.playTone(2400, 'sine', 0.6, 0.3, 0.3);
    }

    playMetalHit() {
        this.playTone(100, 'square', 0.05, 0, 0.5);
    }

    playWallHit() {
        this.playTone(200, 'triangle', 0.1, 0, 0.4);
    }

    playLoseLife() {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(50, this.ctx.currentTime + 0.5);
        gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + 0.5);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.5);
    }

    playLevelUp() {
        this.playTone(523, 'sine', 0.2, 0, 0.3);
        this.playTone(659, 'sine', 0.2, 0.1, 0.3);
        this.playTone(783, 'sine', 0.4, 0.2, 0.3);
        this.playTone(1046, 'sine', 0.8, 0.3, 0.3);
    }

    startBGM() {
        if (this.isPlayingBGM) return;
        this.isPlayingBGM = true;
        this.beatCount = 0;
        const tempo = 140;
        const stepTime = 60 / tempo / 4;

        this.bgmInterval = setInterval(() => {
            const t = this.ctx.currentTime;
            const step = this.beatCount % 16;

            if (step % 8 === 0 || step === 14) this.playKick(t);
            if (step % 8 === 4) this.playSnare(t);
            if (step % 2 === 0) this.playHiHat(t, step % 4 === 0 ? 0.1 : 0.05);
            if (step === 0 || step === 3 || step === 8 || step === 11) this.playWobble(t, step);
            if (step % 2 === 0) this.playArp(t, step);

            this.beatCount++;
        }, stepTime * 1000);
    }

    stopBGM() {
        this.isPlayingBGM = false;
        clearInterval(this.bgmInterval);
    }

    playKick(t) {
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.frequency.setValueAtTime(150, t);
        osc.frequency.exponentialRampToValueAtTime(0.01, t + 0.5);
        gain.gain.setValueAtTime(1, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.5);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.5);
    }

    playSnare(t) {
        const bufferSize = this.ctx.sampleRate * 0.1;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.5, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
        noise.connect(gain);
        gain.connect(this.masterGain);
        noise.start(t);
    }

    playHiHat(t, vol) {
        const bufferSize = this.ctx.sampleRate * 0.05;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 8000;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.05);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        noise.start(t);
    }

    playWobble(t, step) {
        const osc = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = 55;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.Q.value = 10;
        const lfo = this.ctx.createOscillator();
        lfo.type = 'sine';
        lfo.frequency.value = 4;
        const lfoGain = this.ctx.createGain();
        lfoGain.gain.value = 500;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        filter.frequency.setValueAtTime(600, t);
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.4, t);
        gain.gain.linearRampToValueAtTime(0, t + 0.4);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        lfo.start(t);
        osc.start(t);
        osc.stop(t + 0.4);
        lfo.stop(t + 0.4);
    }

    playArp(t, step) {
        const notes = [440, 523, 659, 783];
        const note = notes[step % notes.length * (Math.random() > 0.5 ? 1 : 0)];
        if (!note) return;
        const osc = this.ctx.createOscillator();
        osc.type = 'square';
        osc.frequency.value = note;
        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.05, t);
        gain.gain.exponentialRampToValueAtTime(0.01, t + 0.1);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t);
        osc.stop(t + 0.1);
    }
}

const soundManager = new SoundManager();

// Game State
let gameRunning = false;
let gameStarted = false;
let score = 0;
let lives = 3;
let level = 1;
let animationId;

// Paddle
const INITIAL_PADDLE_WIDTH = 100;
const paddle = {
    width: INITIAL_PADDLE_WIDTH,
    height: 15,
    x: canvas.width / 2 - 50,
    y: canvas.height - 30,
    speed: 8,
    color: '#00ffff'
};

// Balls
let balls = [];
const BASE_SPEED = 5;
const BALL_SIZE = 6;

// Bricks
const brickRowCount = 8;
const brickColumnCount = 9;
const brickPadding = 10;
const brickOffsetTop = 60;
const brickOffsetLeft = 35;
const brickWidth = 75;
const brickHeight = 20;

const bricks = [];
let totalBricks = 0;
let patternCanvases = {}; // Cache for striped patterns

function initPatterns() {
    // Helper to create striped patterns
    const types = [
        { name: 'split', color1: '#ff0000' }, // Red (on White)
        { name: 'expand', color1: '#0000ff' }, // Blue (on White)
        { name: 'penetrate', color1: '#00ff00' }, // Green (on White)
        { name: 'super_split', color1: '#000000' } // Black (on White)
    ];

    types.forEach(type => {
        const pCanvas = document.createElement('canvas');
        pCanvas.width = 20;
        pCanvas.height = 20;
        const pCtx = pCanvas.getContext('2d');

        // Draw background White
        pCtx.fillStyle = '#ffffff';
        pCtx.fillRect(0, 0, 20, 20);

        // Draw Thick Center Line
        pCtx.fillStyle = type.color1;
        // Vertical line, 8px wide, centered
        pCtx.fillRect(6, 0, 8, 20);

        patternCanvases[type.name] = ctx.createPattern(pCanvas, 'repeat');
    });
}

function initBricks() {
    bricks.length = 0;
    totalBricks = 0;

    // Determine Power-up location (One per level)
    // We pick a random column/row that is guaranteed to be active
    const powerUpCol = Math.floor(Math.random() * brickColumnCount);
    const powerUpRow = Math.floor(Math.random() * (brickRowCount - 2)) + 1; // Avoid top rows?

    // Select Power-up Type
    const powerUpTypes = ['split', 'expand', 'penetrate', 'super_split'];
    const selectedPowerUp = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];

    // Unbreakable Chance
    const chanceUnbreakable = Math.min(0.05 + (level * 0.01), 0.2);

    for (let c = 0; c < brickColumnCount; c++) {
        bricks[c] = [];
        for (let r = 0; r < brickRowCount; r++) {
            let active = true;

            // Pattern Logic
            const patternType = level % 3;
            if (patternType === 1) {
                if ((c + r) % 2 !== 0) active = false;
            } else if (patternType === 2) {
                if (Math.random() > 0.8) active = false;
            }

            // Force Power-up spot to be active
            if (c === powerUpCol && r === powerUpRow) active = true;

            if (active) {
                let color;
                let type = 'normal';
                let hp = 1;

                if (c === powerUpCol && r === powerUpRow) {
                    // This is THE power up
                    type = selectedPowerUp;
                    hp = 1;
                } else if (Math.random() < chanceUnbreakable) {
                    type = 'unbreakable';
                    color = '#555555';
                    hp = 999;
                } else {
                    // Normal
                    if (r % 5 === 0) color = '#ff00ff';
                    else if (r % 5 === 1) color = '#aa00ff';
                    else if (r % 5 === 2) color = '#00f2ff';
                    else if (r % 5 === 3) color = '#00ff00';
                    else color = '#ffff00';
                }

                bricks[c][r] = {
                    x: 0,
                    y: 0,
                    status: 1,
                    color: color,
                    type: type,
                    hp: hp
                };

                if (type !== 'unbreakable') {
                    totalBricks++;
                }
            } else {
                bricks[c][r] = { status: 0 };
            }
        }
    }
}

// Input Handling
document.addEventListener('mousemove', mouseMoveHandler, false);
document.addEventListener('click', mouseClickHandler, false);

function mouseMoveHandler(e) {
    const relativeX = e.clientX - canvas.offsetLeft;
    if (relativeX > 0 && relativeX < canvas.width) {
        paddle.x = relativeX - paddle.width / 2;
    }

    if (paddle.x < 0) paddle.x = 0;
    if (paddle.x + paddle.width > canvas.width) paddle.x = canvas.width - paddle.width;

    if (!gameStarted && gameRunning && balls.length > 0) {
        balls[0].x = paddle.x + paddle.width / 2;
        balls[0].y = paddle.y - balls[0].size - 2;
    }
}

function mouseClickHandler(e) {
    if (gameRunning && !gameStarted && lives > 0) {
        soundManager.resume();
        soundManager.startBGM();
        gameStarted = true;

        if (balls.length > 0) {
            balls[0].dx = (Math.random() * 2 - 1) * 3;
            balls[0].dy = -BASE_SPEED;
            balls[0].active = true;
        }
    }
}

function spawnBalls(x, y, count) {
    for (let i = 0; i < count; i++) {
        balls.push({
            x: x,
            y: y,
            size: BALL_SIZE,
            dx: (Math.random() * 4 - 2) * 2,
            dy: -BASE_SPEED, // Always shoot up
            color: '#ffffff',
            active: true,
            penetrating: false
        });
    }
}

// Drawing Functions
function drawBalls() {
    balls.forEach(ball => {
        if (!ball.active && gameStarted) return;

        ctx.beginPath();
        ctx.arc(ball.x, ball.y, ball.size, 0, Math.PI * 2);

        if (ball.penetrating) {
            // Flicker effect
            ctx.fillStyle = Math.random() > 0.5 ? '#00ff00' : '#ffffff';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#00ff00';
        } else {
            ctx.fillStyle = ball.color;
            ctx.shadowBlur = 5;
            ctx.shadowColor = ball.color;
        }

        ctx.fill();
        ctx.closePath();
        ctx.shadowBlur = 0;
    });
}

function drawPaddle() {
    ctx.beginPath();
    ctx.rect(paddle.x, paddle.y, paddle.width, paddle.height);
    ctx.fillStyle = paddle.color;
    ctx.fill();
    ctx.shadowBlur = 5;
    ctx.shadowColor = paddle.color;
    ctx.closePath();
    ctx.shadowBlur = 0;
}

function drawBricks() {
    for (let c = 0; c < brickColumnCount; c++) {
        for (let r = 0; r < brickRowCount; r++) {
            const b = bricks[c][r];
            if (b.status === 1) {
                const brickX = c * (brickWidth + brickPadding) + brickOffsetLeft;
                const brickY = r * (brickHeight + brickPadding) + brickOffsetTop;
                b.x = brickX;
                b.y = brickY;

                ctx.beginPath();
                ctx.rect(brickX, brickY, brickWidth, brickHeight);

                if (b.type === 'unbreakable') {
                    ctx.fillStyle = '#444';
                    ctx.strokeStyle = '#666';
                    ctx.stroke();
                } else if (['split', 'expand', 'penetrate', 'super_split'].includes(b.type)) {
                    ctx.fillStyle = patternCanvases[b.type];
                    // Also draw a border to make them distinct
                    ctx.lineWidth = 2;
                    ctx.strokeStyle = '#fff';
                    ctx.stroke();
                } else {
                    ctx.fillStyle = b.color;
                    ctx.shadowBlur = 0;
                }

                ctx.fill();
                ctx.closePath();
                ctx.shadowBlur = 0;
                ctx.strokeStyle = 'none'; // reset
                ctx.lineWidth = 1;
            }
        }
    }
}

function updateBalls() {
    if (!gameStarted) return;

    for (let i = balls.length - 1; i >= 0; i--) {
        const ball = balls[i];
        if (!ball.active) continue;

        const speed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
        const steps = Math.ceil(speed / 5);
        const stepDx = ball.dx / steps;
        const stepDy = ball.dy / steps;
        let collided = false;

        for (let s = 0; s < steps; s++) {
            ball.x += stepDx;
            ball.y += stepDy;

            // X Walls
            if (ball.x + ball.size > canvas.width) {
                ball.x = canvas.width - ball.size;
                ball.dx = -ball.dx;
                soundManager.playWallHit();
                collided = true;
            } else if (ball.x - ball.size < 0) {
                ball.x = ball.size;
                ball.dx = -ball.dx;
                soundManager.playWallHit();
                collided = true;
            }

            // Y Walls
            if (ball.y - ball.size < 0) {
                ball.y = ball.size;
                ball.dy = -ball.dy;
                soundManager.playWallHit();
                collided = true;
            } else if (ball.y - ball.size > canvas.height) {
                balls.splice(i, 1);
                collided = true;
                break;
            }

            // Paddle - Always bounces
            if (
                ball.y + ball.size >= paddle.y &&
                ball.y - ball.size <= paddle.y + paddle.height &&
                ball.x + ball.size >= paddle.x &&
                ball.x - ball.size <= paddle.x + paddle.width
            ) {
                if (ball.dy > 0) {
                    ball.dy = -Math.abs(ball.dy);
                    ball.y = paddle.y - ball.size - 1;

                    const hitPoint = ball.x - (paddle.x + paddle.width / 2);
                    ball.dx = hitPoint * 0.15;

                    const currentSpeed = Math.sqrt(ball.dx * ball.dx + ball.dy * ball.dy);
                    if (currentSpeed < 12) {
                        ball.dy *= 1.05;
                    }
                    if (currentSpeed > 18) { // Capped max speed
                        ball.dx *= 0.95;
                        ball.dy *= 0.95;
                    }

                    soundManager.playPaddleHit();
                    collided = true;
                }
            }

            // Brick
            if (checkBrickCollision(ball)) {
                if (ball.penetrating) {
                    // Logic: If penetrated (destroyed), we set continued flag and DON'T collide (physics wise)
                    // If bounced (unbreakable), we collide. checkBrickCollision handles logic, returns true if ANY interaction.
                    // We need to know if we bounced.
                    // checkBrickCollision returns true.
                    collided = !ball.penetrating_continued;
                    ball.penetrating_continued = false; // Reset flag
                } else {
                    collided = true;
                }
            }

            if (collided) break;
        }
    }

    if (balls.length === 0) {
        lives--;
        livesEl.innerText = lives;
        soundManager.playLoseLife();
        gameStarted = false;

        if (lives === 0) {
            gameOver(false);
        } else {
            resetOneBall();
        }
    }
}

function checkBrickCollision(ball) {
    for (let c = 0; c < brickColumnCount; c++) {
        for (let r = 0; r < brickRowCount; r++) {
            const b = bricks[c][r];
            if (b.status === 1) {
                // AABB Logic
                const closestX = Math.max(b.x, Math.min(ball.x, b.x + brickWidth));
                const closestY = Math.max(b.y, Math.min(ball.y, b.y + brickHeight));

                const distX = ball.x - closestX;
                const distY = ball.y - closestY;
                const distanceSquared = (distX * distX) + (distY * distY);

                if (distanceSquared < (ball.size * ball.size)) {
                    // Hit!

                    // Unbreakable Collision
                    if (b.type === 'unbreakable') {
                        const overlapX = (ball.size) - Math.abs(distX);
                        const overlapY = (ball.size) - Math.abs(distY);
                        if (overlapX < overlapY) {
                            ball.dx = -ball.dx;
                            ball.x += (ball.x < closestX) ? -overlapX : overlapX;
                        } else {
                            ball.dy = -ball.dy;
                            ball.y += (ball.y < closestY) ? -overlapY : overlapY;
                        }
                        soundManager.playMetalHit();
                        return true;
                    }

                    // Destructible Collision
                    if (ball.penetrating) {
                        // Destroy but DO NOT BOUNCE
                        // Mark flag so updateBalls knows we continued
                        ball.penetrating_continued = true;
                    } else {
                        // Bounce
                        const overlapX = (ball.size) - Math.abs(distX);
                        const overlapY = (ball.size) - Math.abs(distY);
                        if (overlapX < overlapY) {
                            ball.dx = -ball.dx;
                            ball.x += (ball.x < closestX) ? -overlapX : overlapX;
                        } else {
                            ball.dy = -ball.dy;
                            ball.y += (ball.y < closestY) ? -overlapY : overlapY;
                        }
                    }

                    // Handle Damage / Powerups
                    b.hp--;

                    if (b.hp <= 0) {
                        b.status = 0;
                        totalBricks--;
                        score += 10; // Base score

                        // Handle Powerups
                        if (b.type === 'split') { // Red/White
                            spawnBalls(ball.x, ball.y, 2);
                            score += 100;
                            soundManager.playPowerupActivate();
                        } else if (b.type === 'expand') { // Blue/White
                            paddle.width = INITIAL_PADDLE_WIDTH * 2;
                            score += 50;
                            soundManager.playPowerupActivate();
                        } else if (b.type === 'penetrate') { // Green/White
                            activatePenetrationMode();
                            score += 50;
                            soundManager.playPowerupActivate();
                        } else if (b.type === 'super_split') { // White/Black
                            spawnBalls(ball.x, ball.y, 30);
                            score += 500;
                            soundManager.playPowerupActivate();
                        } else {
                            soundManager.playBrickHit();
                        }
                    } else {
                        // Not destroyed
                        soundManager.playPowerupHit();
                    }

                    scoreEl.innerText = score;
                    if (totalBricks <= 0) nextLevel();
                    return true;
                }
            }
        }
    }
    return false;
}

function activatePenetrationMode() {
    balls.forEach(b => b.penetrating = true);
}

function resetOneBall() {
    paddle.width = INITIAL_PADDLE_WIDTH; // Reset paddle size
    balls = [{
        x: paddle.x + paddle.width / 2,
        y: paddle.y - BALL_SIZE - 2,
        size: BALL_SIZE,
        dx: 0,
        dy: 0,
        color: '#ffffff',
        active: false,
        penetrating: false
    }];
}

function nextLevel() {
    gameRunning = false;
    gameStarted = false;
    level++;
    levelEl.innerText = level;
    soundManager.playLevelUp();

    titleEl.innerText = `LEVEL ${level}`;
    titleEl.style.color = "#00ffff";
    subtitleEl.innerText = "Get Ready!";
    overlay.classList.remove('hidden');
    startBtn.style.display = "none";
    exitBtn.style.display = "none";

    setTimeout(() => {
        overlay.classList.add('hidden');
        startBtn.style.display = "block";
        startBtn.innerText = "START";

        initBricks();
        resetOneBall();

        gameRunning = true;
        update();
    }, 2000);
}

function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawBricks();
    drawPaddle();
    drawBalls();

    ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
    ctx.font = "100px 'Outfit', sans-serif";
    ctx.fillText(`LVL ${level}`, canvas.width / 2 - 120, canvas.height / 2 + 50);
}

function update() {
    if (!gameRunning) return;
    updateBalls();
    draw();
    animationId = requestAnimationFrame(update);
}

function gameOver(win) {
    gameRunning = false;
    gameStarted = false;
    cancelAnimationFrame(animationId);
    overlay.classList.remove('hidden');
    soundManager.stopBGM();

    if (win) {
        titleEl.innerText = "MISSION CLEAR";
        subtitleEl.innerText = `Final Score: ${score}`;
    } else {
        titleEl.innerText = "GAME OVER";
        titleEl.style.color = "#ff0000";
        subtitleEl.innerText = `Level ${level} - Score: ${score}`;
    }
    startBtn.style.display = "block";
    startBtn.innerText = "RESTART";
    exitBtn.style.display = "block";
}

function startGame() {
    score = 0;
    lives = 3;
    level = 1;
    scoreEl.innerText = score;
    livesEl.innerText = lives;
    levelEl.innerText = level;
    gameRunning = true;
    gameStarted = false;
    overlay.classList.add('hidden');

    initBricks();
    resetOneBall();
    update();
}

function exitGame() {
    gameRunning = false;
    gameStarted = false;
    soundManager.stopBGM();
    cancelAnimationFrame(animationId);

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    overlay.classList.remove('hidden');
    titleEl.innerText = "NEON BREAKER";
    titleEl.style.color = "#ff00ff";
    subtitleEl.innerText = "Move Mouse to Control";

    startBtn.style.display = "block";
    startBtn.innerText = "START GAME";
    exitBtn.style.display = "none";
}

startBtn.addEventListener('click', startGame);
exitBtn.addEventListener('click', exitGame);

document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        gameRunning = false;
        gameStarted = false;
        soundManager.stopBGM();
        cancelAnimationFrame(animationId);

        overlay.classList.remove('hidden');
        titleEl.innerText = "NEON BREAKER";
        titleEl.style.color = "#ff00ff";
        subtitleEl.innerText = "PAUSED";
        startBtn.style.display = "block";
        startBtn.innerText = "RESTART";
        exitBtn.style.display = "block";
    }
});

paddle.y = canvas.height - 30;

initPatterns();
exitGame();
