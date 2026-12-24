import { link, whenLinked } from './shader';

const VERTEX = `attribute vec2 position;
void main() { gl_Position = vec4(position, 0.0, 1.0); }`;

// Crossfaded flow phases animate the plasma without rotating the photograph.
const FRAGMENT = `
precision highp float;
uniform sampler2D scene;
uniform vec2 resolution;
uniform float imageAspect;
uniform float time;
uniform float mobile;
void main() {
    vec2 uv = gl_FragCoord.xy / resolution;
    float aspect = resolution.x / resolution.y;
    if (aspect < imageAspect) {
        uv.x = (uv.x - 0.5) * aspect / imageAspect + mix(0.5, 0.63, mobile);
    } else {
        uv.y = (uv.y - 0.5) * imageAspect / aspect + 0.5;
    }
    vec2 p = (uv - vec2(0.737, 0.465)) * vec2(imageAspect, 1.0);
    float radius = length(p);
    vec2 tangent = vec2(-p.y, p.x) / max(radius, 0.01);
    float outer = smoothstep(0.275, 0.38, radius);
    vec2 orbit = tangent * vec2(0.025 / imageAspect, 0.025) * outer;
    float diskLine = 0.40 + 0.12 * (uv.x - 0.5);
    float foreground = 1.0 - smoothstep(diskLine - 0.10, diskLine + 0.025, uv.y);
    vec2 flow = mix(orbit, vec2(0.048, 0.0058), foreground);
    float eddy = sin(uv.x * 31.0 + uv.y * 19.0 + time * 0.9)
        * sin(uv.x * 14.0 - uv.y * 27.0 - time * 0.7);
    flow += vec2(eddy * 0.002, eddy * 0.0012) * max(outer, foreground);
    float phase = fract(time * 0.45);
    float phaseB = fract(time * 0.45 + 0.5);
    float blend = abs(phase - 0.5) * 2.0;
    vec3 a = texture2D(scene, uv - flow * phase).rgb;
    vec3 b = texture2D(scene, uv - flow * phaseB).rgb;
    vec3 color = mix(a, b, blend);
    color *= 1.0 + 0.025 * sin(time * 1.3 + uv.x * 17.0 + uv.y * 11.0);
    gl_FragColor = vec4(color, 1.0);
}`;

export function animateHole(canvas,src,ready) {
    const gl = canvas.getContext('webgl',{alpha:false,antialias:false,powerPreference:'low-power'});
    if (!gl) return null;
    const program = link(gl,VERTEX,FRAGMENT);
    let resolution, time, mobile, imageAspect, aspect;
    let running = false, small = false, disposed = false, frame, last, elapsed = 0;
    const stop = whenLinked(gl,program,linked => {
        if (!linked) return;
        gl.useProgram(program);
        const buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
        gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]), gl.STATIC_DRAW);
        const position = gl.getAttribLocation(program, 'position');
        gl.enableVertexAttribArray(position);
        gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
        const texture = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.uniform1i(gl.getUniformLocation(program, 'scene'), 0);
        resolution = gl.getUniformLocation(program, 'resolution');
        time = gl.getUniformLocation(program, 'time');
        mobile = gl.getUniformLocation(program, 'mobile');
        imageAspect = gl.getUniformLocation(program, 'imageAspect');
        if (typeof Image !== 'undefined') {
            const image = new Image();
            image.onload = () => upload(image);
            image.src = src;
        } else {
            fetch(src).then(res => res.blob())
                .then(blob => createImageBitmap(blob,{imageOrientation:'flipY'}))
                .then(upload).catch(() => ready(false));
        }
    });

    function upload(image) {
        if (!disposed) {
            aspect = image.width/image.height;
            gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
            gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,image);
            sync();
            ready(true);
        }
        image.close?.();
    }
    function draw() {
        gl.uniform2f(resolution,canvas.width,canvas.height);
        gl.uniform1f(imageAspect,aspect);
        gl.uniform1f(time,elapsed);
        gl.uniform1f(mobile,small ? 1 : 0);
        gl.drawArrays(gl.TRIANGLES,0,6);
    }
    function tick(now) {
        elapsed += Math.max(0,Math.min((now-last)/1000,.08));
        last = now;
        draw();
        frame = requestAnimationFrame(tick);
    }
    function sync() {
        cancelAnimationFrame(frame);
        if (!aspect || disposed) return;
        draw();
        last = performance.now();
        if (running) frame = requestAnimationFrame(tick);
    }
    function lost() { cancelAnimationFrame(frame); ready(false); }
    canvas.addEventListener('webglcontextlost',lost);
    return {
        update({width,height,mobile,active}) {
            if (canvas.width !== width) canvas.width = width;
            if (canvas.height !== height) canvas.height = height;
            gl.viewport(0,0,width,height);
            running = active;
            small = mobile;
            sync();
        },
        dispose() {
            disposed = true;
            stop();
            cancelAnimationFrame(frame);
            canvas.removeEventListener('webglcontextlost',lost);
            gl.getExtension('WEBGL_lose_context')?.loseContext();
        }
    };
}
