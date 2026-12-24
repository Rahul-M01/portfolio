import { useEffect, useRef, useState } from 'react';
import { prepareScenes, setLaunching } from './afterLaunch';
import './launch-intro.css';

// index.html decides whether this visit gets the opening, paints its first
// frame and starts the download. It plays once per page load.
let played = false;
function shouldPlay() {
    if (played || !window.launchClip) return false;
    setLaunching(true);
    return true;
}

export default function LaunchIntro() {
    const [visible, setVisible] = useState(shouldPlay);
    const video = useRef(null);

    useEffect(() => {
        if (!visible) return undefined;
        setLaunching(true);
        const clip = video.current;
        const layer = clip.parentElement;
        let frame, gone, url, closed = false, left = false;
        let last = 0, held = 0, stuck = 0, steady = 0, reached = 0, started = false;

        // The only way out: the shot fades to black, then the black clears.
        function leave() {
            if (left || closed) return;
            left = played = true;
            cancelAnimationFrame(frame);
            layer.classList.add('is-leaving');
            setLaunching(false);
            gone = setTimeout(() => setVisible(false),750);
        }
        function play() {
            started = true;
            clip.play()?.catch(error => { if (error.name === 'NotAllowedError') leave(); });
        }
        // Hold the still until the clip is here and the black hole has drawn its
        // first frame, so nothing heavy starts while the rocket is moving.
        // Frames stop in a background tab, so the opening waits for the visitor.
        function tick(now) {
            if (last) {
                const step = now-last;
                steady = step < 36 ? steady+1 : 0;
                held += Math.min(100,step);
                stuck += Math.min(100,step);
            } else prepareScenes();
            last = now;
            if (!started) {
                const settled = steady >= 4 && document.querySelector('.black-hole.is-ready');
                if (clip.readyState >= 3 && (settled || held > 1500)) play();
            } else if (clip.currentTime > reached) {
                reached = clip.currentTime;
                stuck = 0;
            } else if (clip.paused && !clip.ended) play();
            if (reached >= 1.98 || stuck > 4000) leave();
            else frame = requestAnimationFrame(tick);
        }
        function key(event) { if (event.key === 'Escape') leave(); }
        // A nudge of the wheel is not a decision to leave. Scrolling away is.
        function scroll() { if (window.scrollY > 160) leave(); }

        window.launchClip.then(file => {
            if (closed) return;
            if (!file) { leave(); return; }
            url = URL.createObjectURL(file);
            clip.src = url;
        });
        const button = layer.querySelector('button');
        clip.muted = true;
        clip.addEventListener('ended',leave);
        clip.addEventListener('error',leave);
        button.addEventListener('click',leave);
        window.addEventListener('keydown',key);
        window.addEventListener('scroll',scroll,{passive:true});
        frame = requestAnimationFrame(tick);
        return () => {
            closed = true;
            clip.removeEventListener('ended',leave);
            clip.removeEventListener('error',leave);
            button.removeEventListener('click',leave);
            window.removeEventListener('keydown',key);
            window.removeEventListener('scroll',scroll);
            clearTimeout(gone);
            cancelAnimationFrame(frame);
            if (url) URL.revokeObjectURL(url);
            setLaunching(false);
        };
    }, [visible]);

    if (!visible) return null;
    return <>
        <div className="launch-curtain" aria-hidden="true" />
        <div className="launch-intro">
            <video ref={video} aria-hidden="true" muted playsInline disablePictureInPicture preload="auto" />
            <button className="launch-skip">Skip</button>
        </div>
    </>;
}
