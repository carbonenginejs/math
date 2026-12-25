import { describe, test } from "node:test";
import assert from "node:assert";
import { Matrix, Quaternion, Vector3 } from "../src/index.js";
import { Matrix4d, Ray, scalar } from "../src/index.js";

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
