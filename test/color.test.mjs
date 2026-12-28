// Carbon's gtest file math\tests\Color.cpp contains NO TEST cases
// (it only pulls in the headers), so there is nothing to port one-to-one. These are
// JS-added tests locking in Color_inline.h behavior: the ARGB uint32 pack/unpack with
// Carbon's exact clamp and +0.5 rounding, the operators, Lerp, and Saturate.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Color } from "../src/Color.js";

const f32 = Math.fround;

function expectFloatEq(expected, actual)
{
    if (Number.isNaN(expected) && Number.isNaN(actual)) return;
    if (expected === actual) return;
    const tol = 1e-6 * Math.max(Math.abs(expected), Math.abs(actual), 1);
    assert.ok(Math.abs(expected - actual) <= tol, `expected ${expected}, got ${actual}`);
}

test("ColorTest.Constructors", () =>
{
    const c0 = Color.create();
    assert.ok(Color.exactEquals(c0, Color.fromValues(0, 0, 0, 0)));

    const c1 = Color.fromValues(0.25, 0.5, 0.75, 1);
    assert.equal(c1[0], 0.25);
    assert.equal(c1[1], 0.5);
    assert.equal(c1[2], 0.75);
    assert.equal(c1[3], 1);

    const c2 = Color.copy(Color.create(), c1);
    assert.ok(Color.exactEquals(c2, c1));
});

test("ColorTest.ToUint32PackRoundingAndClamping", () =>
{
    assert.equal(Color.toUint32(Color.fromValues(0, 0, 0, 0)), 0x00000000);
    assert.equal(Color.toUint32(Color.fromValues(1, 1, 1, 1)), 0xFFFFFFFF);

    // +0.5 truncation rounding: 0.5*255+0.5=128.0 -> 128, 0.25*255+0.5=64.25 -> 64,
    // 0.75*255+0.5=191.75 -> 191
    assert.equal(Color.toUint32(Color.fromValues(0.5, 0.25, 0.75, 1)), 0xFF8040BF);

    // out-of-range clamps before conversion
    assert.equal(Color.toUint32(Color.fromValues(1.5, -0.5, 2, -1)), 0x00FF00FF);
});

test("ColorTest.FromUint32Unpack", () =>
{
    const f = f32(1 / 255);
    const c = Color.fromUint32(Color.create(), 0x80FF00FF);
    assert.equal(c[0], 1);              // R = 0xFF: fround(fround(1/255) * 255) == 1
    assert.equal(c[1], 0);              // G = 0x00
    assert.equal(c[2], 1);              // B = 0xFF
    assert.equal(c[3], f32(f * 128));   // A = 0x80
});

test("ColorTest.Uint32RoundTripsAllByteValues", () =>
{
    const c = Color.create();
    for (let v = 0; v <= 255; v++)
    {
        const packed = ((v << 24) | (v << 16) | (v << 8) | v) >>> 0;
        Color.fromUint32(c, packed);
        assert.equal(Color.toUint32(c), packed, `byte value ${v}`);
    }
});

test("ColorTest.Operators", () =>
{
    const a = Color.fromValues(0.1, 0.2, 0.3, 0.4);
    const b = Color.fromValues(0.4, 0.3, 0.2, 0.1);

    const sum = Color.add(Color.create(), a, b);
    expectFloatEq(0.5, sum[0]);
    expectFloatEq(0.5, sum[1]);
    expectFloatEq(0.5, sum[2]);
    expectFloatEq(0.5, sum[3]);

    const diff = Color.subtract(Color.create(), sum, b);
    expectFloatEq(a[0], diff[0]);
    expectFloatEq(a[1], diff[1]);
    expectFloatEq(a[2], diff[2]);
    expectFloatEq(a[3], diff[3]);

    const scaled = Color.scale(Color.create(), a, 2);
    expectFloatEq(0.2, scaled[0]);
    expectFloatEq(0.8, scaled[3]);

    const divided = Color.divideScalar(Color.create(), scaled, 2);
    expectFloatEq(a[0], divided[0]);
    expectFloatEq(a[3], divided[3]);

    const neg = Color.negate(Color.create(), a);
    assert.equal(neg[0], -a[0]);
    assert.equal(neg[3], -a[3]);

    assert.ok(Color.exactEquals(a, Color.fromValues(0.1, 0.2, 0.3, 0.4)));
    assert.ok(!Color.exactEquals(a, b));
});

