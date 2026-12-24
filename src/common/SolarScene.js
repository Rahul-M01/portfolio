import React, { useContext, useLayoutEffect, useRef } from 'react';
import { PlanetJourney, captureText, copyPlanets, flyBetween, flyToPlanet, hideUntilDrawn } from './planetFlight';
import { afterLaunch } from './afterLaunch';
import { solarRenderer } from './solarRenderer';
import './solar.css';

const tau = Math.PI * 2;
const spins = [.007,.003,-.004,.013,.011,.021,.018,-.012,.014];
const worlds = [
    // Project, surface map, orbit, initial longitude, diameter, tilt, atmospheric colour
    ['Agni', 'sun', 0, 0, 106, 0, [1,.49,.17]],
    ['Lekhak', 'mercury', .405, 5, 28, .06, [.8,.74,.65]],
    ['Kubera', 'venus_atmosphere', .466, 216, 43, -.06, [1,.64,.26]],
    ['Vaultrobe', 'earth_daymap', .523, 60, 63, -.39, [.23,.58,1]],
    ['Simulation', 'mars', .59, 301, 39, -.44, [1,.45,.25]],
    ['Bhima', 'jupiter', .71, 144, 91, -.07, [.94,.71,.49]],
    ['Drishti', 'saturn', .82, 356, 69, .37, [.93,.8,.56]],
    ['Yudhishtra', 'uranus', .91, 252, 49, 1.42, [.35,.85,.94]],
    ['Drishyam', 'neptune', 1, 194, 55, -.48, [.2,.42,1]],
].map(([title,map,orbit,degrees,size,tilt,air], id) => ({
    title, map, orbit, angle:degrees*Math.PI/180, size, tilt, air, id,
    spin:spins[id], rgb:air.map(channel => Math.round(channel*255)).join(','),
}));

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function glow(ctx, x, y, radius, rgb, opacity) {
    const gradient = ctx.createRadialGradient(x,y,0,x,y,radius);
    for (const [stop, strength] of [[0,1],[.25,.52],[.52,.14],[1,0]]) {
        gradient.addColorStop(stop, 'rgba(' + rgb + ',' + opacity*strength + ')');
    }
    ctx.fillStyle = gradient;
    ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
}

