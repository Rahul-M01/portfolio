import React, { useContext, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Stardust from './Stardust';
import BlackHole from '../common/BlackHole';
import { PlanetJourney } from '../common/planetFlight';
import SolarScene from '../common/SolarScene';
import { allProjects } from '../content/portfolio';
import './atlas.css';

function projectHash(project) {
    return '#preview-' + project.title.toLowerCase();
}

function Destination({ project, children, ...props }) {
    return project.external
        ? <a {...props} href={project.href} target="_blank" rel="noreferrer">{children}</a>
        : <Link {...props} to={project.href}>{children}</Link>;
}

function ProjectMap() {
    const { hash } = useLocation();
    const navigate = useNavigate();
    const journey = useContext(PlanetJourney);
    const [list, setList] = useState(false);
    const [paused, setPaused] = useState(() => journey?.paused ?? false);
    const [pointing, setPointing] = useState(false);
    const controls = useRef([]);
    const group = hash === '#services' ? 'work' : hash.slice(1);
    const selected = allProjects.find(item => projectHash(item) === hash)
        || allProjects.find(item => item.title === journey?.lastProject)
        || (['apps','experiments','services'].includes(hash.slice(1)) && allProjects.find(item => item.groupId === group))
        || allProjects[0];

    function togglePause() {
        if (journey) journey.paused = !paused;
        setPaused(!paused);
    }

    function select(project) {
        navigate('/' + projectHash(project), { replace:true, state:{ choosingPlanet:true } });
    }

    function move(event, index) {
        const delta = { ArrowRight:1, ArrowDown:1, ArrowLeft:-1, ArrowUp:-1 }[event.key];
        if (!delta) return;
        event.preventDefault();
        const next = (index + delta + allProjects.length) % allProjects.length;
        controls.current[next].focus({preventScroll:true});
        select(allProjects[next]);
    }

    return <section className="project-system" id="work" aria-labelledby="work-title">
        <div className="system-head shell">
            <div><h2 id="work-title">Projects</h2>
                {!list && <p>Choose a planet or the Sun to preview a project.</p>}
            </div>
            <div className="map-controls">
                {!list && <button className="pause-orbits" aria-label={paused ? 'Resume orbits' : 'Pause orbits'}
                    onClick={togglePause}><span className={paused ? 'play' : 'pause'} /></button>}
                <button className="view-switch" aria-label={list ? 'Orbit view' : 'List view'}
                    onClick={() => { setPointing(false); setList(!list); }}>
                    <span aria-hidden="true" className={list ? 'orbit-icon' : 'list-icon'} />
                    {list ? 'Orbit view' : 'List view'}
                </button>
            </div>
        </div>
        {list ? <div className="project-index shell">{allProjects.map(item =>
            <Destination project={item} key={item.href}>
                <strong>{item.title}</strong><span>{item.tag}</span><small>{item.year}</small>
                <i aria-hidden="true">{item.external ? '↗' : '→'}</i>
            </Destination>)}</div> : <>
            <Stardust />
            <SolarScene selected={selected} paused={paused} hovering={pointing}>
                {allProjects.map((item,i) => <button className="world" key={item.href}
                    ref={node => { controls.current[i] = node; }}
                    data-world={item.title} aria-pressed={item === selected} aria-label={'Preview ' + item.title} aria-describedby={'world-label-' + i}
                    onPointerEnter={e => { if (e.pointerType === 'mouse') setPointing(true); }}
                    onPointerLeave={() => setPointing(false)}
                    onKeyDown={e => move(e,i)} onClick={() => select(item)}>
                    <span className="world-target" /><span id={'world-label-' + i} className="world-label">{item.tag}</span>
                </button>)}
            </SolarScene>
            <div className="preview-wrap shell" aria-live="polite">
                <div className="project-preview" key={selected.href}>
                    <div><small>{selected.tag}</small><h3>{selected.title}</h3></div>
                    <p>{selected.desc}</p>
                    <Destination project={selected} className="explore-action">
                        {selected.external ? 'Run simulation' : 'Open project'} <span aria-hidden="true">{selected.external ? '↗' : '→'}</span>
                    </Destination>
                </div>
            </div>
        </>}
    </section>;
}

export default function ProjectAtlas() {
    return <>
        <section className="atlas" aria-label="Introduction">
            <BlackHole />
            <div className="atlas-identity shell">
                <p className="atlas-kicker">Software developer <span aria-hidden="true">/</span> Cardiff</p>
                <h1>Rahul<br /> Mahajan</h1>
                <p className="atlas-description">I build web apps and write the tools to test them.</p>
                <Link className="explore-action" to="/#work">See my work <span aria-hidden="true">↓</span></Link>
            </div>
        </section>
        <ProjectMap />
    </>;
}
