// Opening a graphics context or filling a large canvas can freeze the page
// for a moment, so anything like that waits for the launch to finish.
let launching = false;
const waiting = new Set();

export function setLaunching(value) {
    launching = value;
    document.documentElement.classList.toggle('is-launching',value);
    if (value) return;
    const ready = [...waiting];
    waiting.clear();
    for (const run of ready) run();
}

export function afterLaunch(run) {
    if (!launching) {
        run();
        return () => {};
    }
    waiting.add(run);
    return () => waiting.delete(run);
}
