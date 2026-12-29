// The format readers' mesh helpers, moved here from the runtime with their tests.
import assert from "node:assert/strict";
import test from "node:test";
import { geometry, tangents } from "../src/index.js";

const
    POSITIONS = [ 0, 0, 0, 1, 0, 0, 0, 1, 0 ],
    UVS = [ 0, 0, 1, 0, 0, 1 ],
    INDICES = [ 0, 1, 2 ];

function almostEqualArray(actual, expected, epsilon = 1e-6)
{
    assert.equal(actual.length, expected.length);
    for (let i = 0; i < actual.length; i++)
    {
        assert.ok(Math.abs(actual[i] - expected[i]) <= epsilon, `${i}: expected ${expected[i]}, got ${actual[i]}`);
    }
}

test("generates normals, tangents and binormals", () =>
{
    const
        normals = geometry.generateNormals(POSITIONS, INDICES),
        { tangents: generated, handedness } = geometry.generateTangents(POSITIONS, normals, UVS, INDICES),
        binormals = geometry.generateBiNormals(normals, generated, { handedness });

    almostEqualArray(normals, [ 0, 0, 1, 0, 0, 1, 0, 0, 1 ]);
    almostEqualArray(generated, [ 1, 0, 0, 1, 0, 0, 1, 0, 0 ]);
    almostEqualArray(binormals, [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ]);
});

test("writes a triangle's normal into the caller's storage", () =>
{
    const out = new Float32Array(3);
    assert.equal(geometry.triangleNormal(out, [ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ]), out);
    assert.deepEqual([ ...out ], [ 0, 0, 1 ]);
});

test("a triangle's area takes the whole cross product, and one with none is degenerate", () =>
{
    assert.equal(geometry.triangleArea2([ 0, 0, 4 ], [ 0, 0, 0 ], [ 2, 3, 0 ]), Math.sqrt(208));
    assert.equal(geometry.isDegenerateTriangle([ 0, 0, 0 ], [ 1, 1, 1 ], [ 2, 2, 2 ]), true);
    assert.equal(geometry.isDegenerateTriangle([ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ]), false);
});

test("bounds of positions and of triangles; none gives zero bounds", () =>
{
    assert.deepEqual(geometry.computeBoundsFromPositions([ 1, -2, 3, -4, 5, -6 ]), { minBounds: [ -4, -2, -6 ], maxBounds: [ 1, 5, 3 ] });
    assert.deepEqual(geometry.computeBoundsFromPositions([]), { minBounds: [ 0, 0, 0 ], maxBounds: [ 0, 0, 0 ] });
    assert.deepEqual(geometry.computeBoundsFromTriangles([ { vertices: [ [ 1, 2, 3 ], [ -1, 0, 5 ] ] } ]), { minBounds: [ -1, 0, 3 ], maxBounds: [ 1, 2, 5 ] });
    assert.deepEqual(geometry.computeBoundsFromTriangles([]), { minBounds: [ 0, 0, 0 ], maxBounds: [ 0, 0, 0 ] });
    assert.throws(() => geometry.generateNormals([ 0, 0 ], []), /complete xyz/);
});

test("mirrored UVs keep each vertex's tangent handedness", () =>
{
    const
        positions = [ 0, 0, 0, 1, 0, 0, 0, 1, 0 ],
        normals = [ 0, 0, 1, 0, 0, 1, 0, 0, 1 ],
        uvs = [ 0, 0, -1, 0, 0, 1 ],
        indices = [ 0, 1, 2 ],
        { tangents: generated, handedness } = geometry.generateTangents(positions, normals, uvs, indices),
        binormals = geometry.generateBiNormals(normals, generated, { uvHandedness: "right", handedness }),
        leftBinormals = geometry.generateBiNormals(normals, generated, { uvHandedness: "left", handedness }),
        frame = geometry.generateTangentFrames(positions, normals, uvs, indices),
        copiedBinormals = geometry.generateBiNormals(normals, Array.from(frame.tangents), { handedness: frame.handedness });

    almostEqualArray(generated, [ -1, 0, 0, -1, 0, 0, -1, 0, 0 ]);
    almostEqualArray(binormals, [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ]);
    almostEqualArray(leftBinormals, [ 0, -1, 0, 0, -1, 0, 0, -1, 0 ]);
    almostEqualArray(copiedBinormals, binormals);
});

test("a generated frame packs and decodes", () =>
{
    const
        normals = geometry.generateNormals(POSITIONS, INDICES),
        { tangents: generated, handedness } = geometry.generateTangents(POSITIONS, normals, UVS, INDICES),
        binormals = geometry.generateBiNormals(normals, generated, { handedness }),
        packed = tangents.packFrames(normals, generated, binormals),
        decoded = tangents.decodeFrame(packed.slice(0, 4));

    assert.equal(packed.length, 12);
    assert.equal(decoded.null, false);
    almostEqualArray(decoded.T, [ 1, 0, 0 ], 1e-5);
    almostEqualArray(decoded.B, [ 0, 1, 0 ], 1e-5);
    almostEqualArray(decoded.N, [ 0, 0, 1 ], 1e-5);
});

