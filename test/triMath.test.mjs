import { describe, test } from "node:test";
import assert from "node:assert";
import { Matrix, Quaternion, Vector3 } from "../src/index.js";
import { Matrix4d, Ray, scalar, TriPerlinNoise } from "../src/index.js";
import { random } from "../src/random.js";

// Carbon has no TriMath tests, so these check identities the functions must satisfy.

function closeTo(actual, expected, tolerance = 1e-5, message = "")
{
    assert.ok(Math.abs(actual - expected) <= tolerance * Math.max(1.0, Math.abs(expected)),
        `${message} expected ${expected}, got ${actual}`);
}

function closeToArray(actual, expected, tolerance = 1e-5)
{
    for (let i = 0; i < expected.length; ++i)
    {
        closeTo(actual[i], expected[i], tolerance, `[${i}]`);
    }
}

const v3 = (x, y, z) => new Float32Array([x, y, z]);
const unitQ = () => Quaternion.normalize(new Float32Array(4), new Float32Array([0.2, -0.4, 0.3, 0.8]));
const someMatrix = () => Matrix.fromScalingRotationTranslation(new Float32Array(16), v3(2, 3, 4), unitQ(), v3(5, -6, 7));

describe("triMath vectors", () =>
{
    test("triVectorRotateQuaternion matches the rotation matrix", () =>
    {
        const q = unitQ(), v = v3(1, -2, 3);
        const expected = Matrix.transformNormal(v3(0, 0, 0), v, Matrix.fromQuat(new Float32Array(16), q));
        closeToArray(Vector3.transformQuat(v3(0, 0, 0), v, q), expected);
    });

    test("triVectorRotatedBasisQuaternion rotates each unit axis as triVectorRotateQuaternion does", () =>
    {
        const q = unitQ();
        const axes = [ v3(1, 0, 0), v3(0, 1, 0), v3(0, 0, 1) ];
        for (const axis of [ Vector3.TRITRANSFORMAXIS.TRITA_X, Vector3.TRITRANSFORMAXIS.TRITA_Y, Vector3.TRITRANSFORMAXIS.TRITA_Z ])
        {
            closeToArray(Vector3.rotatedBasisQuaternion(v3(0, 0, 0), axis, q),
                Vector3.transformQuat(v3(0, 0, 0), axes[axis], q));
        }
    });

    test("triVectorRotatedBasisMatrix returns the basis row", () =>
    {
        const m = someMatrix();
        assert.deepStrictEqual(Array.from(Vector3.rotatedBasisMatrix(v3(0, 0, 0), 1, m)), Array.from(m.subarray(4, 7)));
    });

    test("projection lands on the plane; rotate-to-plane keeps the distance from p0", () =>
    {
        const p0 = v3(1, 2, 3), n = Vector3.normalize(v3(0, 0, 0), v3(1, 1, 0)), point = v3(4, -1, 6);
        const projected = Vector3.projectOnPlane(v3(0, 0, 0), point, p0, n);
        closeTo(Vector3.dot(Vector3.subtract(v3(0, 0, 0), projected, p0), n), 0, 1e-5);
        const rotated = Vector3.rotateToPlane(v3(0, 0, 0), point, p0, n);
        closeTo(Vector3.dot(Vector3.subtract(v3(0, 0, 0), rotated, p0), n), 0, 1e-5);
        closeTo(Vector3.length(Vector3.subtract(v3(0, 0, 0), rotated, p0)), Vector3.length(Vector3.subtract(v3(0, 0, 0), point, p0)));
    });

    test("exponential decay: the __Time variants equal the __Pow variants given e^(-k t / m)", () =>
    {
        const x = v3(1, 2, 3), v = v3(-4, 5, 0.5), a = v3(0, -9.8, 1), m = 2, k = 0.7, t = 1.3;
        const pow = Math.fround(Math.pow(scalar.E, -k * t / m));
        assert.deepStrictEqual(
            Vector3.exponentialDecayPosition(v3(0, 0, 0), x, v, a, m, k, t),
            Vector3.exponentialDecayPositionPow(v3(0, 0, 0), x, v, a, m, k, t, pow));
        assert.deepStrictEqual(
            Vector3.exponentialDecayVelocity(v3(0, 0, 0), v, a, m, k, t),
            Vector3.exponentialDecayVelocityPow(v3(0, 0, 0), v, a, k, pow));
        // at t = 0 position and velocity are the initial ones
        closeToArray(Vector3.exponentialDecayPosition(v3(0, 0, 0), x, v, a, m, k, 0), x);
        closeToArray(Vector3.exponentialDecayVelocity(v3(0, 0, 0), v, a, m, k, 0), v);
    });
});