test("ColorTest.Lerp", () =>
{
    const red = Color.fromValues(1, 0, 0, 1);
    const blue = Color.fromValues(0, 0, 1, 1);

    const mid = Color.lerp(Color.create(), red, blue, 0.5);
    assert.ok(Color.exactEquals(mid, Color.fromValues(0.5, 0, 0.5, 1)));

    const s0 = Color.lerp(Color.create(), red, blue, 0);
    assert.ok(Color.exactEquals(s0, red));

    const s1 = Color.lerp(Color.create(), red, blue, 1);
    assert.ok(Color.exactEquals(s1, blue));
});

test("ColorTest.Saturate", () =>
{
    const a = Color.fromValues(0.2, 0.4, 0.8, 0.5);

    // saturation == 1 returns the color unchanged
    const same = Color.saturate(Color.create(), a, 1);
    assert.ok(Color.exactEquals(same, a));

    // saturation == 0 collapses rgb to perceived intensity, alpha untouched
    const i = 0.2 * 0.299 + 0.4 * 0.587 + 0.8 * 0.114;
    const grey = Color.saturate(Color.create(), a, 0);
    expectFloatEq(i, grey[0]);
    expectFloatEq(i, grey[1]);
    expectFloatEq(i, grey[2]);
    assert.equal(grey[3], 0.5);

    // negative saturation clamps to 0
    const clamped = Color.saturate(Color.create(), a, -3);
    assert.ok(Color.exactEquals(clamped, grey));

    // saturation > 1 extrapolates away from grey
    const boosted = Color.saturate(Color.create(), a, 2);
    expectFloatEq(i + (0.2 - i) * 2, boosted[0]);
    expectFloatEq(i + (0.4 - i) * 2, boosted[1]);
    expectFloatEq(i + (0.8 - i) * 2, boosted[2]);
    assert.equal(boosted[3], 0.5);
});

test("Color.set writes the four components and returns out", () =>
{
    const out = Color.create();
    assert.equal(Color.set(out, 0.25, 0.5, 0.75, 1), out);
    assert.ok(Color.exactEquals(out, Color.fromValues(0.25, 0.5, 0.75, 1)));
    // opaque black, the colour-field default, needs no function of its own
    assert.deepEqual(Array.from(Color.set(out, 0, 0, 0, 1)), [0, 0, 0, 1]);
});

test("Color.intensity is Saturate's weighted sum in float steps", () =>
{
    const a = Color.fromValues(0.2, 0.4, 0.8, 0.5);
    const expected = f32(f32(f32(a[0] * f32(0.299)) + f32(a[1] * f32(0.587))) + f32(a[2] * f32(0.114)));
    assert.equal(Color.intensity(a), expected);
    // saturation 0 collapses r, g and b to exactly this value
    const grey = Color.saturate(Color.create(), a, 0);
    assert.equal(grey[0], expected);
    assert.equal(grey[1], expected);
    assert.equal(grey[2], expected);
    // white is 1 to within a float, and alpha is not read
    expectFloatEq(1, Color.intensity(Color.fromValues(1, 1, 1, 0)));
});

test("Color.fromSRGB follows Tr2CurveColorMixer::InvertLinearValue", () =>
{
    const reference = (x) => (x < 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4));
    const srgb = Color.fromValues(0.02, 0.5, 1, 0.3);
    const out = Color.fromSRGB(Color.create(), srgb);
    expectFloatEq(reference(0.02), out[0]);
    expectFloatEq(reference(0.5), out[1]);
    expectFloatEq(1, out[2]);
    assert.equal(out[3], srgb[3]);

    // both sides of the 0.04045f break, and the ends
    assert.equal(Color.fromSRGB(Color.create(), Color.fromValues(0, 0, 0, 0))[0], 0);
    expectFloatEq(reference(0.04), Color.fromSRGB(Color.create(), Color.fromValues(0.04, 0, 0, 0))[0]);
    expectFloatEq(reference(0.041), Color.fromSRGB(Color.create(), Color.fromValues(0.041, 0, 0, 0))[0]);

    // aliasing
    const inPlace = Color.copy(Color.create(), srgb);
    assert.equal(Color.fromSRGB(inPlace, inPlace), inPlace);
    assert.ok(Color.exactEquals(inPlace, out));

    // not the 2.2 power curve
    assert.notEqual(out[1], Color.gammaToLinear(Color.create(), srgb)[1]);
});

