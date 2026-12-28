// The first four tests are ported from destiny/tests/TestVector3d.cpp (gtest), with the same names. Carbon tests
// nothing else on Vector3d, so the rest check each function against the donor's formula, in double.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Vector3d } from "../src/Vector3d.js";
import { Vector3d as barrelVector3d } from "../src/index.js";

const values = (v) => Array.from(v);

test("Vector3d.InitializesToZero", () =>
{
    const v = Vector3d.create();
    assert.ok(v instanceof Float64Array);
    assert.deepEqual(values(v), [ 0, 0, 0 ]);
});

test("Vector3d.Subtraction", () =>
{
    const a = Vector3d.fromValues(1.0, 2.0, 3.0);
    const b = Vector3d.fromValues(0.0, 1.0, 2.0);
    assert.ok(Vector3d.exactEquals(Vector3d.subtract(Vector3d.create(), a, b), Vector3d.fromValues(1.0, 1.0, 1.0)));
});

test("Vector3dCrossProduct.ParallelVectors", () =>
{
    const a = Vector3d.fromValues(2.0, 4.0, 6.0);
    const b = Vector3d.fromValues(1.0, 2.0, 3.0);
    // the donor's member Cross writes into a
    assert.equal(Vector3d.cross(a, a, b), a);
    assert.ok(Vector3d.exactEquals(a, Vector3d.fromValues(0.0, 0.0, 0.0)));
});

test("Vector3dCrossProduct.OrthogonalVectors", () =>
{
    const a = Vector3d.fromValues(1.0, 0.0, 0.0);
    const b = Vector3d.fromValues(0.0, 1.0, 0.0);
    assert.ok(Vector3d.exactEquals(Vector3d.cross(a, a, b), Vector3d.fromValues(0.0, 0.0, 1.0)));
});

test("the barrel exports Vector3d", () =>
{
    assert.equal(barrelVector3d, Vector3d);
});

test("fromValues and copy keep doubles that a float cannot hold", () =>
{
    const a = Vector3d.fromValues(0.1, 1e300, -1 / 3);
    assert.deepEqual(values(a), [ 0.1, 1e300, -1 / 3 ]);
    const b = Vector3d.create();
    assert.equal(Vector3d.copy(b, a), b);
    assert.deepEqual(values(b), [ 0.1, 1e300, -1 / 3 ]);
});

test("copy widens a Vector3 and asVector3 narrows to float", () =>
{
    const f = new Float32Array([ 0.1, 2, -3 ]);
    assert.deepEqual(values(Vector3d.copy(Vector3d.create(), f)), [ Math.fround(0.1), 2, -3 ]);

    const out = new Float32Array(3);
    assert.equal(Vector3d.asVector3(out, Vector3d.fromValues(0.1, 1e300, -3)), out);
    assert.deepEqual(values(out), [ Math.fround(0.1), Infinity, -3 ]);
});

test("add and subtract, with a Vector3 operand and with out aliasing an input", () =>
{
    const a = Vector3d.fromValues(0.1, 0.2, 0.3), b = Vector3d.fromValues(1, -2, 4);
    assert.deepEqual(values(Vector3d.add(Vector3d.create(), a, b)), [ 0.1 + 1, 0.2 - 2, 0.3 + 4 ]);
    assert.deepEqual(values(Vector3d.subtract(Vector3d.create(), a, b)), [ 0.1 - 1, 0.2 + 2, 0.3 - 4 ]);

    const f = new Float32Array([ 0.5, 0.25, 8 ]);
    assert.deepEqual(values(Vector3d.add(Vector3d.create(), a, f)), [ 0.1 + 0.5, 0.2 + 0.25, 0.3 + 8 ]);
    assert.deepEqual(values(Vector3d.subtract(Vector3d.create(), f, a)), [ 0.5 - 0.1, 0.25 - 0.2, 8 - 0.3 ]);

    const c = Vector3d.copy(Vector3d.create(), a);
    assert.equal(Vector3d.add(c, c, b), c);
    assert.deepEqual(values(c), [ 0.1 + 1, 0.2 - 2, 0.3 + 4 ]);
    const d = Vector3d.copy(Vector3d.create(), b);
    Vector3d.subtract(d, a, d);
    assert.deepEqual(values(d), [ 0.1 - 1, 0.2 + 2, 0.3 - 4 ]);
});