test("intersectTri follows Carbon's IntersectTri", () =>
{
    const
        v0 = new Float32Array([ 0, 0, 0 ]),
        v1 = new Float32Array([ 4, 0, 0 ]),
        v2 = new Float32Array([ 0, 4, 0 ]),
        out = new Float32Array(3);

    // a hit: u weighs vertex1, v weighs vertex2, dist is along the ray
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 1, 2, 5 ], [ 0, 0, -1 ]), true);
    almostEqualArray(out, [ 0.25, 0.5, 5 ]);

    // the hit point is the same from the barycentric weights and from the ray
    const
        pos = [ 0.5, 0.25, 3 ],
        dir = [ 0.1, 0.2, -1 ];
    assert.equal(geometry.intersectTri(out, v0, v1, v2, pos, dir), true);
    for (let c = 0; c < 3; c++)
    {
        const
            onTriangle = v0[c] + out[0] * (v1[c] - v0[c]) + out[1] * (v2[c] - v0[c]),
            onRay = pos[c] + out[2] * dir[c];
        assert.ok(Math.abs(onTriangle - onRay) <= 1e-5, `${c}: ${onTriangle} against ${onRay}`);
    }

    // dist is in units of rayDir's length
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 1, 2, 5 ], [ 0, 0, -2 ]), true);
    almostEqualArray(out, [ 0.25, 0.5, 2.5 ]);

    // both faces hit: Carbon does not cull
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 1, 2, -5 ], [ 0, 0, 1 ]), true);
    almostEqualArray(out, [ 0.25, 0.5, 5 ]);

    // misses leave out alone: outside u, outside v, outside u + v, behind the start, parallel
    out.set([ 7, 8, 9 ]);
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ -1, 1, 5 ], [ 0, 0, -1 ]), false);
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 1, -1, 5 ], [ 0, 0, -1 ]), false);
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 3, 3, 5 ], [ 0, 0, -1 ]), false);
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 1, 2, 5 ], [ 0, 0, 1 ]), false);
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 1, 2, 5 ], [ 1, 0, 0 ]), false);
    assert.deepEqual(Array.from(out), [ 7, 8, 9 ]);

    // the edges and corners are inside
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 0, 0, 1 ], [ 0, 0, -1 ]), true);
    almostEqualArray(out, [ 0, 0, 1 ]);
    assert.equal(geometry.intersectTri(out, v0, v1, v2, [ 2, 2, 1 ], [ 0, 0, -1 ]), true);
    almostEqualArray(out, [ 0.5, 0.5, 1 ]);
});

test("intersectTriEdges follows Carbon's IntersectTriXM and agrees with intersectTri", () =>
{
    const
        v0 = new Float32Array([ 0, 0, 0 ]),
        v1 = new Float32Array([ 4, 0, 0 ]),
        v2 = new Float32Array([ 0, 4, 0 ]),
        e1 = new Float32Array([ 4, 0, 0 ]),
        e2 = new Float32Array([ 0, 4, 0 ]),
        out = new Float32Array(3),
        expected = new Float32Array(3);

    assert.equal(geometry.intersectTriEdges(out, v0, e1, e2, [ 1, 2, 5 ], [ 0, 0, -1 ]), true);
    almostEqualArray(out, [ 0.25, 0.5, 5 ]);

    // dist is in units of rayDir's length, and both faces hit
    assert.equal(geometry.intersectTriEdges(out, v0, e1, e2, [ 1, 2, -5 ], [ 0, 0, 2 ]), true);
    almostEqualArray(out, [ 0.25, 0.5, 2.5 ]);

    // the same floats as intersectTri on the same triangle, for an oblique ray
    const
        w0 = new Float32Array([ 0.3, -1.2, 2.5 ]),
        w1 = new Float32Array([ 3.1, 0.4, 1.5 ]),
        w2 = new Float32Array([ -0.7, 2.9, 3.25 ]),
        f1 = new Float32Array([ w1[0] - w0[0], w1[1] - w0[1], w1[2] - w0[2] ]),
        f2 = new Float32Array([ w2[0] - w0[0], w2[1] - w0[1], w2[2] - w0[2] ]),
        pos = new Float32Array([ 0.9, 0.6, -4 ]),
        dir = new Float32Array([ 0.05, -0.02, 1 ]);
    assert.equal(geometry.intersectTri(expected, w0, w1, w2, pos, dir), true);
    assert.equal(geometry.intersectTriEdges(out, w0, f1, f2, pos, dir), true);
    assert.deepEqual(Array.from(out), Array.from(expected));

    // misses leave out alone: outside u, outside v, outside u + v, behind the start, parallel, no area
    out.set([ 7, 8, 9 ]);
    assert.equal(geometry.intersectTriEdges(out, v0, e1, e2, [ -1, 1, 5 ], [ 0, 0, -1 ]), false);
    assert.equal(geometry.intersectTriEdges(out, v0, e1, e2, [ 1, -1, 5 ], [ 0, 0, -1 ]), false);
    assert.equal(geometry.intersectTriEdges(out, v0, e1, e2, [ 3, 3, 5 ], [ 0, 0, -1 ]), false);
    assert.equal(geometry.intersectTriEdges(out, v0, e1, e2, [ 1, 2, 5 ], [ 0, 0, 1 ]), false);
    assert.equal(geometry.intersectTriEdges(out, v0, e1, e2, [ 1, 2, 5 ], [ 1, 0, 0 ]), false);
    assert.equal(geometry.intersectTriEdges(out, v0, e1, [ 8, 0, 0 ], [ 1, 2, 5 ], [ 0, 0, -1 ]), false);
    assert.deepEqual(Array.from(out), [ 7, 8, 9 ]);
});

