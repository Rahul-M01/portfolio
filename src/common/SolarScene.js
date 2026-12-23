import React, { useEffect, useRef } from 'react';
import { createRenderer } from './planetRenderer';
import './solar.css';

const tau = Math.PI * 2;
const worlds = [
    // Project, surface map, orbit, initial longitude, diameter, tilt, atmospheric colour
    ['Agni', 'sun', 0, 0, 106, 0, [1,.49,.17]],
    ['Lekhak', 'mercury', .346, 5, 28, .06, [.8,.74,.65]],
    ['Kubera', 'venus_atmosphere', .433, 216, 43, -.06, [1,.64,.26]],
    ['Vaultrobe', 'earth_daymap', .51, 60, 63, -.39, [.23,.58,1]],
    ['Simulation', 'mars', .59, 301, 39, -.44, [1,.45,.25]],
    ['Bhima', 'jupiter', .71, 144, 91, -.07, [.94,.71,.49]],
    ['Drishti', 'saturn', .82, 356, 69, .37, [.93,.8,.56]],
    ['Yudhishtra', 'uranus', .91, 252, 49, 1.42, [.35,.85,.94]],
    ['Drishyam', 'neptune', 1, 194, 55, -.48, [.2,.42,1]],
].map(([title,map,orbit,degrees,size,tilt,air], id) => ({
    title, map, orbit, angle:degrees*Math.PI/180, size, tilt, air, id,
}));

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const colour = body => body.air.map(channel => Math.round(channel*255)).join(',');

function glow(ctx, x, y, radius, rgb, opacity) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
    for (const [stop, strength] of [[0,1],[.25,.52],[.52,.14],[1,0]]) {
        gradient.addColorStop(stop, 'rgba(' + rgb + ',' + opacity*strength + ')');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
}

function drawFallback(ctx, { x,y,radius,body,light }) {
    const rgb = colour(body);
    const fill = ctx.createRadialGradient(x+radius*light[0]*.75,y-radius*light[1]*.75,0,x,y,radius);
    fill.addColorStop(0, body.id ? 'white' : '#fff9ce');
    fill.addColorStop(.45,'rgb(' + rgb + ')');
    fill.addColorStop(1, body.id ? '#060812' : '#ff731c');
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x,y,radius,0,tau);
    ctx.fill();
    if (body.id === 6) {
        ctx.beginPath();
        ctx.ellipse(x,y,radius*1.76,radius*.52,-body.tilt,0,tau);
        ctx.strokeStyle = '#e5c594bd';
        ctx.lineWidth = radius*.25;
        ctx.stroke();
    }
}

function layout(width, height, time, bodies, mode, selected) {
    if (mode !== 'map') {
        const body = bodies[0];
        const horizon = mode === 'horizon';
        const radius = horizon ? Math.max(width*.82,height*1.6) :
            Math.min(height*.39, width*(body.id === 6 ? .214 : .38));
        return [{ body, x:width*.5, y:horizon ? radius+height*.33 : height*.5,
            radius, light:horizon ? [.14,.28,-.95] : [-.81,.53,.25] }];
    }
    const narrow = width < 640;
    const major = width * (narrow ? .39 : .427);
    const minor = height * (narrow ? .433 : .415);
    const slope = narrow ? -.18 : -Math.min(.13, height*.17/major);
    const scale = clamp(Math.min(width/1080,height/500),.53,1.28);
    const points = bodies.map(body => {
        // Keep neighbouring orbits separated so their links remain selectable.
        const drift = .13 * (1-body.orbit) * Math.sin(time*.13);
        const theta = body.angle + time*.032 + drift;
        const dx = major*body.orbit*Math.cos(theta);
        const dy = minor*body.orbit*Math.sin(theta);
        const x = width/2 + dx*Math.cos(slope) - dy*Math.sin(slope);
        const y = height/2 + dx*Math.sin(slope) + dy*Math.cos(slope);
        const phase = Math.atan2(height/2-y,width/2-x);
        const front = .31 - Math.sin(theta)*.24;
        const side = Math.sqrt(1-front*front);
        const radius = body.size*scale/2 * (body.title === selected ? 1.18 : 1);
        return { body, x, y, radius, light:[side*Math.cos(phase),-side*Math.sin(phase),front], theta };
    });
    return { points, major, minor, slope };
}

