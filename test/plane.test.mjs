import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Plane } from "../src/Plane.js";

// EXPECT_FLOAT_EQ stand-in
function closeTo(expected, actual, message)
{
    assert.ok(Math.abs(expected - actual) <= 1e-6, `${message || ""} expected ${expected} got ${actual}`);
}

// Ported from math\tests\Plane.cpp
describe("Plane", () =>
{

    it("Constructors", () =>
    {
        const p1 = Plane.fromValues(1, 2, 3, 4);
        assert.equal(p1[0], 1);
        assert.equal(p1[1], 2);
        assert.equal(p1[2], 3);
        assert.equal(p1[3], 4);

        const p2 = Plane.copy(Plane.create(), p1);
        assert.equal(p2[0], 1);
        assert.equal(p2[1], 2);
        assert.equal(p2[2], 3);
        assert.equal(p2[3], 4);
    });

    it("Scaling", () =>
    {
        const a = Plane.fromValues(1, 2, 3, 4);

        Plane.multiplyScalar(a, a, 0.5);
        assert.equal(a[0], 0.5);
        assert.equal(a[1], 1);
        assert.equal(a[2], 1.5);
        assert.equal(a[3], 2);

        const b = Plane.multiplyScalar(Plane.create(), a, -10);
        assert.equal(b[0], -5);
        assert.equal(b[1], -10);
        assert.equal(b[2], -15);
        assert.equal(b[3], -20);

        Plane.divideScalar(b, b, -2);
        assert.equal(b[0], 2.5);
        assert.equal(b[1], 5);
        assert.equal(b[2], 7.5);
        assert.equal(b[3], 10);

        const c = Plane.divideScalar(Plane.create(), b, 0.1);
        assert.equal(c[0], 25);
        assert.equal(c[1], 50);
        assert.equal(c[2], 75);
        assert.equal(c[3], 100);

        Plane.multiplyScalar(b, b, 0);
        assert.equal(b[0], 0);
        assert.equal(b[1], 0);
        assert.equal(b[2], 0);
        assert.equal(b[3], 0);

        Plane.divideScalar(c, c, b[0]);
        assert.ok(!Number.isFinite(c[0]));
        assert.ok(!Number.isFinite(c[1]));
        assert.ok(!Number.isFinite(c[2]));
        assert.ok(!Number.isFinite(c[3]));

        // Plane d( 3.f * a ) - scale * plane commutes through multiplyScalar
        const d = Plane.multiplyScalar(Plane.create(), a, 3);
        assert.equal(d[0], 1.5);
        assert.equal(d[1], 3);
        assert.equal(d[2], 4.5);
        assert.equal(d[3], 6);
    });

    it("Signs", () =>
    {
        const a = Plane.fromValues(1, 2, 3, 4);

        // unary + is a copy
        const b = Plane.copy(Plane.create(), a);
        assert.equal(b[0], 1);
        assert.equal(b[1], 2);
        assert.equal(b[2], 3);
        assert.equal(b[3], 4);

        const c = Plane.negate(Plane.create(), a);
        assert.equal(c[0], -1);
        assert.equal(c[1], -2);
        assert.equal(c[2], -3);
        assert.equal(c[3], -4);
    });

    it("Comparisons", () =>
    {
        assert.ok(Plane.exactEquals(Plane.fromValues(1, 2, 3, 4), Plane.fromValues(1, 2, 3, 4)));
        assert.ok(!Plane.exactEquals(Plane.fromValues(1, 2, 3, 4), Plane.fromValues(3, 2, 3, 4)));
        assert.ok(!Plane.exactEquals(Plane.fromValues(1, 2, 3, 4), Plane.fromValues(1, 0, 3, 4)));
        assert.ok(!Plane.exactEquals(Plane.fromValues(1, 2, 3, 4), Plane.fromValues(1, 2, 0, 4)));
        assert.ok(!Plane.exactEquals(Plane.fromValues(1, 0, 3, 4), Plane.fromValues(1, 2, 3, 4)));
        assert.ok(!Plane.exactEquals(Plane.fromValues(1, 0, 3, 4), Plane.fromValues(1, 2, 3, 5)));

    });

    it("PlaneDotCoord", () =>
    {
        const a = Plane.fromValues(1, 2, 3, 4);
        const b = new Float32Array([4, 5, 6]);
        assert.equal(Plane.dotCoord(a, b), 36);
    });

    it("PlaneDotNormal", () =>
    {
        const a = Plane.fromValues(1, 2, 3, 4);
        const b = new Float32Array([4, 5, 6]);
        assert.equal(Plane.dotNormal(a, b), 32);
    });

    it("PlaneNormalize", () =>
    {
        const a = Plane.fromValues(1, 2, 3, 4);
        const l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);

        const b = Plane.normalize(Plane.create(), a);
        closeTo(a[0] / l, b[0], "a");
        closeTo(a[1] / l, b[1], "b");
        closeTo(a[2] / l, b[2], "c");
        closeTo(a[3] / l, b[3], "d");
    });

    it("PlaneIntersectLine", () =>
    {
        const p1 = Plane.fromValues(1, 0, 0, 0);
        const a11 = new Float32Array([0, 2, 0]);
        const a12 = new Float32Array([0, 3, 0]);

        const out1 = new Float32Array(3);
        assert.equal(Plane.intersectLine(out1, p1, a11, a12), false);

        const a21 = new Float32Array([1, 4, 0]);
        const a22 = new Float32Array([2, 4, 0]);

        const out2 = new Float32Array(3);
        assert.equal(Plane.intersectLine(out2, p1, a21, a22), true);
        assert.equal(out2[0], 0);
        assert.equal(out2[1], 4);
        assert.equal(out2[2], 0);
    });

});

