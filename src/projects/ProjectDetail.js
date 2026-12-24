import React from 'react';
import { Link } from 'react-router-dom';
import Footer from '../footer/Footer';
import { allProjects } from '../content/portfolio';
import SolarScene from '../common/SolarScene';
import LINKS from '../config/links';
import Clip from './Clip';
import './project-page.css';

function ProjectLink({ project, heading, children }) {
    return project.external
        ? <a href={project.href} target="_blank" rel="noreferrer">{children}</a>
        : <Link state={{ heading }} to={project.href}>{children}</Link>;
}

// Every project page has the same order: the planet, one framed lead that shows
// the project at its best, then three features. `lead` is a clip; a page can
// pass something else to frame as children.
export default function ProjectDetail({ path, description, action, lead, caption, features, children }) {
    const index = allProjects.findIndex(item => item.href === path);
    const project = allProjects[index];
    const links = LINKS[path === '/bot' ? 'bhima' : path.slice(1)] || {};
    const next = allProjects[(index + 1) % allProjects.length];
    const previous = allProjects[(index + allProjects.length - 1) % allProjects.length];

    return <div className="site-page case-page">
        <main tabIndex={-1} id="main-content">
            <header className="case-opening">
                <div className="case-mast shell"><Link to={'/#preview-' + project.title.toLowerCase()}>← All projects</Link><span>{project.group} <i>/</i> {project.year}</span></div>
                <div className="case-spread shell">
                    <div className="case-lead"><p className="case-kind">{project.tag}</p>
                        <h1 id="project-name">{project.title}</h1><p className="case-description">{description}</p>
                        <div className="case-actions">
                            {action && <a className="button button-primary" href="#lead">{action} ↓</a>}
                            {links.download && <a className="button button-primary" href={links.download} target="_blank" rel="noreferrer">Download for desktop</a>}
                            {links.invite && <a className="button button-primary" href={links.invite} target="_blank" rel="noreferrer">Add to Discord</a>}
                            {links.open && <Link viewTransition className="button button-primary" to={links.open}>Open {project.title}</Link>}
                            {links.repo && <a className="text-link" href={links.repo} target="_blank" rel="noreferrer">Source on GitHub ↗</a>}
                        </div>
                    </div>
                    <SolarScene project={project} />
                </div>
                <div className="case-materials shell"><span>Built with</span><ul>{project.stack.map(item => <li key={item}>{item}</li>)}</ul></div>
            </header>
            <div className="shell case-content">
                {(lead || children) && <figure className="lead" id="lead">
                    <div className="lead-frame">{lead ? <Clip {...lead} /> : children}</div>
                    {caption && <figcaption>{caption}</figcaption>}
                </figure>}
                <section className="best" aria-label={'Best of ' + project.title}>
                    {features.map(feature => <article key={feature.title}>
                        <h2>{feature.title}</h2><p>{feature.text}</p>
                        {feature.href && <a className="text-link" href={feature.href} target="_blank" rel="noreferrer">Open it ↗</a>}
                    </article>)}
                </section>
            </div>
            <nav className="case-pager" aria-label="Project navigation">
                <div className="case-back shell">
                    <ProjectLink project={previous} heading={-1}><span aria-hidden="true">←</span> <small>Previous project</small> <strong>{previous.title}</strong></ProjectLink>
                    <Link to={'/#' + project.groupId}>Back to all projects</Link>
                </div>
                <div className="next-project">
                    <ProjectLink project={next} heading={1}>
                        <small>Next project</small> <strong>{next.title}</strong> <span>{next.tag}</span>
                        <SolarScene rising project={next} />
                    </ProjectLink>
                </div>
            </nav>
        </main><Footer compact />
    </div>;
}