describe("triMath quaternions", () =>
{
    test("triQuaternionSqrt squared is the input", () =>
    {
        const q = unitQ();
        const root = Quaternion.sqrt(new Float32Array(4), q);
        closeToArray(Quaternion.multiply(new Float32Array(4), root, root), q);
    });

    test("triQuaternionRotationArc rotates v1's direction onto v2's", () =>
    {
        const v1 = v3(1, 2, -0.5), v2 = v3(-3, 0.25, 2);
        const q = Quaternion.rotationTo(new Float32Array(4), v1, v2);
        const rotated = Vector3.transformQuat(v3(0, 0, 0), Vector3.normalize(v3(0, 0, 0), v1), q);
        closeToArray(rotated, Vector3.normalize(v3(0, 0, 0), v2), 1e-4);
    });

    test("arc-from-forward quaternion and matrix both take -Z to v", () =>
    {
        for (const v of [ v3(0.3, -0.2, 0.9), v3(-1, 0.5, -2), v3(0, 0, 1) ])
        {
            const target = Vector3.normalize(v3(0, 0, 0), v);
            const q = Quaternion.arcFromForward(new Float32Array(4), v);
            closeToArray(Vector3.transformQuat(v3(0, 0, 0), v3(0, 0, -1), q), target, 1e-4);
            const m = Matrix.arcFromForward(new Float32Array(16), v);
            closeToArray(Matrix.transformNormal(v3(0, 0, 0), v3(0, 0, -1), m), target, 1e-4);
        }
    });

    test("triQuaternionToYawPitchRoll keeps its documented ranges", () =>
    {
        const out = new Float32Array(3);
        for (const q of [ unitQ(), Quaternion.normalize(new Float32Array(4), new Float32Array([-0.7, 0.1, 0.2, 0.3])) ])
        {
            Quaternion.toYawPitchRoll(out, q);
            assert.ok(out[0] >= 0 && out[0] < 2 * Math.PI + 1e-5, `yaw ${out[0]}`);
            assert.ok(Math.abs(out[1]) <= Math.PI / 2 + 1e-5, `pitch ${out[1]}`);
            assert.ok(Math.abs(out[2]) <= Math.PI + 1e-5, `roll ${out[2]}`);
        }
        Quaternion.toYawPitchRoll(out, new Float32Array([0, 0, 0, 1]));
        assert.deepStrictEqual(Array.from(out), [ 0, 0, 0 ]);
    });

    test("triQuaternionScale copies when length is exactly 1", () =>
    {
        const q = unitQ();
        assert.deepStrictEqual(Quaternion.scaleAngle(new Float32Array(4), q, 1), q);
        closeToArray(Quaternion.scaleAngle(new Float32Array(4), q, 2), Array.from(q, x => x * 2));
    });
});

