import { FS, LF, LV, VS } from './shaders';

/** Where the camera looks: lid point (x, y) lands at screen offset (sx, sy), seen from distance d. */
export interface Cam { x: number; y: number; sx: number; sy: number; d: number; tilt: number; roll: number }

/** One sticker as the renderer sees it. Lengths are lid units, angles radians. */
export interface Body {
    x: number; y: number; w: number; rot: number;
    /** peel direction, how much is peeled (0 to 1), height off the lid */
    pd: number; p: number; lift: number;
    /** furthest ink along the peel direction, from extent() */
    ext: number;
    seed: number; z: number;
    /** angle and radius (share of width) of a part that turns */
    spin?: [number, number];
    tex: Tex;
    /** not on the lid yet */
    hide?: boolean;
    /** motion smear in texture units, only while flying in */
    vel?: [number, number];
}

export interface Tex { t: WebGLTexture; w: number; h: number; hit: Uint8ClampedArray; hw: number; hh: number }

export const F0 = 1 / Math.tan(15 * Math.PI / 180);
const LID = [0x7d / 255, 0x22 / 255, 0x34 / 255];
const GRID = 56;

type Prog = { p: WebGLProgram; u: Record<string, WebGLUniformLocation | null> };

export const nextFrame = () => new Promise<void>(r => { requestAnimationFrame(() => r()); setTimeout(r, 60); });

/** What is printed on the cutting mat: the ruler's numbers in 64 px cells, then the paper size. */
function matPrint() {
    const k = document.createElement('canvas'), c = k.getContext('2d')!; k.width = k.height = 512;
    c.fillRect(0, 0, 512, 512); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '600 42px Helvetica, Arial, sans-serif'; for (let i = 0; i <= 40; i++) c.fillText(String(i), i % 8 * 64 + 32, (i >> 3) * 64 + 34, 60);
    c.textAlign = 'left'; c.font = '800 66px Helvetica, Arial, sans-serif'; c.fillText('A3', 4, 419, 120);
    c.font = '600 38px Helvetica, Arial, sans-serif'; c.fillText('420 × 297 mm', 4, 475, 500);
    return k;
}

export class Renderer {
    readonly gl: WebGL2RenderingContext;
    private lid!: Prog;
    private stk!: Prog;
    private maps: WebGLTexture[] = [];
    private mesh = 0;
    private vao: WebGLVertexArrayObject | null = null;
    private none: WebGLVertexArrayObject | null = null;
    /** top left corner of the cutting mat */
    mat: [number, number] = [-11.85, 8.6];
    /** half its width and depth: 42 cm wide, and as long as the page needs once the opening is over */
    size: [number, number] = [21, 500];

