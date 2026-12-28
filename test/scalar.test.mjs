import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { scalar } from "../src/index.js";

const f32 = Math.fround;

function closeTo(actual, expected, tolerance = 1e-12)
{
    assert.ok(Math.abs(actual - expected) <= tolerance, `expected ${expected}, got ${actual}`);
}

describe("scalar wrapping and mapping", () =>
{
    test("fract is x - floor(x) for either sign", () =>
    {
        assert.strictEqual(scalar.fract(2.25), 0.25);
        assert.strictEqual(scalar.fract(-0.25), 0.75);
        assert.strictEqual(scalar.fract(3), 0);
    });

    test("euclideanModulo wraps into [0, m)", () =>
    {
        assert.strictEqual(scalar.euclideanModulo(5, 3), 2);
        assert.strictEqual(scalar.euclideanModulo(-1, 3), 2);
        assert.strictEqual(scalar.euclideanModulo(-3, 3), 0);
        assert.strictEqual(scalar.euclideanModulo(6, 3), 0);
        assert.strictEqual(scalar.euclideanModulo(0.5, 3), 0.5);
    });

    test("pingPong rises to length and falls back", () =>
    {
        assert.strictEqual(scalar.pingPong(0.5, 2), 0.5);
        assert.strictEqual(scalar.pingPong(2, 2), 2);
        assert.strictEqual(scalar.pingPong(2.5, 2), 1.5);
        assert.strictEqual(scalar.pingPong(4, 2), 0);
        assert.strictEqual(scalar.pingPong(-0.5, 2), 0.5);
        // length defaults to 1
        assert.strictEqual(scalar.pingPong(1.25), 0.75);
    });

    test("wrapAngle wraps to [-PI, PI] and keeps both ends", () =>
    {
        assert.strictEqual(scalar.wrapAngle(1), 1);
        assert.strictEqual(scalar.wrapAngle(Math.PI), Math.PI);
        assert.strictEqual(scalar.wrapAngle(-Math.PI), -Math.PI);
        closeTo(scalar.wrapAngle(1.5 * Math.PI), -0.5 * Math.PI);
        closeTo(scalar.wrapAngle(-1.5 * Math.PI), 0.5 * Math.PI);
        closeTo(scalar.wrapAngle(4 * Math.PI + 0.25), 0.25);
        closeTo(scalar.wrapAngle(-4 * Math.PI - 0.25), -0.25);
    });

    test("wrapAngleDegrees wraps to [-180, 180] and keeps both ends", () =>
    {
        assert.strictEqual(scalar.wrapAngleDegrees(90), 90);
        assert.strictEqual(scalar.wrapAngleDegrees(180), 180);
        assert.strictEqual(scalar.wrapAngleDegrees(-180), -180);
        assert.strictEqual(scalar.wrapAngleDegrees(270), -90);
        assert.strictEqual(scalar.wrapAngleDegrees(-270), 90);
        assert.strictEqual(scalar.wrapAngleDegrees(725), 5);
        assert.strictEqual(scalar.wrapAngleDegrees(540), 180);
    });

    test("remap carries a range onto another without clamping", () =>
    {
        assert.strictEqual(scalar.remap(5, 0, 10, 100, 200), 150);
        assert.strictEqual(scalar.remap(0, 0, 10, 100, 200), 100);
        assert.strictEqual(scalar.remap(10, 0, 10, 100, 200), 200);
        assert.strictEqual(scalar.remap(15, 0, 10, 100, 200), 250);
        // a reversed target range
        assert.strictEqual(scalar.remap(2.5, 0, 10, 1, 0), 0.75);
    });

    test("damp covers the same ground over any split of the step", () =>
    {
        assert.strictEqual(scalar.damp(2, 10, 3, 0), 2);
        closeTo(scalar.damp(2, 10, 3, 0.5), 2 + 8 * (1 - Math.exp(-1.5)));
        const whole = scalar.damp(2, 10, 3, 0.5);
        const halves = scalar.damp(scalar.damp(2, 10, 3, 0.25), 10, 3, 0.25);
        closeTo(halves, whole);
        closeTo(scalar.damp(2, 10, 3, 1000), 10);
    });
});