// Ours: DirectXMath's XMPlaneFromPointNormal and XMPlaneFromPoints
describe("Plane.fromPointNormal and fromPoints", () =>
{
    // The plane's floats, a negative zero read as zero.
    const values = (plane) => Array.from(plane, (value) => value + 0);

    it("fromPointNormal: d = -(normal . point), the normal as given", () =>
    {
        const out = Plane.create();
        assert.equal(Plane.fromPointNormal(out, [ 1, 2, 3 ], [ 0, 2, 0 ]), out);
        assert.deepEqual(values(out), [ 0, 2, 0, -4 ]);
        // Carbon's a*x + b*y + c*z + d = 0: the point and any other on the plane give 0
        assert.equal(Plane.dotCoord(out, [ 1, 2, 3 ]), 0);
        assert.equal(Plane.dotCoord(out, [ -7, 2, 40 ]), 0);
        // the normal's side is positive
        assert.ok(Plane.dotCoord(out, [ 1, 3, 3 ]) > 0);
        assert.ok(Plane.dotCoord(out, [ 1, 1, 3 ]) < 0);
        // through the origin
        assert.deepEqual(values(Plane.fromPointNormal(Plane.create(), [ 0, 0, 0 ], [ 1, 0, 0 ])), [ 1, 0, 0, 0 ]);
        // a zero normal gives the zero plane
        assert.deepEqual(values(Plane.fromPointNormal(Plane.create(), [ 1, 2, 3 ], [ 0, 0, 0 ])), [ 0, 0, 0, 0 ]);
    });

    it("fromPoints: the unit normal along (b - a) x (c - a)", () =>
    {
        const a = [ 0, 0, 1 ], b = [ 1, 0, 1 ], c = [ 0, 1, 1 ];
        const out = Plane.create();
        assert.equal(Plane.fromPoints(out, a, b, c), out);
        assert.deepEqual(values(out), [ 0, 0, 1, -1 ]);
        // the other winding turns the plane over
        assert.deepEqual(values(Plane.fromPoints(Plane.create(), a, c, b)), [ 0, 0, -1, 1 ]);

        // far-apart points still give a unit normal, and all three lie on the plane
        const p = [ 3, -2, 5 ], q = [ 13, 4, -1 ], r = [ -6, 9, 2 ];
        Plane.fromPoints(out, p, q, r);
        closeTo(1, Math.hypot(out[0], out[1], out[2]));
        assert.ok(Math.abs(Plane.dotCoord(out, p)) < 1e-5);
        assert.ok(Math.abs(Plane.dotCoord(out, q)) < 1e-5);
        assert.ok(Math.abs(Plane.dotCoord(out, r)) < 1e-5);
        // the same plane as fromPointNormal builds from its normal
        const same = Plane.fromPointNormal(Plane.create(), q, out);
        for (let i = 0; i < 4; i++) closeTo(out[i], same[i]);
    });

    it("fromPoints: points in one line have no plane and give zeros", () =>
    {
        assert.deepEqual(values(Plane.fromPoints(Plane.fromValues(9, 9, 9, 9), [ 0, 0, 0 ], [ 1, 1, 1 ], [ 2, 2, 2 ])), [ 0, 0, 0, 0 ]);
        assert.deepEqual(values(Plane.fromPoints(Plane.fromValues(9, 9, 9, 9), [ 1, 2, 3 ], [ 1, 2, 3 ], [ 1, 2, 3 ])), [ 0, 0, 0, 0 ]);
    });
});

