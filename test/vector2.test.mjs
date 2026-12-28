// Ported from math\tests\Vector2.cpp (gtest). Same test names.
// EXPECT_EQ on floats -> strict equality (float expressions on the expectation side
// are wrapped in Math.fround, matching the C++ float computation).

import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector2 } from "../src/Vector2.js";
import { lcgRandom01, lcgSeed } from "../src/scalar.js";

const f32 = Math.fround;

test("Vector2Test.Constructors", () =>
{
    const vec1 = Vector2.fromValues(1, 2);
    assert.equal(vec1[0], 1);
    assert.equal(vec1[1], 2);

    const vec2 = Vector2.copy(Vector2.create(), vec1);
    assert.equal(vec2[0], 1);
    assert.equal(vec2[1], 2);
});

test("Vector2Test.Additions", () =>
{
    const a = Vector2.fromValues(1, 2);
    const b = Vector2.fromValues(4, 5);

    Vector2.add(a, a, b);
    assert.equal(a[0], 5);
    assert.equal(a[1], 7);

    Vector2.add(a, a, a);
    assert.equal(a[0], 10);
    assert.equal(a[1], 14);

    const c = Vector2.add(Vector2.create(), a, b);
    assert.equal(c[0], 14);
    assert.equal(c[1], 19);
});

test("Vector2Test.Subtractions", () =>
{
    const a = Vector2.fromValues(12, 23);
    const b = Vector2.fromValues(4, 5);

    Vector2.subtract(a, a, b);
    assert.equal(a[0], 8);
    assert.equal(a[1], 18);

    const c = Vector2.subtract(Vector2.create(), a, b);
    assert.equal(c[0], 4);
    assert.equal(c[1], 13);

    const d = Vector2.subtract(Vector2.create(), a, a);
    assert.equal(d[0], 0);
    assert.equal(d[1], 0);
});

test("Vector2Test.Scaling", () =>
{
    const a = Vector2.fromValues(1, 2);

    Vector2.scale(a, a, 0.5);
    assert.equal(a[0], 0.5);
    assert.equal(a[1], 1);

    const b = Vector2.scale(Vector2.create(), a, -10);
    assert.equal(b[0], -5);
    assert.equal(b[1], -10);

    Vector2.divideScalar(b, b, -2);
    assert.equal(b[0], 2.5);
    assert.equal(b[1], 5);

    const c = Vector2.divideScalar(Vector2.create(), b, 0.1);
    assert.equal(c[0], 25);
    assert.equal(c[1], 50);

    Vector2.scale(b, b, 0);
    assert.equal(b[0], 0);
    assert.equal(b[1], 0);

    Vector2.divideScalar(c, c, b[0]);
    assert.ok(!Number.isFinite(c[0]));
    assert.ok(!Number.isFinite(c[1]));

    const d = Vector2.scale(Vector2.create(), a, 3);
    assert.equal(d[0], 1.5);
    assert.equal(d[1], 3);
});

test("Vector2Test.Signs", () =>
{
    const a = Vector2.fromValues(1, 2);

    const b = Vector2.copy(Vector2.create(), a);
    assert.equal(b[0], 1);
    assert.equal(b[1], 2);

    const c = Vector2.negate(Vector2.create(), a);
    assert.equal(c[0], -1);
    assert.equal(c[1], -2);
});

test("Vector2Test.Comparisons", () =>
{
    const v = Vector2.fromValues;
    assert.ok(Vector2.exactEquals(v(1, 2), v(1, 2)));
    assert.ok(!Vector2.exactEquals(v(1, 2), v(3, 2)));
    assert.ok(!Vector2.exactEquals(v(1, 2), v(1, 0)));
    assert.ok(!Vector2.exactEquals(v(1, 0), v(1, 2)));

    assert.ok(!(!Vector2.exactEquals(v(1, 2), v(1, 2))));
    assert.ok(!Vector2.exactEquals(v(1, 2), v(3, 2)));
    assert.ok(!Vector2.exactEquals(v(1, 2), v(1, 0)));
    assert.ok(!Vector2.exactEquals(v(1, 0), v(1, 2)));
});

