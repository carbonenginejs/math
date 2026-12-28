import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AxisAlignedBox } from "../src/AxisAlignedBox.js";

function closeTo(expected, actual, tolerance, message)
{
    assert.ok(Math.abs(expected - actual) <= tolerance, `${message || ""} expected ${expected} got ${actual}`);
}

const FLT_MAX = 3.4028234663852886e38;

// Independent row-vector TransformCoord (Carbon Matrix_inline.h:560) for the re-bound oracle
function transformCoordRef(v, m)
{
    const norm = m[3] * v[0] + m[7] * v[1] + m[11] * v[2] + m[15];
    return [
        (v[0] * m[0] + v[1] * m[4] + v[2] * m[8] + m[12]) / norm,
        (v[0] * m[1] + v[1] * m[5] + v[2] * m[9] + m[13]) / norm,
        (v[0] * m[2] + v[1] * m[6] + v[2] * m[10] + m[14]) / norm,
    ];
}

// Contract tests for the literal AxisAlignedBox port (Carbon ships no AxisAlignedBox gtest)
describe("AxisAlignedBox", () =>
{

    it("default box is uninitialized (min FLT_MAX, max -FLT_MAX)", () =>
    {
        const b = AxisAlignedBox.create();
        assert.equal(b[0], FLT_MAX);
        assert.equal(b[3], -FLT_MAX);
        assert.equal(AxisAlignedBox.isInitialized(b), false);
        assert.equal(AxisAlignedBox.isInitialized(AxisAlignedBox.fromMinMax([0, 0, 0], [1, 1, 1])), true);
    });

    it("fromSphere / fromVector4Sphere: center +- radius", () =>
    {
        const b = AxisAlignedBox.fromSphere(AxisAlignedBox.create(), new Float32Array([1, 2, 3, 4]));
        assert.deepEqual(Array.from(b), [-3, -2, -1, 5, 6, 7]);
        const b2 = AxisAlignedBox.fromVector4Sphere(AxisAlignedBox.create(), new Float32Array([1, 2, 3, 4]));
        assert.deepEqual(Array.from(b2), [-3, -2, -1, 5, 6, 7]);
    });

    it("fromEllipsoid: center +- radii with the [radii, center] layout", () =>
    {
        // ellipsoid radii (1,2,3) center (10,20,30)
        const e = new Float32Array([1, 2, 3, 10, 20, 30]);
        const b = AxisAlignedBox.fromEllipsoid(AxisAlignedBox.create(), e);
        assert.deepEqual(Array.from(b), [9, 18, 27, 11, 22, 33]);
    });

    it("size, center, includePoint, includeBox, includeSphere", () =>
    {
        const b = AxisAlignedBox.create();
        AxisAlignedBox.includePoint(b, new Float32Array([1, 2, 3]));
        AxisAlignedBox.includePoint(b, new Float32Array([-1, 0, 5]));
        assert.deepEqual(Array.from(b), [-1, 0, 3, 1, 2, 5]);

        const size = AxisAlignedBox.getSize(new Float32Array(3), b);
        assert.deepEqual(Array.from(size), [2, 2, 2]);
        const center = AxisAlignedBox.getCenter(new Float32Array(3), b);
        assert.deepEqual(Array.from(center), [0, 1, 4]);

        AxisAlignedBox.includeBox(b, AxisAlignedBox.fromMinMax([-5, 0, 0], [0, 0, 9]));
        assert.deepEqual(Array.from(b), [-5, 0, 0, 1, 2, 9]);

        AxisAlignedBox.includeSphere(b, new Float32Array([0, 0, 0, 10]));
        assert.deepEqual(Array.from(b), [-10, -10, -10, 10, 10, 10]);
    });

    it("isPointInside is inclusive on the bounds", () =>
    {
        const b = AxisAlignedBox.fromMinMax([0, 0, 0], [1, 1, 1]);
        assert.equal(AxisAlignedBox.isPointInside(b, new Float32Array([0.5, 0.5, 0.5])), true);
        assert.equal(AxisAlignedBox.isPointInside(b, new Float32Array([1, 1, 1])), true);
        assert.equal(AxisAlignedBox.isPointInside(b, new Float32Array([1.001, 0.5, 0.5])), false);
        assert.equal(AxisAlignedBox.isPointInside(b, new Float32Array([0.5, -0.001, 0.5])), false);
    });

    it("offset, grow, scale (grow/scale are no-ops on an uninitialized box)", () =>
    {
        const b = AxisAlignedBox.fromMinMax([0, 0, 0], [1, 1, 1]);
        AxisAlignedBox.offset(b, new Float32Array([1, 2, 3]));
        assert.deepEqual(Array.from(b), [1, 2, 3, 2, 3, 4]);
        AxisAlignedBox.growScalar(b, 1);
        assert.deepEqual(Array.from(b), [0, 1, 2, 3, 4, 5]);
        AxisAlignedBox.growVector(b, new Float32Array([1, 0, 0]));
        assert.deepEqual(Array.from(b), [-1, 1, 2, 4, 4, 5]);
        AxisAlignedBox.scale(b, 2);
        assert.deepEqual(Array.from(b), [-2, 2, 4, 8, 8, 10]);

        const u = AxisAlignedBox.create();
        AxisAlignedBox.growScalar(u, 1);
        AxisAlignedBox.growVector(u, new Float32Array([1, 1, 1]));
        AxisAlignedBox.scale(u, 2);
        assert.equal(AxisAlignedBox.isInitialized(u), false);
    });

    it("getVertices writes the 8 corners in Carbon's enumeration order", () =>
    {
        const b = AxisAlignedBox.fromMinMax([0, 1, 2], [3, 4, 5]);
        const v = AxisAlignedBox.getVertices(new Float32Array(24), b);
        // AxisAlignedBox_inline.h:164 order
        assert.deepEqual(Array.from(v), [
            0, 1, 2,
            0, 1, 5,
            0, 4, 2,
            0, 4, 5,
            3, 1, 2,
            3, 1, 5,
            3, 4, 2,
            3, 4, 5,
        ]);
    });

    it("transform agrees with transforming all 8 vertices and re-bounding", () =>
    {
        // rotation about z + non-uniform scale (2,3,4) + translation (5,6,7), Carbon row-major rows
        const t = 0.7;
        const c = Math.cos(t), s = Math.sin(t);
        const m = new Float32Array([
            2 * c, 2 * s, 0, 0,
            -3 * s, 3 * c, 0, 0,
            0, 0, 4, 0,
            5, 6, 7, 1,
        ]);
        const box = AxisAlignedBox.fromMinMax([-1, 0.5, 2], [2, 3, 6]);

        // oracle: re-bound the 8 transformed corners independently
        const corners = AxisAlignedBox.getVertices(new Float32Array(24), box);
        const min = [Infinity, Infinity, Infinity];
        const max = [-Infinity, -Infinity, -Infinity];
        for (let i = 0; i < 8; ++i)
        {
            const p = transformCoordRef(corners.subarray(i * 3, i * 3 + 3), m);
            for (let k = 0; k < 3; ++k)
            {
                if (p[k] < min[k]) min[k] = p[k];
                if (p[k] > max[k]) max[k] = p[k];
            }
        }

        const out = AxisAlignedBox.transform(AxisAlignedBox.create(), box, m);
        for (let k = 0; k < 3; ++k)
        {
            closeTo(min[k], out[k], 1e-4, `min[${k}]`);
            closeTo(max[k], out[3 + k], 1e-4, `max[${k}]`);
        }

        // aliasing: out === box gives the same result
        AxisAlignedBox.transform(box, box, m);
        assert.deepEqual(Array.from(box), Array.from(out));

        // uninitialized boxes pass through untouched
        const u = AxisAlignedBox.create();
        AxisAlignedBox.transform(u, u, m);
        assert.equal(AxisAlignedBox.isInitialized(u), false);
    });

    it("intersectsRay: hit through the box, the entry point at the ray parameter", () =>
    {
        const box = AxisAlignedBox.fromMinMax([1, 1, 1], [2, 2, 2]);
        const ray = new Float32Array([0, 0, 0, 1, 1, 1]);
        const out = new Float32Array(3);
        assert.equal(AxisAlignedBox.intersectsRay(out, box, ray), true);
        // each axis by its own inverse component: minT = 1, so the entry point is the box's near corner
        assert.deepEqual(Array.from(out), [1, 1, 1]);
    });

    it("intersectsRay: miss when the slab intervals do not overlap", () =>
    {
        const box = AxisAlignedBox.fromMinMax([1, 1, 5], [2, 2, 6]);
        const ray = new Float32Array([0, 0, 0, 1, 1, 1]);
        const out = new Float32Array(3);
        // minT = 5 > maxT = 2
        assert.equal(AxisAlignedBox.intersectsRay(out, box, ray), false);
    });

    it("intersectsRay: origin inside the box hits with negative minT", () =>
    {
        const box = AxisAlignedBox.fromMinMax([1, 1, 1], [2, 2, 2]);
        const ray = new Float32Array([1.5, 1.5, 1.5, 1, 1, 1]);
        const out = new Float32Array(3);
        assert.equal(AxisAlignedBox.intersectsRay(out, box, ray), true);
        // minT = -0.5: the reported point is BEHIND the origin, as Carbon computes it
        assert.deepEqual(Array.from(out), [1, 1, 1]);
    });

    it("intersectsRay: an axis-parallel ray straight through hits (Carbon known defect CE-479, fixed)", () =>
    {
        // Carbon scales every slab by the scalar 1/|direction| (AxisAlignedBox.cpp:49-51), so this hit computes
        // minT = 1 > maxT = 0.5 there and reports false.
        const box = AxisAlignedBox.fromMinMax([1, 1, 1], [2, 2, 2]);
        const out = new Float32Array(3);
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([0, 1.5, 1.5, 1, 0, 0])), true);
        assert.deepEqual(Array.from(out), [1, 1.5, 1.5]);

        // the direction's length does not move the entry point
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([0, 1.5, 1.5, 4, 0, 0])), true);
        assert.deepEqual(Array.from(out), [1, 1.5, 1.5]);
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([4, 1.5, 1.5, -0.5, 0, 0])), true);
        assert.deepEqual(Array.from(out), [2, 1.5, 1.5]);

        // an axis-parallel ray beside the box misses
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([0, 3, 1.5, 1, 0, 0])), false);

        // an oblique ray that Carbon's scalar scaling rejects: it enters at t = 1 and leaves at t = 1.1
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([-9, 1.25, 1.5, 10, 0.25, 0])), true);
        assert.deepEqual(Array.from(out), [1, 1.5, 1.5]);
    });

    it("intersectsRay: a box wholly behind the ray misses (Carbon known defect CE-479, fixed)", () =>
    {
        // Carbon returns minT < maxT alone (AxisAlignedBox.cpp:60), true here with minT = -4 and maxT = -3
        const box = AxisAlignedBox.fromMinMax([1, 1, 1], [2, 2, 2]);
        const out = new Float32Array(3);
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([5, 1.5, 1.5, 1, 0, 0])), false);
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([3, 3, 3, 1, 1, 1])), false);
        // pointing back at it hits
        assert.equal(AxisAlignedBox.intersectsRay(out, box, new Float32Array([3, 3, 3, -1, -1, -1])), true);
        assert.deepEqual(Array.from(out), [2, 2, 2]);
    });

    it("intersectsRay: degenerate point box and uninitialized box", () =>
    {
        const point = AxisAlignedBox.fromMinMax([3, 3, 3], [3, 3, 3]);
        const ray = new Float32Array([0, 0, 0, 1, 0, 0]);
        const out = new Float32Array(3);
        // Carbon compares against 1e10 (AxisAlignedBox.cpp:46), so any direction "hits"
        assert.equal(AxisAlignedBox.intersectsRay(out, point, ray), true);
        assert.deepEqual(Array.from(out), [3, 3, 3]);

        const u = AxisAlignedBox.create();
        const before = Array.from(out);
        assert.equal(AxisAlignedBox.intersectsRay(out, u, ray), false);
        assert.deepEqual(Array.from(out), before); // no write on the uninitialized path
    });

    it("the float32 kernel's intersectsRay carries the same fix", async () =>
    {
        const { axisAlignedBoxFloat32 } = await import("../src/float32/axisAlignedBoxFloat32.js");
        const box = AxisAlignedBox.fromMinMax([1, 1, 1], [2, 2, 2]);
        const out = new Float32Array(3), expected = new Float32Array(3);
        const rays = [
            [0, 0, 0, 1, 1, 1],
            [0, 1.5, 1.5, 1, 0, 0],
            [0, 1.5, 1.5, 4, 0, 0],
            [0, 3, 1.5, 1, 0, 0],
            [5, 1.5, 1.5, 1, 0, 0],
            [1.5, 1.5, 1.5, 1, 1, 1],
            [-9, 1.25, 1.5, 10, 0.25, 0],
            [0.3, -0.7, 0.1, 0.4, 0.9, 0.5],
        ];
        for (let i = 0; i < rays.length; i++)
        {
            const ray = new Float32Array(rays[i]);
            const hit = AxisAlignedBox.intersectsRay(expected, box, ray);
            assert.equal(axisAlignedBoxFloat32.intersectsRay(out, box, ray), hit, `ray ${i}`);
            if (hit)
            {
                for (let c = 0; c < 3; c++) closeTo(expected[c], out[c], 1e-6, `ray ${i} [${c}]`);
            }
        }
        const point = AxisAlignedBox.fromMinMax([3, 3, 3], [3, 3, 3]);
        assert.equal(axisAlignedBoxFloat32.intersectsRay(out, point, new Float32Array(rays[0])), true);
        assert.deepEqual(Array.from(out), [3, 3, 3]);
    });

    it("intersectsBox: overlapping and touching boxes intersect (Carbon known defect CE-478, fixed)", () =>
    {
        const a = AxisAlignedBox.fromMinMax([0, 0, 0], [2, 2, 2]);
        const b = AxisAlignedBox.fromMinMax([1, 1, 1], [3, 3, 3]);
        const far = AxisAlignedBox.fromMinMax([5, 5, 5], [6, 6, 6]);

        // Carbon's inverted comparisons (AxisAlignedBox_inline.h:122-126) report false for the first of these
        assert.equal(AxisAlignedBox.intersectsBox(a, b), true);
        assert.equal(AxisAlignedBox.intersectsBox(b, a), true);
        assert.equal(AxisAlignedBox.intersectsBox(a, far), false);
        assert.equal(AxisAlignedBox.intersectsBox(far, a), false);

        // one box inside the other, and a box with itself
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([0.5, 0.5, 0.5], [1, 1, 1])), true);
        assert.equal(AxisAlignedBox.intersectsBox(a, a), true);

        // touching on a face, an edge and a corner
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([2, 0, 0], [3, 2, 2])), true);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([2, 2, 0], [3, 3, 2])), true);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([2, 2, 2], [3, 3, 3])), true);

        // apart on one axis only, each axis and each side
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([2.5, 0, 0], [3, 2, 2])), false);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([0, 2.5, 0], [2, 3, 2])), false);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([0, 0, 2.5], [2, 2, 3])), false);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([-3, 0, 0], [-0.5, 2, 2])), false);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([0, -3, 0], [2, -0.5, 2])), false);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.fromMinMax([0, 0, -3], [2, 2, -0.5])), false);

        // an uninitialized box intersects nothing, where Carbon's expression is true for it
        assert.equal(AxisAlignedBox.intersectsBox(AxisAlignedBox.create(), a), false);
        assert.equal(AxisAlignedBox.intersectsBox(a, AxisAlignedBox.create()), false);
    });

    it("intersection: the overlap of two boxes, the default box when they are apart", () =>
    {
        const a = AxisAlignedBox.fromMinMax([0, 0, 0], [2, 2, 2]);
        const b = AxisAlignedBox.fromMinMax([1, 1, 1], [3, 3, 3]);
        const far = AxisAlignedBox.fromMinMax([5, 5, 5], [6, 6, 6]);

        // Carbon gives the default box here, through its intersectsBox (CE-478)
        const out = AxisAlignedBox.intersection(AxisAlignedBox.create(), a, b);
        assert.deepEqual(Array.from(out), [1, 1, 1, 2, 2, 2]);

        // touching boxes share a face
        AxisAlignedBox.intersection(out, a, AxisAlignedBox.fromMinMax([2, 0, 0], [3, 2, 2]));
        assert.deepEqual(Array.from(out), [2, 0, 0, 2, 2, 2]);

        // out may be an input
        const c = AxisAlignedBox.clone(a);
        AxisAlignedBox.intersection(c, c, b);
        assert.deepEqual(Array.from(c), [1, 1, 1, 2, 2, 2]);

        AxisAlignedBox.intersection(out, a, far);
        assert.equal(AxisAlignedBox.isInitialized(out), false);
        assert.deepEqual(Array.from(out), [FLT_MAX, FLT_MAX, FLT_MAX, -FLT_MAX, -FLT_MAX, -FLT_MAX]);
    });

    it("fromValues, clone, copy, set and setMinMax carry the six floats", () =>
    {
        const a = AxisAlignedBox.fromValues(-1, -2, -3, 4, 5, 6);
        assert.ok(a instanceof Float32Array);
        assert.deepEqual(Array.from(a), [-1, -2, -3, 4, 5, 6]);

        const cloned = AxisAlignedBox.clone(a);
        assert.notEqual(cloned, a);
        assert.deepEqual(Array.from(cloned), [-1, -2, -3, 4, 5, 6]);

        const out = AxisAlignedBox.create();
        assert.equal(AxisAlignedBox.copy(out, a), out);
        assert.ok(AxisAlignedBox.exactEquals(out, a));
        assert.equal(AxisAlignedBox.copy(a, a), a);
        assert.deepEqual(Array.from(a), [-1, -2, -3, 4, 5, 6]);

        assert.equal(AxisAlignedBox.set(out, 1, 2, 3, 7, 8, 9), out);
        assert.deepEqual(Array.from(out), [1, 2, 3, 7, 8, 9]);

        assert.equal(AxisAlignedBox.setMinMax(out, [0, -1, -2], [3, 4, 5]), out);
        assert.ok(AxisAlignedBox.exactEquals(out, AxisAlignedBox.fromMinMax([0, -1, -2], [3, 4, 5])));

        // any typed array
        const doubles = AxisAlignedBox.set(new Float64Array(6), 0.1, 0.2, 0.3, 0.4, 0.5, 0.6);
        assert.deepEqual(Array.from(doubles), [0.1, 0.2, 0.3, 0.4, 0.5, 0.6]);
    });

    it("empty resets a box to the default box", () =>
    {
        const b = AxisAlignedBox.fromValues(0, 0, 0, 1, 1, 1);
        assert.equal(AxisAlignedBox.empty(b), b);
        assert.ok(AxisAlignedBox.exactEquals(b, AxisAlignedBox.create()));
        assert.equal(AxisAlignedBox.isInitialized(b), false);
        // and includePoint then starts from the point, as on a new box
        AxisAlignedBox.includePoint(b, [2, 3, 4]);
        assert.deepEqual(Array.from(b), [2, 3, 4, 2, 3, 4]);
    });

    it("fromCenterRadius equals fromSphere of the packed sphere", () =>
    {
        const center = new Float32Array([1.5, -2.25, 3.125]);
        const radius = 0.7;
        const expected = AxisAlignedBox.fromSphere(AxisAlignedBox.create(), new Float32Array([1.5, -2.25, 3.125, radius]));
        const out = AxisAlignedBox.fromCenterRadius(AxisAlignedBox.create(), center, Math.fround(radius));
        assert.ok(AxisAlignedBox.exactEquals(out, expected));

        // out's storage may be the centre's
        const shared = new Float32Array([1.5, -2.25, 3.125, 0, 0, 0]);
        AxisAlignedBox.fromCenterRadius(shared, shared, Math.fround(radius));
        assert.ok(AxisAlignedBox.exactEquals(shared, expected));
    });

    it("getMin, getMax, radius and closestPoint", () =>
    {
        const b = AxisAlignedBox.fromValues(-1, -2, -3, 4, 5, 6);
        const v = new Float32Array(3);
        assert.equal(AxisAlignedBox.getMin(v, b), v);
        assert.deepEqual(Array.from(v), [-1, -2, -3]);
        assert.deepEqual(Array.from(AxisAlignedBox.getMax(v, b)), [4, 5, 6]);

        // the radius of Carbon's Sphere( box ): Length( max - min ) * 0.5
        assert.equal(AxisAlignedBox.radius(b), Math.fround(Math.sqrt(25 + 49 + 81) * 0.5));

        assert.deepEqual(Array.from(AxisAlignedBox.closestPoint(v, b, [10, 0, -10])), [4, 0, -3]);
        assert.deepEqual(Array.from(AxisAlignedBox.closestPoint(v, b, [0, 1, 2])), [0, 1, 2]);
        const p = new Float32Array([-5, 9, 2]);
        assert.equal(AxisAlignedBox.closestPoint(p, b, p), p);
        assert.deepEqual(Array.from(p), [-1, 5, 2]);
    });

});
