// Ported from math\tests\Vector3.cpp (gtest). Same test names.
// EXPECT_FLOAT_EQ -> expectFloatEq (1e-6 relative); EXPECT_EQ on floats -> strict
// equality (float expectation expressions wrapped in Math.fround).
// Deliberately not ported: Vec3Transform, Vec3TransformCoord, Vec3TransformNormal -
// they exercise Matrix's Transform functions, which belong to the matrix module
// being ported separately.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3 } from "../src/Vector3.js";
import { Matrix } from "../src/Matrix.js";
import { Quaternion } from "../src/Quaternion.js";
import * as geometry from "../src/geometry.js";
import * as scalar from "../src/scalar.js";

const f32 = Math.fround;

function expectFloatEq(expected, actual)
{
    if (Number.isNaN(expected) && Number.isNaN(actual)) return;
    if (expected === actual) return;
    const tol = 1e-6 * Math.max(Math.abs(expected), Math.abs(actual), 1);
    assert.ok(Math.abs(expected - actual) <= tol, `expected ${expected}, got ${actual}`);
}

test("Vector3Test.Constructors", () =>
{
    const vec1 = Vector3.fromValues(1, 2, 3);
    assert.equal(vec1[0], 1);
    assert.equal(vec1[1], 2);
    assert.equal(vec1[2], 3);

    const vec2 = Vector3.copy(Vector3.create(), vec1);
    assert.equal(vec2[0], 1);
    assert.equal(vec2[1], 2);
    assert.equal(vec2[2], 3);
});

test("Vector3Test.Additions", () =>
{
    const a = Vector3.fromValues(1, 2, 3);
    const b = Vector3.fromValues(4, 5, 6);

    Vector3.add(a, a, b);
    assert.equal(a[0], 5);
    assert.equal(a[1], 7);
    assert.equal(a[2], 9);

    Vector3.add(a, a, a);
    assert.equal(a[0], 10);
    assert.equal(a[1], 14);
    assert.equal(a[2], 18);

    const c = Vector3.add(Vector3.create(), a, b);
    assert.equal(c[0], 14);
    assert.equal(c[1], 19);
    assert.equal(c[2], 24);
});

test("Vector3Test.Subtractions", () =>
{
    const a = Vector3.fromValues(12, 23, 4);
    const b = Vector3.fromValues(4, 5, 6);

    Vector3.subtract(a, a, b);
    assert.equal(a[0], 8);
    assert.equal(a[1], 18);
    assert.equal(a[2], -2);

    const c = Vector3.subtract(Vector3.create(), a, b);
    assert.equal(c[0], 4);
    assert.equal(c[1], 13);
    assert.equal(c[2], -8);

    const d = Vector3.subtract(Vector3.create(), a, a);
    assert.equal(d[0], 0);
    assert.equal(d[1], 0);
    assert.equal(d[2], 0);
});

test("Vector3Test.Scaling", () =>
{
    const a = Vector3.fromValues(1, 2, 3);

    Vector3.scale(a, a, 0.5);
    assert.equal(a[0], 0.5);
    assert.equal(a[1], 1);
    assert.equal(a[2], 1.5);

    const b = Vector3.scale(Vector3.create(), a, -10);
    assert.equal(b[0], -5);
    assert.equal(b[1], -10);
    assert.equal(b[2], -15);

    Vector3.divideScalar(b, b, -2);
    assert.equal(b[0], 2.5);
    assert.equal(b[1], 5);
    assert.equal(b[2], 7.5);

    const c = Vector3.divideScalar(Vector3.create(), b, 0.1);
    assert.equal(c[0], 25);
    assert.equal(c[1], 50);
    assert.equal(c[2], 75);

    Vector3.scale(b, b, 0);
    assert.equal(b[0], 0);
    assert.equal(b[1], 0);
    assert.equal(b[2], 0);

    Vector3.divideScalar(c, c, b[0]);
    assert.ok(!Number.isFinite(c[0]));
    assert.ok(!Number.isFinite(c[1]));
    assert.ok(!Number.isFinite(c[2]));

    const d = Vector3.scale(Vector3.create(), a, 3);
    assert.equal(d[0], 1.5);
    assert.equal(d[1], 3);
    assert.equal(d[2], 4.5);
});

test("Vector3Test.Signs", () =>
{
    const a = Vector3.fromValues(1, 2, 3);

    const b = Vector3.copy(Vector3.create(), a);
    assert.equal(b[0], 1);
    assert.equal(b[1], 2);
    assert.equal(b[2], 3);

    const c = Vector3.negate(Vector3.create(), a);
    assert.equal(c[0], -1);
    assert.equal(c[1], -2);
    assert.equal(c[2], -3);
});

test("Vector3Test.Comparisons", () =>
{
    const v = Vector3.fromValues;
    assert.ok(Vector3.exactEquals(v(1, 2, 3), v(1, 2, 3)));
    assert.ok(!Vector3.exactEquals(v(1, 2, 3), v(3, 2, 3)));
    assert.ok(!Vector3.exactEquals(v(1, 2, 3), v(1, 0, 3)));
    assert.ok(!Vector3.exactEquals(v(1, 2, 3), v(1, 2, 0)));
    assert.ok(!Vector3.exactEquals(v(1, 0, 3), v(1, 2, 3)));

    assert.ok(!(!Vector3.exactEquals(v(1, 2, 3), v(1, 2, 3))));
    assert.ok(!Vector3.exactEquals(v(1, 2, 3), v(3, 2, 3)));
    assert.ok(!Vector3.exactEquals(v(1, 2, 3), v(1, 0, 3)));
    assert.ok(!Vector3.exactEquals(v(1, 2, 3), v(1, 2, 0)));
    assert.ok(!Vector3.exactEquals(v(1, 0, 3), v(1, 2, 3)));
});

