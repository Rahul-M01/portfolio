import React from 'react';
import ProjectDetail from './ProjectDetail';
import './vaultrobe.css';
import outfits from '../assets/screenshots/vaultrobe-outfits.webp';
import tracking from '../assets/screenshots/vaultrobe-ar.webp';
import packing from '../assets/screenshots/vaultrobe-packing.webp';

const features = [
    {
        title: 'Outfits from my own clothes',
        text: "I say where I'm going and what the weather's like. Vaultrobe suggests an outfit from my wardrobe, and I can swap any piece.",
    },
    {
        title: 'Live AR try-on',
        text: "The iPhone camera follows my shoulders, arms and legs, and fits my clothes to them as I move. I'm still testing this part.",
    },
    {
        title: 'A bag packed for the trip',
        text: 'This sample trip needs seven pieces for five days. I get an outfit for each day and a list to tick off as I pack.',
    },
];

export default function Vaultrobe() {
    return <ProjectDetail path="/vaultrobe" action="See the app" features={features}
        caption="App screens with sample clothes. The middle picture illustrates the points the try-on follows. Colours toned to match this site."
        description="An iPhone app I'm building for the clothes I already own. It puts outfits together, packs for trips and tries clothes on me live through the camera.">
        <div className="wardrobe">
            <img className="wardrobe-screen" src={outfits} width="720" height="1496" alt="A suggested outfit of a dark knit, wide trousers and suede loafers" />
            <img className="wardrobe-outfit" src={tracking} width="740" height="1450" alt="A chore coat, jeans and loafers with tracking points at the shoulders, elbows, wrists, hips, knees and ankles" />
            <img className="wardrobe-screen" src={packing} width="720" height="1524" alt="A packing plan with an outfit for each of five days" />
        </div>
    </ProjectDetail>;
}