function drawOrbits(ctx, system, width, height, time, selected) {
    const { major, minor, slope, points } = system;
    ctx.save();
    ctx.translate(width/2,height/2);
    ctx.rotate(slope);
    // A narrow asteroid belt gives the orbital plane depth, even when paused.
    for (let i=0; i<1100; i++) {
        const angle = i*2.39996 + time*(.023+.002*Math.sin(i));
        const r = .644 + .027*Math.sin(234.7*i)*Math.cos(34*i);
        const size = i%9 === 0 ? 1.4 : .74;
        ctx.fillStyle = i%5 === 0 ? '#f9cc9459' : '#cbd3ec3b';
        ctx.fillRect(major*r*Math.cos(angle), minor*r*Math.sin(angle), size, size);
    }
    for (const {body,theta} of points.slice(1)) {
        const active = selected === body.title;
        ctx.beginPath();
        ctx.ellipse(0,0,major*body.orbit,minor*body.orbit,0,0,tau);
        ctx.strokeStyle = active ? '#f5cd875c' : '#c5c6d536';
        ctx.lineWidth = active ? 1.05 : .8;
        ctx.stroke();
        for (let i=0;i<28;i++) {
            ctx.beginPath();
            ctx.ellipse(0,0,major*body.orbit,minor*body.orbit,0,theta-(i+1)*.022,theta-i*.022);
            ctx.strokeStyle = 'rgba('+colour(body)+','+(1-i/28)*(active ? .88 : .39)+')';
            ctx.lineWidth = active ? 1.7 : 1.1;
            ctx.stroke();
        }
    }
    ctx.restore();
}

function placeLabels(points, buttons, width, height) {
    const occupied = points.map(({x,y,radius,body}) => ({x,y,w:radius*(body.id === 6 ? 3.4 : 2)+8,h:radius*2+8}));
    for (const point of points) {
        const {x,y,body,radius} = point;
        const control = buttons[body.title];
        const {button,label,width:w,height:h} = control;
        const gap = Math.max(20, radius + 8);
        let best;
        let cost = Infinity;
        for (const [dx,dy] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,1],[1,-1],[-1,-1]]) {
            const left = clamp(x+dx*(gap+w/2), w/2+3, width-w/2-3);
            const top = clamp(y+dy*(gap+h/2), h/2+2, height-h/2-2);
            let overlap = control.dx === dx && control.dy === dy ? -12 : 0;
            for (const rect of occupied) {
                const across = Math.max(0,(rect.w+w)/2+3-Math.abs(rect.x-left));
                const down = Math.max(0,(rect.h+h)/2+3-Math.abs(rect.y-top));
                overlap += across*down;
            }
            if (overlap < cost) {
                best = {x:left,y:top,w,h,dx,dy};
                cost = overlap;
                if (cost <= -12) break;
            }
        }
        occupied.push(best);
        control.dx = best.dx;
        control.dy = best.dy;
        button.style.transform = 'translate('+x+'px,'+y+'px)';
        button.style.setProperty('--diameter',radius*2+'px');
        label.style.transform = 'translate('+(best.x-x-w/2)+'px,'+(best.y-y-h/2)+'px)';
    }
}