test("scale multiplies; divideScalar multiplies by the reciprocal; negate flips signs", () =>
{
    const a = Vector3d.fromValues(0.1, -7, 3);
    assert.deepEqual(values(Vector3d.scale(Vector3d.create(), a, 3)), [ 0.1 * 3, -21, 9 ]);

    const reciprocal = 1.0 / 3;
    const divided = Vector3d.divideScalar(Vector3d.create(), a, 3);
    assert.deepEqual(values(divided), [ 0.1 * reciprocal, -7 * reciprocal, 3 * reciprocal ]);
    // 3 * (1 / 3) is 1, but -7 * (1 / 3) is not -7 / 3: the donor's reciprocal form shows
    assert.notEqual(divided[1], -7 / 3);

    assert.deepEqual(values(Vector3d.negate(Vector3d.create(), a)), [ -0.1, 7, -3 ]);

    const b = Vector3d.copy(Vector3d.create(), a);
    assert.equal(Vector3d.scale(b, b, 2), b);
    assert.equal(Vector3d.divideScalar(b, b, 2), b);
    assert.equal(Vector3d.negate(b, b), b);
    assert.deepEqual(values(b), [ -0.1, 7, -3 ]);
});

test("dot, length and squaredLength stay in double", () =>
{
    const a = Vector3d.fromValues(0.1, 0.2, 0.3), b = Vector3d.fromValues(4, -5, 6);
    assert.equal(Vector3d.dot(a, b), 0.1 * 4 + 0.2 * -5 + 0.3 * 6);
    assert.equal(Vector3d.squaredLength(a), 0.1 * 0.1 + 0.2 * 0.2 + 0.3 * 0.3);
    assert.equal(Vector3d.length(a), Math.sqrt(0.1 * 0.1 + 0.2 * 0.2 + 0.3 * 0.3));
    assert.equal(Vector3d.length(Vector3d.fromValues(3, 4, 12)), 13);
    // beyond float range: a Vector3 would give Infinity
    assert.equal(Vector3d.length(Vector3d.fromValues(3e100, 4e100, 0)), 5e100);
});

test("exactEquals compares every component exactly", () =>
{
    const a = Vector3d.fromValues(1, 2, 3);
    assert.equal(Vector3d.exactEquals(a, Vector3d.fromValues(1, 2, 3)), true);
    assert.equal(Vector3d.exactEquals(a, Vector3d.fromValues(1 + Number.EPSILON, 2, 3)), false);
    assert.equal(Vector3d.exactEquals(a, Vector3d.fromValues(1, 2, 4)), false);
    assert.equal(Vector3d.exactEquals(Vector3d.fromValues(NaN, 0, 0), Vector3d.fromValues(NaN, 0, 0)), false);
});

test("normalize scales by the reciprocal of the length and leaves a zero vector alone", () =>
{
    const a = Vector3d.fromValues(1, 2, 3);
    const norm = 1.0 / Math.sqrt(14);
    const out = Vector3d.create();
    assert.equal(Vector3d.normalize(out, a), out);
    assert.deepEqual(values(out), [ norm, 2 * norm, 3 * norm ]);
    assert.deepEqual(values(a), [ 1, 2, 3 ]);

    assert.equal(Vector3d.normalize(a, a), a);
    assert.deepEqual(values(a), [ norm, 2 * norm, 3 * norm ]);

    const dirty = Vector3d.fromValues(7, 7, 7);
    assert.deepEqual(values(Vector3d.normalize(dirty, Vector3d.create())), [ 0, 0, 0 ]);
    const zero = Vector3d.create();
    assert.deepEqual(values(Vector3d.normalize(zero, zero)), [ 0, 0, 0 ]);
});

test("cross gives a x b, with out aliasing either input", () =>
{
    const a = Vector3d.fromValues(0.1, 2, -3), b = Vector3d.fromValues(4, 0.5, 6);
    const expected = [ 2 * 6 - -3 * 0.5, -3 * 4 - 0.1 * 6, 0.1 * 0.5 - 2 * 4 ];
    assert.deepEqual(values(Vector3d.cross(Vector3d.create(), a, b)), expected);

    const a2 = Vector3d.copy(Vector3d.create(), a);
    assert.deepEqual(values(Vector3d.cross(a2, a2, b)), expected);
    const b2 = Vector3d.copy(Vector3d.create(), b);
    assert.deepEqual(values(Vector3d.cross(b2, a, b2)), expected);
});

