import { bake } from '../common/artwork';
import { point } from '../common/bakeStream';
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
        let cancelBake;
        const light = sparks.getContext('2d');
        let width, height, top, end, frame, visible = false, elapsed = 0, last = 0;
        let grains = [], ready = false;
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
            sparks.width = Math.round(width*scale);
            sparks.height = Math.round(height*scale);
            light.setTransform(scale,0,0,scale,0,0);
            cancelBake?.();
            cancelBake = bake('dust',[width,height,scale],(image,particles) => {
                dust.width = image.width;
                dust.height = image.height;
                dust.getContext('2d').drawImage(image,0,0);
                image.close?.();
                grains = particles;
                layer.animate?.([{opacity:0},{}],500);
            });
        }

        function update() {
            if (!width || !height) return;
            const scroll = window.scrollY;
            const p = clamp(scroll/Math.max(1,Math.min(hero.offsetHeight-90,end-window.innerHeight*.55)));
            const fade = 1-smooth(clamp((p-.54)/.42));
            if (fade && !ready) {
                if (p <= .005 && !settled) return;
                seedStream();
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
                const [x,y] = point(width,height,t,grain.offset);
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
            cancelBake?.();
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
