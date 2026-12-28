import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix, Quaternion, Vector3, directXMath } from "../src/index.js";

const closeTo = (actual, expected, tolerance = 1e-6) =>
{
    for (let i = 0; i < expected.length; i++) assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance, `[${i}] ${actual[i]} vs ${expected[i]}`);
};

test("xmVector3Rotate: the identity leaves a vector as it is", () =>
{
    const out = directXMath.vector3Rotate(Vector3.create(), Vector3.fromValues(1, 2, 3), Quaternion.create());
    assert.deepEqual(Array.from(out), [ 1, 2, 3 ]);
});

test("xmVector3Rotate: a quarter turn about +Y takes +X to -Z", () =>
{
    const q = Quaternion.setAxisAngle(Quaternion.create(), Vector3.fromValues(0, 1, 0), Math.PI / 2);
    closeTo(directXMath.vector3Rotate(Vector3.create(), Vector3.fromValues(1, 0, 0), q), [ 0, 0, -1 ]);
});

test("xmVector3Rotate agrees with the rotation matrix of the same quaternion, and may write over its input", () =>
{
    let seed = 7;
    const next = () => { seed = (seed * 1103515245 + 12345) >>> 0; return seed / 4294967296 * 2 - 1; };
    const m = Matrix.create(), viaMatrix = Vector3.create();
    for (let i = 0; i < 200; i++)
    {
        const q = Quaternion.normalize(Quaternion.create(), Quaternion.set(Quaternion.create(), next(), next(), next(), next()));
        const v = Vector3.fromValues(next() * 10, next() * 10, next() * 10);
        Matrix.fromQuat(m, q);
        Matrix.transformNormal(viaMatrix, v, m);
        const rotated = directXMath.vector3Rotate(Vector3.create(), v, q);
        closeTo(rotated, viaMatrix, 1e-5);
        directXMath.vector3Rotate(v, v, q);
        assert.deepEqual(Array.from(v), Array.from(rotated));
    }
});

const unit = () => Quaternion.normalize(Quaternion.create(), Quaternion.set(Quaternion.create(), 0.2, -0.4, 0.3, 0.8));
const sameRotation = (actual, expected, tolerance = 1e-5) =>
{
    // q and -q are one rotation.
    const sign = Quaternion.dot(actual, expected) < 0 ? -1 : 1;
    for (let i = 0; i < 4; i++) assert.ok(Math.abs(actual[i] - sign * expected[i]) <= tolerance, `[${i}] ${actual[i]} vs ${expected[i]}`);
};

test("quaternionRotationMatrix recovers the quaternion of a rotation matrix in each of its four branches", () =>
{
    const cases = [
        [ 0.2, -0.4, 0.3, 0.8 ], // w largest
        [ 0.9, 0.1, 0.2, 0.1 ], // x largest
        [ 0.1, 0.9, -0.2, 0.1 ], // y largest
        [ 0.1, -0.2, 0.9, 0.1 ] // z largest
    ];
    for (const values of cases)
    {
        const q = Quaternion.normalize(Quaternion.create(), Float32Array.from(values));
        const out = directXMath.quaternionRotationMatrix(Quaternion.create(), Matrix.fromQuat(Matrix.create(), q));
        closeTo(out, q, 1e-6);
    }
});

test("quaternionRotationMatrix reads the upper 3x3 as it stands, scale and translation included", () =>
{
    // Hand-worked: the w branch with r22 = 2, sum10 = 4 gives fourWSqr = 7.
    const m = Matrix.fromScalingRotationTranslation(Matrix.create(), Vector3.fromValues(2, 2, 2), Quaternion.create(), Vector3.fromValues(5, 6, 7));
    const out = directXMath.quaternionRotationMatrix(Quaternion.create(), m);
    closeTo(out, [ 0, 0, 0, 7 * 0.5 / Math.sqrt(7) ]);
});