test("Color.toSRGB is the inverse of fromSRGB", () =>
{
    const reference = (x) => (x < 0.0031308 ? x * 12.92 : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
    const linear = Color.fromValues(0.001, 0.2, 1, 0.7);
    const out = Color.toSRGB(Color.create(), linear);
    expectFloatEq(reference(0.001), out[0]);
    expectFloatEq(reference(0.2), out[1]);
    expectFloatEq(1, out[2]);
    assert.equal(out[3], linear[3]);

    for (let i = 0; i <= 64; i++)
    {
        const c = Color.fromValues(i / 64, i / 64, i / 64, 1);
        const round = Color.fromSRGB(Color.create(), Color.toSRGB(Color.create(), c));
        assert.ok(Math.abs(round[0] - c[0]) <= 2e-6, `${c[0]} came back as ${round[0]}`);
    }

    const inPlace = Color.copy(Color.create(), linear);
    assert.equal(Color.toSRGB(inPlace, inPlace), inPlace);
    assert.ok(Color.exactEquals(inPlace, out));
});

test("Color.fromHSV follows HSVtoRGB's six sectors", () =>
{
    const rgb = (h, s, v) => Array.from(Color.fromHSV(new Float32Array(3), [h, s, v]));
    assert.deepEqual(rgb(0, 1, 1), [1, 0, 0]);
    assert.deepEqual(rgb(60, 1, 1), [1, 1, 0]);
    assert.deepEqual(rgb(120, 1, 1), [0, 1, 0]);
    assert.deepEqual(rgb(180, 1, 1), [0, 1, 1]);
    assert.deepEqual(rgb(240, 1, 1), [0, 0, 1]);
    assert.deepEqual(rgb(300, 1, 1), [1, 0, 1]);
    // the sector is taken modulo 6 (the fix for CE-507): 360 is red, as 0 is, and hues above 360 wrap
    assert.deepEqual(rgb(360, 1, 1), [1, 0, 0]);
    assert.deepEqual(rgb(480, 1, 1), [0, 1, 0]);
    assert.deepEqual(rgb(570, 0.5, 0.5), [0.25, 0.375, 0.5]);
    assert.deepEqual(rgb(210, 0.5, 0.5), [0.25, 0.375, 0.5]);

    // saturation 0 is nudged to 1e-9f, which float arithmetic absorbs: grey
    assert.deepEqual(rgb(77, 0, 0.5), [0.5, 0.5, 0.5]);

    // r, g and b only: alpha is left alone; out may be the input
    const c = Color.fromValues(120, 1, 1, 0.25);
    assert.equal(Color.fromHSV(c, c), c);
    assert.deepEqual(Array.from(c), [0, 1, 0, 0.25]);
});

test("Color.toHSV follows RGBtoHSV", () =>
{
    const hsv = (r, g, b) => Array.from(Color.toHSV(new Float32Array(3), [r, g, b]));
    assert.deepEqual(hsv(1, 0, 0), [0, 1, 1]);
    assert.deepEqual(hsv(0, 1, 0), [120, 1, 1]);
    assert.deepEqual(hsv(0, 0, 1), [240, 1, 1]);
    assert.deepEqual(hsv(1, 0, 1), [300, 1, 1]);
    assert.deepEqual(hsv(0.25, 0.375, 0.5), [210, 0.5, 0.5]);
    // grey and black: hue 0, saturation 0
    assert.deepEqual(hsv(0.5, 0.5, 0.5), [0, 0, 0.5]);
    assert.deepEqual(hsv(0, 0, 0), [0, 0, 0]);

    // round trip through fromHSV, and out may be the input
    const c = Color.fromValues(0.2, 0.6, 0.9, 1);
    const back = Color.fromHSV(new Float32Array(3), Color.toHSV(new Float32Array(3), c));
    expectFloatEq(c[0], back[0]);
    expectFloatEq(c[1], back[1]);
    expectFloatEq(c[2], back[2]);
    const v = new Float32Array([1, 0, 1]);
    assert.equal(Color.toHSV(v, v), v);
    assert.deepEqual(Array.from(v), [300, 1, 1]);
});