test("squaredDistanceToSegment follows Carbon's three cases, with the segment as start and vector", () =>
{
    const
        a = [ 1, 0, 0 ],
        ab = [ 4, 0, 0 ];

    // before the start: the distance to A
    assert.equal(geometry.squaredDistanceToSegment(a, ab, [ -2, 4, 0 ]), 25);
    // past the end: the distance to B = a + ab
    assert.equal(geometry.squaredDistanceToSegment(a, ab, [ 8, 0, 4 ]), 25);
    // between the ends: the perpendicular distance
    assert.equal(geometry.squaredDistanceToSegment(a, ab, [ 3, 2, 0 ]), 4);
    // on the segment
    assert.equal(geometry.squaredDistanceToSegment(a, ab, [ 2, 0, 0 ]), 0);
    // exactly level with each end
    assert.equal(geometry.squaredDistanceToSegment(a, ab, [ 1, 3, 0 ]), 9);
    assert.equal(geometry.squaredDistanceToSegment(a, ab, [ 5, 0, 3 ]), 9);
    // a segment with no length measures to its start
    assert.equal(geometry.squaredDistanceToSegment(a, [ 0, 0, 0 ], [ 1, 3, 4 ]), 25);
    // doubles: no float rounding
    assert.equal(geometry.squaredDistanceToSegment(new Float64Array([ 0, 0, 0 ]), new Float64Array([ 1, 0, 0 ]), new Float64Array([ 0.5, 0.1, 0 ])), 0.1 * 0.1);
});

test("closestPointOnSegment gives the point squaredDistanceToSegment measures to", () =>
{
    const
        a = [ 1, 0, 0 ],
        ab = [ 4, 0, 0 ],
        out = new Float64Array(3);

    assert.equal(geometry.closestPointOnSegment(out, a, ab, [ -2, 4, 0 ]), out);
    assert.deepEqual(Array.from(out), [ 1, 0, 0 ]);
    assert.deepEqual(Array.from(geometry.closestPointOnSegment(out, a, ab, [ 8, 0, 4 ])), [ 5, 0, 0 ]);
    assert.deepEqual(Array.from(geometry.closestPointOnSegment(out, a, ab, [ 3, 2, 0 ])), [ 3, 0, 0 ]);
    assert.deepEqual(Array.from(geometry.closestPointOnSegment(out, a, [ 0, 0, 0 ], [ 1, 3, 4 ])), [ 1, 0, 0 ]);

    // an oblique segment: the distance to the closest point is the squared distance
    const
        s = [ 0.5, -1, 2 ],
        sv = [ 2, 3, -1 ],
        points = [ [ 4, 4, 4 ], [ -3, 0, 1 ], [ 1, 0.5, 1.5 ], [ 9, 9, -9 ] ];
    for (let i = 0; i < points.length; i++)
    {
        const p = points[i];
        geometry.closestPointOnSegment(out, s, sv, p);
        const d2 = (out[0] - p[0]) ** 2 + (out[1] - p[1]) ** 2 + (out[2] - p[2]) ** 2;
        assert.ok(Math.abs(d2 - geometry.squaredDistanceToSegment(s, sv, p)) <= 1e-12, `${i}`);
    }

    // out may be the point
    const p = new Float64Array([ 3, 2, 0 ]);
    geometry.closestPointOnSegment(p, a, ab, p);
    assert.deepEqual(Array.from(p), [ 3, 0, 0 ]);
});

// ---------------------------------------------------------------------------------------------------------------
// Destiny's loose-shape maths. The tests named `Suite.Name` are ported from destiny/tests/TestTriangle.cpp and
// destiny/tests/TestCollision.cpp (gtest), with the same names; the rest are edge cases worked from the donors.
// ---------------------------------------------------------------------------------------------------------------

const d3 = (x, y, z) => new Float64Array([ x, y, z ]);
const outputs = () => ({ point: d3(91, 92, 93), time: new Float64Array([ 94 ]), normal: d3(95, 96, 97) });

test("Triangle.GetNormal", () =>
{
    const out = d3(9, 9, 9);
    assert.equal(geometry.triangleNormal(out, d3(0.0, 0.0, 1.0), d3(1.0, 0.0, 2.0), d3(2.0, 0.0, 1.0)), out);
    assert.equal(out[0], 0.0);
    assert.equal(out[1], 1.0);
    assert.equal(out[2], 0.0);
});

