import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { Ray } from "../src/Ray.js";
import { AxisAlignedBox } from "../src/AxisAlignedBox.js";

// Contract tests for the literal Ray port (Carbon's Ray is a plain aggregate; no gtest exists)
describe("Ray", () =>
{

    it("default ray is zero origin and direction", () =>
    {
        assert.deepEqual(Array.from(Ray.create()), [0, 0, 0, 0, 0, 0]);
    });

    it("fromValues and fromOriginDirection store origin then direction", () =>
    {
        const a = Ray.fromValues(1, 2, 3, 4, 5, 6);
        assert.deepEqual(Array.from(a), [1, 2, 3, 4, 5, 6]);

        const b = Ray.fromOriginDirection(Ray.create(), new Float32Array([1, 2, 3]), new Float32Array([4, 5, 6]));
        assert.deepEqual(Array.from(b), Array.from(a));
    });

    it("copy duplicates all six components", () =>
    {
        const a = Ray.fromValues(1, 2, 3, 4, 5, 6);
        const b = Ray.copy(Ray.create(), a);
        assert.deepEqual(Array.from(b), Array.from(a));
        b[0] = 9;
        assert.equal(a[0], 1);
    });

    it("layout is consumed correctly by AxisAlignedBox.intersectsRay", () =>
    {
        const box = AxisAlignedBox.fromMinMax([1, 1, 1], [2, 2, 2]);
        const r = Ray.fromOriginDirection(Ray.create(), new Float32Array([0, 0, 0]), new Float32Array([1, 1, 1]));
        const out = new Float32Array(3);
        assert.equal(AxisAlignedBox.intersectsRay(out, box, r), true);
    });

});

