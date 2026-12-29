// Run from the package root: node scripts/perf/math-bench.mjs (env RUNS, N, FILTER; flags below).
// CPU per call for every exported static and namespace function, over the typed arrays callers pass: Float32Array
// values, and Float64Array for Vector3d, Matrix4d, BoxShape and Destiny's maths. Prints, per function, the median and
// spread of ns per call over RUNS runs, and a checksum of what the function returned and wrote, so a build before a
// change and one after can be shown to compute the same bytes.
//
//   RUNS    timed runs per function (default 7)
//   N       most calls per run (default 200000); a slow function gets fewer, enough to fill BUDGET_MS (default 10)
//   FILTER  a regular expression on the function's name ("^Vector3\\.", "Matrix.invert$")
//   --save file.json      write the figures
//   --compare file.json   print each function beside the saved figures; exits 1 when a checksum differs
//   --allocs              also measure heap bytes allocated per call, twice: "B/call" with each number argument
//                         worked out in the loop, a raw double, and "B/heap" with each already a number on the
//                         heap, as a function's own parameters are when it is called without being inlined. A
//                         function too long to inline shows 16 bytes for each number argument under B/call, which
//                         is its caller putting the double on the heap, and nothing under B/heap. One that shows
//                         bytes under B/heap allocates in its own body.
//   --poly                first feed every function the other element type too (Float64Array for Float32Array and
//                         the reverse), to show what sharing one function between the two costs
//   --verify              check the inputs instead of timing: reads or writes past an array's end, NaN results,
//                         outputs left untouched and tests that return false
//   --only                run nothing but the FILTER's functions, checksums included: what a function costs when no
//                         other caller has fed it or its callees another element type. The total checksum then
//                         covers those functions alone.
//   --sort                print slowest first
//
// The checksum is taken first, for every function in one fixed order, with exact inputs: it does not depend on RUNS,
// N or FILTER. The timed loop then calls the function with the same arguments, restored every CHUNK calls so an
// in-place function does not run away, and nudged by 1e-7 each call so a pure function cannot be hoisted out of the
// loop. The loop allocates nothing; `baseline.*` rows give what the loop itself costs.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";

const RUNS = +(process.env.RUNS || 7), N = +(process.env.N || 200000), BUDGET_MS = +(process.env.BUDGET_MS || 10);
const FILTER = process.env.FILTER ? new RegExp(process.env.FILTER) : null;
const CHUNK = 256, CHECKSUM_CALLS = 8;
const argv = process.argv.slice(2);
const flag = name => argv.includes(name);
const option = name => (argv.includes(name) ? argv[argv.indexOf(name) + 1] : null);
const SAVE = option("--save"), COMPARE = option("--compare");
const ALLOCS = flag("--allocs"), POLY = flag("--poly"), VERIFY = flag("--verify"), SORT = flag("--sort");
const ONLY = flag("--only") && FILTER !== null;

const src = "../../src/";
const math = await import(src + "index.js");
const { random } = await import(src + "random.js");

// ---------------------------------------------------------------------------------------------------------------
// Inputs. One small scene, so the tests hit: a box, a sphere and an ellipsoid about the origin, a ray along +x from
// x = -5 that passes through all three, and a triangle across it at x = 1.
// ---------------------------------------------------------------------------------------------------------------

function unit(v)
{
    const l = Math.hypot(v[0], v[1], v[2], v.length > 3 ? v[3] : 0);
    return v.map(x => x / l);
}

/** A row-vector matrix: scale, then the quaternion's rotation, then the translation. */
function trs(q, s, t)
{
    const [ x, y, z, w ] = q;
    return [
        s[0] * (1 - 2 * (y * y + z * z)), s[0] * 2 * (x * y + z * w), s[0] * 2 * (x * z - y * w), 0,
        s[1] * 2 * (x * y - z * w), s[1] * (1 - 2 * (x * x + z * z)), s[1] * 2 * (y * z + x * w), 0,
        s[2] * 2 * (x * z + y * w), s[2] * 2 * (y * z - x * w), s[2] * (1 - 2 * (x * x + y * y)), 0,
        t[0], t[1], t[2], 1
    ];
}

function mul(a, b)
{
    const out = new Array(16);
    for (let r = 0; r < 4; r++)
    {
        for (let c = 0; c < 4; c++)
        {
            let sum = 0;
            for (let k = 0; k < 4; k++) sum += a[r * 4 + k] * b[k * 4 + c];
            out[r * 4 + c] = sum;
        }
    }
    return out;
}

const qa = unit([ 0.2, -0.3, 0.1, 0.9 ]), qb = unit([ -0.4, 0.1, 0.5, 0.7 ]);
const qc = unit([ 0.1, 0.6, -0.2, 0.75 ]), qd = unit([ 0.5, 0.5, -0.1, 0.6 ]);
const n3 = unit([ 0.267, 0.535, 0.802 ]), n3b = unit([ -0.6, 0.1, 0.79 ]);
const tangentT = unit([ 0.9, -0.3, 0.1 ]);
const tangentB = unit([ n3[1] * tangentT[2] - n3[2] * tangentT[1], n3[2] * tangentT[0] - n3[0] * tangentT[2],
    n3[0] * tangentT[1] - n3[1] * tangentT[0] ]);
const ma = trs(qa, [ 1.5, 2, 0.5 ], [ 1.1, 0.7, -0.4 ]), mb = trs(qb, [ 0.8, 1.2, 1.1 ], [ -2, 0.5, 3 ]);
const mr = trs(qa, [ 1, 1, 1 ], [ 0, 0, 0 ]);
const mv = trs(qc, [ 1, 1, 1 ], [ 0.3, -0.2, 12 ]);
const mp = [ 1.2, 0, 0, 0, 0, 1.9, 0, 0, 0, 0, 100 / (0.1 - 100), -1, 0, 0, 0.1 * 100 / (0.1 - 100), 0 ];
const GRID = 8;

