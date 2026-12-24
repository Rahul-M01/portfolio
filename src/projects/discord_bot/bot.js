import React from 'react';
import ProjectDetail from '../ProjectDetail';

const features = [
    {
        title: "Moderation",
        summary: "Moderators can warn, mute, kick or ban members.",
        detail: "Bhima keeps a record of warnings. Moderators can also look up the last deleted message or check what someone edited.",
    },
    {
        title: "Music",
        summary: "Ask for a song by name or paste a YouTube link. Bhima plays it in your voice channel.",
        detail: "Anyone listening can check the queue, skip a track or pause the music.",
    },
    {
        title: "Polls and reminders",
        summary: "Start a vote in chat or ask Bhima to send you a reminder by DM.",
        detail: "There's also a translation command for messages in another language.",
    },
    {
        title: "Blackjack",
        summary: "Several people can play a hand together in the channel.",
        detail: "Bhima deals the cards and keeps track of bets in virtual chips.",
    },
    {
        title: "Texas Hold'em",
        summary: "Players share a poker table in the channel.",
        detail: "Bhima sends each player their cards in a private message and runs the betting rounds in chat.",
    },
];

export default function Project() {
    return <ProjectDetail
        path="/bot"
        sectionTitle="What Bhima does"
        description="I built Bhima so moderators could manage a Discord server from chat. Members can use the same bot to queue songs in a voice channel, run a poll, set a reminder or start a game."
        features={features}
    />;
}
