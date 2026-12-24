import { jumpTo } from '../common/smoothScroll';

const LENGTH = 1500;
const HOLE = 2.9, MAP = 12;
const smooth = value => {
    const t = Math.min(1,Math.max(0,value));
    return t*t*(3-2*t);
};
// Off quickly, then a long glide in.
const ease = t => 1-Math.pow(1-t*t*(1.5-.5*t),2.3);
const frames = Array.from({length:61}, (_,i) => i/60);

// Fly forward past the black hole to the solar system. The page is already at
// the map underneath: everything is placed by its distance from one camera, so
// near things sweep past the edges while the map grows out of the middle.
// Returns false away from the hero, so the caller can scroll as usual.
export function flyToMap(target, offset) {
    const hole = document.querySelector('.atlas .black-hole');
    const map = target.querySelector('.solar-map');
    if (!map?.animate || !hole || window.scrollY > window.innerHeight*.35
        || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    const text = document.querySelector('.atlas-identity');
    const before = [hole,text].map(node => node.getBoundingClientRect());
    jumpTo(target.getBoundingClientRect().top+window.scrollY+offset);
    const {left,top,width,height} = map.getBoundingClientRect();
    const middle = [left+width/2,top+height/2];
    const away = t => (MAP-1)*ease(t);

    // Hold something where it was on screen and bring it past the camera.
    const pass = (node, i, distance, opacity) => {
        const rect = before[i], moved = rect.top-node.getBoundingClientRect().top;
        node.style.transformOrigin = (middle[0]-rect.left)+'px '+(middle[1]-rect.top)+'px';
        return node.animate(frames.map(t => {
            const scale = distance/Math.max(distance*.16,distance-away(t));
            return {transform:'translateY('+moved+'px) scale('+scale+')',opacity:opacity(scale)};
        }),{duration:LENGTH,fill:'both'});
    };
    const animations = [
        pass(hole,0,HOLE,scale => 1-smooth((scale-1.7)/3)),
        pass(text,1,HOLE*.62,scale => 1-smooth((scale-1.02)/.5)),
        map.animate(frames.map(t => ({transform:'scale('+1/(MAP-away(t))+')',opacity:smooth((t-.1)/.25)})),{duration:LENGTH,fill:'both'}),
        ...[...target.querySelectorAll('.system-head, .preview-wrap')].map(node => node.animate(
            [{opacity:0,translate:'0 14px'},{opacity:0,translate:'0 14px',offset:.68},{opacity:1,translate:'0 0'}],
            {duration:LENGTH,fill:'both'})),
    ];

    const canvas = document.createElement('canvas');
    canvas.className = 'passing-stars';
    canvas.setAttribute('aria-hidden','true');
    const ratio = Math.min(1.5,window.devicePixelRatio || 1);
    const wide = window.innerWidth, tall = window.innerHeight;
    canvas.width = wide*ratio;
    canvas.height = tall*ratio;
    document.body.append(canvas);
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio,ratio);
    ctx.lineCap = 'round';
    const field = Math.max(wide,tall);
    const stars = Array.from({length:Math.min(620,Math.round(wide*.5)+160)}, () => {
        const angle = Math.random()*Math.PI*2, spread = field*(.05+1.5*Math.random());
        return {x:Math.cos(angle)*spread,y:Math.sin(angle)*spread,z:.3+Math.random()*(MAP+1),
            color:Math.random() < .3 ? '255,205,150' : '205,222,255',size:.5+Math.random()*1.2};
    });
    function drawStars(t) {
        ctx.clearRect(0,0,wide,tall);
        const camera = away(t), tail = camera-away(Math.max(0,t-.032));
        const level = smooth(t/.12)*(1-smooth((t-.62)/.3));
        if (level <= 0) return;
        for (const {x,y,z,color,size} of stars) {
            const near = z-camera;
            if (near < .06) continue;
            const far = near+tail;
            const x1 = middle[0]+x/near, y1 = middle[1]+y/near;
            const x2 = middle[0]+x/far, y2 = middle[1]+y/far;
            if ((x2 < 0 || x2 > wide || y2 < 0 || y2 > tall) && (x1 < 0 || x1 > wide || y1 < 0 || y1 > tall)) continue;
            ctx.strokeStyle = 'rgba('+color+','+level*Math.min(.85,1.5/near)+')';
            ctx.lineWidth = Math.min(2.6,size*(.5+.7/near));
            ctx.beginPath();
            ctx.moveTo(x2,y2);
            ctx.lineTo(x1+.4,y1);
            ctx.stroke();
        }
    }

    // Hold the first frame until the page draws steadily, half a second at
    // most, so a stall can't swallow the flight.
    animations.forEach(animation => animation.pause());
    const deadline = performance.now()+500;
    let last = performance.now(), steady = 0, held = true, frame;
    const events = ['wheel','touchstart','resize','keydown'];
    function stop() {
        cancelAnimationFrame(frame);
        for (const event of events) window.removeEventListener(event,stop);
        animations.forEach(animation => animation.cancel());
        hole.style.transformOrigin = text.style.transformOrigin = '';
        canvas.remove();
    }
    frame = requestAnimationFrame(function tick(now) {
        if (held) {
            steady = now-last < 40 ? steady+1 : 0;
            last = now;
            if (steady >= 2 || now > deadline) {
                held = false;
                animations.forEach(animation => animation.play());
            }
        } else {
            const t = animations[0].currentTime/LENGTH;
            if (t >= 1) { stop(); return; }
            drawStars(t);
        }
        frame = requestAnimationFrame(tick);
    });
    // The key press that followed the link is already over by now.
    for (const event of events) window.addEventListener(event,stop,{passive:true});
    return true;
}
