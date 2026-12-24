import React from 'react';
import ProjectDetail from '../ProjectDetail';
import clip from '../../assets/screenshots/drishti.mp4';
import poster from '../../assets/screenshots/drishti-poster.webp';

const features = [
    {
        title: 'Live without refreshing',
        text: 'The server checks every project at the same time and streams each result to the dashboard as it comes in.',
    },
    {
        title: 'It tells me first',
        text: 'Drishti sits in the system tray and sends a desktop notification when a project breaks.',
    },
    {
        title: 'Works with Prometheus',
        text: 'The same checks are published as metrics, so I can graph them next to the rest of my server.',
    },
];

export default function Project() {
    return <ProjectDetail
        path="/drishti"
        lead={{ src: clip, poster, alt: 'Two projects break on the dashboard, then recover' }}
        caption="Recorded in the app as two sample projects break and recover. Colours toned to match this site."
        description="Drishti watches all my local projects on one screen. The moment a service stops answering or a dependency goes missing, its card turns red."
        features={features}
    />;
}
