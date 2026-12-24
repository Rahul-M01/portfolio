export function point(width, height, t, offset) {
    const mobile = width < 701;
    const twist = Math.sin(t*6.28+.4);
    const spread = Math.sin(t*Math.PI);
    const bend = offset * spread * (.85+.24*Math.sin(t*8+offset*.5));
    const x = .5 + (mobile ? .18 : .32)*(1-t)
        - Math.sin(t*6.28)*(mobile ? .18 : .205) + bend*.042;
    const y = t - .095*twist*(1-t) + .016 + bend*.05 + offset*spread*.022;
    return [x*width, y*height];
}

export function bakeStream(width,height,scale) {
    const dust = typeof document === 'undefined' ? new OffscreenCanvas(1,1) : document.createElement('canvas');
    dust.width = Math.round(width*scale);
    dust.height = Math.round(height*scale);
    const g = dust.getContext('2d',{willReadFrequently:true});
    g.scale(scale,scale);
    // Seed the stream so changing orientation never reshuffles it.
    let seed = 35879;
    const random = () => (seed = seed*16807 % 2147483647)/2147483647;
    const scatter = () => (random()+random()+random()-1.5);
    g.globalCompositeOperation = 'lighter';
    for (let i=0; i<70; i++) {
        const offset = scatter()*(i%3 ? 1.7 : .45);
        const start = random()*.52;
        const finish = start+.15+random()*.32;
        const color = i%4 ? '252,125,42' : '255,213,161';
        const gradient = g.createLinearGradient(0,start*height,0,finish*height);
        gradient.addColorStop(0,'rgba('+color+',0)');
        gradient.addColorStop(.5,'rgba('+color+',.065)');
        gradient.addColorStop(1,'rgba('+color+',0)');
        g.strokeStyle = gradient;
        g.lineWidth = i%5 ? .55+random() : random()*11;
        g.beginPath();
        for (let t=start; t<=finish; t+=.004) g.lineTo(...point(width,height,t,offset));
        g.stroke();
    }
    for (let i=0; i<Math.min(15000,width*14); i++) {
        const t = random();
        const [x,y] = point(width,height,t,scatter()*(i%4 ? 2.6 : 6));
        const size = .35+random()**4*1.55;
        g.globalAlpha = .19+random()*.69;
        g.fillStyle = i%4 ? '#ffbb6e' : '#fff6e5';
        g.fillRect(x+scatter()*15,y+scatter()*10,size,size*.7);
    }
    const grains = Array.from({length:230},()=>({
        t:random(), offset:scatter()*2.8, speed:.035+random()*.09, size:.45+random()**2*1.3,
    }));
    return [dust,grains];
}
