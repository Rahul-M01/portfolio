import { createContext } from 'react';

export const PlanetJourney = createContext(null);

const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t*t*(3-2*t);
// Browsers skip drawing anything fully transparent, then stall to prepare it
// when it fades in. A trace of opacity gets that done before takeoff.
const TRACE = .01;

// Turn the light along the globe, including when its sunlit side changes
// from right to left. A linear blend alone can black out the entire surface.
function lightAt(from, to, t) {
    const start = Math.atan2(from[1],from[0]);
    const delta = Math.atan2(to[1],to[0]) - start;
    const angle = start + Math.atan2(Math.sin(delta),Math.cos(delta))*t;
    const z = mix(from[2],to[2],t);
    const side = Math.sqrt(1-z*z);
    return [side*Math.cos(angle),side*Math.sin(angle),z];
}

// Copy the old page's text so it can fade out. Hidden from the keyboard.
function copyLayer(node) {
    const layer = node.cloneNode(true);
    layer.inert = true;
    layer.removeAttribute('id');
    for (const child of layer.querySelectorAll('canvas')) child.remove();
    for (const child of layer.querySelectorAll('[id]')) child.removeAttribute('id');
    return layer;
}

export function captureText(node) {
    const section = node.closest('.project-system, .case-opening, .next-project');
    if (!section) return null;
    const {top,left,width} = section.getBoundingClientRect();
    const text = copyLayer(section);
    text.querySelector('.solar-scene').replaceChildren();
    // The heading takes its type from the page it was on.
    if (section.closest('.home-universe')) text.classList.add('home-universe');
    Object.assign(text.style,{position:'absolute',margin:0,left:left+'px',top:top+'px',width:width+'px'});
    return text;
}

// Copy the picture on the shared canvas, unless the next one is still due.
export function copyPlanets({canvas,renderer}) {
    if (!renderer?.readable || !canvas.width || canvas.style.visibility === 'hidden') return null;
    const copy = document.createElement('canvas');
    copy.width = canvas.width;
    copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas,0,0);
    return copy;
}

// The canvas keeps its last picture until the next one is drawn. Hide it for
// that moment, or a planet meant for one page shows up stretched on another.
export function hideUntilDrawn({canvas,renderer}, run = () => {}) {
    function show() {
        canvas.style.visibility = '';
        run();
    }
    if (!renderer?.afterDraw) {
        show();
        return () => {};
    }
    canvas.style.visibility = 'hidden';
    return renderer.afterDraw(show);
}