test("Vector2Test.Length", () =>
{
    const a = Vector2.fromValues(1, 2);
    assert.equal(Vector2.length(a), f32(Math.sqrt(5)));
});

test("Vector2Test.Vec2Normalize", () =>
{
    const a = Vector2.fromValues(1, 2);
    const l = f32(Math.sqrt(a[0] * a[0] + a[1] * a[1]));

    const b = Vector2.normalize(Vector2.create(), a);
    assert.equal(b[0], f32(a[0] / l));
    assert.equal(b[1], f32(a[1] / l));
});

// ------------------------------------------------------------------------------------
// The gl-matrix-shaped additions (ours). Each is held to gl-matrix's formula, written out here in doubles; ours
// rounds where Carbon would hold a float, so the two agree to float precision.
// ------------------------------------------------------------------------------------

function expectNear(expected, actual, tolerance = 1e-5)
{
    assert.ok(Math.abs(expected - actual) <= tolerance * Math.max(Math.abs(expected), 1), `expected ${expected}, got ${actual}`);
}

test("clone, set and zero", () =>
{
    const a = Vector2.fromValues(1, 2);
    const b = Vector2.clone(a);
    assert.notEqual(b, a);
    assert.deepEqual(Array.from(b), [ 1, 2 ]);
    assert.equal(Vector2.set(b, 3, 4), b);
    assert.deepEqual(Array.from(b), [ 3, 4 ]);
    assert.equal(Vector2.zero(b), b);
    assert.deepEqual(Array.from(b), [ 0, 0 ]);
});

test("dot, squaredLength, distance and squaredDistance", () =>
{
    const a = Vector2.fromValues(1, 2), b = Vector2.fromValues(4, 6);
    assert.equal(Vector2.dot(a, b), 16);
    assert.equal(Vector2.squaredLength(b), 52);
    assert.equal(Vector2.squaredDistance(a, b), 25);
    assert.equal(Vector2.distance(a, b), 5);

    const c = Vector2.fromValues(0.1, -7.3), d = Vector2.fromValues(-3.6, 0.2);
    assert.equal(Vector2.distance(c, d), Vector2.length(Vector2.subtract(Vector2.create(), c, d)));
    expectNear(Math.hypot(c[0] - d[0], c[1] - d[1]), Vector2.distance(c, d));
    expectNear(c[0] * d[0] + c[1] * d[1], Vector2.dot(c, d));
});

test("scaleAndAdd and lerp, and out as either input", () =>
{
    const a = Vector2.fromValues(1, 2), b = Vector2.fromValues(0.5, -4);
    assert.deepEqual(Array.from(Vector2.scaleAndAdd(Vector2.create(), a, b, 2.5)), [ 2.25, -8 ]);
    assert.deepEqual(Array.from(Vector2.lerp(Vector2.create(), a, b, 0.5)), [ 0.75, -1 ]);
    assert.deepEqual(Array.from(Vector2.lerp(Vector2.create(), a, b, 0)), [ 1, 2 ]);
    assert.deepEqual(Array.from(Vector2.lerp(Vector2.create(), a, b, 1)), [ 0.5, -4 ]);

    const aliasA = Vector2.clone(a), aliasB = Vector2.clone(b);
    assert.equal(Vector2.scaleAndAdd(aliasA, aliasA, b, 2.5), aliasA);
    Vector2.scaleAndAdd(aliasB, a, aliasB, 2.5);
    assert.deepEqual(Array.from(aliasA), [ 2.25, -8 ]);
    assert.deepEqual(Array.from(aliasB), [ 2.25, -8 ]);
    const lerpAlias = Vector2.clone(b);
    Vector2.lerp(lerpAlias, a, lerpAlias, 0.5);
    assert.deepEqual(Array.from(lerpAlias), [ 0.75, -1 ]);
});

