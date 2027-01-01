/*
 * Shows one animal of the field guide, to be turned, enlarged and watched in each of its movements. It draws as the viewer in the
 * game does (client/guide/AnimalScreen, client/guide/Portrait and animation/Playback in the mod): without perspective, flat
 * faces, light from above and in front.
 */

const UNITS_PER_BLOCK = 16;
const LEAST_ZOOM = 0.4;
const MOST_ZOOM = 12;
const ZOOM_PER_NOTCH = 1.15;
const ASLANT = 20;
const DEGREES_PER_PIXEL = 0.45;
const DEGREES_PER_KEY = 10;
const DEGREES_PER_SECOND = 30;
const STEEPEST = 90;
/** Seconds that one movement takes to blend into the next, and a mouth to open. */
const BLENDING = 0.25;
const OPENING = 0.1;
const POSE_VALUES = 9;
const FLOATS_PER_CORNER = 6;
const MOST_PIXELS_PER_POINT = 2.5;

const VERTEX_SHADER = `
attribute vec3 place;
attribute vec2 uv;
attribute float light;
varying vec2 at;
varying float lit;
void main() {
    at = uv;
    lit = light;
    gl_Position = vec4(place, 1.0);
}`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform sampler2D skin;
uniform bool clear;
varying vec2 at;
varying float lit;
void main() {
    vec4 colour = texture2D(skin, at);
    if (colour.a < 0.1) discard;
    float alpha = clear ? colour.a : 1.0;
    gl_FragColor = vec4(colour.rgb * lit * alpha, alpha);
}`;

const normalised = (x, y, z) => {
    const length = Math.hypot(x, y, z);
    return [x / length, y / length, z / length];
};
/** To the right, up and towards the viewer. */
const LIGHTS = [normalised(0.2, 1, 1), normalised(-0.2, 1, 0)];

const clamp = (value, least, most) => Math.min(Math.max(value, least), most);
const radians = degrees => degrees * Math.PI / 180;

/* ---- matrices of three rows and four columns, row by row */

function multiply(a, b) {
    const product = new Float64Array(12);
    for (let row = 0; row < 12; row += 4)
        for (let column = 0; column < 4; column++)
            product[row + column] = a[row] * b[column] + a[row + 1] * b[4 + column] + a[row + 2] * b[8 + column] + (column === 3 ? a[row + 3] : 0);
    return product;
}

/** Turns about X first, then Y, then Z. */
function rotation(x, y, z) {
    const [sx, cx, sy, cy, sz, cz] = [Math.sin(x), Math.cos(x), Math.sin(y), Math.cos(y), Math.sin(z), Math.cos(z)];
    return [
        cz * cy, cz * sy * sx - sz * cx, cz * sy * cx + sz * sx, 0,
        sz * cy, sz * sy * sx + cz * cx, sz * sy * cx - cz * sx, 0,
        -sy, cy * sx, cy * cx, 0
    ];
}

/** Moves a bone about its pivot. `at` is where its nine numbers begin in the pose. */
function boneMatrix(bone, pose, at) {
    const rest = bone.rotation || [0, 0, 0];
    const matrix = rotation(rest[0] + pose[at], rest[1] + pose[at + 1], rest[2] + pose[at + 2]);
    for (let row = 0; row < 3; row++) {
        for (let axis = 0; axis < 3; axis++)
            matrix[row * 4 + axis] *= pose[at + 6 + axis];
        matrix[row * 4 + 3] = bone.pivot[row] + pose[at + 3 + row]
            - matrix[row * 4] * bone.pivot[0] - matrix[row * 4 + 1] * bone.pivot[1] - matrix[row * 4 + 2] * bone.pivot[2];
    }
    return matrix;
}

/* ---- movements */

function restingPose(bones) {
    const pose = new Float32Array(bones * POSE_VALUES);
    for (let at = 0; at < pose.length; at += POSE_VALUES)
        pose.fill(1, at + 6, at + POSE_VALUES);
    return pose;
}

/** Moves what a clip animates from where it is towards the clip, all the way at a share of 1. */
function applyClip(clip, seconds, share, pose) {
    const time = seconds % clip.length;
    for (const [bone, channel, times, values] of clip.tracks) {
        let before = 0;
        let after = times.length - 1;
        while (after - before > 1) {
            const middle = (before + after) >> 1;
            if (times[middle] <= time)
                before = middle;
            else
                after = middle;
        }
        const way = after === before ? 0 : clamp((time - times[before]) / (times[after] - times[before]), 0, 1);
        const target = bone * POSE_VALUES + channel * 3;
        for (let axis = 0; axis < 3; axis++) {
            const start = values[before * 3 + axis];
            const value = start + way * (values[after * 3 + axis] - start);
            pose[target + axis] += share * (value - pose[target + axis]);
        }
    }
}

/* ---- the viewer */

export class Viewer {
    constructor(canvas) {
        this.canvas = canvas;
        this.gl = canvas.getContext('webgl', {alpha: true, antialias: true, premultipliedAlpha: true});
        if (!this.gl)
            throw new Error('WebGL is not available');
        this.textures = new Map();
        this.animated = true;
        this.turning = false;
        this.mouthOpen = false;
        this.mouth = 0;
        this.clock = 0;
        this.pointers = new Map();
        this.prepare();
        this.listen();
        new ResizeObserver(() => this.redraw()).observe(canvas);
        canvas.addEventListener('webglcontextlost', event => event.preventDefault());
        canvas.addEventListener('webglcontextrestored', () => {
            this.textures.clear();
            this.prepare();
            this.redraw();
        });
    }

    prepare() {
        const gl = this.gl;
        const program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost())
            throw new Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        this.clearSwitch = gl.getUniformLocation(program, 'clear');
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        for (const [name, size, offset] of [['place', 3, 0], ['uv', 2, 3], ['light', 1, 5]]) {
            const attribute = gl.getAttribLocation(program, name);
            gl.enableVertexAttribArray(attribute);
            gl.vertexAttribPointer(attribute, size, gl.FLOAT, false, FLOATS_PER_CORNER * 4, offset * 4);
        }
        gl.enable(gl.DEPTH_TEST);
        gl.depthFunc(gl.LEQUAL);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    }

    /**
     * Begins with another species.
     *
     * @param species its entry in the guide
     * @param model its bones and clips
     * @param images a picture for each name of a texture
     */
    show(species, model, images) {
        this.species = species;
        this.dress(model, images);
        this.mouth = 0;
        this.mouthOpen = false;
        this.clip = model.clips[species.movement];
        this.look = species.looks[0];
        this.reset();
    }

    /** Goes on with other models of the same species, seen from where it was and in the middle of its movement. */
    exchange(model, images) {
        const movement = Object.keys(this.model.clips).find(name => this.model.clips[name] === this.clip);
        this.dress(model, images);
        this.clip = model.clips[movement];
        this.redraw();
    }

    dress(model, images) {
        this.model = model;
        this.images = images;
        for (const texture of this.textures.values())
            this.gl.deleteTexture(texture);
        this.textures.clear();
        // A pose goes by the numbers of the bones, which another model may count differently.
        this.left = null;
    }

    /** Shows nothing until the next species is there. */
    empty() {
        this.model = null;
        this.redraw();
    }

    setLook(look) {
        this.look = look;
        this.redraw();
    }

    setMovement(name) {
        const next = this.model.clips[name];
        if (next !== this.clip) {
            this.left = this.pose();
            this.changed = this.clock;
            this.clip = next;
        }
        this.settle();
    }

    setAnimated(animated) {
        this.animated = animated;
        this.redraw();
    }

    setTurning(turning) {
        this.turning = turning;
        this.redraw();
    }

    setMouthOpen(open) {
        this.mouthOpen = open;
        this.settle();
    }

    /** What a new movement needs to blend in and a mouth to open, if the animal stands still otherwise. */
    settle() {
        this.settling = BLENDING;
        this.redraw();
    }

    reset() {
        this.yaw = this.species.facing + ASLANT;
        this.tip = this.species.tip;
        this.zoom = 1;
        this.across = 0;
        this.down = 0;
        this.redraw();
    }

    enlarge(notches) {
        this.zoomTo(this.zoom * ZOOM_PER_NOTCH ** notches);
    }

    zoomTo(zoom) {
        this.zoom = clamp(zoom, LEAST_ZOOM, MOST_ZOOM);
        this.redraw();
    }

    turn(right, down) {
        this.yaw = (this.yaw - right) % 360;
        this.tip = clamp(this.tip + down, -STEEPEST, STEEPEST);
        this.redraw();
    }

    move(right, down) {
        this.across = clamp(this.across + right, -this.canvas.clientWidth, this.canvas.clientWidth);
        this.down = clamp(this.down + down, -this.canvas.clientHeight, this.canvas.clientHeight);
        this.redraw();
    }

    // ---- controls

    listen() {
        const canvas = this.canvas;
        canvas.addEventListener('contextmenu', event => event.preventDefault());
        canvas.addEventListener('wheel', event => {
            event.preventDefault();
            // Browsers count in pixels, lines or pages. A notch of a usual wheel is about a hundred pixels.
            const pixels = event.deltaY * [1, 33, 400][event.deltaMode];
            this.enlarge(clamp(-pixels / 100, -3, 3));
        }, {passive: false});
        canvas.addEventListener('pointerdown', event => {
            canvas.setPointerCapture(event.pointerId);
            this.pointers.set(event.pointerId, {x: event.clientX, y: event.clientY, moves: event.button !== 0 || event.shiftKey});
        });
        for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'])
            canvas.addEventListener(end, event => this.pointers.delete(event.pointerId));
        canvas.addEventListener('pointermove', event => this.drag(event));
        canvas.addEventListener('keydown', event => {
            const action = {
                ArrowLeft: () => this.turn(-DEGREES_PER_KEY, 0),
                ArrowRight: () => this.turn(DEGREES_PER_KEY, 0),
                ArrowUp: () => this.turn(0, -DEGREES_PER_KEY),
                ArrowDown: () => this.turn(0, DEGREES_PER_KEY),
                '+': () => this.enlarge(1),
                '-': () => this.enlarge(-1)
            }[event.key];
            if (!action || !this.model || event.ctrlKey || event.metaKey || event.altKey)
                return;
            event.preventDefault();
            action();
        });
    }

    /** One finger or the left button turns the animal. Two fingers enlarge and move it, any other button moves it. */
    drag(event) {
        const pointer = this.pointers.get(event.pointerId);
        if (!pointer || !this.model)
            return;
        const right = event.clientX - pointer.x;
        const down = event.clientY - pointer.y;
        if (this.pointers.size === 2) {
            const other = [...this.pointers.entries()].find(([id]) => id !== event.pointerId)[1];
            const before = Math.hypot(pointer.x - other.x, pointer.y - other.y);
            const after = Math.hypot(event.clientX - other.x, event.clientY - other.y);
            if (before > 0)
                this.zoomTo(this.zoom * after / before);
            this.move(right / 2, down / 2);
        } else if (pointer.moves) {
            this.move(right, down);
        } else {
            this.turn(right * DEGREES_PER_PIXEL, down * DEGREES_PER_PIXEL);
        }
        pointer.x = event.clientX;
        pointer.y = event.clientY;
    }

    // ---- drawing

    /** Asks for one more picture. While something moves, each picture asks for the next. */
    redraw() {
        if (!this.waiting)
            this.waiting = requestAnimationFrame(now => this.frame(now));
    }

    frame(now) {
        this.waiting = 0;
        // A page in the background gets no pictures. Afterwards the animal goes on where it was.
        const passed = Math.min((now - (this.drawn || now)) / 1000, 0.1);
        this.drawn = now;
        if (this.model) {
            const moving = this.animated || this.settling > 0;
            if (moving)
                this.clock += passed;
            this.settling = Math.max(0, (this.settling || 0) - passed);
            this.mouth = clamp(this.mouth + (this.mouthOpen ? passed : -passed) / OPENING, 0, 1);
            if (this.turning && this.pointers.size === 0)
                this.yaw = (this.yaw + passed * DEGREES_PER_SECOND) % 360;
            if (moving || this.turning)
                this.redraw();
            else
                this.drawn = 0;
        }
        this.draw();
    }

    pose() {
        const pose = restingPose(this.model.bones.length);
        if (this.clip)
            applyClip(this.clip, this.clock, 1, pose);
        if (this.left) {
            const share = (this.clock - this.changed) / BLENDING;
            if (share >= 1)
                this.left = null;
            else
                for (let i = 0; i < pose.length; i++)
                    pose[i] = this.left[i] + share * (pose[i] - this.left[i]);
        }
        if (this.mouth > 0 && this.model.clips.gape)
            applyClip(this.model.clips.gape, this.clock, this.mouth, pose);
        return pose;
    }

    draw() {
        const gl = this.gl;
        const pixels = Math.min(window.devicePixelRatio || 1, MOST_PIXELS_PER_POINT);
        const width = Math.max(1, Math.round(this.canvas.clientWidth * pixels));
        const height = Math.max(1, Math.round(this.canvas.clientHeight * pixels));
        if (this.canvas.width !== width || this.canvas.height !== height) {
            this.canvas.width = width;
            this.canvas.height = height;
        }
        gl.viewport(0, 0, width, height);
        gl.clearColor(0, 0, 0, 0);
        gl.depthMask(true);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        if (!this.model)
            return;

        this.bindTexture();
        const {solid, clear} = this.faces(this.view(), width / pixels, height / pixels);
        gl.disable(gl.BLEND);
        gl.uniform1i(this.clearSwitch, 0);
        this.drawFaces(solid);
        // One can see through these, so the farthest come first.
        clear.sort((a, b) => a.near - b.near);
        gl.enable(gl.BLEND);
        gl.uniform1i(this.clearSwitch, 1);
        this.drawFaces(clear);
    }

    /** From the units of the model to blocks to the right, up and towards the viewer. The model looks towards negative Z. */
    view() {
        const look = this.look;
        const size = look.size / UNITS_PER_BLOCK;
        const towards = [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0];
        const turned = multiply(multiply(towards, rotation(radians(-this.tip), 0, 0)), rotation(0, radians(180 - this.yaw), 0));
        return multiply(turned, [size, 0, 0, 0, 0, size, 0, -look.up, 0, 0, size, look.ahead]);
    }

    /** All faces as they are now, with their light. */
    faces(view, width, height) {
        const pose = this.pose();
        const look = this.look;
        const scale = Math.min(width / look.width, height / look.height) * this.zoom;
        const toX = 2 * scale / width;
        const toY = 2 * scale / height;
        const atX = 2 * this.across / width;
        const atY = -2 * this.down / height;
        // Nothing reaches farther than a few of its lengths, tentacles included.
        const toDepth = -0.1 / Math.max(look.width, look.height);
        const solid = [];
        const clear = [];
        const matrices = [];
        this.model.bones.forEach((bone, index) => {
            const own = boneMatrix(bone, pose, index * POSE_VALUES);
            matrices[index] = bone.parent < 0 ? multiply(view, own) : multiply(matrices[bone.parent], own);
            if (!bone.faces || bone.only && (bone.only === 'male') !== look.male)
                return;
            const m = matrices[index];
            const c = bone.corners;
            const places = new Float64Array(c.length / 5 * 3);
            for (let from = 0, to = 0; from < c.length; from += 5, to += 3)
                for (let row = 0; row < 3; row++)
                    places[to + row] = m[row * 4] * c[from] + m[row * 4 + 1] * c[from + 1] + m[row * 4 + 2] * c[from + 2] + m[row * 4 + 3];
            const list = this.species.jelly || bone.clear ? clear : solid;
            for (let face = 0; face < bone.faces.length; face += 4) {
                const corners = bone.faces.slice(face, face + 4);
                const light = lightOn(places, corners);
                const data = [];
                let near = 0;
                for (const corner of corners) {
                    const [x, y, z] = [places[corner * 3], places[corner * 3 + 1], places[corner * 3 + 2]];
                    near += z;
                    data.push(x * toX + atX, y * toY + atY, clamp(z * toDepth, -1, 1), c[corner * 5 + 3], c[corner * 5 + 4], light);
                }
                list.push({near, data});
            }
        });
        return {solid, clear};
    }

    drawFaces(faces) {
        if (faces.length === 0)
            return;
        const gl = this.gl;
        const buffer = new Float32Array(faces.length * 6 * FLOATS_PER_CORNER);
        let to = 0;
        for (const {data} of faces)
            for (const corner of [0, 1, 2, 0, 2, 3])
                for (let i = 0; i < FLOATS_PER_CORNER; i++)
                    buffer[to++] = data[corner * FLOATS_PER_CORNER + i];
        gl.bufferData(gl.ARRAY_BUFFER, buffer, gl.STREAM_DRAW);
        gl.drawArrays(gl.TRIANGLES, 0, faces.length * 6);
    }

    bindTexture() {
        const gl = this.gl;
        const name = this.look.texture;
        if (this.textures.has(name)) {
            gl.bindTexture(gl.TEXTURE_2D, this.textures.get(name));
            return;
        }
        const texture = gl.createTexture();
        this.textures.set(name, texture);
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.images[name]);
        for (const [setting, value] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
            gl.texParameteri(gl.TEXTURE_2D, setting, value);
    }
}

/** How bright a face is, on the side that the viewer sees. By Newell's method, which a corner that comes twice does not disturb. */
function lightOn(places, corners) {
    let [nx, ny, nz] = [0, 0, 0];
    for (let i = 0; i < 4; i++) {
        const a = corners[i] * 3;
        const b = corners[(i + 1) % 4] * 3;
        nx += (places[a + 1] - places[b + 1]) * (places[a + 2] + places[b + 2]);
        ny += (places[a + 2] - places[b + 2]) * (places[a] + places[b]);
        nz += (places[a] - places[b]) * (places[a + 1] + places[b + 1]);
    }
    const length = Math.hypot(nx, ny, nz) * (nz < 0 ? -1 : 1) || 1;
    const sum = LIGHTS.reduce((light, [x, y, z]) => light + Math.max(0, (nx * x + ny * y + nz * z) / length), 0);
    return Math.min(1, sum * 0.6 + 0.4);
}
