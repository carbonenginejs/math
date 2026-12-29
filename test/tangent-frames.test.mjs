// The format readers' packed-frame helpers, moved here from the runtime with their tests.
import assert from "node:assert/strict";
import test from "node:test";
import { tangents } from "../src/index.js";

function almostEqualArray(actual, expected, epsilon = 1e-6)
{
    assert.equal(actual.length, expected.length);
    for (let i = 0; i < actual.length; i++)
    {
        assert.ok(Math.abs(actual[i] - expected[i]) <= epsilon, `${i}: expected ${expected[i]}, got ${actual[i]}`);
    }
}

test("packed polar frames keep their normal's orientation", () =>
{
    const cases = [
        [ [ 0, 0, 1 ], [ 0, 1, 0 ], [ -1, 0, 0 ] ],
        [ [ 0, 0, 1 ], [ 0, 1, 0 ], [ 1, 0, 0 ] ],
        [ [ 1, 0, 0 ], [ 0, 0, 1 ], [ 0, -1, 0 ] ]
    ];
    for (let i = 0; i < cases.length; i++)
    {
        const
            [ tangent, binormal, normal ] = cases[i],
            quantized = tangents.encodeFrame(tangent, binormal, normal).map(value => Math.round(value * 255) / 255),
            decoded = tangents.decodeFrame(quantized);

        assert.ok(decoded.N[0] * normal[0] + decoded.N[1] * normal[1] + decoded.N[2] * normal[2] > 0.999);
    }
});

test("encoded frames match the values the GR2 shader inputs carry", () =>
{
    almostEqualArray(tangents.encodeFrame([ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ]), [ 0.5, 0.75, 0.75, 0.75 ]);
    almostEqualArray(tangents.encodeFrame([ 1, 0, 0 ], [ 0, -1, 0 ], [ 0, 0, 1 ]), [ 0.5, 0.25, 0.25, 0.75 ]);
});

test("a frame too short to pack is the null frame, which decodes as null", () =>
{
    const packed = tangents.packFrames([ 0, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ]);
    assert.deepEqual(packed, tangents.NULL_TANGENT_UNORM);
    assert.equal(tangents.isNull(packed), true);
    assert.throws(() => tangents.packFrames([ NaN, 0, 0 ], [ 1, 0, 0 ], [ 0, 1, 0 ]), /non-finite/);
});

test("a packed mesh unpacks in place into normal, tangent and binormal channels", () =>
{
    const mesh = { vertex: { position: [ 0, 0, 0 ], tangent: tangents.encodeFrame([ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ]) } };
    assert.equal(tangents.isPacked(mesh), true);
    assert.equal(tangents.unpackMesh(mesh), true);
    almostEqualArray(mesh.vertex.tangent, [ 1, 0, 0 ], 1e-6);
    almostEqualArray(mesh.vertex.binormal, [ 0, 1, 0 ], 1e-6);
    almostEqualArray(mesh.vertex.normal, [ 0, 0, 1 ], 1e-6);
    assert.equal(tangents.isPacked(mesh), false);
    assert.equal(tangents.unpackMesh(mesh), false);
});

test("packFrames packs each vertex as encodeFrame encodes it, and each call returns its own arrays", () =>
{
    const
        normals = [ 0, 0, 2, 0, 0, -1, 0.6, 0, 0.8 ],
        tangents3 = [ 3, 0, 0, 1, 0, 0, 0.8, 0, -0.6 ],
        binormals = [ 0, 1, 0, 0, 1, 0, 0, 1, 0 ],
        packed = tangents.packFrames(normals, tangents3, binormals);
    assert.ok(Array.isArray(packed));
    assert.equal(packed.length, 12);
    for (let i = 0; i < 3; i++)
    {
        const
            unit = v => { const l = Math.hypot(v[0], v[1], v[2]); return [ v[0] / l, v[1] / l, v[2] / l ]; },
            at = values => unit(values.slice(i * 3, i * 3 + 3)),
            expected = tangents.encodeFrame(at(tangents3), at(binormals), at(normals));
        almostEqualArray(packed.slice(i * 4, i * 4 + 4), expected, 1e-15);
    }

    const first = tangents.encodeFrame([ 1, 0, 0 ], [ 0, 1, 0 ], [ 0, 0, 1 ]);
    const kept = first.slice();
    const second = tangents.encodeFrame([ 0, 1, 0 ], [ 0, 0, 1 ], [ 1, 0, 0 ]);
    assert.ok(Array.isArray(first));
    assert.notEqual(first, second);
    assert.deepEqual(first, kept);

    const a = tangents.decodeFrame(first), keptT = a.T.slice();
    const b = tangents.decodeFrame(second);
    assert.ok(Array.isArray(a.T) && Array.isArray(a.B) && Array.isArray(a.N));
    assert.notEqual(a.T, b.T);
    assert.deepEqual(a.T, keptT);
});