test("max, min, inverse, ceil, floor and round, as gl-matrix's", () =>
{
    const a = Vector2.fromValues(1.5, -2.5), b = Vector2.fromValues(-4, 0.5);
    assert.deepEqual(Array.from(Vector2.max(Vector2.create(), a, b)), [ 1.5, 0.5 ]);
    assert.deepEqual(Array.from(Vector2.min(Vector2.create(), a, b)), [ -4, -2.5 ]);
    assert.deepEqual(Array.from(Vector2.inverse(Vector2.create(), b)), [ -0.25, 2 ]);
    assert.deepEqual(Array.from(Vector2.ceil(Vector2.create(), a)), [ 2, -2 ]);
    assert.deepEqual(Array.from(Vector2.floor(Vector2.create(), a)), [ 1, -3 ]);
    // gl-matrix 3.4's round sends a half away from zero; Math.round would give -2 for -2.5.
    assert.deepEqual(Array.from(Vector2.round(Vector2.create(), a)), [ 2, -3 ]);
    const alias = Vector2.clone(a);
    Vector2.max(alias, alias, b);
    assert.deepEqual(Array.from(alias), [ 1.5, 0.5 ]);
});

test("cross lies on Z", () =>
{
    const out = new Float32Array([ 9, 9, 9 ]);
    assert.equal(Vector2.cross(out, Vector2.fromValues(1, 2), Vector2.fromValues(3, 5)), out);
    assert.deepEqual(Array.from(out), [ 0, 0, -1 ]);
});

test("equals compares within Carbon's tolerance, as Vector3.equals does", () =>
{
    const a = Vector2.fromValues(1, 2);
    assert.ok(Vector2.equals(a, Vector2.fromValues(1, 2)));
    assert.ok(Vector2.equals(a, Vector2.fromValues(1.000001, 2)));
    assert.ok(!Vector2.equals(a, Vector2.fromValues(1.001, 2)));
    assert.ok(Vector2.equals(a, Vector2.fromValues(1.001, 2), 0.01));
});

test("rotate, angle and signedAngle, with their Degrees forms", () =>
{
    const zero = Vector2.create(), x = Vector2.fromValues(1, 0), y = Vector2.fromValues(0, 1);
    // A positive quarter turn takes X to Y.
    const turned = Vector2.rotate(Vector2.create(), x, zero, Math.PI / 2);
    expectNear(0, turned[0]);
    expectNear(1, turned[1]);

    const a = Vector2.fromValues(1, 2), origin = Vector2.fromValues(0.5, -1), angle = 0.7;
    const s = Math.sin(angle), c = Math.cos(angle), p0 = a[0] - origin[0], p1 = a[1] - origin[1];
    const rotated = Vector2.rotate(Vector2.create(), a, origin, angle);
    expectNear(p0 * c - p1 * s + origin[0], rotated[0]);
    expectNear(p0 * s + p1 * c + origin[1], rotated[1]);
    const aliasA = Vector2.clone(a), aliasOrigin = Vector2.clone(origin);
    Vector2.rotate(aliasA, aliasA, origin, angle);
    Vector2.rotate(aliasOrigin, a, aliasOrigin, angle);
    assert.deepEqual(Array.from(aliasA), Array.from(rotated));
    assert.deepEqual(Array.from(aliasOrigin), Array.from(rotated));

    assert.equal(Vector2.angle(x, y), f32(Math.PI / 2));
    assert.equal(Vector2.angle(y, x), f32(Math.PI / 2));
    assert.equal(Vector2.signedAngle(x, y), f32(Math.PI / 2));
    assert.equal(Vector2.signedAngle(y, x), f32(-Math.PI / 2));
    expectNear(angle, Vector2.signedAngle(a, Vector2.rotate(Vector2.create(), a, zero, angle)));
    expectNear(angle, Vector2.angle(Vector2.rotate(Vector2.create(), a, zero, angle), a));

    const radians = 37 * Math.PI / 180;
    assert.deepEqual(Vector2.rotateDegrees(Vector2.create(), a, origin, 37), Vector2.rotate(Vector2.create(), a, origin, radians));
    assert.equal(Vector2.angleDegrees(x, y), f32(Math.PI / 2) * 180 / Math.PI);
    assert.equal(Vector2.signedAngleDegrees(y, x), f32(-Math.PI / 2) * 180 / Math.PI);
    expectNear(-90, Vector2.signedAngleDegrees(y, x));
});

