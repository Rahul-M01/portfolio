import React from 'react';
import { screenshots } from '../content/screenshots';
import './gallery.css';

export default function Gallery({ path, shots = screenshots[path] }) {
    if (!shots?.length) return null;
    return <section className="gallery" aria-label="Screenshots">
        {shots.map(({ src, alt, caption }) => <figure key={src}>
            <img src={src} alt={alt} loading="lazy" />
            {caption && <figcaption>{caption}</figcaption>}
        </figure>)}
    </section>;
}
