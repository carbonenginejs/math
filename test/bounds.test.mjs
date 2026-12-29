import { describe, test } from "node:test";
import assert from "node:assert";
import { AxisAlignedBox, Float4x3, Matrix, Quaternion, boundingBox, boundingSphere } from "../src/index.js";

// Carbon has no tests for these helpers, so these check the identities they must satisfy
// and agreement with the library's independent ports (AxisAlignedBox) where one exists.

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
const v4 = (x, y, z, w) => new Float32Array([x, y, z, w]);
const rotation = () => Quaternion.normalize(new Float32Array(4), v4(0.2, -0.4, 0.3, 0.8));
const affine = () => Matrix.fromScalingRotationTranslation(new Float32Array(16), v3(2, 3, 4), rotation(), v3(5, -6, 7));

/** A deterministic LCG for repeatable random cases */
function lcg(seed)
{
    let state = seed >>> 0;
    return () => (state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296;
}

describe("matrixUtils", () =>
{
    test("Float4x3 round-trips an affine matrix; triMatrixCopyFrom3x4 keeps the fourth column", () =>
    {
        const m = affine();
        const f = Float4x3.fromMatrix(m);
        assert.deepStrictEqual(Float4x3.toMatrix(new Float32Array(16), f), m);
        const out = new Float32Array(16).fill(9);
        Matrix.copyFrom3x4(out, f);
        assert.deepStrictEqual([ out[3], out[7], out[11], out[15] ], [ 9, 9, 9, 9 ]);
        assert.strictEqual(out[12], m[12]);
        assert.deepStrictEqual(Matrix.copyFrom3x4Granny(new Float32Array(16), f), Matrix.copyFrom3x4(new Float32Array(16), f));
    });

    test("decomposeMirrorAware recomposes a mirrored matrix with a negative scale", () =>
    {
        const m = Matrix.fromScalingRotationTranslation(new Float32Array(16), v3(-2, 3, 4), rotation(), v3(5, -6, 7));
        assert.strictEqual(Matrix.isMirrored(m), true);
        const scale = v3(0, 0, 0), q = new Float32Array(4), t = v3(0, 0, 0);
        Matrix.decomposeMirrorAware(scale, q, t, m);
        assert.ok(scale[0] < 0);
        closeToArray(Matrix.fromScalingRotationTranslation(new Float32Array(16), scale, q, t), m, 1e-4);
    });

    test("deconstructProjectionMatrix recovers a right-handed perspective", () =>
    {
        const proj = Matrix.perspectiveZO(new Float32Array(16), 1.1, 1.6, 0.5, 900);
        const [ asp, fov, front, back ] = Matrix.deconstructProjection(new Float32Array(4), proj);
        closeTo(asp, 1.6);
        closeTo(fov, 1.1);
        closeTo(front, 0.5);
        closeTo(back, 900, 1e-3);
    });
});

describe("boundingBox", () =>
{
    test("initialize, update and isInside", () =>
    {
        const min = v3(0, 0, 0), max = v3(0, 0, 0);
        boundingBox.initialize(min, max);
        assert.strictEqual(boundingBox.isEmpty(min, max), true);
        boundingBox.updatePoint(min, max, v3(1, 2, 3));
        boundingBox.update(min, max, v3(-1, 0, 0), v3(0, 5, 0));
        boundingBox.updateSphere(min, max, v4(0, 0, 0, 0.5));
        assert.deepStrictEqual(Array.from(min), [ -1, -0.5, -0.5 ]);
        assert.deepStrictEqual(Array.from(max), [ 1, 5, 3 ]);
        assert.strictEqual(boundingBox.isInside(min, max, v3(1, 5, 3)), true);
        assert.strictEqual(boundingBox.isInside(min, max, v3(1.01, 5, 3)), false);
        assert.strictEqual(boundingBox.isInsideEpsilon(min, max, v3(1.01, 5, 3), 0.02), true);
        boundingBox.initializeSphere(v4(1, 2, 3, 2), min, max);
        assert.deepStrictEqual([ ...min, ...max ], [ -1, 0, 1, 3, 4, 5 ]);
    });

    test("boundingBoxTransform agrees with AxisAlignedBox.transform", () =>
    {
        const m = affine();
        const min = v3(-1, -2, 0.5), max = v3(3, 1, 2);
        const expected = AxisAlignedBox.transform(new Float32Array(6), new Float32Array([ ...min, ...max ]), m);
        boundingBox.transform(min, max, m);
        closeToArray([ ...min, ...max ], expected, 1e-6);
    });

    test("ray against a box: hit, miss, and the degenerate-box quirk", () =>
    {
        const hit = v3(0, 0, 0);
        assert.strictEqual(boundingBox.intersectRay(v3(-1, -1, -1), v3(1, 1, 1), v3(-5, 0.5, 0), v3(1, 0, 0), hit), true);
        assert.deepStrictEqual(Array.from(hit), [ -1, 0.5, 0 ]);
        assert.strictEqual(boundingBox.intersectRay(v3(-1, -1, -1), v3(1, 1, 1), v3(-5, 3, 0), v3(1, 0, 0), hit), false);
        // Carbon quirk: a point box reports a hit for a ray pointing straight away from it
        assert.strictEqual(boundingBox.intersectRay(v3(2, 2, 2), v3(2, 2, 2), v3(0, 0, 0), v3(-1, 0, 0), hit), true);
        assert.deepStrictEqual(Array.from(hit), [ 2, 2, 2 ]);
    });

    test("ray against a box wholly behind it reports a hit (Carbon known defect CE-511, reproduced)", () =>
    {
        // minT = -6 < maxT = -4 with no test of maxT against 0 (BoundingBox.cpp:317-318)
        const hit = v3(0, 0, 0);
        assert.strictEqual(boundingBox.intersectRay(v3(-1, -1, -1), v3(1, 1, 1), v3(5, 0.5, 0), v3(1, 0, 0), hit), true);
        assert.deepStrictEqual(Array.from(hit), [ -1, 0.5, 0 ]);
    });

    test("oriented boxes with identity orientations agree with the axis-aligned test", () =>
    {
        const random = lcg(7);
        const identity = v4(0, 0, 0, 1);
        for (let i = 0; i < 200; ++i)
        {
            const cA = v3(random() * 4 - 2, random() * 4 - 2, random() * 4 - 2), hA = v3(random() + 0.1, random() + 0.1, random() + 0.1);
            const cB = v3(random() * 4 - 2, random() * 4 - 2, random() * 4 - 2), hB = v3(random() + 0.1, random() + 0.1, random() + 0.1);
            const minA = v3(cA[0] - hA[0], cA[1] - hA[1], cA[2] - hA[2]), maxA = v3(cA[0] + hA[0], cA[1] + hA[1], cA[2] + hA[2]);
            const minB = v3(cB[0] - hB[0], cB[1] - hB[1], cB[2] - hB[2]), maxB = v3(cB[0] + hB[0], cB[1] + hB[1], cB[2] + hB[2]);
            assert.strictEqual(
                boundingBox.intersectOrientedBoxAxisAlignedBox(cA, hA, identity, minB, maxB),
                boundingBox.intersectAxisAlignedBox(minA, maxA, minB, maxB), `case ${i}`);
        }
    });

    test("a rotated oriented box separates only where its rotation says", () =>
    {
        // A unit cube turned 45 degrees about Z reaches sqrt(2) along X
        const q = Quaternion.setAxisAngle(new Float32Array(4), v3(0, 0, 1), Math.PI / 4);
        const extents = v3(1, 1, 1);
        assert.strictEqual(boundingBox.intersectOrientedBoxAxisAlignedBox(v3(0, 0, 0), extents, q, v3(1.3, -0.05, -0.05), v3(1.4, 0.05, 0.05)), true);
        assert.strictEqual(boundingBox.intersectOrientedBoxAxisAlignedBox(v3(0, 0, 0), extents, q, v3(1.3, 0.9, -0.05), v3(1.4, 1.0, 0.05)), false);
    });

    test("two oriented boxes that only an edge-cross axis separates do not intersect", () =>
    {
        // The six face axes overlap by 0.31 or more; an edge-cross axis separates the boxes by 1.05
        const qA = Quaternion.normalize(new Float32Array(4), v4(-0.6433, 0.6507, -0.2486, 0.3178));
        const qB = Quaternion.normalize(new Float32Array(4), v4(0.8159, -0.1197, 0.3115, -0.4723));
        const extentsA = v3(1.28, 2.19, 2.03), extentsB = v3(0.48, 0.5, 1.75), centerB = v3(-2.92, 2.05, 2.22);
        assert.strictEqual(boundingBox.intersectOrientedBoxOrientedBox(v3(0, 0, 0), extentsA, qA, centerB, extentsB, qB), false);
        // moved half way to A along the same line, the boxes overlap
        assert.strictEqual(boundingBox.intersectOrientedBoxOrientedBox(v3(0, 0, 0), extentsA, qA, v3(-1.46, 1.025, 1.11), extentsB, qB), true);
    });

    test("triangle tests: the quick test passes a triangle the full test rejects", () =>
    {
        const identity = Matrix.identity(new Float32Array(16));
        // On the plane x + y + z = 3.5, beyond the box corner (1, 1, 1), with no face separating it
        const a = v3(3.5, 0, 0), b = v3(0, 3.5, 0), c = v3(0, 0, 3.5);
        assert.strictEqual(boundingBox.intersectTriangleOrientedBox(new Float32Array([ ...a, ...b, ...c ]), identity), true);
        assert.strictEqual(boundingBox.intersectTriangleOrientedBoxVertices(a, b, c, identity), false);
        const inside = [ v3(-0.5, -0.5, 0), v3(0.5, -0.5, 0), v3(0, 0.5, 0) ];
        assert.strictEqual(boundingBox.intersectTriangleOrientedBoxVertices(...inside, identity), true);
        const far = [ v3(5, 5, 5), v3(6, 5, 5), v3(5, 6, 5) ];
        assert.strictEqual(boundingBox.intersectTriangleOrientedBoxVertices(...far, identity), false);
        assert.strictEqual(boundingBox.intersectTriangleAxisAlignedBox(...far, v3(-1, -1, -1), v3(1, 1, 1)), false);
        assert.strictEqual(boundingBox.intersectTriangleAxisAlignedBox(...inside, v3(-1, -1, -1), v3(1, 1, 1)), true);
    });

    test("closest point clamps into the box", () =>
    {
        assert.deepStrictEqual(Array.from(boundingBox.closestPoint(v3(0, 0, 0), v3(-1, -1, -1), v3(1, 1, 1), v3(3, 0.5, -4))), [ 1, 0.5, -1 ]);
    });

    test("item sets group bounds by bone and transform them by their bones", () =>
    {
        const item = (box, bone) => ({ GetBounds: () => new Float32Array(box), GetBoneIndex: () => bone });
        const items = [ item([ 0, 0, 0, 1, 1, 1 ], 2), item([ -1, -1, -1, 0, 0, 0 ], -1), item([ 1, 1, 1, 2, 2, 2 ], 2), item([ 5, 5, 5, 6, 6, 6 ], 0) ];
        const staticBounds = AxisAlignedBox.create(), boneBounds = [ [ 9, null ] ];
        boundingBox.createItemSetBoxes(staticBounds, boneBounds, true, items);
        assert.deepStrictEqual(Array.from(staticBounds), [ -1, -1, -1, 0, 0, 0 ]);
        assert.deepStrictEqual(boneBounds.map(([ bone, box ]) => [ bone, Array.from(box) ]), [ [ 0, [ 5, 5, 5, 6, 6, 6 ] ], [ 2, [ 0, 0, 0, 2, 2, 2 ] ] ]);

        // bone 0 translates by (10, 0, 0); bone 2 is past boneCount, so it is included untransformed
        const bones = Float4x3.fromMatrix(Matrix.fromTranslationValues(new Float32Array(16), 10, 0, 0));
        const aabb = boundingBox.getItemSetBox(new Float32Array(6), staticBounds, boneBounds, bones, 1);
        assert.deepStrictEqual(Array.from(aabb), [ -1, -1, -1, 16, 6, 6 ]);
    });
});

describe("boundingSphere", () =>
{
    test("update with a point and with a sphere contains both", () =>
    {
        const sphere = v4(0, 0, 0, 1);
        boundingSphere.updatePoint(v3(3, 0, 0), sphere);
        closeToArray(sphere, [ 1, 0, 0, 2 ]);
        assert.ok(boundingSphere.isInside(sphere, v3(3, 0, 0)));
        assert.ok(boundingSphere.isInside(sphere, v3(-1, 0, 0)));
        const result = v4(0, 0, 0, 1);
        boundingSphere.update(v4(4, 0, 0, 1), result);
        closeToArray(result, [ 2, 0, 0, 3 ]);
        boundingSphere.update(v4(0, 0, 0, 10), result);
        assert.deepStrictEqual(Array.from(result), [ 0, 0, 0, 10 ]);
    });

    test("setOrUpdate copies the sphere, or grows the result when update is true", () =>
    {
        const result = v4(0, 0, 0, 1);
        boundingSphere.setOrUpdate(v4(4, 0, 0, 1), result, true);
        const expected = v4(0, 0, 0, 1);
        boundingSphere.update(v4(4, 0, 0, 1), expected);
        assert.deepStrictEqual(Array.from(result), Array.from(expected));
        closeToArray(result, [ 2, 0, 0, 3 ]);
        boundingSphere.setOrUpdate(v4(4, 0, 0, 1), result, false);
        assert.deepStrictEqual(Array.from(result), [ 4, 0, 0, 1 ]);
    });

    test("transform moves the center and scales the radius by the largest axis", () =>
    {
        const sphere = v4(1, 0, 0, 2);
        boundingSphere.transform(affine(), sphere);
        closeTo(sphere[3], 8);
        const expected = Matrix.transformCoord(v3(0, 0, 0), v3(1, 0, 0), affine());
        closeToArray(sphere, expected);
    });

    test("fromBox, sphere-box intersection and point-in-ellipsoid", () =>
    {
        const sphere = v4(0, 0, 0, 0);
        boundingSphere.fromBox(sphere, v3(-1, -1, -1), v3(1, 1, 1));
        closeToArray(sphere, [ 0, 0, 0, Math.sqrt(3) ]);
        assert.strictEqual(boundingSphere.intersectAxisAlignedBox(v4(3, 0, 0, 2.01), v3(-1, -1, -1), v3(1, 1, 1)), true);
        assert.strictEqual(boundingSphere.intersectAxisAlignedBox(v4(3, 3, 0, 2), v3(-1, -1, -1), v3(1, 1, 1)), false);
        assert.strictEqual(boundingSphere.isPointInsideEllipsoid(v3(0, 0, 0), v3(2, 1, 1), v3(1.9, 0, 0)), true);
        assert.strictEqual(boundingSphere.isPointInsideEllipsoid(v3(0, 0, 0), v3(2, 1, 1), v3(0, 1.1, 0)), false);
    });

    test("ellipsoid rays: nearest non-negative t, and the closest-magnitude variant", () =>
    {
        const out = v3(0, 0, 0), t = new Float32Array(1);
        assert.strictEqual(boundingSphere.intersectEllipsoidRayDistance(out, t, v3(0, 0, 0), v3(2, 1, 1), v3(-5, 0, 0), v3(1, 0, 0)), true);
        closeToArray(out, [ -2, 0, 0 ]);
        closeTo(t[0], 3);
        // from inside, the forward root
        boundingSphere.intersectEllipsoidRay(out, v3(0, 0, 0), v3(2, 1, 1), v3(1, 0, 0), v3(1, 0, 0));
        closeToArray(out, [ 2, 0, 0 ]);
        // closest by magnitude, even behind the origin
        boundingSphere.intersectEllipsoidRayClosest(out, v3(0, 0, 0), v3(2, 1, 1), v3(-1.5, 0, 0), v3(1, 0, 0));
        closeToArray(out, [ -2, 0, 0 ]);
        assert.strictEqual(boundingSphere.intersectEllipsoidRay(out, v3(0, 0, 0), v3(1, 1, 1), v3(-5, 3, 0), v3(1, 0, 0)), false);
    });

    test("ellipsoid rays: an ellipsoid wholly behind the ray is a hit (Carbon known defect CE-510, reproduced)", () =>
    {
        // both roots are negative (-7 and -3); Carbon takes the far one untested (BoundingSphere.cpp:141-146)
        // and reports a hit at (2, 0, 0) with t = -3, which GetImpactPosition accepts
        const out = v3(7, 8, 9), t = new Float32Array([ 6 ]);
        const center = v3(0, 0, 0), radii = v3(2, 1, 1);
        assert.strictEqual(boundingSphere.intersectEllipsoidRayDistance(out, t, center, radii, v3(5, 0, 0), v3(1, 0, 0)), true);
        closeToArray(out, [ 2, 0, 0 ]);
        closeTo(t[0], -3);
        assert.strictEqual(boundingSphere.intersectEllipsoidRay(out, center, radii, v3(5, 0, 0), v3(1, 0, 0)), true);

        // pointing back at it hits the near side
        assert.strictEqual(boundingSphere.intersectEllipsoidRayDistance(out, t, center, radii, v3(5, 0, 0), v3(-1, 0, 0)), true);
        closeToArray(out, [ 2, 0, 0 ]);
        closeTo(t[0], 3);
        // starting on the surface and pointing away is a hit at t = 0
        assert.strictEqual(boundingSphere.intersectEllipsoidRayDistance(out, t, center, radii, v3(2, 0, 0), v3(1, 0, 0)), true);
        closeToArray(out, [ 2, 0, 0 ]);
        closeTo(Math.abs(t[0]), 0, 1e-6);
        // from inside, the exit, with t in units of the direction's length
        assert.strictEqual(boundingSphere.intersectEllipsoidRayDistance(out, t, center, radii, v3(1, 0, 0), v3(-2, 0, 0)), true);
        closeToArray(out, [ -2, 0, 0 ]);
        closeTo(t[0], 1.5);

        // the closest-magnitude variant tests the whole line and still reaches behind the origin
        assert.strictEqual(boundingSphere.intersectEllipsoidRayClosest(out, center, radii, v3(5, 0, 0), v3(1, 0, 0)), true);
        closeToArray(out, [ 2, 0, 0 ]);
    });

    test("fromPoints encloses every point, for 2, 3, 4 and many points", () =>
    {
        const random = lcg(11);
        for (const count of [ 2, 3, 4, 5, 12, 40 ])
        {
            const points = Array.from({ length: count }, () => v3(random() * 6 - 3, random() * 6 - 3, random() * 6 - 3));
            const sphere = v4(0, 0, 0, 0);
            boundingSphere.fromPoints(sphere, points.slice(), count);
            for (const p of points)
            {
                const d = Math.hypot(p[0] - sphere[0], p[1] - sphere[1], p[2] - sphere[2]);
                assert.ok(d <= sphere[3] + 1e-4, `count ${count}: ${d} > ${sphere[3]}`);
            }
        }
        // the six axis points of the unit sphere give the unit sphere
        const axes = [ v3(1, 0, 0), v3(-1, 0, 0), v3(0, 1, 0), v3(0, -1, 0), v3(0, 0, 1), v3(0, 0, -1) ];
        const sphere = new Float64Array(4);
        boundingSphere.fromPointsVector4d(sphere, axes, axes.length);
        closeToArray(sphere, [ 0, 0, 0, 1 ], 1e-3);
        const two = v4(0, 0, 0, 0);
        boundingSphere.fromTwoPoints(two, v3(0, 0, 0), v3(2, 0, 0));
        closeToArray(two, [ 1, 0, 0, 1.0001 ]);
    });
});


// Destiny's AABB (destiny/src/AABB.cpp), whose box is a low and a high corner in double. The tests named
// `Suite.Name` are ported from destiny/tests/TestAABB.cpp (gtest); `Update` is `boundingBox.updatePoint`.
describe("boundingBox, Destiny's AABB", () =>
{
    const d3 = (x, y, z) => new Float64Array([ x, y, z ]);
    const unitMin = d3(0.0, 0.0, 0.0), unitMax = d3(1.0, 1.0, 1.0);

    test("Update.High", () =>
    {
        const low = d3(0, 0, 0), high = d3(0, 0, 0);
        boundingBox.updatePoint(low, high, d3(1.0, 2.0, 3.0));
        assert.deepStrictEqual(Array.from(high), [ 1.0, 2.0, 3.0 ]);
        assert.deepStrictEqual(Array.from(low), [ 0, 0, 0 ]);
    });

    test("Update.Low", () =>
    {
        const low = d3(0, 0, 0), high = d3(0, 0, 0);
        boundingBox.updatePoint(low, high, d3(-1.0, -2.0, -3.0));
        assert.deepStrictEqual(Array.from(low), [ -1.0, -2.0, -3.0 ]);
        assert.deepStrictEqual(Array.from(high), [ 0, 0, 0 ]);
    });

    test("Update.HighIgnore", () =>
    {
        const low = d3(0.0, 0.0, 0.0), high = d3(5.0, 5.0, 5.0);
        boundingBox.updatePoint(low, high, d3(1.0, 2.0, 3.0));
        assert.deepStrictEqual(Array.from(high), [ 5.0, 5.0, 5.0 ]);
    });

    test("Update.LowIgnore", () =>
    {
        const low = d3(-5.0, -5.0, -5.0), high = d3(0.0, 0.0, 0.0);
        boundingBox.updatePoint(low, high, d3(-1.0, -2.0, -3.0));
        assert.deepStrictEqual(Array.from(low), [ -5.0, -5.0, -5.0 ]);
    });

    test("updatePoint keeps double in a Float64Array pair, and matches AABB::Update's else-if for any box with low <= high", () =>
    {
        const low = d3(1e12, 0, 0), high = d3(1e12, 0, 0);
        boundingBox.updatePoint(low, high, [ 1e12 + 0.25, -0.1, 0.1 ]);
        assert.deepStrictEqual(Array.from(low), [ 1e12, -0.1, 0 ]);
        assert.deepStrictEqual(Array.from(high), [ 1e12 + 0.25, 0, 0.1 ]);

        // AABB::Update, as Carbon writes it
        const update = (lo, hi, v) =>
        {
            for (let i = 0; i < 3; i++)
            {
                if (v[i] > hi[i]) hi[i] = v[i];
                else if (v[i] < lo[i]) lo[i] = v[i];
            }
        };
        let seed = 7;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647 * 20 - 10;
        const lo = d3(1, 1, 1), hi = d3(1, 1, 1), lo2 = d3(1, 1, 1), hi2 = d3(1, 1, 1);
        for (let i = 0; i < 200; i++)
        {
            const v = [ random(), random(), random() ];
            boundingBox.updatePoint(lo, hi, v);
            update(lo2, hi2, v);
            assert.deepStrictEqual(Array.from(lo), Array.from(lo2));
            assert.deepStrictEqual(Array.from(hi), Array.from(hi2));
        }
    });

    test("CanExcludeCollision.ExcludeReturnsFalseWhenRadiusIntersects", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(-1.0, -1.0, 0.0), d3(-1.0, 1.0, 0.0), 1.0), false);
    });

    test("CanExcludeCollision.ExcludeLeft", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(-1.0, -1.0, 0.0), d3(-1.0, 1.0, 0.0), 0.5), true);
    });

    test("CanExcludeCollision.ExcludeRight", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(2.0, -1.0, 0.0), d3(2.0, 1.0, 0.0), 0.5), true);
    });

    test("CanExcludeCollision.ExcludeTop", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(-1.0, 2.0, 0.0), d3(1.0, 2.0, 0.0), 0.5), true);
    });

    test("CanExcludeCollision.ExcludeBottom", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(-1.0, -1.0, 0.0), d3(1.0, -1.0, 0.0), 0.5), true);
    });

    test("CanExcludeCollision.ExcludeFront", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(-1.0, 0.0, 2.0), d3(1.0, 0.0, 2.0), 0.5), true);
    });

    test("CanExcludeCollision.ExcludeBack", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(-1.0, 0.0, -1.0), d3(1.0, 0.0, -1.0), 0.5), true);
    });

    test("CanExcludeCollision.InsideBox", () =>
    {
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, d3(0.5, 0.5, 0.5), d3(0.5, 0.5, 0.5), 0.5), false);
    });

    test("excludesSweptSphere: touching a face, crossing the box, and ending on another side are not excluded", () =>
    {
        // exactly touching the face: the comparison is strict
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, [ 1.5, 0.5, 0.5 ], [ 1.5, 0.5, 0.5 ], 0.5), false);
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, [ -0.5, 0.5, 0.5 ], [ -0.5, 0.5, 0.5 ], 0.5), false);
        // from one side through to the other
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, [ -3, 0.5, 0.5 ], [ 4, 0.5, 0.5 ], 0.5), false);
        // beyond one face at the start and another at the end: not excluded, though the path may miss
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, [ -3, 0.5, 0.5 ], [ 0.5, 5, 0.5 ], 0.5), false);
        // a zero radius is a moving point
        assert.strictEqual(boundingBox.excludesSweptSphere(unitMin, unitMax, [ 1.25, 0, 0 ], [ 1.25, 9, 9 ], 0), true);
    });

    test("GetLongestWidth.ZeroSize", () =>
    {
        assert.strictEqual(boundingBox.longestWidth(d3(0, 0, 0), d3(0, 0, 0)), 0.0);
    });

    test("GetLongestWidth.XAxisIsLongest", () =>
    {
        assert.strictEqual(boundingBox.longestWidth(d3(-0.5, -0.5, -0.5), d3(1.0, 0.5, 0.5)), 1.5);
    });

    test("GetLongestWidth.YAxisIsLongest", () =>
    {
        assert.strictEqual(boundingBox.longestWidth(d3(-0.5, -0.5, -0.5), d3(0.5, 1.0, 0.5)), 1.5);
    });

    test("GetLongestWidth.ZAxisIsLongest", () =>
    {
        assert.strictEqual(boundingBox.longestWidth(d3(-0.5, -0.5, -0.5), d3(0.5, 0.5, 1.0)), 1.5);
    });

    test("longestWidth keeps a small extent at large coordinates", () =>
    {
        assert.strictEqual(boundingBox.longestWidth(d3(1e12, 0, 0), d3(1e12 + 1, 0.5, 0.25)), 1);
    });
});
