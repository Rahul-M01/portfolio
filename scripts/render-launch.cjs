// Renders the opening rocket launch to silent clips. Only needed after
// changing the shader or the motion next to this file.
//
//   CHROME=<path to chrome> FFMPEG=<path to ffmpeg> node scripts/render-launch.cjs <output folder> [wide|tall] [seconds,...]
//
// With a list of times it saves those frames as images instead.
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { sceneAt, LENGTH } = require('./launch-motion.cjs');
const fragment = require('./launch-shader.js');

const [,,output = 'launch-render',only,stills] = process.argv;
const SHAPES = { wide:[1920,1080], tall:[828,1472] };
const SAMPLES = Number(process.env.SAMPLES || 20), SCALE = Number(process.env.SCALE || 1), RATE = 60;

// Runs in the page.
function setUp(width, height, fragment) {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const gl = canvas.getContext('webgl2',{alpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
    if (!gl.getExtension('EXT_color_buffer_float')) throw Error('No float buffers');
    gl.getExtension('OES_texture_float_linear');
    const vertex = '#version 300 es\nin vec2 p;void main(){gl_Position=vec4(p,0,1);}';
    function build(code) {
        const program = gl.createProgram();
        for (const [type,text] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,code]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader,text); gl.compileShader(shader);
            if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
            gl.attachShader(program,shader);
        }
        gl.bindAttribLocation(program,0,'p');
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
        return {program,at:name => gl.getUniformLocation(program,name)};
    }
    const head = '#version 300 es\nprecision highp float;out vec4 o;uniform vec2 size;';
    const scene = build(fragment);
    const blur = build(head+'uniform sampler2D a;uniform vec2 way;uniform float cut;void main(){vec2 s=1./vec2(textureSize(a,0));vec3 c=vec3(0);float w=0.;for(int i=-9;i<=9;i++){float g=exp(-float(i*i)/28.);vec3 x=texture(a,gl_FragCoord.xy/size+way*s*float(i)).rgb;c+=max(x-cut,0.)*g;w+=g;}o=vec4(c/w,1);}');
    const finish = build(head+`uniform sampler2D a,b1,b2,b3;uniform float exposure,fade,clear,seed;
        void main(){vec2 u=gl_FragCoord.xy/size;vec3 c=texture(a,u).rgb+texture(b1,u).rgb*.11+texture(b2,u).rgb*.10+texture(b3,u).rgb*.13;
        vec2 e=u-.5;c*=1.-dot(e,e)*.42;
        // Let the faint sky go first, so only light is left over the page.
        c=max(c-clear*.05,0.);c*=exposure*fade;
        c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(1./2.2));
        float n=fract(sin(dot(gl_FragCoord.xy+seed,vec2(12.9898,78.233)))*43758.5453);
        o=vec4(c+(n-.5)*1.5/255.*step(.004,max(c.r,max(c.g,c.b))),1);}`);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    function target(w,h) {
        const texture = gl.createTexture(), buffer = gl.createFramebuffer();
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA32F,w,h);
        for (const [key,value] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D,key,value);
        gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,texture,0);
        return {texture,buffer,w,h};
    }
    // Smooth tiling noise, from a fixed seed so every render matches.
    const N = 64, noise = new Uint8Array(N*N*N);
    let s = 7; const random = () => (s = (s*48271)%2147483647)/2147483647;
    const grid = 8, points = Float32Array.from({length:grid**3*2},random);
    const curve = t => t*t*t*(t*(t*6-15)+10);
    const value = (x,y,z,g,o) => {
        const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),u=curve(x-X),v=curve(y-Y),w=curve(z-Z);
        const p=(i,j,k)=>points[o+((X+i)%g)+((Y+j)%g)*g+((Z+k)%g)*g*g];
        const m=(a,b,t)=>a+(b-a)*t;
        return m(m(m(p(0,0,0),p(1,0,0),u),m(p(0,1,0),p(1,1,0),u),v),m(m(p(0,0,1),p(1,0,1),u),m(p(0,1,1),p(1,1,1),u),v),w);
    };
    for (let z=0,i=0;z<N;z++) for (let y=0;y<N;y++) for (let x=0;x<N;x++,i++) noise[i] = 255*Math.min(1,Math.max(0,value(x*grid/N,y*grid/N,z*grid/N,grid,0)));
    const volume = gl.createTexture();
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_3D,volume);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage3D(gl.TEXTURE_3D,0,gl.R8,N,N,N,0,gl.RED,gl.UNSIGNED_BYTE,noise);
    gl.generateMipmap(gl.TEXTURE_3D);
    gl.texParameteri(gl.TEXTURE_3D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    const sum = target(width,height);
    const small = [4,12,36].map(k => [target(Math.ceil(width/k),Math.ceil(height/k)),target(Math.ceil(width/k),Math.ceil(height/k))]);
    function pass(program,to,set) {
        gl.useProgram(program.program);
        gl.bindFramebuffer(gl.FRAMEBUFFER,to ? to.buffer : null);
        const w = to ? to.w : width, h = to ? to.h : height;
        gl.viewport(0,0,w,h); gl.uniform2f(program.at('size'),w,h);
        set(program.at); gl.drawArrays(gl.TRIANGLES,0,3);
    }
    const bind = (unit,texture) => { gl.activeTexture(gl.TEXTURE0+unit); gl.bindTexture(gl.TEXTURE_2D,texture); };
    window.drawFrame = async (states, look) => {
        gl.bindFramebuffer(gl.FRAMEBUFFER,sum.buffer); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE);
        for (const [i,state] of states.entries()) {
            pass(scene,sum,at => {
                gl.uniform1i(at('grain'),3); gl.uniform1f(at('seed'),state.seed);
                for (const [key,value] of Object.entries(state)) if (key !== 'seed') Array.isArray(value) ? gl.uniform3fv(at(key),value) : gl.uniform1f(at(key),value);
            });
            // Hand the GPU over between samples so the desktop stays responsive.
            if (i%4 === 3) { gl.flush(); gl.readPixels(0,0,1,1,gl.RGBA,gl.FLOAT,new Float32Array(4)); }
        }
        gl.disable(gl.BLEND);
        let from = sum.texture;
        for (const [i,[one,two]] of small.entries()) {
            bind(0,from); pass(blur,one,at => { gl.uniform1i(at('a'),0); gl.uniform2f(at('way'),i ? 1 : 1.3,0); gl.uniform1f(at('cut'),i ? 0 : .9*states.length); });
            bind(0,one.texture); pass(blur,two,at => { gl.uniform1i(at('a'),0); gl.uniform2f(at('way'),0,1); gl.uniform1f(at('cut'),0); });
            from = two.texture;
        }
        bind(0,sum.texture); bind(1,small[0][1].texture); bind(2,small[1][1].texture); bind(4,small[2][1].texture);
        pass(finish,null,at => {
            for (const [name,unit] of [['a',0],['b1',1],['b2',2],['b3',4]]) gl.uniform1i(at(name),unit);
            gl.uniform1f(at('exposure'),look.exposure/states.length); gl.uniform1f(at('fade'),look.fade); gl.uniform1f(at('clear'),look.clear); gl.uniform1f(at('seed'),look.seed);
        });
        return canvas.toDataURL('image/jpeg',.98).split(',')[1];
    };
}