    constructor(readonly canvas: HTMLCanvasElement, opts: { antialias: boolean; alpha?: boolean; keep?: boolean }) {
        // software rendering would take seconds a frame, so such machines get the still page instead
        const gl = canvas.getContext('webgl2', { antialias: opts.antialias, alpha: !!opts.alpha, stencil: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.keep, failIfMajorPerformanceCaveat: !opts.keep });
        if (!gl) throw new Error('no webgl2');
        const info = gl.getExtension('WEBGL_debug_renderer_info');
        if (!opts.keep && info && /swiftshader|llvmpipe|softpipe|basic render/i.test(String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)))) throw new Error('software webgl');
        this.gl = gl;
    }

    /** Compile and upload, a piece per frame so the page never stalls. */
    async load(hair: ImageBitmap, scratch: ImageBitmap) {
        const gl = this.gl, par = gl.getExtension('KHR_parallel_shader_compile');
        const start = (v: string, f: string) => {
            const p = gl.createProgram();
            for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) {
                const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s);
            }
            gl.linkProgram(p); return p;
        };
        const finish = async (p: WebGLProgram): Promise<Prog> => {
            if (par) for (let i = 0; i < 600 && !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR); i++) await nextFrame();
            if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) + gl.getAttachedShaders(p)!.map(s => gl.getShaderInfoLog(s)).join());
            const u: Prog['u'] = {};
            for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(p, i)!.name; u[a.replace('[0]', '')] = gl.getUniformLocation(p, a); }
            return { p, u };
        };
        const a = start(LV, LF), b = start(VS, FS);
        this.lid = await finish(a); this.stk = await finish(b);
        await nextFrame();
        this.maps = [this.map(hair)]; await nextFrame();
        this.maps.push(this.map(scratch)); await nextFrame();
        this.maps.push(this.noise(), this.map(matPrint()));

        const vb: number[] = [], ib: number[] = [];
        for (let j = 0; j <= GRID; j++) for (let i = 0; i <= GRID; i++) vb.push(i / GRID * 2 - 1, j / GRID * 2 - 1);
        for (let j = 0; j < GRID; j++) for (let i = 0; i < GRID; i++) { const k = j * (GRID + 1) + i; ib.push(k, k + 1, k + GRID + 2, k, k + GRID + 2, k + GRID + 1); }
        this.mesh = ib.length; this.vao = gl.createVertexArray(); this.none = gl.createVertexArray();
        gl.bindVertexArray(this.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vb), gl.STATIC_DRAW);
        gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ib), gl.STATIC_DRAW);
    }

    private params(wrap: number, aniso = 1) {
        const gl = this.gl, an = gl.getExtension('EXT_texture_filter_anisotropic');
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
        if (an && aniso > 1) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, aniso);
    }

    /** One-channel texture from a greyscale image: a quarter of the memory. */
    private map(src: ImageBitmap | HTMLCanvasElement) {
        const gl = this.gl, t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, src);
        this.params(gl.REPEAT); return t;
    }

    /** Grain and clouds, 256 square. */
    private noise() {
        const gl = this.gl, n = 256, d = new Uint8Array(n * n * 2);
        let s = 77; const R = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
        const G = [4, 8, 16, 32, 64].map(k => ({ k, v: Float32Array.from({ length: k * k }, R) }));
        for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
            let v = 0, a = .42;
            for (const { k, v: g } of G) {
                const x = i / n * k, y = j / n * k, xi = x | 0, yi = y | 0, x1 = (xi + 1) % k, y1 = (yi + 1) % k; let p = x - xi, q = y - yi; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q);
                v += a * ((g[yi * k + xi] * (1 - p) + g[yi * k + x1] * p) * (1 - q) + (g[y1 * k + xi] * (1 - p) + g[y1 * k + x1] * p) * q); a *= .62;
            }
            const o = (j * n + i) * 2; d[o] = (R() + R()) * 127; d[o + 1] = Math.min(255, v * 255);
        }
        const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, d);
        this.params(gl.REPEAT); return t;
    }

    /** `src` must already be flipped and premultiplied (see textures.ts). */
    sticker(src: ImageBitmap): Tex {
        const gl = this.gl, t = gl.createTexture();
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src);
        this.params(gl.CLAMP_TO_EDGE, 4);
        // a thumbnail for hit testing and for finding the real corner to peel
        const hw = 96, hh = Math.round(96 * src.height / src.width), k = document.createElement('canvas'); k.width = hw; k.height = hh;
        const c = k.getContext('2d', { willReadFrequently: true })!; c.drawImage(src, 0, 0, hw, hh);
        return { t, w: src.width, h: src.height, hit: c.getImageData(0, 0, hw, hh).data, hw, hh };
    }

    /** Resolves once the GPU has really finished what it was given. */
    async settled() {
        const gl = this.gl, f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
        for (let i = 0; f && i < 120 && gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED; i++) await nextFrame();
        gl.deleteSync(f);
    }

    draw(cam: Cam, W: number, H: number, bodies: Body[], light: [number, number], calm: number[], soft: number, bare = false) {
        const gl = this.gl, cw = this.canvas.width, ch = this.canvas.height;
        gl.viewport(0, 0, cw, ch);
        const st = Math.sin(cam.tilt), ct = Math.cos(cam.tilt), cr = Math.cos(cam.roll), sr = Math.sin(cam.roll), ey = -cam.d * st;
        const common = (u: Prog['u']) => {
            gl.uniform2f(u.uC, cam.x, cam.y); gl.uniform2f(u.uShift, cam.sx, cam.sy); gl.uniform2f(u.uRes, cw, ch);
            gl.uniform1f(u.uD, cam.d); gl.uniform1f(u.uTilt, cam.tilt); gl.uniform1f(u.uRoll, cam.roll); gl.uniform1f(u.uF, F0);
            gl.uniform3f(u.uL, light[0], light[1], 1); gl.uniform3f(u.uEye, cam.x + ey * sr, cam.y + ey * cr, cam.d * ct);
            gl.uniform1i(u.uHair, 1); gl.uniform1i(u.uScr, 2); gl.uniform1i(u.uNoi, 3);
        };
        this.maps.forEach((t, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); });
        gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
        if (bare) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } else {
            const u = this.lid.u; gl.useProgram(this.lid.p); common(u);
            gl.uniform3fv(u.uLid, LID); gl.uniform2fv(u.uMat, this.mat); gl.uniform2fv(u.uSize, this.size); gl.uniform1i(u.uPrn, 4); gl.uniform4fv(u.uCalm, calm); gl.uniform1f(u.uSoft, soft);
            gl.bindVertexArray(this.none); gl.drawArrays(gl.TRIANGLES, 0, 3);
        }
        const u = this.stk.u; gl.useProgram(this.stk.p); common(u); gl.uniform1i(u.uT, 0);
        gl.activeTexture(gl.TEXTURE0); gl.bindVertexArray(this.vao);
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthFunc(gl.LEQUAL);
        for (const s of bodies) {
            if (s.hide || !bare && !s.vel && !visible(cam, W, H, s)) continue;
            gl.bindTexture(gl.TEXTURE_2D, s.tex.t);
            gl.uniform2f(u.uPos, s.x, s.y); gl.uniform2f(u.uHalf, s.w / 2, s.w / 2 * s.tex.h / s.tex.w); gl.uniform1f(u.uRot, s.rot);
            gl.uniform2f(u.uPd, Math.cos(s.pd), Math.sin(s.pd)); gl.uniform1f(u.uR, .045 * s.w + .05); gl.uniform1f(u.uFold, s.ext - s.p * s.w * 1.6);
            gl.uniform2f(u.uVel, s.vel?.[0] ?? 0, s.vel?.[1] ?? 0); gl.uniform1f(u.uGrow, s.vel ? 1.7 : 1);
            gl.uniform1f(u.uLift, s.lift); gl.uniform1f(u.uZ, s.z); gl.uniform2f(u.uTs, s.tex.w, s.tex.h); gl.uniform1f(u.uSeed, s.seed);
            gl.uniform2f(u.uSpin, s.spin?.[0] ?? 0, s.spin?.[1] ?? 0);
            // stencil keeps a folded sticker from casting its shadow twice
            gl.disable(gl.DEPTH_TEST); gl.enable(gl.STENCIL_TEST); gl.clear(gl.STENCIL_BUFFER_BIT);
            gl.stencilFunc(gl.EQUAL, 0, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
            gl.uniform1i(u.uSh, 1); gl.drawElements(gl.TRIANGLES, this.mesh, gl.UNSIGNED_SHORT, 0);
            gl.disable(gl.STENCIL_TEST); gl.enable(gl.DEPTH_TEST); gl.clear(gl.DEPTH_BUFFER_BIT);
            gl.uniform1i(u.uSh, 0); gl.drawElements(gl.TRIANGLES, this.mesh, gl.UNSIGNED_SHORT, 0);
        }
    }
}