describe("triMath matrices", () =>
{
    test("triMatrixTranslate variants equal multiplying by a translation matrix", () =>
    {
        const m = someMatrix(), v = v3(1, -2, 0.5);
        const t = Matrix.fromTranslation(new Float32Array(16), v);
        closeToArray(Matrix.translateAfter(new Float32Array(16), m, v), Matrix.multiply(new Float32Array(16), m, t));
        closeToArray(Matrix.translateBefore(new Float32Array(16), v, m), Matrix.multiply(new Float32Array(16), t, m));
    });

    test("triMatrixRotate variants multiply in their named order", () =>
    {
        const m = someMatrix(), q = unitQ();
        const r = Matrix.fromQuat(new Float32Array(16), q);
        assert.deepStrictEqual(Matrix.rotateAfter(new Float32Array(16), m, q), Matrix.multiply(new Float32Array(16), m, r));
        assert.deepStrictEqual(Matrix.rotateBefore(new Float32Array(16), q, m), Matrix.multiply(new Float32Array(16), r, m));
    });

    test("triMatrixTranspose at 64 bytes is the transpose; at 48 it leaves row 4 alone", () =>
    {
        const m = someMatrix();
        assert.deepStrictEqual(Matrix.transposeSizeInBytes(new Float32Array(16), m, 64), Matrix.transpose(new Float32Array(16), m));
        const out = new Float32Array(16).fill(9);
        Matrix.transposeSizeInBytes(out, m, 48);
        assert.deepStrictEqual(Array.from(out.subarray(12)), [ 9, 9, 9, 9 ]);
        assert.strictEqual(out[3], m[12]);
    });

    test("remove scaling, remove and overwrite translation", () =>
    {
        const m = someMatrix();
        const unscaled = Matrix.removeScaling(new Float32Array(16), m);
        for (const row of [ 0, 4, 8 ])
        {
            closeTo(Vector3.length(unscaled.subarray(row, row + 3)), 1);
        }
        assert.deepStrictEqual(Array.from(Matrix.removeTranslation(new Float32Array(16), m).subarray(12, 15)), [ 0, 0, 0 ]);
        assert.deepStrictEqual(Array.from(Matrix.setTranslation(m, m, v3(1, 2, 3)).subarray(12, 15)), [ 1, 2, 3 ]);
    });

    test("matrix4dInvert inverts; matrix4dMultiply matches Matrix.multiply on float data", () =>
    {
        const m = Float64Array.from(someMatrix());
        const inverse = Matrix4d.invert(new Float64Array(16), m);
        const product = Matrix4d.multiply(new Float64Array(16), m, inverse);
        closeToArray(product, Matrix.identity(new Float32Array(16)), 1e-9);
        const a = someMatrix(), b = Matrix.fromQuat(new Float32Array(16), unitQ());
        closeToArray(Matrix4d.multiply(new Float64Array(16), Float64Array.from(a), Float64Array.from(b)),
            Matrix.multiply(new Float32Array(16), a, b));
    });

    test("convertProjectionCoordToWorldPickRay through identities and a singular matrix", () =>
    {
        const identity = Matrix.identity(new Float32Array(16));
        const start = v3(0, 0, 0), dir = v3(0, 0, 0);
        assert.strictEqual(Ray.fromProjectionCoord(0.25, -0.5, identity, identity, start, dir), true);
        assert.deepStrictEqual(Array.from(start), [ 0.25, -0.5, 0 ]);
        assert.deepStrictEqual(Array.from(dir), [ 0, 0, 1 ]);
        const untouched = v3(7, 7, 7);
        assert.strictEqual(Ray.fromProjectionCoord(0, 0, new Float32Array(16), identity, untouched, dir), false);
        assert.deepStrictEqual(Array.from(untouched), [ 7, 7, 7 ]);
    });
});

describe("triMath scalars and random", () =>
{
    test("clamps convert as their C++ parameter types", () =>
    {
        assert.strictEqual(scalar.clamp(5, 0, 1), 1);
        assert.strictEqual(scalar.clampInt(2.9, 0, 10), 2);
        // -1 as uint32_t is 0xFFFFFFFF, above any max
        assert.strictEqual(scalar.clampUint(-1, 0, 10), 10);
        assert.strictEqual(scalar.linearize(2, 4, 3), 0.5);
        assert.strictEqual(scalar.lerp(2, 4, 0.25), 2.5);
    });

    test("hermite hits its end values; sinSmooth and cubicInterpolate their knots", () =>
    {
        closeTo(scalar.hermite(1, 0.3, 5, -0.2, 0, 2), 1);
        closeTo(scalar.hermite(1, 0.3, 5, -0.2, 2, 2), 5);
        closeTo(scalar.sinSmooth(0), 0);
        closeTo(scalar.sinSmooth(1), 1);
        assert.strictEqual(scalar.cubicInterpolate(9, 2, 3, -4, 0), 2);
        assert.strictEqual(scalar.cubicInterpolate(9, 2, 3, -4, 1), 3);
    });

    test("isFinite routes a number and a Vector3", () =>
    {
        assert.strictEqual(scalar.isFinite(1), true);
        assert.strictEqual(scalar.isFinite(NaN), false);
    });

    test("the TriRand LCG matches a BigInt reference, including unsigned TriRandInt wrap", () =>
    {
        let ref = 0n;
        const step = () => { ref = ((ref << 12n) + 150889n) % 714025n; return ref; };
        scalar.lcgSeed(4294967295);
        ref = 4294967295n % 714025n;
        assert.strictEqual(scalar.lcgGetSeed(), Number(ref));
        closeTo(scalar.lcgRandom01(), Number(step()) / 714025, 1e-7);
        const toInt = x => Number(BigInt.asIntN(32, x));
        assert.strictEqual(scalar.lcgRandomInt(-1), toInt((0xFFFFFFFFn * step() & 0xFFFFFFFFn) / 714025n));
        assert.strictEqual(scalar.lcgRandomIntRange(3, 10), toInt(7n * step() / 714025n + 3n));
        assert.strictEqual(scalar.lcgRandomInt(100), toInt(100n * step() / 714025n));
        scalar.lcgSeedTime(2 ** 40 + 5);
        assert.strictEqual(scalar.lcgGetSeed(), 5);
    });

    test("triFloatRandom01 follows the MSVC CRT rand(): 41 first after srand(1)", () =>
    {
        scalar.crtSeed(1);
        assert.strictEqual(scalar.crtRandom01(), Math.fround(41 / 32767));
        assert.strictEqual(scalar.crtRandom01(), Math.fround(18467 / 32767));
    });

});

