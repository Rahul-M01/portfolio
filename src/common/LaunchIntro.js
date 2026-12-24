import { useEffect, useRef, useState } from 'react';
import { setLaunching } from './afterLaunch';
import { fragment, vertex } from './launchShader';
import { link, whenLinked } from './shader';
import './launch-intro.css';

const LENGTH = 3.2;
const clamp = value => Math.min(1,Math.max(0,value));
const smooth = (from, to, value) => {
    const t = clamp((value-from)/(to-from));
    return t*t*(3-2*t);
};

let played = false;
function shouldPlay() {
    if (played || window.location.hash || window.scrollY > 40 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try { if (sessionStorage.getItem('portfolio-launch-v4')) return false; } catch { /* Private mode. */ }
    setLaunching(true);
    return true;
}

// Where the black hole sits, in screen heights from the middle of the window.
// The numbers match the crop in BlackHole.js.
function findHole() {
    const box = document.querySelector('.atlas .black-hole')?.getBoundingClientRect();
    if (!box?.width) return [.35,.05];
    const aspect = box.width/box.height, photo = 1672/941;
    const x = aspect < photo ? (.737-(box.width < 700 ? .63 : .5))*photo/aspect+.5 : .737;
    const y = aspect < photo ? .465 : (.465-.5)*aspect/photo+.5;
    return [(box.left+x*box.width-window.innerWidth/2)/window.innerHeight,
        .5-(box.top+(1-y)*box.height)/window.innerHeight];
}

// Every part of the scene at one moment, in seconds from ignition.
function sceneAt(t, hole, tall) {
    const lift = Math.max(0,t-.72);
    const climb = .62*lift*lift*(1+lift*1.3);
    const high = smooth(1.05,1.95,t);
    const leaving = clamp((t-1.92)/.98);
    const gone = leaving*leaving*(2.1-1.1*leaving);
    const shake = smooth(.12,.5,t)*(1-smooth(1.1,1.8,t))*.0017;
    const from = [0,-.265+.20*smooth(.72,1.9,t)];
    const via = [0,Math.max(.36,hole[1]+.24)];
    const at = axis => (1-gone)*(1-gone)*from[axis]+2*gone*(1-gone)*via[axis]+gone*gone*hole[axis];
    const slope = axis => (1-gone)*(via[axis]-from[axis])+gone*(hole[axis]-via[axis]);
    return {
        time:t, power:smooth(.1,.5,t)*(.94+.06*Math.sin(t*71)), high, travelled:climb*2.4,
        speed:smooth(.95,1.75,t)*(1-smooth(1.9,2.5,t)),
        ground:-.31-.13*smooth(.75,1.9,t)-.25*smooth(1.9,2.6,t), bend:5.2-3.9*smooth(.8,1.9,t), pad:-.31-climb*.95,
        smoke:1-Math.exp(-Math.max(0,t-.2)*1.15), clear:smooth(1.9,2.45,t),
        craft:[at(0)+Math.sin(t*93)*shake,at(1)+Math.sin(t*117)*shake,tall*Math.pow(1-gone,1.35)+.006,Math.atan2(slope(0),slope(1))],
        from, via, goal:hole, gone, glint:smooth(2.82,2.92,t)*(1-smooth(2.92,3.18,t)),
    };
}

export default function LaunchIntro() {
    const [visible, setVisible] = useState(shouldPlay);
    const [leaving, setLeaving] = useState(false);
    const ref = useRef(null);

    useEffect(() => {
        if (!visible) return undefined;
        setLaunching(true);
        const canvas = document.createElement('canvas');
        ref.current.prepend(canvas);
        const gl = canvas.getContext('webgl',{antialias:false,powerPreference:'high-performance'});
        let frame, stopWaiting, leave, ended = false;
        function end() {
            if (ended) return;
            ended = true;
            played = true;
            try { sessionStorage.setItem('portfolio-launch-v4','1'); } catch { /* The flag above is enough. */ }
            setVisible(false);
            setLaunching(false);
        }
        // Skip on any sign of wanting to get on with it.
        function skip() {
            if (leave) return;
            setLeaving(true);
            leave = setTimeout(end,260);
        }
        if (!gl) {
            end();
            return undefined;
        }
        const program = link(gl,vertex,fragment);
        const patience = setTimeout(skip,2500);
        stopWaiting = whenLinked(gl,program,linked => {
            clearTimeout(patience);
            if (!linked) { end(); return; }
            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
            gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
            const corner = gl.getAttribLocation(program,'corner');
            gl.enableVertexAttribArray(corner);
            gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
            const uniforms = {};
            const set = (name, value) => {
                uniforms[name] ??= gl.getUniformLocation(program,name);
                if (Array.isArray(value)) gl['uniform'+value.length+'fv'](uniforms[name],value);
                else gl.uniform1f(uniforms[name],value);
            };
            const {innerWidth:width,innerHeight:height} = window;
            let scale = Math.min(window.devicePixelRatio || 1,Math.sqrt(1500000/(width*height)));
            const fit = () => {
                canvas.width = Math.round(width*scale);
                canvas.height = Math.round(height*scale);
                gl.viewport(0,0,canvas.width,canvas.height);
            };
            fit();
            const hole = findHole();
            const tall = Math.min(.40,.27+.17*width/height);
            let t = 0, begun, last, slow = 0, drawn = 0;
            frame = requestAnimationFrame(function draw(now) {
                const step = last ? now-last : 16;
                last = now;
                begun ??= now;
                // A stalled frame holds the scene still instead of skipping
                // it, but nobody should sit through a launch in slow motion.
                t += Math.min(step,34)/1000;
                if (t >= LENGTH) { end(); return; }
                if (now-begun > 5000) { skip(); return; }
                if (++drawn > 4 && step > 24) slow++;
                if (slow > 5 && scale > .5) {
                    slow = 0;
                    scale *= .7;
                    fit();
                }
                set('size',[canvas.width,canvas.height]);
                for (const [name,value] of Object.entries(sceneAt(t,hole,tall))) set(name,value);
                gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
                if (t > 1.9) document.documentElement.classList.remove('is-launching');
                ref.current.classList.toggle('is-flying',t > .85);
                frame = requestAnimationFrame(draw);
            });
        });
        const button = ref.current.querySelector('.launch-skip');
        button.addEventListener('click',skip);
        const events = ['wheel','touchmove','keydown','pointerdown','resize'];
        for (const event of events) window.addEventListener(event,skip,{passive:true});
        return () => {
            button.removeEventListener('click',skip);
            for (const event of events) window.removeEventListener(event,skip);
            clearTimeout(patience);
            clearTimeout(leave);
            cancelAnimationFrame(frame);
            stopWaiting?.();
            gl.getExtension('WEBGL_lose_context')?.loseContext();
            canvas.remove();
            setLaunching(false);
        };
    }, [visible]);

    if (!visible) return null;
    return <div ref={ref} className={'launch-intro'+(leaving ? ' is-leaving' : '')}>
        <p className="launch-name" aria-hidden="true">Rahul Mahajan</p>
        <button className="launch-skip">Skip</button>
    </div>;
}
