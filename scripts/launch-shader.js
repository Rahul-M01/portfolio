// One sample of one pixel of the launch. The renderer averages many of
// these per frame, which gives soft light, motion blur and clean edges.
module.exports = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform vec2 size;
uniform sampler3D grain;
uniform float seed, time, burn, craft, vac, age, lens, veil, spin, night, starry;
uniform vec3 eye, aim, tilt;
out vec4 result;

const float R = 3000., H = 24.;
const vec3 SUN = normalize(vec3(.86,.05,-.46));
const float CLOUD = 40.;

float state;
float rnd() {
    state = fract(state*1.61803399+.7548776662);
    vec3 p = fract(vec3(gl_FragCoord.xy,state*917.)*vec3(.1031,.1030,.0973));
    p += dot(p,p.yzx+33.33);
    return fract((p.x+p.y)*p.z);
}
vec3 ball() {
    float z = rnd()*2.-1., a = rnd()*6.2831853;
    return vec3(sqrt(1.-z*z)*vec2(cos(a),sin(a)),z);
}
float fbm(vec3 p) {
    return texture(grain,p).r*.53+texture(grain,p*2.03+.17).r*.27+texture(grain,p*4.11+.43).r*.135+texture(grain,p*8.3+.71).r*.065;
}
float hash(vec3 p) {
    p = fract(p*vec3(.1031,.1030,.0973));
    p += dot(p,p.yxz+33.33);
    return fract((p.x+p.y)*p.z);
}

// ---- Sky and planet -------------------------------------------------
vec3 air(vec3 d, float h, float above) {
    float reach = H/sqrt(2.*R*h+4000.)*.62+.20*exp(-h/(H*2.2));
    float x = max(above,0.)/reach;
    float side = .5+.5*dot(normalize(d.xz+1e-4),normalize(SUN.xz));
    float s = mix(.16,1.,side*side*side);
    float space = smoothstep(60.,420.,h);
    vec3 c = vec3(1.50,.52,.12)*exp(-x*4.6)*s*mix(.80,1.15,space);
    c += vec3(.55,.17,.15)*exp(-x*2.5)*s*mix(.26,.45,space);
    c += mix(vec3(.05,.115,.27),vec3(.12,.34,.95),space)*exp(-x*.95)*mix(.55,1.1,side)*mix(.44,1.25,space);
    return c+vec3(.0035,.008,.024)*exp(-h/(H*3.));
}
vec3 stars(vec3 d) {
    vec3 c = vec3(0.);
    for (int i=0;i<2;i++) {
        float scale = i==0 ? 90. : 190.;
        vec3 q = d*scale, cell = floor(q);
        float n = hash(cell+float(i)*31.);
        if (n < (i==0 ? .985 : .975)) continue;
        vec3 at = cell+.5+(vec3(hash(cell+1.7),hash(cell+5.1),hash(cell+9.3))-.5)*.5;
        float away = length(q-at);
        float bright = pow(hash(cell+3.3),6.)*4.+.25;
        c += mix(vec3(.75,.86,1.),vec3(1.,.86,.7),hash(cell+7.))*bright*smoothstep(i==0 ? .10 : .16,0.,away);
    }
    return c;
}
float below(vec3 o, vec3 d) {
    vec3 c = o+vec3(0,R,0);
    float b = dot(c,d), q = dot(c,c)-R*R, k = b*b-q;
    return k<0. || b>0. ? -1. : -b-sqrt(k);
}
vec3 surroundings(vec3 o, vec3 d, bool fine) {
    float h = max(o.y,.02), dip = acos(R/(R+h));
    float above = asin(clamp(d.y,-1.,1.))+dip;
    vec3 sky = air(d,h,above);
    float t = below(o,d);
    if (t < 0.) {
        if (fine) sky += stars(d)*starry*(.30+.70*smoothstep(10.,160.,h))*(1.-smoothstep(.02,.5,sky.r+sky.b*.4));
        return sky;
    }
    vec3 p = o+d*t;
    vec3 up = normalize(p+vec3(0,R,0));
    float lit = smoothstep(-.12,.16,dot(up,SUN));
    vec3 c = vec3(.007,.009,.014);
    float high = smoothstep(12.,120.,h);
    if (fine && high > 0.) {
        float swirl = fbm(p*.00115+fbm(p*.0006)*.35);
        float cover = smoothstep(.47,.68,swirl+.10*fbm(p*.006));
        vec3 sea = vec3(.006,.013,.03)+vec3(.05,.10,.2)*lit;
        vec3 top = vec3(.022,.032,.060)+vec3(1.,.50,.26)*lit*.50;
        float town = smoothstep(.60,.75,fbm(p*.0033+4.))*smoothstep(.53,.70,texture(grain,p*.045).r);
        c = mix(c,mix(sea,top,cover)+vec3(1.,.55,.18)*town*(1.-cover)*(1.-lit)*.55,high);
    }
    vec3 rim = air(vec3(d.x,0.,d.z),h,0.);
    float haze = mix(1.-exp(-t/420.),smoothstep(.10,.0,-above/ (dip+.02))*.8,high);
    return mix(c,rim*mix(.30,.42,high),haze*mix(.9,.8,high));
}