// Run one flight at a time and hand the live globe back to its page at the
// end. Any input skips it.
function begin(surface, { overlay, to, length, clock, animations, progress, render, cover }) {
    const {canvas,renderer} = surface;
    surface.settle?.();
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const interrupts = ['touchstart','resize'];
    let last = performance.now(), frame, lastWheel = last;
    // Hold the first frame until drawing keeps up, so that a stall while the
    // new page appears can't swallow the flight. Never wait beyond half a second.
    const moving = [...overlay.getAnimations({subtree:true}),...animations].filter(Boolean);
    const deadline = last+500;
    let steady = 0, held = true, ready = false;
    const stopWaiting = hideUntilDrawn({canvas,renderer:renderer.afterDraw && renderer},() => {
        ready = true;
        cover?.remove();
    });
    for (const animation of moving) animation.pause();
    // A wheel or trackpad keeps coasting after the click that started the
    // flight. Ignore that, and only stop for a new scroll.
    function onWheel(event) {
        const pushed = !held && event.timeStamp-lastWheel > 180;
        lastWheel = event.timeStamp;
        if (pushed) return finish();
        event.preventDefault();
        event.stopPropagation();
    }
    function onKey(event) {
        if (!event.repeat) finish();
    }
    function finish() {
        if (surface.flight?.finish !== finish) return;
        cancelAnimationFrame(frame);
        for (const event of interrupts) window.removeEventListener(event,finish);
        window.removeEventListener('wheel',onWheel,{capture:true});
        window.removeEventListener('keydown',onKey);
        motion.removeEventListener('change',finish);
        stopWaiting();
        for (const animation of animations) animation?.cancel();
        const last = copyPlanets(surface);
        if (last) canvas.replaceWith(last);
        to.node.append(canvas);
        surface.flight = null;
        let limit;
        function settle() {
            if (surface.settle !== settle) return;
            surface.settle = null;
            clearTimeout(limit);
            to.node.style.visibility = '';
            for (const animation of overlay.getAnimations({subtree:true})) animation.cancel();
            overlay.remove();
        }
        surface.settle = settle;
        const drawn = () => { if (surface.settle === settle) settle(); };
        // Leave the last frame up until the page has drawn its own. It moves
        // with the page in case someone is already scrolling.
        if (last && surface.renderer) {
            for (const animation of overlay.getAnimations({subtree:true})) animation.finish();
            Object.assign(overlay.style,{position:'absolute',inset:'auto 0',top:window.scrollY+'px',height:window.innerHeight+'px'});
            hideUntilDrawn(surface,drawn);
            limit = setTimeout(settle,1500);
            surface.resume?.();
        } else {
            settle();
            hideUntilDrawn(surface);
            surface.resume?.();
        }
    }
    function step(now) {
        const elapsed = clock.playState === 'finished' ? 1 : Math.min(1,clock.currentTime/length);
        surface.flight.progress = progress(elapsed);
        surface.time += Math.max(0,Math.min(.05,(now-last)/1000));
        if (held) {
            steady = now > last && now-last < 40 ? steady+1 : 0;
            if ((steady > 1 && ready) || now > deadline) {
                held = false;
                lastWheel = now;
                for (const animation of moving) animation.play();
            }
        }
        last = now;
        render(surface.flight.progress);
        if (elapsed < 1) frame = requestAnimationFrame(step);
        else finish();
    }
    to.node.style.visibility = 'hidden';
    surface.flight = {finish,progress:progress(0),to};
    for (const event of interrupts) window.addEventListener(event,finish,{passive:true});
    window.addEventListener('wheel',onWheel,{passive:false,capture:true});
    window.addEventListener('keydown',onKey);
    motion.addEventListener('change',finish);
    step(performance.now());
    return true;
}

function makeOverlay(casePage) {
    const overlay = document.createElement('div');
    overlay.className = casePage ? 'planet-flight case-page' : 'planet-flight';
    overlay.setAttribute('aria-hidden','true');
    return overlay;
}

// Copy of the glow around the planet, so it moves with it.
function carryHaze(portrait) {
    const haze = portrait.background.cloneNode();
    haze.getContext('2d').drawImage(portrait.background,0,0);
    haze.className = portrait.point.body.id ? 'flight-haze' : 'flight-haze solar-sun';
    haze.style.width = portrait.rect.width+'px';
    haze.style.height = portrait.rect.height+'px';
    return haze;
}