test("triangleNormal multiplies by the reciprocal length, as Vector3d::Normalize does, and works in double", () =>
{
    const a = [ 0.3, -1.7, 2.9 ], b = [ 4.1, 0.2, -3.3 ], c = [ -2.6, 5.5, 1.1 ];
    const
        abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2],
        acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2],
        x = aby * acz - abz * acy, y = abz * acx - abx * acz, z = abx * acy - aby * acx,
        norm = 1.0 / Math.sqrt(x * x + y * y + z * z);
    assert.deepEqual(geometry.triangleNormal([ 0, 0, 0 ], a, b, c), [ x * norm, y * norm, z * norm ]);

    // large coordinates keep a small triangle's normal exact
    assert.deepEqual(
        geometry.triangleNormal([ 9, 9, 9 ], [ 1e12, 1e12, 1e12 ], [ 1e12 + 2, 1e12, 1e12 ], [ 1e12, 1e12 + 2, 1e12 ]),
        [ 0, 0, 1 ]);

    // a triangle with no area gives the zero vector
    assert.deepEqual(geometry.triangleNormal([ 1, 2, 3 ], [ 0, 0, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ]), [ 0, 0, 0 ]);
    assert.deepEqual(geometry.triangleNormal([ 1, 2, 3 ], [ 0, 0, 0 ], [ 1, 1, 1 ], [ 2, 2, 2 ]), [ 0, 0, 0 ]);

    // out may be a vertex
    const v = d3(0, 0, 0);
    geometry.triangleNormal(v, v, [ 1, 0, 0 ], [ 0, 1, 0 ]);
    assert.deepEqual(Array.from(v), [ 0, 0, 1 ]);
});

test("PointInTriangle.CenterOfTriangle", () =>
{
    assert.equal(geometry.isPointInTriangle(d3(0.0, 0.0, 1.0), d3(1.0, 0.0, 2.0), d3(2.0, 0.0, 1.0), d3(1.0, 0.0, 1.0)), true);
});

test("PointInTriangle.OutsideAB", () =>
{
    assert.equal(geometry.isPointInTriangle(d3(0.0, 0.0, 1.0), d3(1.0, 0.0, 2.0), d3(2.0, 0.0, 1.0), d3(1.5, 0.0, 2.0)), false);
});

test("PointInTriangle.OutsideAC", () =>
{
    assert.equal(geometry.isPointInTriangle(d3(0.0, 0.0, 1.0), d3(1.0, 0.0, 2.0), d3(2.0, 0.0, 1.0), d3(1.0, 0.0, 0.5)), false);
});

test("PointInTriangle.OutsideBC", () =>
{
    assert.equal(geometry.isPointInTriangle(d3(0.0, 0.0, 1.0), d3(1.0, 0.0, 2.0), d3(2.0, 0.0, 1.0), d3(2.5, 2.0, 0.0)), false);
});

test("isPointInTriangle leaves out the edge from b to c and tests no plane (Carbon known defect CE-512)", () =>
{
    const a = [ 0, 0, 0 ], b = [ 2, 0, 0 ], c = [ 0, 2, 0 ];
    // the edge from b to c is outside; the vertices at its ends with it
    assert.equal(geometry.isPointInTriangle(a, b, c, [ 1, 1, 0 ]), false);
    assert.equal(geometry.isPointInTriangle(a, b, c, b), false);
    assert.equal(geometry.isPointInTriangle(a, b, c, c), false);
    // the other two edges and their shared vertex are inside
    assert.equal(geometry.isPointInTriangle(a, b, c, [ 1, 0, 0 ]), true);
    assert.equal(geometry.isPointInTriangle(a, b, c, [ 0, 1, 0 ]), true);
    assert.equal(geometry.isPointInTriangle(a, b, c, a), true);
    // a point far off the plane is inside when its projection is
    assert.equal(geometry.isPointInTriangle(a, b, c, [ 0.5, 0.5, 100 ]), true);
    assert.equal(geometry.isPointInTriangle(a, b, c, [ 3, 3, 100 ]), false);
    // a triangle with no area contains nothing
    assert.equal(geometry.isPointInTriangle(a, a, a, a), false);
});

test("GetClosestPoint.PointAboveTriangle", () =>
{
    const actual = geometry.closestPointOnTriangle(d3(9, 9, 9), d3(0.0, 1.0, 0.0), d3(1.0, 2.0, 0.0), d3(2.0, 1.0, 0.0), d3(1.0, 1.5, 1.0));
    assert.deepEqual(Array.from(actual), [ 1.0, 1.5, 0.0 ]);
});

test("GetClosestPoint.PointBelowTriangle", () =>
{
    const actual = geometry.closestPointOnTriangle(d3(9, 9, 9), d3(0.0, 1.0, 0.0), d3(1.0, 2.0, 0.0), d3(2.0, 1.0, 0.0), d3(1.0, 1.5, -1.0));
    assert.deepEqual(Array.from(actual), [ 1.0, 1.5, 0.0 ]);
});

test("GetClosestPoint.PointLeftOfTriangle", () =>
{
    const actual = geometry.closestPointOnTriangle(d3(9, 9, 9), d3(10.0, 10.0, 0.0), d3(0.0, 10.0, 0.0), d3(0.0, 0.0, 0.0), d3(-1.0, 5.0, 0.0));
    assert.deepEqual(Array.from(actual), [ 0.0, 5.0, 0.0 ]);
});

test("GetClosestPoint.PointBottomOfTriangle", () =>
{
    const actual = geometry.closestPointOnTriangle(d3(9, 9, 9), d3(0.0, 0.0, 0.0), d3(10.0, 0.0, 0.0), d3(10.0, 10.0, 0.0), d3(5.0, -1.0, 0.0));
    assert.deepEqual(Array.from(actual), [ 5.0, 0.0, 0.0 ]);
});