// ---- The rocket ------------------------------------------------------
mat3 stand;
float outline(float y) {
    if (y < 9.) return .5+.045*smoothstep(1.35,.55,y);
    // A rounded nose: a long curve that closes to a small dome.
    float x = (y-9.)/3.;
    return .5*sqrt(max(1.-pow(x,2.25),0.))*(1.-.10*x);
}
float bell(vec3 p, vec2 at) {
    float r = mix(.155,.075,smoothstep(0.,.62,p.y));
    return max(length(p.xz-at)-r,max(-p.y,p.y-.66));
}
vec2 near(vec2 a, vec2 b) { return a.x < b.x ? a : b; }
// Distance and which part: 1 body, 2 fins, 3 engines, 4 conduit.
vec2 rocket(vec3 p) {
    float r = length(p.xz);
    float d = max((r-outline(clamp(p.y,.5,12.)))*(p.y > 11.2 ? .5 : .9),max(.5-p.y,p.y-12.));
    vec2 best = vec2(d,1.);
    vec2 f = abs(p.xz);
    float c = max(f.x,f.y), s = min(f.x,f.y);
    float out1 = (c-.45)/.60;
    float lead = mix(2.35,1.05,out1), trail = mix(.62,.34,out1);
    float blade = max(max(s-mix(.030,.010,clamp(out1,0.,1.)),(p.y-lead)*.42),max((trail-p.y)*.86,max(c-1.0,.3-c)));
    best = near(best,vec2(blade,2.));
    float bells = bell(p,vec2(0));
    for (int i=0;i<6;i++) {
        float a = float(i)*1.0471976+.52;
        bells = min(bells,bell(p,vec2(cos(a),sin(a))*.33));
    }
    best = near(best,vec2(bells*.9,3.));
    vec3 q = p; q.xz = mat2(.7071,.7071,-.7071,.7071)*q.xz;
    best = near(best,vec2(max(max(abs(q.x)-.045,q.z-.552),max(max(.4-q.z,1.1-p.y),p.y-8.4)),4.));
    return best;
}
vec3 rocketNormal(vec3 p) {
    vec2 e = vec2(.0016,-.0016);
    return normalize(e.xyy*rocket(p+e.xyy).x+e.yyx*rocket(p+e.yyx).x+e.yxy*rocket(p+e.yxy).x+e.xxx*rocket(p+e.xxx).x);
}
float hitRocket(vec3 o, vec3 d, float far) {
    // Stay inside a box around it.
    vec3 lo = vec3(-1.05,-.05,-1.05), hi = vec3(1.05,12.05,1.05), inv = 1./d;
    vec3 a = (lo-o)*inv, b = (hi-o)*inv, n = min(a,b), x = max(a,b);
    float t = max(max(n.x,n.y),max(n.z,0.)), end = min(min(x.x,min(x.y,x.z)),far);
    for (int i=0;i<110 && t<end;i++) {
        float g = rocket(o+d*t).x;
        if (g < .0007) return t;
        t += g;
    }
    return -1.;
}