test("Vector3Test.DotProduct", () =>
{
    const a = Vector3.fromValues(1, 2, 3);
    const b = Vector3.fromValues(4, 5, 6);
    assert.equal(Vector3.dot(a, b), 32);
});

test("Vector3Test.Length", () =>
{
    const a = Vector3.fromValues(1, 2, 3);
    assert.equal(Vector3.length(a), f32(Math.sqrt(14)));
});

test("Vector3Test.CrossProduct", () =>
{
    const a = Vector3.fromValues(1, 2, 3);
    const b = Vector3.fromValues(2, 3, 4);
    const c = Vector3.cross(Vector3.create(), a, b);
    assert.equal(c[0], -1);
    assert.equal(c[1], 2);
    assert.equal(c[2], -1);
});

test("Vector3Test.Vec3Minimize", () =>
{
    const a = Vector3.fromValues(14, 2, 53);
    const b = Vector3.fromValues(3, 32, 4);

    const c = Vector3.min(Vector3.create(), a, b);
    assert.equal(c[0], 3);
    assert.equal(c[1], 2);
    assert.equal(c[2], 4);
});

test("Vector3Test.Vec3Maximize", () =>
{
    const a = Vector3.fromValues(14, 2, 53);
    const b = Vector3.fromValues(3, 32, 4);

    const c = Vector3.max(Vector3.create(), a, b);
    assert.equal(c[0], 14);
    assert.equal(c[1], 32);
    assert.equal(c[2], 53);
});

test("Vector3Test.Vec3Lerp", () =>
{
    const a = Vector3.fromValues(1, 2, 3);
    const b = Vector3.fromValues(2, 10, 14);

    const c = Vector3.lerp(Vector3.create(), a, b, 0.5);
    assert.equal(c[0], 1.5);
    assert.equal(c[1], 6.0);
    assert.equal(c[2], 8.5);

    Vector3.lerp(c, a, b, 1);
    assert.equal(c[0], 2);
    assert.equal(c[1], 10);
    assert.equal(c[2], 14);
});

test("Vector3Test.Normalize", () =>
{
    const a = Vector3.fromValues(1, 2, 3);
    const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    const b = Vector3.normalize(Vector3.create(), a);
    expectFloatEq(a[0] / l, b[0]);
    expectFloatEq(a[1] / l, b[1]);
    expectFloatEq(a[2] / l, b[2]);
});

test("Vector3Test.Vec3Hermite", () =>
{
    const v0 = Vector3.fromValues(1, 2, 3);
    const v1 = Vector3.fromValues(4, 5, 6);
    const t0 = Vector3.fromValues(7, 8, 9);
    const t1 = Vector3.fromValues(10, 11, 12);
    const c = Vector3.create();

    Vector3.hermite(c, v0, t0, v1, t1, 0);
    assert.ok(Vector3.exactEquals(c, v0));
    Vector3.hermite(c, v0, t0, v1, t1, 1);
    assert.ok(Vector3.exactEquals(c, v1));
});

test("Vector3Test.SphereBoundProbe", () =>
{
    const radius = Math.sqrt(77);
    const center = Vector3.fromValues(1, 2, 3);
    const rayDirection = Vector3.fromValues(2, -4, 2);
    const rayPosition = Vector3.fromValues(5, 5, 9);
    assert.ok(Vector3.sphereBoundProbe(center, radius, rayPosition, rayDirection));

    rayPosition[0] = 45; rayPosition[1] = -75; rayPosition[2] = 49;
    assert.ok(!Vector3.sphereBoundProbe(center, radius, rayPosition, rayDirection));

    rayPosition[0] = 5; rayPosition[1] = 7; rayPosition[2] = 9;
    assert.ok(!Vector3.sphereBoundProbe(center, radius, rayPosition, rayDirection));

    rayPosition[0] = 5; rayPosition[1] = 11; rayPosition[2] = 9;
    assert.ok(!Vector3.sphereBoundProbe(center, radius, rayPosition, rayDirection));
});

test("Vector3Test.ComputeBoundingSphere", () =>
{
    // C++ TestStream is a Vector3 plus uint16 padding, padded to 16 bytes = stride 4 floats
    const stride = 4;
    const data = new Float32Array([1, 2, 3, 999, 3, 2, 4, 999]);

    const center1 = Vector3.create();

    let radius1 = Vector3.computeBoundingSphere(center1, data, 0, stride, 0);
    assert.equal(radius1, 0);
    assert.ok(Vector3.exactEquals(center1, Vector3.fromValues(0, 0, 0)));

    radius1 = Vector3.computeBoundingSphere(center1, data, 0, stride, 1);
    assert.equal(radius1, 0);
    assert.ok(Vector3.exactEquals(center1, Vector3.fromValues(1, 2, 3)));

    radius1 = Vector3.computeBoundingSphere(center1, data, 0, stride, 2);
    assert.equal(radius1, f32(1.118034));
    assert.ok(Vector3.exactEquals(center1, Vector3.fromValues(2, 2, 3.5)));
});