test("GetClosestPoint.PointRightOfTriangle", () =>
{
    const actual = geometry.closestPointOnTriangle(d3(9, 9, 9), d3(0.0, 0.0, 0.0), d3(10.0, 0.0, 0.0), d3(10.0, 10.0, 0.0), d3(11.0, 5.0, 0.0));
    assert.deepEqual(Array.from(actual), [ 10.0, 5.0, 0.0 ]);
});

test("GetClosestPoint.PointTopOfTriangle", () =>
{
    const actual = geometry.closestPointOnTriangle(d3(9, 9, 9), d3(0.0, 0.0, 0.0), d3(0.0, 10.0, 0.0), d3(10.0, 10.0, 0.0), d3(5.0, 11.0, 0.0));
    assert.deepEqual(Array.from(actual), [ 5.0, 10.0, 0.0 ]);
});

test("GetClosestPoint.PointOffTheLongSide", () =>
{
    const actual = geometry.closestPointOnTriangle(d3(9, 9, 9), d3(0.0, 0.0, 0.0), d3(10.0, 0.0, 0.0), d3(10.0, 10.0, 0.0), d3(0.0, 10.0, 0.0));
    assert.deepEqual(Array.from(actual), [ 5.0, 5.0, 0.0 ]);
});

test("closestPointOnTriangle covers the three vertex regions, large coordinates and an aliased out", () =>
{
    const a = [ 0, 0, 0 ], b = [ 10, 0, 0 ], c = [ 0, 10, 0 ], out = d3(9, 9, 9);
    assert.equal(geometry.closestPointOnTriangle(out, a, b, c, [ -1, -1, 5 ]), out);
    assert.deepEqual(Array.from(out), a);
    assert.deepEqual(Array.from(geometry.closestPointOnTriangle(out, a, b, c, [ 12, -1, 5 ])), b);
    assert.deepEqual(Array.from(geometry.closestPointOnTriangle(out, a, b, c, [ -1, 12, 5 ])), c);
    // a point on the triangle is its own closest point
    assert.deepEqual(Array.from(geometry.closestPointOnTriangle(out, a, b, c, [ 2, 3, 0 ])), [ 2, 3, 0 ]);

    const o = 1e12;
    assert.deepEqual(
        Array.from(geometry.closestPointOnTriangle(out, [ o, o, o ], [ o + 2, o, o ], [ o, o + 2, o ], [ o + 0.5, o + 0.5, o + 1 ])),
        [ o + 0.5, o + 0.5, o ]);

    // out may be the point or a vertex
    const p = d3(5, -1, 0);
    geometry.closestPointOnTriangle(p, a, [ 10, 0, 0 ], [ 10, 10, 0 ], p);
    assert.deepEqual(Array.from(p), [ 5, 0, 0 ]);
    const va = d3(0, 0, 0);
    geometry.closestPointOnTriangle(va, va, [ 10, 0, 0 ], [ 10, 10, 0 ], [ 11, 5, 0 ]);
    assert.deepEqual(Array.from(va), [ 10, 5, 0 ]);

    // a triangle with no area gives its first vertex
    assert.deepEqual(Array.from(geometry.closestPointOnTriangle(out, [ 1, 2, 3 ], [ 1, 2, 3 ], [ 1, 2, 3 ], [ 7, 7, 7 ])), [ 1, 2, 3 ]);
});

test("GetPointOnBallThatFirstIntersectsPlane.ArbitraryPoint", () =>
{
    const out = d3(9, 9, 9);
    assert.equal(geometry.sphereFirstContactPoint(out, d3(0.0, 3.0, 0.0), 1.0, d3(0.0, 1.0, 0.0)), out);
    assert.deepEqual(Array.from(out), [ 0.0, 2.0, 0.0 ]);
});

test("sphereFirstContactPoint takes the normal as given and may write over the ball's position", () =>
{
    const pos = d3(1, 2, 3);
    geometry.sphereFirstContactPoint(pos, pos, 0.5, [ 2, -4, 0 ]);
    assert.deepEqual(Array.from(pos), [ 0, 4, 3 ]);
});

test("IntersectSegmentSphere.HeadOn", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, d3(10.0, 0.0, 0.0), d3(0.0, 0.0, 0.0), d3(0.0, 0.0, 0.0), 1.0), true);
    assert.deepEqual(Array.from(out.point), [ 1.0, 0.0, 0.0 ]);
    assert.equal(out.time[0], 0.9);
});

test("IntersectSegmentSphere.FromInside", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, d3(0.0, 0.0, 0.0), d3(10.0, 0.0, 0.0), d3(0.0, 0.0, 0.0), 1.0), true);
    assert.deepEqual(Array.from(out.point), [ 0.0, 0.0, 0.0 ]);
    assert.equal(out.time[0], 0.0);
});

test("IntersectSegmentSphere.CompleteMiss", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, d3(0.0, 0.0, 7.0), d3(0.0, 0.0, 8.0), d3(0.0, 0.0, 0.0), 1.0), false);
    // pointing away from outside: nothing is written
    assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
    assert.equal(out.time[0], 94);
});

test("intersectSegmentSphere: a segment that stops short writes the time and no point, as Carbon does", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, [ 3, 0, 0 ], [ 2, 0, 0 ], [ 0, 0, 0 ], 1), false);
    assert.equal(out.time[0], 2);
    assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
});