// ---- The tower -------------------------------------------------------
float tower(vec3 p) {
    p -= vec3(-3.3,0.,-1.7);
    float top = 12.6;
    vec2 q = abs(p.xz)-.5;
    float legs = max(length(q)-.045,p.y-top);
    float m = mod(p.y,1.05)-.525;
    vec2 b = abs(p.xz);
    float face = min(length(vec2(b.x-.5,m)),length(vec2(b.y-.5,m)));
    float rails = max(face-.024,max(max(b.x,b.y)-.52,p.y-top));
    float k = (mod(p.y,2.1) < 1.05 ? 1. : -1.)*m*.95;
    float cross1 = min(length(vec2(b.x-.5,(p.z-k)*.72)),length(vec2(b.y-.5,(p.x-k)*.72)));
    float braces = max(cross1-.018,max(max(b.x,b.y)-.52,p.y-top));
    float mast = max(length(p.xz)-.03,abs(p.y-14.2)-1.6);
    vec3 w = p-vec3(1.15,9.1,.2);
    float arm = max(max(abs(abs(w.y)-.14)-.022,abs(abs(w.z)-.14)-.022),abs(w.x)-.95);
    vec3 v = p-vec3(1.0,5.0,.2);
    arm = min(arm,max(max(abs(abs(v.y)-.12)-.02,abs(abs(v.z)-.12)-.02),abs(v.x)-.75));
    // The mount the rocket stands on.
    vec3 g = p+vec3(-3.3,0.,-1.7);
    float table = max(abs(g.y-1.12)-.13,max(length(g.xz)-1.5,.62-length(g.xz)));
    vec2 k2 = abs(g.xz)-.98;
    table = min(table,max(max(abs(k2.x),abs(k2.y))-.12,g.y-1.1));
    return min(min(min(min(legs,rails),min(braces,mast)),arm),table);
}
float hitTower(vec3 o, vec3 d, float far) {
    vec3 lo = vec3(-4.,0.,-2.4), hi = vec3(1.55,15.9,1.55), inv = 1./d;
    vec3 a = (lo-o)*inv, b = (hi-o)*inv, n = min(a,b), x = max(a,b);
    float t = max(max(n.x,n.y),max(n.z,0.)), end = min(min(x.x,min(x.y,x.z)),far);
    for (int i=0;i<120 && t<end;i++) {
        float g = tower(o+d*t);
        if (g < .002) return t;
        t += max(g*.85,.0015);
    }
    return -1.;
}

// ---- Light -----------------------------------------------------------
vec3 fire() { return vec3(1.,.43,.12)*burn; }
float ggx(vec3 n, vec3 v, vec3 l, float a) {
    vec3 h = normalize(v+l);
    float k = max(dot(n,h),0.), q = k*k*(a*a-1.)+1.;
    return a*a/(3.14159*q*q)*.25/max(.12,max(dot(n,l),dot(n,v)));
}
vec3 lamps(vec3 p, vec3 n, vec3 v, vec3 albedo, float rough, float gloss) {
    vec3 c = vec3(0.);
    for (int i=0;i<3;i++) {
        vec3 at = i==0 ? vec3(-12.,.4,6.) : i==1 ? vec3(9.,.4,12.) : vec3(9.,.4,-7.);
        vec3 tint = i==0 ? vec3(1.,.90,.76)*150. : i==1 ? vec3(.72,.86,1.)*9. : vec3(1.,.66,.38)*150.;
        vec3 l = at-p; float far = dot(l,l); l /= sqrt(far);
        float k = max(dot(n,l),0.)/(far+4.);
        c += tint*k*(albedo+gloss*ggx(n,v,l,rough));
    }
    return c*night;
}
vec3 sunlight(vec3 p, vec3 n, vec3 v, vec3 albedo, float rough, float gloss) {
    float up1 = smoothstep(18.,120.,p.y);
    vec3 l = SUN;
    return vec3(1.,.68,.42)*3.0*up1*max(dot(n,l),0.)*(albedo+gloss*ggx(n,v,l,rough));
}
vec3 flames(vec3 p, vec3 n, vec3 albedo) {
    vec3 c = vec3(0.);
    vec3 base = vec3(0,craft,0);
    for (int i=0;i<3;i++) {
        vec3 at = base-stand[1]*(i==0 ? 1.2 : i==1 ? 3.4 : 6.5);
        at.y = max(at.y,.5);
        vec3 l = at-p; float far = dot(l,l);
        c += max(dot(n,l/sqrt(far))*.8+.2,0.)/(far+1.4);
    }
    return fire()*c*albedo*9.5;
}

