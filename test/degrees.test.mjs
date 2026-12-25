// The Degrees forms (ours) give exactly what their radian function gives at the converted angle.
import { describe, test } from "node:test";
import assert from "node:assert";
import { Matrix, Quaternion, scalar } from "../src/index.js";

const m = () => new Float32Array(16), q = () => new Float32Array(4);
const axis = new Float32Array([ 0.3, -0.5, 0.8 ]);
const r = scalar.degreesToRadians;

describe("Degrees forms", () =>
{
    test("scalar converts both ways", () =>
    {
        assert.strictEqual(scalar.degreesToRadians(180), Math.PI);
        assert.strictEqual(scalar.radiansToDegrees(Math.PI), 180);
    });

    test("Matrix", () =>
    {
        assert.deepStrictEqual(Matrix.fromAxisAngleDegrees(m(), axis, 37), Matrix.fromAxisAngle(m(), axis, r(37)));
        assert.deepStrictEqual(Matrix.fromXRotationDegrees(m(), 37), Matrix.fromXRotation(m(), r(37)));
        assert.deepStrictEqual(Matrix.fromYRotationDegrees(m(), 37), Matrix.fromYRotation(m(), r(37)));
        assert.deepStrictEqual(Matrix.fromZRotationDegrees(m(), 37), Matrix.fromZRotation(m(), r(37)));
        assert.deepStrictEqual(Matrix.perspectiveZODegrees(m(), 60, 1.5, 0.1, 100), Matrix.perspectiveZO(m(), r(60), 1.5, 0.1, 100));
        // Negative control: the degree value read as radians gives another matrix.
        assert.notDeepStrictEqual(Matrix.fromXRotationDegrees(m(), 37), Matrix.fromXRotation(m(), 37));
    });

    test("Quaternion", () =>
    {
        assert.deepStrictEqual(Quaternion.setAxisAngleDegrees(q(), axis, 37), Quaternion.setAxisAngle(q(), axis, r(37)));
        assert.deepStrictEqual(Quaternion.fromYawPitchRollDegrees(q(), 10, 20, 30), Quaternion.fromYawPitchRoll(q(), r(10), r(20), r(30)));
        const unit = Quaternion.fromYawPitchRoll(q(), r(10), r(20), r(30));
        const a = new Float32Array(3), b = new Float32Array(3);
        assert.strictEqual(Quaternion.getAxisAngleDegrees(a, unit), scalar.radiansToDegrees(Quaternion.getAxisAngle(b, unit)));
        const radians = Quaternion.toYawPitchRoll(new Float32Array(3), unit);
        const degrees = Quaternion.toYawPitchRollDegrees(new Float32Array(3), unit);
        for (let i = 0; i < 3; i++) assert.strictEqual(degrees[i], Math.fround(scalar.radiansToDegrees(radians[i])));
    });
});
