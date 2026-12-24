/* global globalThis */
import { animateHole } from './holeRenderer';

let renderer;
globalThis.onmessage = ({data}) => {
    if (data.canvas) {
        renderer = animateHole(data.canvas,data.src,ready => globalThis.postMessage(ready));
        if (!renderer) globalThis.postMessage(false);
    } else renderer?.update(data);
};
