import { useEffect, useLayoutEffect, useRef } from 'react';

/* Site-wide backdrop. Milky Way band, nebulae and star dust are baked
   into offscreen textures once per resize; frames only blit those plus
   a small twinkling layer. Static frame under reduced motion. */

const TAU = Math.PI * 2;
const SKY = [5, 8, 14]; // --bg

// Seeded, so rebuilding the sky puts every star back where it was.
let seed = 1;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const rand = (a, b) => a + random() * (b - a);
const gauss = () => (random() + random() + random() - 1.5) / 1.5;

const SPARKLE_COLORS = ['226, 236, 248', '198, 214, 255', '255, 243, 224', '255, 218, 176'];

const Cosmos = ({ emerging = false }) => {
    const ref = useRef(null);
    const emergingMode = useRef(emerging);
    const paint = useRef(null);

    useLayoutEffect(() => {
        emergingMode.current = emerging;
        paint.current?.();
    }, [emerging]);

    useEffect(() => {
        const canvas = ref.current;
        if (!canvas) return undefined;
        const ctx = canvas.getContext('2d');
        if (!ctx) return undefined;

        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let reduce = motion.matches;
        const DPR = Math.min(2, window.devicePixelRatio || 1);
        // TH is the height of the baked sky, a little taller than the window.
        let W = 0, H = 0, TH = 0, raf = 0, last = 0, rebuild = 0;
        let cxp = 0, cyp = 0;
        const ang = -0.53;
        const bdx = Math.cos(ang), bdy = Math.sin(ang);
        let deepTex = null, midTex = null;
        let sparkles = [];
        const meteors = [];
        let mx = 0, targetX = 0, skyY = window.scrollY, density = Number(emergingMode.current);


        const makeCanvas = () => {
            const c = document.createElement('canvas');
            c.width = W * DPR;
            c.height = TH * DPR;
            // Drawn once, in software: thousands of stars would stall the GPU.
            const g = c.getContext('2d', { willReadFrequently: true });
            g.scale(DPR, DPR);
            return [c, g];
        };

        // Soft light is summed as floating point at a fraction of the size, then
        // rounded with noise. Stacking dozens of faint 8-bit canvas gradients
        // instead leaves a visible grid across the nebulae.
        const paintClouds = () => {
            const step = 8;
            const w = Math.ceil(W / step) + 2, h = Math.ceil(TH / step) + 2;
            const light = new Float32Array(w * h * 4);
            const blob = (x, y, r, rgb, alpha, mid) => {
                const cx = x / step, cy = y / step, cr = r / step;
                for (let j = Math.max(0, Math.floor(cy - cr)); j <= Math.min(h - 1, cy + cr); j++) {
                    for (let i = Math.max(0, Math.floor(cx - cr)); i <= Math.min(w - 1, cx + cr); i++) {
                        const d = Math.hypot(i - cx, j - cy) / cr;
                        if (d >= 1) continue;
                        const a = alpha * (!mid ? (1 - d) * (1 - d) * (1 + 2 * d) : d < .6 ? 1 - d / .6 * (1 - mid) : mid * (1 - d) / .4);
                        const k = (j * w + i) * 4;
                        if (rgb) {
                            for (let c = 0; c < 3; c++) light[k + c] += rgb[c] * a;
                            light[k + 3] += a;
                        } else for (let c = 0; c < 4; c++) light[k + c] *= 1 - a;
                    }
                }
            };

            // faint nebula patches
            for (const [x, y, r, rgb, a] of [
                [.18, .26, .34, [62, 94, 156], .14],
                [.84, .70, .30, [86, 60, 138], .105],
                [.64, .14, .22, [44, 108, 126], .08],
                [.38, .86, .26, [120, 84, 60], .055],
            ]) blob(x * W, y * TH, r * Math.max(W, TH), rgb, a, .35);

            // Milky Way band
            for (let i = -16; i <= 16; i++) {
                const t = i / 16;
                const r = rand(100, 210), cool = rand(.035, .075), warm = rand(.015, .045);
                const isCool = random() < .72;
                blob(cxp + bdx * t * W * .75, cyp + bdy * t * W * .75, r,
                    isCool ? [146, 170, 204] : [194, 166, 136], isCool ? cool : warm);
            }
            for (let i = 0; i < 180; i++) {
                const t = rand(-.85, .85), offset = gauss() * TH * .18;
                blob(cxp + bdx * t * W - bdy * offset, cyp + bdy * t * W + bdx * offset,
                    rand(14, 70), [139, 155, 207], rand(.015, .055));
            }
            // dark dust lane
            for (let i = -10; i <= 10; i++) {
                const t = i / 10;
                blob(cxp + bdx * t * W * .8, cyp + bdy * t * W * .8 + 7 + Math.sin(t * 10) * 18, rand(26, 58), null, .38);
            }
            for (let branch = 0; branch < 3; branch++) {
                for (let j = -22; j <= 22; j++) {
                    const t = j / 22;
                    const off = Math.sin(t * 7 + branch * 2) * 25 + (branch - 1) * 30;
                    blob(cxp + bdx * t * W * .8 - bdy * off, cyp + bdy * t * W * .8 + bdx * off, rand(8, 24), null, .15);
                }
            }

            const c = document.createElement('canvas');
            c.width = W;
            c.height = TH;
            const g = c.getContext('2d', { willReadFrequently: true });
            const image = g.createImageData(W, TH);
            const out = image.data;
            let noise = 90210;
            for (let y = 0; y < TH; y++) {
                const v = y / step, j = Math.floor(v), fy = v - j;
                for (let x = 0; x < W; x++) {
                    const u = x / step, i = Math.floor(u), fx = u - i;
                    const k = (j * w + i) * 4, below = k + w * 4;
                    const at = c => (light[k + c] * (1 - fx) + light[k + 4 + c] * fx) * (1 - fy)
                        + (light[below + c] * (1 - fx) + light[below + 4 + c] * fx) * fy;
                    const clear = 1 - Math.min(1, at(3));
                    const o = (y * W + x) * 4;
                    for (let c = 0; c < 3; c++) {
                        noise = Math.imul(noise, 1664525) + 1013904223 | 0;
                        out[o + c] = Math.floor(at(c) + SKY[c] * clear + (noise >>> 8) / 16777216);
                    }
                    out[o + 3] = 255;
                }
            }
            g.putImageData(image, 0, 0);
            return c;
        };

        const buildDeepTexture = () => {
            const [c, g] = makeCanvas();
            g.drawImage(paintClouds(), 0, 0, W, TH);

            // small stars, denser near the band
            g.globalCompositeOperation = 'lighter';
            const n = Math.round((W * TH) / 285);
            for (let i = 0; i < n; i++) {
                let x, y;
                if (random() < 0.7) {
                    const t = rand(-0.85, 0.85);
                    const off = gauss() * TH * 0.13;
                    x = cxp + bdx * t * W * 0.9 - bdy * off;
                    y = cyp + bdy * t * W * 0.9 + bdx * off;
                } else {
                    x = rand(0, W);
                    y = rand(0, TH);
                }
                const alpha = rand(0.06, 0.42), size = rand(0.45, 1.15);
                if (x < 0 || x > W || y < 0 || y > TH) continue;
                g.fillStyle = `rgba(218, 228, 244, ${alpha.toFixed(3)})`;
                g.fillRect(x, y, size, size);
            }
            g.globalCompositeOperation = 'source-over';
            return c;
        };

        const buildMidTexture = () => {
            const [c, g] = makeCanvas();

            // ordinary stars
            const n = Math.round((W * TH) / 3100);
            for (let i = 0; i < n; i++) {
                const col = SPARKLE_COLORS[Math.floor(Math.pow(random(), 1.6) * SPARKLE_COLORS.length)];
                const r = rand(0.4, 1.1);
                const a = rand(0.14, 0.72);
                g.beginPath();
                g.arc(rand(0, W), rand(0, TH), r, 0, TAU);
                g.fillStyle = `rgba(${col}, ${a.toFixed(3)})`;
                g.fill();
            }

            // bright stars with spikes
            const spots = [
                { x: 0.12, y: 0.16, warm: false }, { x: 0.79, y: 0.11, warm: true },
                { x: 0.31, y: 0.72, warm: false }, { x: 0.90, y: 0.48, warm: false },
                { x: 0.52, y: 0.30, warm: true },  { x: 0.07, y: 0.62, warm: true },
                { x: 0.68, y: 0.86, warm: false }, { x: 0.44, y: 0.50, warm: false },
                { x: 0.95, y: 0.83, warm: true },
            ];
            spots.forEach((s) => {
                const x = s.x * W, y = s.y * TH;
                const col = s.warm ? '255, 226, 184' : '214, 228, 255';
                const halo = rand(5, 9);
                const grad = g.createRadialGradient(x, y, 0, x, y, halo);
                grad.addColorStop(0, `rgba(${col}, 0.55)`);
                grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
                g.fillStyle = grad;
                g.fillRect(x - halo, y - halo, halo * 2, halo * 2);

                const spike = rand(5, 12);
                g.strokeStyle = `rgba(${col}, 0.30)`;
                g.lineWidth = 0.8;
                g.beginPath();
                g.moveTo(x - spike, y); g.lineTo(x + spike, y);
                g.moveTo(x, y - spike); g.lineTo(x, y + spike);
                g.stroke();

                g.beginPath();
                g.arc(x, y, 1.3, 0, TAU);
                g.fillStyle = 'rgba(245, 250, 255, 0.95)';
                g.fill();
            });
            return c;
        };

        const seedSparkles = () => {
            sparkles = [];
            const n = Math.min(72, Math.round((W * TH) / 24000));
            for (let i = 0; i < n; i++) {
                sparkles.push({
                    x: rand(0, W),
                    y: rand(0, TH),
                    z: rand(0.25, 1),
                    r: rand(0.5, 1.3),
                    a: rand(0.25, 0.7),
                    tw: random() * TAU,
                    tws: rand(0.0006, 0.0018),
                    col: SPARKLE_COLORS[Math.floor(Math.pow(random(), 1.6) * SPARKLE_COLORS.length)],
                });
            }
        };


        const drawMeteors = step => {
            if (Math.random() < .0034*step && meteors.length < 2) {
                const speed = rand(15, 22);
                const fromLeft = Math.random() < 0.5;
                meteors.push({
                    x: fromLeft ? rand(-30,W*.24) : rand(W*.76,W+30),
                    y: rand(0, H * 0.5),
                    vx: (fromLeft ? 1 : -1) * speed,
                    vy: speed * rand(0.3, 0.5),
                    life: 1,
                });
            }
            for (let i = meteors.length - 1; i >= 0; i--) {
                const m = meteors[i];
                m.x += m.vx*step;
                m.y += m.vy*step;
                m.life -= step*Math.max(.011,Math.abs(m.vx)/(W*1.18+120));
                if (m.life <= 0) { meteors.splice(i, 1); continue; }
                const a = Math.sin(m.life * Math.PI)*.75;
                const tail = ctx.createLinearGradient(m.x,m.y,m.x-m.vx*10,m.y-m.vy*10);
                tail.addColorStop(0,'rgba(255,247,229,'+a+')');
                tail.addColorStop(.18,'rgba(168,205,255,'+a*.5+')');
                tail.addColorStop(1,'rgba(142,178,244,0)');
                ctx.strokeStyle = tail;
                ctx.lineWidth = 1.15;
                ctx.beginPath();
                ctx.moveTo(m.x, m.y);
                ctx.lineTo(m.x - m.vx * 10, m.y - m.vy * 10);
                ctx.stroke();
            }
        };

        const drawFrame = (step = 0) => {
            if (!deepTex) return;
            ctx.clearRect(0, 0, W, H);
            // Scroll restoration jumps hundreds of pixels on navigation.
            // Ease the sky over instead of jumping with it.
            const blend = reduce ? 1 : 1-Math.exp(-step*.22);
            skyY += (window.scrollY-skyY)*blend;
            density += (Number(emergingMode.current)-density)*blend;
            const sy = skyY;

            const oyD = Math.min(TH - H, sy*.018);
            const oyM = ((sy * 0.045) % TH + TH) % TH;
            const oxD = reduce ? 0 : -mx * 6;
            const oxM = reduce ? 0 : -mx * 14;

            ctx.drawImage(deepTex, oxD-6, -oyD, W+12, TH);
            ctx.drawImage(midTex, oxM-10, -oyM, W+20, TH);
            ctx.drawImage(midTex, oxM-10, -oyM + TH, W+20, TH);

            for (let i = 0; i < sparkles.length; i++) {
                const s = sparkles[i];
                if (!reduce) s.tw += s.tws * 16 * step;
                const tw = 0.55 + Math.sin(s.tw) * 0.45;
                const py = (((s.y - sy * 0.08 * s.z) % TH) + TH) % TH;
                const px = s.x - mx * 22 * s.z;
                ctx.beginPath();
                ctx.arc(px, py, s.r, 0, TAU);
                ctx.fillStyle = `rgba(${s.col}, ${(s.a * tw).toFixed(3)})`;
                ctx.fill();
            }

            if (!reduce) drawMeteors(step);
            if (density > .001) {
                // World-space fade: the sky grows denser below the bright horizon.
                const mask = ctx.createLinearGradient(0, 0, 0, H);
                for (let i = 0; i <= 8; i++) {
                    const worldY = sy + H * i / 8;
                    const p = Math.max(0, Math.min(1, (worldY - 180) / 1150));
                    const a = 1 - density*.94*(1 - p*p*(3 - 2*p));
                    mask.addColorStop(i / 8, `rgba(0,0,0,${a})`);
                }
                ctx.globalCompositeOperation = 'destination-in';
                ctx.fillStyle = mask;
                ctx.fillRect(0, 0, W, H);
                ctx.globalCompositeOperation = 'source-over';
            }
        };

        function loop(now) {
            raf = requestAnimationFrame(loop);
            const step = last ? Math.min(2,(now-last)*.03) : 0;
            last = now;
            mx += (targetX-mx)*(1-Math.exp(-step*.34));
            drawFrame(step);
        }

        const build = () => {
            W = window.innerWidth;
            TH = Math.ceil(H * 1.24);
            cxp = W * .58;
            cyp = TH * .36;
            seed = 35879;
            deepTex = buildDeepTexture();
            midTex = buildMidTexture();
            seedSparkles();
            drawFrame();
        };
        const resize = () => {
            H = window.innerHeight;
            canvas.width = window.innerWidth * DPR;
            canvas.height = H * DPR;
            ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
            clearTimeout(rebuild);
            if (!deepTex) { build(); return; }
            // A phone hides its address bar mid-scroll. The baked sky already
            // covers the extra height, so leave it alone.
            const covered = window.innerWidth === W && H <= TH && H > TH * .6;
            if (!covered) {
                W = window.innerWidth;
                TH = Math.max(TH, H);
                rebuild = setTimeout(build, 180);
            }
            drawFrame();
        };
        const onMove = (e) => {
            targetX = e.clientX / window.innerWidth - 0.5;
        };
        const onVisibility = () => {
            cancelAnimationFrame(raf);
            last = 0;
            if (!document.hidden && !reduce) raf = requestAnimationFrame(loop);
        };
        const onScroll = () => { if (reduce) drawFrame(); };
        const onMotion = () => { reduce = motion.matches; drawFrame(); onVisibility(); };

        paint.current = drawFrame;
        resize();
        if (!reduce) {
            raf = requestAnimationFrame(loop);
        }
        window.addEventListener('mousemove', onMove, { passive: true });
        window.addEventListener('resize', resize);
        window.addEventListener('scroll', onScroll, { passive: true });
        document.addEventListener('visibilitychange', onVisibility);
        motion.addEventListener('change', onMotion);

        return () => {
            paint.current = null;
            cancelAnimationFrame(raf);
            clearTimeout(rebuild);
            window.removeEventListener('resize', resize);
            window.removeEventListener('scroll', onScroll);
            motion.removeEventListener('change', onMotion);
            window.removeEventListener('mousemove', onMove);
            document.removeEventListener('visibilitychange', onVisibility);
        };
    }, []);

    return <canvas className="cosmos" ref={ref} aria-hidden="true" />;
};

export default Cosmos;
