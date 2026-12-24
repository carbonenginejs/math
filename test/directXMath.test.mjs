import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix, Quaternion, Vector3, directXMath } from "../src/index.js";

const closeTo = (actual, expected, tolerance = 1e-6) =>
{
    for (let i = 0; i < expected.length; i++) assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance, `[${i}] ${actual[i]} vs ${expected[i]}`);
};

test("xmVector3Rotate: the identity leaves a vector as it is", () =>
{
    const out = directXMath.xmVector3Rotate(Vector3.create(), Vector3.fromValues(1, 2, 3), Quaternion.create());
    assert.deepEqual(Array.from(out), [ 1, 2, 3 ]);
});

test("xmVector3Rotate: a quarter turn about +Y takes +X to -Z", () =>
{
    const q = Quaternion.rotationQuaternion__AxisAngle(Quaternion.create(), Vector3.fromValues(0, 1, 0), Math.PI / 2);
    closeTo(directXMath.xmVector3Rotate(Vector3.create(), Vector3.fromValues(1, 0, 0), q), [ 0, 0, -1 ]);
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
        Matrix.rotationMatrix__Quaternion(m, q);
        Matrix.transformNormal(viaMatrix, v, m);
        const rotated = directXMath.xmVector3Rotate(Vector3.create(), v, q);
        closeTo(rotated, viaMatrix, 1e-5);
        directXMath.xmVector3Rotate(v, v, q);
        assert.deepEqual(Array.from(v), Array.from(rotated));
    }
});