test("cross computes double products, rounded once at the store", () =>
{
    let seed = 12345;
    const next = () => { seed = (seed * 1103515245 + 12345) >>> 0; return Math.fround(seed / 4294967296 * 4 - 2); };
    const out = Vector3.create();
    for (let i = 0; i < 1000; i++)
    {
        const a = Vector3.fromValues(next(), next(), next()), b = Vector3.fromValues(next(), next(), next());
        Vector3.cross(out, a, b);
        const expected = new Float32Array([ a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0] ]);
        assert.deepEqual(Array.from(out), Array.from(expected));
    }
});

// ------------------------------------------------------------------------------------
// The gl-matrix-shaped additions (ours) and the ports beside them. Each gl-matrix-shaped function is held to
// gl-matrix's formula, written out here in doubles; ours rounds where Carbon would hold a float, so the two agree
// to float precision.
// ------------------------------------------------------------------------------------

function expectVectorNear(expected, actual, tolerance = 1e-5)
{
    assert.equal(actual.length, expected.length);
    for (let i = 0; i < expected.length; i++)
    {
        const tol = tolerance * Math.max(Math.abs(expected[i]), 1);
        assert.ok(Math.abs(expected[i] - actual[i]) <= tol, `[${i}] expected ${expected[i]}, got ${actual[i]}`);
    }
}

test("zero, and the unit axes", () =>
{
    const a = Vector3.fromValues(1, 2, 3);
    assert.equal(Vector3.zero(a), a);
    assert.deepEqual(Array.from(a), [ 0, 0, 0 ]);
    assert.deepEqual(Array.from(Vector3.X_AXIS), [ 1, 0, 0 ]);
    assert.deepEqual(Array.from(Vector3.Y_AXIS), [ 0, 1, 0 ]);
    assert.deepEqual(Array.from(Vector3.Z_AXIS), [ 0, 0, 1 ]);
});

test("distance and squaredDistance are Length and LengthSq of the float difference", () =>
{
    const a = Vector3.fromValues(1, 2, 3), b = Vector3.fromValues(4, 6, 15);
    assert.equal(Vector3.squaredDistance(a, b), 169);
    assert.equal(Vector3.distance(a, b), 13);
    assert.equal(Vector3.distance(a, a), 0);

    const c = Vector3.fromValues(0.1, -7.3, 2.25), d = Vector3.fromValues(-3.6, 0.2, 9.5);
    const difference = Vector3.subtract(Vector3.create(), c, d);
    assert.equal(Vector3.distance(c, d), Vector3.length(difference));
    assert.equal(Vector3.squaredDistance(c, d), Vector3.squaredLength(difference));
    expectFloatEq(Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]), Vector3.distance(c, d));
});

test("the float32 kernels' distance and squaredDistance", async () =>
{
    const { vector3Float32 } = await import("../src/float32/vector3Float32.js");
    const a = Vector3.fromValues(1, 2, 3), b = Vector3.fromValues(4, 6, 15);
    assert.equal(vector3Float32.squaredDistance(a, b), 169);
    assert.equal(vector3Float32.distance(a, b), 13);
    assert.equal(vector3Float32.squaredLength(b), 277);
    const c = Vector3.fromValues(0.1, -7.3, 2.25), d = Vector3.fromValues(-3.6, 0.2, 9.5);
    expectFloatEq(Vector3.distance(c, d), vector3Float32.distance(c, d));
});

test("scaleAndAdd is a + b * s, and takes out as either input", () =>
{
    const a = Vector3.fromValues(1, 2, 3), b = Vector3.fromValues(0.5, -4, 0.3);
    const expected = [ 1 + 0.5 * 2.5, 2 + -4 * 2.5, 3 + f32(0.3) * 2.5 ];
    expectVectorNear(expected, Vector3.scaleAndAdd(Vector3.create(), a, b, 2.5));

    // Carbon's `a + b * s`: the scaled vector is a float Vector3 before the add.
    const out = Vector3.scaleAndAdd(Vector3.create(), a, b, 0.1);
    const scaled = Vector3.scale(Vector3.create(), b, 0.1);
    assert.deepEqual(Array.from(out), Array.from(Vector3.add(Vector3.create(), a, scaled)));

    const aliasA = Vector3.clone(a), aliasB = Vector3.clone(b);
    assert.equal(Vector3.scaleAndAdd(aliasA, aliasA, b, 0.1), aliasA);
    Vector3.scaleAndAdd(aliasB, a, aliasB, 0.1);
    assert.deepEqual(Array.from(aliasA), Array.from(out));
    assert.deepEqual(Array.from(aliasB), Array.from(out));
});

test("maxComponent is MaxVectorComponent, std::max nested", () =>
{
    assert.equal(Vector3.maxComponent(Vector3.fromValues(1, 5, 3)), 5);
    assert.equal(Vector3.maxComponent(Vector3.fromValues(7, 5, 3)), 7);
    assert.equal(Vector3.maxComponent(Vector3.fromValues(-7, -5, -3)), -3);
    // std::max( a, b ) is ( a < b ) ? b : a, so a NaN first argument stays and a NaN second one is passed over.
    assert.ok(Number.isNaN(Vector3.maxComponent(Vector3.fromValues(NaN, 5, 3))));
    assert.equal(Vector3.maxComponent(Vector3.fromValues(1, 5, NaN)), 5);
});

