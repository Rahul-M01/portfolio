import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';

const root = document.documentElement;
let LaunchIntro, afterLaunch, behindStill;
beforeEach(() => {
    jest.resetModules();
    jest.useFakeTimers();
    jest.spyOn(HTMLMediaElement.prototype,'play').mockResolvedValue();
    URL.createObjectURL = jest.fn(() => 'blob:clip');
    URL.revokeObjectURL = jest.fn();
    root.className = '';
    window.scrollY = 0;
    window.launchClip = Promise.resolve(new Blob(['clip']));
    jest.doMock('react', () => React);
    LaunchIntro = require('./LaunchIntro').default;
    ({ afterLaunch, behindStill } = require('./afterLaunch'));
});
afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

const pass = ms => act(async () => { jest.advanceTimersByTime(ms); });

test('only the black hole gets ready during the shot', async () => {
    const hole = jest.fn(), rest = jest.fn();
    const view = render(<LaunchIntro />);
    behindStill(hole);
    afterLaunch(rest);
    expect(hole).not.toHaveBeenCalled();
    await pass(100);
    expect(hole).toHaveBeenCalledTimes(1);
    expect(rest).not.toHaveBeenCalled();
    view.unmount();
    expect(root).not.toHaveClass('is-launching');
    expect(hole).toHaveBeenCalledTimes(1);
    expect(rest).toHaveBeenCalledTimes(1);
});

test('stray input leaves the shot alone', async () => {
    render(<LaunchIntro />);
    await pass(100);
    fireEvent.keyDown(window,{ key:'r', ctrlKey:true, repeat:true });
    fireEvent.pointerDown(document.body);
    fireEvent.wheel(window,{ deltaY:20 });
    fireEvent(window,new Event('resize'));
    window.scrollY = 90;
    fireEvent.scroll(window);
    await pass(800);
    expect(root).toHaveClass('is-launching');
});

test.each([
    ['the Skip button', () => fireEvent.click(screen.getByRole('button',{ name:'Skip' }))],
    ['Escape', () => fireEvent.keyDown(window,{ key:'Escape' })],
    ['scrolling away', () => { window.scrollY = 400; fireEvent.scroll(window); }],
    ['the end of the clip', () => fireEvent.ended(document.querySelector('video'))],
    ['a broken clip', () => fireEvent.error(document.querySelector('video'))],
])('%s fades to the page before the layer goes', async (name, leave) => {
    const {container} = render(<LaunchIntro />);
    await pass(100);
    leave();
    expect(root).not.toHaveClass('is-launching');
    expect(container.querySelector('.launch-intro')).toHaveClass('is-leaving');
    await pass(800);
    expect(container.querySelector('.launch-intro')).toBeNull();
});

test('a clip that never arrives does not block the page', async () => {
    window.launchClip = new Promise(() => {});
    const {container} = render(<LaunchIntro />);
    await pass(6000);
    await pass(800);
    expect(container.querySelector('.launch-intro')).toBeNull();
});

test('nothing plays when index.html has ruled it out', () => {
    delete window.launchClip;
    render(<LaunchIntro />);
    expect(root).not.toHaveClass('is-launching');
});