test("intersectSegmentSphere: a line that passes beside the sphere misses and writes nothing", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, [ -5, 2, 0 ], [ 5, 2, 0 ], [ 0, 0, 0 ], 1), false);
    assert.equal(out.time[0], 94);
    // a tangent line touches, at the tangent point
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, [ -5, 1, 0 ], [ 5, 1, 0 ], [ 0, 0, 0 ], 1), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.point), [ 0, 1, 0 ]);
});

test("intersectSegmentSphere: the end point exactly on the sphere hits at time 1, and out may be an input", () =>
{
    const p0 = d3(3, 0, 0), time = new Float64Array(1);
    assert.equal(geometry.intersectSegmentSphere(p0, time, p0, [ 1, 0, 0 ], [ 0, 0, 0 ], 1), true);
    assert.equal(time[0], 1);
    assert.deepEqual(Array.from(p0), [ 1, 0, 0 ]);
});

test("intersectSegmentSphere: a segment with no length (Carbon known defect CE-513)", () =>
{
    const out = outputs();
    // on the surface: Carbon returns true with a NaN time and point; fixed to a miss that writes nothing
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, [ 1, 0, 0 ], [ 1, 0, 0 ], [ 0, 0, 0 ], 1), false);
    assert.equal(out.time[0], 94);
    assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
    // outside: a miss, as in Carbon
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, [ 2, 0, 0 ], [ 2, 0, 0 ], [ 0, 0, 0 ], 1), false);
    assert.equal(out.time[0], 94);
    // inside: a hit at its start, as in Carbon
    assert.equal(geometry.intersectSegmentSphere(out.point, out.time, [ 0.5, 0, 0 ], [ 0.5, 0, 0 ], [ 0, 0, 0 ], 1), true);
    assert.equal(out.time[0], 0);
    assert.deepEqual(Array.from(out.point), [ 0.5, 0, 0 ]);
});

const TRIANGLE = [ d3(0.0, 0.0, 0.0), d3(2.0, 0.0, 0.0), d3(1.0, 2.0, 0.0) ];

test("IntersectSphereTriangle.CenterOfSphereIntersectsTriangle", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        d3(1.0, 1.0, 2.0), 1.0, d3(0.0, 0.0, -2.0), TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), true);
    assert.deepEqual(Array.from(out.point), [ 1.0, 1.0, 0.0 ]);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.normal), [ 0.0, 0.0, 1.0 ]);
});

test("IntersectSphereTriangle.SphereGrazesTriangleEdge", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        d3(0.0, -1.0, 2.0), 1.0, d3(0.0, 0.0, -2.0), TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), true);
    assert.deepEqual(Array.from(out.point), [ 0.0, 0.0, 0.0 ]);
    assert.equal(out.time[0], 1.0);
    assert.deepEqual(Array.from(out.normal), [ 0.0, -1.0, 0.0 ]);
});

test("IntersectSphereTriangle.CenterOfSphereIntersectsTriangleFromTheWrongSide", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        d3(1.0, 1.0, 2.0), 1.0, d3(0.0, 0.0, -2.0), TRIANGLE[2], TRIANGLE[1], TRIANGLE[0]), false);
});

test("IntersectSphereTriangle.SphereDoesNotIntersectPlane", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        d3(1.0, 1.0, 2.0), 1.0, d3(0.0, 100.0, 0.0), TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), false);
    // moving along the plane: nothing is written
    assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
    assert.equal(out.time[0], 94);
    assert.deepEqual(Array.from(out.normal), [ 95, 96, 97 ]);
});

test("IntersectSphereTriangle.SphereDoesNotIntersectTriangle", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        d3(100.0, 1.0, 1.0), 1.0, d3(0.0, 0.0, -2.0), TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), false);
    // Carbon's writes on this miss: the triangle's closest point, the negated velocity and no new time, since the
    // cast back from the closest point points away from the sphere
    assert.deepEqual(Array.from(out.point), [ 2, 0, 0 ]);
    assert.deepEqual(Array.from(out.normal), [ -0, -0, 2 ]);
    // the leading point starts on the plane: (0 - 0) / -2
    assert.equal(out.time[0], -0);
});

test("intersectSphereTriangle: a sphere moving away from the plane writes the time behind it and nothing else", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        [ 1, 1, 2 ], 1, [ 0, 0, 2 ], TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), false);
    assert.equal(out.time[0], -0.5);
    assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
    assert.deepEqual(Array.from(out.normal), [ 95, 96, 97 ]);
});

test("intersectSphereTriangle: a sphere at rest, or one that stops short of the plane, misses", () =>
{
    const out = outputs();
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        [ 1, 1, 2 ], 1, [ 0, 0, 0 ], TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), false);
    assert.equal(out.time[0], 94);
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        [ 1, 1, 4 ], 1, [ 0, 0, -2 ], TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), false);
    assert.equal(out.time[0], 1.5);
    assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
});

