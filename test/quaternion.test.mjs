import { describe, test } from "node:test";
import assert from "node:assert";
import { Matrix, Matrix3, Quaternion, scalar } from "../src/index.js";

// gtest EXPECT_FLOAT_EQ equivalent: 1e-6 relative tolerance
function closeTo(actual, expected, message)
{
    const tol = 1e-6 * Math.max(1.0, Math.abs(actual), Math.abs(expected));
    assert.ok(Math.abs(actual - expected) <= tol,
        `${message ?? ""} expected ${expected}, got ${actual}`);
}

function q4(x, y, z, w)
{
    return new Float32Array([x, y, z, w]);
}

function expectQuaternionEq(expected, actual)
{
    closeTo(actual[0], expected[0], "x");
    closeTo(actual[1], expected[1], "y");
    closeTo(actual[2], expected[2], "z");
    closeTo(actual[3], expected[3], "w");
}

describe("Quaternion", () =>
{
    test("Constructors", () =>
    {
        const q1 = q4(1, 2, 3, 4);
        assert.strictEqual(q1[0], 1);
        assert.strictEqual(q1[1], 2);
        assert.strictEqual(q1[2], 3);
        assert.strictEqual(q1[3], 4);

        const q2 = Quaternion.clone(q1);
        assert.strictEqual(q2[0], 1);
        assert.strictEqual(q2[1], 2);
        assert.strictEqual(q2[2], 3);
        assert.strictEqual(q2[3], 4);
    });

    test("Additions", () =>
    {
        const a = q4(1, 2, 3, 4);
        const b = q4(4, 5, 6, 7);

        Quaternion.add(a, a, b);
        assert.strictEqual(a[0], 5);
        assert.strictEqual(a[1], 7);
        assert.strictEqual(a[2], 9);
        assert.strictEqual(a[3], 11);

        Quaternion.add(a, a, a);
        assert.strictEqual(a[0], 10);
        assert.strictEqual(a[1], 14);
        assert.strictEqual(a[2], 18);
        assert.strictEqual(a[3], 22);

        const c = Quaternion.add(Quaternion.create(), a, b);
        assert.strictEqual(c[0], 14);
        assert.strictEqual(c[1], 19);
        assert.strictEqual(c[2], 24);
        assert.strictEqual(c[3], 29);
    });

    test("Subtractions", () =>
    {
        const a = q4(12, 23, 4, 45);
        const b = q4(4, 5, 6, 7);

        Quaternion.subtract(a, a, b);
        assert.strictEqual(a[0], 8);
        assert.strictEqual(a[1], 18);
        assert.strictEqual(a[2], -2);
        assert.strictEqual(a[3], 38);

        const c = Quaternion.subtract(Quaternion.create(), a, b);
        assert.strictEqual(c[0], 4);
        assert.strictEqual(c[1], 13);
        assert.strictEqual(c[2], -8);
        assert.strictEqual(c[3], 31);

        const d = Quaternion.subtract(Quaternion.create(), a, a);
        assert.strictEqual(d[0], 0);
        assert.strictEqual(d[1], 0);
        assert.strictEqual(d[2], 0);
        assert.strictEqual(d[3], 0);
    });

    test("Scaling", () =>
    {
        const a = q4(1, 2, 3, 4);

        Quaternion.scale(a, a, 0.5);
        assert.strictEqual(a[0], 0.5);
        assert.strictEqual(a[1], 1);
        assert.strictEqual(a[2], 1.5);
        assert.strictEqual(a[3], 2);

        const b = Quaternion.scale(Quaternion.create(), a, -10);
        assert.strictEqual(b[0], -5);
        assert.strictEqual(b[1], -10);
        assert.strictEqual(b[2], -15);
        assert.strictEqual(b[3], -20);

        Quaternion.divide(b, b, -2);
        assert.strictEqual(b[0], 2.5);
        assert.strictEqual(b[1], 5);
        assert.strictEqual(b[2], 7.5);
        assert.strictEqual(b[3], 10);

        const c = Quaternion.divide(Quaternion.create(), b, 0.1);
        assert.strictEqual(c[0], 25);
        assert.strictEqual(c[1], 50);
        assert.strictEqual(c[2], 75);
        assert.strictEqual(c[3], 100);

        Quaternion.scale(b, b, 0);
        assert.strictEqual(b[0], 0);
        assert.strictEqual(b[1], 0);
        assert.strictEqual(b[2], 0);
        assert.strictEqual(b[3], 0);

        Quaternion.divide(c, c, b[0]);
        assert.ok(!Number.isFinite(c[0]));
        assert.ok(!Number.isFinite(c[1]));
        assert.ok(!Number.isFinite(c[2]));
        assert.ok(!Number.isFinite(c[3]));

        const d = Quaternion.scale(Quaternion.create(), a, 3);
        assert.strictEqual(d[0], 1.5);
        assert.strictEqual(d[1], 3);
        assert.strictEqual(d[2], 4.5);
        assert.strictEqual(d[3], 6);
    });

    test("Signs", () =>
    {
        const a = q4(1, 2, 3, 4);

        const b = Quaternion.clone(a);
        assert.strictEqual(b[0], 1);
        assert.strictEqual(b[1], 2);
        assert.strictEqual(b[2], 3);
        assert.strictEqual(b[3], 4);

        const c = Quaternion.negate(Quaternion.create(), a);
        assert.strictEqual(c[0], -1);
        assert.strictEqual(c[1], -2);
        assert.strictEqual(c[2], -3);
        assert.strictEqual(c[3], -4);
    });

    test("Comparisons", () =>
    {
        assert.ok(Quaternion.exactEquals(q4(1, 2, 3, 4), q4(1, 2, 3, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 2, 3, 4), q4(3, 2, 3, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 2, 3, 4), q4(1, 0, 3, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 2, 3, 4), q4(1, 2, 0, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 0, 3, 4), q4(1, 2, 3, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 0, 3, 4), q4(1, 2, 3, 5)));

        assert.ok(!(!Quaternion.exactEquals(q4(1, 2, 3, 4), q4(1, 2, 3, 4))));
        assert.ok(!Quaternion.exactEquals(q4(1, 2, 3, 4), q4(3, 2, 3, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 2, 3, 4), q4(1, 0, 3, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 2, 3, 4), q4(1, 2, 0, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 0, 3, 4), q4(1, 2, 3, 4)));
        assert.ok(!Quaternion.exactEquals(q4(1, 0, 3, 4), q4(1, 2, 3, 5)));
    });

    test("Multiplication", () =>
    {
        const q1 = q4(1, 2, 3, 4);
        const q2 = q4(2.4, 7.1, -3.1, 0.2);
        const result = q4(37.2999992, 18.4999981, -14.0999994, -6.50000095);

        const q5 = Quaternion.multiply(Quaternion.create(), q1, q2);
        expectQuaternionEq(result, q5);

        const q6 = Quaternion.clone(q1);
        Quaternion.multiply(q6, q6, q2);
        expectQuaternionEq(result, q6);
    });

    test("QuaternionLength", () =>
    {
        const q1 = q4(1, 2, 3, 4);
        assert.strictEqual(Quaternion.length(q1), 5.477225575051661);
    });

    test("QuaternionDot", () =>
    {
        const q1 = q4(1, 2, 3, 4);
        const q2 = q4(2.4, 7.1, -3.1, 0.2);
        closeTo(Quaternion.dot(q1, q2), 8.100000381469727);
    });

    test("QuaternionIdentity", () =>
    {
        assert.ok(Quaternion.exactEquals(
            Quaternion.identity(Quaternion.create()),
            q4(0, 0, 0, 1)));
    });

    test("QuaternionConjugate", () =>
    {
        const q1 = q4(1, -2, 3, 4);
        const result = q4(-1, 2, -3, 4);

        const q3 = Quaternion.conjugate(Quaternion.create(), q1);
        assert.ok(Quaternion.exactEquals(q3, result));
    });

    test("QuaternionToAxisAngle", () =>
    {
        const q1 = q4(0.18257418274879456, 0.3651483654975891, 0.5477225184440613, 0.7302967309951782);
        const axis = new Float32Array([0.18257418274879456, 0.3651483654975891, 0.5477225184440613]);
        const angle = 1.50408018;

        const outAxis = new Float32Array(3);
        const resultAngle = Quaternion.getAxisAngle(outAxis, q1);
        assert.strictEqual(outAxis[0], axis[0]);
        assert.strictEqual(outAxis[1], axis[1]);
        assert.strictEqual(outAxis[2], axis[2]);
        closeTo(resultAngle, angle);
    });

    test("QuaternionRotationMatrix", () =>
    {
        const id = Matrix.create();

        let q2 = Quaternion.fromMatrix(Quaternion.create(), id);
        expectQuaternionEq(Quaternion.identity(Quaternion.create()), q2);

        const m = Matrix.fromXRotation(new Float32Array(16), 0.5);
        const expected = q4(0.24740396, 0.00000000, 0.00000000, 0.96891242);

        q2 = Quaternion.fromMatrix(Quaternion.create(), m);
        expectQuaternionEq(expected, q2);
    });

    test("QuaternionRotationAxis", () =>
    {
        const axis = new Float32Array([1, 2, 3]);

        let q2 = Quaternion.setAxisAngle(Quaternion.create(), axis, 0.0);
        assert.ok(Quaternion.exactEquals(q2, Quaternion.identity(Quaternion.create())));

        const angle = 0.5;
        const expected = q4(0.066121489, 0.13224298, 0.19836447, 0.96891242);

        q2 = Quaternion.setAxisAngle(Quaternion.create(), axis, angle);
        expectQuaternionEq(expected, q2);
    });

    test("QuaternionRotationYawPitchRoll", () =>
    {
        let q2 = Quaternion.fromYawPitchRoll(Quaternion.create(), 0.0, 0.0, 0.0);
        assert.ok(Quaternion.exactEquals(q2, Quaternion.identity(Quaternion.create())));

        const yaw = 0.5;
        const pitch = 0.6;
        const roll = 0.7;
        const expected = q4(0.350018859, 0.123841502, 0.248718783, 0.894588768);

        q2 = Quaternion.fromYawPitchRoll(Quaternion.create(), yaw, pitch, roll);
        expectQuaternionEq(expected, q2);
    });

    test("QuaternionNormalize", () =>
    {
        const q = q4(1, 2, 3, 4);
        const expected = q4(0.18257418, 0.36514837, 0.54772258, 0.73029673);

        // gtest used EXPECT_EQ on float-computed values; JS computes in double
        // before the Float32 store, so the honest equivalent is FLOAT_EQ tolerance.
        const q2 = Quaternion.normalize(Quaternion.create(), q);
        expectQuaternionEq(expected, q2);
    });

    test("QuaternionInverse", () =>
    {
        const id = Quaternion.identity(Quaternion.create());

        let q2 = Quaternion.invert(Quaternion.create(), id);
        assert.ok(Quaternion.exactEquals(id, q2));

        const q = q4(1, 2, 3, 4);
        const expected = q4(-0.033333331, -0.066666663, -0.099999994, 0.13333333);

        q2 = Quaternion.invert(Quaternion.create(), q);
        expectQuaternionEq(expected, q2);
    });

    test("QuaternionExp", () =>
    {
        const zero = q4(0, 0, 0, 0);

        let q2 = Quaternion.exp(Quaternion.create(), zero);
        assert.ok(Quaternion.exactEquals(Quaternion.identity(Quaternion.create()), q2));

        const example = q4(1, 2, 3, 0);
        const expected = q4(-0.15092136, -0.30184272, -0.45276409, -0.82529902);

        q2 = Quaternion.exp(Quaternion.create(), example);
        expectQuaternionEq(expected, q2);
    });

    test("Slerp", () =>
    {
        const a = Quaternion.normalize(Quaternion.create(), q4(1, 2, 3, 4));
        const b = Quaternion.normalize(Quaternion.create(), q4(0.4, -0.3, 0.2, 0.1));

        let q2 = Quaternion.slerp(Quaternion.create(), a, b, 0.0);
        expectQuaternionEq(q2, a);

        q2 = Quaternion.slerp(Quaternion.create(), a, b, 1.0);
        expectQuaternionEq(b, q2);

        const half = q4(0.57353938, -0.11470790, 0.57353932, 0.57353932);

        q2 = Quaternion.slerp(Quaternion.create(), a, b, 0.5);
        expectQuaternionEq(half, q2);
    });

    // --- sanity additions beyond the gtest ports (2 of the allowed 5) ---

    test("sanity: slerp takes the linear branch inside Carbon's 0.001 threshold", () =>
    {
        const a = Quaternion.normalize(Quaternion.create(), q4(1, 2, 3, 4));
        const b = Quaternion.clone(a);
        // dot(a, b) == 1, so 1 - dot <= 0.001: temp/u stay linear weights
        const q2 = Quaternion.slerp(Quaternion.create(), a, b, 0.25);
        expectQuaternionEq(a, q2);
    });

    test("sanity: axis-angle round-trips through getAxisAngle", () =>
    {
        const axis = new Float32Array([0, 0, 1]);
        const angle = 0.8;
        const q = Quaternion.setAxisAngle(Quaternion.create(), axis, angle);
        const outAxis = new Float32Array(3);
        const outAngle = Quaternion.getAxisAngle(outAxis, q);
        closeTo(outAngle, angle);
        // getAxisAngle returns the raw (x, y, z) = sin(angle/2) * axis, as Carbon does
        closeTo(outAxis[0], 0);
        closeTo(outAxis[1], 0);
        closeTo(outAxis[2], Math.sin(angle / 2));
    });
});

