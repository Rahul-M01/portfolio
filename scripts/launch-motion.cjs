// Where everything is at `t` seconds into the launch.
const clamp = (v, a = 0, b = 1) => Math.min(b,Math.max(a,v));
const smooth = (a, b, v) => { const t = clamp((v-a)/(b-a)); return t*t*(3-2*t); };
const mix = (a, b, t) => a+(b-a)*t;

const IGNITION = .42, LIFTOFF = .92, LEAVE = 2.12, LENGTH = 3.4;

function sceneAt(t, tall) {
    const up = Math.max(0,t-LIFTOFF);
    const craft = 1.25+Math.exp(4.5*up)-1-4.5*up;
    const away = Math.max(0,t-LEAVE);
    // The camera keeps pace, then lets the rocket go.
    const gone = 34*away*away+62*away**3;
    const climb = smooth(LIFTOFF,2.2,t);
    const wide = tall ? 41 : 33;
    const distance = wide*(1+.12*smooth(1.1,2.4,t));
    const turn = mix(-.10,.42,smooth(0,2.9,t));
    const lift = mix(-.1,16,smooth(1.35,2.5,t))-2.2*smooth(LIFTOFF,1.5,t)*(1-smooth(1.5,2.1,t));
    const shake = (smooth(IGNITION,.9,t)*(1-smooth(1.2,2,t)))*.05;
    const base = craft-gone;
    const eye = [Math.sin(turn)*distance+Math.sin(t*61)*shake,Math.max(1.1,base+lift),Math.cos(turn)*distance];
    const height = tall ? 5.2 : mix(5.6,5.9,climb);
    const aim = [Math.sin(t*83)*shake*.7,base+height+Math.sin(t*97)*shake*.7+(tall ? 0 : -.35)*(1-climb),0];
    const lean = .15*smooth(1.35,2.5,t);
    return {
        time:t, craft, eye, aim, lens:tall ? .40 : .315,
        burn:smooth(IGNITION,.62,t)*(.95+.05*Math.sin(t*67)),
        age:Math.max(0,t-IGNITION-.03), vac:smooth(1.75,2.55,t),
        veil:1, starry:1-smooth(2.35,2.7,t), spin:mix(.42,1.15,smooth(.4,2.9,t)),
        tilt:[Math.sin(lean),Math.cos(lean),0], night:1-smooth(12,45,craft),
        exposure:mix(1.12,1,climb)*(1-.18*smooth(.55,.9,t)*(1-smooth(1.3,1.8,t))),
        // Fade to nothing, so the home page shows through by the end.
        fade:1-smooth(2.72,3.36,t), clear:smooth(2.42,2.78,t),
    };
}
module.exports = { sceneAt, LENGTH };
