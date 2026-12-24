import React from 'react';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Drishyam from './drishyam/drishyam';
import Drishti from './drishti/drishti';
import Bot from './discord_bot/bot';
import Vaultrobe from './Vaultrobe';

jest.mock('../common/Chrome', () => () => null);
jest.mock('../common/smoothScroll', () => ({ smoothTo: jest.fn() }));
beforeEach(() => { window.matchMedia = jest.fn(() => ({ matches: false })); });
const show = Page => render(<MemoryRouter future={{v7_startTransition:true,v7_relativeSplatPath:true}}><Page /></MemoryRouter>);

test('the best features are readable without opening anything', () => {
    show(Drishyam);
    const best = screen.getByRole('region', { name: 'Best of Drishyam' });
    const headings = within(best).getAllByRole('heading', { level: 2 });
    expect(headings).toHaveLength(3);
    for (const heading of headings) expect(heading).toBeVisible();
    expect(within(best).getByText(/link to a cooking video/)).toBeVisible();
    expect(screen.getByRole('button', { name: /^Play: Pasting a recipe link/ })).toBeInTheDocument();
});

test('Vaultrobe leads with real app screens and has no calculator', () => {
    show(Vaultrobe);
    expect(screen.getByRole('link', { name: /See the app/ })).toHaveAttribute('href', '#lead');
    expect(within(document.getElementById('lead')).getAllByRole('img')).toHaveLength(3);
    expect(screen.getByRole('heading', { name: 'Live AR try-on' })).toBeVisible();
    expect(screen.queryByText(/per wear/i)).toBeNull();
});

test('Bhima leads with a hand of blackjack', () => {
    show(Bot);
    expect(screen.getByRole('link', { name: /Play a hand/ })).toHaveAttribute('href', '#lead');
    expect(within(document.getElementById('lead')).getByRole('region', { name: 'Interactive blackjack sample' })).toBeInTheDocument();
});

test('related work includes external next project and a return link', () => {
    show(Drishti);
    const next=screen.getByRole('link',{name:/Next project.*Simulation/});
    expect(next).toHaveAttribute('href','https://rahul-m01.github.io/simulation/');
    expect(next).toHaveAttribute('rel','noreferrer');
    expect(screen.getByRole('link',{name:/Back to all projects/})).toHaveAttribute('href','/#apps');
    expect(screen.getAllByRole('link',{name:/project.*(Simulation|Yudhishtra)/})).toHaveLength(2);
});
