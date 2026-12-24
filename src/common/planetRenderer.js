/* global globalThis */
import { link, whenLinked } from './shader';

// Each quad covers one sphere and its atmosphere. Project the surface normal
// back onto the equirectangular map so the markings turn with the globe.
const vertex = `
attribute vec2 corner;
uniform vec2 centre;
uniform vec2 scale;
uniform float reach;
varying vec2 point;
void main() {
    point = corner * reach;
    gl_Position = vec4(centre + scale * point, 0., 1.);
}`;

const fragment = `
precision highp float;
varying vec2 point;
uniform sampler2D surface;
uniform sampler2D clouds;
uniform sampler2D nights;
uniform vec3 light;
uniform vec3 air;
uniform float spin;
uniform float tilt;
uniform float pixels;
uniform float time;
uniform int kind;

vec2 rotate(vec2 p, float angle) {
    return mat2(cos(angle), sin(angle), -sin(angle), cos(angle)) * p;
}
vec2 project(vec3 n) {
    return vec2(0.5 + atan(n.x, n.z) / 6.2831853 + spin,
                0.5 - asin(clamp(n.y, -1., 1.)) / 3.14159265);
}
float ringDust(float r) {
    float band = smoothstep(1.21, 1.53, r) * (1. - smoothstep(2.18, 2.26, r));
    band *= 1. - .8 * smoothstep(1.87,1.91,r) * (1.-smoothstep(1.96,1.98,r));
    float fine = smoothstep(40.,130.,pixels);
    return band * (.79 + .09*sin(62.*r) + fine*(.07*sin(203.*r) + .06*sin(r*391.)));
}
void main() {
    vec2 p = rotate(point, -tilt);
    vec3 sun = vec3(rotate(light.xy, -tilt), light.z);
    float r = length(p);
    float edge = 1. / pixels;
    float z = sqrt(max(0., 1.-r*r));
    vec3 n = normalize(vec3(p,z));
    vec2 uv = project(n);
    float diffuse = dot(n,sun);
    float lit = smoothstep(-.16,.7,diffuse);
    float rim = pow(1.-z, 3.);
    vec3 color = texture2D(surface,uv).rgb;
    float alpha = 1.-smoothstep(1.-edge,1.+edge,r);

    if (kind == 0) {
        // Differential rotation shears the granulation at different latitudes.
        vec2 flow = vec2(.004*time*(1.-n.y*n.y),0.);
        vec2 drift = texture2D(surface,uv*1.9+flow).rg - vec2(.7,.4);
        float granule = texture2D(surface,uv*2.2 + flow + drift*.036).g;
        float heat = color.g*.74 + granule*.43;
        float limb = 1.-smoothstep(.72,1.,r);
        vec3 gold = vec3(1.13,.27+.83*heat,.04+heat*heat*.63);
        color = gold * (.84+limb*.19) + vec3(.3,.22,.07)*exp(-abs(r-.987)*120.);
        if (r < 1.-edge) {
            gl_FragColor = vec4(color,1.);
            return;
        }
        float angle = atan(p.y,p.x);
        float d = max(0., r-1.);
        float wave = angle + .014*sin(9.*angle-time*.55) + .19*d;
        float filaments = texture2D(surface,vec2(wave*.95493, d*.76-time*.033)).g;
        float jet = .5+.25*sin(13.*wave+time*.53)+.25*sin(23.*wave-time*.29);
        float edgeFire = exp(-d*(10.+12.*filaments-9.*jet));
        float rays = exp(-d*4.4) * pow(filaments,2.) * (.5+jet);
        // Curved prominences follow the limb and slowly rise and fall.
        vec2 loop = vec2(fract(angle*1.432395 + .032*time)-.5, d*3.8);
        float arch = exp(-abs(length(loop)-.35)*46.) * jet * edgeFire;
        vec3 fire = vec3(1.,.51,.13)*edgeFire + vec3(1.,.24,.033)*(rays+1.4*arch+.28*exp(-d*3.6));
        gl_FragColor = vec4(mix(fire,color,alpha),max(alpha,min(1.,fire.r)));
        return;
    }

    if (kind == 3) {
        float cloud = texture2D(clouds, uv+vec2(time*.0008,0.)).r;
        color = mix(color*vec3(.92,1.13,1.34),vec3(1.),cloud*.95);
    }
    color *= .065 + 1.14*pow(max(0.,diffuse),.62);
    color += vec3(.055,.027,.006) * lit;
    color += vec3(.026,.041,.08) * (1.-lit) * pow(1.-z,1.6);
    if (kind == 3) color += texture2D(nights,uv).rgb * (1.-lit)*.96;
    color += air * (rim * (.07+1.12*lit) + .065*lit);
    color += vec3(.012,.016,.026);
    float halo = exp(-max(0.,r-1.)*19.) * (.085+.58*lit);
    vec4 result = vec4(mix(air*halo, color, alpha), max(alpha,halo));

    // A grazing light catches the atmosphere above the night side of Earth.
    if (kind == 3 && sun.z < -.8) {
        float arc = exp(-abs(r-1.)*78.);
        float sunrise = exp(-pow(abs(point.x-.16)*5.,2.));
        float flare = exp(-length(vec2(point.x-.16, (r-1.)*6.))*22.);
        result.rgb += arc * mix(vec3(.09,.22,.48),vec3(1.,.53,.16),sunrise);
        result.rgb += flare * vec3(1.,.73,.39);
        result.a = max(result.a, arc*.9);
    }
    if (kind == 6) {
        // Tilt the ring plane toward the viewer and intersect it with the sphere.
        float ringZ = -p.y * 3.25;
        float distance = length(vec3(p,ringZ));
        if (r > 1. || ringZ > z) {
            vec3 plane = vec3(p,ringZ);
            float along = max(0.,dot(-plane,sun));
            float shade = smoothstep(.94,1.02,length(plane+along*sun));
            float dust = ringDust(distance);
            vec3 ring = mix(vec3(1.,.82,.57),vec3(.69,.61,.51),smoothstep(1.85,2.05,distance));
            result = mix(result,vec4(ring*(.16+.84*shade),1.),dust);
        } else {
            float t = -(p.y*3.25+z)/(sun.y*3.25+sun.z+.00001);
            if (t > 0.) result.rgb *= 1.-.54*ringDust(length(n+sun*t));
        }
    }
    gl_FragColor = result;
}`;

