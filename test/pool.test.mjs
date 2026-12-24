import assert from "node:assert/strict";
import { test } from "node:test";
import { AxisAlignedBox, Matrix, Plane, Quaternion, Ray, Sphere, Vector2, Vector3, Vector4 } from "../src/index.js";

test("each class's alloc gives a Float32Array of its own size", () =>
{
    for (const [ Type, length ] of [ [ Vector2, 2 ], [ Vector3, 3 ], [ Vector4, 4 ], [ Quaternion, 4 ], [ Matrix, 16 ],
        [ Plane, 4 ], [ AxisAlignedBox, 6 ], [ Sphere, 4 ], [ Ray, 6 ] ])
    {
        const value = Type.alloc();
        assert.ok(value instanceof Float32Array, Type.name);
        assert.equal(value.length, length, Type.name);
        Type.unalloc(value);
    }
});

test("an array handed back is handed out again, as it was left", () =>
{
    const a = Vector3.alloc();
    a[0] = 7;
    Vector3.unalloc(a);
    const b = Vector3.alloc();
    assert.equal(b, a);
    assert.equal(b[0], 7);
    Vector3.unalloc(b);
});

test("unallocMany hands back every vector; arrays of one length share a bin", () =>
{
    const vectors = [ Vector3.alloc(), Vector3.alloc() ];
    Vector3.unallocMany(vectors);
    const again = [ Vector3.alloc(), Vector3.alloc() ];
    assert.deepEqual(new Set(again), new Set(vectors));
    Vector3.unallocMany(again);

    const q = Quaternion.alloc();
    Quaternion.unalloc(q);
    assert.equal(Vector4.alloc(), q, "a quaternion and a vector4 are both four floats");
});
