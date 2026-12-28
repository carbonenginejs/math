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
