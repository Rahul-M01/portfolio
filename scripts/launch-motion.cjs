// Where everything is at `t` seconds into the opening shot: one rocket already
// high above the Earth, climbing slowly past a camera that barely moves.
const smooth = (a, b, v) => { const t = Math.min(1,Math.max(0,(v-a)/(b-a))); return t*t*(3-2*t); };

const LENGTH = 2.2, HEIGHT = 150;

function sceneAt(t, tall) {
    // Eases off the still first frame, then keeps one steady speed.
    const climb = 7.5*(t < .8 ? t*t/1.6 : t-.4);
    const distance = tall ? 84 : 92, turn = -.62+.012*t;
    const drop = tall ? .13 : .15;
    const centre = HEIGHT+6;
    const eye = [Math.sin(turn)*distance,centre+distance*drop,Math.cos(turn)*distance];
    const lean = .09;
    return {
        time:t, craft:HEIGHT-(tall ? 5 : 4)+climb, eye, aim:[0,centre,0], lens:tall ? .40 : .315,
        burn:.8, vac:.10, starry:.55, spin:.9,
        tilt:[Math.sin(lean),Math.cos(lean),0],
        exposure:1,
        // Fade right out before the home page appears, so they never overlap.
        fade:1-smooth(1.4,2.04,t), clear:smooth(1.4,2,t),
    };
}
module.exports = { sceneAt, LENGTH };
