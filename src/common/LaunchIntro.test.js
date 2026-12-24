import React from 'react';
import { render, screen } from '@testing-library/react';

const root = document.documentElement;
let LaunchIntro, afterLaunch;
beforeEach(() => {
    jest.resetModules();
    sessionStorage.clear();
    root.className = '';
    window.matchMedia = jest.fn(() => ({ matches:false }));
    jest.doMock('react', () => React);
    LaunchIntro = require('./LaunchIntro').default;
    ({ afterLaunch } = require('./afterLaunch'));
});
afterEach(() => { delete HTMLCanvasElement.prototype.getContext; });

// Stands in for a browser that is still compiling the scene.
function busyBrowser() {
    const gl = new Proxy({}, { get:(_, name) => name === 'getProgramParameter' ? () => false
        : name === 'getExtension' ? () => ({ loseContext() {} }) : () => ({}) });
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{ configurable:true, value:() => gl });
}

test('the launch holds back heavy work and gives the page back when it goes away', () => {
    busyBrowser();
    const work = jest.fn();
    const view = render(<LaunchIntro />);
    expect(screen.getByRole('button',{ name:'Skip' })).toBeInTheDocument();
    expect(root).toHaveClass('is-launching');
    afterLaunch(work);
    expect(work).not.toHaveBeenCalled();
    view.unmount();
    expect(root).not.toHaveClass('is-launching');
    expect(work).toHaveBeenCalledTimes(1);
});

test('a browser without WebGL goes straight to a visible page', () => {
    Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{ configurable:true, value:() => null });
    render(<LaunchIntro />);
    expect(screen.queryByRole('button',{ name:'Skip' })).not.toBeInTheDocument();
    expect(root).not.toHaveClass('is-launching');
});

test('the launch is left out with reduced motion or once it has been seen', () => {
    busyBrowser();
    sessionStorage.setItem('portfolio-launch-v4','1');
    render(<LaunchIntro />);
    expect(root).not.toHaveClass('is-launching');
    sessionStorage.clear();
    window.matchMedia = jest.fn(() => ({ matches:true }));
    render(<LaunchIntro />);
    expect(root).not.toHaveClass('is-launching');
});
