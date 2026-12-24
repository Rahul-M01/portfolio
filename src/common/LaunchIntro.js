import { useEffect, useRef, useState } from 'react';
import { prepareScenes, setLaunching } from './afterLaunch';
import './launch-intro.css';

let played = false;
function shouldPlay() {
    if (navigator.connection?.saveData || played || window.location.hash || window.scrollY > 40 || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    try { if (sessionStorage.getItem('portfolio-launch-v4')) return false; } catch { /* Private mode. */ }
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
        let frame, leave, stalled, ended = false;
        function end() {
            if (ended) return;
            ended = true;
            played = true;
            try { sessionStorage.setItem('portfolio-launch-v4','1'); } catch { /* Private mode. */ }
            setLaunching(false);
            setVisible(false);
        }
        function skip() {
            if (leave || ended) return;
            layer.classList.add('is-leaving');
            leave = setTimeout(end,220);
        }
        // Follow playback time, so a slow connection can't reveal the home
        // page while the rocket is still in the picture.
        function tick() {
            if (ended) return;
            if (clip.currentTime > .9) layer.classList.add('is-flying');
            if (clip.currentTime >= 2.72) {
                document.documentElement.classList.remove('is-launching');
                layer.classList.add('is-revealing');
                return;
            }
            frame = requestAnimationFrame(tick);
        }
        // Start the decoder and the two live scenes together. Wait for a
        // painted pad and a few steady frames before starting the video clock.
        let last = 0, steady = 0, started = false;
        function start() {
            if (ended || leave || started) return;
            started = true;
            clip.play()?.catch(end);
        }
        function warm(now) {
            if (ended || leave || started) return;
            if (!last) prepareScenes();
            steady = now-last < 36 ? steady+1 : 0;
            last = now;
            if (steady >= 4 && clip.readyState === 4) start();
            else frame = requestAnimationFrame(warm);
        }
        const attempt = setTimeout(start,1600);
        const patience = setTimeout(end,2200);
        const deadline = setTimeout(end,6200);
        function playing() {
            clearTimeout(patience);
            clearTimeout(stalled);
            cancelAnimationFrame(frame);
            prepareScenes();
            frame = requestAnimationFrame(tick);
        }
        function waiting() {
            clearTimeout(stalled);
            if (clip.currentTime > 0) stalled = setTimeout(skip,420);
        }
        clip.addEventListener('playing',playing);
        clip.addEventListener('error',end);
        clip.addEventListener('ended',end);
        clip.addEventListener('waiting',waiting);
        const button = layer.querySelector('button');
        button.addEventListener('click',skip);
        const events = ['wheel','touchmove','keydown','pointerdown','resize'];
        for (const event of events) window.addEventListener(event,skip,{passive:true});
        clip.muted = true;
        frame = requestAnimationFrame(warm);
        return () => {
            ended = true;
            clip.removeEventListener('playing',playing);
            clip.removeEventListener('error',end);
            clip.removeEventListener('ended',end);
            clip.removeEventListener('waiting',waiting);
            button.removeEventListener('click',skip);
            for (const event of events) window.removeEventListener(event,skip);
            clearTimeout(patience);
            clearTimeout(deadline);
            clearTimeout(stalled);
            clearTimeout(attempt);
            clearTimeout(leave);
            cancelAnimationFrame(frame);
            setLaunching(false);
        };
    }, [visible]);

    if (!visible) return null;
    const shape = window.innerWidth / window.innerHeight < .8 ? 'tall' : 'wide';
    return <>
        <div className="launch-curtain" aria-hidden="true" />
        <div className="launch-intro">
            <video ref={video} aria-hidden="true" muted playsInline disablePictureInPicture preload="auto"
                src={process.env.PUBLIC_URL+'/ignition-'+shape+'.mp4'} />
            <p className="launch-name" aria-hidden="true">Rahul Mahajan</p>
            <button className="launch-skip">Skip</button>
        </div>
    </>;
}