// Fly from one project's planet to another's. `heading` is 1 for the next
// project and -1 for the previous one. If the next planet had already come
// up at the foot of the page, start from there instead of off to the side.
export function flyBetween(surface, from, to, heading, rise) {
    const {canvas,renderer} = surface;
    const {rect,point} = to;
    const overlay = makeOverlay(true);
    const length = 1080;
    const timing = {duration:length,fill:'both'};
    const span = window.innerWidth;
    const place = (box,x,y,scale) => 'translate3d('+(box.left+x)+'px,'+(box.top+y)+'px,0) scale('+scale+')';
    const frames = Array.from({length:41}, (_,i) => i/40);

    if (rise?.text) {
        overlay.append(rise.text);
        rise.text.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:'0 -40px'}],
            {duration:length*.3,fill:'both',easing:'ease-out'});
    }
    if (from.text) {
        overlay.append(from.text);
        from.text.querySelector('.case-spread')?.style.setProperty('visibility','visible');
        from.text.animate([{opacity:1,translate:'0 0'},{opacity:0,translate:-heading*46+'px 0'}],
            {duration:length*.25,fill:'both',easing:'ease-out'});
    }
    if (from.still) {
        const past = from.still;
        past.className = 'flight-past';
        past.style.width = from.rect.width+'px';
        past.style.height = from.rect.height+'px';
        past.animate(frames.map(t => {
            const e = t*t*(2.2-1.2*t);
            return {transform:place(from.rect,-heading*span*.78*e,-46*Math.sin(t*Math.PI*.5),1-.72*smooth(t)),opacity:1-smooth(Math.max(0,(t-.35)/.5))};
        }),{...timing,duration:length*.72});
        overlay.append(past);
    }
    const disc = document.createElement('div');
    disc.className = point.body.id ? 'flight-disc' : 'flight-disc solar-sun';
    disc.style.width = rect.width+'px';
    disc.style.height = rect.height+'px';
    disc.append(canvas);
    const haze = carryHaze(to);
    haze.classList.add('flight-past');
    const approach = frames.map(t => {
        if (rise) {
            const e = smooth(t);
            const scale = Math.pow(rise.point.radius/point.radius,1-e);
            const startX = rise.rect.left+rise.point.x-rect.left-point.x;
            const startY = rise.rect.top+rise.point.y-rect.top-point.y;
            // Keep the lit edge in view: move with the size, not ahead of it.
            const left = (scale-1)/(rise.point.radius/point.radius-1 || 1);
            return {t,transform:place(rect,startX*left,startY*left,scale)};
        }
        const e = 1-Math.pow(1-t,3.1);
        const drift = 1-e;
        return {t,transform:place(rect,heading*span*.62*drift,64*Math.sin(drift*2.4),.13+.87*Math.pow(e,1.55))};
    });
    const clock = disc.animate(approach.map(({t,transform}) => ({transform,opacity:rise ? 1 : smooth(Math.min(1,t*4.5))})),timing);
    haze.animate(approach.map(({t,transform}) => ({transform,opacity:smooth(t)})),timing);
    overlay.append(haze,disc);
    // Hold the risen planet in place, then lift the dusk off its lower half.
    const cover = rise?.cover;
    if (rise) {
        const dusk = document.createElement('div');
        dusk.className = 'flight-dusk';
        for (const layer of cover ? [cover,dusk] : [dusk]) {
            for (const key of ['left','top','width','height']) layer.style[key] = rise.rect[key]+'px';
            overlay.append(layer);
        }
        if (cover) cover.className = 'flight-cover';
        dusk.animate([{opacity:1},{opacity:0}],{duration:length*.4,fill:'both',easing:'ease-out'});
    }
    document.body.append(overlay);

    const arrival = to.node.closest('main').animate([
        { opacity:TRACE, translate:heading*34+'px 0', offset:0 },
        { opacity:TRACE, translate:heading*34+'px 0', offset:.24, easing:'cubic-bezier(.25,.6,.3,1)' },
        { opacity:1, translate:'0 0', offset:1 },
    ],{duration:length,fill:'backwards'});
    const stars = document.querySelector('.cosmos')?.animate([
        { transform:'scale(1)' },
        { transform:'scale(1.1) translateX('+(-heading*2.4)+'%)', offset:.42 },
        { transform:'scale(1)' },
    ],{duration:length*1.15,easing:'ease-in-out'});

    const [sideX,sideY,front] = point.light;
    return begin(surface,{
        overlay,to,length,clock,cover,animations:[arrival,stars],
        progress:() => 1,
        render() {
            const t = smooth(Math.min(1,(clock.currentTime || 0)/length));
            if (rise) {
                renderer.draw([{...point,light:lightAt(rise.point.light,point.light,t)}],rect.width,rect.height,surface.time);
                return;
            }
            const turn = heading*1.5*(1-t);
            const cos = Math.cos(turn), sin = Math.sin(turn);
            renderer.draw([{...point,light:[sideX*cos-front*sin,sideY,sideX*sin+front*cos]}],rect.width,rect.height,surface.time);
        },
    });
}