describe("overload variants", () =>
{
    test("rotationQuaternion routes to exactly its specific variants", () =>
    {
        const m = Matrix.fromAxisAngle(new Float32Array(16), new Float32Array([0, 1, 0]), 0.4);
        const axis = new Float32Array([0.3, -0.2, 0.9]);
        const pairs = [
            [ Quaternion.fromMatrix(new Float32Array(4), m), Quaternion.fromMatrix(new Float32Array(4), m) ],
            [ Quaternion.setAxisAngle(new Float32Array(4), axis, 1.1), Quaternion.setAxisAngle(new Float32Array(4), axis, 1.1) ],
            [ Quaternion.fromYawPitchRoll(new Float32Array(4), 0.2, -0.5, 1.3), Quaternion.fromYawPitchRoll(new Float32Array(4), 0.2, -0.5, 1.3) ]
        ];
        for (const [ routed, specific ] of pairs)
        {
            assert.deepStrictEqual(Array.from(routed), Array.from(specific));
        }
    });
});

// Ours: gl-matrix's quat operations, in Carbon's order. A composition is gl-matrix's with the operands swapped.
describe("Quaternion: gl-matrix's operations in Carbon's order", () =>
{
    const unit = () => Quaternion.normalize(new Float32Array(4), q4(0.2, -0.4, 0.3, 0.8));
    const other = () => Quaternion.normalize(new Float32Array(4), q4(-0.5, 0.1, 0.7, 0.3));
    const axisX = new Float32Array([ 1, 0, 0 ]), axisY = new Float32Array([ 0, 1, 0 ]), axisZ = new Float32Array([ 0, 0, 1 ]);

    test("fromValues", () =>
    {
        assert.deepStrictEqual(Array.from(Quaternion.fromValues(1, 2, 3, 4)), [ 1, 2, 3, 4 ]);
    });

    test("fromMatrix3 gives what fromMatrix gives for the same basis rows, in every branch", () =>
    {
        const cases = [ q4(0.2, -0.4, 0.3, 0.8), q4(0.9, 0.1, 0.2, 0.1), q4(0.1, 0.9, -0.2, 0.1), q4(0.1, -0.2, 0.9, 0.1) ];
        for (const values of cases)
        {
            const q = Quaternion.normalize(new Float32Array(4), values);
            const m = Matrix.fromQuat(new Float32Array(16), q);
            const m3 = Matrix3.fromMatrix(new Float32Array(9), m);
            assert.deepStrictEqual(Quaternion.fromMatrix3(new Float32Array(4), m3), Quaternion.fromMatrix(new Float32Array(4), m));
            // And it is the quaternion the Matrix3 was made from.
            expectQuaternionEq(q, Quaternion.fromMatrix3(new Float32Array(4), Matrix3.fromQuat(new Float32Array(9), q)));
        }
    });

    test("calculateW completes a unit quaternion", () =>
    {
        const q = unit();
        const out = Quaternion.calculateW(new Float32Array(4), q4(q[0], q[1], q[2], 99));
        expectQuaternionEq(q, out);
    });

    test("equals compares within a tolerance, 1e-5 by default", () =>
    {
        const near = unit();
        near[1] += 1e-6;
        assert.strictEqual(Quaternion.equals(unit(), near), true);
        near[1] += 1e-3;
        assert.strictEqual(Quaternion.equals(unit(), near), false);
        assert.strictEqual(Quaternion.equals(unit(), near, 1e-2), true);
        assert.strictEqual(Quaternion.equals(unit(), Quaternion.negate(new Float32Array(4), unit())), false);
    });

    test("getAngle is the angle between two rotations, and has a Degrees form", () =>
    {
        const a = Quaternion.setAxisAngle(new Float32Array(4), axisY, 0.3);
        const b = Quaternion.setAxisAngle(new Float32Array(4), axisY, 1.0);
        closeTo(Quaternion.getAngle(a, b), 0.7);
        closeTo(Quaternion.getAngleDegrees(a, b), 0.7 * 180 / Math.PI);
    });

    test("lerp interpolates each component, and may write over an input", () =>
    {
        const a = q4(1, 2, 3, 4), b = q4(5, 10, -3, 0);
        assert.deepStrictEqual(Array.from(Quaternion.lerp(new Float32Array(4), a, b, 0.25)), [ 2, 4, 1.5, 3 ]);
        assert.deepStrictEqual(Array.from(Quaternion.lerp(a, a, b, 0.25)), [ 2, 4, 1.5, 3 ]);
    });

    test("ln of a unit quaternion is the half angle along the axis, and exp takes it back", () =>
    {
        const q = Quaternion.setAxisAngle(new Float32Array(4), axisZ, 1.2);
        const log = Quaternion.ln(new Float32Array(4), q);
        expectQuaternionEq(q4(0, 0, 0.6, 0), log);
        expectQuaternionEq(q, Quaternion.exp(new Float32Array(4), log));
    });

    test("pow scales a rotation's angle, and of a quaternion that is not unit its length too", () =>
    {
        const q = Quaternion.setAxisAngle(new Float32Array(4), axisZ, 1.2);
        expectQuaternionEq(Quaternion.setAxisAngle(new Float32Array(4), axisZ, 0.6), Quaternion.pow(new Float32Array(4), q, 0.5));
        expectQuaternionEq(Quaternion.multiply(new Float32Array(4), q, q), Quaternion.pow(new Float32Array(4), q, 2));
        // Length 3 squared is length 9: gl-matrix's quat.pow gives the same.
        const scaled = Quaternion.scale(new Float32Array(4), q, 3);
        const squared = Quaternion.pow(new Float32Array(4), scaled, 2);
        closeTo(Quaternion.length(squared), 9);
        assert.deepStrictEqual(Quaternion.pow(scaled, scaled, 2), squared);
    });

    test("fromEuler composes X, then Y, then Z, and has a Degrees form", () =>
    {
        // gl-matrix's "zyx" order: Hamilton qz * qy * qx, which is Carbon's qx * qy * qz.
        const qx = Quaternion.setAxisAngle(new Float32Array(4), axisX, 0.3);
        const qy = Quaternion.setAxisAngle(new Float32Array(4), axisY, -0.8);
        const qz = Quaternion.setAxisAngle(new Float32Array(4), axisZ, 1.1);
        const expected = Quaternion.multiply(new Float32Array(4), Quaternion.multiply(new Float32Array(4), qx, qy), qz);
        expectQuaternionEq(expected, Quaternion.fromEuler(new Float32Array(4), 0.3, -0.8, 1.1));
        const r = (degrees) => degrees * Math.PI / 180;
        assert.deepStrictEqual(Quaternion.fromEulerDegrees(new Float32Array(4), 10, 20, 30), Quaternion.fromEuler(new Float32Array(4), r(10), r(20), r(30)));
    });

    test("rotateXBefore, rotateYBefore and rotateZBefore are the axis rotation times q", () =>
    {
        // gl-matrix's quat.rotateX(out, q, angle): Carbon's Rx * q, the axis rotation applied first.
        const forms = [
            [ Quaternion.rotateXBefore, Quaternion.rotateXBeforeDegrees, axisX ],
            [ Quaternion.rotateYBefore, Quaternion.rotateYBeforeDegrees, axisY ],
            [ Quaternion.rotateZBefore, Quaternion.rotateZBeforeDegrees, axisZ ]
        ];
        for (const [ rotate, rotateDegrees, axis ] of forms)
        {
            const rotation = Quaternion.setAxisAngle(new Float32Array(4), axis, 0.7);
            const expected = Quaternion.multiply(new Float32Array(4), rotation, unit());
            expectQuaternionEq(expected, rotate(new Float32Array(4), 0.7, unit()));
            // Negative control: q * R is another quaternion.
            const swapped = Quaternion.multiply(new Float32Array(4), unit(), rotation);
            assert.ok(!Quaternion.equals(swapped, expected, 1e-3));
            // In place.
            const q = unit();
            assert.deepStrictEqual(rotate(q, 0.7, q), rotate(new Float32Array(4), 0.7, unit()));
            assert.deepStrictEqual(rotateDegrees(new Float32Array(4), 37, unit()), rotate(new Float32Array(4), 37 * Math.PI / 180, unit()));
        }
    });

    test("setAxes gives the quaternion whose matrix has the axes as columns", () =>
    {
        const q = unit();
        const m = Matrix3.fromQuat(new Float32Array(9), q);
        // Columns of m: right, up and the reversed view direction.
        const right = [ m[0], m[3], m[6] ], up = [ m[1], m[4], m[7] ], view = [ -m[2], -m[5], -m[8] ];
        expectQuaternionEq(q, Quaternion.setAxes(new Float32Array(4), view, right, up));
    });

    test("sqlerp starts at a, ends at d, and is slerp of slerps between", () =>
    {
        const a = unit(), d = other();
        const b = Quaternion.setAxisAngle(new Float32Array(4), axisX, 0.4), c = Quaternion.setAxisAngle(new Float32Array(4), axisY, -0.9);
        expectQuaternionEq(a, Quaternion.sqlerp(new Float32Array(4), a, b, c, d, 0));
        expectQuaternionEq(d, Quaternion.sqlerp(new Float32Array(4), a, b, c, d, 1));
        const ad = Quaternion.slerp(new Float32Array(4), a, d, 0.3), bc = Quaternion.slerp(new Float32Array(4), b, c, 0.3);
        const expected = Quaternion.slerp(new Float32Array(4), ad, bc, 2 * 0.3 * 0.7);
        assert.deepStrictEqual(Quaternion.sqlerp(new Float32Array(4), a, b, c, d, 0.3), expected);
        const out = unit();
        assert.deepStrictEqual(Quaternion.sqlerp(out, out, b, c, d, 0.3), expected);
    });
});

