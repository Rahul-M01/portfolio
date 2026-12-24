import { bake } from './artwork';
import { useEffect, useLayoutEffect, useRef } from 'react';

/* Site-wide backdrop. Milky Way band, nebulae and star dust are baked
   into offscreen textures once per resize; frames only blit those plus
   a small twinkling layer. Static frame under reduced motion. */

const TAU = Math.PI * 2;


// Seeded, so rebuilding the sky puts every star back where it was.
let seed = 1;
const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const rand = (a, b) => a + random() * (b - a);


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
        const DPR = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(1600000/(window.innerWidth*window.innerHeight)));
        // TH is the height of the baked sky, a little taller than the window.
        let W = 0, H = 0, TH = 0, raf = 0, last = 0, rebuild = 0;
        let cancelBake;
        let deepTex = null, midTex = null;
        let sparkles = [];
        const meteors = [];
        let mx = 0, targetX = 0, skyY = window.scrollY, density = Number(emergingMode.current);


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
            cancelBake?.();
            cancelBake = bake('sky',[W,TH,DPR],(deep,mid) => {
                deepTex?.close?.();
                midTex?.close?.();
                deepTex = deep;
                midTex = mid;
                seed = 35879;
                seedSparkles();
                drawFrame();
            });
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
            cancelBake?.();
            deepTex?.close?.();
            midTex?.close?.();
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
