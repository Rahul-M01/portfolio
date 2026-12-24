import React from 'react';
import ProjectDetail from '../ProjectDetail';
import clip from '../../assets/screenshots/kubera.mp4';
import poster from '../../assets/screenshots/kubera-poster.webp';

const features = [
    {
        title: 'Budgets that fill up as I spend',
        text: "I set a monthly limit for groceries, eating out or anything else. Each bar shows what's left, and turns red when I've gone over.",
    },
    {
        title: 'Subscriptions it spots for me',
        text: 'It picks out the shops that charge me month after month and shows what each one costs on average.',
    },
    {
        title: 'Kept on my computer',
        text: 'The server and the database both run inside the desktop app, so my spending history stays on my machine.',
    },
];

export default function Project() {
    return <ProjectDetail
        path="/kubera"
        lead={{ src: clip, poster, alt: 'Spending over three months, then six, broken down by category' }}
        caption="Recorded in the app with made-up spending. Colours toned to match this site."
        description="Kubera connects to my Monzo account and shows me where the money goes. I can compare months, dig into one shop and see how much of a budget is left."
        features={features}
    />;
}
