import { useEffect, useRef, useState } from 'react';
import horizon from '../assets/black-hole-horizon.jpg';
import { behindStill } from './afterLaunch';
import { animateHole } from './holeRenderer';
import { holeWorker } from './workers';
import './black-hole.css';

export default function BlackHole() {
    const ref = useRef(null);
    const [ready, setReady] = useState(false);

    useEffect(() => {
        const node = ref.current;
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        let visible, renderer, worker, cancel;
        function insert() {
            const canvas = document.createElement('canvas');
            node.insertBefore(canvas,node.lastChild);
            return canvas;
        }
        let canvas = insert();
        function sync() {
            if (!worker && !renderer) return;
            const w = node.clientWidth, h = node.clientHeight;
            const scale = Math.min(window.devicePixelRatio || 1,1.5,1920/w,Math.sqrt(1650000/(w*h)));
            const state = {
                width: Math.max(1,Math.round(w*scale)), height: Math.max(1,Math.round(h*scale)),
                mobile: w < 700, active: visible && !document.hidden && !motion.matches
            };
            if (worker) worker.postMessage(state);
            else renderer.update(state);
        }
        function fallback() {
            if (worker) {
                worker.terminate();
                worker = null;
                canvas.remove();
                canvas = insert();
            }
            setReady(false);
            renderer = animateHole(canvas,horizon,setReady);
            sync();
        }
        function start() {
            if (canvas.transferControlToOffscreen && window.Worker) {
                try {
                    worker = holeWorker();
                    worker.onmessage = ({data}) => data ? setReady(true) : fallback();
                    worker.onerror = fallback;
                    const offscreen = canvas.transferControlToOffscreen();
                    worker.postMessage({canvas:offscreen,src:new URL(horizon,document.baseURI).href},[offscreen]);
                    sync();
                    return;
                } catch { /* Keep the still visible during fallback. */ }
            }
            fallback();
        }
        function update() {
            if (visible && !motion.matches) cancel ??= behindStill(start);
            sync();
        }
        const observer = new ResizeObserver(sync);
        observer.observe(node);
        const intersection = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            update();
        }, {rootMargin:'-125px 0px 0px 0px'});
        intersection.observe(node);
        motion.addEventListener('change',update);
        document.addEventListener('visibilitychange',sync);
        return () => {
            cancel?.();
            worker?.terminate();
            renderer?.dispose();
            observer.disconnect();
            intersection.disconnect();
            motion.removeEventListener('change',update);
            document.removeEventListener('visibilitychange',sync);
            canvas.remove();
        };
    }, []);

    return <div ref={ref} className={`black-hole ${ready ? 'is-ready' : ''}`} aria-hidden="true">
        <img className="black-hole-fallback" src={horizon} alt="" fetchpriority="high" />
        <div className="black-hole-shade" />
    </div>;
}