test("intersectSphereTriangle: a sphere that starts through the plane misses; one that starts touching it hits", () =>
{
    const out = outputs();
    // the leading point is already 0.5 behind the plane, so the plane test is behind the start: a miss
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        [ 1, 1, 0.5 ], 1, [ 0, 0, -2 ], TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), false);
    assert.equal(out.time[0], -0.25);
    // touching the plane exactly: a hit at time 0
    assert.equal(geometry.intersectSphereTriangle(out.point, out.time, out.normal,
        [ 1, 1, 1 ], 1, [ 0, 0, -2 ], TRIANGLE[0], TRIANGLE[1], TRIANGLE[2]), true);
    assert.equal(out.time[0], -0);
    assert.deepEqual(Array.from(out.point), [ 1, 1, 0 ]);
});

test("intersectSphereTriangle reads its inputs before it writes: an output may be an input", () =>
{
    // TestCollision.cpp's SphereGrazesTriangleEdge, with each output in turn laid over an input
    const names = [ "position", "normalOnPosition", "velocity", "normalOnVelocity", "vertex" ];
    for (let i = 0; i < names.length; i++)
    {
        const
            position = d3(0, -1, 2),
            velocity = d3(0, 0, -2),
            a = d3(0, 0, 0),
            time = new Float64Array(1);
        let point = d3(9, 9, 9), normal = d3(9, 9, 9);
        if (i === 0) point = position;
        if (i === 1) normal = position;
        if (i === 2) point = velocity;
        if (i === 3) normal = velocity;
        if (i === 4) point = a;
        assert.equal(geometry.intersectSphereTriangle(point, time, normal, position, 1, velocity, a, TRIANGLE[1], TRIANGLE[2]), true, names[i]);
        assert.equal(time[0], 1, names[i]);
        assert.deepEqual(Array.from(point), [ 0, 0, 0 ], names[i]);
        assert.deepEqual(Array.from(normal), [ 0, -1, 0 ], names[i]);
    }
});

test("collideTwoSpheres: crossing, grazing, touching at the end, at rest apart, and already overlapping", () =>
{
    // head on, closing at 20 from 10 apart: contact at 8 closed
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ 10, 0, 0 ], [ 10, 0, 0 ], [ 0, 0, 0 ], 2), 0.4);
    // a graze: the path passes at exactly the contact distance
    assert.equal(geometry.collideTwoSpheres([ -2, 1, 0 ], [ 2, 1, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], 1), 0.5);
    // contact exactly at the end
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ 1, 0, 0 ], [ 2, 0, 0 ], [ 2, 0, 0 ], 1), 1);
    // neither moves, apart
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ 0, 0, 0 ], [ 2, 0, 0 ], [ 2, 0, 0 ], 1), -1);
    // already touching, and already overlapping
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ 0, 0, 0 ], [ 1, 0, 0 ], [ 1, 0, 0 ], 1), 0);
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ 9, 0, 0 ], [ 0.5, 0, 0 ], [ 0.5, 0, 0 ], 1), 0);
});

test("collideTwoSpheres: moving apart, passing wide, moving together and stopping short all give -1", () =>
{
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ -5, 0, 0 ], [ 3, 0, 0 ], [ 8, 0, 0 ], 1), -1);
    assert.equal(geometry.collideTwoSpheres([ -5, 3, 0 ], [ 5, 3, 0 ], [ 0, 0, 0 ], [ 0, 0, 0 ], 1), -1);
    // the same velocity: the relative movement is zero
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ 5, 5, 5 ], [ 3, 0, 0 ], [ 8, 5, 5 ], 1), -1);
    assert.equal(geometry.collideTwoSpheres([ 0, 0, 0 ], [ 1, 0, 0 ], [ 5, 0, 0 ], [ 5, 0, 0 ], 1), -1);
});

test("collideTwoSpheres: a relative movement whose square underflows uses the linear root (Carbon known defect CE-509)", () =>
{
    // The spheres start 1e-150 apart and close by 1e-163: the squared movement underflows to 0 while
    // b = 2 * p0q0 . dpq does not. Carbon's Quadratic then divides by the zero a, and CollideTwoSpheres returns -1.
    const x = 1e-150, d = 1e-163, r = x * (1 - 5e-14);
    const a = d * d, b = 2.0 * (-x * d), c = x * x - r * r;
    assert.equal(a, 0);
    assert.ok(b < 0 && c > 0);
    const t = geometry.collideTwoSpheres([ 0, 0, 0 ], [ d, 0, 0 ], [ x, 0, 0 ], [ x, 0, 0 ], r);
    assert.equal(t, -c / b);
    assert.ok(t > 0.4 && t < 0.6, `${t}`);
});

const RECTANGLE = [ d3(0.0, 0.0, 0.0), d3(10.0, 0.0, 0.0), d3(10.0, 10.0, 0.0), d3(0.0, 10.0, 0.0) ];
const collideRectangle = (out, position, radius, velocity) => geometry.collideSphereRectangle(out.point, out.time,
    out.normal, position, radius, velocity, RECTANGLE[0], RECTANGLE[1], RECTANGLE[2], RECTANGLE[3]);

