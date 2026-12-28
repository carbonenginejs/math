import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { AxisAlignedEllipsoid } from "../src/AxisAlignedEllipsoid.js";
import { axisAlignedEllipsoidFloat32 } from "../src/float32/axisAlignedEllipsoidFloat32.js";

function closeTo(expected, actual, tolerance, message)
{
    assert.ok(Math.abs(expected - actual) <= tolerance, `${message || ""} expected ${expected} got ${actual}`);
}

const SQRT3 = Math.sqrt(3);

// Contract tests for the literal AxisAlignedEllipsoid port (Carbon ships no ellipsoid gtest)
// Storage layout: [radiiX, radiiY, radiiZ, centerX, centerY, centerZ]
describe("AxisAlignedEllipsoid", () =>
{

    it("default ellipsoid is all zeros and uninitialized", () =>
    {
        const e = AxisAlignedEllipsoid.create();
        assert.deepEqual(Array.from(e), [0, 0, 0, 0, 0, 0]);
        assert.equal(AxisAlignedEllipsoid.isInitialized(e), false);
        assert.equal(AxisAlignedEllipsoid.isInitialized(
            AxisAlignedEllipsoid.fromCenterRadii([0, 0, 0], [1, 1, 1])), true);
    });

    it("fromCenterRadii stores radii first, center second (Carbon member order)", () =>
    {
        const e = AxisAlignedEllipsoid.fromCenterRadii([10, 20, 30], [1, 2, 3]);
        assert.deepEqual(Array.from(e), [1, 2, 3, 10, 20, 30]);
    });

    it("fromBox outer (inner=false): the box is the minimum box fitting the ellipsoid", () =>
    {
        const box = new Float32Array([-1, -2, -3, 1, 2, 3]);
        const e = AxisAlignedEllipsoid.fromBox(AxisAlignedEllipsoid.create(), box, false);
        assert.deepEqual(Array.from(e), [1, 2, 3, 0, 0, 0]);

        // face centers lie on the surface (inside via <=); corners lie outside
        assert.equal(AxisAlignedEllipsoid.isPointInside(e, new Float32Array([1, 0, 0])), true);
        assert.equal(AxisAlignedEllipsoid.isPointInside(e, new Float32Array([0, 2, 0])), true);
        assert.equal(AxisAlignedEllipsoid.isPointInside(e, new Float32Array([1, 2, 3])), false);
    });

    it("fromBox inner (inner=true): radii scale by sqrt(3) so the box corners land on the surface", () =>
    {
        const box = new Float32Array([-1, -1, -1, 1, 1, 1]);
        const e = AxisAlignedEllipsoid.fromBox(AxisAlignedEllipsoid.create(), box, true);
        closeTo(SQRT3, e[0], 1e-6);
        closeTo(SQRT3, e[1], 1e-6);
        closeTo(SQRT3, e[2], 1e-6);

        // corner (1,1,1) lies exactly on the surface; f32 rounding of sqrt(3) makes the
        // boundary itself unstable, so assert just inside it
        assert.equal(AxisAlignedEllipsoid.isPointInside(e, new Float32Array([0.999, 0.999, 0.999])), true);
        // the whole box is inside; a point just past the corner is not
        assert.equal(AxisAlignedEllipsoid.isPointInside(e, new Float32Array([1.01, 1.01, 1.01])), false);
        // the outer ellipsoid of the same box does NOT contain the inner's surface corner
        const outer = AxisAlignedEllipsoid.fromBox(AxisAlignedEllipsoid.create(), box, false);
        assert.equal(AxisAlignedEllipsoid.isPointInside(outer, new Float32Array([1, 1, 1])), false);
    });

    it("includePoint: inside is a no-op, outside rebuilds via the inscribed box, then idempotent", () =>
    {
        const box = new Float32Array([-1, -1, -1, 1, 1, 1]);
        const e = AxisAlignedEllipsoid.fromBox(AxisAlignedEllipsoid.create(), box, true);
        const before = Array.from(e);
        AxisAlignedEllipsoid.includePoint(e, new Float32Array([0.5, 0, 0]));
        assert.deepEqual(Array.from(e), before);

        // include (5,0,0): inscribed box [-1..1] grows to x [-1..5];
        // radii = (3*sqrt3, sqrt3, sqrt3), center (2,0,0)  // AxisAlignedEllipsoid_inline.h:59
        AxisAlignedEllipsoid.includePoint(e, new Float32Array([5, 0, 0]));
        closeTo(3 * SQRT3, e[0], 1e-5);
        closeTo(SQRT3, e[1], 1e-5);
        closeTo(SQRT3, e[2], 1e-5);
        closeTo(2, e[3], 1e-5);
        closeTo(0, e[4], 1e-5);
        closeTo(0, e[5], 1e-5);

        // the point is now inside, so a second include is a no-op
        const after = Array.from(e);
        AxisAlignedEllipsoid.includePoint(e, new Float32Array([5, 0, 0]));
        assert.deepEqual(Array.from(e), after);
    });

    it("includeBox: contained box is a no-op, larger box rebuilds radii/center", () =>
    {
        const e = AxisAlignedEllipsoid.fromCenterRadii([0, 0, 0], [SQRT3, SQRT3, SQRT3]);
        const before = Array.from(e);
        AxisAlignedEllipsoid.includeBox(e, new Float32Array([-0.5, -0.5, -0.5, 0.5, 0.5, 0.5]));
        assert.deepEqual(Array.from(e), before);

        // inscribed box is [-1..1]; including [-1..3] on x gives box x [-1..3]
        AxisAlignedEllipsoid.includeBox(e, new Float32Array([-1, -1, -1, 3, 1, 1]));
        closeTo(2 * SQRT3, e[0], 1e-5);
        closeTo(SQRT3, e[1], 1e-5);
        closeTo(SQRT3, e[2], 1e-5);
        closeTo(1, e[3], 1e-5);
        closeTo(0, e[4], 1e-5);
        closeTo(0, e[5], 1e-5);
    });

    it("includeBox shrinks the inner box about the ellipsoid's centre, not the origin (CE-371)", () =>
    {
        const kernels = [AxisAlignedEllipsoid.includeBox, axisAlignedEllipsoidFloat32.includeBox];
        for (const includeBox of kernels)
        {
            // centre (10,0,0): the inner box is x [9..11]; taking in x up to 13 gives x [9..13].
            // Carbon's origin scale gives the inner box x [5.196..6.928] and so x [5.196..13]
            // (AxisAlignedEllipsoid_inline.h:84-86).
            const e = AxisAlignedEllipsoid.fromCenterRadii([10, 0, 0], [SQRT3, SQRT3, SQRT3]);
            assert.equal(includeBox(e, new Float32Array([10, -1, -1, 13, 1, 1])), e);
            closeTo(2 * SQRT3, e[0], 1e-5);
            closeTo(SQRT3, e[1], 1e-5);
            closeTo(SQRT3, e[2], 1e-5);
            closeTo(11, e[3], 1e-5);
            closeTo(0, e[4], 1e-5);
            closeTo(0, e[5], 1e-5);

            // a box already inside leaves an off-centre ellipsoid alone
            const before = Array.from(e);
            includeBox(e, new Float32Array([10.5, -0.5, -0.5, 11.5, 0.5, 0.5]));
            assert.deepEqual(Array.from(e), before);

            // a box that only pokes out on y keeps the centre's x and z: no drift toward the origin
            const d = AxisAlignedEllipsoid.fromCenterRadii([10, 20, 30], [SQRT3, SQRT3, SQRT3]);
            includeBox(d, new Float32Array([9.5, 19, 29.5, 10.5, 23, 30.5]));
            closeTo(10, d[3], 1e-5);
            closeTo(21, d[4], 1e-5);
            closeTo(30, d[5], 1e-5);
            closeTo(SQRT3, d[0], 1e-5);
            closeTo(2 * SQRT3, d[1], 1e-5);
            closeTo(SQRT3, d[2], 1e-5);
        }
    });

    it("includePoint shrinks the inner box about the ellipsoid's centre, not the origin (CE-371)", () =>
    {
        const kernels = [AxisAlignedEllipsoid.includePoint, axisAlignedEllipsoidFloat32.includePoint];
        for (const includePoint of kernels)
        {
            // centre (10,20,30): the inner box is [9..11], [19..21], [29..31]; the point (13,20,30) gives x [9..13].
            // Carbon's origin scale gives the inner box x [5.196..6.928] and so x [5.196..13]
            // (AxisAlignedEllipsoid_inline.h:66-67).
            const e = AxisAlignedEllipsoid.fromCenterRadii([10, 20, 30], [SQRT3, SQRT3, SQRT3]);
            assert.equal(includePoint(e, new Float32Array([13, 20, 30])), e);
            closeTo(2 * SQRT3, e[0], 1e-5);
            closeTo(SQRT3, e[1], 1e-5);
            closeTo(SQRT3, e[2], 1e-5);
            closeTo(11, e[3], 1e-5);
            closeTo(20, e[4], 1e-5);
            closeTo(30, e[5], 1e-5);

            // a point already inside leaves an off-centre ellipsoid alone
            const before = Array.from(e);
            includePoint(e, new Float32Array([11, 20.5, 30]));
            assert.deepEqual(Array.from(e), before);
        }
    });

    it("includeSphere on an off-centre ellipsoid takes the same fixed path", () =>
    {
        const e = AxisAlignedEllipsoid.fromCenterRadii([10, 0, 0], [SQRT3, SQRT3, SQRT3]);
        // sphere centre (12,0,0) radius 1 -> box x [11..13], inner box x [9..11] -> x [9..13]
        AxisAlignedEllipsoid.includeSphere(e, new Float32Array([12, 0, 0, 1]));
        closeTo(2 * SQRT3, e[0], 1e-5);
        closeTo(11, e[3], 1e-5);
    });

    it("includeSphere routes through the sphere's bounding box", () =>
    {
        const e = AxisAlignedEllipsoid.fromCenterRadii([0, 0, 0], [SQRT3, SQRT3, SQRT3]);
        const e2 = AxisAlignedEllipsoid.fromCenterRadii([0, 0, 0], [SQRT3, SQRT3, SQRT3]);
        // sphere center (1,0,0) radius 2 -> box [-1,-2,-2, 3,2,2]
        AxisAlignedEllipsoid.includeSphere(e, new Float32Array([1, 0, 0, 2]));
        AxisAlignedEllipsoid.includeBox(e2, new Float32Array([-1, -2, -2, 3, 2, 2]));
        assert.deepEqual(Array.from(e), Array.from(e2));
    });

    it("offset moves the center only; scale variants touch radii only and skip uninitialized", () =>
    {
        const e = AxisAlignedEllipsoid.fromCenterRadii([1, 2, 3], [4, 5, 6]);
        AxisAlignedEllipsoid.offset(e, new Float32Array([1, 1, 1]));
        assert.deepEqual(Array.from(e), [4, 5, 6, 2, 3, 4]);

        AxisAlignedEllipsoid.scaleScalar(e, 2);
        assert.deepEqual(Array.from(e), [8, 10, 12, 2, 3, 4]);
        AxisAlignedEllipsoid.scaleVector(e, new Float32Array([0.5, 1, 2]));
        assert.deepEqual(Array.from(e), [4, 10, 24, 2, 3, 4]);

        const u = AxisAlignedEllipsoid.create();
        AxisAlignedEllipsoid.scaleScalar(u, 2);
        AxisAlignedEllipsoid.scaleVector(u, new Float32Array([2, 2, 2]));
        assert.equal(AxisAlignedEllipsoid.isInitialized(u), false);
    });

});
