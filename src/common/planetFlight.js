import { createContext } from 'react';

export const PlanetJourney = createContext(null);

const mix = (a, b, t) => a + (b - a) * t;
const smooth = t => t*t*(3-2*t);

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

// Keep the outgoing headings and captions long enough to dissolve them.
// The copies are purely visual and never enter keyboard navigation.
function copyLayer(node) {
    const layer = node.cloneNode(true);
    layer.inert = true;
    layer.removeAttribute('id');
    for (const child of layer.querySelectorAll('canvas')) child.remove();
    for (const child of layer.querySelectorAll('[id]')) child.removeAttribute('id');
    return layer;
}

export function captureText(node) {
    const section = node.closest('.project-system, .case-opening');
    if (!section) return null;
    const {top,left,width} = section.getBoundingClientRect();
    const text = copyLayer(section);
    text.querySelector('.solar-scene').replaceChildren();
    Object.assign(text.style,{position:'absolute',left:left+'px',top:top+'px',width:width+'px'});
    return text;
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
    const overlay = document.createElement('div');
    overlay.className = 'planet-flight';
    overlay.setAttribute('aria-hidden','true');
    if (!opening) overlay.classList.add('case-page');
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
    const haze = portrait.background.cloneNode();
    haze.getContext('2d').drawImage(portrait.background,0,0);
    haze.className = planet.body.id ? 'flight-haze' : 'flight-haze solar-sun';
    haze.style.width = portrait.rect.width+'px';
    haze.style.height = portrait.rect.height+'px';
    // The destination already has a full-size drawing buffer. Resizing it
    // again here can block the first frame while the GPU finishes drawing.
    const {width,height} = portrait.rect;
    disc.style.width = haze.style.width;
    disc.style.height = haze.style.height;
    disc.append(canvas);
    if (from.text) overlay.append(from.text);
    overlay.append(sky,captions,haze,disc);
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
    sky.animate(path.map(p => ({
        transform:p.wide,opacity:1-smooth(Math.min(1,p.progress*1.65)),
    })),timing);
    captions.animate(path.map(p => ({
        transform:p.wide,opacity:1-smooth(Math.min(1,p.progress*5)),
    })),timing);
    from.text?.animate([{opacity:1},{opacity:0}],{duration:length*.29,fill:'both',easing:'ease-in-out'});
    let last = performance.now(), frame;
    const main = to.node.closest('main');
    const arrival = main.animate([
        { opacity:0, offset:0 },
        { opacity:0, offset:opening ? .28 : .14 },
        { opacity:1, offset:1 },
    ], {duration:length, easing:'ease-in-out',fill:'backwards'});
    const stars = document.querySelector('.cosmos');
    const starMotion = stars?.animate([
        { transform:'scale(1)' },
        { transform:'scale(1.09)',offset:.54 },
        { transform:'scale(1)' },
    ], {duration:length,easing:'ease-in-out'});
    to.node.style.visibility = 'hidden';
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    function finish() {
        if (surface.flight?.finish !== finish) return;
        cancelAnimationFrame(frame);
        for (const event of ['wheel','touchstart','resize','keydown']) window.removeEventListener(event,finish);
        motion.removeEventListener('change',finish);
        arrival.cancel();
        starMotion?.cancel();
        to.node.style.visibility = '';
        to.node.append(canvas);
        for (const animation of overlay.getAnimations({subtree:true})) animation.cancel();
        overlay.remove();
        surface.flight = null;
        surface.resume?.();
    }
    function render(now) {
        const elapsed = camera.playState === 'finished' ? 1 : Math.min(1,camera.currentTime/length);
        const progress = at(elapsed);
        surface.flight.progress = progress;
        surface.time += Math.max(0,Math.min(.05,(now-last)/1000));
        last = now;
        renderer.draw([{
            body:planet.body, radius:closeRadius, x:portrait.point.x, y:portrait.point.y,
            light:lightAt(planet.light,portrait.point.light,progress),
        }],width,height,surface.time);
        if (elapsed < 1) frame = requestAnimationFrame(render);
        else finish();
    }
    surface.flight = {finish,progress:initial,to};
    for (const event of ['wheel','touchstart','resize','keydown']) window.addEventListener(event,finish,{passive:true});
    motion.addEventListener('change',finish);
    render(performance.now());
    return true;
}
