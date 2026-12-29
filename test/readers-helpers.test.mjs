// What the format readers took from the runtime's maths besides the mesh and frame helpers: Matrix3, the signed
// decomposition, dwordToFloat and Vector3's clone and set.
import assert from "node:assert/strict";
import test from "node:test";
import { Matrix, Matrix3, Quaternion, Vector3, scalar } from "../src/index.js";

test("Matrix3 creates the identity, copies and clones", () =>
{
    assert.deepEqual([ ...Matrix3.create() ], [ 1, 0, 0, 0, 1, 0, 0, 0, 1 ]);
    const a = Float32Array.from([ 1, 2, 3, 4, 5, 6, 7, 8, 9 ]);
    const out = new Float32Array(9);
    assert.equal(Matrix3.copy(out, a), out);
    assert.deepEqual([ ...out ], [ ...a ]);
    const clone = Matrix3.clone(a);
    assert.notEqual(clone, a);
    assert.deepEqual([ ...clone ], [ ...a ]);
});

test("Vector3 clones and sets", () =>
{
    const a = Vector3.fromValues(1, 2, 3), clone = Vector3.clone(a);
    assert.notEqual(clone, a);
    assert.deepEqual([ ...clone ], [ 1, 2, 3 ]);
    assert.deepEqual([ ...Vector3.set(a, 4, 5, 6) ], [ 4, 5, 6 ]);
});

test("dwordToFloat reinterprets a uint32's bits as a float", () =>
{
    assert.equal(scalar.dwordToFloat(0x3f800000), 1);
    assert.equal(scalar.dwordToFloat(0xbf800000), -1);
    assert.equal(scalar.dwordToFloat(0), 0);
});

test("decomposeSigned keeps a mirror as a negative X scale and recomposes the matrix", () =>
{
    const m = Matrix.create();
    const rotation = Quaternion.create();
    Quaternion.setAxisAngle(rotation, Vector3.fromValues(0, 1, 0), 0.7);
    Matrix.fromScalingRotationTranslation(m, Vector3.fromValues(-2, 3, 4), rotation, Vector3.fromValues(5, 6, 7));

    const scaling = Vector3.create(), q = Quaternion.create(), translation = Vector3.create();
    assert.equal(Matrix.decomposeSigned(scaling, q, translation, m), m);
    assert.ok(scaling[0] < 0, "a reflected basis negates X");

    const recomposed = Matrix.fromScalingRotationTranslation(Matrix.create(), scaling, q, translation);
    for (let i = 0; i < 16; i++) assert.ok(Math.abs(recomposed[i] - m[i]) < 1e-5, `${i}: ${recomposed[i]} against ${m[i]}`);
});

test("decomposeSigned rebuilds a zero axis from the others, and reports no rotation for no axis", () =>
{
    const m = Matrix.create();
    m[0] = 0;
    m[1] = 0;
    m[2] = 0;
    const scaling = Vector3.create(), q = Quaternion.create(), translation = Vector3.create();
    Matrix.decomposeSigned(scaling, q, translation, m);
    assert.deepEqual([ ...scaling ], [ 0, 1, 1 ]);
    assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-6, "the rebuilt basis gives a unit rotation");

    const zero = new Float32Array(16);
    Matrix.decomposeSigned(scaling, q, translation, zero);
    assert.deepEqual([ ...q ], [ 0, 0, 0, 1 ]);
});

test("decomposeSigned builds a rotation around the one axis a matrix has left", () =>
{
    const axis = Vector3.normalize(Vector3.create(), Vector3.fromValues(0.3, -0.2, 0.9));
    for (const row of [ 0, 4, 8 ])
    {
        const m = new Float32Array(16);
        m[row] = axis[0] * 2;
        m[row + 1] = axis[1] * 2;
        m[row + 2] = axis[2] * 2;
        m[15] = 1;
        const scaling = Vector3.create(), q = Quaternion.create(), translation = Vector3.create();
        Matrix.decomposeSigned(scaling, q, translation, m);
        for (const other of [ 0, 4, 8 ]) assert.ok(Math.abs(scaling[other / 4] - (other === row ? 2 : 0)) < 1e-6, `scale ${other / 4}`);
        assert.ok(Math.abs(Math.hypot(...q) - 1) < 1e-6, "a unit rotation");

        // the rotation's own row is the axis, and its rows are perpendicular unit vectors
        const basis = Matrix.fromQuat(Matrix.create(), q);
        for (let i = 0; i < 3; i++) assert.ok(Math.abs(basis[row + i] - axis[i]) < 1e-6, `row ${row / 4}, ${i}: ${basis[row + i]} against ${axis[i]}`);
        assert.ok(Math.abs(Matrix.determinant(basis) - 1) < 1e-6, "not mirrored");
    }
});
