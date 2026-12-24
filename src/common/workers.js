export function artworkWorker() {
    return new Worker(new URL('./artwork.worker.js', import.meta.url));
}
export function holeWorker() {
    return new Worker(new URL('./hole.worker.js', import.meta.url));
}
export function planetWorker() {
    return new Worker(new URL('./planet.worker.js', import.meta.url));
}
