import React from 'react';
import ProjectDetail from '../ProjectDetail';

const features = [
    {
        title: 'My own cloud',
        text: 'Indra runs on Nextcloud. My documents, notes and calendars sync to my phone from a server I own.',
        href: process.env.REACT_APP_INDRA_URL || null,
    },
    {
        title: 'Nothing lost for good',
        text: 'I can bring back a file I deleted or roll one back to an earlier version.',
    },
    {
        title: 'Films on any screen',
        text: 'Plex keeps my films, TV and music in one library and converts them as they play, for the TV or my phone.',
        href: process.env.REACT_APP_PLEX_URL || null,
    },
];

export default function Project() {
    return <ProjectDetail
        path="/homelab"
        description="Agni is the Linux server I keep at home. It holds my files and streams my films, with each service running in Docker."
        features={features}
    />;
}
