import React from 'react';
import Footer from '../footer/Footer';
import { identity, elsewhere, skillGroups } from '../content/portfolio';
import SolarScene from '../common/SolarScene';
import ProjectAtlas from './ProjectAtlas';
import Waveform from './Waveform';
import './home.css';

export default function Home() {
    const [thesis, ...notes] = elsewhere;
    return <div className="site-page home-universe">
        <main tabIndex={-1} id="main-content">
            <ProjectAtlas />
            <section className="profile-spread shell" id="about" aria-labelledby="about-heading">
                <div className="profile-heading"><h2 id="about-heading">About <em>me.</em></h2></div>
                <div className="profile-text">
                    <p>{identity.blurb}</p>
                    <p>I’ve since finished my MSc thesis in Data Intensive Astrophysics at Cardiff. I spent most of it training neural networks on simulated black hole mergers.</p>
                </div>
            </section>
            <section id="research" className="research" aria-labelledby="research-heading">
                <div className="shell research-intro">
                    <p className="research-label">MSc research</p>
                    <h2 id="research-heading">Weighing two <em>black holes.</em></h2>
                    <p>{identity.study}</p>
                </div>
                <Waveform />
                <div className="shell research-results">
                    <h3>What I found</h3>
                    <div>{thesis.paragraphs.map(text => <p key={text}>{text}</p>)}</div>
                </div>
                <div className="profile-notes shell" id="elsewhere">
                    {notes.map(item => <details key={item.title}>
                        <summary>{item.title}<span aria-hidden="true">+</span></summary>
                        {item.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                        {item.link && <p><a href={item.link.href}>{item.link.label} <span aria-hidden="true">↗</span></a></p>}
                    </details>)}
                </div>
            </section>
            <section className="instruments shell" id="skills" aria-labelledby="skills-heading">
                <h2 id="skills-heading">What I <em>use.</em></h2>
                <div>{skillGroups.map(group => <div className="instrument-row" key={group.label}><h3>{group.label}</h3>
                    <ul>{group.items.map(item => <li key={item}>{item}</li>)}</ul></div>)}</div>
            </section>
            <SolarScene horizon />
        </main>
        <Footer />
    </div>;
}