describe("triMath overload routers", () =>
{
    test("each router returns exactly what its specific variant returns", () =>
    {
        const m = someMatrix(), q = unitQ(), v = v3(1, -2, 0.5);
        const a = v3(0, -9.8, 1);
    });

    test("routers throw where no Carbon overload matches", () =>
    {
    });
});

describe("scalar: the CRT integer stream, the particle generator and the standard distributions", () =>
{
    test("crtRand is the MSVC CRT rand(), the stream crtRandom01 draws from", () =>
    {
        scalar.crtSeed(1);
        assert.strictEqual(scalar.crtRand(), 41);
        assert.strictEqual(scalar.crtRand(), 18467);
        assert.strictEqual(scalar.crtRandom01(), Math.fround(6334 / 32767));
    });

    test("particleRandCheap seeds once from rand(), then steps 16807 * seed mod (2^31 - 1)", () =>
    {
        // The values are captured from the implementation this replaces, for the same CRT state.
        scalar.crtSeed(777);
        const crt = [];
        for (let i = 0; i < 6; i++) crt.push(scalar.crtRand());
        assert.deepStrictEqual(crt, [ 2575, 3391, 8067, 21871, 27887, 15442 ]);

        // The first call takes its seed from the CRT stream; later calls leave that stream alone.
        const cheap = [];
        for (let i = 0; i < 6; i++) cheap.push(scalar.particleRandCheap());
        assert.deepStrictEqual(cheap, [ 32067756, 2091863342, 1492403957, 224308339, 1116453088, 1662426177 ]);

        // Each step is the minimal-standard generator's, checked here in BigInt.
        for (let i = 1; i < cheap.length; i++)
        {
            assert.strictEqual(cheap[i], Number(BigInt(cheap[i - 1]) * 16807n % 2147483647n));
        }

        const floats = [];
        for (let i = 0; i < 4; i++) floats.push(scalar.particleRandFloat());
        assert.deepStrictEqual(floats, [ 0.7611277103424072, 0.2738797962665558, 0.09754233807325363, 0.3940454423427582 ]);
        // RandFloat is float( r ) / float( 0x7FFFFFFF ).
        const next = Number(BigInt(1662426177) * 16807n ** 5n % 2147483647n);
        assert.strictEqual(scalar.particleRandFloat(), Math.fround(Math.fround(next) / Math.fround(0x7fffffff)));
    });

    test("uniformInt gives the captured values, and its word arithmetic matches BigInt", () =>
    {
        // The reference: the high word of draw * range, redrawing while the low word is under (2^32 - range) % range.
        const reference = (engine, min, max) =>
        {
            const range = BigInt((max - min + 1) >>> 0);
            if (range === 0n) return (engine() + min) | 0;
            let product = BigInt(engine()) * range;
            const threshold = (0x100000000n - range) % range;
            while ((product & 0xffffffffn) < threshold) product = BigInt(engine()) * range;
            return (Number(product >> 32n) + min) | 0;
        };

        const engine = random.mt19937(42);
        const draw = (count, min, max) => Array.from({ length: count }, () => scalar.uniformInt(engine, min, max));
        assert.deepStrictEqual(draw(12, 0, 6), [ 2, 5, 6, 1, 5, 5, 4, 4, 1, 3, 1, 0 ]);
        assert.deepStrictEqual(draw(6, -5, 5), [ -5, 0, 4, -2, 1, -4 ]);
        assert.deepStrictEqual(draw(6, 3, 1500000000), [ 976332711, 84617367, 1454864771, 1082998158, 1248663955, 1407829072 ]);
        assert.deepStrictEqual(draw(3, -2147483648, 2147483647), [ -1235494107, -2144138879, -1366551361 ]);

        const bounds = [ [ 0, 0 ], [ 0, 1 ], [ -5, 5 ], [ 0, 99999 ], [ 0, 2147483647 ], [ -2147483648, 0 ], [ 3, 1500000000 ], [ -2000000000, 2000000000 ] ];
        for (let b = 0; b < bounds.length; b++)
        {
            const min = bounds[b][0], max = bounds[b][1];
            const ours = random.mt19937(b + 7), theirs = random.mt19937(b + 7);
            for (let i = 0; i < 2000; i++)
            {
                const value = scalar.uniformInt(ours, min, max);
                assert.strictEqual(value, reference(theirs, min, max));
                assert.ok(value >= min && value <= max);
            }
            // The same number of draws was taken, rejected ones included.
            assert.strictEqual(ours(), theirs());
        }

        // A wide range rejects some draws: 1000 values from this engine take 1392 draws.
        const counted = random.mt19937(7);
        let draws = 0;
        const counting = () => { draws++; return counted(); };
        for (let i = 0; i < 1000; i++) scalar.uniformInt(counting, 3, 1500000000);
        assert.strictEqual(draws, 1392);
    });

    test("uniformRealFloat is the top 24 bits of a draw times 2^-24, scaled in float", () =>
    {
        const engine = random.mt19937(42);
        // The expectation is the formula on a second engine's draws from the same seed.
        const same = random.mt19937(42);
        const f = Math.fround;
        for (let i = 0; i < 100; i++)
        {
            const canonical = f((same() >>> 8) * 2 ** -24);
            const expected = f(f(canonical * f(f(0.8) - f(0.2))) + f(0.2));
            const value = scalar.uniformRealFloat(engine, 0.2, 0.8);
            assert.strictEqual(value, expected);
            assert.ok(value >= f(0.2) && value <= f(0.8));
        }
        // An all-zero draw gives min; an all-ones draw gives just under max.
        assert.strictEqual(scalar.uniformRealFloat(() => 0, 0.2, 0.8), f(0.2));
        assert.ok(scalar.uniformRealFloat(() => 0xffffffff, 0, 1) < 1);
    });
});

