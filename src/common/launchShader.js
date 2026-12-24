export const vertex = `attribute vec2 corner;
void main() { gl_Position = vec4(corner,0.,1.); }`;

// Everything is measured in screen heights from the middle of the window.
export const fragment = `
precision highp float;
uniform vec2 size;
uniform float time;
uniform float power;    // engines, 0 to 1
uniform float high;     // 0 on the ground, 1 above the atmosphere
uniform float travelled;
uniform float speed;
uniform float ground;   // top of the planet
uniform float bend;     // its radius
uniform float pad;      // the launch pad, which drops away much faster
uniform float smoke;
uniform float clear;    // how far the sky has dissolved into the page
uniform vec4 craft;     // nozzle x, y, height, angle
uniform vec2 from;
uniform vec2 via;
uniform vec2 goal;
uniform float gone;     // progress along that curve
uniform float glint;

float hash(vec2 p) {
    p = fract(p*vec2(123.34,456.21));
    p += dot(p,p+45.32);
    return fract(p.x*p.y);
}
float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float fbm(vec2 p) {
    float sum = 0., weight = .5;
    for (int i=0; i<4; i++) {
        sum += weight*noise(p);
        p = mat2(1.6,1.2,-1.2,1.6)*p+3.7;
        weight *= .5;
    }
    return sum;
}
// Rounded clumps, large ones carrying smaller ones, like the top of a cloud.
float clump(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    float nearest = 1.;
    for (int y=-1; y<=1; y++) for (int x=-1; x<=1; x++) {
        vec2 g = vec2(float(x),float(y));
        vec2 d = g+vec2(hash(i+g),hash(i+g+31.7))-f;
        nearest = min(nearest,dot(d,d));
    }
    return 1.-nearest;
}
float billow(vec2 p) {
    return .56*clump(p)+.28*clump(p*2.3+4.1)+.16*clump(p*5.1+9.4);
}
float stars(vec2 p, float cells, float drift) {
    float stretch = 1.+speed*9.;
    vec2 q = vec2(p.x,(p.y+drift)/stretch)*cells;
    vec2 cell = floor(q), f = fract(q)-.5;
    float seed = hash(cell);
    vec2 offset = (vec2(hash(cell+7.1),hash(cell+3.3))-.5)*.7;
    vec2 d = (f-offset)*vec2(1.,mix(1.,.55,speed))/cells*size.y;
    float r = .55+seed*.6;
    return step(.8,seed)*exp(-dot(d,d)/(r*r))*(.35+.65*hash(cell+1.7));
}

// A lit cylinder: half-width across, and how far round the surface faces.
vec3 metal(float across, float height, vec3 paint, float heat) {
    float round = sqrt(max(0.,1.-across*across));
    float key = pow(max(0.,across*.62+round*.60),1.6);
    float rim = pow(1.-round,2.6);
    vec3 color = paint*(vec3(.05,.065,.10)+vec3(.80,.84,.95)*key*.62);
    color += rim*mix(vec3(.16,.30,.60),vec3(.75,.55,.38),step(0.,across))*.55;
    color += paint*vec3(1.6,.62,.20)*heat*exp(-height*5.2)*(.35+.65*round);
    return color;
}
vec4 over(vec4 below, vec3 color, float cover) {
    return vec4(mix(below.rgb,color,cover),mix(below.a,1.,cover));
}
vec4 rocket(vec2 q, float edge) {
    vec4 body = vec4(0.);
    // Side boosters
    for (int i=0; i<2; i++) {
        float x = q.x+(i == 0 ? .107 : -.107);
        float tip = clamp((q.y-.43)/.13,0.,1.);
        float w = .038*sqrt(max(0.,1.-pow(tip,1.7)));
        float inside = smoothstep(edge,-edge,abs(x)-w)*smoothstep(.0-edge,.0+edge,q.y-.03)*smoothstep(edge,-edge,q.y-.56);
        vec3 paint = mix(vec3(.84,.85,.87),vec3(.13,.14,.17),step(.43,q.y));
        paint *= 1.-.55*smoothstep(.0035,.0015,abs(q.y-.14))-.4*smoothstep(.003,.001,abs(q.y-.32));
        body = over(body,metal(x/max(w,.001),q.y,paint,power),inside);
        float bell = .020+.012*smoothstep(.035,0.,q.y);
        float nozzle = smoothstep(edge,-edge,abs(x)-bell)*step(0.,q.y)*step(q.y,.032);
        body = over(body,metal(x/bell,q.y,vec3(.20,.20,.23),power*1.5),nozzle);
    }
    // Core
    float tip = clamp((q.y-.70)/.30,0.,1.);
    float w = .068*sqrt(max(0.,1.-pow(tip,1.75)));
    float bell = .034+.020*smoothstep(.06,0.,q.y);
    float nozzle = smoothstep(edge,-edge,abs(q.x)-bell)*step(0.,q.y)*step(q.y,.055);
    body = over(body,metal(q.x/bell,q.y,vec3(.22,.21,.23),power*1.6),nozzle);
    float inside = smoothstep(edge,-edge,abs(q.x)-w)*smoothstep(-edge,edge,q.y-.05)*smoothstep(edge,-edge,q.y-1.);
    vec3 paint = vec3(.93,.92,.90);
    paint = mix(paint,vec3(.10,.11,.14),smoothstep(.002,-.002,abs(q.y-.585)-.022));
    paint = mix(paint,vec3(.93,.62,.28),smoothstep(.002,-.001,abs(q.y-.617)-.0045));
    paint = mix(paint,vec3(.10,.11,.14),smoothstep(edge,-edge,length(vec2(q.x*1.05,q.y-.745))-.017));
    paint *= 1.-.35*smoothstep(.003,.001,abs(q.y-.70))-.3*smoothstep(.003,.001,abs(q.y-.36))-.3*smoothstep(.003,.001,abs(q.y-.20));
    body = over(body,metal(q.x/max(w,.001),q.y,paint,power),inside);
    return body;
}

// One engine. The turbulence is shared, so three cost little more than one.
vec3 plume(vec2 q, float width, float strength, float wobble, float ragged) {
    float down = -q.y;
    float open = mix(1.,1.9,high);
    float reach = mix(.62,1.05,high)*strength;
    float w = width*(1.+down*2.1*open)*(1.-.45*smoothstep(0.,.16,down)*(1.-high));
    float x = (q.x+wobble)/w;
    float fall = exp(-max(down,0.)/(reach*.42+.001))*smoothstep(-.012,.012,down);
    float body = exp(-x*x*1.1)*fall*ragged;
    float core = exp(-x*x*7.)*exp(-max(down,0.)/(reach*.23+.001))*smoothstep(-.012,.006,down);
    core *= 1.+.55*(1.-high*.6)*cos(down*86.)*exp(-down*5.);
    return strength*(body*mix(vec3(2.6,.78,.16),vec3(1.7,.72,.52),high)+core*vec3(5.2,3.9,2.5));
}

void main() {
    vec2 p = (gl_FragCoord.xy-.5*size)/size.y;
    vec2 nozzle = craft.xy;

    // Sky, stars and the planet falling away
    vec3 color = vec3(.012,.019,.036);
    float limb = length(p-vec2(0.,ground-bend))-bend;
    float above = max(limb,0.);
    float air = mix(.34,.045,high);
    color += exp(-above/air)*mix(vec3(.075,.10,.24),vec3(.07,.25,.62),high)*mix(.9,1.1,high);
    color += exp(-above/(air*.27))*mix(vec3(.85,.34,.13),vec3(.42,.68,1.05),high)*mix(.55,.9,high);
    float dark = smoothstep(0.,.22,above)*(.45+.55*high);
    float field = stars(p,34.,travelled*.16)+stars(p+4.3,20.,travelled*.32)*1.3+stars(p+9.1,11.,travelled*.62)*1.5;
    color += field*dark*vec3(.86,.92,1.);
    float land = smoothstep(.0015,-.0015,limb);
    if (land > 0.) {
        float cloud = fbm(vec2(p.x*7.,(p.y-ground)*22.)+vec2(2.,time*.04));
        vec3 surface = mix(vec3(.010,.014,.024),vec3(.03,.07,.13),high);
        surface += smoothstep(.45,.8,cloud)*mix(vec3(.02,.018,.03),vec3(.16,.22,.32),high)*exp(limb*4.);
        surface += exp(limb*mix(60.,26.,high))*mix(vec3(.30,.12,.05),vec3(.20,.44,.85),high);
        surface += power*(1.-high)*vec3(1.,.42,.14)*exp(-length((p-vec2(0.,pad))*vec2(1.,2.6))*5.)*.8;
        color = mix(color,surface,land);
    }

    // The three bells rest at deck level until the pad falls out of frame.
    vec2 base = vec2(abs(p.x), p.y-pad);
    if (base.y > -.012 && base.y < .051 && base.x < .13) {
        float aa = 1.15/size.y;
        float deck = max(base.x-.092,abs(base.y-.041)-.005);
        float foot = max(base.x-.112,abs(base.y-.002)-.007);
        float upright = abs(base.x-.061+.42*(base.y-.04))-.009;
        float brace = abs(base.x-.018-1.05*base.y)-.003;
        float truss = max(min(upright,brace),abs(base.y-.022)-.017);
        float metal = 1.-smoothstep(-aa,aa,min(min(foot,deck),truss));
        float rim = exp(-abs(base.y-.045)*690.);
        vec3 steel = vec3(.032,.037,.055)+vec3(.39,.21,.105)*rim;
        steel += power*vec3(1.,.23,.04)*exp(-base.x*20.);
        color = mix(color,steel,metal);
        float beacon = length(base-vec2(.088,.045));
        color += vec3(1.,.24,.055)*(.45*exp(-beacon*120.)+1.8*exp(-beacon*580.));
    }

    // The engines light everything near them
    float near = length(p-nozzle);
    color += power*vec3(1.,.42,.13)*(.030/(near*near*7.+.10)+.10*exp(-near*3.2))*(1.-.65*high);

    // Smoke rolling out from the pad
    vec2 s = p-vec2(0.,pad);
    float wide = .07+1.15*smoke, tall = .05+.21*smoke;
    vec2 shape = vec2(s.x/wide,s.y > 0. ? s.y/tall : s.y/(.03+.05*smoke));
    float mass = 1.-dot(shape,shape);
    if (mass > -.9 && smoke > .001) {
        vec2 q = vec2(s.x*7./(.42+1.2*smoke),(s.y-smoke*.24)*7.)+8.3;
        q += (vec2(noise(q*1.7+time*.5),noise(q*1.7+7.7-time*.4))-.5)*.16;
        float puff = billow(q);
        vec2 towards = normalize(vec2(-s.x*.8,nozzle.y-p.y)+.001);
        float lit = clamp((puff-billow(q+towards*.2))*1.7,-1.,1.);
        float dense = smoothstep(-.04,.36,mass*.62+(puff-.66)*1.1+(fbm(q*2.6-time*.3)-.47)*.55);
        float warm = exp(-length((p-vec2(0.,max(nozzle.y,pad)))*vec2(1.,.8))*4.)*power;
        vec3 cloud = vec3(.088,.092,.135)*(.35+puff*1.1+lit*.5);
        cloud += vec3(2.2,.80,.25)*warm*(.16+.85*puff*puff+lit*.75);
        color = mix(color,max(cloud,0.),dense*(1.-high));
    }

    float c = cos(craft.w), n = sin(craft.w);
    vec2 q = mat2(c,n,-n,c)*(p-nozzle)/craft.z;

    // Exhaust trail behind the rocket
    float down = -q.y;
    if (down > 0. && smoke > .05 && gone < .3) {
        float width = .10+.13*sqrt(down)+.10*down;
        float curl = fbm(vec2(q.x*4.2,q.y*2.4+time*5.5)+noise(vec2(q.x*3.,q.y*2.+time*3.))*1.3);
        float dense = smoothstep(.25,.95,(1.-abs(q.x)/width)+(curl-.5)*1.5)*exp(-down*mix(.35,1.1,high));
        dense *= smoothstep(.02,.34,down)*(1.-high*.62)*smoothstep(.05,.4,smoke)*smoothstep(pad-.05,pad+.03,p.y);
        vec3 trail = mix(vec3(.10,.11,.155),vec3(1.25,.52,.20),exp(-down*1.25)*power)*(.55+curl);
        color = mix(color,trail,dense*.85*(1.-gone*3.3));
    }

    float shown = 1.-clear;
    vec4 result = vec4(color*shown,shown);

    // Flames, then the rocket itself
    vec3 fire = vec3(0.);
    if (down > -.02 && down < 4.) {
        float churn = .62+.75*fbm(vec2(q.x*17.,q.y*6.5+time*16.));
        float wobble = (noise(vec2(q.x*9.,q.y*6.+time*13.))-.5)*(.012+down*.13);
        fire = plume(q,.036,power,wobble,churn);
        fire += plume(q+vec2(.107,0.),.021,power*.85,wobble,churn);
        fire += plume(q-vec2(.107,0.),.021,power*.85,wobble,churn);
        // The pad stops the flame until the rocket is clear of it.
        fire *= smoothstep(pad-.045,pad+.02,p.y);
    }
    vec4 body = rocket(q,1.2/(size.y*craft.z));
    float solid = body.a*smoothstep(1.,.93,gone);
    result.rgb = mix(result.rgb+fire*smoothstep(1.,.9,gone),body.rgb,solid);
    result.a = mix(result.a,1.,solid);

    // A line of embers along the way to the black hole
    if (gone > 0.) {
        float ember = 0.;
        for (int i=0; i<22; i++) {
            float back = float(i)/22.;
            float u = gone-back*.42;
            if (u < 0.) break;
            vec2 at = mix(mix(from,via,u),mix(via,goal,u),u);
            float thick = mix(.013,.007,u);
            vec2 d = p-at;
            ember += exp(-dot(d,d)/(thick*thick))*(1.-back)*(1.-back);
        }
        result.rgb += ember*vec3(1.1,.50,.18)*.42*smoothstep(1.,.92,gone);
        vec2 d = p-goal;
        result.rgb += glint*(exp(-dot(d,d)*9000.)*vec3(2.4,1.7,1.)+exp(-abs(d.y)*260.)*exp(-abs(d.x)*15.)*vec3(1.2,.62,.26));
    }

    // Film-like roll-off keeps the brightest parts from clipping, and a touch
    // of grain keeps the dark sky from banding.
    result.rgb = 1.-exp(-result.rgb*1.25);
    result.rgb += (hash(gl_FragCoord.xy+time)-.5)/255.;
    float light = max(result.r,max(result.g,result.b));
    gl_FragColor = vec4(result.rgb,clamp(max(result.a,light),0.,1.));
}`;