export default function SolarScene({ project, selected, paused, children, horizon = false }) {
    const host = useRef(null);
    const state = useRef({});
    const mode = horizon ? 'horizon' : project ? 'portrait' : 'map';
    const selectedTitle = selected?.title;
    const title = project?.title;
    useEffect(() => {
        const node = host.current;
        if (!window.ResizeObserver || !window.IntersectionObserver) return undefined;
        const background = node.querySelector('.orbit-lines');
        const canvas = node.querySelector('.solar-bodies');
        const ctx = background.getContext('2d');
        const bodies = horizon ? worlds.filter(body => body.map === 'earth_daymap')
            : worlds.filter(body => !title || body.title === title);
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const buttons = {};
        let width, height, visible = false, frame, last, time = 0;
        let renderer;
        function paint() {
            if (!visible || !width || !height || document.hidden) return;
            ctx.clearRect(0,0,width,height);
            const { active } = state.current;
            const scene = layout(width,height,time,bodies,mode,active);
            const points = scene.points || scene;
            if (mode === 'map') {
                drawOrbits(ctx,scene,width,height,time,active);
                placeLabels(points, buttons, width, height);
            }
            for (const point of points) {
                const {body,x,y,radius} = point;
                if (horizon) {
                    glow(ctx,x+width*.13,height*.39,height*.72,'255,110,31',.85);
                    glow(ctx,x,height*.46,width*.64,'63,120,190',.26);
                } else if (!body.id) {
                    glow(ctx,x,y,radius*5.1,'248,88,13',.52);
                    glow(ctx,x,y,radius*2.3,'255,149,36',.55);
                } else {
                    glow(ctx,x,y,radius*2.1,colour(body),body.title === active ? .42 : .16);
                }
                if (!renderer) drawFallback(ctx,point);
            }
            renderer?.draw(points,width,height,time);
        }
        function tick(now) {
            frame = requestAnimationFrame(tick);
            if (now-last < 1000/30) return;
            time += Math.min(.08,(now-last)/1000);
            last = now;
            paint();
        }
        function sync() {
            cancelAnimationFrame(frame);
            if (!visible || document.hidden) return;
            paint();
            last = performance.now();
            if (!motion.matches && !state.current.stopped) frame = requestAnimationFrame(tick);
        }
        function resize() {
            width = node.clientWidth;
            height = node.clientHeight;
            const scale = Math.min(window.devicePixelRatio || 1,2,2048/Math.max(width,1));
            for (const layer of [background,canvas]) {
                layer.width = Math.round(width*scale);
                layer.height = Math.round(height*scale);
            }
            ctx.setTransform(scale,0,0,scale,0,0);
            for (const button of node.querySelectorAll('[data-world]')) {
                const label = button.querySelector('.world-label');
                buttons[button.dataset.world] = {button,label,width:label.offsetWidth,height:label.offsetHeight};
            }
            paint();
        }
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible && renderer === undefined) renderer = createRenderer(canvas,bodies,paint);
            sync();
        }, {rootMargin:'120px'});
        function contextLost(event) {
            event.preventDefault();
            renderer?.dispose();
            renderer = null;
            paint();
        }
        function contextRestored() {
            renderer = createRenderer(canvas,bodies,paint);
            paint();
        }
        canvas.addEventListener('webglcontextlost',contextLost);
        canvas.addEventListener('webglcontextrestored',contextRestored);
        const sizes = new ResizeObserver(resize);
        state.current.sync = sync;
        resize();
        sizes.observe(node);
        observer.observe(node);
        motion.addEventListener('change',sync);
        document.addEventListener('visibilitychange',sync);
        return () => {
            cancelAnimationFrame(frame);
            canvas.removeEventListener('webglcontextlost',contextLost);
            canvas.removeEventListener('webglcontextrestored',contextRestored);
            sizes.disconnect();
            observer.disconnect();
            renderer?.dispose();
            motion.removeEventListener('change',sync);
            document.removeEventListener('visibilitychange',sync);
        };
    }, [mode,title,horizon]);

    useEffect(() => {
        state.current.active = selectedTitle;
        state.current.stopped = paused;
        state.current.sync?.();
    }, [selectedTitle,paused]);

    return <div className={'solar-scene solar-'+mode} ref={host}>
        <canvas className="orbit-lines" aria-hidden="true" />
        <canvas className="solar-bodies" aria-hidden="true" />
        {children}
    </div>;
}