test("alloc gives a Float64Array of 3 and hands the same one out again after unalloc", () =>
{
    const a = Vector3d.alloc();
    assert.ok(a instanceof Float64Array);
    assert.equal(a.length, 3);
    Vector3d.unalloc(a);
    const b = Vector3d.alloc();
    assert.equal(b, a);
    Vector3d.unalloc(b);
});

test("set and zero write the vector and return it", () =>
{
    const v = Vector3d.create();
    assert.equal(Vector3d.set(v, 1e12 + 0.25, -2, 3), v);
    assert.deepEqual(values(v), [ 1e12 + 0.25, -2, 3 ]);
    assert.equal(Vector3d.zero(v), v);
    assert.deepEqual(values(v), [ 0, 0, 0 ]);
});

test("scaleAndAdd is a + b * s in double, and out may be a or b", () =>
{
    const a = Vector3d.fromValues(1e12, 2, 3), b = Vector3d.fromValues(0.25, -4, 0.1);
    const out = Vector3d.create();
    assert.equal(Vector3d.scaleAndAdd(out, a, b, 3), out);
    assert.deepEqual(values(out), [ 1e12 + 0.25 * 3, 2 + -4 * 3, 3 + 0.1 * 3 ]);
    // a + b * -r is exactly a - b * r, Destiny's GetPointOnBallThatFirstIntersectsPlane
    assert.deepEqual(values(Vector3d.scaleAndAdd(out, a, b, -0.7)), [ 1e12 - 0.25 * 0.7, 2 - -4 * 0.7, 3 - 0.1 * 0.7 ]);
    const a2 = Vector3d.copy(Vector3d.create(), a);
    assert.deepEqual(values(Vector3d.scaleAndAdd(a2, a2, b, 3)), [ 1e12 + 0.75, -10, 3 + 0.1 * 3 ]);
    const b2 = Vector3d.copy(Vector3d.create(), b);
    assert.deepEqual(values(Vector3d.scaleAndAdd(b2, a, b2, 3)), [ 1e12 + 0.75, -10, 3 + 0.1 * 3 ]);
});

test("distance and squaredDistance are the length of a - b in double", () =>
{
    const a = Vector3d.fromValues(1e12 + 3, 4, 0), b = Vector3d.fromValues(1e12, 0, 0);
    assert.equal(Vector3d.squaredDistance(a, b), 25);
    assert.equal(Vector3d.distance(a, b), 5);
    assert.equal(Vector3d.distance(a, a), 0);
    const c = Vector3d.fromValues(0.1, -0.2, 0.3);
    const difference = Vector3d.subtract(Vector3d.create(), a, c);
    assert.equal(Vector3d.squaredDistance(a, c), Vector3d.squaredLength(difference));
    assert.equal(Vector3d.distance(a, c), Vector3d.length(difference));
    assert.equal(Vector3d.distance(c, a), Vector3d.distance(a, c));
});

test("lerp is a + (b - a) * t in double, and out may be a or b", () =>
{
    const a = Vector3d.fromValues(1e12, 2, -3), b = Vector3d.fromValues(1e12 + 4, 6, 5);
    const out = Vector3d.create();
    assert.equal(Vector3d.lerp(out, a, b, 0.25), out);
    assert.deepEqual(values(out), [ 1e12 + 1, 3, -1 ]);
    assert.deepEqual(values(Vector3d.lerp(out, a, b, 0)), values(a));
    assert.deepEqual(values(Vector3d.lerp(out, a, b, 1)), values(b));
    // not clamped
    assert.deepEqual(values(Vector3d.lerp(out, a, b, 2)), [ 1e12 + 8, 10, 13 ]);
    const a2 = Vector3d.copy(Vector3d.create(), a);
    assert.deepEqual(values(Vector3d.lerp(a2, a2, b, 0.5)), [ 1e12 + 2, 4, 1 ]);
    const b2 = Vector3d.copy(Vector3d.create(), b);
    assert.deepEqual(values(Vector3d.lerp(b2, a, b2, 0.5)), [ 1e12 + 2, 4, 1 ]);
});