// Destiny's plane (destiny/src/Plane.cpp) and its segment test (destiny/src/Collision.cpp:11-27). The tests named
// `Suite.Name` are ported from destiny/tests/TestPlane.cpp and destiny/tests/TestCollision.cpp (gtest).
describe("Plane, Destiny", () =>
{
    const d3 = (x, y, z) => new Float64Array([ x, y, z ]);
    const outputs = () => ({ point: d3(91, 92, 93), time: new Float64Array([ 94 ]) });

    it("Plane.CanCreate", () =>
    {
        const point = d3(1.0, 2.0, 3.0), normal = d3(0.0, 1.0, 0.0);
        const plane = Plane.fromPointNormal(new Float64Array(4), point, normal);
        // Planed stores d = point . normal; ours is its negative
        assert.equal(-plane[3], 2.0);
        assert.deepEqual(Array.from(plane.subarray(0, 3)), [ 0.0, 1.0, 0.0 ]);
    });

    it("fromPointNormal keeps double in a Float64Array and is exactly the negated Planed d", () =>
    {
        const point = [ 1e12 + 0.25, -3.7, 8.1 ], normal = [ 0.3, -0.4, 0.5 ];
        const plane = Plane.fromPointNormal(new Float64Array(4), point, normal);
        assert.equal(-plane[3], point[0] * normal[0] + point[1] * normal[1] + point[2] * normal[2]);
        assert.deepEqual(Array.from(plane.subarray(0, 3)), normal);
    });

    it("IntersectSegmentPlane.IntersectionExists", () =>
    {
        const plane = Plane.fromPointNormal(new Float64Array(4), d3(0.0, 0.0, 0.0), d3(0.0, 1.0, 0.0));
        const out = outputs();
        assert.equal(Plane.intersectSegment(out.point, out.time, d3(0.0, 1.0, 0.0), d3(0.0, -1.0, 0.0), plane), true);
        assert.deepEqual(Array.from(out.point), [ 0.0, 0.0, 0.0 ]);
        assert.equal(out.time[0], 0.5);
    });

    it("IntersectSegmentPlane.NoIntersection", () =>
    {
        const plane = Plane.fromPointNormal(new Float64Array(4), d3(0.0, 0.0, 0.0), d3(0.0, 1.0, 0.0));
        const out = outputs();
        assert.equal(Plane.intersectSegment(out.point, out.time, d3(0.0, 3.0, 0.0), d3(0.0, 2.0, 0.0), plane), false);
        // the segment stops short: Carbon has written the time by then, and no point
        assert.equal(out.time[0], 3);
        assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
    });

    it("IntersectSegmentPlane.ParallelLineSegment", () =>
    {
        const plane = Plane.fromPointNormal(new Float64Array(4), d3(0.0, 0.0, 0.0), d3(0.0, 0.0, 1.0));
        const out = outputs();
        assert.equal(Plane.intersectSegment(out.point, out.time, d3(0.0, 1.0, 0.0), d3(0.0, -1.0, 0.0), plane), false);
        // a parallel segment writes nothing, even one lying in the plane
        assert.equal(out.time[0], 94);
        assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
    });

    it("intersectSegment: the ends count, a segment pointing away gives a negative time, a point is parallel", () =>
    {
        const plane = Plane.fromPointNormal(new Float64Array(4), [ 0, 2, 0 ], [ 0, 1, 0 ]);
        const out = outputs();
        assert.equal(Plane.intersectSegment(out.point, out.time, [ 1, 2, 3 ], [ 1, 5, 3 ], plane), true);
        assert.equal(out.time[0], 0);
        assert.deepEqual(Array.from(out.point), [ 1, 2, 3 ]);
        assert.equal(Plane.intersectSegment(out.point, out.time, [ 1, 5, 3 ], [ 4, 2, 3 ], plane), true);
        assert.equal(out.time[0], 1);
        assert.deepEqual(Array.from(out.point), [ 4, 2, 3 ]);
        assert.equal(Plane.intersectSegment(out.point, out.time, [ 1, 3, 3 ], [ 1, 5, 3 ], plane), false);
        assert.equal(out.time[0], -0.5);
        assert.deepEqual(Array.from(out.point), [ 4, 2, 3 ]);
        assert.equal(Plane.intersectSegment(out.point, out.time, [ 1, 2, 3 ], [ 1, 2, 3 ], plane), false);
        assert.equal(out.time[0], -0.5);
    });

    it("intersectSegment: the time is Carbon's (d - n . p0) / n . (p1 - p0) exactly, normal not unit, signed zero kept", () =>
    {
        const point = [ 1e12 + 0.25, -3.7, 8.1 ], normal = [ 0.3, -0.4, 0.5 ];
        const p0 = [ 1e12 - 4, 2.2, -1.5 ], p1 = [ 1e12 + 9, -6.1, 12.4 ];
        const plane = Plane.fromPointNormal(new Float64Array(4), point, normal);
        const d = point[0] * normal[0] + point[1] * normal[1] + point[2] * normal[2];
        const ab = [ p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2] ];
        const time = (d - (normal[0] * p0[0] + normal[1] * p0[1] + normal[2] * p0[2])) /
            (normal[0] * ab[0] + normal[1] * ab[1] + normal[2] * ab[2]);
        const out = outputs();
        assert.equal(Plane.intersectSegment(out.point, out.time, p0, p1, plane), true);
        assert.equal(out.time[0], time);
        assert.deepEqual(Array.from(out.point), [ p0[0] + ab[0] * time, p0[1] + ab[1] * time, p0[2] + ab[2] * time ]);

        // d = 0 and n . p0 = 0: Carbon's time is +0, where -dotCoord / n . ab would give -0
        const origin = Plane.fromPointNormal(new Float64Array(4), [ 0, 0, 0 ], [ 0, 1, 0 ]);
        assert.equal(Plane.intersectSegment(out.point, out.time, [ 0, 0, 0 ], [ 0, 1, 0 ], origin), true);
        assert.ok(Object.is(out.time[0], 0));
    });

    it("intersectSegment: the point may be written over an end of the segment", () =>
    {
        const plane = Plane.fromPointNormal(new Float64Array(4), [ 0, 0, 0 ], [ 0, 1, 0 ]);
        const p0 = d3(2, 1, 0), time = new Float64Array(1);
        assert.equal(Plane.intersectSegment(p0, time, p0, [ 4, -1, 0 ], plane), true);
        assert.deepEqual(Array.from(p0), [ 3, 0, 0 ]);
    });
});