/** Distance from the centre to the furthest ink along the peel direction. */
export function extent(b: Pick<Body, 'pd' | 'w' | 'tex'>) {
    const { hit, hw, hh, w, h } = b.tex, dx = Math.cos(b.pd), dy = Math.sin(b.pd), X = b.w / 2, Y = X * h / w; let m = 0;
    for (let j = 0; j < hh; j++) for (let i = 0; i < hw; i++) if (hit[(j * hw + i) * 4 + 3] > 120) m = Math.max(m, ((i + .5) / hw * 2 - 1) * X * dx + ((j + .5) / hh * 2 - 1) * Y * dy);
    return m;
}

/** Lid point to CSS pixels; k is pixels per lid unit there. */
export function project(cam: Cam, W: number, H: number, x: number, y: number) {
    const c = Math.cos(cam.roll), n = Math.sin(cam.roll), dx = x - cam.x, dy = y - cam.y, qx = c * dx - n * dy, qy = n * dx + c * dy, d = Math.max(.1, cam.d + qy * Math.sin(cam.tilt));
    const X = qx * F0 * H / W / d + cam.sx, Y = qy * Math.cos(cam.tilt) * F0 / d + cam.sy;
    return { x: (X + 1) / 2 * W, y: (1 - Y) / 2 * H, k: F0 / d * H / 2 };
}

/** CSS pixels to lid point. */
export function unproject(cam: Cam, W: number, H: number, mx: number, my: number): [number, number] {
    const nx = (mx / W * 2 - 1 - cam.sx) * W / H / F0, ny = (1 - my / H * 2 - cam.sy) / F0;
    const y = ny * cam.d / (Math.cos(cam.tilt) - ny * Math.sin(cam.tilt)), d = cam.d + y * Math.sin(cam.tilt), x = nx * d, c = Math.cos(cam.roll), s = Math.sin(cam.roll);
    return [x * c + y * s + cam.x, -x * s + y * c + cam.y];
}

export function visible(cam: Cam, W: number, H: number, s: Body) {
    const p = project(cam, W, H, s.x, s.y), r = (Math.hypot(s.w, s.w * s.tex.h / s.tex.w) / 2 * 1.2 + .4) * p.k;
    return p.x > -r && p.x < W + r && p.y > -r && p.y < H + r;
}

/** Is the lid point on this sticker's ink? */
export function hits(s: Body, x: number, y: number) {
    const c = Math.cos(s.rot), n = Math.sin(s.rot), dx = x - s.x, dy = y - s.y, X = s.w / 2, Y = X * s.tex.h / s.tex.w;
    const u = (dx * c + dy * n) / X * .5 + .5, v = (-dx * n + dy * c) / Y * .5 + .5;
    if (u < 0 || v < 0 || u >= 1 || v >= 1) return false;
    return s.tex.hit[((v * s.tex.hh | 0) * s.tex.hw + (u * s.tex.hw | 0)) * 4 + 3] > 90;
}