// Each asteroid keeps its own distance, orbital phase, brightness and size.
// The GPU projects the entire belt in a single draw call.
const beltVertex = `
attribute vec4 rock;
uniform vec2 axes;
uniform vec2 viewport;
uniform vec2 rotation;
uniform float density;
uniform float elapsed;
varying vec4 dust;
void main() {
    float speed = .036 * pow(.647 / rock.y, 1.5);
    float phase = rock.x + speed * elapsed;
    float depth = sin(phase);
    vec2 p = axes * rock.y * vec2(cos(phase), depth);
    p = mat2(rotation.x,rotation.y,-rotation.y,rotation.x)*p;
    gl_Position = vec4(p * vec2(2.,-2.) / viewport,0.,1.);
    float shine = .83 + .17*sin(rock.x*112. + elapsed*.8);
    float alpha = rock.w * shine * (.8+.2*depth);
    vec3 hue = mix(vec3(.68,.78,1.),vec3(1.,.73,.43),smoothstep(.61,.68,rock.y));
    dust = vec4(hue,1.) * alpha;
    gl_PointSize = max(1.5,rock.z * density * (1.+.13*depth));
}`;

const beltFragment = `
precision mediump float;
varying vec4 dust;
void main() {
    vec2 d = gl_PointCoord - .5;
    gl_FragColor = dust * (1.-smoothstep(.008,.25,dot(d,d)));
}`;

function makeBelt(gl, program) {
    const count = 2300;
    const rocks = new Float32Array(count*4);
    for (let i=0; i<count; i++) {
        const orbit = .648 + .038*Math.sin(i*234.7)*Math.cos(i*34.1);
        const size = i%53 === 0 ? 3.3 : i%7 === 0 ? 2.35 : 1.55;
        const brightness = i%17 === 0 ? .85 : .28 + .12*Math.sin(i*37.45);
        rocks.set([i*2.39996 % (Math.PI*2),orbit,size,brightness],i*4);
    }
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,rocks,gl.STATIC_DRAW);
    const rock = gl.getAttribLocation(program,'rock');
    const axes = gl.getUniformLocation(program,'axes');
    const rotation = gl.getUniformLocation(program,'rotation');
    const viewport = gl.getUniformLocation(program,'viewport');
    const elapsed = gl.getUniformLocation(program,'elapsed');
    const density = gl.getUniformLocation(program,'density');
    return {
        draw({major,minor,slope},width,height,time) {
            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
            gl.enableVertexAttribArray(rock);
            gl.vertexAttribPointer(rock,4,gl.FLOAT,false,0,0);
            gl.uniform2f(axes,major,minor);
            gl.uniform2f(rotation,Math.cos(slope),Math.sin(slope));
            gl.uniform2f(viewport,width,height);
            gl.uniform1f(elapsed,time);
            gl.uniform1f(density,gl.drawingBufferWidth/width * Math.min(1,width/720));
            gl.drawArrays(gl.POINTS,0,count);
            gl.disableVertexAttribArray(rock);
        },
        dispose() {
            gl.deleteBuffer(buffer);
        },
    };
}

