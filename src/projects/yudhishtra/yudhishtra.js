import React from 'react';
import ProjectDetail from '../ProjectDetail';
import clip from '../../assets/screenshots/yudhishtra.mp4';
import poster from '../../assets/screenshots/yudhishtra-poster.webp';

const features = [
    {
        title: 'Work I forgot to push',
        text: 'It finds the Git repositories on my computer and points out the ones with commits that only exist there.',
    },
    {
        title: 'Tests it writes and runs',
        text: "It writes tests for the runner a project already uses, runs them and shows me what failed. It can also add more to raise the coverage.",
    },
    {
        title: 'Nothing leaves my machine',
        text: 'The model runs locally through Ollama, so I can use it on private code and swap models whenever I like.',
    },
];

export default function Project() {
    return <ProjectDetail
        path="/yudhishtra"
        lead={{ src: clip, poster, alt: 'A security scan writing its report, sorted by severity' }}
        caption="Recorded in the app with a sample project. Colours toned to match this site."
        description="Yudhishtra checks my code before I push it. It runs a security scan, explains each problem with the file and line, and sorts them by how serious they are."
        features={features}
    />;
}
