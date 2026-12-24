export function link(gl, vertex, fragment) {
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        gl.attachShader(program, shader);
        gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    return program;
}

// Asking whether a program linked makes the page wait for the graphics
// driver, up to half a second the first time. Where the browser can say it is
// still working, check back each frame instead. Returns a way to stop waiting.
export function whenLinked(gl, program, use) {
    const parallel = gl.getExtension('KHR_parallel_shader_compile');
    let frame;
    function check() {
        if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
            frame = requestAnimationFrame(check);
        } else use(Boolean(gl.getProgramParameter(program, gl.LINK_STATUS)));
    }
    check();
    return () => cancelAnimationFrame(frame);
}