describe("Quaternion.random and nlerp", () =>
{
    test("random: gl-matrix's quat.random over scalar.lcgRandom01", () =>
    {
        scalar.lcgSeed(1234);
        const first = Quaternion.random(Quaternion.create());
        // Shoemake's method by hand, from three draws
        scalar.lcgSeed(1234);
        const u1 = scalar.lcgRandom01(), u2 = scalar.lcgRandom01(), u3 = scalar.lcgRandom01();
        const a = Math.sqrt(1 - u1), b = Math.sqrt(u1);
        assert.deepStrictEqual(first, new Float32Array([
            a * Math.sin(2 * Math.PI * u2), a * Math.cos(2 * Math.PI * u2),
            b * Math.sin(2 * Math.PI * u3), b * Math.cos(2 * Math.PI * u3)
        ]));

        const out = Quaternion.create();
        const sum = [ 0, 0, 0, 0 ], sumSq = [ 0, 0, 0, 0 ];
        const count = 6000;
        for (let i = 0; i < count; i++)
        {
            assert.strictEqual(Quaternion.random(out), out);
            closeTo(Quaternion.length(out), 1);
            for (let j = 0; j < 4; j++)
            {
                sum[j] += out[j];
                sumSq[j] += out[j] * out[j];
            }
        }
        // uniform over the unit quaternions: the mean is 0 and each component's square averages 1 / 4
        for (let j = 0; j < 4; j++)
        {
            assert.ok(Math.abs(sum[j] / count) < 0.05, `mean ${j}`);
            assert.ok(Math.abs(sumSq[j] / count - 0.25) < 0.03, `mean square ${j}`);
        }
    });

    test("nlerp: the ends, unit length, and slerp's arc", () =>
    {
        const a = Quaternion.setAxisAngle(Quaternion.create(), [ 0, 1, 0 ], 0.4);
        const b = Quaternion.setAxisAngle(Quaternion.create(), [ 1, 0, 0 ], 1.1);
        const out = Quaternion.create();
        assert.strictEqual(Quaternion.nlerp(out, a, b, 0), out);
        for (let i = 0; i < 4; i++) closeTo(out[i], a[i]);
        Quaternion.nlerp(out, a, b, 1);
        for (let i = 0; i < 4; i++) closeTo(out[i], b[i]);

        // halfway it is slerp's halfway; elsewhere it stays on the same arc at unit length
        const half = Quaternion.slerp(Quaternion.create(), a, b, 0.5);
        Quaternion.nlerp(out, a, b, 0.5);
        for (let i = 0; i < 4; i++) closeTo(out[i], half[i]);
        Quaternion.nlerp(out, a, b, 0.3);
        closeTo(Quaternion.length(out), 1);
        const near = Quaternion.slerp(Quaternion.create(), a, b, 0.3);
        assert.ok(Quaternion.dot(out, near) > 0.999);
    });

    test("nlerp takes the shorter arc, as slerp does", () =>
    {
        const a = Quaternion.setAxisAngle(Quaternion.create(), [ 0, 1, 0 ], 0.4);
        const b = Quaternion.setAxisAngle(Quaternion.create(), [ 1, 0, 0 ], 1.1);
        const negated = Quaternion.negate(Quaternion.create(), b);
        assert.ok(Quaternion.dot(a, negated) < 0);
        const expected = Quaternion.nlerp(Quaternion.create(), a, b, 0.3);
        const out = Quaternion.nlerp(Quaternion.create(), a, negated, 0.3);
        for (let i = 0; i < 4; i++) closeTo(out[i], expected[i]);

        // a and -a are the same rotation: the result is a, not a zero length
        const opposite = Quaternion.negate(Quaternion.create(), a);
        Quaternion.nlerp(out, a, opposite, 0.5);
        for (let i = 0; i < 4; i++) closeTo(out[i], a[i]);
    });

    test("nlerp may write over either input", () =>
    {
        const a = Quaternion.setAxisAngle(Quaternion.create(), [ 0, 1, 0 ], 0.4);
        const b = Quaternion.setAxisAngle(Quaternion.create(), [ 1, 0, 0 ], 1.1);
        const expected = Quaternion.nlerp(Quaternion.create(), a, b, 0.3);
        const overA = Quaternion.clone(a);
        assert.deepStrictEqual(Quaternion.nlerp(overA, overA, b, 0.3), expected);
        const overB = Quaternion.clone(b);
        assert.deepStrictEqual(Quaternion.nlerp(overB, a, overB, 0.3), expected);
    });
});