test("directX.lengthEst sums the float squares (x + z) + y", () =>
{
    assert.equal(Vector3.directX.lengthEst(Vector3.fromValues(3, 4, 12)), 13);
    const a = Vector3.fromValues(0.1, 1e-5, 0.7);
    const x = f32(a[0] * a[0]), y = f32(a[1] * a[1]), z = f32(a[2] * a[2]);
    assert.equal(Vector3.directX.lengthEst(a), f32(Math.sqrt(f32(f32(x + z) + y))));
    expectFloatEq(Vector3.length(a), Vector3.directX.lengthEst(a));
});

test("divide, inverse, ceil, floor and round, as gl-matrix's", () =>
{
    const a = Vector3.fromValues(1.5, -2.5, 0.25), b = Vector3.fromValues(4, 0.5, -8);
    assert.deepEqual(Array.from(Vector3.divide(Vector3.create(), a, b)), [ 0.375, -5, -0.03125 ]);
    assert.deepEqual(Array.from(Vector3.inverse(Vector3.create(), b)), [ 0.25, 2, -0.125 ]);
    assert.deepEqual(Array.from(Vector3.ceil(Vector3.create(), a)), [ 2, -2, 1 ]);
    assert.deepEqual(Array.from(Vector3.floor(Vector3.create(), a)), [ 1, -3, 0 ]);
    // gl-matrix 3.4's round sends a half away from zero; Math.round would give -2 for -2.5.
    assert.deepEqual(Array.from(Vector3.round(Vector3.create(), a)), [ 2, -3, 0 ]);
    assert.deepEqual(Array.from(Vector3.round(Vector3.create(), Vector3.fromValues(-0.5, 0.5, -1.2))), [ -1, 1, -1 ]);

    const alias = Vector3.clone(a);
    assert.equal(Vector3.divide(alias, alias, b), alias);
    assert.deepEqual(Array.from(alias), [ 0.375, -5, -0.03125 ]);
});

test("transformMat3 is the row vector times the matrix, gl-matrix's result on the same storage", () =>
{
    const m = new Float32Array([ 1, 2, 3, 4, 5, 6, 7, 8, 10 ]);
    const a = Vector3.fromValues(1, -2, 3);
    // gl-matrix: out[0] = x * m[0] + y * m[3] + z * m[6], and so on.
    assert.deepEqual(Array.from(Vector3.transformMat3(Vector3.create(), a, m)), [ 1 - 8 + 21, 2 - 10 + 24, 3 - 12 + 30 ]);
    // The basis rows are at [0..2], [3..5], [6..8]: X maps to the first row.
    assert.deepEqual(Array.from(Vector3.transformMat3(Vector3.create(), Vector3.X_AXIS, m)), [ 1, 2, 3 ]);
    const alias = Vector3.clone(a);
    Vector3.transformMat3(alias, alias, m);
    assert.deepEqual(Array.from(alias), [ 14, 16, 21 ]);
});

test("rotateX, rotateY and rotateZ follow gl-matrix and the Matrix rotations", async () =>
{
    const { Matrix } = await import("../src/Matrix.js");
    const a = Vector3.fromValues(1, 2, 3), origin = Vector3.fromValues(0.5, -1, 2), zero = Vector3.create();
    const angle = 0.7, s = Math.sin(angle), c = Math.cos(angle);
    const p = [ a[0] - origin[0], a[1] - origin[1], a[2] - origin[2] ];

    // gl-matrix's formulas.
    expectVectorNear([ p[0] + origin[0], p[1] * c - p[2] * s + origin[1], p[1] * s + p[2] * c + origin[2] ],
        Vector3.rotateX(Vector3.create(), a, origin, angle));
    expectVectorNear([ p[2] * s + p[0] * c + origin[0], p[1] + origin[1], p[2] * c - p[0] * s + origin[2] ],
        Vector3.rotateY(Vector3.create(), a, origin, angle));
    expectVectorNear([ p[0] * c - p[1] * s + origin[0], p[0] * s + p[1] * c + origin[1], p[2] + origin[2] ],
        Vector3.rotateZ(Vector3.create(), a, origin, angle));

    // About the origin each is the Matrix rotation applied to the row vector.
    const m = Matrix.create();
    expectVectorNear(Matrix.transformNormal(Vector3.create(), a, Matrix.fromXRotation(m, angle)), Vector3.rotateX(Vector3.create(), a, zero, angle));
    expectVectorNear(Matrix.transformNormal(Vector3.create(), a, Matrix.fromYRotation(m, angle)), Vector3.rotateY(Vector3.create(), a, zero, angle));
    expectVectorNear(Matrix.transformNormal(Vector3.create(), a, Matrix.fromZRotation(m, angle)), Vector3.rotateZ(Vector3.create(), a, zero, angle));

    // A quarter turn about Z takes X to Y.
    expectVectorNear([ 0, 1, 0 ], Vector3.rotateZ(Vector3.create(), Vector3.X_AXIS, zero, Math.PI / 2));

    // out may be the vector or the origin.
    const expected = Vector3.rotateY(Vector3.create(), a, origin, angle);
    const aliasA = Vector3.clone(a), aliasOrigin = Vector3.clone(origin);
    Vector3.rotateY(aliasA, aliasA, origin, angle);
    Vector3.rotateY(aliasOrigin, a, aliasOrigin, angle);
    assert.deepEqual(Array.from(aliasA), Array.from(expected));
    assert.deepEqual(Array.from(aliasOrigin), Array.from(expected));

    // The Degrees forms give what the radian forms give at the converted angle.
    const radians = 37 * Math.PI / 180;
    assert.deepEqual(Vector3.rotateXDegrees(Vector3.create(), a, origin, 37), Vector3.rotateX(Vector3.create(), a, origin, radians));
    assert.deepEqual(Vector3.rotateYDegrees(Vector3.create(), a, origin, 37), Vector3.rotateY(Vector3.create(), a, origin, radians));
    assert.deepEqual(Vector3.rotateZDegrees(Vector3.create(), a, origin, 37), Vector3.rotateZ(Vector3.create(), a, origin, radians));
    assert.notDeepEqual(Vector3.rotateXDegrees(Vector3.create(), a, origin, 37), Vector3.rotateX(Vector3.create(), a, origin, 37));
});

