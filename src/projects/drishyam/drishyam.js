import React from 'react';
import ProjectDetail from '../ProjectDetail';
import clip from '../../assets/screenshots/drishyam.mp4';
import poster from '../../assets/screenshots/drishyam-poster.webp';

const features = [
    {
        title: 'Recipes out of cooking videos',
        text: 'I paste the link to a cooking video. Drishyam saves the video and turns its caption into a list of ingredients and steps.',
    },
    {
        title: "Ask what's for dinner",
        text: 'I can message it on WhatsApp and ask for something quick with mushrooms. A model on my own computer looks through what I have saved.',
    },
    {
        title: 'Mine to keep',
        text: 'The videos and recipes live on my own machine, so they stay put when the original post disappears.',
    },
];

export default function Project() {
    return <ProjectDetail
        path="/drishyam"
        lead={{ src: clip, poster, alt: 'Pasting a recipe link and getting its ingredients and steps' }}
        caption="Recorded in the app with a sample recipe. Colours toned to match this site."
        description="Drishyam keeps the recipes I find online. I paste a link and it saves just the ingredients and steps, without the life story above them."
        features={features}
    />;
}
