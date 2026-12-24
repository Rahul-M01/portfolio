import React, { useEffect, useRef, useState } from 'react';
import './clip.css';

// Clips are silent and loop. They only load and play while on screen, and
// wait for a click if the visitor prefers less motion.
export default function Clip({ src, poster, alt, width = 1440, height = 900 }) {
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
        <video ref={ref} src={src} poster={poster} width={width} height={height} aria-label={alt} muted loop playsInline preload="none"
            onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
        <button aria-label={(playing ? 'Pause: ' : 'Play: ') + alt} onClick={toggle}><span className={playing ? 'pause' : 'play'} /></button>
    </div>;
}
