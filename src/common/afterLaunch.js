// Reserve the first paint for the launch pad before preparing the live scenes.
let launching = false;
const waiting = new Set();

export function setLaunching(value) {
    launching = value;
    document.documentElement.classList.toggle('is-launching',value);
    if (!value) prepareScenes();
}

export function prepareScenes() {
    launching = false;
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
