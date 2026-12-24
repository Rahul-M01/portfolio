import { useEffect, useRef } from 'react';
import { afterLaunch } from '../common/afterLaunch';

const clamp = n => Math.max(0, Math.min(1,n));
const smooth = n => n*n*(3-2*n);

// A stream of grains follows the tangent of the disc, then turns into the
// orbital plane. Both ends are measured from the actual layout.
export default function Stardust() {
    const ref = useRef(null);
    useEffect(() => {
        const layer = ref.current;
        const hero = layer.parentElement.previousElementSibling;
        const map = layer.nextElementSibling;
        if (!map || !hero || !window.ResizeObserver || !window.IntersectionObserver) return;
        const still = window.matchMedia('(prefers-reduced-motion: reduce)');
        const [dust, sparks] = layer.children;
        // Drawn once, in software: thousands of grains would stall the GPU.
        const g = dust.getContext('2d',{willReadFrequently:true});
        const light = sparks.getContext('2d');
        let width, height, top, end, frame, visible = false, elapsed = 0, last = 0;
        let grains = [], ready = false;
        function point(t, offset) {
            const mobile = width < 701;
            const twist = Math.sin(t*6.28+.4);
            const spread = Math.sin(t*Math.PI);
            const bend = offset * spread * (.85+.24*Math.sin(t*8+offset*.5));
            const x = .5 + (mobile ? .18 : .32)*(1-t)
                - Math.sin(t*6.28)*(mobile ? .18 : .205) + bend*.042;
            const y = t - .095*twist*(1-t) + .016 + bend*.05 + offset*spread*.022;
            return [x*width, y*height];
        }

        function resize() {
            width = hero.clientWidth;
            top = hero.offsetHeight*(width < 701 ? .68 : .56);
            end = map.getBoundingClientRect().top-hero.getBoundingClientRect().top+map.offsetHeight/2;
            height = end-top;
            if (height <= 0 || !width) return;
            layer.style.top = (top-hero.offsetHeight)+'px';
            layer.style.height = height+'px';
            ready = false;
            update();
        }
        function seedStream() {
            ready = true;
            const scale = Math.min(1.5,window.devicePixelRatio || 1,1800/width);
            for (const canvas of [dust,sparks]) {
                canvas.width = Math.round(width*scale);
                canvas.height = Math.round(height*scale);
                canvas.getContext('2d').setTransform(scale,0,0,scale,0,0);
            }
            // Seed the stream so changing orientation never reshuffles it.
            let seed = 35879;
            const random = () => (seed = seed*16807 % 2147483647)/2147483647;
            const scatter = () => (random()+random()+random()-1.5);
            g.globalCompositeOperation = 'lighter';
            for (let i=0; i<70; i++) {
                const offset = scatter()*(i%3 ? 1.7 : .45);
                const start = random()*.52;
                const finish = start+.15+random()*.32;
                const color = i%4 ? '252,125,42' : '255,213,161';
                const gradient = g.createLinearGradient(0,start*height,0,finish*height);
                gradient.addColorStop(0,'rgba('+color+',0)');
                gradient.addColorStop(.5,'rgba('+color+',.065)');
                gradient.addColorStop(1,'rgba('+color+',0)');
                g.strokeStyle = gradient;
                g.lineWidth = i%5 ? .55+random() : random()*11;
                g.beginPath();
                for (let t=start; t<=finish; t+=.004) g.lineTo(...point(t,offset));
                g.stroke();
            }
            for (let i=0; i<Math.min(15000,width*14); i++) {
                const t = random();
                const [x,y] = point(t,scatter()*(i%4 ? 2.6 : 6));
                const size = .35+random()**4*1.55;
                g.globalAlpha = .19+random()*.69;
                g.fillStyle = i%4 ? '#ffbb6e' : '#fff6e5';
                g.fillRect(x+scatter()*15,y+scatter()*10,size,size*.7);
            }
            grains = Array.from({length:230},()=>({
                t:random(), offset:scatter()*2.8, speed:.035+random()*.09, size:.45+random()**2*1.3,
            }));
        }

        function update() {
            if (!width || !height) return;
            const scroll = window.scrollY;
            const p = clamp(scroll/Math.max(1,Math.min(hero.offsetHeight-90,end-window.innerHeight*.55)));
            const fade = 1-smooth(clamp((p-.54)/.42));
            if (fade && !ready) {
                if (p <= .005 && !settled) return;
                seedStream();
                layer.animate?.([{opacity:0},{}],500);
            }
            layer.style.opacity = fade*(.2+.78*smooth(clamp(p*3.1)));
            if (still.matches) return;
            map.style.setProperty('--approach',1-smooth(clamp((p-.25)/.69)));
            if (!fade || p <= .005) {
                cancelAnimationFrame(frame);
                frame = 0;
            } else if (visible && p > .005 && !frame && !document.hidden) {
                last = performance.now();
                frame = requestAnimationFrame(draw);
            }
        }
        function draw(now) {
            elapsed += Math.min(.05,Math.max(0,(now-last)*.001));
            last = now;
            light.clearRect(0,0,width,height);
            light.fillStyle = '#ffe8c4';
            for (const grain of grains) {
                const t = (grain.t+grain.speed*elapsed)%1;
                const [x,y] = point(t,grain.offset);
                light.globalAlpha = .57+.4*Math.sin(t*34+grain.offset);
                light.fillRect(x,y,grain.size,grain.size);
            }
            frame = requestAnimationFrame(draw);
        }
        function sync() {
            cancelAnimationFrame(frame);
            frame = 0;
            if (still.matches) {
                map.style.removeProperty('--approach');
                light.clearRect(0,0,width,height);
            }
            update();
        }
        let settled = false;
        const cancel = afterLaunch(() => { settled = true; update(); });
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            sync();
        });
        observer.observe(hero);
        const sizes = new ResizeObserver(resize);
        sizes.observe(hero);
        sizes.observe(map);
        window.addEventListener('scroll',update,{passive:true});
        still.addEventListener('change',sync);
        document.addEventListener('visibilitychange',sync);
        return () => {
            cancel();
            observer.disconnect();
            sizes.disconnect();
            cancelAnimationFrame(frame);
            map.style.removeProperty('--approach');
            window.removeEventListener('scroll',update);
            still.removeEventListener('change',sync);
            document.removeEventListener('visibilitychange',sync);
        };
    },[]);
    return <div ref={ref} className="stardust" aria-hidden="true"><canvas /><canvas /></div>;
}