const VALUES = {
    v2a: [ 0.3, -1.2 ], v2b: [ 1.1, 0.7 ], v2c: [ -0.6, 0.4 ], v2s: [ 1.5, 2 ], p2: [ 0.3, 0.6 ],
    v3a: [ 0.3, -1.2, 2.5 ], v3b: [ 1.1, 0.7, -0.4 ], v3c: [ -0.6, 0.4, 0.9 ], v3d: [ 2.0, -0.3, 0.1 ],
    v3s: [ 1.5, 2, 0.5 ], v3small: [ 0.01, 0.02, 0.03 ], p3: [ 0.3, 0.6, 0.9 ], pos3: [ 0.2, 0.1, -0.3 ],
    far3: [ 9, 8, 7 ], neg3: [ -9, -8, -7 ], n3, n3b, nT: tangentT, nB: tangentB, up: [ 0, 1, 0 ], eye: [ 0.3, 2, -10 ], at: [ 0, 0, 0 ],
    axisX: [ 1, 0, 0 ], axisY: [ 0, 1, 0 ], axisZ: [ 0, 0, 1 ],
    v4a: [ 0.3, -1.2, 2.5, 0.8 ], v4b: [ 1.1, 0.7, -0.4, 1.3 ], v4c: [ -0.6, 0.4, 0.9, -0.2 ], p4: [ 0.3, 0.6, 0.9, 1 ],
    qa, qb, qc, qd,
    ma, mb, mr, mv, mp, mvp: mul(mv, mp),
    m3a: [ 1.5, 0.2, 0, -0.3, 2, 0, 0.7, -0.4, 1 ], m3b: [ 0.8, -0.1, 0, 0.4, 1.2, 0, -2, 0.5, 1 ],
    m3r: [ mr[0], mr[1], mr[2], mr[4], mr[5], mr[6], mr[8], mr[9], mr[10] ],
    box: [ -1, -2, -3, 2, 3, 4 ], boxb: [ 0, 0, 0, 3, 3, 3 ], lo: [ -1, -2, -3 ], hi: [ 2, 3, 4 ],
    lob: [ 0, 0, 0 ], hib: [ 3, 3, 3 ],
    sph: [ 0.5, 0.2, -0.1, 2 ], sphb: [ 1, 1, 1, 1.5 ], sphs: [ 0.6, 0.3, 0, 0.5 ],
    rayo: [ -5, 0.2, 0.3 ], rayd: unit([ 1, 0.01, -0.02 ]), ray: [ -5, 0.2, 0.3, ...unit([ 1, 0.01, -0.02 ]) ],
    segend: [ 5, 0.3, 0.1 ],
    plane: [ ...n3, -0.5 ], planeb: [ ...n3b, 1.5 ],
    ell: [ 2, 1.5, 1, 0.5, 0.2, -0.1 ], ellb: [ 1, 2, 3, 1, 1, 1 ], ellc: [ 0.5, 0.2, -0.1 ], ellr: [ 2, 1.5, 1 ],
    col: [ 0.2, 0.5, 0.8, 1 ], colb: [ 0.9, 0.1, 0.4, 0.5 ], hsv: [ 200, 0.5, 0.8 ],
    f43: [ ma[0], ma[1], ma[2], ma[4], ma[5], ma[6], ma[8], ma[9], ma[10], ma[12], ma[13], ma[14] ],
    t0: [ 1, -2, -2 ], t1: [ 1, 3, -2 ], t2: [ 1, 0, 4 ], e1: [ 0, 5, 0 ], e2: [ 0, 2, 6 ], tp: [ 1, 0.2, 0.3 ],
    tri9: [ 0.5, -2, -2, 0.5, 3, -2, 0.5, 0, 4 ],
    r0: [ 1, -2, -2 ], r1: [ 1, 3, -2 ], r2: [ 1, 3, 4 ], r3: [ 1, -2, 4 ],
    sp: [ -4, 0.2, 0.3 ], sv: [ 6, 0, 0 ],
    bc: [ -1, -1.5, -0.5 ], bx: [ 2, 0, 0 ], by: [ 0, 2, 0 ], bz: [ 0, 0, 2 ],
    viewport: [ 0, 0, 800, 600, 0, 1 ], screen: [ 400, 300, 0.5 ],
    packed4: [ 0.3, 0.6, 0.2, 0.7 ], unorm4: [ 0.3, 0.6, 0.2, 0.7 ],
    pts2: Array.from({ length: 2 * 64 }, (_, i) => Math.sin(i * 1.7) * 3),
    pts3: Array.from({ length: 3 * 64 }, (_, i) => Math.sin(i * 1.7) * 3),
    pts4: Array.from({ length: 4 * 64 }, (_, i) => Math.sin(i * 1.7) * 3),
    bones: [ 0, 1, 2, 3 ].flatMap(i => { const m = trs(qa, [ 1, 1, 1 ], [ i, 0, 0 ]); return [ m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10], m[12], m[13], m[14] ]; }),
    positions: Array.from({ length: GRID * GRID * 3 }, (_, i) =>
    {
        const v = (i / 3) | 0, x = v % GRID, y = (v / GRID) | 0;
        return i % 3 === 0 ? x : i % 3 === 1 ? y : Math.sin(x * 0.9) * Math.cos(y * 0.7);
    }),
    uvs: Array.from({ length: GRID * GRID * 2 }, (_, i) => (i % 2 === 0 ? ((i / 2) | 0) % GRID : (((i / 2) | 0) / GRID) | 0) / (GRID - 1)),
    normals: Array.from({ length: GRID * GRID }, (_, v) => unit([ 0.1 * Math.sin(v), 0.1 * Math.cos(v), 1 ])).flat(),
    tangents: Array.from({ length: GRID * GRID }, (_, v) => unit([ 1, 0, -0.1 * Math.sin(v) ])).flat(),
    binormals: Array.from({ length: GRID * GRID }, (_, v) => unit([ 0, 1, -0.1 * Math.cos(v) ])).flat(),
    half2: [ 0x3a00, 0xbc00 ], half3: [ 0x3a00, 0xbc00, 0x4100 ], half4: [ 0x3a00, 0xbc00, 0x4100, 0x3800 ]
};

const INDICES = [];
for (let y = 0; y < GRID - 1; y++)
{
    for (let x = 0; x < GRID - 1; x++)
    {
        const i = y * GRID + x;
        INDICES.push(i, i + 1, i + GRID, i + 1, i + GRID + 1, i + GRID);
    }
}

/** Module-level callbacks and objects the odd signatures take; each is made once. */
function scaleCallback(out, v, arg)
{
    out[0] = v[0] * arg;
    out[1] = v[1] * arg;
}

const SPECIALS = {
    fn: () => scaleCallback,
    fov: () => ({ upDegrees: 40, downDegrees: 45, leftDegrees: 50, rightDegrees: 48 }),
    mt: () => random.mt19937(1234),
    indices: () => Uint16Array.from(INDICES),
    opts: () => ({ uvHandedness: "right" }),
    points: F32 => Array.from({ length: 8 }, (_, i) => F32.from([ Math.sin(i * 1.7) * 3, Math.cos(i * 2.3) * 2, Math.sin(i * 0.9 + 1) * 4 ])),
    triangles: F32 => Array.from({ length: 16 }, (_, i) => ({ vertices: [ F32.from([ i, 0, 1 ]), F32.from([ i + 1, 2, -1 ]), F32.from([ i, 3, 0.5 ]) ] })),
    boneBounds: F32 => [ [ 0, F32.from([ -1, -1, -1, 1, 1, 1 ]) ], [ 2, F32.from([ 0, 0, 0, 2, 1, 1 ]) ], [ 7, F32.from([ -3, 0, 0, -2, 1, 1 ]) ] ],
    boneBoundsOut: () => [],
    items: F32 => Array.from({ length: 12 }, (_, i) =>
    {
        const bounds = F32.from([ i, 0, 0, i + 1, 1, 1 ]), bone = i % 4 - 1;
        return { GetBounds: () => bounds, GetBoneIndex: () => bone };
    }),
    mesh: () =>
    {
        const packed = Array.from({ length: GRID * GRID * 4 }, (_, i) => 0.1 + 0.8 * Math.abs(Math.sin(i * 1.3)));
        const position = Float32Array.from(VALUES.positions);
        const mesh = { vertex: { position, tangent: packed, normal: null, binormal: null } };
        mesh.restore = () =>
        {
            mesh.vertex.tangent = packed;
            mesh.vertex.normal = null;
            mesh.vertex.binormal = null;
        };
        return mesh;
    },
    boxShape: (F32, F64) => math.BoxShape.fromCornerAxes(new F64(51), VALUES.bc, VALUES.bx, VALUES.by, VALUES.bz),
    noise: () => math.TriPerlinNoise.fromSeed(1234)
};

