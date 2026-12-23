import React, { useState } from 'react';
import ProjectDetail from './ProjectDetail';
import './vaultrobe.css';

const features = [
    {
        title: 'Adding clothes',
        summary: 'Take a photo of a piece and Vaultrobe cuts it out against a plain background.',
        detail: 'The cutout runs on the iPhone. I can search the wardrobe by name, brand or colour without signing in.',
    },
    {
        title: 'Putting an outfit together',
        summary: 'I can lay pieces out together, save a combination and pull it up the next time I need it.',
        detail: 'When I log an outfit, the wear count updates for the pieces in it. I can also set clothes aside for the wash.',
    },
    {
        title: 'Packing for a trip',
        summary: 'I plan what to wear each day and tick off the clothes as they go in the bag.',
        detail: 'I can see which pieces I’ll wear more than once and check the packing list before I leave.',
    },
    {
        title: 'Tracking what gets worn',
        summary: 'The app keeps the price I paid alongside the number of times I’ve worn each piece.',
        detail: 'I can also check estimated resale values and compare prices before deciding what to sell.',
    },
];

export default function Vaultrobe() {
    const [price, setPrice] = useState('90');
    const [wears, setWears] = useState(30);
    const valid = price !== '' && Number(price) >= 0 && Number(price) <= 100000;
    return <ProjectDetail path="/vaultrobe" sectionTitle="Inside the wardrobe"
        description="I built Vaultrobe to keep track of the clothes I own. I can photograph a jacket, try it alongside different pieces in my wardrobe and save the outfits I’d wear again."
        features={features}>
        <section className="wear-example" id="wear" aria-labelledby="wear-heading">
            <div><h2 id="wear-heading">Cost per wear</h2>
                <p>A £90 jacket worn 30 times costs less per wear than a £20 shirt worn twice. Try it with a piece you own.</p>
            </div>
            <div className="wear-inputs">
                <label>Price paid (£)<input type="number" min="0" max="100000" step=".01"
                    value={price} onChange={event => setPrice(event.target.value)} /></label>
                <label>Times worn <span>{wears}</span>
                    <input type="range" min="1" max="250" value={wears}
                        onChange={event => setWears(Number(event.target.value))} /></label>
                <output aria-live="polite">{valid ? '£' + (Number(price)/wears).toFixed(2) + ' per wear' : 'Enter a price from £0 to £100,000'}</output>
            </div>
        </section>
    </ProjectDetail>;
}
