import { useState, useRef, useEffect, useCallback } from 'react';

// =====================
// SETTINGS (customize)
// =====================
const DEFAULT_CLUE_B64 = btoa("edc.kpr: seek /riddle/obelisk → key=VI•III•I");
const DEFAULT_NEXT_URL = ""; // e.g., "https://edckprcas.ac.in/cicada-3301/level-2"
const TARGET_SCORE = 3301;

// Read overrides from URL (?clue=... &next=...)
const params = new URLSearchParams(location.search);
const overrideClue = params.get("clue");
const overrideNext = params.get("next");

function decodeClue() {
    if (overrideClue) return decodeURIComponent(overrideClue);
    try { return atob(DEFAULT_CLUE_B64); } catch (e) { return "CLUE_ERROR" }
}

function App() {
    const canvasRef = useRef(null);
    const [score, setScore] = useState(0);
    const [clue, setClue] = useState('...');
    const [isOverlayVisible, setOverlayVisible] = useState(false);

    // Use useRef for all game state that changes rapidly but doesn't need to trigger a re-render
    const game = useRef({
        ctx: null,
        W: 900, H: 240,
        last: 0,
        running: true,
        speed: 5.5,
        gravity: 0.6,
        scoreFloat: 0,
        clueShown: false,
        dino: { x: 60, y: 240 - 70, w: 36, h: 42, vy: 0, onGround: true },
        ground: { y: 240 - 24 },
        cacti: [],
        spawnTimer: 0,
    });

    const animationFrameId = useRef();

    const handleJump = useCallback(() => {
        if (game.current.running && game.current.dino.onGround) {
            game.current.dino.vy = -12.5;
            game.current.dino.onGround = false;
        }
    }, []);

    const resetGame = useCallback(() => {
        game.current.running = true;
        game.current.speed = 5.5;
        game.current.scoreFloat = 0;
        game.current.clueShown = false;
        game.current.dino = { ...game.current.dino, x: 60, y: game.current.H - 70, vy: 0, onGround: true };
        game.current.cacti = [];
        game.current.spawnTimer = 0;
        game.current.last = performance.now();
        setScore(0);
        setOverlayVisible(false);

        // Restart the loop
        const loop = (t) => {
            if (game.current.running) {
                animationFrameId.current = requestAnimationFrame(loop);
                update(t);
                render();
            }
        };
        loop(performance.now());
    }, []); // Dependencies 'update' and 'render' are defined inside useEffect and don't need to be here

    const gameOver = () => {
        game.current.running = false;
        const { ctx, W, H } = game.current;
        // flash effect
        ctx.save();
        ctx.globalAlpha = 0.18; ctx.fillStyle = '#ef4444'; ctx.fillRect(0, 0, W, H); ctx.restore();
        // text
        ctx.fillStyle = '#fca5a5'; ctx.font = 'bold 20px ui-sans-serif, system-ui';
        ctx.fillText('Game Over – Press R to Restart', W / 2 - 150, H / 2);
    };

    const revealClue = () => {
        game.current.clueShown = true;
        game.current.running = false;
        setClue(decodeClue());
        setOverlayVisible(true);
    };

    // The main game loop logic (update and render)
    // We wrap these in useCallback to stabilize them, though it's not strictly necessary here
    // because they are defined inside the main useEffect.
    const update = useCallback((t) => {
        const delta = Math.min(50, t - game.current.last);
        game.current.last = t;

        const g = game.current;

        g.speed += delta * 0.0004;
        g.dino.vy += g.gravity;
        g.dino.y += g.dino.vy;
        if (g.dino.y + g.dino.h >= g.ground.y) {
            g.dino.y = g.ground.y - g.dino.h;
            g.dino.vy = 0;
            g.dino.onGround = true;
        }

        g.spawnTimer -= delta;
        if (g.spawnTimer <= 0) {
            const w = 18 + Math.random() * 16;
            const h = 26 + Math.random() * 36;
            g.cacti.push({ x: g.W + 20, y: g.ground.y - h, w, h });
            g.spawnTimer = 650 + Math.random() * 600 - g.speed * 20;
            if (g.spawnTimer < 320) g.spawnTimer = 320;
        }

        for (let i = g.cacti.length - 1; i >= 0; i--) {
            const c = g.cacti[i];
            c.x -= g.speed * (delta / 16);
            if (c.x + c.w < -40) g.cacti.splice(i, 1);
            const collide = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
            if (collide({ x: g.dino.x + 4, y: g.dino.y + 2, w: g.dino.w - 8, h: g.dino.h - 4 }, c)) {
                gameOver();
            }
        }

        g.scoreFloat += delta * 0.15;
        const newScore = Math.floor(g.scoreFloat);
        if (newScore !== score) {
            setScore(newScore);
            if (newScore >= TARGET_SCORE && !g.clueShown) {
                revealClue();
            }
        }
    }, [score]); // Depends on `score` to compare against newScore

    const render = useCallback(() => {
        const { ctx, W, H, dino, cacti, ground } = game.current;
        ctx.clearRect(0, 0, W, H);

        // Ground
        ctx.fillStyle = '#111522';
        ctx.fillRect(0, ground.y, W, 2);
        for (let i = 0; i < W; i += 8) {
            ctx.fillRect((i - (performance.now() / 8) % 8 + W) % W, ground.y + 6, 3, 3);
        }

        // Clouds
        ctx.globalAlpha = 0.35; ctx.fillStyle = '#6b7280';
        for(let i=0;i<3;i++){
            const x = ( (performance.now()/ (30+ i*20)) % (W+160) ) - 80;
            ctx.fillRect(W - x, 40 + i*18, 40 + i*10, 10 + i*3);
        }
        ctx.globalAlpha = 1;

        // Dino
        ctx.fillStyle = '#e5e7eb';
        ctx.fillRect(dino.x, dino.y, dino.w, dino.h);
        ctx.fillRect(dino.x + dino.w - 10, dino.y - 12, 16, 16);
        ctx.fillStyle = '#0a0a0f';
        ctx.fillRect(dino.x + dino.w + 2, dino.y - 6, 3, 3);
        ctx.fillRect(dino.x + 6, dino.y + dino.h - 8, 6, 6);

        // Cacti
        cacti.forEach(c => {
            ctx.fillStyle = '#a5b4fc';
            ctx.fillRect(c.x, c.y, c.w, c.h);
            ctx.fillRect(c.x - 6, c.y + 6, 6, 14);
            ctx.fillRect(c.x + c.w, c.y + 10, 6, 14);
        });

        // Watermark
        ctx.globalAlpha = 0.07; ctx.font = '900 120px ui-sans-serif, system-ui'; ctx.fillStyle = '#52ffa8';
        ctx.fillText('3301', W - 360, 140);
        ctx.globalAlpha = 1;
    }, []);

    // Effect for Keyboard Controls
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.code === 'Space' || e.code === 'ArrowUp') {
                e.preventDefault();
                handleJump();
            }
            if (e.key === 'r' || e.key === 'R') {
                resetGame();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [handleJump, resetGame]);

    // Effect for Game Loop
    useEffect(() => {
        game.current.ctx = canvasRef.current.getContext('2d');
        game.current.last = performance.now();

        const loop = (t) => {
            if (game.current.running) {
                animationFrameId.current = requestAnimationFrame(loop);
                update(t);
                render();
            }
        };

        animationFrameId.current = requestAnimationFrame(loop);

        return () => {
            cancelAnimationFrame(animationFrameId.current);
        }
    }, [render, update]); // This effect sets up the main loop

    // Overlay button handlers
    const handleCopy = async () => {
        try {
            await navigator.clipboard.writeText(clue);
            alert('Clue copied');
        } catch (e) {
            alert('Copy failed');
        }
    };

    const handleClose = () => {
        setOverlayVisible(false);
        game.current.running = true;
        resetGame(); // or just resume: game.current.last = performance.now(); loop(game.current.last);
    };

    const handleNext = () => {
        const next = overrideNext || DEFAULT_NEXT_URL;
        if (next) {
            location.href = next;
        } else {
            alert('Organizer note: set ?next=... in URL or DEFAULT_NEXT_URL in the code.');
        }
    };

    return (
        <>
            <div className="wrap">
                <header>
                    <h1>🦖 Dino Run – Cicada 3301² <span className="hint">(Clue unlocks at <strong>3301</strong>)</span></h1>
                    <button id="resetBtn" className="btn" title="Restart (R)" onClick={resetGame}>Restart</button>
                </header>

                <div className="panel">
                    <canvas ref={canvasRef} id="game" width="900" height="240" aria-label="Dino game canvas" onPointerDown={handleJump}></canvas>
                    <div className="hud">
                        <div>
                            <button id="jumpBtn" className="btn" title="Jump (Space/↑/Tap)" onClick={handleJump}>Jump</button>
                            <span className="hint">Space / ↑ or tap to jump</span>
                        </div>
                        <div className="score">Score: <span id="score">{score}</span></div>
                    </div>
                </div>
                <div className="footer">Tip: Add <code>?clue=YOUR%20SECRET%20TEXT</code> to the URL to override the clue. Optional redirect: <code>&next=https%3A%2F%2Fexample.com%2Flevel-2</code>.</div>
            </div>

            {isOverlayVisible && (
                <div className="overlay" role="dialog" aria-modal="true">
                    <div className="card">
                        <div className="badge">Milestone Reached</div>
                        <h2 className="milestone" style={{ margin: '0 0 4px' }}>Score ≥ 3301</h2>
                        <p className="hint" style={{ margin: '0 0 10px' }}>You earned a fragment. Decode and proceed.</p>
                        <div id="clue" className="clue">{clue}</div>
                        <div className="row">
                            <button id="copyBtn" className="btn" onClick={handleCopy}>Copy clue</button>
                            <button id="nextBtn" className="btn" onClick={handleNext}>Go to Next Level</button>
                            <button id="closeBtn" className="btn" onClick={handleClose}>Keep Playing</button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}

export default App;