// ---------------------------------------------------------------------------------------------------------------
// Arguments. A token is a number ("0.6", jittered; "3i", an integer, left alone), null/true/false/undef, an output
// ("o3": Float32Array(3) of zeros; "O3" Float64Array; "u3" Uint16Array), a value from VALUES ("v3a"; "Dv3a" as
// Float64Array; "Uhalf3" as Uint16Array; "Av3a" a plain array) or "@name" from SPECIALS. A function's tokens come
// from OVERRIDES when it is there, else from its parameter names, through its group's map and then COMMON.
// ---------------------------------------------------------------------------------------------------------------

const COMMON = {
    x: "0.3", y: "-1.2", z: "2.5", w: "0.8", s: "0.37", t: "0.37", u: "0.25", f: "1.7", angle: "0.6", degrees: "35",
    radians: "0.6", epsilon: "1e-5", radius: "2", scale: "1.5", yaw: "0.4", pitch: "-0.3", roll: "0.2",
    near: "0.1", far: "100", zn: "0.1", zf: "100", zNear: "0.1", zFar: "100", aspect: "1.6", fovy: "0.9",
    fovyDegrees: "50", left: "-1", right: "1", bottom: "-1", top: "1", l: "-1", r: "1", width: "800", height: "600",
    sx: "1.5", sy: "2", sz: "0.5", value: "0.37", seed: "1234i", count: "64i", stride: "3i", offset: "0i",
    m: "ma", mat: "ma", q: "qa", box: "box", sphere: "sph", ray: "ray", plane: "plane", axis: "n3", normal: "n3",
    point: "v3a", pos: "v3a", min: "lo", max: "hi", minBounds: "lo", maxBounds: "hi", tf: "ma",
    rayOrigin: "rayo", rayDir: "rayd", rayPos: "rayo", ellipsoidCenter: "ellc", ellipsoidRadii: "ellr",
    outVec3: "o3", translation: "v3b", scaling: "v3s", rotation: "qa", center: "pos3", input: "ma"
};

const vector = (n, a, b, c) => ({ out: "o" + n, a, b, c, v1: a, v2: b, v: a });
const GROUPS = {
    Vector2: { ...vector(2, "v2a", "v2b", "v2c"), origin: "v2c", m: "m3a", value: "p2" },
    Vector3: { ...vector(3, "v3a", "v3b", "v3c"), d: "v3d", origin: "v3c", m: "ma", value: "p3", t1: "v3c", t2: "v3d", vec: "v3a", p0: "v3c", n: "n3" },
    Vector4: { ...vector(4, "v4a", "v4b", "v4c"), value: "p4", xyz: "v3a" },
    Vector3d: { out: "O3", a: "Dv3a", b: "Dv3b", c: "1.7" },
    Quaternion: { out: "o4", a: "qa", b: "qb", c: "qc", d: "qd", q1: "qa", q2: "qb", m: "mr", v: "n3", v1: "n3", v2: "n3b", input: "qa", length: "1.7" },
    Matrix: { out: "o16", a: "ma", b: "mb", v: "v3a", z: "n3", v1: "n3", v2: "n3b" },
    Matrix3: { out: "o9", a: "m3a", b: "m3b", m: "m3a", v: "v2a" },
    Matrix4d: { result: "O16", mat: "Dma", m0: "Dma", m1: "Dmb" },
    Plane: { out: "o4", p: "plane", a: "plane", b: "planeb", v: "v3a", div: "1.7" },
    Ray: { out: "o9", r: "ray", sphere: "sph" },
    Sphere: { out: "o4", s: "sph", a: "sph", b: "sphb", other: "sphs", packedSphere: "sph", cx: "0.5", cy: "0.2", cz: "-0.1" },
    AxisAlignedBox: {
        out: "o6", a: "box", b: "boxb", other: "boxb", s: "sph", e: "ell", by: "v3small", packedSphere: "sph",
        outFlat24: "o24", outIntersection: "o3", minX: "-1", minY: "-2", minZ: "-3", maxX: "2", maxY: "3", maxZ: "4"
    },
    AxisAlignedEllipsoid: { out: "o6", e: "ell", a: "ell", b: "ellb", s: "sph", by: "v3small", radii: "ellr", scale: "v3s", inner: "true" },
    Color: { out: "o4", a: "col", b: "colb", value: "col", srgb: "col", linear: "col", rgb: "col", hsv: "hsv", saturation: "0.5", dw: "2164211744i", r: "0.2", g: "0.5" },
    scalar: {
        min: "0", max: "1", a: "0.3", b: "0.9", v: "0.37", x: "0.37", length: "1.5", lambda: "2.5", dt: "0.016",
        v1: "0.3", v2: "0.9", l: "0.4", r: "-0.2", p0: "0.3", p1: "0.9", p2: "1.2", pm1: "0.1", mu: "0", deviation: "1",
        a0: "0", a1: "1", b0: "10", b1: "20", m: "3", hi: "100i", lo: "10i", n: "64i", engine: "@mt"
    },
    boundingBox: { out: "o3", otherMin: "lob", otherMax: "hib", pos: "pos3" },
    boundingSphere: { out: "o3", pos: "pos3" },
    geometry: {}, tangents: {}, polynomial: {}, random: {}, TriPerlinNoise: {}, BoxShape: {}, Float4x3: {},
    Float_16: {}, Vector2_16: {}, Vector3_16: {}, Vector4_16: {}, initializeMath: {}
};

