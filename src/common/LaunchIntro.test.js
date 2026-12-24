import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';

const root = document.documentElement;
let LaunchIntro, afterLaunch;
beforeEach(() => {
    jest.resetModules();
    jest.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
    sessionStorage.clear();
    root.className = '';
    window.matchMedia = jest.fn(() => ({ matches:false }));
    jest.doMock('react', () => React);
    LaunchIntro = require('./LaunchIntro').default;
    ({ afterLaunch } = require('./afterLaunch'));
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test('the launch holds back heavy work and gives the page back when it goes away', () => {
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

test('playback releases graphics work before the reveal and only once', () => {
    const {container} = render(<LaunchIntro />);
    const work = jest.fn();
    afterLaunch(work);
    const clip = container.querySelector('video');
    fireEvent.playing(clip);
    expect(work).toHaveBeenCalledTimes(1);
    expect(root).toHaveClass('is-launching');
    fireEvent.ended(clip);
    expect(root).not.toHaveClass('is-launching');
    expect(work).toHaveBeenCalledTimes(1);
});

test('a missing clip never blocks the page', () => {
    const {container} = render(<LaunchIntro />);
    fireEvent.error(container.querySelector('video'));
    expect(root).not.toHaveClass('is-launching');
    expect(container.querySelector('video')).toBeNull();
});

test('the launch is left out with reduced motion or once it has been seen', () => {
    sessionStorage.setItem('portfolio-launch-v4','1');
    render(<LaunchIntro />);
    expect(root).not.toHaveClass('is-launching');
    sessionStorage.clear();
    window.matchMedia = jest.fn(() => ({ matches:true }));
    render(<LaunchIntro />);
    expect(root).not.toHaveClass('is-launching');
});
