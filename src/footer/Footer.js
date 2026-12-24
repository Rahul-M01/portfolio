import React from 'react';
import { smoothTo } from '../common/smoothScroll';
import { CONTACT } from '../config/links';
import './Footer.css';

export default function Footer({ compact = false }) {
    const links = [
        CONTACT.email && { label: 'Email me', href: 'mailto:' + CONTACT.email, mark: '→' },
        CONTACT.linkedin && { label: 'Connect on LinkedIn', href: CONTACT.linkedin, external: true },
        CONTACT.cv && { label: 'Read my CV', href: CONTACT.cv, external: true },
        { label: 'Find me on GitHub', href: CONTACT.github, external: true },
    ].filter(Boolean);
    return <footer className={`site-footer shell ${compact ? 'is-compact' : ''}`} id="contact">
        <div className="footer-main">
            <div><h2>Get in touch</h2><p>I'm looking for my next software development role.</p></div>
            <div className="footer-socials">{links.map(({ label, href, external, mark = '↗' }) =>
                <a key={label} href={href} {...(external && { target: '_blank', rel: 'noreferrer' })}>{label} <span aria-hidden="true">{mark}</span></a>)}
            </div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} Rahul Mahajan</span><details className="map-credit"><summary>Planet textures</summary>
            <a href="https://www.solarsystemscope.com/textures/">Solar System Scope</a> under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. Resized and compressed, then projected and shaded in the browser.
        </details><button onClick={() => smoothTo(0)}>Back to top <span aria-hidden="true">↑</span></button></div>
    </footer>;
}