const sixteen = "1.5 0.2 0.1 0 -0.3 2 0.4 0 0.7 -0.4 1 0 1.1 0.7 -0.4 1";
const nine = "1.5 0.2 0 -0.3 2 0 0.7 -0.4 1";
const OVERRIDES = {
    "Vector2.forEach": "pts2 2i 0i 0i @fn 1.01", "Vector2.barycentric": "o2 v2a v2b v2c 0.25 0.35",
    "Vector2.equals": "v2a v2b 1e-5", "Vector2.cross": "o3 v2a v2b", "Vector2.random": "o2 1.5", "Vector2.transformMat3": "o2 v2a m3a",
    "Vector3.forEach": "pts3 3i 0i 0i @fn 1.01", "Vector3.barycentric": "o3 v3a v3b v3c 0.25 0.35",
    "Vector3.equals": "v3a v3b 1e-5", "Vector3.random": "o3 1.5", "Vector3.transformMat3": "o3 v3a m3a",
    "Vector3.sphereBoundProbe": "pos3 2 rayo rayd", "Vector3.angleFromNormalized": "n3 n3b",
    "Vector3.computeBoundingSphere": "o3 pts3 0i 3i 64i", "Vector3.clampLength": "o3 v3a 1.5",
    "Vector3.project": "o3 v3a mvp viewport", "Vector3.unproject": "o3 screen ma viewport",
    "Vector3.getDirectionFit": "n3 n3b", "Vector3.getDistanceFit": "1 10 v3a",
    "Vector3.transformQuat": "o3 v3a qa", "Vector3.rotatedBasisQuaternion": "o3 1i qa",
    "Vector3.rotatedBasisMatrix": "o3 1i ma", "Vector3.fromSpherical": "o3 0.5 0.7 2",
    "Vector3.exponentialDecayPosition": "o3 v3a v3b v3c 2 0.5 0.37",
    "Vector3.exponentialDecayPositionPow": "o3 v3a v3b v3c 2 0.5 0.37 0.8",
    "Vector3.exponentialDecayVelocity": "o3 v3b v3c 2 0.5 0.37", "Vector3.exponentialDecayVelocityPow": "o3 v3b v3c 0.5 0.8",
    "Vector3.toYawPitch": "o2 v3a", "Vector3.toYawPitchDegrees": "o2 v3a", "Vector3.reflect": "o3 v3a n3",
    "Vector3.projectOnPlane": "o3 v3a v3c n3", "Vector3.rotateToPlane": "o3 v3a v3c n3",
    "Vector3.directX.rotate": "o3 v3a qa", "Vector3.directX.lengthEst": "v3a",
    "Vector4.forEach": "pts4 4i 0i 0i @fn 1.01", "Vector4.equals": "v4a v4b 1e-5", "Vector4.random": "o4 1.5",
    "Vector4.transformQuat": "o4 v4a qa", "Vector4.fromVector3": "o4 v3a 0.8",
    "Vector3d.asVector3": "o3 Dv3a",
    "Vector2_16.set": "u2 0.3 -1.2", "Vector2_16.fromVector2": "u2 v2a", "Vector2_16.toVector2": "o2 Uhalf2",
    "Vector3_16.set": "u3 0.3 -1.2 2.5", "Vector3_16.fromVector3": "u3 v3a", "Vector3_16.toVector3": "o3 Uhalf3",
    "Vector4_16.set": "u4 0.3 -1.2 2.5 0.8", "Vector4_16.fromVector4": "u4 v4a", "Vector4_16.toVector4": "o4 Uhalf4",
    "Float_16.float32To16": "0.37", "Float_16.float32To16At": "v4a 2i", "Float_16.float16To32": "14848i",
    "Float_16.float16To32IEEE": "14848i",
    "Float_16.exactEquals": "14848i 14848i",
    "Float4x3.fromMatrix": "ma", "Float4x3.toMatrix": "o16 f43",
    "Quaternion.rotationQuaternion": "o4 n3 0.6 undef", "Quaternion.toYawPitchRoll": "o3 qa",
    "Quaternion.toYawPitchRollDegrees": "o3 qa", "Quaternion.getAxisAngle": "o3 qa",
    "Quaternion.getAxisAngleDegrees": "o3 qa", "Quaternion.fromMatrix3": "o4 m3r", "Quaternion.pow": "o4 qa 1.7",
    "Quaternion.setAxes": "o4 axisZ axisX axisY", "Quaternion.equals": "qa qb 1e-5", "Quaternion.scale": "o4 qa 1.7",
    "Quaternion.divide": "o4 qa 1.7", "Quaternion.setAxisAngle": "o4 n3 0.6", "Quaternion.setAxisAngleDegrees": "o4 n3 35",
    "Quaternion.directX.fromMatrix": "o4 mr", "Quaternion.dot": "qa qb", "Quaternion.slerp": "o4 qa qb 0.37",
    "Quaternion.sqrt": "o4 qa",
    "Matrix.set": "o16 " + sixteen, "Matrix.fromValues": sixteen, "Matrix.getX": "o3 ma", "Matrix.getY": "o3 ma",
    "Matrix.getZ": "o3 ma", "Matrix.getTranslation": "o3 ma", "Matrix.getScaling": "o3 ma",
    "Matrix.rotationMatrix": "o16 qa undef", "Matrix.scale": "o16 ma 1.7", "Matrix.divide": "o16 ma 1.7",
    "Matrix.fromTransformationCentered": "o16 v3c qb v3s v3d qa v3b",
    "Matrix.fromTransformation2D": "o16 v2c 0.3 v2s v2b 0.6 v2a",
    "Matrix.lookAt": "o16 eye at up", "Matrix.targetTo": "o16 eye at up", "Matrix.directX.lookAtLH": "o16 eye at up",
    "Matrix.directX.perspectiveRH": "o16 1.6 0.9 0.1 100", "Matrix.directX.decompose": "o3 o4 o3 ma",
    "Matrix.transformCoord": "o3 v3a ma", "Matrix.transformNormal": "o3 v3a ma", "Matrix.transform": "o4 v4a ma",
    "Matrix.transformVector4": "o4 v4a ma", "Matrix.transformVector3": "o4 v3a ma", "Matrix.transformVector2": "o4 v2a ma",
    "Matrix.transformByTranspose": "o4 v4a ma", "Matrix.transformCoords": "o192 0i 3i pts3 0i 3i 64i ma",
    "Matrix.decompose": "o3 o4 o3 ma", "Matrix.decomposeSigned": "o3 o4 o3 ma",
    "Matrix.decomposeMirrorAware": "o3 o4 o3 ma 0i", "Matrix.deconstructProjection": "o4 mp",
    "Matrix.copyFrom3x4": "o16 f43", "Matrix.copyFrom3x4Granny": "o16 f43", "Matrix.transposeSizeInBytes": "o16 ma 64i",
    "Matrix.translateAfter": "o16 ma v3b", "Matrix.translateBefore": "o16 v3b ma", "Matrix.rotateAfter": "o16 ma qb",
    "Matrix.rotateBefore": "o16 qb ma", "Matrix.changeBase": "o16 n3 up", "Matrix.setTranslation": "o16 ma v3b",
    "Matrix.fromMatrix3": "o16 m3a", "Matrix.fromRotationTranslation": "o16 qa v3b",
    "Matrix.fromRotationTranslationScaleOrigin": "o16 qa v3b v3s v3c", "Matrix.equals": "ma mb 1e-5",
    "Matrix.multiplyScalarAndAdd": "o16 ma mb 1.7", "Matrix.perspectiveFromFieldOfView": "o16 @fov 0.1 100",
    "Matrix.scaleBefore": "o16 v3s ma", "Matrix.rotateAxisAngleBefore": "o16 n3 0.6 ma",
    "Matrix.rotateAxisAngleBeforeDegrees": "o16 n3 35 ma", "Matrix._normalizeAxis": "v3a", "Matrix.arcFromForward": "o16 n3",
    "Matrix.perspectiveOffCenter": "o16 -1 1 -1 1 0.1 100", "Matrix.orthoZO": "o16 -1 1 -1 1 0.1 100",
    "Matrix.orthoCentered": "o16 4 3 0.1 100", "Matrix.fromScalingValues": "o16 1.5 2 0.5",
    "Matrix.scalingMatrix": "o16 1.5 2 0.5", "Matrix.translationMatrix": "o16 0.3 -1.2 2.5",
    "Matrix.fromTranslationValues": "o16 0.3 -1.2 2.5", "Matrix.isMirrored": "ma", "Matrix.fromQuat": "o16 qa",
    "Matrix3.set": "o9 " + nine, "Matrix3.fromValues": nine, "Matrix3.fromMatrix": "o9 ma",
    "Matrix3.normalFromMatrix": "o9 ma", "Matrix3.equals": "m3a m3b 1e-5", "Matrix3.fromQuat": "o9 qa",
    "Matrix3.multiplyScalar": "o9 m3a 1.7", "Matrix3.multiplyScalarAndAdd": "o9 m3a m3b 1.7",
    "Matrix4d.transform": "O4 Dv4a Dma", "Matrix4d.toMatrix": "o16 Dma", "Matrix4d.fromMatrix": "O16 ma",
    "Plane.fromValues": "0.267 0.535 0.802 -0.5", "Plane.fromPointNormal": "o4 v3a n3",
    "Plane.fromPoints": "o4 v3a v3b v3c", "Plane.intersectLine": "o3 plane v3a far3",
    "Plane.intersectSegment": "O3 O1 Dfar3 Dneg3 Dplane", "Plane.multiplyScalar": "o4 plane 1.5",
    "Ray.fromValues": "-5 0.2 0.3 1 0 0", "Ray.fromOriginDirection": "o6 rayo rayd", "Ray.copy": "o6 ray",
    "Ray.fromProjectionCoord": "0.1 -0.2 mp mv o3 o3", "Ray.at": "o3 ray 3.7", "Ray.closestPointToPoint": "o3 ray v3a",
    "Ray.distanceToPoint": "ray v3a", "Ray.squaredDistanceToSegment": "ray v3a v3b o3 o3", "Ray.transform": "o6 ray ma",
    "Ray.intersectsEllipsoid": "ray ellc ellr", "Ray.intersectEllipsoid": "o9 ray ellc ellr",
    "Ray.intersectTriangle": "o9 ray t0 t1 t2",
    "Sphere.fromValues": "0.5 0.2 -0.1 2", "Sphere.set": "o4 0.5 0.2 -0.1 2", "Sphere.includePoint": "sph far3",
    "Sphere.includeSphere": "sph sphb", "Sphere.isPointInside": "sph pos3", "Sphere.fromCenterRadius": "o4 pos3 2",
    "AxisAlignedBox.growScalar": "box 0.01", "AxisAlignedBox.scale": "box 1.01", "AxisAlignedBox.includePoint": "box far3",
    "AxisAlignedBox.isPointInside": "box pos3", "AxisAlignedBox.closestPoint": "o3 box far3",
    "AxisAlignedBox.fromCenterRadius": "o6 pos3 2", "AxisAlignedBox.intersection": "o6 box boxb",
    "AxisAlignedEllipsoid.fromCenterRadii": "ellc ellr", "AxisAlignedEllipsoid.scaleScalar": "ell 1.01",
    "AxisAlignedEllipsoid.includePoint": "ell far3", "AxisAlignedEllipsoid.isPointInside": "ell pos3",
    "BoxShape.fromCornerAxes": "O51 Dbc Dbx Dby Dbz", "BoxShape.getCorner": "O3 @boxShape 3i",
    "BoxShape.getSideNormal": "O3 @boxShape 2i", "BoxShape.getAxis": "O3 @boxShape 1i",
    "BoxShape.closestCorner": "@boxShape Dv3a", "BoxShape.closestPoint": "O3 @boxShape Dfar3",
    "BoxShape.intersectLine": "O4 @boxShape Drayo Drayd",
    "BoxShape.collideWithSphere": "O3 O1 O3 @boxShape Dsp 0.5 Dsv", "BoxShape.getCenter": "O3 @boxShape",
    "BoxShape.radius": "@boxShape",
    "Color.fromValues": "0.2 0.5 0.8 1", "Color.set": "o4 0.2 0.5 0.8 1", "Color.fromNormal": "o4 n3 0.5",
    "Color.toHSV": "o3 col", "Color.lerp": "o4 col colb 0.37", "Color.scale": "o4 col 1.7",
    "Color.divideScalar": "o4 col 1.7",
    "TriPerlinNoise.fromSeed": "1234i", "TriPerlinNoise.perlinNoise1D": "0.37 2 2 4i",
    "scalar.clamp": "1.7 0 1", "scalar.clampInt": "7i 0i 5i", "scalar.clampUint": "7i 0i 5i", "scalar.gcd": "36i 60i",
    "scalar.lcm": "36i 60i", "scalar.lcgSeedTime": "1234567i", "scalar.uniformInt": "@mt 0i 100i",
    "scalar.uniformRealFloat": "@mt 0 1", "scalar.wrapAngleNear": "O2 0.3 6.5",
    "scalar.wrapAngleNearDegrees": "O2 20 370", "scalar.dwordToFloat": "1065353216i", "scalar.hermite": "0.3 -0.2 0.9 0.4 0.37 1",
    "scalar.hermiteDerivative": "0.3 -0.2 0.9 0.4 0.37 1", "scalar.wrapAngle": "7.5", "scalar.wrapAngleDegrees": "400",
    "scalar.equals": "0.3 0.30001 1e-5", "scalar.smoothStep": "0.37 0 1", "scalar.lerp": "0 1 0.37",
    "scalar.linearize": "0 1 0.37", "scalar.euclideanModulo": "7.5 3", "scalar.pingPong": "7.5 1.5",
    "boundingBox.closestPoint": "o3 lo hi far3", "boundingBox.createItemSetBoxes": "o6 @boneBoundsOut true @items",
    "boundingBox.excludesSweptSphere": "Dlo Dhi Dsp Dsegend 0.5", "boundingBox.getItemSetBox": "o6 box @boneBounds bones 4i",
    "boundingBox.initialize": "o3 o3", "boundingBox.initializeSphere": "sph o3 o3",
    "boundingBox.intersectAxisAlignedBox": "lo hi lob hib",
    "boundingBox.intersectOrientedBoxAxisAlignedBox": "pos3 v3s qa lo hi",
    "boundingBox.intersectOrientedBoxOrientedBox": "pos3 v3s qa v3b v3s qb",
    "boundingBox.intersectRay": "lo hi rayo rayd o3", "boundingBox.intersectTriangleAxisAlignedBox": "t0 t1 t2 lo hi",
    "boundingBox.intersectTriangleOrientedBox": "tri9 mr", "boundingBox.intersectTriangleOrientedBoxVertices": "t0 t1 t2 mr",
    "boundingBox.longestWidth": "Dlo Dhi", "boundingBox.updatePoint": "lo hi far3", "boundingBox.isInsideEpsilon": "lo hi pos3 1e-5",
    "boundingSphere.fromBox": "o4 lo hi ma", "boundingSphere.fromPoints": "o4 @points 8i",
    "boundingSphere.fromPointsVector4d": "O4 @points 8i", "boundingSphere.fromTwoPoints": "o4 v3a v3b",
    "boundingSphere.initialize": "o4", "boundingSphere.intersectEllipsoidRayDistance": "o3 o1 ellc ellr rayo rayd",
    "boundingSphere.isSphereInside": "sph sphs", "boundingSphere.setOrUpdate": "sphb sph false",
    "boundingSphere.transform": "ma sph", "boundingSphere.translate": "v3small sph", "boundingSphere.update": "sphb sph",
    "boundingSphere.updatePoint": "far3 sph", "boundingSphere.isPointInsideEllipsoid": "ellc ellr pos3",
    "geometry.closestPointOnSegment": "O3 Dv3a Dv3b Dv3c", "geometry.closestPointOnTriangle": "O3 Dt0 Dt1 Dt2 Dv3a",
    "geometry.collideSphereRectangle": "O3 O1 O3 Dsp 0.5 Dsv Dr0 Dr1 Dr2 Dr3",
    "geometry.collideTwoSpheres": "Dsp Dsegend Dv3d Dv3b 1", "geometry.computeBoundsFromPositions": "positions",
    "geometry.computeBoundsFromTriangles": "@triangles", "geometry.generateBiNormals": "normals tangents @opts",
    "geometry.generateNormals": "positions @indices", "geometry.generateTangentFrames": "positions normals uvs @indices @opts",
    "geometry.generateTangents": "positions normals uvs @indices",
    "geometry.intersectSegmentSphere": "O3 O1 Drayo Dsegend Dellc 2",
    "geometry.intersectSphereTriangle": "O3 O1 O3 Dsp 0.5 Dsv Dt0 Dt1 Dt2", "geometry.intersectTri": "o3 t0 t1 t2 rayo rayd",
    "geometry.intersectTriEdges": "o3 t0 e1 e2 rayo rayd", "geometry.isDegenerateTriangle": "Dt0 Dt1 Dt2 1e-12",
    "geometry.isPointInTriangle": "Dt0 Dt1 Dt2 Dtp", "geometry.sphereFirstContactPoint": "O3 Dv3a 0.5 Dn3",
    "geometry.squaredDistanceToSegment": "Dv3a Dv3b Dv3c", "geometry.triangleArea2": "Dt0 Dt1 Dt2",
    "geometry.triangleNormal": "O3 Dt0 Dt1 Dt2",
    "tangents.decodeFrame": "unorm4", "tangents.encodeFrame": "nT nB n3", "tangents.isNull": "unorm4",
    "tangents.isPacked": "@mesh undef", "tangents.packFrames": "normals tangents binormals",
    "tangents.packTangents": "o4 0i n3 nT nB", "tangents.unpackMesh": "@mesh undef",
    "tangents.unpackTangents": "o3 o3 o3 0i packed4",
    "polynomial.solveQuadratic": "O2 1 -3 2",
    "initializeMath": "", "random.mt19937": "1234i", "random.minstdRand": "1234i", "random.createMinStdRandom": "1234i",
    "random.randomDevice": ""
};