export function createRenderer(canvas, invalidate) {
    const gl = canvas.getContext('webgl', { alpha:true, premultipliedAlpha:true, antialias:false });
    if (!gl) return null;
    const program = link(gl,vertex,fragment);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
    }
    let belt, beltProgram, stopWaiting;
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    const uniforms = {};
    for (const name of ['centre','scale','reach','kind','spin','tilt','pixels','light','air','time','surface','clouds','nights']) {
        uniforms[name] = gl.getUniformLocation(program, name);
    }

    const textures = new Map();
    // Keep the small maps resident between routes. A single close-up can
    // replace them in place without briefly exposing an unloaded texture.
    function load(name, color, detailed) {
        const entry = textures.get(name);
        if (entry?.detailed === detailed) return;
        entry?.cancel?.();
        const texture = entry?.texture || gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        if (!entry) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            Uint8Array.from([...color.map(channel => channel*228), 255]));
        const record = {texture,detailed};
        textures.set(name,record);
        const upload = image => {
            if (textures.get(name) !== record) { image.close?.(); return; }
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
            image.close?.();
            record.cancel = null;
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            invalidate();
        };
        const url = process.env.PUBLIC_URL + '/planets/' + (detailed ? '' : 'small/') + name + '.webp';
        if (typeof Image === 'undefined') {
            const controller = new AbortController();
            record.cancel = () => controller.abort();
            fetch(new URL(url,globalThis.location.origin),{signal:controller.signal})
                .then(res => res.blob())
                .then(blob => createImageBitmap(blob))
                .then(upload)
                .catch(() => { /* Keep the previous map if a texture is unavailable. */ });
        } else {
            const image = new Image();
            image.onload = () => upload(image);
            record.cancel = () => { image.onload = null; };
            image.src = url;
        }
    }
    function prepareBelt() {
        if (beltProgram) return;
        beltProgram = link(gl,beltVertex,beltFragment);
        stopWaiting = whenLinked(gl,beltProgram,linked => {
            if (!linked) return;
            belt = makeBelt(gl,beltProgram);
            invalidate();
        });
    }
    // Fetch what the map needs while a project page is open, so the flight
    // back never waits for it.
    function warm(group) {
        prepareBelt();
        for (const body of group) if (!textures.has(body.map)) load(body.map, body.air, false);
        for (const name of ['earth_clouds','earth_nightmap']) if (!textures.has(name)) load(name, [0,0,0], false);
    }
    function prepare(group, selected) {
        const focus = group.length === 1 ? group[0] : group.find(body => body.title === selected);
        if (group.length > 1) prepareBelt();
        const names = new Set(group.map(body => body.map));
        if (group.some(body => body.id === 3)) {
            names.add('earth_clouds');
            names.add('earth_nightmap');
        }
        // Swap large textures for small ones when visiting another close-up.
        // The large one stays until then, since the map shows every planet.
        for (const [name,entry] of textures) {
            if (entry.detailed && !names.has(name)) load(name,null,false);
        }
        // Warm the selected close-up while the project preview is visible.
        for (const body of group) load(body.map, body.air, body === focus);
        if (names.has('earth_clouds')) {
            const detailed = focus?.id === 3;
            load('earth_clouds', [0,0,0], detailed);
            load('earth_nightmap', [0,0,0], detailed);
        }
    }
    function bind(name, unit, slot) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, textures.get(name).texture);
        gl.uniform1i(slot, unit);
    }

    return {
        prepare,
        warm,
        draw(points, width, height, time, system, orbitTime) {
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT);
            if (system?.points) belt?.draw(system,width,height,orbitTime);
            gl.useProgram(program);
            gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
            gl.enableVertexAttribArray(corner);
            gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
            gl.uniform1f(uniforms.time, time);
            if (textures.has('earth_clouds')) {
                bind('earth_clouds', 1, uniforms.clouds);
                bind('earth_nightmap', 2, uniforms.nights);
            }
            for (const { body, x, y, radius, light } of points) {
                bind(body.map, 0, uniforms.surface);
                gl.uniform2f(uniforms.centre, x*2/width-1, 1-y*2/height);
                gl.uniform2f(uniforms.scale, radius*2/width, radius*2/height);
                gl.uniform1f(uniforms.pixels, radius*canvas.width/width);
                gl.uniform1f(uniforms.reach, body.id === 6 || body.id === 0 ? 2.3 : 1.28);
                gl.uniform1i(uniforms.kind, body.id);
                gl.uniform3fv(uniforms.air, body.air);
                gl.uniform3fv(uniforms.light, light);
                gl.uniform1f(uniforms.tilt, body.tilt);
                gl.uniform1f(uniforms.spin, (body.id === 3 ? .06 : 0) + time*body.spin);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
        },
        dispose() {
            stopWaiting?.();
            belt?.dispose();
            gl.deleteProgram(beltProgram || null);
            for (const { texture, cancel } of textures.values()) {
                cancel?.();
                gl.deleteTexture(texture);
            }
            textures.clear();
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
        },
    };
}
