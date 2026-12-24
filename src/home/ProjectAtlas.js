import React, { useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import Stardust from './Stardust';
import BlackHole from '../common/BlackHole';
import { PlanetJourney } from '../common/planetFlight';
import SolarScene from '../common/SolarScene';
import { allProjects } from '../content/portfolio';
import './atlas.css';

function projectHash(project) {
    return '#preview-' + project.title.toLowerCase();
}

const Destination = React.forwardRef(function Destination({ project, children, ...props }, ref) {
    return project.external
        ? <a {...props} ref={ref} href={project.href} target="_blank" rel="noreferrer">{children}</a>
        : <Link {...props} ref={ref} to={project.href}>{children}</Link>;
});

function ProjectMap() {
    const { hash } = useLocation();
    const journey = useContext(PlanetJourney);
    const [list, setList] = useState(false);
    const [paused, setPaused] = useState(() => journey?.paused ?? false);
    const [pointing, setPointing] = useState(false);
    const [chosen, setChosen] = useState(null);
    const controls = useRef([]);
    const intent = useRef();
    const preview = useRef(false);
    useEffect(() => () => clearTimeout(intent.current), []);
    const group = hash === '#services' ? 'work' : hash.slice(1);
    const selected = chosen
        || allProjects.find(item => item.title === journey?.lastProject)
        || allProjects.find(item => projectHash(item) === hash)
        || (['apps','experiments','services'].includes(hash.slice(1)) && allProjects.find(item => item.groupId === group))
        || allProjects[0];

    function togglePause() {
        if (journey) journey.paused = !paused;
        setPaused(!paused);
    }

    function select(project) {
        clearTimeout(intent.current);
        setChosen(project);
    }

    // Wait a moment, so crossing one planet on the way to another or down to
    // the button doesn't change the preview.
    function enter(event, project) {
        if (event.pointerType !== 'mouse') return;
        setPointing(true);
        clearTimeout(intent.current);
        intent.current = setTimeout(setChosen, 90, project);
    }

    function leave() {
        clearTimeout(intent.current);
        setPointing(false);
    }

    // Touch has no hover, so there the first tap shows the preview.
    function open(event, project) {
        const previewing = preview.current;
        preview.current = false;
        if (previewing) event.preventDefault();
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        select(project);
        if (journey && !previewing && !project.external) journey.leavingFor = project.title;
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
                {!list && <p>Choose a planet or the Sun to open a project.</p>}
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
                {allProjects.map((item,i) => <Destination project={item} className="world" key={item.href}
                    ref={node => { controls.current[i] = node; }}
                    data-world={item.title} aria-current={item === selected ? 'true' : undefined} aria-label={item.title + ', ' + item.tag}
                    draggable={false}
                    onPointerEnter={e => enter(e,item)} onPointerLeave={leave}
                    onPointerDown={e => { preview.current = e.pointerType === 'touch' && item !== selected; }}
                    onFocus={() => { if (!preview.current) select(item); }}
                    onKeyDown={e => move(e,i)} onClick={e => open(e,item)}>
                    <span className="world-target" /><span className="world-label">{item.title}</span>
                </Destination>)}
            </SolarScene>
            <div className="preview-wrap shell" aria-live="polite">
                <div className="project-preview" key={selected.href}>
                    <div><small>{selected.tag}</small><h3>{selected.title}</h3></div>
                    <p>{selected.desc}</p>
                    <Destination project={selected} className="explore-action" onClick={e => open(e,selected)}>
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
