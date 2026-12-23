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
    return band * (.77 + .09*sin(84.*r) + .07*sin(223.*r) + .06*sin(r*401.));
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
        float granule = texture2D(surface, uv * 2. + vec2(time * .003,0.)).g;
        float heat = color.g * .87 + granule * .33;
        color = vec3(1.15, .29 + heat * .78, .025 + heat*heat*.46) * (.87 + z*.22);
        float angle = atan(p.y,p.x);
        float jets = sin(13.*angle+time)*.25 + .15*sin(35.*angle-time*.8)
                   + .09*sin(79.*angle+time*1.3) + .05*sin(165.*angle);
        float d = max(0., r-1.);
        float flare = exp(-d*(15.+jets*14.));
        vec3 fire = vec3(1.,.39,.045)*flare + vec3(1.,.24,.02)*exp(-d*3.6)*.45;
        gl_FragColor = vec4(mix(fire,color,alpha),max(alpha,fire.r));
        return;
    }

    if (kind == 3) {
        float cloud = texture2D(clouds, uv+vec2(time*.0008,0.)).r;
        color = mix(color*vec3(.92,1.13,1.34),vec3(1.),cloud*.95);
    }
    color *= .055 + 1.22*pow(max(0.,diffuse),.56);
    if (kind == 3) color += texture2D(nights,uv).rgb * (1.-lit)*.96;
    color += air * (rim * (.07+1.12*lit) + .065*lit);
    color += vec3(.012,.016,.026);
    float halo = exp(-max(0.,r-1.)*25.) * (.055+.53*lit);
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

export function createRenderer(canvas, bodies, invalidate) {
    const gl = canvas.getContext('webgl', { alpha:true, premultipliedAlpha:true, antialias:false });
    if (!gl) return null;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        gl.deleteProgram(program);
        return null;
    }
    gl.useProgram(program);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const corner = gl.getAttribLocation(program, 'corner');
    gl.enableVertexAttribArray(corner);
    gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
    const uniforms = {};
    for (const name of ['centre','scale','reach','kind','spin','tilt','pixels','light','air','time','surface','clouds','nights']) {
        uniforms[name] = gl.getUniformLocation(program, name);
    }

    const textures = new Map();
    // The overview shows nine small spheres at once. Reserve the full texture
    // resolution for close-ups and reuse a single upload canvas for the map.
    const overview = bodies.length > 1;
    const bufferCanvas = overview ? document.createElement('canvas') : null;
    if (overview) {
        bufferCanvas.width = 512;
        bufferCanvas.height = 256;
    }
    function load(name, color) {
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE,
            Uint8Array.from([...color.map(channel => channel*228), 255]));
        const image = new Image();
        image.onload = () => {
            gl.activeTexture(gl.TEXTURE0);
            gl.bindTexture(gl.TEXTURE_2D, texture);
            if (overview) {
                bufferCanvas.getContext('2d').drawImage(image, 0, 0, bufferCanvas.width, bufferCanvas.height);
            }
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bufferCanvas || image);
            image.onload = null;
            textures.get(name).image = null;
            gl.generateMipmap(gl.TEXTURE_2D);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            invalidate();
        };
        image.src = process.env.PUBLIC_URL + '/planets/' + name + '.jpg';
        textures.set(name, { texture, image });
    }
    for (const body of bodies) load(body.map, body.air);
    if (bodies.some(body => body.id === 3)) {
        load('earth_clouds', [0,0,0]);
        load('earth_nightmap', [0,0,0]);
    }
    function bind(name, unit, slot) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, textures.get(name).texture);
        gl.uniform1i(slot, unit);
    }

    return {
        draw(points, width, height, time) {
            gl.viewport(0, 0, canvas.width, canvas.height);
            gl.clear(gl.COLOR_BUFFER_BIT);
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
                gl.uniform1f(uniforms.spin, body.id === 3 ? .06+time*.008 : time*.006);
                gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
            }
        },
        dispose() {
            for (const { texture, image } of textures.values()) {
                if (image) image.onload = null;
                gl.deleteTexture(texture);
            }
            gl.deleteBuffer(buffer);
            gl.deleteProgram(program);
        },
    };
}
