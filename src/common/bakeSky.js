const TAU = Math.PI * 2;
const SKY = [5, 8, 14]; // --bg

// Seeded, so rebuilding the sky puts every star back where it was.
let seed = 35879;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const rand = (a, b) => a + random() * (b - a);
const gauss = () => (random() + random() + random() - 1.5) / 1.5;

const SPARKLE_COLORS = ['226, 236, 248', '198, 214, 255', '255, 243, 224', '255, 218, 176'];

export function bakeSky(W,TH,DPR) {
    const cxp = W*.58, cyp = TH*.36;
    const ang = -.53, bdx = Math.cos(ang), bdy = Math.sin(ang);
    seed = 35879;
    const makeCanvas = () => {
        const c = typeof document === 'undefined' ? new OffscreenCanvas(1,1) : document.createElement('canvas');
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

        const c = typeof document === 'undefined' ? new OffscreenCanvas(1,1) : document.createElement('canvas');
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

    return [buildDeepTexture(),buildMidTexture()];
}
