// Ported from math\tests\Vector4.cpp (gtest). Same test names.
// Deliberately not ported: Vec4Transform and MultiplyByMatrix - they exercise
// Matrix's Transform / operator*(Vector4, Matrix), which belong to the matrix
// module being ported separately.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector4 } from "../src/Vector4.js";
import { Vector3 } from "../src/Vector3.js";
import { lcgRandom01, lcgSeed } from "../src/scalar.js";

test("Vector4Test.Constructors", () =>
{
    const vec1 = Vector4.fromValues(1, 2, 3, 4);
    assert.equal(vec1[0], 1);
    assert.equal(vec1[1], 2);
    assert.equal(vec1[2], 3);
    assert.equal(vec1[3], 4);

    const vec2 = Vector4.copy(Vector4.create(), vec1);
    assert.equal(vec2[0], 1);
    assert.equal(vec2[1], 2);
    assert.equal(vec2[2], 3);
    assert.equal(vec2[3], 4);

    const xyz = Vector3.fromValues(1, 2, 3);
    const vec4 = Vector4.fromVector3(Vector4.create(), xyz, 4);
    assert.equal(vec4[0], 1);
    assert.equal(vec4[1], 2);
    assert.equal(vec4[2], 3);
    assert.equal(vec4[3], 4);
});

test("Vector4Test.Subscripts", () =>
{
    const vec1 = Vector4.fromValues(1, 2, 3, 4);
    assert.equal(vec1[0], 1);
    assert.equal(vec1[1], 2);
    assert.equal(vec1[2], 3);
    assert.equal(vec1[3], 4);

    const vec2 = Vector4.fromValues(1, 2, 3, 4);
    assert.equal(vec2[0], 1);
    assert.equal(vec2[1], 2);
    assert.equal(vec2[2], 3);
    assert.equal(vec2[3], 4);
});

test("Vector4Test.Additions", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4);
    const b = Vector4.fromValues(4, 5, 6, 7);

    Vector4.add(a, a, b);
    assert.equal(a[0], 5);
    assert.equal(a[1], 7);
    assert.equal(a[2], 9);
    assert.equal(a[3], 11);

    Vector4.add(a, a, a);
    assert.equal(a[0], 10);
    assert.equal(a[1], 14);
    assert.equal(a[2], 18);
    assert.equal(a[3], 22);

    const c = Vector4.add(Vector4.create(), a, b);
    assert.equal(c[0], 14);
    assert.equal(c[1], 19);
    assert.equal(c[2], 24);
    assert.equal(c[3], 29);
});

test("Vector4Test.Subtractions", () =>
{
    const a = Vector4.fromValues(12, 23, 4, 45);
    const b = Vector4.fromValues(4, 5, 6, 7);

    Vector4.subtract(a, a, b);
    assert.equal(a[0], 8);
    assert.equal(a[1], 18);
    assert.equal(a[2], -2);
    assert.equal(a[3], 38);

    const c = Vector4.subtract(Vector4.create(), a, b);
    assert.equal(c[0], 4);
    assert.equal(c[1], 13);
    assert.equal(c[2], -8);
    assert.equal(c[3], 31);

    const d = Vector4.subtract(Vector4.create(), a, a);
    assert.equal(d[0], 0);
    assert.equal(d[1], 0);
    assert.equal(d[2], 0);
    assert.equal(d[3], 0);
});

test("Vector4Test.Scaling", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4);

    Vector4.scale(a, a, 0.5);
    assert.equal(a[0], 0.5);
    assert.equal(a[1], 1);
    assert.equal(a[2], 1.5);
    assert.equal(a[3], 2);

    const b = Vector4.scale(Vector4.create(), a, -10);
    assert.equal(b[0], -5);
    assert.equal(b[1], -10);
    assert.equal(b[2], -15);
    assert.equal(b[3], -20);

    Vector4.divideScalar(b, b, -2);
    assert.equal(b[0], 2.5);
    assert.equal(b[1], 5);
    assert.equal(b[2], 7.5);
    assert.equal(b[3], 10);

    const c = Vector4.divideScalar(Vector4.create(), b, 0.1);
    assert.equal(c[0], 25);
    assert.equal(c[1], 50);
    assert.equal(c[2], 75);
    assert.equal(c[3], 100);

    Vector4.scale(b, b, 0);
    assert.equal(b[0], 0);
    assert.equal(b[1], 0);
    assert.equal(b[2], 0);
    assert.equal(b[3], 0);

    Vector4.divideScalar(c, c, b[0]);
    assert.ok(!Number.isFinite(c[0]));
    assert.ok(!Number.isFinite(c[1]));
    assert.ok(!Number.isFinite(c[2]));
    assert.ok(!Number.isFinite(c[3]));

    const d = Vector4.scale(Vector4.create(), a, 3);
    assert.equal(d[0], 1.5);
    assert.equal(d[1], 3);
    assert.equal(d[2], 4.5);
    assert.equal(d[3], 6);
});

