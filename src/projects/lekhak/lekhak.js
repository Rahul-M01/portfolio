import React from 'react';
import ProjectDetail from '../ProjectDetail';
import clip from '../../assets/screenshots/lekhak.mp4';
import poster from '../../assets/screenshots/lekhak-poster.webp';

const features = [
    {
        title: 'Saves as I type',
        text: 'There is no save button. Notes go straight into a local database, and I can pull one out into its own window.',
    },
    {
        title: 'Still there after I close it',
        text: 'Lekhak stays in the system tray, so a reminder still pops up in Windows when the window is closed.',
    },
    {
        title: 'Reminders that repeat',
        text: 'I can set one for every day, week or month, and they show up next to my tasks on the dashboard.',
    },
];

export default function Project() {
    return <ProjectDetail
        path="/lekhak"
        lead={{ src: clip, poster, alt: 'Adding a line to a note, then a new task to the list' }}
        caption="Recorded in the app with sample notes. Colours toned to match this site."
        description="My notes, tasks and reminders in one quiet Windows app. I open it, type and get on with my day."
        features={features}
    />;
}
