import React from 'react';
import ProjectDetail from '../ProjectDetail';
import BlackjackSample from '../BlackjackSample';

const features = [
    {
        title: "Texas Hold'em",
        text: 'Bhima deals each player their cards in a private message, then runs the betting in the channel.',
    },
    {
        title: 'Music for the whole call',
        text: 'Ask for a song by name and it plays in the voice channel. Everyone gets the same buttons to pause, skip and see the queue.',
    },
    {
        title: 'Stock alerts',
        text: 'It scans the London and New York markets while they are open and posts to a channel when a share matches one of its patterns.',
    },
];

export default function Project() {
    return <ProjectDetail
        path="/bot"
        action="Play a hand"
        description="Bhima is a Discord bot for game nights. It deals the cards, keeps track of the bets and plays music, and a whole channel can join the same table."
        features={features}
    ><BlackjackSample /></ProjectDetail>;
}