/** Functions whose loop restores its arguments before every call: they change an argument they later depend on. */
const CHUNKS = { "tangents.unpackMesh": 1 };

/** Draw from host entropy: their checksums differ run to run and stay out of the total. */
const UNSEEDED = /^random\.randomDevice$/;

/** Not timed on their own: the pool's two halves are timed as a pair, below. */
const SKIP = /\.(alloc|unalloc|unallocMany)$/;

function parameterNames(fn)
{
    const text = fn.toString(), start = text.indexOf("(");
    let depth = 0, end = start;
    for (; end < text.length; end++)
    {
        if (text[end] === "(") depth++;
        else if (text[end] === ")" && --depth === 0) break;
    }
    const names = [];
    let part = "", level = 0;
    for (const ch of text.slice(start + 1, end) + ",")
    {
        if (ch === "," && level === 0)
        {
            if (part.trim()) names.push(part.split("=")[0].trim());
            part = "";
            continue;
        }
        if ("([{".includes(ch)) level++;
        if (")]}".includes(ch)) level--;
        part += ch;
    }
    return names;
}

/** Makes the arguments for a token list. `swap` exchanges the float element types, for --poly. */
function makeArguments(tokens, swap)
{
    const F32 = swap ? Float64Array : Float32Array, F64 = swap ? Float32Array : Float64Array;
    return tokens.map(token =>
    {
        if (/^-?[\d.]/.test(token)) return token.endsWith("i") ? { value: +token.slice(0, -1), type: "int" } : { value: +token, type: "float" };
        if (token === "null") return { value: null, type: "other" };
        if (token === "undef") return { value: undefined, type: "other" };
        if (token === "true" || token === "false") return { value: token === "true", type: "other" };
        let match = /^([oOu])(\d+)$/.exec(token);
        if (match) return { value: new { o: F32, O: F64, u: Uint16Array }[match[1]](+match[2]), type: "out" };
        if (token[0] === "@")
        {
            if (!(token.slice(1) in SPECIALS)) throw new Error("no special " + token);
            return { value: SPECIALS[token.slice(1)](F32, F64), type: "special" };
        }
        match = /^([DUA]?)(\w+)$/.exec(token);
        const name = match[2] in VALUES ? match[2] : token in VALUES ? token : null;
        if (name === null) throw new Error("no value " + token);
        const Type = name !== token ? { D: F64, U: Uint16Array, A: Array }[match[1]] : F32;
        return { value: Type.from(VALUES[name]), type: "in" };
    });
}