test("slerp and bezier, as gl-matrix's", () =>
{
    // Halfway between X and Y on the unit circle.
    expectVectorNear([ Math.SQRT1_2, Math.SQRT1_2, 0 ], Vector3.slerp(Vector3.create(), Vector3.X_AXIS, Vector3.Y_AXIS, 0.5));
    expectVectorNear([ 1, 0, 0 ], Vector3.slerp(Vector3.create(), Vector3.X_AXIS, Vector3.Y_AXIS, 0));
    expectVectorNear([ 0, 1, 0 ], Vector3.slerp(Vector3.create(), Vector3.X_AXIS, Vector3.Y_AXIS, 1));
    const third = Vector3.slerp(Vector3.create(), Vector3.X_AXIS, Vector3.Z_AXIS, 1 / 3);
    expectVectorNear([ Math.cos(Math.PI / 6), 0, Math.sin(Math.PI / 6) ], third);
    // gl-matrix divides by the sine of the angle between them: parallel inputs give NaN.
    assert.ok(Number.isNaN(Vector3.slerp(Vector3.create(), Vector3.X_AXIS, Vector3.X_AXIS, 0.5)[0]));

    const a = Vector3.fromValues(0, 0, 0), b = Vector3.fromValues(1, 2, 0), c = Vector3.fromValues(3, 2, 1), d = Vector3.fromValues(4, 0, 2);
    assert.deepEqual(Array.from(Vector3.bezier(Vector3.create(), a, b, c, d, 0)), [ 0, 0, 0 ]);
    assert.deepEqual(Array.from(Vector3.bezier(Vector3.create(), a, b, c, d, 1)), [ 4, 0, 2 ]);
    // At a half the weights are 1/8, 3/8, 3/8, 1/8.
    assert.deepEqual(Array.from(Vector3.bezier(Vector3.create(), a, b, c, d, 0.5)), [ 2, 1.5, 0.625 ]);
    const alias = Vector3.clone(d);
    Vector3.bezier(alias, a, b, c, alias, 0.5);
    assert.deepEqual(Array.from(alias), [ 2, 1.5, 0.625 ]);
});

test("forEach visits vectors by stride, offset and count, as gl-matrix's", () =>
{
    const double = (out, v, arg) => Vector3.scale(out, v, arg);
    const data = new Float32Array([ 9, 1, 2, 3, 9, 4, 5, 6, 9, 7, 8, 9 ]);
    assert.equal(Vector3.forEach(data, 4, 1, 2, double, 2), data);
    assert.deepEqual(Array.from(data), [ 9, 2, 4, 6, 9, 8, 10, 12, 9, 7, 8, 9 ]);

    // A stride, offset and count of 0 mean packed vectors, from the start, to the end.
    const packed = new Float32Array([ 1, 2, 3, 4, 5, 6 ]);
    Vector3.forEach(packed, 0, 0, 0, double, 3);
    assert.deepEqual(Array.from(packed), [ 3, 6, 9, 12, 15, 18 ]);
});

// Compares as many components as `expected` has.
function expectComponentsNear(actual, expected, tolerance = 1e-5)
{
    for (let i = 0; i < expected.length; i++)
    {
        assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance, `[${i}] expected ${expected[i]}, got ${actual[i]}`);
    }
}

test("Vector3.random: gl-matrix's vec3.random over scalar.lcgRandom01", () =>
{
    scalar.lcgSeed(1234);
    const first = Vector3.random(Vector3.create());
    // two draws: the angle about Z, then z
    scalar.lcgSeed(1234);
    const angle = scalar.lcgRandom01() * 2 * Math.PI;
    const z = scalar.lcgRandom01() * 2 - 1;
    const zScale = Math.sqrt(1 - z * z);
    assert.deepEqual(Array.from(first), [ f32(Math.cos(angle) * zScale), f32(Math.sin(angle) * zScale), f32(z) ]);

    const out = Vector3.create();
    const sum = [ 0, 0, 0 ], sumSq = [ 0, 0, 0 ];
    const count = 6000;
    for (let i = 0; i < count; i++)
    {
        assert.equal(Vector3.random(out, 2), out);
        assert.ok(Math.abs(Math.hypot(out[0], out[1], out[2]) - 2) < 1e-5);
        for (let j = 0; j < 3; j++)
        {
            sum[j] += out[j];
            sumSq[j] += out[j] * out[j];
        }
    }
    // uniform over the sphere: the mean is the centre and each component's square averages scale^2 / 3
    for (let j = 0; j < 3; j++)
    {
        assert.ok(Math.abs(sum[j] / count) < 0.1, `mean ${j}`);
        assert.ok(Math.abs(sumSq[j] / count - 4 / 3) < 0.1, `mean square ${j}`);
    }
});

