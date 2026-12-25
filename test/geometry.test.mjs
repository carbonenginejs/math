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