// ---------------------------------------------------------------------------------------------------------------
// The functions.
// ---------------------------------------------------------------------------------------------------------------

const specs = [], problems = [];

function add(group, name, fn, map)
{
    const full = group ? group + "." + name : name;
    if (SKIP.test(full)) return;
    let tokens;
    if (full in OVERRIDES) tokens = OVERRIDES[full].split(" ").filter(Boolean);
    else
    {
        tokens = parameterNames(fn).map(parameter =>
        {
            const token = parameter in map ? map[parameter] : COMMON[parameter];
            if (token === undefined) problems.push(`${full}: no input for parameter "${parameter}"`);
            return token;
        });
        if (tokens.includes(undefined)) return;
    }
    specs.push({ name: full, fn, tokens, chunk: CHUNKS[full] || CHUNK });
}

function addAll(group, holder, map)
{
    for (const key of Object.getOwnPropertyNames(holder))
    {
        if (key === "prototype") continue;
        const value = Object.getOwnPropertyDescriptor(holder, key).value;
        if (typeof value === "function") add(group, key, value, map);
        else if (value && typeof value === "object" && !ArrayBuffer.isView(value) && !Array.isArray(value) &&
            Object.values(value).some(member => typeof member === "function")) addAll(group + "." + key, value, map);
    }
}

for (const [ key, value ] of Object.entries(math))
{
    if (typeof value === "function" && !/^class\s/.test(value.toString())) add("", key, value, {});
    else addAll(key, value, GROUPS[key] || {});
}
addAll("random", random, {});

// The float32 kernels: not package exports, but the arithmetic a float32 precision mode would run.
const KERNELS = {
    axisAlignedBoxFloat32: "AxisAlignedBox", axisAlignedEllipsoidFloat32: "AxisAlignedEllipsoid", matrixFloat32: "Matrix",
    planeFloat32: "Plane", quaternionFloat32: "Quaternion", sphereFloat32: "Sphere", vector2Float32: "Vector2",
    vector3Float32: "Vector3", vector4Float32: "Vector4"
};
const kernelRenames = { inverseDet: "invertDeterminant" };
for (const [ kernel, owner ] of Object.entries(KERNELS))
{
    let module;
    try
    {
        module = await import(`${src}float32/${kernel}.js`);
    }
    catch (error)
    {
        problems.push(`float32.${kernel}: import failed: ${error.message}`);
        continue;
    }
    for (const [ key, fn ] of Object.entries(module[kernel]))
    {
        const twin = `${owner}.${kernelRenames[key] || key}`, full = `float32.${kernel}.${key}`;
        if (twin in OVERRIDES) OVERRIDES[full] = OVERRIDES[twin];
        add("float32." + kernel, key, fn, { ...GROUPS[owner], scalar: "1.7", divisor: "1.7", value: "1.01" });
    }
}