async function openPage() {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(),'launch-'));
    const port = 9700+Math.floor(Math.random()*200);
    const chrome = spawn(process.env.CHROME || 'chrome',['--headless=new','--remote-debugging-port='+port,'--user-data-dir='+profile,'--no-first-run','about:blank'],{stdio:'ignore'});
    let page;
    for (let i=0;i<60 && !page;i++) {
        await new Promise(done => setTimeout(done,200));
        page = await fetch('http://127.0.0.1:'+port+'/json').then(res => res.json()).then(list => list.find(x => x.type === 'page')).catch(() => null);
    }
    const socket = new WebSocket(page.webSocketDebuggerUrl), calls = new Map();
    await new Promise(done => { socket.onopen = done; });
    socket.onmessage = ({data}) => { const m = JSON.parse(data); calls.get(m.id)?.(m); calls.delete(m.id); };
    let id = 0;
    async function run(fn, ...args) {
        const expression = '('+fn+')(...'+JSON.stringify(args)+')';
        const reply = await new Promise(done => { calls.set(++id,done); socket.send(JSON.stringify({id,method:'Runtime.evaluate',params:{expression,awaitPromise:true,returnByValue:true}})); });
        if (reply.result?.exceptionDetails) throw Error(reply.result.exceptionDetails.exception?.description);
        return reply.result?.result?.value;
    }
    return {run,close() { chrome.kill(); setTimeout(() => fs.rmSync(profile,{recursive:true,force:true}),500); }};
}

async function render(name) {
    const [width,height] = SHAPES[name].map(v => Math.round(v*SCALE/2)*2);
    const page = await openPage();
    const draw = (t, n) => {
        // Spread the samples over half a frame for motion blur.
        const states = Array.from({length:SAMPLES},(_,i) => {
            const {exposure,fade,clear,...state} = sceneAt(Math.max(0,t+((i+.5)/SAMPLES-.5)*.55/RATE),name === 'tall');
            return {...state,seed:((i+1)*.754877666+(n%97)*.569840291)%1};
        });
        const {exposure,fade,clear} = sceneAt(t,name === 'tall');
        return page.run('(states,look) => drawFrame(states,look)',states,{exposure,fade,clear,seed:n%97});
    };
    try {
        await page.run(setUp,width,height,fragment);
        if (stills) {
            for (const t of stills.split(',')) fs.writeFileSync(path.join(output,name+'-'+t+'.jpg'),Buffer.from(await draw(Number(t),1),'base64'));
            return;
        }
        const file = path.join(output,'ignition-'+name+'.mp4');
        const encoder = spawn(process.env.FFMPEG || 'ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(RATE),'-vcodec','mjpeg','-i','-',
            '-an','-c:v','libx264','-threads','4','-vf','scale=out_color_matrix=bt709:out_range=tv,format=yuv420p','-color_range','tv','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-crf',process.env.CRF || '21','-preset','slow','-x264-params','aq-mode=3:aq-strength=1.1:deblock=1,1','-movflags','+faststart',file],{windowsHide:true,stdio:['pipe','ignore','inherit']});
        const done = once(encoder,'close');
        for (let i=0;i<LENGTH*RATE;i++) if (!encoder.stdin.write(Buffer.from(await draw(i/RATE,i),'base64'))) await once(encoder.stdin,'drain');
        encoder.stdin.end();
        if ((await done)[0] !== 0) throw Error('Encoding failed for '+file);
        console.log(file,Math.round(fs.statSync(file).size/1024)+' KB');
    } finally { page.close(); }
}

fs.mkdirSync(output,{recursive:true});
(async () => { for (const name of Object.keys(SHAPES)) if (!only || only === name) await render(name); process.exitCode = 0; setTimeout(() => process.exit(),700); })()
    .catch(error => { console.error(error); process.exit(1); });
