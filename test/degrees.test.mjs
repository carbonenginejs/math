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

    test("scalar conversions, stored as floats, are within one float step of the multiply and divide", () =>
    {
        const bits = new Uint32Array(3), floats = new Float32Array(bits.buffer);
        let compared = 0, state = 99;
        const check = x =>
        {
            const pairs = [ scalar.degreesToRadians(x), x * Math.PI / 180, scalar.radiansToDegrees(x), x * 180 / Math.PI ];
            for (let i = 0; i < 4; i += 2)
            {
                floats[1] = pairs[i];
                floats[2] = pairs[i + 1];
                if (Number.isNaN(floats[1]) && Number.isNaN(floats[2])) continue;
                // Bits one apart are neighbouring floats when the signs agree; of zeros, both are the same zero here.
                if (Math.abs(bits[1] - bits[2]) > 1) assert.fail(`${x}: ${pairs[i]} against ${pairs[i + 1]}`);
            }
            compared++;
        };
        // Every 9973rd float bit pattern, and beside each a double that is not a float.
        for (let b = 0; b < 2 ** 32; b += 9973)
        {
            bits[0] = b;
            check(floats[0]);
            state = Math.imul(state, 1103515245) + 12345 >>> 0;
            check(floats[0] * (1 + state * 2 ** -56));
        }
        for (let degrees = -720; degrees <= 720; degrees++) check(degrees);
        assert.ok(compared > 860000);
    });
});