vec3 ground(vec3 p, vec3 v);
vec3 around(vec3 o, vec3 d) {
    if (d.y < 0. && craft < 60.) {
        vec3 p = o-d*(o.y/d.y);
        float r = length(p.xz);
        float pool = exp(-r*r*.012);
        vec3 c = vec3(.012,.013,.018)+vec3(.10,.09,.075)*pool*night;
        return c+fire()*.9*exp(-r*.16)*smoothstep(26.,0.,craft)+fire()*.20*exp(-r*.05);
    }
    return surroundings(o,d,false);
}

vec3 shadeRocket(vec3 q, vec3 n, float part, vec3 world, vec3 d) {
    vec3 wn = stand*n, v = -d;
    float y = q.y, a = atan(q.z,q.x);
    vec3 albedo = vec3(.80,.81,.83);
    float rough = .20, gloss = 1., metal = 0.;
    if (part == 1. || part == 4.) {
        float seam = min(min(abs(y-2.6),abs(y-4.2)),min(abs(y-7.4),abs(y-9.)));
        float weld = abs(fract(a*1.2732395+.5)-.5)/1.2732395*.5;
        albedo *= mix(.42,1.,smoothstep(.004,.014,seam));
        if (y < 9.) albedo *= mix(.80,1.,smoothstep(.003,.010,weld));
        albedo *= .95+.09*fbm(vec3(a*.3,y*.16,.5));
        if (y > 5.85 && y < 6.45) { albedo = vec3(.018,.019,.022)*(1.+.6*step(.5,fract(y*22.+a*3.))); rough = .30; }
        float ring = min(abs(y-5.85),abs(y-6.45));
        if (ring < .026 || abs(y-9.) < .018) { albedo = vec3(1.,.70,.33); metal = 1.; rough = .20; }
        if (y < 1.05) { albedo = vec3(.030,.031,.036); rough = .32; }
        if (abs(y-1.05) < .03) { albedo = vec3(1.,.70,.33); metal = 1.; }
    } else if (part == 2.) {
        albedo = vec3(.032,.034,.040); rough = .27;
    } else {
        albedo = vec3(.36,.33,.31); metal = 1.; rough = .30;
    }
    float open = 1.;
    vec3 r = normalize(reflect(d,wn)+ball()*rough*rough*1.5);
    if (dot(r,wn) < 0.) r = reflect(r,wn);
    vec3 b = normalize(wn+ball()*.72);
    if (hitRocket(q+n*.01,transpose(stand)*b,2.5) > 0.) open = .12;
    float facing = pow(1.-max(dot(wn,v),0.),5.);
    vec3 f0 = mix(vec3(.045),albedo,metal);
    vec3 spec = f0+(1.-f0)*facing;
    vec3 fill = vec3(.030,.044,.085)*smoothstep(30.,200.,world.y)*(.6-.4*wn.y);
    vec3 c = (around(world,b)+fill)*albedo*(1.-metal)*open;
    c += around(world,r)*spec;
    vec3 matte = albedo*(1.-metal)/3.14159*2.2;
    c += lamps(world,wn,v,matte,rough,mix(.05,.9,metal)*gloss);
    c += sunlight(world,wn,v,matte,rough,mix(.05,.9,metal)*gloss);
    c += flames(world,wn,albedo*(1.-metal*.4))*smoothstep(-.4,1.5,1.6-y*.04);
    if (part == 3.) c += vec3(3.4,1.5,.5)*burn*smoothstep(.7,.0,y);
    return c;
}