test("Vector4Test.Signs", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4);

    const b = Vector4.copy(Vector4.create(), a);
    assert.equal(b[0], 1);
    assert.equal(b[1], 2);
    assert.equal(b[2], 3);
    assert.equal(b[3], 4);

    const c = Vector4.negate(Vector4.create(), a);
    assert.equal(c[0], -1);
    assert.equal(c[1], -2);
    assert.equal(c[2], -3);
    assert.equal(c[3], -4);
});

test("Vector4Test.Comparisons", () =>
{
    const v = Vector4.fromValues;
    assert.ok(Vector4.exactEquals(v(1, 2, 3, 4), v(1, 2, 3, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 2, 3, 4), v(3, 2, 3, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 2, 3, 4), v(1, 0, 3, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 2, 3, 4), v(1, 2, 0, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 0, 3, 4), v(1, 2, 3, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 0, 3, 4), v(1, 2, 3, 5)));

    assert.ok(!(!Vector4.exactEquals(v(1, 2, 3, 4), v(1, 2, 3, 4))));
    assert.ok(!Vector4.exactEquals(v(1, 2, 3, 4), v(3, 2, 3, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 2, 3, 4), v(1, 0, 3, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 2, 3, 4), v(1, 2, 0, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 0, 3, 4), v(1, 2, 3, 4)));
    assert.ok(!Vector4.exactEquals(v(1, 0, 3, 4), v(1, 2, 3, 5)));
});

test("Vector4Test.DotProduct", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4);
    const b = Vector4.fromValues(4, 5, 6, 7);
    assert.equal(Vector4.dot(a, b), 60);
});

// ------------------------------------------------------------------------------------
// The gl-matrix-shaped additions (ours). Each is held to gl-matrix's formula, written out here in doubles; ours
// rounds where Carbon would hold a float, so the two agree to float precision.
// ------------------------------------------------------------------------------------

const f32 = Math.fround;

function expectVectorNear(expected, actual, tolerance = 1e-5)
{
    assert.equal(actual.length, expected.length);
    for (let i = 0; i < expected.length; i++)
    {
        const tol = tolerance * Math.max(Math.abs(expected[i]), 1);
        assert.ok(Math.abs(expected[i] - actual[i]) <= tol, `[${i}] expected ${expected[i]}, got ${actual[i]}`);
    }
}

test("clone, set and zero", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4);
    const b = Vector4.clone(a);
    assert.notEqual(b, a);
    assert.deepEqual(Array.from(b), [ 1, 2, 3, 4 ]);
    assert.equal(Vector4.set(b, 5, 6, 7, 8), b);
    assert.deepEqual(Array.from(b), [ 5, 6, 7, 8 ]);
    assert.equal(Vector4.zero(b), b);
    assert.deepEqual(Array.from(b), [ 0, 0, 0, 0 ]);
});

test("length, squaredLength, distance, squaredDistance and normalize", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4), b = Vector4.fromValues(3, 6, 7, 9);
    assert.equal(Vector4.squaredLength(Vector4.fromValues(1, 2, 2, 4)), 25);
    assert.equal(Vector4.length(Vector4.fromValues(1, 2, 2, 4)), 5);
    assert.equal(Vector4.squaredDistance(a, b), 4 + 16 + 16 + 25);
    assert.equal(Vector4.distance(a, b), f32(Math.sqrt(61)));
    assert.equal(Vector4.distance(a, b), Vector4.length(Vector4.subtract(Vector4.create(), a, b)));

    const n = Vector4.normalize(Vector4.create(), Vector4.fromValues(1, 2, 2, 4));
    expectVectorNear([ 0.2, 0.4, 0.4, 0.8 ], n);
    // A zero vector stays zero, as in gl-matrix.
    assert.deepEqual(Array.from(Vector4.normalize(Vector4.create(), Vector4.create())), [ 0, 0, 0, 0 ]);
    const alias = Vector4.fromValues(1, 2, 2, 4);
    assert.equal(Vector4.normalize(alias, alias), alias);
    assert.deepEqual(Array.from(alias), Array.from(n));
});

