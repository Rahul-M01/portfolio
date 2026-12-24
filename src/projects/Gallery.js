import React, { useEffect, useRef, useState } from 'react';
import { screenshots } from '../content/screenshots';
import './gallery.css';

// Clips are silent and loop. They only load and play while on screen, and
// wait for a click if the visitor prefers less motion.
function Clip({ src, poster, alt }) {
    const ref = useRef(null);
    const stopped = useRef(false);
    const [playing, setPlaying] = useState(false);

    useEffect(() => {
        const video = ref.current;
        stopped.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (!window.IntersectionObserver) return undefined;
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) video.pause();
            else if (!stopped.current) video.play()?.catch(() => {});
        }, { threshold: .35 });
        observer.observe(video);
        return () => observer.disconnect();
    }, []);

    function toggle() {
        const video = ref.current;
        stopped.current = !video.paused;
        if (video.paused) video.play()?.catch(() => {});
        else video.pause();
    }

    return <div className="clip">
        <video ref={ref} src={src} poster={poster} aria-label={alt} muted loop playsInline preload="none"
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        <button aria-label={(playing ? 'Pause: ' : 'Play: ') + alt} onClick={toggle}><span className={playing ? 'pause' : 'play'} /></button>
    </div>;
}

export default function Gallery({ path, shots = screenshots[path] }) {
    if (!shots?.length) return null;
    return <section className="gallery" aria-label="Screenshots">
        {shots.map(({ src, alt, caption, poster }) => <figure key={src}>
            {/\.(mp4|webm)$/.test(src) ? <Clip src={src} poster={poster} alt={alt} /> : <img src={src} alt={alt} loading="lazy" />}
            {caption && <figcaption>{caption}</figcaption>}
        </figure>)}
    </section>;
}