function drawFallback(ctx, { x,y,radius,body,light }) {
    const rgb = body.rgb;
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

// The planet turns to night as its page scrolls away, and the next one comes
// up into daylight. `travelled` runs from 0 to 1 over that distance.
function duskLight(travelled) {
    const t = travelled*travelled*(3-2*travelled);
    const light = [-.81+.23*t,.53-.16*t,.25-1.05*t];
    const length = Math.hypot(...light);
    return light.map(axis => axis/length);
}
function dawnLight(travelled) {
    const front = -.98+.5*travelled;
    const side = Math.sqrt(1-front*front);
    return [side*-.42,side*.907,front];
}

function layout(width, height, time, bodies, mode, emphasis, travelled) {
    if (mode !== 'map') {
        const body = bodies[0];
        const horizon = mode === 'horizon';
        if (mode === 'rise') {
            const radius = Math.max(width*(body.id === 6 ? .3 : .44),height*1.1);
            return [{ body, x:width*.5, y:radius+height*((body.id ? .25 : .36)+.42*(1-travelled)), radius, light:dawnLight(travelled) }];
        }
        const radius = horizon ? Math.max(width*.82,height*1.6) :
            Math.min(height*(body.id ? .39 : .323), width*(body.id === 6 ? .214 : .38));
        return [{ body, x:width*.5, y:horizon ? radius+height*.33 : height*.5,
            radius, light:horizon ? [.14,.28,-.95] : duskLight(travelled) }];
    }
    const narrow = width < 640;
    const major = width * (narrow ? .39 : .427);
    const minor = height * (narrow ? .433 : .404);
    const slope = narrow ? -.18 : -Math.min(.13, height*.102/major);
    const scale = clamp(Math.min(width/1080,height/500),.53,1.28);
    const points = bodies.map(body => {
        // Keep neighbouring orbits separated so their links remain selectable.
        const drift = (1-body.orbit) * (.38*Math.sin(time*.066) + .12*Math.sin(time*.12+body.angle));
        const theta = body.angle + time*.041 + drift;
        const dx = major*body.orbit*Math.cos(theta);
        const dy = minor*body.orbit*Math.sin(theta);
        const x = width/2 + dx*Math.cos(slope) - dy*Math.sin(slope);
        const y = height/2 + dx*Math.sin(slope) + dy*Math.cos(slope);
        const phase = Math.atan2(height/2-y,width/2-x);
        const front = .31 - Math.sin(theta)*.24;
        const side = Math.sqrt(1-front*front);
        const depth = body.id ? Math.sin(theta) : 0;
        const focus = emphasis[body.id];
        const radius = body.size*scale/2 * (1+.095*depth) * (1+.16*focus);
        return { body, x, y, radius, emphasis:focus, light:[side*Math.cos(phase),-side*Math.sin(phase),front], theta };
    });
    return { points, major, minor, slope };
}

function drawTracks(ctx, system, width, height) {
    const { major, minor, slope, points } = system;
    ctx.clearRect(0,0,width,height);
    const sun = points[0];
    glow(ctx,sun.x,sun.y,sun.radius*5.6,'235,70,12',.42);
    glow(ctx,sun.x,sun.y,sun.radius*2.7,'255,142,34',.53);
    ctx.save();
    ctx.translate(width/2,height/2);
    ctx.rotate(slope);
    const track = ctx.createLinearGradient(0,-minor,0,minor);
    track.addColorStop(0,'#b2bccd22');
    track.addColorStop(.55,'#d3d8e441');
    track.addColorStop(1,'#d3c2a940');
    ctx.strokeStyle = track;
    ctx.lineWidth = .85;
    ctx.beginPath();
    for (const {body} of points.slice(1)) {
        ctx.moveTo(major*body.orbit,0);
        ctx.ellipse(0,0,major*body.orbit,minor*body.orbit,0,0,tau);
    }
    ctx.stroke();
    ctx.restore();
}

function drawTrails(ctx, system, width, height) {
    const { major, minor, slope, points } = system;
    ctx.save();
    ctx.translate(width/2,height/2);
    ctx.rotate(slope);
    for (const {body,theta,emphasis} of points.slice(1)) {
        const a = major*body.orbit;
        const b = minor*body.orbit;
        const start = theta-.72-emphasis*.21;
        const trail = ctx.createLinearGradient(a*Math.cos(start),b*Math.sin(start),a*Math.cos(theta),b*Math.sin(theta));
        const rgb = body.rgb;
        trail.addColorStop(0,'rgba('+rgb+',0)');
        trail.addColorStop(.67,'rgba('+rgb+','+(.31+.25*emphasis)+')');
        trail.addColorStop(1,'rgba('+rgb+','+(.72+.27*emphasis)+')');
        ctx.beginPath();
        ctx.ellipse(0,0,a,b,0,start,theta);
        ctx.strokeStyle = trail;
        ctx.lineWidth = 1.3 + emphasis*.85;
        ctx.stroke();
        if (emphasis > .01) {
            ctx.globalAlpha = .14*emphasis;
            ctx.lineWidth = 6;
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(0,0,a,b,0,0,tau);
            ctx.strokeStyle = '#ffca85';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    }
    ctx.restore();
}

// Moons pass in front of or behind their planet.
const moons = [
    { parent:3, distance:1.78, size:.15, rate:.46, phase:.25 },
    { parent:5, distance:1.32, size:.068, rate:.58, phase:2.8 },
    { parent:5, distance:1.64, size:.083, rate:.42, phase:.3 },
    { parent:5, distance:2.03, size:.063, rate:.30, phase:3.94 },
];
const moonSurface = { id:9, map:'mercury', air:[.61,.65,.72], tilt:0, spin:.009 };

function addMoons(points, time) {
    const behind = [];
    const inFront = [];
    for (const moon of moons) {
        const planet = points[moon.parent];
        const theta = moon.phase + time*moon.rate;
        const orbit = planet.radius*moon.distance;
        const dx = orbit*Math.cos(theta);
        const dy = orbit*.37*Math.sin(theta);
        const satellite = {
            body:moonSurface,
            x:planet.x+dx*.96+dy*.28,
            y:planet.y+dy*.96-dx*.28,
            radius:Math.max(1.45,planet.radius*moon.size),
            light:planet.light,
        };
        if (Math.sin(theta) < 0) behind.push(satellite);
        else inFront.push(satellite);
    }
    return [...behind,...points,...inFront];
}

const labelOffsets = [
    [0,1],[0,-1],[1,0],[-1,0],
    [.72,1],[-.72,1],[.72,-1],[-.72,-1],
    [1,.72],[-1,.72],[1,-.72],[-1,-.72],
    [0,1.47],[0,-1.47],[1.22,0],[-1.22,0],
    [1.1,1.1],[-1.1,1.1],[1.1,-1.1],[-1.1,-1.1],
    [.6,1.48],[-.6,1.48],[.6,-1.48],[-.6,-1.48],
    [0,2],[0,-2],[1.4,1],[-1.4,1],[1.4,-1],[-1.4,-1],
    [.7,2],[-.7,2],[.7,-2],[-.7,-2],
];

function placeLabels(points, buttons, width, height, animate, ctx) {
    const occupied = points.map(({x,y,radius,body}) => ({x,y,w:radius*(body.id === 6 ? 3.4 : 2)+8,h:radius*2+8}));
    for (const point of points) {
        const {x,y,body,radius} = point;
        const control = buttons[body.title];
        const {button,label,width:w,height:h} = control;
        const gap = Math.max(20, radius + 8);
        let best;
        let cost = Infinity;
        for (const [dx,dy] of labelOffsets) {
            const left = clamp(x+dx*(gap+w/2), w/2+3, width-w/2-3);
            const top = clamp(y+dy*(gap+h/2), h/2+2, height-h/2-2);
            let overlap = control.dx === dx && control.dy === dy ? -24 : 0;
            for (const rect of occupied) {
                const across = Math.max(0,(rect.w+w)/2+3-Math.abs(rect.x-left));
                const down = Math.max(0,(rect.h+h)/2+3-Math.abs(rect.y-top));
                overlap += across*down;
            }
            if (overlap < cost) {
                best = {x:left,y:top,w,h,dx,dy};
                cost = overlap;
                if (cost <= -24) break;
            }
        }
        occupied.push(best);
        // Connect displaced captions to their planet on crowded mobile orbits.
        const offsetX = best.x - x;
        const offsetY = best.y - y;
        const distance = Math.hypot(offsetX,offsetY);
        const inset = Math.min(w/2/Math.abs(offsetX), h/2/Math.abs(offsetY));
        const start = (radius+6)/distance;
        if (distance*(1-inset-start) > 9) {
            ctx.beginPath();
            ctx.moveTo(x+offsetX*start,y+offsetY*start);
            ctx.lineTo(best.x-offsetX*inset,best.y-offsetY*inset);
            ctx.strokeStyle = '#f2dabe68';
            ctx.lineWidth = .8;
            ctx.stroke();
        }
        if (animate && control.dx !== undefined && (control.dx !== best.dx || control.dy !== best.dy)) {
            label.animate?.([{opacity:.1},{opacity:1}], {duration:220,easing:'ease-out'});
        }
        control.dx = best.dx;
        control.dy = best.dy;
        button.style.transform = 'translate3d('+x+'px,'+y+'px,0)';
        const diameter = Math.round(radius*2);
        if (control.diameter !== diameter) {
            button.style.setProperty('--diameter',diameter+'px');
            control.diameter = diameter;
        }
        const left = Math.round(best.x-x-w/2);
        const top = Math.round(best.y-y-h/2);
        if (left !== control.left || top !== control.top) {
            label.style.transform = 'translate('+left+'px,'+top+'px)';
            control.left = left;
            control.top = top;
        }
    }
}

export default function SolarScene({ project, selected, paused, hovering, children, horizon = false, rising = false }) {
    const host = useRef(null);
    const journey = useContext(PlanetJourney);
    const local = useRef({});
    // Only the map and the close-up share the canvas that flies between them.
    const fixed = horizon || rising;
    const surface = !fixed && journey ? journey : local.current;
    const state = useRef({active:selected?.title, stopped:paused, hovering});
    const mode = horizon ? 'horizon' : rising ? 'rise' : project ? 'portrait' : 'map';
    const selectedTitle = selected?.title;
    const title = project?.title;
    const sunPortrait = mode === 'portrait' && title === worlds[0].title;
    useLayoutEffect(() => {
        const node = host.current;
        if (!window.ResizeObserver || !window.IntersectionObserver) return undefined;
        if (title && !rising) surface.lastProject = title;
        const background = node.querySelector('.orbit-lines');
        const canvas = surface.canvas ?? document.createElement('canvas');
        surface.canvas = canvas;
        canvas.className = 'solar-bodies';
        canvas.setAttribute('aria-hidden','true');
        // A remount of the same host can reuse the in-flight camera.
        if (surface.flight && surface.flight.to.node !== node) surface.flight.finish();
        if (!surface.flight) {
            node.append(canvas);
            hideUntilDrawn(surface);
        }
        const ctx = background.getContext('2d');
        const tracks = node.querySelector('.orbit-tracks');
        const trackContext = tracks?.getContext('2d');
        const bodies = horizon ? worlds.filter(body => body.map === 'earth_daymap')
            : worlds.filter(body => !title || body.title === title);
        const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
        const buttons = {};
        const emphasis = worlds.map(body => Number(body.title === state.current.active));
        let width, height, visible = false, frame, last;
        let orbitTime = surface.orbitTime || 0, speed = 1, tracksDirty = true;
        surface.time ??= 0;
        let scene;
        function travelled() {
            if (motion.matches) return mode === 'rise' ? 1 : 0;
            const rect = node.getBoundingClientRect();
            return clamp(mode === 'rise' ? (window.innerHeight-rect.top)/(rect.height*.94)
                : window.scrollY/Math.max(1,window.scrollY+rect.bottom-90),0,1);
        }
        // The large map only starts downloading once the scene is on screen.
        function prepare() {
            if (surface.renderer === undefined) {
                surface.renderer = solarRenderer(canvas,() => surface.paint?.());
            }
            surface.renderer?.prepare(bodies,state.current.active);
        }
        function paint(drawBodies = true) {
            if (!visible || !width || !height || document.hidden || surface.flight) return;
            const {time,renderer} = surface;
            ctx.clearRect(0,0,width,height);
            scene = layout(width,height,orbitTime,bodies,mode,emphasis,travelled());
            const points = scene.points || scene;
            if (mode === 'map') {
                if (tracksDirty) {
                    drawTracks(trackContext,scene,width,height);
                    tracksDirty = false;
                }
                drawTrails(ctx,scene,width,height);
                placeLabels(points, buttons, width, height, !motion.matches && !state.current.stopped, ctx);
            }
            for (const point of points) {
                const {body,x,y,radius} = point;
                if (horizon) {
                    glow(ctx,x+width*.13,height*.39,height*.72,'255,110,31',.85);
                    glow(ctx,x,height*.46,width*.64,'63,120,190',.26);
                } else if (mode === 'rise') {
                    const top = Math.max(y-radius,0);
                    glow(ctx,x-width*.1,top,height*(body.id ? .85 : 1.25),body.rgb,body.id ? .3 : .75);
                } else if (!body.id && mode === 'map') {
                    glow(ctx,x,y,radius*1.72,'255,145,42',.45+.085*Math.sin(time*1.8));
                } else if (!body.id) {
                    glow(ctx,x,y,radius*5.1,'248,88,13',.52);
                    glow(ctx,x,y,radius*2.3,'255,149,36',.55);
                } else {
                    glow(ctx,x,y,radius*2.2,body.rgb,.16+.32*(point.emphasis || 0));
                }
                if (!renderer) drawFallback(ctx,point);
            }
            const visibleBodies = mode === 'map' ? addMoons(points,time) : points;
            if (drawBodies) renderer?.draw(visibleBodies,width,height,time,scene,orbitTime);
        }
        function updateFocus(amount) {
            for (const body of bodies) {
                const target = Number(body.title === state.current.active);
                const current = emphasis[body.id];
                emphasis[body.id] = Math.abs(target-current) < .001 ? target : current+(target-current)*amount;
            }
        }
        function tick(now) {
            frame = requestAnimationFrame(tick);
            const dt = clamp((now-last)/1000,0,.065);
            last = now;
            surface.time += dt;
            // Stop the orbits while a planet is hovered.
            const target = state.current.hovering ? 0 : 1;
            speed += (target-speed)*(1-Math.exp(-dt*(target ? 5 : 18)));
            if (speed < .001) speed = 0;
            if (mode === 'map') orbitTime += dt*speed;
            updateFocus(1-Math.exp(-dt*10));
            paint();
        }
        function sync() {
            cancelAnimationFrame(frame);
            if (!visible || document.hidden || surface.flight) return;
            const still = motion.matches || state.current.stopped;
            if (still) updateFocus(1);
            paint();
            last = performance.now();
            if (!still) frame = requestAnimationFrame(tick);
        }
        function resize() {
            if (surface.flight) return;
            width = node.clientWidth;
            height = node.clientHeight;
            const scale = Math.min(window.devicePixelRatio || 1,2,2048/Math.max(width,1),Math.sqrt(1600000/Math.max(1,width*height)));
            tracksDirty = true;
            for (const layer of [background,canvas,tracks]) {
                if (!layer) continue;
                const w = Math.round(width*scale);
                const h = Math.round(height*scale);
                if (layer.width !== w) layer.width = w;
                if (layer.height !== h) layer.height = h;
            }
            ctx.setTransform(scale,0,0,scale,0,0);
            trackContext?.setTransform(scale,0,0,scale,0,0);
            for (const button of node.querySelectorAll('[data-world]')) {
                const label = button.querySelector('.world-label');
                const {dx,dy} = buttons[button.dataset.world] || surface.captions?.[button.dataset.world] || {};
                buttons[button.dataset.world] = {button,label,dx,dy,width:label.offsetWidth,height:label.offsetHeight};
            }
            paint();
        }
        function capture(ctx,...args) {
            if (surface.renderer.capture) surface.renderer.capture(ctx,...args);
            else {
                surface.renderer.draw(...args);
                ctx.drawImage(canvas,0,0);
            }
        }
        function snapshot() {
            const rect = node.getBoundingClientRect();
            if (mode === 'portrait') return {mode,rect,node,point:scene[0],background};
            // Leave a hole for the live globe. Only the surrounding orbits
            // become a backdrop, so the selected planet stays sharp throughout.
            const focus = surface.leavingFor || state.current.active;
            const backdrop = document.createElement('canvas');
            backdrop.width = canvas.width;
            backdrop.height = canvas.height;
            const copy = backdrop.getContext('2d');
            copy.drawImage(tracks,0,0);
            copy.drawImage(background,0,0);
            const other = addMoons(scene.points,surface.time).filter(p => p.body.title !== focus);
            capture(copy,other,width,height,surface.time,scene,orbitTime);
            return {mode,rect,node,points:scene.points,backdrop,focus};
        }
        // Copy of the current planet. The live canvas is needed for the next one.
        function still() {
            const copy = document.createElement('canvas');
            copy.width = canvas.width;
            copy.height = canvas.height;
            const pen = copy.getContext('2d');
            pen.drawImage(background,0,0);
            const planet = copyPlanets(surface);
            if (planet) pen.drawImage(planet,0,0);
            else capture(pen,scene,width,height,surface.time);
            return copy;
        }
        function arrive(from, heading = 1) {
            const between = mode === 'portrait' && from?.mode === mode && from.point.body.title !== title;
            if (!from || (from.mode === mode && !between) || motion.matches || !surface.renderer) return false;
            const rect = node.getBoundingClientRect();
            if (rect.bottom <= 0 || rect.top >= window.innerHeight) return false;
            if (mode === 'portrait' && !between && from.focus !== title) return false;
            if (mode === 'map' && from.point.body.title !== state.current.active) return false;
            visible = true;
            prepare();
            paint(false);
            const rise = surface.risen?.title === title ? surface.risen : null;
            return between ? flyBetween(surface,from,snapshot(),heading,rise) : flyToPlanet(surface,from,snapshot());
        }
        // Build the map's shaders and start the texture requests while the
        // introduction is in view. Only animate inside the viewport.
        let primed = false;
        let priming, cancelPriming;
        function prime() {
            if (visible || surface.flight) return;
            prepare();
            visible = true;
            paint();
            visible = false;
        }
        const observer = new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (visible) {
                // Keep the selected planet's detailed texture resident. Replacing
                // it with a thumbnail here causes a second upload on the click.
                prepare();
            } else if (!primed && mode === 'map') cancelPriming = afterLaunch(() => { priming = setTimeout(prime,900); });
            primed = true;
            sync();
        }, {rootMargin:mode === 'rise' ? '250px' : '0px'});
        const warming = mode === 'portrait' && setTimeout(() => surface.renderer?.warm(worlds),1200);
        function contextLost(event) {
            event.preventDefault();
            surface.renderer?.dispose();
            surface.renderer = null;
            surface.flight?.finish();
            surface.settle?.();
            canvas.style.visibility = '';
            paint();
        }
        function contextRestored() {
            surface.renderer = undefined;
            prepare();
            paint();
        }
        canvas.addEventListener('webglcontextlost',contextLost);
        canvas.addEventListener('webglcontextrestored',contextRestored);
        const sizes = new ResizeObserver(resize);
        // Skip the close-up texture for planets the pointer only passes over.
        let choosing;
        state.current.select = () => {
            clearTimeout(choosing);
            choosing = setTimeout(() => { if (visible && !surface.flight) { prepare(); paint(); } },180);
        };
        state.current.sync = sync;
        surface.paint = paint;
        surface.arrive = arrive;
        surface.resume = () => {
            resize();
            sync();
        };
        resize();
        sizes.observe(node);
        observer.observe(node);
        motion.addEventListener('change',sync);
        document.addEventListener('visibilitychange',sync);
        return () => {
            const flight = surface.flight;
            surface.settle?.();
            cancelAnimationFrame(frame);
            clearTimeout(warming);
            clearTimeout(choosing);
            cancelPriming?.();
            clearTimeout(priming);
            if (mode === 'map') {
                surface.orbitTime = orbitTime;
                if (scene) {
                    surface.captions = {};
                    for (const [name,{dx,dy}] of Object.entries(buttons)) surface.captions[name] = {dx,dy};
                }
            }
            surface.leavingFor = null;
            surface.paint = null;
            surface.arrive = null;
            surface.resume = null;
            // From the foot of a project page the globe is out of sight, but the
            // next one can still fly in.
            const leaving = scene && (visible || mode === 'portrait');
            if (mode === 'rise' && journey && scene && !motion.matches) {
                const rect = node.getBoundingClientRect();
                if (rect.top < window.innerHeight && rect.bottom > 0) {
                    const risen = {title,rect,point:scene[0],text:captureText(node),cover:copyPlanets(surface)};
                    journey.risen = risen;
                    queueMicrotask(() => { if (journey.risen === risen) journey.risen = null; });
                }
            }
            if (!fixed && journey && (leaving || flight) && surface.renderer && !motion.matches) {
                const departure = flight ? {...flight.to,progress:flight.progress} : snapshot();
                departure.cover = copyPlanets(surface);
                if (!flight && visible) {
                    if (mode === 'portrait') departure.still = still();
                    departure.text = captureText(node);
                }
                surface.departure = departure;
                // Only a scene mounted in this same navigation may claim it.
                queueMicrotask(() => {
                    if (surface.departure === departure) surface.departure = null;
                });
            }
            if (flight) {
                queueMicrotask(() => {
                    if (surface.flight === flight && !surface.resume) flight.finish();
                });
            } else canvas.remove();
            canvas.removeEventListener('webglcontextlost',contextLost);
            canvas.removeEventListener('webglcontextrestored',contextRestored);
            sizes.disconnect();
            observer.disconnect();
            if (fixed || !journey) {
                // Browsers cap live WebGL contexts, so hand this one back now
                // rather than whenever the canvas is garbage collected.
                surface.renderer?.dispose();
                surface.renderer = undefined;
                surface.canvas = undefined;
                canvas.getContext('webgl')?.getExtension('WEBGL_lose_context')?.loseContext();
            }
            motion.removeEventListener('change',sync);
            document.removeEventListener('visibilitychange',sync);
        };
    }, [mode,title,horizon,rising,fixed,journey,surface]);

    useLayoutEffect(() => {
        if (state.current.active !== selectedTitle) {
            state.current.active = selectedTitle;
            state.current.select?.();
        }
        state.current.stopped = paused;
        state.current.hovering = hovering;
        state.current.sync?.();
    }, [selectedTitle,paused,hovering]);

    return <div className={'solar-scene solar-'+mode+(sunPortrait ? ' solar-sun' : '')} ref={host}>
        {mode === 'map' && <canvas className="orbit-tracks" aria-hidden="true" />}
        <canvas className="orbit-lines" aria-hidden="true" />
        {children}
    </div>;
}
