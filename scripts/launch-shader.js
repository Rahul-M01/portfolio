// One sample of one pixel of the launch. The renderer averages many of
// these per frame, which gives soft light, motion blur and clean edges.
module.exports = `#version 300 es
precision highp float;
precision highp sampler3D;
uniform vec2 size;
uniform sampler3D grain;
uniform float seed, time, burn, craft, vac, lens, spin, starry;
uniform vec3 eye, aim, tilt;
out vec4 result;

const float R = 3000., H = 24.;
const vec3 SUN = normalize(vec3(.86,-.27,-.46));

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
    vec3 c = vec3(1.50,.52,.12)*exp(-x*4.6)*s*mix(.80,.30,space);
    c += vec3(.55,.17,.15)*exp(-x*2.5)*s*mix(.26,.10,space);
    c += mix(vec3(.05,.115,.27),vec3(.12,.34,.95),space)*exp(-x*.95)*mix(.55,1.1,side)*mix(.44,.62,space);
    c += vec3(1.,.50,.17)*exp(-x*2.6)*s*s*.60*space;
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
    // Measured from the centre of the planet, so the glow follows its edge.
    vec3 out1 = o+vec3(0,R,0);
    float h = length(out1)-R, dip = acos(R/(R+h));
    float above = asin(clamp(dot(d,out1)/(R+h),-1.,1.))+dip;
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
    if (fine) {
        float cover = smoothstep(.44,.74,fbm(p*.00115+fbm(p*.0006)*.35)+.16*fbm(p*.006)-.05);
        vec3 sea = vec3(.005,.010,.022)+vec3(.05,.10,.2)*lit;
        vec3 top = vec3(.014,.021,.040)+vec3(1.,.55,.28)*lit*.30;
        c = mix(sea,top,cover);
    }
    // Air near the edge: a soft blue with a thin line of gold where day begins.
    float edge = max(-above/dip,0.);
    float side = .5+.5*dot(normalize(d.xz+1e-4),normalize(SUN.xz));
    c += vec3(.022,.052,.125)*exp(-edge*11.)*mix(.25,1.,side*side);
    c += vec3(1.,.50,.17)*(.62*exp(-edge*60.)+.09*exp(-edge*16.))*pow(side,7.);
    return c;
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

// ---- Light -----------------------------------------------------------
vec3 fire() { return vec3(1.,.43,.12)*burn; }
float ggx(vec3 n, vec3 v, vec3 l, float a) {
    vec3 h = normalize(v+l);
    float k = max(dot(n,h),0.), q = k*k*(a*a-1.)+1.;
    return a*a/(3.14159*q*q)*.25/max(.12,max(dot(n,l),dot(n,v)));
}
vec3 sunlight(vec3 p, vec3 n, vec3 v, vec3 albedo, float rough, float gloss) {
    float up1 = smoothstep(18.,120.,p.y);
    vec3 l = normalize(SUN+vec3(0,.25,0));
    return vec3(1.,.78,.54)*7.*up1*max(dot(n,l),0.)*(albedo+gloss*ggx(n,v,l,rough));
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

vec3 around(vec3 o, vec3 d) {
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
    vec3 fill = vec3(.085,.105,.155)*smoothstep(30.,200.,world.y)*(.6-.4*wn.y);
    vec3 c = (around(world,b)+fill)*albedo*(1.-metal)*open;
    c += around(world,r)*spec;
    vec3 matte = albedo*(1.-metal)/3.14159*2.2;
    c += sunlight(world,wn,v,matte,rough,mix(.05,.9,metal)*gloss);
    c += flames(world,wn,albedo*(1.-metal*.4))*smoothstep(-.4,1.5,1.6-y*.04);
    if (part == 3.) c += vec3(3.4,1.5,.5)*burn*smoothstep(.7,.0,y);
    return c;
}

// ---- Exhaust ----------------------------------------------------------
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
        float flick = .88+.24*texture(grain,vec3(p.x*.22,p.y*.05+time*3.1,p.z*.22)).r;
        float shocks = 1.+.9*(1.-vac)*pow(.5+.5*cos(l*3.1+.4),4.)*exp(-l*.22);
        float core = exp(-pow(r/w,2.)*2.4)*exp(-l/6.4)*flick*shocks*smoothstep(reach,reach*.35,l);
        c += (vec3(1.,.38,.10)*4.2+vec3(1.,.80,.52)*7.*exp(-pow(r/w,2.)*6.)*exp(-l*.24))*core*step1*burn;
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
    c += exhaust(q,qd,far);
    result = vec4(min(c,vec3(60.)),1.);
}`;