test("transformMat3 is the point times the matrix, gl-matrix's result on the same storage", () =>
{
    const m = new Float32Array([ 1, 2, 0, 3, 4, 0, 5, 6, 1 ]);
    const a = Vector2.fromValues(2, -1);
    // gl-matrix: out[0] = m[0] * x + m[3] * y + m[6]; out[1] = m[1] * x + m[4] * y + m[7].
    assert.deepEqual(Array.from(Vector2.transformMat3(Vector2.create(), a, m)), [ 2 - 3 + 5, 4 - 4 + 6 ]);
    const alias = Vector2.clone(a);
    Vector2.transformMat3(alias, alias, m);
    assert.deepEqual(Array.from(alias), [ 4, 6 ]);
});

test("forEach visits vectors by stride, offset and count, as gl-matrix's", () =>
{
    const double = (out, v, arg) => Vector2.scale(out, v, arg);
    const data = new Float32Array([ 9, 1, 2, 9, 3, 4, 9, 5, 6 ]);
    assert.equal(Vector2.forEach(data, 3, 1, 2, double, 2), data);
    assert.deepEqual(Array.from(data), [ 9, 2, 4, 9, 6, 8, 9, 5, 6 ]);
    const packed = new Float32Array([ 1, 2, 3, 4 ]);
    Vector2.forEach(packed, 0, 0, 0, double, 3);
    assert.deepEqual(Array.from(packed), [ 3, 6, 9, 12 ]);
});

test("Vector2.random: gl-matrix's vec2.random over scalar.lcgRandom01", () =>
{
    lcgSeed(1234);
    const first = Vector2.random(Vector2.create());
    // one draw: the angle is lcgRandom01() * 2 * PI
    lcgSeed(1234);
    const angle = lcgRandom01() * 2 * Math.PI;
    assert.deepEqual(Array.from(first), [ f32(Math.cos(angle)), f32(Math.sin(angle)) ]);
    lcgSeed(1234);
    assert.deepEqual(Array.from(Vector2.random(Vector2.create())), Array.from(first));

    const out = Vector2.create();
    let sumX = 0, sumY = 0, sumXX = 0;
    const count = 4000;
    for (let i = 0; i < count; i++)
    {
        assert.equal(Vector2.random(out, 3), out);
        assert.ok(Math.abs(Math.hypot(out[0], out[1]) - 3) < 1e-5);
        sumX += out[0];
        sumY += out[1];
        sumXX += out[0] * out[0];
    }
    // uniform over the circle: the mean is the centre and x * x averages scale^2 / 2
    assert.ok(Math.abs(sumX / count) < 0.15);
    assert.ok(Math.abs(sumY / count) < 0.15);
    assert.ok(Math.abs(sumXX / count - 4.5) < 0.3);
});

test("Vector2.barycentric: u and v weight the second and third points", () =>
{
    const a = Vector2.fromValues(1, 1), b = Vector2.fromValues(5, 1), c = Vector2.fromValues(1, 9);
    assert.deepEqual(Array.from(Vector2.barycentric(Vector2.create(), a, b, c, 0, 0)), [ 1, 1 ]);
    assert.deepEqual(Array.from(Vector2.barycentric(Vector2.create(), a, b, c, 1, 0)), [ 5, 1 ]);
    assert.deepEqual(Array.from(Vector2.barycentric(Vector2.create(), a, b, c, 0, 1)), [ 1, 9 ]);
    assert.deepEqual(Array.from(Vector2.barycentric(Vector2.create(), a, b, c, 0.25, 0.5)), [ 2, 5 ]);
    // outside the triangle it extrapolates
    assert.deepEqual(Array.from(Vector2.barycentric(Vector2.create(), a, b, c, -1, 0)), [ -3, 1 ]);
    // a degenerate triangle gives its one point
    assert.deepEqual(Array.from(Vector2.barycentric(Vector2.create(), a, a, a, 0.3, 0.4)), [ 1, 1 ]);
    // out may alias an input
    assert.equal(Vector2.barycentric(c, a, b, c, 0.25, 0.5), c);
    assert.deepEqual(Array.from(c), [ 2, 5 ]);
});
