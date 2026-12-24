import assert from "node:assert/strict";
import { test } from "node:test";
import { Matrix, Quaternion, Vector3 } from "@carbonenginejs/math";
import { random } from "@carbonenginejs/math/random";

test("the README's quick start runs through the package name and composes local first", () =>
{
    const rotation = Quaternion.rotationQuaternion__AxisAngle(Quaternion.create(), Vector3.fromValues(0, 1, 0), Math.PI / 2);
    const local = Matrix.transformationMatrix(Matrix.create(), Vector3.fromValues(1, 1, 1), rotation, Vector3.fromValues(0, 0, 5));
    const parent = Matrix.translationMatrix__XYZ(Matrix.create(), 10, 0, 0);
    const world = Matrix.multiply(Matrix.create(), local, parent);
    // Carbon: local * parent, local first: the local translation (0, 0, 5) then the parent's (10, 0, 0).
    assert.deepEqual(Array.from(world.slice(12, 15)), [ 10, 0, 5 ]);
    assert.equal(random.mt19937(5489)(), 3499211612);
});