describe("scalar bits and integers", () =>
{
    test("floatToDword is the inverse of dwordToFloat", () =>
    {
        assert.strictEqual(scalar.floatToDword(1), 0x3f800000);
        assert.strictEqual(scalar.floatToDword(-1), 0xbf800000);
        assert.strictEqual(scalar.floatToDword(0), 0);
        assert.strictEqual(scalar.floatToDword(-0), 0x80000000);
        assert.strictEqual(scalar.floatToDword(Infinity), 0x7f800000);
        // a double is rounded to float first
        assert.strictEqual(scalar.floatToDword(0.1), 0x3dcccccd);
        const words = [ 0x3f800000, 0xc2f6e979, 0x00000001, 0x7f7fffff, 0x80000000 ];
        for (let i = 0; i < words.length; i++)
        {
            assert.strictEqual(scalar.floatToDword(scalar.dwordToFloat(words[i])), words[i]);
        }
    });

    test("gcd and lcm follow std::gcd and std::lcm", () =>
    {
        assert.strictEqual(scalar.gcd(12, 18), 6);
        assert.strictEqual(scalar.gcd(18, 12), 6);
        assert.strictEqual(scalar.gcd(-12, 18), 6);
        assert.strictEqual(scalar.gcd(7, 13), 1);
        assert.strictEqual(scalar.gcd(0, 5), 5);
        assert.strictEqual(scalar.gcd(5, 0), 5);
        assert.strictEqual(scalar.gcd(0, 0), 0);
        assert.strictEqual(scalar.lcm(4, 6), 12);
        assert.strictEqual(scalar.lcm(-4, 6), 12);
        assert.strictEqual(scalar.lcm(16, 12), 48);
        assert.strictEqual(scalar.lcm(0, 6), 0);
        assert.strictEqual(scalar.lcm(6, 0), 0);
    });

    test("isPowerOfTwo", () =>
    {
        assert.strictEqual(scalar.isPowerOfTwo(1), true);
        assert.strictEqual(scalar.isPowerOfTwo(2), true);
        assert.strictEqual(scalar.isPowerOfTwo(1024), true);
        assert.strictEqual(scalar.isPowerOfTwo(0), false);
        assert.strictEqual(scalar.isPowerOfTwo(3), false);
        assert.strictEqual(scalar.isPowerOfTwo(1000), false);
        assert.strictEqual(scalar.isPowerOfTwo(-4), false);
    });
});

describe("scalar ports", () =>
{
    test("equals is Carbon's absolute test under FLOAT_PRECISION_ERROR", () =>
    {
        assert.strictEqual(scalar.equals(1, 1), true);
        assert.strictEqual(scalar.equals(0, 5e-7), true);
        assert.strictEqual(scalar.equals(0, 2e-6), false);
        // strictly less than: a difference of exactly the tolerance is not equal
        assert.strictEqual(scalar.equals(0, f32(1e-6)), false);
        // absolute, not scaled by the values: one float step at 1000 is 6.1e-5
        assert.strictEqual(scalar.equals(1000, f32(1000 + 6.2e-5)), false);
        assert.strictEqual(scalar.equals(1, 1.1, 0.2), true);
        assert.strictEqual(scalar.equals(1, 1.3, 0.2), false);
        assert.strictEqual(scalar.equals(NaN, NaN), false);
    });

    test("hermiteDerivative gives the key tangents at the ends and the slope of hermite between", () =>
    {
        // At the first key the slope is its right tangent, at the second its left tangent.
        assert.strictEqual(scalar.hermiteDerivative(1, 0.3, 5, -0.2, 0, 2), f32(0.3));
        assert.strictEqual(scalar.hermiteDerivative(1, 0.3, 5, -0.2, 2, 2), f32(-0.2));
        // Carbon's steps at s = 0.25 over a length of 2, by hand: c1 = -1.125, c3 = 0.1875, c4 = -0.3125.
        const expected = f32((1 * -1.125 + 5 * 1.125 + f32(0.3 * 2) * 0.1875 + f32(-0.2 * 2) * -0.3125) / 2);
        assert.strictEqual(scalar.hermiteDerivative(1, 0.3, 5, -0.2, 0.5, 2), expected);
        // Against a central difference of hermite.
        const h = 1e-2;
        for (let t = 0.25; t < 2; t += 0.25)
        {
            const slope = (scalar.hermite(1, 0.3, 5, -0.2, t + h, 2) - scalar.hermite(1, 0.3, 5, -0.2, t - h, 2)) / (2 * h);
            closeTo(scalar.hermiteDerivative(1, 0.3, 5, -0.2, t, 2), slope, 1e-3);
        }
        // A straight segment has its chord's slope everywhere.
        closeTo(scalar.hermiteDerivative(0, 2, 8, 2, 1.3, 4), 2, 1e-6);
    });
});