vec3 ground(vec3 p, vec3 d) {
    float r = length(p.xz);
    float rough = fbm(vec3(p.xz*.09,.3));
    vec3 albedo = mix(vec3(.10,.10,.105),vec3(.045,.042,.040),smoothstep(6.8,7.3,r+rough*.8))*(.7+.6*rough);
    if (abs(r-6.2) < .05 || abs(r-3.4) < .025) albedo = vec3(.50,.36,.14);
    vec3 n = vec3(0,1,0);
    vec3 c = surroundings(vec3(0,.5,0),normalize(ball()*.95+n),false)*albedo*.8;
    c += lamps(p,n,-d,albedo/3.14159*2.,.5,.0);
    c += flames(p,n,albedo)*1.2;
    // Damp concrete picks up a blurred reflection of the rocket.
    float wet = smoothstep(.35,.62,fbm(vec3(p.xz*.035,.8)))*.75+.25;
    vec3 rd = normalize(reflect(d,normalize(n+ball()*mix(.10,.02,wet)*vec3(1,.2,1))));
    float glint = (.04+.96*pow(1.-max(-d.y,0.),5.))*wet*smoothstep(40.,8.,r);
    vec3 q = transpose(stand)*(p-vec3(0,craft,0)), qd = transpose(stand)*rd;
    float t = hitRocket(q,qd,80.);
    vec3 m;
    if (t > 0.) {
        vec3 at = q+qd*t; vec2 g = rocket(at);
        m = shadeRocket(at,rocketNormal(at),g.y,p+rd*t,rd);
    } else m = surroundings(vec3(0,1.,0),rd,false);
    c += min(m,vec3(3.))*glint;
    float away = length(p-eye);
    return mix(c,air(vec3(d.x,0.,d.z),1.,.02)*.42,1.-exp(-max(away-34.,0.)/110.));
}

