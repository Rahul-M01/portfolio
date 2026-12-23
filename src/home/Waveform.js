import React, { useEffect, useRef, useState } from 'react';

const stages = [
    ['Inspiral', 'As the black holes orbit closer together, the waves get stronger and the peaks get closer together.'],
    ['Merger', 'The black holes merge. The signal reaches its largest amplitude around this point.'],
    ['Ringdown', 'The new black hole settles down. The waves fade away within a few more cycles.'],
];

// A schematic chirp, with a continuous phase at the start of the ringdown.
function chirp(x) {
    const t = x / .69;
    if (t > 1) return Math.cos((t-1)*110)*Math.exp(-(t-1)*12);
    return (.14+.86*t**4)*Math.cos(24*(t-1)+21.5*(t**4-1));
}

export default function Waveform() {
    const ref = useRef(null);
    const [phase, setPhase] = useState(1);
    useEffect(() => {
        if (!window.ResizeObserver || !window.IntersectionObserver) return undefined;
        const canvas = ref.current;
        const ctx = canvas.getContext('2d');
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let visible = false, frame, last = 0;
        function draw(time) {
            const w = canvas.width;
            const h = canvas.height;
            ctx.clearRect(0,0,w,h);
            const [start,end] = [[0,.57],[.57,.72],[.72,1]][phase];
            const gradient = ctx.createLinearGradient(0,0,w,0);
            gradient.addColorStop(0,'transparent');
            gradient.addColorStop(Math.max(.01,start-.04),'#70829e');
            gradient.addColorStop(Math.max(.06,start),'#ffb855');
            gradient.addColorStop(Math.min(end,.94),'#ffe0ab');
            gradient.addColorStop(Math.min(.98,end+.04),'#7c94b4');
            gradient.addColorStop(1,'transparent');
            ctx.strokeStyle = gradient;
            for (let layer=14; layer>=0; layer--) {
                ctx.beginPath();
                for (let i=0; i<=w; i+=2) {
                    const x = i/w;
                    const offset = layer*.0018*Math.sin(7*x+time*.00065+layer*.17);
                    const y = h*(.5-.43*chirp(x+offset)*(1-layer*.023));
                    ctx.lineTo(i,y);
                }
                ctx.globalAlpha = layer === 0 ? 1 : .105;
                ctx.lineWidth = layer === 0 ? 2.7 : 1.3;
                ctx.stroke();
            }
            if (!motion.matches) {
                const fraction = (time%4200)/4200;
                const x = start+(end-start)*fraction;
                const y = h*(.5-.43*chirp(x));
                ctx.globalAlpha = Math.sin(fraction*Math.PI);
                const radius = 26*canvas.width/canvas.clientWidth;
                const light = ctx.createRadialGradient(w*x,y,0,w*x,y,radius);
                light.addColorStop(0,'#fffbdd');
                light.addColorStop(.13,'#ffcb80');
                light.addColorStop(.34,'#ff9d3555');
                light.addColorStop(1,'transparent');
                ctx.fillStyle = light;
                ctx.fillRect(w*x-radius,y-radius,2*radius,2*radius);
            }
            ctx.globalAlpha = 1;
        }
        function tick(now) {
            frame = requestAnimationFrame(tick);
            if (now-last < 40) return;
            last = now;
            draw(now);
        }
        function sync() {
            cancelAnimationFrame(frame);
            if (!visible || document.hidden) return;
            draw(0);
            if (!motion.matches) frame = requestAnimationFrame(tick);
        }
        const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); });
        const sizes = new ResizeObserver(() => {
            const ratio = Math.min(2,window.devicePixelRatio || 1);
            canvas.width = canvas.clientWidth*ratio;
            canvas.height = canvas.clientHeight*ratio;
            sync();
        });
        sizes.observe(canvas);
        observer.observe(canvas);
        motion.addEventListener('change',sync);
        document.addEventListener('visibilitychange',sync);
        return () => {
            cancelAnimationFrame(frame);
            sizes.disconnect();
            observer.disconnect();
            motion.removeEventListener('change',sync);
            document.removeEventListener('visibilitychange',sync);
        };
    }, [phase]);

    return <figure className="chirp">
        <canvas ref={ref} role="img" aria-label="Illustration of a gravitational wave growing in amplitude and frequency, then fading after the merger" />
        <figcaption className="shell">
            <div role="group" aria-label="Stages of a merger">{stages.map(([name],i) =>
                <button key={name} aria-pressed={phase === i} onClick={() => setPhase(i)}>{name}</button>)}</div>
            <p aria-live="polite">{stages[phase][1]}</p>
        </figcaption>
    </figure>;
}