export function flyToPlanet(surface, from, to) {
    const opening = to.mode === 'portrait';
    const map = opening ? from : to;
    const portrait = opening ? to : from;
    const planet = map.points.find(point => point.body === portrait.point.body);
    if (!planet || !map.backdrop || !surface.renderer) return false;

    const startX = map.rect.left + planet.x;
    const startY = map.rect.top + planet.y;
    const offscreen = portrait.rect.bottom < 0 || portrait.rect.top > window.innerHeight;
    const endX = offscreen ? window.innerWidth/2 : portrait.rect.left + portrait.point.x;
    const endY = offscreen ? window.innerHeight/2 : portrait.rect.top + portrait.point.y;
    const closeRadius = portrait.point.radius;
    const {canvas,renderer} = surface;
    const overlay = makeOverlay(!opening);
    const sky = map.backdrop;
    sky.style.width = map.rect.width+'px';
    sky.style.height = map.rect.height+'px';
    sky.style.transformOrigin = planet.x+'px '+planet.y+'px';
    const captions = copyLayer(map.node);
    captions.className = 'flight-captions';
    captions.style.width = sky.style.width;
    captions.style.height = sky.style.height;
    captions.style.transformOrigin = sky.style.transformOrigin;
    const disc = document.createElement('div');
    disc.className = planet.body.id ? 'flight-disc' : 'flight-disc solar-sun';
    // Carry the portrait's real atmosphere with the globe, including the
    // Sun's broad falloff. At arrival the two layers line up pixel for pixel.
    const haze = carryHaze(portrait);
    // The destination already has a full-size drawing buffer. Resizing it
    // again here can block the first frame while the GPU finishes drawing.
    const {width,height} = portrait.rect;
    disc.style.width = haze.style.width;
    disc.style.height = haze.style.height;
    disc.append(canvas);
    if (from.text) overlay.append(from.text);
    overlay.append(sky,captions,haze,disc);
    // Keep the picture from the last page until the globe is ready to move.
    const {cover} = from;
    const whole = cover && opening && from.progress === undefined;
    if (whole) {
        for (const key of ['width','height','transformOrigin']) cover.style[key] = sky.style[key];
        overlay.append(cover);
    } else if (cover) {
        cover.className = 'flight-cover';
        disc.append(cover);
    }
    document.body.append(overlay);
    const duration = opening ? 860 : 760;
    const initial = from.progress ?? (opening ? 0 : 1);
    const target = opening ? 1 : 0;
    const length = duration * Math.max(.32, Math.abs(target-initial));
    // Sample a single camera path. Composited transforms keep moving even
    // when a surface texture or shader takes longer than one frame.
    const at = elapsed => mix(initial,target,smooth(elapsed));
    const timing = {duration:length,fill:'both'};
    const path = Array.from({length:49}, (_,i) => {
        const progress = at(i/48);
        const pan = 1-Math.pow(1-progress,1.65);
        const x = mix(startX,endX,pan);
        const y = mix(startY,endY,pan);
        const radius = mix(planet.radius,closeRadius,Math.pow(progress,1.42));
        const zoom = radius/planet.radius;
        return {
            progress,
            wide:'translate3d('+(x-planet.x)+'px,'+(y-planet.y)+'px,0) scale('+Math.min(zoom,4)+')',
            close:'translate3d('+(x-portrait.point.x)+'px,'+(y-portrait.point.y)+'px,0) scale('+(radius/closeRadius)+')',
        };
    });
    const camera = disc.animate(path.map(p => ({transform:p.close})),timing);
    haze.animate(path.map(p => ({transform:p.close,opacity:smooth(p.progress)})),timing);
    for (const layer of whole ? [sky,cover] : [sky]) layer.animate(path.map(p => ({
        transform:p.wide,opacity:Math.max(TRACE,1-smooth(Math.min(1,p.progress*1.65))),
    })),timing);
    captions.animate(path.map(p => ({
        transform:p.wide,opacity:Math.max(TRACE,1-smooth(Math.min(1,p.progress*5))),
    })),timing);
    from.text?.animate([{opacity:1},{opacity:0}],{duration:length*.29,fill:'both',easing:'ease-in-out'});
    const main = to.node.closest('main');
    const arrival = main.animate([
        { opacity:TRACE, offset:0 },
        { opacity:TRACE, offset:opening ? .28 : .14 },
        { opacity:1, offset:1 },
    ], {duration:length, easing:'ease-in-out',fill:'backwards'});
    const stars = document.querySelector('.cosmos');
    const starMotion = stars?.animate([
        { transform:'scale(1)' },
        { transform:'scale(1.09)',offset:.54 },
        { transform:'scale(1)' },
    ], {duration:length,easing:'ease-in-out'});
    return begin(surface,{
        overlay,to,length,cover,clock:camera,animations:[arrival,starMotion],progress:at,
        render(progress) {
            renderer.draw([{
                body:planet.body, radius:closeRadius, x:portrait.point.x, y:portrait.point.y,
                light:lightAt(planet.light,portrait.point.light,progress),
            }],width,height,surface.time);
        },
    });
}