// Pairs and instance methods the walk above cannot reach.
function poolPair(Type)
{
    return function allocUnalloc()
    {
        const value = Type.alloc();
        Type.unalloc(value);
        return 0;
    };
}
for (const name of [ "Vector2", "Vector3", "Vector3d", "Vector4", "Quaternion", "Matrix", "Plane", "AxisAlignedBox", "Sphere", "Ray" ])
{
    specs.push({ name: name + ".alloc+unalloc", fn: poolPair(math[name]), tokens: [], chunk: CHUNK });
}
const pairOfVectors = [ null, null ];
specs.push({
    name: "Vector3.alloc+alloc+unallocMany", tokens: [], chunk: CHUNK, fn()
    {
        pairOfVectors[0] = math.Vector3.alloc();
        pairOfVectors[1] = math.Vector3.alloc();
        math.Vector3.unallocMany(pairOfVectors);
        return 0;
    }
});
// The walk gives setOrUpdate its copy branch; this is the other.
specs.push({ name: "boundingSphere.setOrUpdate(update)", fn: math.boundingSphere.setOrUpdate, tokens: [ "sphb", "sph", "true" ], chunk: CHUNK });
specs.push({ name: "TriPerlinNoise#Sample", fn: (noise, x) => noise.Sample(x), tokens: [ "@noise", "7.37" ], chunk: CHUNK });
specs.push({ name: "TriPerlinNoise#FractalSum", fn: (noise, x, octaves) => noise.FractalSum(x, octaves), tokens: [ "@noise", "7.37", "4i" ], chunk: CHUNK });
specs.push({ name: "random.mt19937()()", fn: engine => engine(), tokens: [ "@mt" ], chunk: CHUNK });
const minstd = random.minstdRand(1234), minstdFloat = random.createMinStdRandom(1234);
specs.push({ name: "random.minstdRand()()", fn: () => minstd(), tokens: [], chunk: CHUNK });
specs.push({ name: "random.createMinStdRandom()()", fn: () => minstdFloat(), tokens: [], chunk: CHUNK });
specs.push({ name: "baseline.noop()", fn: () => 0, tokens: [], chunk: CHUNK });
specs.push({ name: "baseline.read(a)", fn: a => a[0], tokens: [ "v3a" ], chunk: CHUNK });
specs.push({ name: "baseline.copy3(out, a)", tokens: [ "o3", "v3a" ], chunk: CHUNK, fn(out, a)
{
    out[0] = a[0];
    out[1] = a[1];
    out[2] = a[2];
    return out;
} });

if (problems.length)
{
    console.error(problems.join("\n"));
    if (problems.some(problem => problem.includes("no input"))) process.exit(2);
}

// ---------------------------------------------------------------------------------------------------------------
// Checksum, for every function in one order, before any timing.
// ---------------------------------------------------------------------------------------------------------------

const isFloatArray = value => value instanceof Float32Array || value instanceof Float64Array;
const double = new Float64Array(1), doubleBytes = new Uint8Array(double.buffer);

function hashValue(hash, value, depth = 0)
{
    if (typeof value === "number")
    {
        double[0] = value;
        hash.update(doubleBytes);
    }
    else if (ArrayBuffer.isView(value)) hash.update(new Uint8Array(value.buffer, value.byteOffset, value.byteLength));
    else if (Array.isArray(value))
    {
        hash.update("[" + value.length);
        if (depth < 4) for (const item of value) hashValue(hash, item, depth + 1);
    }
    else if (value && typeof value === "object")
    {
        if (depth < 4) for (const key of Object.keys(value).sort()) if (key !== "restore") hashValue(hash.update(key), value[key], depth + 1);
    }
    else hash.update(typeof value === "function" ? "function" : String(value));
}

for (const spec of specs)
{
    if (ONLY && !FILTER.test(spec.name))
    {
        spec.checksum = "not run";
        continue;
    }
    const hash = createHash("sha256");
    let result;
    try
    {
        const made = makeArguments(spec.tokens, false), values = made.map(item => item.value);
        for (let i = 0; i < CHECKSUM_CALLS; i++)
        {
            result = spec.fn(...values);
            hashValue(hash, result);
        }
        for (const value of values) hashValue(hash, value);
        spec.checksum = hash.digest("hex").slice(0, 12);
    }
    catch (error)
    {
        spec.checksum = "threw";
        spec.error = error.message;
    }
    spec.returns = typeof result === "number" ? "number" : typeof result === "boolean" ? "boolean" : "other";
}

// ---------------------------------------------------------------------------------------------------------------
// --verify: are the inputs the right shape, and do the tests hit?
// ---------------------------------------------------------------------------------------------------------------

if (VERIFY)
{
    for (const spec of specs)
    {
        if (FILTER && !FILTER.test(spec.name)) continue;
        const notes = [];
        if (spec.error)
        {
            console.log(spec.name + "\n    threw: " + spec.error);
            continue;
        }
        const made = makeArguments(spec.tokens, false);
        const watched = made.map((item, index) =>
        {
            if (!ArrayBuffer.isView(item.value)) return item.value;
            const note = text => notes.includes(text) || notes.push(text);
            return new Proxy(item.value, {
                get(target, key)
                {
                    if (typeof key === "string" && /^\d+$/.test(key) && +key >= target.length) note(`reads [${key}] of argument ${index} (${spec.tokens[index]})`);
                    const value = Reflect.get(target, key, target);
                    return typeof value === "function" ? value.bind(target) : value;
                },
                set(target, key, value)
                {
                    if (typeof key === "string" && /^\d+$/.test(key) && +key >= target.length) note(`writes [${key}] of argument ${index} (${spec.tokens[index]})`);
                    target[key] = value;
                    return true;
                }
            });
        });
        let result;
        try
        {
            result = spec.fn(...watched);
        }
        catch (error)
        {
            notes.push("under watch threw: " + error.message);
        }
        if (result === false) notes.push("returns false");
        if (typeof result === "number" && Number.isNaN(result)) notes.push("returns NaN");
        made.forEach((item, index) =>
        {
            if (!isFloatArray(item.value)) return;
            if (item.value.some(Number.isNaN)) notes.push(`NaN in argument ${index} (${spec.tokens[index]})`);
            if (item.type === "out" && item.value.every(x => x === 0)) notes.push(`output ${index} (${spec.tokens[index]}) left at zero`);
        });
        if (notes.length) console.log(spec.name + "(" + spec.tokens.join(", ") + ")\n    " + notes.join("\n    "));
    }
    process.exit(0);
}

// ---------------------------------------------------------------------------------------------------------------
// Timing. Each function gets its own loop, compiled for its argument count, so no call site is shared.
// ---------------------------------------------------------------------------------------------------------------