function closeTo(actual, expected, tolerance = 1e-6, message = "")
{
    assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected}, got ${actual}`);
}

function closeToArray(actual, expected, tolerance = 1e-6, message = "")
{
    for (let i = 0; i < expected.length; i++)
    {
        closeTo(actual[i], expected[i], tolerance, `${message}[${i}]`);
    }
}

/** A deterministic LCG for repeatable random cases */
function lcg(seed)
{
    let state = seed >>> 0;
    return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

/** A record no test writes: a miss must leave it as it is */
const untouched = () => new Float64Array([ 91, 92, 93, 94, 95, 96, 97, 98, 99 ]);
const UNTOUCHED = Array.from(untouched());

describe("Ray points and distances", () =>
{
    it("at is origin + t * direction, in units of the direction's length", () =>
    {
        const ray = Ray.fromValues(1, 2, 3, 2, 0, -1);
        const out = new Float32Array(3);
        assert.equal(Ray.at(out, ray, 2.5), out);
        assert.deepEqual(Array.from(out), [ 6, 2, 0.5 ]);
        assert.deepEqual(Array.from(Ray.at(out, ray, 0)), [ 1, 2, 3 ]);
        assert.deepEqual(Array.from(Ray.at(out, ray, -1)), [ -1, 2, 4 ]);
    });

    it("closestPointToPoint projects onto the ray and stops at the origin", () =>
    {
        const ray = Ray.fromValues(1, 0, 0, 2, 0, 0);
        const out = new Float64Array(3);
        // ahead: the projection, whatever the direction's length
        assert.equal(Ray.closestPointToPoint(out, ray, [ 4, 3, 0 ]), out);
        assert.deepEqual(Array.from(out), [ 4, 0, 0 ]);
        // behind: the origin
        assert.deepEqual(Array.from(Ray.closestPointToPoint(out, ray, [ -5, 3, 0 ])), [ 1, 0, 0 ]);
        // level with the origin, and on the ray
        assert.deepEqual(Array.from(Ray.closestPointToPoint(out, ray, [ 1, 0, 7 ])), [ 1, 0, 0 ]);
        assert.deepEqual(Array.from(Ray.closestPointToPoint(out, ray, [ 9, 0, 0 ])), [ 9, 0, 0 ]);
        // a ray with no direction gives its origin
        assert.deepEqual(Array.from(Ray.closestPointToPoint(out, Ray.fromValues(1, 2, 3, 0, 0, 0), [ 4, 4, 4 ])), [ 1, 2, 3 ]);
        // out may be the point
        const p = new Float64Array([ 4, 3, 0 ]);
        Ray.closestPointToPoint(p, ray, p);
        assert.deepEqual(Array.from(p), [ 4, 0, 0 ]);
    });

    it("distanceToPoint measures to that closest point", () =>
    {
        const ray = Ray.fromValues(1, 0, 0, 2, 0, 0);
        assert.equal(Ray.distanceToPoint(ray, [ 4, 3, 0 ]), 3);
        assert.equal(Ray.distanceToPoint(ray, [ -2, 4, 0 ]), 5);
        assert.equal(Ray.distanceToPoint(ray, [ 9, 0, 0 ]), 0);
        assert.equal(Ray.distanceToPoint(Ray.fromValues(1, 2, 3, 0, 0, 0), [ 1, 5, 7 ]), 5);

        const oblique = Ray.fromValues(0.5, -1, 2, 0.3, 0.9, -0.4);
        const out = new Float64Array(3);
        const p = [ 3, 1, -2 ];
        Ray.closestPointToPoint(out, oblique, p);
        closeTo(Ray.distanceToPoint(oblique, p), Math.hypot(out[0] - p[0], out[1] - p[1], out[2] - p[2]), 1e-12);
    });

    it("squaredDistanceToSegment: the closest points on the ray and on the segment", () =>
    {
        const ray = Ray.fromValues(0, 0, 0, 2, 0, 0);
        const onRay = new Float64Array(3), onSegment = new Float64Array(3);

        // a segment crossing over the ray
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 3, -1, 2 ], [ 3, 1, 2 ], onRay, onSegment), 4);
        assert.deepEqual(Array.from(onRay), [ 3, 0, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ 3, 0, 2 ]);

        // a segment that meets the ray
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 5, -1, 0 ], [ 5, 1, 0 ], onRay, onSegment), 0);
        assert.deepEqual(Array.from(onRay), [ 5, 0, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ 5, 0, 0 ]);

        // the segment's nearer end, where the lines' closest points lie past it
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 3, 1, 2 ], [ 3, 5, 2 ], onRay, onSegment), 5);
        assert.deepEqual(Array.from(onRay), [ 3, 0, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ 3, 1, 2 ]);
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 3, -5, 2 ], [ 3, -1, 2 ], onRay, onSegment), 5);
        assert.deepEqual(Array.from(onSegment), [ 3, -1, 2 ]);

        // a segment behind the ray: the ray's origin
        assert.equal(Ray.squaredDistanceToSegment(ray, [ -3, -1, 0 ], [ -3, 1, 0 ], onRay, onSegment), 9);
        assert.deepEqual(Array.from(onRay), [ 0, 0, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ -3, 0, 0 ]);

        // parallel, beside the ray: the points nearest the origin
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 1, 3, 0 ], [ 6, 3, 0 ], onRay, onSegment), 9);
        assert.deepEqual(Array.from(onRay), [ 1, 0, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ 1, 3, 0 ]);
        // parallel and wholly behind
        assert.equal(Ray.squaredDistanceToSegment(ray, [ -6, 3, 0 ], [ -2, 3, 0 ], onRay, onSegment), 13);
        assert.deepEqual(Array.from(onRay), [ 0, 0, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ -2, 3, 0 ]);
        // parallel, running the other way
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 6, 3, 0 ], [ -4, 3, 0 ], onRay, onSegment), 9);

        // a segment with no length is a point
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 4, 3, 0 ], [ 4, 3, 0 ], onRay, onSegment), 9);
        assert.deepEqual(Array.from(onRay), [ 4, 0, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ 4, 3, 0 ]);

        // a ray with no direction is a point, and so are both
        const still = Ray.fromValues(1, 4, 0, 0, 0, 0);
        assert.equal(Ray.squaredDistanceToSegment(still, [ 0, 0, 0 ], [ 5, 0, 0 ], onRay, onSegment), 16);
        assert.deepEqual(Array.from(onRay), [ 1, 4, 0 ]);
        assert.deepEqual(Array.from(onSegment), [ 1, 0, 0 ]);
        assert.equal(Ray.squaredDistanceToSegment(still, [ 1, 0, 0 ], [ 1, 0, 0 ], onRay, onSegment), 16);

        // the outputs are optional
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 3, -1, 2 ], [ 3, 1, 2 ]), 4);
        onSegment.fill(7);
        assert.equal(Ray.squaredDistanceToSegment(ray, [ 3, -1, 2 ], [ 3, 1, 2 ], onRay), 4);
        assert.deepEqual(Array.from(onSegment), [ 7, 7, 7 ]);
    });

    it("squaredDistanceToSegment is the least distance over samples of both", () =>
    {
        const random = lcg(29);
        const value = () => random() * 8 - 4;
        const onRay = new Float64Array(3), onSegment = new Float64Array(3), p = new Float64Array(3);
        for (let n = 0; n < 60; n++)
        {
            const ray = new Float64Array([ value(), value(), value(), value(), value(), value() ]);
            const a = [ value(), value(), value() ], b = [ value(), value(), value() ];
            const d2 = Ray.squaredDistanceToSegment(ray, a, b, onRay, onSegment);

            // the outputs are the distance apart, the first on the ray and the second on the segment
            closeTo((onRay[0] - onSegment[0]) ** 2 + (onRay[1] - onSegment[1]) ** 2 + (onRay[2] - onSegment[2]) ** 2, d2, 1e-9, `case ${n}`);
            closeTo(Ray.distanceToPoint(ray, onRay), 0, 1e-9, `case ${n} ray point`);

            // no sampled pair is closer
            let least = Infinity;
            for (let i = 0; i <= 200; i++)
            {
                const u = i / 200;
                p[0] = a[0] + u * (b[0] - a[0]);
                p[1] = a[1] + u * (b[1] - a[1]);
                p[2] = a[2] + u * (b[2] - a[2]);
                const d = Ray.distanceToPoint(ray, p);
                least = Math.min(least, d * d);
            }
            assert.ok(d2 <= least + 1e-9, `case ${n}: ${d2} above the sampled ${least}`);
            assert.ok(d2 >= least - 0.05, `case ${n}: ${d2} far below the sampled ${least}`);
        }
    });

    it("transform moves the origin as a coordinate and the direction as a normal, unnormalized", () =>
    {
        // scale by 2, then translate by (10, 20, 30): Carbon's row-vector layout, translation in [12..14]
        const m = new Float32Array([ 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 10, 20, 30, 1 ]);
        const ray = Ray.fromValues(1, 2, 3, 0, 0, 1);
        const out = Ray.create();
        assert.equal(Ray.transform(out, ray, m), out);
        assert.deepEqual(Array.from(out), [ 12, 24, 36, 0, 0, 2 ]);

        // out may be the ray
        Ray.transform(ray, ray, m);
        assert.deepEqual(Array.from(ray), [ 12, 24, 36, 0, 0, 2 ]);

        // a rotation about z by a quarter turn, row-vector: x goes to y
        const r = new Float32Array([ 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1 ]);
        assert.deepEqual(Array.from(Ray.transform(out, Ray.fromValues(1, 0, 0, 1, 0, 0), r)), [ 0, 1, 0, 0, 1, 0 ]);
    });

    it("transform keeps a hit's t: the same hit in both spaces", () =>
    {
        // an ellipsoid in its own space is the unit sphere moved by `toWorld`; the world ray goes in by its inverse
        const toWorld = new Float32Array([ 3, 0, 0, 0, 0, 0.5, 0, 0, 0, 0, 2, 0, 4, -1, 2, 1 ]);
        const toLocal = new Float32Array([ 1 / 3, 0, 0, 0, 0, 2, 0, 0, 0, 0, 0.5, 0, -4 / 3, 2, -1, 1 ]);
        const world = new Float64Array([ -6, -0.9, 2.5, 5, 0.05, -0.1 ]);
        const local = Ray.transform(new Float64Array(6), world, toLocal);

        const worldHit = new Float64Array(9), localHit = new Float64Array(9);
        assert.equal(Ray.intersectEllipsoid(worldHit, world, [ 4, -1, 2 ], [ 3, 0.5, 2 ]), true);
        assert.equal(Ray.intersectSphere(localHit, local, [ 0, 0, 0, 1 ]), true);
        closeTo(localHit[6], worldHit[6], 1e-6);

        // and the local hit point, taken back out, is the world hit point
        const back = Ray.transform(new Float64Array(6), new Float64Array([ localHit[0], localHit[1], localHit[2], 0, 0, 0 ]), toWorld);
        closeToArray(back, [ worldHit[0], worldHit[1], worldHit[2] ], 1e-5);
    });
});

describe("Ray intersections", () =>
{
    it("createHit makes a zeroed 9-float record", () =>
    {
        const hit = Ray.createHit();
        assert.ok(hit instanceof Float32Array);
        assert.deepEqual(Array.from(hit), [ 0, 0, 0, 0, 0, 0, 0, 0, 0 ]);
    });

    it("plane: point, the plane's unit normal and t; u and v are left alone", () =>
    {
        // the plane z = 2 as n.x + d = 0 with a normal of length 2: (0, 0, 2, -4)
        const plane = new Float32Array([ 0, 0, 2, -4 ]);
        const hit = untouched();

        // from the back side (below, travelling along the normal): the normal is not turned to face the ray
        assert.equal(Ray.intersectPlane(hit, Ray.fromValues(1, 1, 0, 0, 0, 1), plane), true);
        assert.deepEqual(Array.from(hit), [ 1, 1, 2, 0, 0, 1, 2, 98, 99 ]);
        assert.equal(Ray.intersectsPlane(Ray.fromValues(1, 1, 0, 0, 0, 1), plane), true);

        // from the front side, with an oblique direction of length other than 1: t is in units of that length
        assert.equal(Ray.intersectPlane(hit, Ray.fromValues(1, 1, 6, 2, 0, -4), plane), true);
        assert.deepEqual(Array.from(hit), [ 3, 1, 2, 0, 0, 1, 1, 98, 99 ]);

        // starting on the plane is a hit at t = 0
        assert.equal(Ray.intersectPlane(hit, Ray.fromValues(5, 6, 2, 0, 1, 1), plane), true);
        closeToArray(hit, [ 5, 6, 2, 0, 0, 1, 0 ]);
    });

    it("plane: misses behind the ray, parallel to it, and for degenerate inputs", () =>
    {
        const plane = new Float32Array([ 0, 0, 2, -4 ]);
        const hit = untouched();
        const misses = [
            Ray.fromValues(1, 1, 0, 0, 0, -1),  // pointing away
            Ray.fromValues(1, 1, 5, 0, 0, 1),   // the plane is behind
            Ray.fromValues(1, 1, 0, 1, 1, 0),   // parallel
            Ray.fromValues(1, 1, 2, 1, 0, 0),   // lying in the plane: parallel, as Carbon's IntersectLine has it
            Ray.fromValues(1, 1, 0, 0, 0, 0),   // no direction
        ];
        for (let i = 0; i < misses.length; i++)
        {
            assert.equal(Ray.intersectsPlane(misses[i], plane), false, `ray ${i}`);
            assert.equal(Ray.intersectPlane(hit, misses[i], plane), false, `ray ${i}`);
        }
        // a plane with no normal
        assert.equal(Ray.intersectPlane(hit, Ray.fromValues(1, 1, 0, 0, 0, 1), new Float32Array([ 0, 0, 0, 1 ])), false);
        assert.deepEqual(Array.from(hit), UNTOUCHED);
    });

    it("plane: agrees with Plane.intersectLine's point", async () =>
    {
        const { Plane } = await import("../src/Plane.js");
        const plane = new Float32Array([ 0.3, -0.5, 0.8, 1.7 ]);
        const ray = new Float32Array([ 1, 2, 3, -0.2, 0.4, -0.9 ]);
        const hit = Ray.createHit(), point = new Float32Array(3);
        assert.equal(Ray.intersectPlane(hit, ray, plane), true);
        assert.equal(Plane.intersectLine(point, plane, [ 1, 2, 3 ], [ 0.8, 2.4, 2.1 ]), true);
        closeToArray(hit, Array.from(point), 1e-5);
        // the point is on the plane and the normal is unit length
        closeTo(Plane.dotCoord(plane, hit), 0, 1e-5);
        closeTo(Math.hypot(hit[3], hit[4], hit[5]), 1, 1e-6);
    });

    it("sphere: the near side from outside, the exit from inside", () =>
    {
        const sphere = new Float32Array([ 1, 2, 3, 2 ]);
        const hit = untouched();

        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(-9, 2, 3, 1, 0, 0), sphere), true);
        assert.deepEqual(Array.from(hit), [ -1, 2, 3, -1, 0, 0, 8, 98, 99 ]);
        assert.equal(Ray.intersectsSphere(Ray.fromValues(-9, 2, 3, 1, 0, 0), sphere), true);

        // t is in units of the direction's length
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(-9, 2, 3, 4, 0, 0), sphere), true);
        assert.deepEqual(Array.from(hit), [ -1, 2, 3, -1, 0, 0, 2, 98, 99 ]);

        // from inside: the exit, with the normal still pointing out
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(1, 2, 3, 0, 0, 1), sphere), true);
        assert.deepEqual(Array.from(hit), [ 1, 2, 5, 0, 0, 1, 2, 98, 99 ]);
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(1, 3, 3, 0, -1, 0), sphere), true);
        assert.deepEqual(Array.from(hit), [ 1, 0, 3, 0, -1, 0, 3, 98, 99 ]);

        // starting on the surface, pointing in and pointing out: t = 0
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(3, 2, 3, -1, 0, 0), sphere), true);
        closeToArray(hit, [ 3, 2, 3, 1, 0, 0, 0 ]);
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(3, 2, 3, 1, 0, 0), sphere), true);
        closeToArray(hit, [ 3, 2, 3, 1, 0, 0, 0 ]);

        // a tangent ray touches
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(-9, 4, 3, 1, 0, 0), sphere), true);
        closeToArray(hit, [ 1, 4, 3, 0, 1, 0, 10 ]);

        // a segment as a ray: direction = end - start hits when t <= 1
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(-9, 2, 3, 16, 0, 0), sphere), true);
        assert.equal(hit[6], 0.5);
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(-9, 2, 3, 4, 0, 0), sphere), true);
        assert.ok(hit[6] > 1);
    });

    it("sphere: misses beside it, behind the ray, and for degenerate inputs", () =>
    {
        const sphere = new Float32Array([ 1, 2, 3, 2 ]);
        const hit = untouched();
        const misses = [
            Ray.fromValues(-9, 4.5, 3, 1, 0, 0),    // passing beside
            Ray.fromValues(9, 2, 3, 1, 0, 0),       // the sphere is behind
            Ray.fromValues(3.5, 2, 3, 1, 0, 0),     // just outside, pointing away
            Ray.fromValues(-9, 2, 3, 0, 0, 0),      // no direction, outside
            Ray.fromValues(1, 2, 3, 0, 0, 0),       // no direction, inside
        ];
        for (let i = 0; i < misses.length; i++)
        {
            assert.equal(Ray.intersectsSphere(misses[i], sphere), false, `ray ${i}`);
            assert.equal(Ray.intersectSphere(hit, misses[i], sphere), false, `ray ${i}`);
        }
        // an uninitialized sphere (radius -1) is nothing, not a sphere of radius 1
        const empty = new Float32Array([ 0, 0, 0, -1 ]);
        assert.equal(Ray.intersectsSphere(Ray.fromValues(-9, 0, 0, 1, 0, 0), empty), false);
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(-9, 0, 0, 1, 0, 0), empty), false);
        assert.deepEqual(Array.from(hit), UNTOUCHED);

        // a sphere of radius 0 is a point: hit only through it, and the normal stays zero
        const point = new Float32Array([ 1, 2, 3, 0 ]);
        assert.equal(Ray.intersectSphere(hit, Ray.fromValues(-9, 2, 3, 1, 0, 0), point), true);
        assert.deepEqual(Array.from(hit), [ 1, 2, 3, 0, 0, 0, 10, 98, 99 ]);
        assert.equal(Ray.intersectsSphere(Ray.fromValues(-9, 2.001, 3, 1, 0, 0), point), false);
    });

    it("box: the entry face and its outward normal, on each axis and side", () =>
    {
        const box = new Float32Array([ 1, 1, 1, 2, 3, 4 ]);
        const hit = untouched();
        const cases = [
            // ray, then point, normal and t
            [ [ -1, 2, 2, 1, 0, 0 ], [ 1, 2, 2, -1, 0, 0, 2 ] ],
            [ [ 5, 2, 2, -1, 0, 0 ], [ 2, 2, 2, 1, 0, 0, 3 ] ],
            [ [ 1.5, -1, 2, 0, 1, 0 ], [ 1.5, 1, 2, 0, -1, 0, 2 ] ],
            [ [ 1.5, 7, 2, 0, -2, 0 ], [ 1.5, 3, 2, 0, 1, 0, 2 ] ],
            [ [ 1.5, 2, -3, 0, 0, 1 ], [ 1.5, 2, 1, 0, 0, -1, 4 ] ],
            [ [ 1.5, 2, 6, 0, 0, -4 ], [ 1.5, 2, 4, 0, 0, 1, 0.5 ] ],
            // oblique: enters through the x = 1 face
            [ [ 0, 1.5, 1.5, 2, 1, 1 ], [ 1, 2, 2, -1, 0, 0, 0.5 ] ],
        ];
        for (let i = 0; i < cases.length; i++)
        {
            const ray = new Float32Array(cases[i][0]);
            assert.equal(Ray.intersectsBox(ray, box), true, `ray ${i}`);
            assert.equal(Ray.intersectBox(hit, ray, box), true, `ray ${i}`);
            assert.deepEqual(Array.from(hit), [ ...cases[i][1], 98, 99 ], `ray ${i}`);
        }
    });

    it("box: from inside, the exit face; on the boundary, t = 0", () =>
    {
        const box = new Float32Array([ 1, 1, 1, 2, 3, 4 ]);
        const hit = untouched();
        assert.equal(Ray.intersectBox(hit, Ray.fromValues(1.5, 2, 2, 1, 0, 0), box), true);
        assert.deepEqual(Array.from(hit), [ 2, 2, 2, 1, 0, 0, 0.5, 98, 99 ]);
        assert.equal(Ray.intersectBox(hit, Ray.fromValues(1.5, 2, 2, 0, 0, -2), box), true);
        assert.deepEqual(Array.from(hit), [ 1.5, 2, 1, 0, 0, -1, 0.5, 98, 99 ]);
        assert.equal(Ray.intersectBox(hit, Ray.fromValues(1.5, 2, 2, 0.25, 1, 0), box), true);
        assert.deepEqual(Array.from(hit), [ 1.75, 3, 2, 0, 1, 0, 1, 98, 99 ]);

        // starting on a face: pointing in is the entry at t = 0, pointing out the exit at t = 0
        assert.equal(Ray.intersectBox(hit, Ray.fromValues(1, 2, 2, 1, 0, 0), box), true);
        assert.deepEqual(Array.from(hit), [ 1, 2, 2, -1, 0, 0, 0, 98, 99 ]);
        assert.equal(Ray.intersectBox(hit, Ray.fromValues(2, 2, 2, 1, 0, 0), box), true);
        assert.deepEqual(Array.from(hit), [ 2, 2, 2, 1, 0, 0, 0, 98, 99 ]);

        // running along a face, in its plane: inside the slab, so a hit on the face it reaches
        assert.equal(Ray.intersectBox(hit, Ray.fromValues(-1, 1, 2, 1, 0, 0), box), true);
        assert.deepEqual(Array.from(hit), [ 1, 1, 2, -1, 0, 0, 2, 98, 99 ]);
    });

    it("box: misses beside it, behind the ray, and for degenerate inputs", () =>
    {
        const box = new Float32Array([ 1, 1, 1, 2, 3, 4 ]);
        const hit = untouched();
        const misses = [
            Ray.fromValues(-1, 3.5, 2, 1, 0, 0),    // axis-parallel, beside
            Ray.fromValues(-1, 2, 0.5, 1, 0, 0),    // axis-parallel, below
            Ray.fromValues(5, 2, 2, 1, 0, 0),       // the box is behind
            Ray.fromValues(2.5, 3.5, 4.5, 1, 1, 1), // past its far corner, pointing away
            Ray.fromValues(0, 0, 0, 1, 0.1, 5),     // oblique, the slabs do not overlap
            Ray.fromValues(1.5, 2, 2, 0, 0, 0),     // no direction, inside
            Ray.fromValues(9, 2, 2, 0, 0, 0),       // no direction, outside
        ];
        for (let i = 0; i < misses.length; i++)
        {
            assert.equal(Ray.intersectsBox(misses[i], box), false, `ray ${i}`);
            assert.equal(Ray.intersectBox(hit, misses[i], box), false, `ray ${i}`);
        }

        // an uninitialized box is nothing, from any direction
        const empty = AxisAlignedBox.create();
        assert.equal(Ray.intersectsBox(Ray.fromValues(0, 0, 0, 1, 1, 1), empty), false);
        assert.equal(Ray.intersectsBox(Ray.fromValues(0, 0, 0, -1, 0, 0), empty), false);
        assert.equal(Ray.intersectBox(hit, Ray.fromValues(0, 0, 0, 0, 1, 0), empty), false);
        assert.deepEqual(Array.from(hit), UNTOUCHED);

        // a point box is hit only through the point, where Carbon's point branch accepts every ray
        const point = AxisAlignedBox.fromMinMax([ 3, 3, 3 ], [ 3, 3, 3 ]);
        assert.equal(Ray.intersectsBox(Ray.fromValues(0, 0, 0, 1, 1, 1), point), true);
        assert.equal(Ray.intersectsBox(Ray.fromValues(0, 0, 0, 1, 0, 0), point), false);
        assert.equal(Ray.intersectsBox(Ray.fromValues(6, 6, 6, 1, 1, 1), point), false);
    });

    it("box: the cases AxisAlignedBox.intersectsRay and boundingBox.intersectRay differ on", async () =>
    {
        const { intersectRay } = await import("../src/boundingBox.js");
        const box = AxisAlignedBox.fromMinMax([ 1, 1, 1 ], [ 2, 2, 2 ]);
        const min = box.subarray(0, 3), max = box.subarray(3, 6);
        const hit = Ray.createHit(), point = new Float32Array(3);

        // through the box: all three agree on the entry point
        const through = Ray.fromValues(0, 1.5, 1.5, 1, 0, 0);
        assert.equal(Ray.intersectBox(hit, through, box), true);
        assert.equal(AxisAlignedBox.intersectsRay(point, box, through), true);
        assert.deepEqual(Array.from(point), Array.from(hit.subarray(0, 3)));
        assert.equal(intersectRay(min, max, through.subarray(0, 3), through.subarray(3, 6), point), true);
        assert.deepEqual(Array.from(point), Array.from(hit.subarray(0, 3)));

        // behind the ray: the exact test and the fixed class test miss; the trinity helper keeps CE-511
        const behind = Ray.fromValues(5, 1.5, 1.5, 1, 0, 0);
        assert.equal(Ray.intersectsBox(behind, box), false);
        assert.equal(AxisAlignedBox.intersectsRay(point, box, behind), false);
        assert.equal(intersectRay(min, max, behind.subarray(0, 3), behind.subarray(3, 6), point), true);

        // from inside: the exact test gives the exit ahead, the class test the entry behind
        const inside = Ray.fromValues(1.5, 1.5, 1.5, 1, 0, 0);
        assert.equal(Ray.intersectBox(hit, inside, box), true);
        assert.deepEqual(Array.from(hit.subarray(0, 3)), [ 2, 1.5, 1.5 ]);
        assert.equal(AxisAlignedBox.intersectsRay(point, box, inside), true);
        assert.deepEqual(Array.from(point), [ 1, 1.5, 1.5 ]);
    });

    it("ellipsoid: the near side from outside, the exit from inside, the surface normal", () =>
    {
        const center = new Float32Array([ 1, 2, 3 ]), radii = new Float32Array([ 4, 2, 1 ]);
        const hit = untouched();

        assert.equal(Ray.intersectEllipsoid(hit, Ray.fromValues(-9, 2, 3, 1, 0, 0), center, radii), true);
        closeToArray(hit, [ -3, 2, 3, -1, 0, 0, 6 ], 1e-12);
        assert.equal(hit[7], 98);
        assert.equal(hit[8], 99);
        assert.equal(Ray.intersectsEllipsoid(Ray.fromValues(-9, 2, 3, 1, 0, 0), center, radii), true);

        // t is in units of the direction's length
        assert.equal(Ray.intersectEllipsoid(hit, Ray.fromValues(-9, 2, 3, 4, 0, 0), center, radii), true);
        closeToArray(hit, [ -3, 2, 3, -1, 0, 0, 1.5 ], 1e-12);

        // from inside: the exit, the normal pointing out
        assert.equal(Ray.intersectEllipsoid(hit, Ray.fromValues(1, 2, 3, 0, 0, -1), center, radii), true);
        closeToArray(hit, [ 1, 2, 2, 0, 0, -1, 1 ], 1e-12);
        assert.equal(Ray.intersectEllipsoid(hit, Ray.fromValues(2, 2, 3, 0, 1, 0), center, radii), true);
        closeTo(hit[6], 2 * Math.sqrt(1 - 1 / 16), 1e-12);

        // off the axes the normal is the gradient, not the direction from the centre
        const oblique = new Float64Array([ -9, 3, 3.5, 1, 0, 0 ]);
        assert.equal(Ray.intersectEllipsoid(hit, oblique, center, radii), true);
        const
            x = hit[0] - 1, y = hit[1] - 2, z = hit[2] - 3,
            gx = x / 16, gy = y / 4, gz = z / 1,
            length = Math.hypot(gx, gy, gz);
        // the point is on the surface
        closeTo(x * x / 16 + y * y / 4 + z * z, 1, 1e-12);
        closeToArray(hit.subarray(3, 6), [ gx / length, gy / length, gz / length ], 1e-12);
        assert.ok(hit[3] < 0 && hit[4] > 0 && hit[5] > 0);
    });

    it("ellipsoid: misses beside it, behind the ray, and for degenerate inputs", () =>
    {
        const center = new Float32Array([ 1, 2, 3 ]), radii = new Float32Array([ 4, 2, 1 ]);
        const hit = untouched();
        const misses = [
            Ray.fromValues(-9, 2, 4.5, 1, 0, 0),    // passing above
            Ray.fromValues(9, 2, 3, 1, 0, 0),       // the ellipsoid is behind: Carbon known defect CE-510's case
            Ray.fromValues(5.5, 2, 3, 1, 0, 0),     // just outside, pointing away
            Ray.fromValues(-9, 2, 3, 0, 0, 0),      // no direction, outside
            Ray.fromValues(1, 2, 3, 0, 0, 0),       // no direction, inside
        ];
        for (let i = 0; i < misses.length; i++)
        {
            assert.equal(Ray.intersectsEllipsoid(misses[i], center, radii), false, `ray ${i}`);
            assert.equal(Ray.intersectEllipsoid(hit, misses[i], center, radii), false, `ray ${i}`);
        }
        // a zero radius
        assert.equal(Ray.intersectsEllipsoid(Ray.fromValues(-9, 2, 3, 1, 0, 0), center, new Float32Array([ 4, 2, 0 ])), false);
        assert.equal(Ray.intersectEllipsoid(hit, Ray.fromValues(-9, 2, 3, 1, 0, 0), center, new Float32Array([ 0, 0, 0 ])), false);
        assert.deepEqual(Array.from(hit), UNTOUCHED);
    });

    it("ellipsoid: agrees with boundingSphere.intersectEllipsoidRayDistance and, with equal radii, intersectSphere", async () =>
    {
        const { intersectEllipsoidRayDistance } = await import("../src/boundingSphere.js");
        const random = lcg(53);
        const value = () => random() * 10 - 5;
        const center = new Float32Array([ 0.5, -1, 2 ]), radii = new Float32Array([ 3, 1.5, 2 ]);
        const hit = Ray.createHit(), sphereHit = Ray.createHit(), point = new Float32Array(3), t = new Float32Array(1);
        let hits = 0;
        for (let n = 0; n < 200; n++)
        {
            const ray = Ray.fromValues(value(), value(), value(), value(), value(), value());
            // the port also hits an ellipsoid behind the ray (Carbon known defect CE-510); the Ray test does not
            const expected = intersectEllipsoidRayDistance(point, t, center, radii, ray.subarray(0, 3), ray.subarray(3, 6)) && t[0] >= 0;
            assert.equal(Ray.intersectEllipsoid(hit, ray, center, radii), expected, `ray ${n}`);
            assert.equal(Ray.intersectsEllipsoid(ray, center, radii), expected, `ray ${n}`);
            if (expected)
            {
                hits++;
                closeToArray(hit, Array.from(point), 1e-4, `ray ${n} point`);
                closeTo(hit[6], t[0], 1e-4, `ray ${n} t`);
                closeTo(Math.hypot(hit[3], hit[4], hit[5]), 1, 1e-6, `ray ${n} normal`);
            }

            const sphere = Ray.intersectSphere(sphereHit, ray, [ 0.5, -1, 2, 1.5 ]);
            assert.equal(Ray.intersectEllipsoid(hit, ray, center, [ 1.5, 1.5, 1.5 ]), sphere, `ray ${n} sphere`);
            if (sphere)
            {
                closeToArray(hit, Array.from(sphereHit.subarray(0, 7)), 1e-5, `ray ${n} sphere`);
            }
        }
        assert.ok(hits > 20 && hits < 180, `${hits} hits`);
    });

    it("triangle: point, face normal, t, u and v", () =>
    {
        const
            v0 = new Float32Array([ 0, 0, 0 ]),
            v1 = new Float32Array([ 4, 0, 0 ]),
            v2 = new Float32Array([ 0, 4, 0 ]);
        const hit = untouched();

        // the front face: u weighs v1, v weighs v2
        assert.equal(Ray.intersectTriangle(hit, Ray.fromValues(1, 2, 5, 0, 0, -1), v0, v1, v2), true);
        assert.deepEqual(Array.from(hit), [ 1, 2, 0, 0, 0, 1, 5, 0.25, 0.5 ]);

        // the back face hits too, and the normal is still the face's: not turned to the ray
        assert.equal(Ray.intersectTriangle(hit, Ray.fromValues(1, 2, -5, 0, 0, 2), v0, v1, v2), true);
        assert.deepEqual(Array.from(hit), [ 1, 2, 0, 0, 0, 1, 2.5, 0.25, 0.5 ]);

        // the other winding has the other normal
        assert.equal(Ray.intersectTriangle(hit, Ray.fromValues(1, 2, 5, 0, 0, -1), v0, v2, v1), true);
        assert.deepEqual(Array.from(hit), [ 1, 2, 0, 0, 0, -1, 5, 0.5, 0.25 ]);

        // the point is the same from the weights and from the ray, for an oblique ray and triangle
        const
            w0 = new Float32Array([ 0.3, -1.2, 2.5 ]),
            w1 = new Float32Array([ 3.1, 0.4, 1.5 ]),
            w2 = new Float32Array([ -0.7, 2.9, 3.25 ]),
            ray = Ray.fromValues(0.9, 0.6, -4, 0.05, -0.02, 1);
        assert.equal(Ray.intersectTriangle(hit, ray, w0, w1, w2), true);
        for (let c = 0; c < 3; c++)
        {
            closeTo(w0[c] + hit[7] * (w1[c] - w0[c]) + hit[8] * (w2[c] - w0[c]), hit[c], 1e-5, `[${c}]`);
            closeTo(ray[c] + hit[6] * ray[c + 3], hit[c], 1e-12, `[${c}]`);
        }
        // a unit normal, square to both edges, to the float32 it is held in
        closeTo(Math.hypot(hit[3], hit[4], hit[5]), 1, 1e-6);
        closeTo(hit[3] * (w1[0] - w0[0]) + hit[4] * (w1[1] - w0[1]) + hit[5] * (w1[2] - w0[2]), 0, 1e-6);
        closeTo(hit[3] * (w2[0] - w0[0]) + hit[4] * (w2[1] - w0[1]) + hit[5] * (w2[2] - w0[2]), 0, 1e-6);
        for (let c = 3; c < 6; c++) assert.equal(hit[c], Math.fround(hit[c]), `[${c}]`);
    });

    it("triangle: misses outside it, behind the ray, parallel, and for degenerate inputs", () =>
    {
        const
            v0 = new Float32Array([ 0, 0, 0 ]),
            v1 = new Float32Array([ 4, 0, 0 ]),
            v2 = new Float32Array([ 0, 4, 0 ]);
        const hit = untouched();
        const misses = [
            Ray.fromValues(-1, 1, 5, 0, 0, -1), // outside u
            Ray.fromValues(3, 3, 5, 0, 0, -1),  // outside u + v
            Ray.fromValues(1, 2, 5, 0, 0, 1),   // the triangle is behind
            Ray.fromValues(1, 2, 5, 1, 0, 0),   // parallel
            Ray.fromValues(1, 2, 5, 0, 0, 0),   // no direction
        ];
        for (let i = 0; i < misses.length; i++)
        {
            assert.equal(Ray.intersectTriangle(hit, misses[i], v0, v1, v2), false, `ray ${i}`);
        }
        // a triangle with no area
        assert.equal(Ray.intersectTriangle(hit, Ray.fromValues(1, 0, 5, 0, 0, -1), v0, v1, new Float32Array([ 8, 0, 0 ])), false);
        assert.deepEqual(Array.from(hit), UNTOUCHED);
    });
});

describe("Ray.transform direction", () =>
{
    it("is rounded to float32, as Carbon's Vector3 holds it, whatever the ray's array type", () =>
    {
        const m = new Float32Array([ 0.3, 2, -1, 0, 4, 0.7, 6, 0, -2, 1, 0.9, 0, 5, -6, 7, 1 ]);
        const ray = new Float64Array([ 1, 2, 3, 0.1, 0.7, -0.4 ]);
        const out = Ray.transform(new Float64Array(6), ray, m);
        const x = Math.fround(0.1), y = Math.fround(0.7), z = Math.fround(-0.4);
        assert.deepEqual(Array.from(out.subarray(3)), [
            Math.fround(x * m[0] + y * m[4] + z * m[8]),
            Math.fround(x * m[1] + y * m[5] + z * m[9]),
            Math.fround(x * m[2] + y * m[6] + z * m[10])
        ]);
    });
});