test("Vector3.reflect: v - 2 (v . n) n", () =>
{
    const up = Vector3.fromValues(0, 1, 0);
    assert.deepEqual(Array.from(Vector3.reflect(Vector3.create(), Vector3.fromValues(1, -2, 3), up)), [ 1, 2, 3 ]);
    // along the plane: unchanged
    assert.deepEqual(Array.from(Vector3.reflect(Vector3.create(), Vector3.fromValues(4, 0, -5), up)), [ 4, 0, -5 ]);
    // head on: turned back
    assert.deepEqual(Array.from(Vector3.reflect(Vector3.create(), Vector3.fromValues(0, -7, 0), up)), [ 0, 7, 0 ]);
    // the normal's sign does not matter
    assert.deepEqual(Array.from(Vector3.reflect(Vector3.create(), Vector3.fromValues(1, -2, 3), Vector3.fromValues(0, -1, 0))), [ 1, 2, 3 ]);
    // a slanted normal keeps the length
    const n = Vector3.normalize(Vector3.create(), Vector3.fromValues(1, 1, 0));
    const r = Vector3.reflect(Vector3.create(), Vector3.fromValues(1, 0, 0), n);
    expectComponentsNear(r, [ 0, -1, 0 ]);
    // out may alias v or the normal
    const v = Vector3.fromValues(1, -2, 3);
    assert.equal(Vector3.reflect(v, v, up), v);
    assert.deepEqual(Array.from(v), [ 1, 2, 3 ]);
    const n2 = Vector3.fromValues(0, 1, 0);
    Vector3.reflect(n2, Vector3.fromValues(1, -2, 3), n2);
    assert.deepEqual(Array.from(n2), [ 1, 2, 3 ]);
});

// The angles, a negative zero read as zero: -asin(0) is -0, in Carbon too.
const angles = (out) => Array.from(out, (value) => value + 0);

test("Vector3.toYawPitch: Carbon's signs, yaw atan2(x, z) and pitch -asin(y / r)", () =>
{
    const out = new Float32Array(2);
    assert.equal(Vector3.toYawPitch(out, Vector3.fromValues(0, 0, 1)), out);
    assert.deepEqual(angles(out), [ 0, 0 ]);
    assert.deepEqual(angles(Vector3.toYawPitch(out, Vector3.fromValues(5, 0, 0))), [ f32(Math.PI / 2), 0 ]);
    assert.deepEqual(angles(Vector3.toYawPitch(out, Vector3.fromValues(-5, 0, 0))), [ f32(-Math.PI / 2), 0 ]);
    assert.deepEqual(angles(Vector3.toYawPitch(out, Vector3.fromValues(0, 0, -2))), [ f32(Math.PI), 0 ]);
    // up is a negative pitch, down a positive one
    assert.deepEqual(angles(Vector3.toYawPitch(out, Vector3.fromValues(0, 3, 0))), [ 0, f32(-Math.PI / 2) ]);
    assert.deepEqual(angles(Vector3.toYawPitch(out, Vector3.fromValues(0, -3, 0))), [ 0, f32(Math.PI / 2) ]);
    assert.deepEqual(angles(Vector3.toYawPitch(out, Vector3.fromValues(0, 1, 1))), [ 0, f32(-Math.PI / 4) ]);
    // a zero vector has no direction: pitch 0, and atan2(0, 0) is 0
    assert.deepEqual(angles(Vector3.toYawPitch(out, Vector3.create())), [ 0, 0 ]);
});

test("Vector3.toYawPitch gives the angles Quaternion.fromYawPitchRoll takes", () =>
{
    const directions = [ [ 1, 2, 3 ], [ -4, 1, 0.5 ], [ 0.2, -0.9, -0.3 ], [ -1, -1, -1 ], [ 0, 0, 7 ] ];
    const angles = new Float32Array(2), q = Quaternion.create(), turned = Vector3.create(), unit = Vector3.create();
    for (let i = 0; i < directions.length; i++)
    {
        Vector3.toYawPitch(angles, directions[i]);
        Quaternion.fromYawPitchRoll(q, angles[0], angles[1], 0);
        Vector3.transformQuat(turned, Vector3.Z_AXIS, q);
        Vector3.normalize(unit, directions[i]);
        expectComponentsNear(turned, unit, 1e-6);
    }
});

test("Vector3.toYawPitchDegrees is toYawPitch in degrees", () =>
{
    const out = new Float32Array(2);
    assert.equal(Vector3.toYawPitchDegrees(out, Vector3.fromValues(5, 0, 0)), out);
    assert.deepEqual(angles(out), [ 90, 0 ]);
    assert.deepEqual(angles(Vector3.toYawPitchDegrees(out, Vector3.fromValues(0, 3, 0))), [ 0, -90 ]);
    assert.deepEqual(angles(Vector3.toYawPitchDegrees(out, Vector3.fromValues(0, 0, -1))), [ 180, 0 ]);
    expectComponentsNear(Vector3.toYawPitchDegrees(out, Vector3.fromValues(-1, -1, 0)), [ -90, 45 ], 1e-4);
});