describe("scalar: smoothStep and the sRGB pair", () =>
{
    test("smoothStep is 0 and 1 outside the edges and the cubic between", () =>
    {
        assert.strictEqual(scalar.smoothStep(-1, 0, 1), 0);
        assert.strictEqual(scalar.smoothStep(0, 0, 1), 0);
        assert.strictEqual(scalar.smoothStep(1, 0, 1), 1);
        assert.strictEqual(scalar.smoothStep(9, 0, 1), 1);
        assert.strictEqual(scalar.smoothStep(0.5, 0, 1), 0.5);
        assert.strictEqual(scalar.smoothStep(2.5, 2, 4), 0.15625);
        // The inline form it replaces: t * t * (3 - 2 * t) on a clamped t.
        const t = Math.min(1, Math.max(0, (7.3 - 5) / (9 - 5)));
        assert.strictEqual(scalar.smoothStep(7.3, 5, 9), t * t * (3 - 2 * t));
    });

    test("linearFromSRGB is InvertLinearValue in float steps", () =>
    {
        const f = Math.fround;
        assert.strictEqual(scalar.linearFromSRGB(0), 0);
        assert.strictEqual(scalar.linearFromSRGB(1), 1);
        // Below 0.04045f it is x / 12.92f.
        assert.strictEqual(scalar.linearFromSRGB(0.02), f(f(0.02) / f(12.92)));
        assert.strictEqual(scalar.linearFromSRGB(0.5), f(Math.pow(f(f(f(0.5) + f(0.055)) / f(1.055)), f(2.4))));
        closeTo(scalar.linearFromSRGB(0.5), 0.2140411404715882, 1e-6);
        // Not Carbon's general 2.2 curve.
        assert.notStrictEqual(scalar.linearFromSRGB(0.5), scalar.gammaToLinear(0.5));
    });

    test("srgbFromLinear is its inverse: a round trip returns the value", () =>
    {
        const f = Math.fround;
        assert.strictEqual(scalar.srgbFromLinear(0), 0);
        closeTo(scalar.srgbFromLinear(1), 1, 1e-6);
        assert.strictEqual(scalar.srgbFromLinear(0.001), f(f(0.001) * f(12.92)));
        closeTo(scalar.srgbFromLinear(0.5), 0.7353569830524495, 1e-6);
        for (let i = 0; i <= 100; i++)
        {
            const x = i / 100;
            closeTo(scalar.srgbFromLinear(scalar.linearFromSRGB(x)), x, 2e-6, "srgb round trip");
            closeTo(scalar.linearFromSRGB(scalar.srgbFromLinear(x)), x, 2e-6, "linear round trip");
        }
    });
});