test("RectangleSphereCollisionTest.CenterOfRectangle", () =>
{
    const out = outputs();
    assert.equal(collideRectangle(out, d3(5.0, 5.0, 6.0), 1.0, d3(0.0, 0.0, -10.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.point), [ 5.0, 5.0, 0.0 ]);
    assert.deepEqual(Array.from(out.normal), [ 0.0, 0.0, 1.0 ]);
});

test("RectangleSphereCollisionTest.GrazeLeftSide", () =>
{
    const out = outputs();
    assert.equal(collideRectangle(out, d3(-1.0, 5.0, 5.0), 1.0, d3(0.0, 0.0, -10.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.point), [ 0.0, 5.0, 0.0 ]);
    assert.deepEqual(Array.from(out.normal), [ -1.0, 0.0, 0.0 ]);
});

test("RectangleSphereCollisionTest.GrazeRightSide", () =>
{
    const out = outputs();
    assert.equal(collideRectangle(out, d3(11.0, 5.0, 5.0), 1.0, d3(0.0, 0.0, -10.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.point), [ 10.0, 5.0, 0.0 ]);
    assert.deepEqual(Array.from(out.normal), [ 1.0, 0.0, 0.0 ]);
});

test("RectangleSphereCollisionTest.GrazeTopSide", () =>
{
    const out = outputs();
    assert.equal(collideRectangle(out, d3(5.0, 11.0, 5.0), 1.0, d3(0.0, 0.0, -10.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.point), [ 5.0, 10.0, 0.0 ]);
    assert.deepEqual(Array.from(out.normal), [ 0.0, 1.0, 0.0 ]);
});

test("RectangleSphereCollisionTest.GrazeBottomSide", () =>
{
    const out = outputs();
    assert.equal(collideRectangle(out, d3(5.0, -1.0, 5.0), 1.0, d3(0.0, 0.0, -10.0)), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.point), [ 5.0, 0.0, 0.0 ]);
    assert.deepEqual(Array.from(out.normal), [ 0.0, -1.0, 0.0 ]);
});

test("collideSphereRectangle: both halves of the rectangle hit, and it is one-sided", () =>
{
    const out = outputs();
    // over the triangle (a, b, c) and over the triangle (a, c, d), straight down and on a slant
    assert.equal(collideRectangle(out, [ 8, 2, 6 ], 1, [ 0, 0, -10 ]), true);
    assert.deepEqual(Array.from(out.point), [ 8, 2, 0 ]);
    assert.equal(collideRectangle(out, [ 2, 8, 6 ], 1, [ 0, 0, -10 ]), true);
    assert.deepEqual(Array.from(out.point), [ 2, 8, 0 ]);
    assert.equal(collideRectangle(out, [ 2, 2, 6 ], 1, [ 5, 0, -10 ]), true);
    assert.equal(out.time[0], 0.5);
    assert.deepEqual(Array.from(out.point), [ 4.5, 2, 0 ]);
    assert.deepEqual(Array.from(out.normal), [ 0, 0, 1 ]);
    // from behind, the point swept against the plane is the sphere's trailing one: a miss until the whole sphere
    // has passed through, and then a hit, as Carbon has it
    assert.equal(collideRectangle(out, [ 5, 5, -6 ], 1, [ 0, 0, 6 ]), false);
    assert.equal(collideRectangle(out, [ 5, 5, -6 ], 1, [ 0, 0, 10 ]), true);
    assert.equal(out.time[0], 0.7);
    assert.deepEqual(Array.from(out.normal), [ 0, 0, 1 ]);
});

test("collideSphereRectangle: a miss moving away keeps the plane test's time and writes nothing else", () =>
{
    const out = outputs();
    assert.equal(collideRectangle(out, [ 5, 5, 6 ], 1, [ 0, 0, 1 ]), false);
    assert.equal(out.time[0], -5);
    assert.deepEqual(Array.from(out.point), [ 91, 92, 93 ]);
    assert.deepEqual(Array.from(out.normal), [ 95, 96, 97 ]);
});

test("collideSphereRectangle: outputs may be the sphere's position and velocity", () =>
{
    const position = d3(5, 5, 6), velocity = d3(0, 0, -10), time = new Float64Array(1);
    assert.equal(geometry.collideSphereRectangle(position, time, velocity, position, 1, velocity,
        RECTANGLE[0], RECTANGLE[1], RECTANGLE[2], RECTANGLE[3]), true);
    assert.equal(time[0], 0.5);
    assert.deepEqual(Array.from(position), [ 5, 5, 0 ]);
    assert.deepEqual(Array.from(velocity), [ 0, 0, 1 ]);
});

test("generateTangents gives a mesh the same tangents after a larger mesh, in arrays of its own", () =>
{
    const
        normals = geometry.generateNormals(POSITIONS, INDICES),
        first = geometry.generateTangents(POSITIONS, normals, UVS, INDICES),
        largePositions = [], largeNormals = [], largeUvs = [], largeIndices = [];

    for (let i = 0; i < 64; i++)
    {
        largePositions.push(Math.sin(i), Math.cos(i * 2), i * 0.25);
        largeNormals.push(0, 0, 1);
        largeUvs.push(Math.cos(i), Math.sin(i * 3));
    }
    for (let i = 0; i < 62; i++) largeIndices.push(i, i + 1, i + 2);
    const large = geometry.generateTangents(largePositions, largeNormals, largeUvs, largeIndices);
    assert.equal(large.tangents.length, 192);

    const second = geometry.generateTangents(POSITIONS, normals, UVS, INDICES);
    assert.notEqual(second.tangents, first.tangents);
    assert.equal(second.tangents.length, 9);
    assert.deepEqual(second, first);
});