test("Vector3.project: Carbon's viewport mapping", () =>
{
    const identity = Matrix.identity(Matrix.create());
    const viewport = [ 10, 20, 200, 100, 0, 1 ];
    // the centre of clip space is the centre of the viewport
    assert.deepEqual(Array.from(Vector3.project(Vector3.create(), Vector3.fromValues(0, 0, 0.5), identity, viewport)), [ 110, 70, 0.5 ]);
    // +X is the right edge and +Y the top, which is the smaller pixel y
    assert.deepEqual(Array.from(Vector3.project(Vector3.create(), Vector3.fromValues(1, 1, 0), identity, viewport)), [ 210, 20, 0 ]);
    assert.deepEqual(Array.from(Vector3.project(Vector3.create(), Vector3.fromValues(-1, -1, 1), identity, viewport)), [ 10, 120, 1 ]);
    // outside the frustum it is not clamped
    assert.deepEqual(Array.from(Vector3.project(Vector3.create(), Vector3.fromValues(2, 0, 0), identity, viewport)), [ 310, 70, 0 ]);
    // depth spans minZ to maxZ, Vec3TransformByViewport's mapping, not ProjectWorldToScreen's minZ + z * maxZ
    const depth = Vector3.project(Vector3.create(), Vector3.fromValues(0, 0, 0.5), identity, [ 0, 0, 100, 100, 0.2, 0.8 ]);
    assert.deepEqual(Array.from(depth), [ 50, 50, 0.5 ]);
    // the divide by w
    const scaled = Matrix.identity(Matrix.create());
    scaled[15] = 2;
    assert.deepEqual(Array.from(Vector3.project(Vector3.create(), Vector3.fromValues(1, 1, 1), scaled, viewport)), [ 160, 45, 0.5 ]);
    // a w of 0 is left undivided, as in ProjectWorldToScreen
    const flat = Matrix.identity(Matrix.create());
    flat[15] = 0;
    assert.deepEqual(Array.from(Vector3.project(Vector3.create(), Vector3.fromValues(1, -1, 0.25), flat, viewport)), [ 210, 120, 0.25 ]);
    // out may alias v
    const v = Vector3.fromValues(1, 1, 0);
    assert.equal(Vector3.project(v, v, identity, viewport), v);
    assert.deepEqual(Array.from(v), [ 210, 20, 0 ]);
});

test("Vector3.project and unproject through a camera", () =>
{
    const view = Matrix.lookAt(Matrix.create(), Vector3.fromValues(0, 0, -10), Vector3.create(), Vector3.fromValues(0, 1, 0));
    const projection = Matrix.perspectiveZO(Matrix.create(), 1, 2, 1, 100);
    // Carbon's view * projection
    const viewProjection = Matrix.multiply(Matrix.create(), view, projection);
    const inverse = Matrix.invert(Matrix.create(), viewProjection);
    const viewport = [ 10, 20, 200, 100, 0.2, 0.8 ];

    // the point the camera looks at lands in the middle of the viewport
    const centre = Vector3.project(Vector3.create(), Vector3.create(), viewProjection, viewport);
    expectComponentsNear(centre, [ 110, 70 ], 1e-4);
    assert.ok(centre[2] > 0.2 && centre[2] < 0.8);
    // a point above it lands higher on screen, which is a smaller pixel y
    const above = Vector3.project(Vector3.create(), Vector3.fromValues(0, 2, 0), viewProjection, viewport);
    assert.ok(Math.abs(above[0] - 110) < 1e-4 && above[1] < 70);
    // a point behind the camera has a negative w and still divides
    const behind = Vector3.project(Vector3.create(), Vector3.fromValues(0, 0, -20), viewProjection, viewport);
    assert.ok(Number.isFinite(behind[2]));

    const points = [ [ 1, 2, 3 ], [ -4, 0.5, 20 ], [ 0, 0, 0 ], [ 3, -3, -5 ] ];
    const screen = Vector3.create(), back = Vector3.create();
    for (let i = 0; i < points.length; i++)
    {
        Vector3.project(screen, points[i], viewProjection, viewport);
        assert.equal(Vector3.unproject(back, screen, inverse, viewport), back);
        expectComponentsNear(back, points[i], 2e-3);
    }
});

test("Vector3.unproject: Carbon's viewport mapping", () =>
{
    const identity = Matrix.identity(Matrix.create());
    const viewport = [ 10, 20, 200, 100, 0.2, 0.8 ];
    expectComponentsNear(Vector3.unproject(Vector3.create(), Vector3.fromValues(110, 70, 0.5), identity, viewport), [ 0, 0, 0.5 ], 1e-6);
    expectComponentsNear(Vector3.unproject(Vector3.create(), Vector3.fromValues(210, 20, 0.2), identity, viewport), [ 1, 1, 0 ], 1e-6);
    expectComponentsNear(Vector3.unproject(Vector3.create(), Vector3.fromValues(10, 120, 0.8), identity, viewport), [ -1, -1, 1 ], 1e-6);
    // a w of 0 gives the origin, as Carbon's TransformCoord does
    const flat = Matrix.identity(Matrix.create());
    flat[15] = 0;
    assert.deepEqual(Array.from(Vector3.unproject(Vector3.fromValues(9, 9, 9), Vector3.fromValues(210, 20, 0.5), flat, viewport)), [ 0, 0, 0 ]);
    // out may alias v
    const v = Vector3.fromValues(210, 20, 0.2);
    assert.equal(Vector3.unproject(v, v, identity, viewport), v);
    expectComponentsNear(v, [ 1, 1, 0 ], 1e-6);
});