test("matrixLookAtLH puts the eye at the origin and the focus on +Z", () =>
{
    const eye = Vector3.fromValues(3, 4, -5), focus = Vector3.fromValues(-2, 1, 6), up = Vector3.fromValues(0, 1, 0);
    const view = directXMath.matrixLookAtLH(Matrix.create(), eye, focus, up);
    closeTo(Matrix.transformCoord(Vector3.create(), eye, view), [ 0, 0, 0 ], 1e-5);
    const distance = Math.hypot(-2 - 3, 1 - 4, 6 + 5);
    closeTo(Matrix.transformCoord(Vector3.create(), focus, view), [ 0, 0, distance ], 1e-5);
    // Left-handed: the basis is a rotation, and up stays in the upper half of view space.
    assert.ok(Math.abs(Matrix.determinant(view) - 1) < 1e-5);
    assert.ok(Matrix.transformNormal(Vector3.create(), up, view)[1] > 0);
    // The fourth column is the identity's.
    assert.deepEqual([ view[3], view[7], view[11], view[15] ], [ 0, 0, 0, 1 ]);
});

test("matrixLookAtLH matches the hand-worked matrix for an eye on -Z looking at the origin", () =>
{
    const view = directXMath.matrixLookAtLH(Matrix.create(), Vector3.fromValues(0, 0, -10), Vector3.fromValues(0, 0, 0), Vector3.fromValues(0, 1, 0));
    closeTo(view, [ 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 10, 1 ]);
});

test("matrixPerspectiveRH writes DirectXMath's elements", () =>
{
    const out = directXMath.matrixPerspectiveRH(Matrix.create(), 4, 2, 1, 5);
    closeTo(out, [ 0.5, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1.25, -1, 0, 0, -1.25, 0 ]);
    // Right-handed, depth 0 to 1: the near plane lies at z = -near and maps to 0, the far plane to 1.
    closeTo(Matrix.transformCoord(Vector3.create(), Vector3.fromValues(2, 1, -1), out), [ 1, 1, 0 ]);
    closeTo(Matrix.transformCoord(Vector3.create(), Vector3.fromValues(0, 0, -5), out), [ 0, 0, 1 ]);
});

test("matrixDecompose recovers scale, rotation and translation", () =>
{
    const q = unit();
    const m = Matrix.fromScalingRotationTranslation(Matrix.create(), Vector3.fromValues(2, 3, 4), q, Vector3.fromValues(5, -6, 7));
    const scale = Vector3.create(), rotation = Quaternion.create(), translation = Vector3.create();
    assert.equal(directXMath.matrixDecompose(scale, rotation, translation, m), true);
    closeTo(scale, [ 2, 3, 4 ], 1e-5);
    closeTo(translation, [ 5, -6, 7 ]);
    sameRotation(rotation, q);
});

test("matrixDecompose negates the longest row's scale for a mirrored matrix, and the parts recompose it", () =>
{
    const q = unit();
    const m = Matrix.fromScalingRotationTranslation(Matrix.create(), Vector3.fromValues(-2, 3, 4), q, Vector3.fromValues(1, 2, 3));
    const scale = Vector3.create(), rotation = Quaternion.create(), translation = Vector3.create();
    assert.equal(directXMath.matrixDecompose(scale, rotation, translation, m), true);
    // The Z row is the longest, so the mirror moves there.
    closeTo(scale, [ 2, 3, -4 ], 1e-5);
    closeTo(Matrix.fromScalingRotationTranslation(Matrix.create(), scale, rotation, translation), m, 1e-5);
});

test("matrixDecompose rebuilds a zero row from the others", () =>
{
    const q = unit();
    const m = Matrix.fromScalingRotationTranslation(Matrix.create(), Vector3.fromValues(2, 0, 4), q, Vector3.fromValues(1, 2, 3));
    const scale = Vector3.create(), rotation = Quaternion.create(), translation = Vector3.create();
    assert.equal(directXMath.matrixDecompose(scale, rotation, translation, m), true);
    closeTo(scale, [ 2, 0, 4 ], 1e-5);
    closeTo(Matrix.fromScalingRotationTranslation(Matrix.create(), scale, rotation, translation), m, 1e-5);
});

test("matrixDecompose reports a sheared matrix, writing scale and translation but not the rotation", () =>
{
    const m = Matrix.create();
    m[4] = 1; // the Y row leans into X
    m[12] = 9;
    const scale = Vector3.create(), translation = Vector3.create();
    const rotation = Quaternion.set(Quaternion.create(), 7, 7, 7, 7);
    assert.equal(directXMath.matrixDecompose(scale, rotation, translation, m), false);
    closeTo(scale, [ 1, Math.SQRT2, 1 ]);
    closeTo(translation, [ 9, 0, 0 ]);
    assert.deepEqual(Array.from(rotation), [ 7, 7, 7, 7 ]);
});