// ---- Smoke, clouds and exhaust ---------------------------------------
float smoke(vec3 p) {
    if (age <= 0.) return 0.;
    float r = length(p.xz), wide = 1.4+15.*(1.-exp(-age*1.25)), tall = 1.0+4.6*(1.-exp(-age*1.35));
    vec3 out1 = vec3(p.x,0.,p.z)/max(r,.4);
    float n = fbm(p*.052-out1*age*.13+vec3(0,-age*.06,0)+.1);
    float big = texture(grain,p*.021-out1*age*.05).r;
    float rim = tall*(.13+.98*smoothstep(.06,.80,r/wide))*(.55+.95*big);
    float f = min(1.-r/wide,1.)*1.8;
    float roll = min(f,1.-p.y/rim);
    float d = clamp(roll*1.7+(n-.50)*3.4,0.,1.)*smoothstep(-.1,.3,1.-r/wide)*smoothstep(0.,.3,age);
    // The column left under the climbing rocket.
    if (craft > .5) {
        float down = craft-p.y;
        float w = .5+1.5*(1.-exp(-down*.10))+.05*down;
        float s = 1.-r/w;
        d = max(d,clamp(s*1.6+(n-.52)*2.8,0.,1.)*smoothstep(1.2,5.,down)*smoothstep(46.,20.,craft)*.85);
    }
    return d;
}
vec4 smokeMarch(vec3 o, vec3 d, float far) {
    if (age <= 0. || craft > 70.) return vec4(0,0,0,1);
    float high = max(7.5,min(craft,30.)+.5);
    vec3 lo = vec3(-17,0,-17), hi = vec3(17,high,17), inv = 1./d;
    vec3 a = (lo-o)*inv, b = (hi-o)*inv, n = min(a,b), x = max(a,b);
    float t = max(max(n.x,n.y),max(n.z,0.)), end = min(min(x.x,min(x.y,x.z)),far);
    if (t >= end) return vec4(0,0,0,1);
    float step1 = (end-t)/52.; t += step1*rnd();
    float through = 1.; vec3 c = vec3(0.);
    vec3 heart = vec3(0,max(craft-1.,.7),0);
    for (int i=0;i<52;i++) {
        vec3 p = o+d*t;
        float k = smoke(p);
        if (k > .01) {
            float sigma = k*3.1;
            vec3 l = heart-p; float away = length(l); l /= away;
            float block = smoke(p+l*.7)*.8+smoke(p+l*1.7)*1.1;
            float cover = smoke(p+vec3(.3,.9,.2))*1.1;
            vec3 glow = mix(vec3(1.,.30,.07),vec3(1.,.55,.22),exp(-away*.22))*burn*(46./(away*away+5.)+1.15*exp(-away*.13))*exp(-block*1.05);
            vec3 cool = vec3(.020,.028,.052)*exp(-cover*1.2)+vec3(.34,.13,.06)*.24*exp(-cover*1.8);
            cool += vec3(.26,.24,.20)*night*exp(-cover*1.5)*.14;
            float take = 1.-exp(-sigma*step1);
            c += through*take*(glow+cool); through *= 1.-take;
            if (through < .01) break;
        }
        t += step1;
    }
    return vec4(c,through);
}
vec4 clouds(vec3 o, vec3 d, float far) {
    if (o.y > 190.) return vec4(0,0,0,1);
    float lo = CLOUD-9., hi = CLOUD+9.;
    float a = (lo-o.y)/d.y, b = (hi-o.y)/d.y;
    float t = max(min(a,b),0.), end = min(max(a,b),min(far,420.));
    if (abs(d.y) < 1e-4 || t >= end) return vec4(0,0,0,1);
    float step1 = (end-t)/26.; t += step1*rnd();
    float through = 1.; vec3 c = vec3(0.);
    vec3 heart = vec3(0,craft-2.,0);
    for (int i=0;i<26;i++) {
        vec3 p = o+d*t;
        float s = 1.-abs(p.y-CLOUD)/9.;
        float n = fbm(p*vec3(.0085,.013,.0085)+.31);
        float k = clamp(s*.9+(n-.60)*4.2,0.,1.);
        k *= mix(smoothstep(.35,.95,k)*.75,1.,smoothstep(1.,14.,o.y))*smoothstep(420.,250.,t);
        float hole = smoothstep(.8,3.2,length(p.xz)+.4);
        k *= mix(1.,hole,step(p.y,craft));
        if (k > .01) {
            float cover = clamp((1.-abs(p.y+2.5-CLOUD)/9.)*.9+(fbm((p+vec3(2.5,2.5,-1.4))*vec3(.0085,.013,.0085)+.31)-.60)*4.2,0.,1.);
            float away = length(p-heart);
            vec3 lit = vec3(.018,.028,.062)+vec3(1.05,.42,.20)*.34*exp(-cover*2.4)*smoothstep(CLOUD-9.,CLOUD+6.,p.y);
            lit += fire()*(20./(away*away+16.));
            float take = (1.-exp(-k*.11*step1))*smoothstep(0.,9.,t);
            c += through*take*lit; through *= 1.-take;
        }
        t += step1;
    }
    return vec4(c,through);
}
vec3 exhaust(vec3 o, vec3 d, float far) {
    if (burn <= 0.) return vec3(0.);
    // Work in the rocket's frame, looking at the space behind the engines.
    float reach = mix(12.,78.,vac), broad = mix(2.4,34.,vac);
    vec3 lo = vec3(-broad,-reach,-broad), hi = vec3(broad,.05,broad), inv = 1./d;
    vec3 a = (lo-o)*inv, b = (hi-o)*inv, n = min(a,b), x = max(a,b);
    float t = max(max(n.x,n.y),max(n.z,0.)), end = min(min(x.x,min(x.y,x.z)),far);
    if (t >= end) return vec3(0.);
    float step1 = (end-t)/64.; t += step1*rnd();
    vec3 c = vec3(0.);
    for (int i=0;i<64;i++) {
        vec3 p = o+d*t; t += step1;
        float l = max(-p.y,0.), r = length(p.xz), ang = atan(p.z,p.x);
        // The hot core, with standing shocks close to the ground.
        float w = .40+.028*l+.10*vac*l;
        float flick = .74+.52*texture(grain,vec3(p.x*.22,p.y*.05+time*3.1,p.z*.22)).r;
        float shocks = 1.+.9*(1.-vac)*pow(.5+.5*cos(l*3.1+.4),4.)*exp(-l*.22);
        float core = exp(-pow(r/w,2.)*2.4)*exp(-l/mix(5.6,5.2,vac))*flick*shocks;
        c += (vec3(1.,.38,.10)*4.2+vec3(1.,.80,.52)*7.*exp(-pow(r/w,2.)*6.)*exp(-l*.24))*core*step1*burn;
        if (vac > .01) {
            // With no air to hold it in, the exhaust opens into a bell.
            float bell1 = .5+2.55*pow(l,.66);
            float e = r/bell1;
            float shell = exp(-pow((e-.86)/.13,2.))*.75+exp(-e*e*2.8)*.42;
            float strands = texture(grain,vec3(cos(ang)*.5,sin(ang)*.5,l*.006-time*.22)).r;
            strands = .28+1.5*smoothstep(.40,.72,strands*.65+.35*texture(grain,vec3(cos(ang)*1.7,sin(ang)*1.7,l*.012-time*.5)).r);
            float fade = exp(-l*.034)/(1.+l*.10);
            vec3 tone = mix(vec3(1.,.62,.24),vec3(1.,.40,.12),smoothstep(0.,30.,l));
            tone = mix(tone,vec3(.32,.40,.95),smoothstep(.72,1.12,e)*.55*exp(-l*.03));
            c += tone*shell*strands*fade*vac*veil*step1*.115;
        }
    }
    return c;
}

