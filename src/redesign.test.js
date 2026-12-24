import React from 'react';
import { render, screen, fireEvent, cleanup, createEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './home/home';
import Vaultrobe from './projects/Vaultrobe';
import Bot from './projects/discord_bot/bot';
import Homelab from './projects/homelab/homelab';
import Drishyam from './projects/drishyam/drishyam';
import Lekhak from './projects/lekhak/lekhak';
import Kubera from './projects/kubera/kubera';
import Yudhishtra from './projects/yudhishtra/yudhishtra';
import Drishti from './projects/drishti/drishti';
import Login from './login/login';
import Library from './projects/drishyam/drishyam_site/drishyam_home';
import Header from './header/header';
import NotFound from './notfound/NotFound';
import Gallery from './projects/Gallery';
import { allProjects } from './content/portfolio';

jest.mock('./common/Chrome', () => () => null);
jest.mock('./common/BlackHole', () => () => null);
jest.mock('./common/smoothScroll', () => ({ smoothTo: jest.fn() }));
const show = (element, path = '/') => render(<MemoryRouter initialEntries={[path]} future={{v7_startTransition:true,v7_relativeSplatPath:true}}>{element}</MemoryRouter>);
afterEach(cleanup);

function firePointerDown(node, pointerType) {
    const event = createEvent.pointerDown(node);
    Object.defineProperty(event, 'pointerType', {value:pointerType});
    fireEvent(node, event);
}

test('homepage retains every project destination and navigable section', () => {
    show(<Home />);
    expect(screen.getByRole('heading', {level:1})).toHaveTextContent('Rahul Mahajan');
    for (const project of allProjects) {
        const planet = screen.getByRole('link', {name:project.title + ', ' + project.tag});
        expect(planet).toHaveAttribute('href', project.href);
    }
    const planet = screen.getByRole('link', {name:'Drishyam, Video library'});
    // The first tap on a touch screen only shows the preview.
    const tap = () => { firePointerDown(planet, 'touch'); return fireEvent.click(planet); };
    expect(tap()).toBe(false);
    expect(screen.getByRole('heading', {level:3,name:'Drishyam'})).toBeVisible();
    expect(screen.getByRole('heading', {level:1})).toHaveTextContent('Rahul Mahajan');
    expect(screen.getByRole('link', {name:/Open project/})).toHaveAttribute('href','/drishyam');
    fireEvent.keyDown(planet, {key:'ArrowRight'});
    expect(screen.getByRole('heading',{level:3,name:'Lekhak'})).toBeVisible();
    fireEvent.click(screen.getByRole('button', {name:'List view'}));
    for (const project of allProjects) {
        const link = screen.getByRole('link', {name:new RegExp(project.title)});
        expect(link).toHaveAttribute('href', project.href);
        if (project.external) expect(link).toHaveAttribute('rel', 'noreferrer');
    }
    for (const id of ['work','about','research','elsewhere','skills']) expect(document.getElementById(id)).toBeInTheDocument();
});

test('a saved planet link selects its project without replacing the introduction', () => {
    show(<Home />, '/#preview-vaultrobe');
    expect(screen.getByRole('link',{name:'Open project'})).toHaveAttribute('href','/vaultrobe');
    fireEvent.click(screen.getByRole('button',{name:'Ringdown'}));
    expect(screen.getByText(/The new black hole settles down/)).toBeVisible();
});

test.each([[Vaultrobe,'Vaultrobe','/vaultrobe'],[Bot,'Bhima','/bot'],[Homelab,'Agni','/homelab'],[Drishyam,'Drishyam','/drishyam'],[Lekhak,'Lekhak','/lekhak'],[Kubera,'Kubera','/kubera'],[Yudhishtra,'Yudhishtra','/yudhishtra'],[Drishti,'Drishti','/drishti']])('%s renders the shared project layout with preserved features', (Page,title,path) => {
    show(<Page />, path);
    expect(screen.getByRole('heading',{level:1,name:title})).toBeInTheDocument();
    expect(document.querySelectorAll('.detail-feature').length).toBeGreaterThanOrEqual(3);
    expect(screen.getByRole('navigation',{name:'Project navigation'})).toBeInTheDocument();
    for (const a of document.querySelectorAll('a')) expect(a.getAttribute('href')).toBeTruthy();
    // There is no video backend in this build, so nothing may lead to its login.
    for (const a of document.querySelectorAll('a')) expect(a.getAttribute('href')).not.toMatch(/drishyam_home|login/);
});

test('mobile menu closes on Escape and navigation', () => {
    show(<Header />);
    fireEvent.click(screen.getByRole('button',{name:'Open navigation'}));
    expect(screen.getByRole('button',{name:'Close navigation'})).toHaveAttribute('aria-expanded','true');
    fireEvent.keyDown(document,{key:'Escape'});
    expect(screen.getByRole('button',{name:'Open navigation'})).toHaveAttribute('aria-expanded','false');
    fireEvent.click(screen.getByRole('button',{name:'Open navigation'}));
    fireEvent.click(screen.getByRole('link',{name:'About',exact:true}));
    expect(screen.getByRole('button',{name:'Open navigation'})).toHaveAttribute('aria-expanded','false');
});

test('sign-in preserves the unavailable-backend guard', () => {
    show(<Login />, '/login');
    fireEvent.click(screen.getByRole('button',{name:'Login',exact:true}));
    expect(screen.getByRole('alert')).toHaveTextContent("Sign-in isn't available");
});

test('library has a usable empty state and disables unavailable downloads', () => {
    show(<Library />, '/drishyam_home');
    expect(screen.getByRole('heading',{level:1,name:'Video library'})).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Download'})).toBeDisabled();
    expect(screen.getByText('No videos to show yet.')).toBeInTheDocument();
});

test('an unknown address explains itself and leads back', () => {
    show(<NotFound />, '/nowhere');
    expect(screen.getByRole('heading',{level:1})).toHaveTextContent('Page not found');
    expect(document.title).toMatch(/Page not found/);
    expect(screen.getByRole('link',{name:'Go to the home page'})).toHaveAttribute('href','/');
});

test('screenshots appear only for projects that have them', () => {
    const { container } = show(<Gallery path="/kubera" />);
    expect(container).toBeEmptyDOMElement();
    cleanup();
    show(<Gallery shots={[{src:'budget.webp',alt:'Monthly budget',caption:'August'}]} />);
    expect(screen.getByRole('img',{name:'Monthly budget'})).toBeInTheDocument();
    cleanup();
    window.matchMedia = jest.fn(() => ({matches:false}));
    show(<Gallery shots={[{src:'search.mp4',alt:'Searching transactions'}]} />);
    expect(screen.getByRole('button',{name:'Play: Searching transactions'})).toBeInTheDocument();
});