test("Vector3.barycentric: u and v are geometry.intersectTri's", () =>
{
    const a = Vector3.fromValues(0, 0, 5), b = Vector3.fromValues(4, 0, 5), c = Vector3.fromValues(0, 8, 5);
    assert.deepEqual(Array.from(Vector3.barycentric(Vector3.create(), a, b, c, 0, 0)), [ 0, 0, 5 ]);
    assert.deepEqual(Array.from(Vector3.barycentric(Vector3.create(), a, b, c, 1, 0)), [ 4, 0, 5 ]);
    assert.deepEqual(Array.from(Vector3.barycentric(Vector3.create(), a, b, c, 0, 1)), [ 0, 8, 5 ]);
    assert.deepEqual(Array.from(Vector3.barycentric(Vector3.create(), a, b, c, 0.25, 0.5)), [ 1, 4, 5 ]);
    // outside the triangle it extrapolates
    assert.deepEqual(Array.from(Vector3.barycentric(Vector3.create(), a, b, c, 0, -0.5)), [ 0, -4, 5 ]);
    // a degenerate triangle gives its one point
    assert.deepEqual(Array.from(Vector3.barycentric(Vector3.create(), b, b, b, 0.3, 0.4)), [ 4, 0, 5 ]);

    // a ray's hit point, rebuilt from the u and v intersectTri reports
    const hit = new Float32Array(3);
    const rayPos = Vector3.fromValues(1, 2, 0), rayDir = Vector3.fromValues(0, 0, 1);
    assert.equal(geometry.intersectTri(hit, a, b, c, rayPos, rayDir), true);
    expectComponentsNear(Vector3.barycentric(Vector3.create(), a, b, c, hit[0], hit[1]), [ 1, 2, 5 ], 1e-6);
    assert.equal(hit[2], 5);

    // out may alias an input
    assert.equal(Vector3.barycentric(b, a, b, c, 0.25, 0.5), b);
    assert.deepEqual(Array.from(b), [ 1, 4, 5 ]);
});

test("getDirectionFit is GetDirectionFit: the negated dot on a square-root curve from 0 to 1", () =>
{
    const x = Vector3.fromValues(1, 0, 0);
    assert.equal(Vector3.getDirectionFit(x, Vector3.fromValues(-1, 0, 0)), 1);
    assert.equal(Vector3.getDirectionFit(x, x), 0);
    assert.equal(Vector3.getDirectionFit(x, Vector3.fromValues(0, 1, 0)), 0.5);
    assert.equal(Vector3.getDirectionFit(x, Vector3.fromValues(-0.25, 0, 0)), 0.75);
    assert.equal(Vector3.getDirectionFit(x, Vector3.fromValues(0.25, 0, 0)), 0.25);
    const a = Vector3.fromValues(0.6, 0, 0.8), b = Vector3.fromValues(0, -0.6, -0.8);
    assert.equal(Vector3.getDirectionFit(a, b), Vector3.getDirectionFit(b, a));
    const d = -Vector3.dot(a, b);
    assert.equal(Vector3.getDirectionFit(a, b), f32(f32(f32(Math.sqrt(d)) + 1) * 0.5));
    assert.equal(Vector3.getDirectionFit(x, Vector3.fromValues(-4, 0, 0)), 1.5);
    assert.equal(Vector3.getDirectionFit(x, Vector3.fromValues(0, 0, 0)), 0.5);
});

test("getDistanceFit is GetDistanceFit: 1 at minDist, 0.5 at the middle, 0 at minDist + fitScale", () =>
{
    assert.equal(Vector3.getDistanceFit(2, 8, Vector3.fromValues(2, 0, 0)), 1);
    assert.equal(Vector3.getDistanceFit(2, 8, Vector3.fromValues(0, 6, 0)), 0.5);
    assert.equal(Vector3.getDistanceFit(2, 8, Vector3.fromValues(0, 0, -10)), 0);
    assert.equal(Vector3.getDistanceFit(2, 8, Vector3.fromValues(4, 0, 0)), f32(f32(f32(Math.sqrt(0.5)) + 1) * 0.5));
    assert.equal(Vector3.getDistanceFit(2, 8, Vector3.fromValues(8, 0, 0)), f32(f32(1 - f32(Math.sqrt(0.5))) * 0.5));
    assert.equal(Vector3.getDistanceFit(0, 10, Vector3.fromValues(3, 4, 0)), 0.5);
    assert.ok(Vector3.getDistanceFit(2, 8, Vector3.fromValues(18, 0, 0)) < 0);
    assert.ok(Vector3.getDistanceFit(2, 8, Vector3.fromValues(1, 0, 0)) > 1);
    const v = Vector3.fromValues(3, 4, 0);
    Vector3.getDistanceFit(0, 10, v);
    assert.deepEqual(Array.from(v), [3, 4, 0]);
});

test("getDistanceFit scores a zero fitScale as a full fit, fixing CE-423", () =>
{
    assert.equal(Vector3.getDistanceFit(5, 0, Vector3.fromValues(5, 0, 0)), 1);
    assert.equal(Vector3.getDistanceFit(0, 0, Vector3.fromValues(0, 0, 0)), 1);
});