void main() {
    state = seed;
    vec2 at = gl_FragCoord.xy+vec2(rnd(),rnd())-.5;
    vec2 uv = (at*2.-size)/size.y;
    vec3 f = normalize(aim-eye), side = normalize(cross(f,vec3(0,1,0))), top = cross(side,f);
    vec3 d = normalize(f+(side*uv.x+top*uv.y)*lens);
    // The rocket's axes: lean first, then a slow roll about its length.
    vec3 u = normalize(tilt), x = normalize(cross(vec3(0,0,1),u)), z = cross(x,u)*-1.;
    float cs = cos(spin), sn = sin(spin);
    stand = mat3(x*cs+z*sn,u,z*cs-x*sn);
    vec3 base = vec3(0,craft,0);
    vec3 q = transpose(stand)*(eye-base), qd = transpose(stand)*d;

    float far = 1e5; vec3 c;
    float t = hitRocket(q,qd,far);
    if (t > 0.) {
        vec3 p = q+qd*t; vec2 g = rocket(p);
        c = shadeRocket(p,rocketNormal(p),g.y,eye+d*t,d); far = t;
    } else c = surroundings(eye,d,true);
    if (craft < 60.) {
        float k = hitTower(eye,d,far);
        if (k > 0.) {
            vec3 p = eye+d*k; vec2 e = vec2(.004,0);
            vec3 n = normalize(vec3(tower(p+e.xyy)-tower(p-e.xyy),tower(p+e.yxy)-tower(p-e.yxy),tower(p+e.yyx)-tower(p-e.yyx))+1e-5);
            vec3 paint = vec3(.16,.16,.18);
            c = around(p,normalize(n+ball()*.99))*paint+lamps(p,n,-d,paint*.75,.4,.02)+flames(p,n,paint)*.75;
            far = k;
        }
        float g = eye.y > 0. && d.y < 0. ? -eye.y/d.y : -1.;
        if (g > 0. && g < 260. && g < far) { c = mix(ground(eye+d*g,d),c,smoothstep(60.,250.,g)*step(1e4,far)); far = g; }
        // A lamp on top of the tower.
        vec3 l = vec3(-3.3,15.85,-1.7)-eye; float along1 = dot(l,d);
        if (along1 < far+.2) c += vec3(1.,.10,.05)*.0045/(dot(l,l)-along1*along1+.0028)*(.55+.45*sin(time*5.));
    }
    vec4 s = smokeMarch(eye,d,far);
    c = c*s.a+s.rgb;
    c += exhaust(q,qd,far)*mix(s.a,1.,.05);
    vec4 k = clouds(eye,d,far);
    c = c*k.a+k.rgb;
    result = vec4(min(c,vec3(60.)),1.);
}`;
