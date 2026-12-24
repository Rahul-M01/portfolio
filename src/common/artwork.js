import { artworkWorker } from './workers';
import { bakeSky } from './bakeSky';
import { bakeStream } from './bakeStream';

// One worker per document. Worker shutdown can synchronously wait on the
// graphics driver, so reuse it for both layers and subsequent resizes.
let worker, sequence = 0, failed = false;
const jobs = new Map();

function connect() {
    worker = artworkWorker();
    worker.onmessage = ({data:{id,result}}) => {
        const job = jobs.get(id);
        jobs.delete(id);
        if (job) job.receive(...result);
        else for (const item of result) item.close?.();
    };
    worker.onerror = () => {
        failed = true;
        worker.terminate();
        for (const job of jobs.values()) job.fallback();
        jobs.clear();
    };
}

export function bake(kind,args,receive) {
    const fallback = () => {
        const render = kind === 'sky' ? bakeSky : bakeStream;
        receive(...render(...args));
    };
    if (!failed && window.OffscreenCanvas && window.Worker) {
        const id = ++sequence;
        try {
            if (!worker) connect();
            jobs.set(id,{receive,fallback});
            worker.postMessage({id,kind,args});
            return () => jobs.delete(id);
        } catch {
            jobs.delete(id);
            failed = true;
        }
    }
    fallback();
    return () => {};
}
