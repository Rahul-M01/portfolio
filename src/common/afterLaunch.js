// The black hole gets ready behind the still first frame of the opening shot.
// Everything else waits until the shot is over.
let holding = false, launching = false;
const early = new Set(), late = new Set();

function release(waiting) {
    const ready = [...waiting];
    waiting.clear();
    for (const run of ready) run();
}

export function setLaunching(value) {
    holding = launching = value;
    document.documentElement.classList.toggle('is-launching',value);
    if (value) return;
    release(early);
    release(late);
}

export function prepareScenes() {
    holding = false;
    release(early);
}

function wait(blocked, waiting, run) {
    if (!blocked) {
        run();
        return () => {};
    }
    waiting.add(run);
    return () => waiting.delete(run);
}

export function behindStill(run) { return wait(holding,early,run); }
export function afterLaunch(run) { return wait(launching,late,run); }
