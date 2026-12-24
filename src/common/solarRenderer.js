import { createRenderer } from './planetRenderer';
import { planetWorker } from './workers';

// Limit the driver queue to one live frame. A slow GPU can skip to the
// current camera position without replaying the entire flight.
export function solarRenderer(canvas,invalidate) {
    if (!window.Worker || !window.OffscreenCanvas || !window.ImageBitmapRenderingContext) {
        return createRenderer(canvas,invalidate);
    }
    let worker;
    try { worker = planetWorker(); }
    catch { return createRenderer(canvas,invalidate); }

    let busy = false, pending, nextId = 0, output, fallback, prepared;
    const copies = new Map(), waiting = new Set();
    function send(frame) {
        busy = true;
        worker.postMessage(frame);
    }
    function fail() {
        worker.terminate();
        copies.clear();
        busy = false;
        pending = null;
        if (!output) fallback = createRenderer(canvas,invalidate);
        if (fallback) {
            if (prepared) fallback.prepare(...prepared);
            invalidate();
        } else {
            canvas.dispatchEvent(new Event('webglcontextlost'));
        }
    }
    worker.onerror = fail;
    worker.onmessage = ({data}) => {
        if (data.failed) { fail(); return; }
        if (data.invalidate) { invalidate(); return; }
        const {bitmap,id,turn} = data;
        if (id) {
            copies.get(id)?.(bitmap);
            copies.delete(id);
            bitmap.close();
            return;
        }
        if (bitmap.width === canvas.width && bitmap.height === canvas.height) {
            output ??= canvas.getContext('bitmaprenderer');
            output.transferFromImageBitmap(bitmap);
            shown(turn);
        } else bitmap.close();
        busy = false;
        if (pending) {
            send(pending);
            pending = null;
        }
    };
    let turn = 0;
    function shown(latest) {
        for (const entry of [...waiting]) {
            if (latest <= entry.after) continue;
            waiting.delete(entry);
            entry.run();
        }
    }
    function frame(args) {
        return {action:'draw',args,turn:++turn,width:canvas.width,height:canvas.height};
    }
    return {
        prepare(...args) {
            pending = null;
            prepared = args;
            if (fallback) fallback.prepare(...args);
            else worker.postMessage({action:'prepare',args});
        },
        warm(...args) {
            if (fallback) fallback.warm(...args);
            else worker.postMessage({action:'warm',args});
        },
        draw(...args) {
            if (fallback) {
                fallback.draw(...args);
                shown(Infinity);
            } else if (busy) pending = frame(args);
            else send(frame(args));
        },
        // Frames arrive a little after they are asked for. Run this once
        // one drawn after this call is on the canvas.
        afterDraw(run) {
            const entry = {after:turn,run};
            waiting.add(entry);
            return () => waiting.delete(entry);
        },
        // The canvas can be copied whenever it holds a finished frame.
        get readable() { return !fallback && Boolean(output); },
        // Capture the orbits separately from the moving globe. Never read
        // the live framebuffer back onto the main thread during navigation.
        capture(ctx,...args) {
            if (fallback) {
                fallback.draw(...args);
                ctx.drawImage(canvas,0,0);
                return;
            }
            pending = null;
            const id = ++nextId;
            copies.set(id,bitmap => ctx.drawImage(bitmap,0,0));
            worker.postMessage({...frame(args),id});
        },
        dispose() {
            worker.terminate();
            fallback?.dispose();
            copies.clear();
            waiting.clear();
        },
    };
}