test("scaleAndAdd and lerp, and out as either input", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4), b = Vector4.fromValues(0.5, -4, 2, 8);
    assert.deepEqual(Array.from(Vector4.scaleAndAdd(Vector4.create(), a, b, 2.5)), [ 2.25, -8, 8, 24 ]);
    assert.deepEqual(Array.from(Vector4.lerp(Vector4.create(), a, b, 0.5)), [ 0.75, -1, 2.5, 6 ]);
    assert.deepEqual(Array.from(Vector4.lerp(Vector4.create(), a, b, 0)), [ 1, 2, 3, 4 ]);
    assert.deepEqual(Array.from(Vector4.lerp(Vector4.create(), a, b, 1)), [ 0.5, -4, 2, 8 ]);

    const aliasA = Vector4.clone(a), aliasB = Vector4.clone(b);
    assert.equal(Vector4.scaleAndAdd(aliasA, aliasA, b, 2.5), aliasA);
    Vector4.scaleAndAdd(aliasB, a, aliasB, 2.5);
    assert.deepEqual(Array.from(aliasA), [ 2.25, -8, 8, 24 ]);
    assert.deepEqual(Array.from(aliasB), [ 2.25, -8, 8, 24 ]);
    const lerpAlias = Vector4.clone(b);
    Vector4.lerp(lerpAlias, a, lerpAlias, 0.5);
    assert.deepEqual(Array.from(lerpAlias), [ 0.75, -1, 2.5, 6 ]);
});

test("max, min, divide, inverse, ceil, floor and round, as gl-matrix's", () =>
{
    const a = Vector4.fromValues(1.5, -2.5, 0.25, 8), b = Vector4.fromValues(-4, 0.5, 2, 8);
    assert.deepEqual(Array.from(Vector4.max(Vector4.create(), a, b)), [ 1.5, 0.5, 2, 8 ]);
    assert.deepEqual(Array.from(Vector4.min(Vector4.create(), a, b)), [ -4, -2.5, 0.25, 8 ]);
    assert.deepEqual(Array.from(Vector4.divide(Vector4.create(), a, b)), [ -0.375, -5, 0.125, 1 ]);
    assert.deepEqual(Array.from(Vector4.inverse(Vector4.create(), b)), [ -0.25, 2, 0.5, 0.125 ]);
    assert.deepEqual(Array.from(Vector4.ceil(Vector4.create(), a)), [ 2, -2, 1, 8 ]);
    assert.deepEqual(Array.from(Vector4.floor(Vector4.create(), a)), [ 1, -3, 0, 8 ]);
    // gl-matrix 3.4's round sends a half away from zero; Math.round would give -2 for -2.5.
    assert.deepEqual(Array.from(Vector4.round(Vector4.create(), a)), [ 2, -3, 0, 8 ]);
    const alias = Vector4.clone(a);
    Vector4.max(alias, alias, b);
    assert.deepEqual(Array.from(alias), [ 1.5, 0.5, 2, 8 ]);
});

test("equals compares within Carbon's tolerance, as Vector3.equals does", () =>
{
    const a = Vector4.fromValues(1, 2, 3, 4);
    assert.ok(Vector4.equals(a, Vector4.fromValues(1, 2, 3, 4)));
    assert.ok(Vector4.equals(a, Vector4.fromValues(1, 2, 3, 4.000001)));
    assert.ok(!Vector4.equals(a, Vector4.fromValues(1, 2, 3, 4.001)));
    assert.ok(Vector4.equals(a, Vector4.fromValues(1, 2, 3, 4.001), 0.01));
});