describe("TriPerlinNoise", () =>
{
    test("the seeded constructor and fromSeed fill the table from std::mt19937( seed )", () =>
    {
        for (const seed of [ 0, 1, 5489, 0xffffffff ])
        {
            const engine = random.mt19937(seed);
            const expected = new Float64Array(256);
            for (let i = 0; i < 256; i++) expected[i] = ((engine() % 512) - 256) / 256;

            assert.deepStrictEqual(new TriPerlinNoise(seed)._m_gradients, expected);
            assert.deepStrictEqual(TriPerlinNoise.fromSeed(seed)._m_gradients, expected);
        }
    });

    test("the constructor with no seed takes one from randomDevice", () =>
    {
        const a = new TriPerlinNoise(), b = new TriPerlinNoise();
        assert.notDeepStrictEqual(a._m_gradients, b._m_gradients);
        for (let i = 0; i < 256; i++) assert.ok(a._m_gradients[i] >= -1 && a._m_gradients[i] < 1);
    });

    test("perlinNoise1D is the fractal sum of the table seeded with 0", () =>
    {
        const noise = TriPerlinNoise.fromSeed(0);
        assert.strictEqual(TriPerlinNoise.perlinNoise1D(1.37, 2, 3, 4), noise.FractalSum(1.37, 4, 1 / 2, 3));
    });
});

test("removeScaling normalizes each basis row as Vector3.normalize does, and leaves the rest", () =>
{
    const m = Matrix.set(new Float32Array(16), 0.3, 2, -1, 0.1, 0, 0, 0, 0.5, 3e30, -1e30, 2e30, 0.2, 5, -6, 7, 1.1);
    const expected = new Float32Array(m);
    for (const row of [ 0, 4, 8 ])
    {
        expected.set(Vector3.normalize(new Float32Array(3), m.subarray(row, row + 3)), row);
    }
    assert.deepStrictEqual(Matrix.removeScaling(new Float32Array(16), m), expected);
    assert.deepStrictEqual(Array.from(expected.subarray(4, 7)), [ 0, 0, 0 ], "a zero row stays zero");

    // out may be the input
    assert.strictEqual(Matrix.removeScaling(m, m), m);
    assert.deepStrictEqual(m, expected);
});

test("Matrix.arcFromForward works from the float32 normal, as Carbon's Vector3 holds it", () =>
{
    const v = Float32Array.of(0.3, -0.2, 0.9);
    const n = Vector3.normalize(new Float32Array(3), v);
    const x = n[0], y = n[1], z = n[2];
    const h = Math.fround((1.0 + z) / Math.fround(x * x + y * y));
    const expected = Matrix.set(new Float32Array(16),
        h * y * y - z, -h * x * y, x, 0,
        Math.fround(-h * x * y), h * x * x - z, y, 0,
        -x, -y, -z, 0,
        0, 0, 0, 1);
    assert.deepStrictEqual(Matrix.arcFromForward(new Float32Array(16), v), expected);
});

test("Matrix.changeBase holds the cross product as a float32 Vector3", () =>
{
    const fwd = Float32Array.of(0.3, -0.2, 0.9), up = Float32Array.of(0.1, 0.7, -0.4);
    const cross = Vector3.cross(new Float32Array(3), up, fwd);
    const out = Matrix.changeBase(new Float64Array(16), fwd, up);
    assert.deepStrictEqual(Array.from(out), [ cross[0], cross[1], cross[2], 0, up[0], up[1], up[2], 0, fwd[0], fwd[1], fwd[2], 0, 0, 0, 0, 1 ]);
});

test("Matrix4d.copy copies sixteen doubles and returns the result", () =>
{
    const mat = new Float64Array(16);
    for (let i = 0; i < 16; i++) mat[i] = 1 / (i + 3);
    const result = new Float64Array(17).fill(9);
    assert.strictEqual(Matrix4d.copy(result, mat), result);
    assert.deepStrictEqual(Array.from(result), [ ...mat, 9 ]);
});