function prepare(spec, swap, heapNumbers = false)
{
    const made = makeArguments(spec.tokens, swap), values = made.map(item => item.value);
    // For B/heap each number argument comes from an array of four numbers, the value and its three nudges. The
    // string that is then cut off makes the array hold its numbers as heap objects and not as raw doubles.
    if (heapNumbers)
    {
        for (let i = 0; i < made.length; i++)
        {
            if (made[i].type !== "float") continue;
            const v = values[i];
            values[i] = [ v, v + 1e-7, v + 2e-7, v + 3e-7, "" ];
            values[i].length = 4;
        }
    }
    const live = [], pristine = [], restorers = [];
    for (const item of made)
    {
        if (ArrayBuffer.isView(item.value))
        {
            live.push(item.value);
            pristine.push(item.value.slice());
        }
        else if (item.value && typeof item.value.restore === "function") restorers.push(item.value.restore);
    }
    const reset = () =>
    {
        for (let i = 0; i < live.length; i++) live[i].set(pristine[i]);
        for (let i = 0; i < restorers.length; i++) restorers[i]();
    };
    const names = values.map((_, index) => "a" + index);
    // Every float argument is nudged: one left alone is loop-invariant, and what is computed from it alone (a sine,
    // a square root) is hoisted out of the loop and not timed.
    const anyNumber = made.some(item => item.type === "float");
    const jitterArray = anyNumber ? -1 : made.findIndex(item => item.type === "in" && isFloatArray(item.value));
    const number = heapNumbers ? "[i & 3]" : " + nudge";
    const call = `fn(${names.map((name, index) => (made[index].type === "float" ? name + number : name)).join(", ")})`;
    const before = (heapNumbers ? "" : "const nudge = (i & 3) * 1e-7;") + (jitterArray < 0 ? "" : ` a${jitterArray}[0] = first + nudge;`);
    const statement = spec.returns === "number" ? `sink += ${call};` : spec.returns === "boolean" ? `if (${call}) sink++;` : `last = ${call};`;
    // The name in the source keeps V8's compilation cache from handing two functions one loop, and so one call site.
    const loop = new Function("fn", "reset", "hold", ...names, "calls", "chunk", `
        // ${spec.name}${swap ? " (other element type)" : ""}${heapNumbers ? " (numbers on the heap)" : ""}
        let sink = 0, last = null;
        ${jitterArray < 0 ? "" : `reset(); const first = a${jitterArray}[0];`}
        for (let done = 0; done < calls; done += chunk)
        {
            reset();
            for (let i = 0; i < chunk; i++) { ${before} ${statement} }
        }
        hold.last = last;
        return sink;`);
    const hold = { last: null };
    return (calls, chunk = spec.chunk) => loop(spec.fn, reset, hold, ...values, calls, chunk);
}

function time(run, calls)
{
    const start = performance.now();
    run(calls);
    return (performance.now() - start) * 1e6 / calls;
}

/**
 * Heap bytes a call allocates: the growth of the used heap over `count` calls, the median of five tries, so a
 * collection inside one try does not decide it. No collection is forced: forcing one discards optimised code, and
 * the loop then allocates boxed numbers of its own.
 */
function bytesPerCall(run, count, chunk)
{
    const tries = [];
    for (let i = 0; i < 5; i++)
    {
        const before = process.memoryUsage().heapUsed;
        run(count, chunk);
        tries.push((process.memoryUsage().heapUsed - before) / count);
    }
    tries.sort((a, b) => a - b);
    return Math.max(0, tries[2]);
}

const results = {};
const selected = specs.filter(spec => !FILTER || FILTER.test(spec.name));
for (const spec of selected)
{
    const row = results[spec.name] = { checksum: spec.checksum };
    if (spec.error)
    {
        row.error = spec.error;
        continue;
    }
    try
    {
        if (POLY) prepare(spec, true)(Math.min(N, 20000));
        const run = prepare(spec, false);
        run(spec.chunk * 8);
        const estimate = time(run, spec.chunk * 16);
        const whole = count => Math.max(spec.chunk, Math.ceil(count / spec.chunk) * spec.chunk);
        const calls = whole(Math.min(N, BUDGET_MS * 1e6 / estimate));
        run(calls);
        run(calls);
        const times = [];
        for (let r = 0; r < RUNS; r++) times.push(time(run, calls));
        times.sort((a, b) => a - b);
        row.ns = +times[times.length >> 1].toFixed(2);
        row.min = +times[0].toFixed(2);
        row.max = +times[times.length - 1].toFixed(2);
        row.calls = calls;
        if (ALLOCS)
        {
            // Few calls, so a collection rarely falls inside a try; a function that allocates kilobytes a call
            // collects even so, and is measured over 16 calls instead.
            const many = bytesPerCall(run, whole(Math.min(calls, 2048)), spec.chunk), few = bytesPerCall(run, 16, 16);
            row.bytes = +(few > 512 && few > many * 2 ? few : many).toFixed(1);
            if (spec.tokens.some(token => /^-?[\d.]/.test(token) && !token.endsWith("i")))
            {
                const heap = prepare(spec, false, true);
                // as many runs as the timed loop had before its bytes were counted, so it is as optimised
                heap(spec.chunk * 8);
                for (let r = 0; r < RUNS + 3; r++) heap(calls);
                row.bytesHeap = +bytesPerCall(heap, whole(Math.min(calls, 2048)), spec.chunk).toFixed(1);
            }
        }
    }
    catch (error)
    {
        row.error = error.message;
    }
}

// ---------------------------------------------------------------------------------------------------------------
// Report.
// ---------------------------------------------------------------------------------------------------------------

const saved = COMPARE ? JSON.parse(readFileSync(COMPARE, "utf8")).results : null;
let names = Object.keys(results);
if (SORT) names.sort((a, b) => (results[b].ns || 0) - (results[a].ns || 0));
const pad = (value, width) => String(value).padStart(width);
let changed = 0;
console.log(`${"function".padEnd(52)}${pad("ns/call", 10)}${pad("min", 10)}${pad("max", 10)}${ALLOCS ? pad("B/call", 9) + pad("B/heap", 9) : ""}  checksum    ${saved ? pad("before", 10) + pad("ratio", 7) + "  same" : ""}`);
for (const name of names)
{
    const row = results[name];
    let line = name.padEnd(52);
    line += row.error ? "  threw: " + row.error.slice(0, 60) : pad(row.ns, 10) + pad(row.min, 10) + pad(row.max, 10) + (ALLOCS ? pad(row.bytes, 9) + pad(row.bytesHeap === undefined ? "-" : row.bytesHeap, 9) : "") + "  " + row.checksum;
    if (saved)
    {
        const before = saved[name];
        if (!before) line += "  (new)";
        else
        {
            // A function that threw before has no bytes to compare with.
            const same = before.checksum === row.checksum, excused = UNSEEDED.test(name) || before.checksum === "threw";
            if (!same && !excused) changed++;
            line += pad(before.ns === undefined ? "-" : before.ns, 10) + pad(before.ns && row.ns ? (row.ns / before.ns).toFixed(2) : "-", 7) + (same ? "  yes" : UNSEEDED.test(name) ? "  unseeded" : excused ? "  threw before" : "  NO");
        }
    }
    console.log(line);
}
const all = createHash("sha256");
for (const spec of specs) if (!UNSEEDED.test(spec.name)) all.update(spec.name + spec.checksum);
const summary = {
    bench: "math", functions: specs.length, timed: names.length, runs: RUNS, n: N, node: process.version,
    poly: POLY, checksumAll: all.digest("hex").slice(0, 16)
};
if (saved) summary.checksumsChanged = changed;
console.log(JSON.stringify(summary));
if (SAVE) writeFileSync(SAVE, JSON.stringify({ summary, results }, null, 1));
if (saved && changed) process.exit(1);