test("transformQuat rotates x, y and z as gl-matrix does and keeps w", () =>
{
    // A quarter turn about Z: (1, 0, 0) goes to (0, 1, 0).
    const quarterZ = new Float32Array([ 0, 0, Math.SQRT1_2, Math.SQRT1_2 ]);
    expectVectorNear([ 0, 1, 0, 7 ], Vector4.transformQuat(Vector4.create(), Vector4.fromValues(1, 0, 0, 7), quarterZ));

    // gl-matrix's formula, v + 2w(q x v) + 2 q x (q x v), for a unit quaternion.
    const length = Math.hypot(0.2, -0.4, 0.3, 0.8);
    const q = new Float32Array([ 0.2 / length, -0.4 / length, 0.3 / length, 0.8 / length ]);
    const a = Vector4.fromValues(1, -2, 3, 0.5);
    let tx = q[1] * a[2] - q[2] * a[1], ty = q[2] * a[0] - q[0] * a[2], tz = q[0] * a[1] - q[1] * a[0];
    tx += tx; ty += ty; tz += tz;
    const expected = [
        a[0] + q[3] * tx + q[1] * tz - q[2] * ty,
        a[1] + q[3] * ty + q[2] * tx - q[0] * tz,
        a[2] + q[3] * tz + q[0] * ty - q[1] * tx,
        0.5
    ];
    expectVectorNear(expected, Vector4.transformQuat(Vector4.create(), a, q));
    const alias = Vector4.clone(a);
    assert.equal(Vector4.transformQuat(alias, alias, q), alias);
    expectVectorNear(expected, alias);
});

test("forEach visits vectors by stride, offset and count, as gl-matrix's", () =>
{
    const double = (out, v, arg) => Vector4.scale(out, v, arg);
    const data = new Float32Array([ 9, 1, 2, 3, 4, 9, 5, 6, 7, 8, 9, 1, 1, 1, 1 ]);
    assert.equal(Vector4.forEach(data, 5, 1, 2, double, 2), data);
    assert.deepEqual(Array.from(data), [ 9, 2, 4, 6, 8, 9, 10, 12, 14, 16, 9, 1, 1, 1, 1 ]);
    const packed = new Float32Array([ 1, 2, 3, 4, 5, 6, 7, 8 ]);
    Vector4.forEach(packed, 0, 0, 0, double, 3);
    assert.deepEqual(Array.from(packed), [ 3, 6, 9, 12, 15, 18, 21, 24 ]);
});

test("Vector4.random: gl-matrix's vec4.random over scalar.lcgRandom01", () =>
{
    lcgSeed(1234);
    const first = Vector4.random(Vector4.create());
    // Marsaglia's method by hand: two points inside the unit disc, each by rejection
    lcgSeed(1234);
    let v1, v2, v3, v4, s1, s2;
    do
    {
        v1 = lcgRandom01() * 2 - 1;
        v2 = lcgRandom01() * 2 - 1;
        s1 = v1 * v1 + v2 * v2;
    }
    while (s1 >= 1);
    do
    {
        v3 = lcgRandom01() * 2 - 1;
        v4 = lcgRandom01() * 2 - 1;
        s2 = v3 * v3 + v4 * v4;
    }
    while (s2 >= 1);
    const d = Math.sqrt((1 - s1) / s2);
    assert.deepEqual(Array.from(first), [ Math.fround(v1), Math.fround(v2), Math.fround(v3 * d), Math.fround(v4 * d) ]);

    const out = Vector4.create();
    const sum = [ 0, 0, 0, 0 ], sumSq = [ 0, 0, 0, 0 ];
    const count = 6000;
    for (let i = 0; i < count; i++)
    {
        assert.equal(Vector4.random(out, 2), out);
        assert.ok(Math.abs(Math.hypot(out[0], out[1], out[2], out[3]) - 2) < 1e-5);
        for (let j = 0; j < 4; j++)
        {
            sum[j] += out[j];
            sumSq[j] += out[j] * out[j];
        }
    }
    // uniform over the 4D sphere: the mean is the centre and each component's square averages scale^2 / 4
    for (let j = 0; j < 4; j++)
    {
        assert.ok(Math.abs(sum[j] / count) < 0.1, `mean ${j}`);
        assert.ok(Math.abs(sumSq[j] / count - 1) < 0.1, `mean square ${j}`);
    }
});
