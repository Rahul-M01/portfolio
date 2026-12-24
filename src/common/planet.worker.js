/* global globalThis */
import { createRenderer } from './planetRenderer';

const canvas = new OffscreenCanvas(1,1);
const send = message => globalThis.postMessage(message);
canvas.addEventListener('webglcontextlost',() => send({failed:true}));
const renderer = createRenderer(canvas,() => send({invalidate:true}));

globalThis.onmessage = ({data}) => {
    if (!renderer) { send({failed:true}); return; }
    const {action,args,width,height,id,turn} = data;
    if (action !== 'draw') {
        renderer[action](...args);
        return;
    }
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    renderer.draw(...args);
    const bitmap = canvas.transferToImageBitmap();
    globalThis.postMessage({bitmap,id,turn},[bitmap]);
};
