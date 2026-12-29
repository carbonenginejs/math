// Ported from math\tests\Float16.cpp (gtest). Same test names for
// the three ported suites; the remaining tests are JS-added and prove the conversion
// matches Carbon's src\Float16.cpp branch conversion across the special values:
// zeros, subnormals, infinities, NaN, rounding at mantissa boundaries, and Carbon's
// deliberate quirks (only 0x7fff/0xffff decode as NaN; [65520, 131072) encodes with
// exponent 31), plus an exhaustive decode->encode roundtrip over every finite half.

import { test } from "node:test";
import assert from "node:assert/strict";
import { Float_16 } from "../src/Float_16.js";
import { Vector2_16 } from "../src/Vector2_16.js";
import { Vector3_16 } from "../src/Vector3_16.js";
import { Vector4_16 } from "../src/Vector4_16.js";

const f32 = Math.fround;
const to16 = Float_16.float32To16;
const to32 = Float_16.float16To32;

test("Float16.ConstructFromFloat", () =>
{
    assert.equal(to16(0), 0);
    assert.equal(to16(-0), 0x8000);
    assert.equal(to16(1), 0x3c00);
    assert.equal(to16(-1), 0x3c00 | 0x8000);
});

test("Float16.From32To16To32", () =>
{
    assert.ok(Object.is(to32(to16(0)), 0));
    assert.ok(Object.is(to32(to16(-0)), -0));
    assert.equal(to32(to16(1)), 1);
    assert.equal(to32(to16(-1)), -1);
    assert.ok(Number.isNaN(to32(to16(NaN))));
});

test("Float16.Comparisons", () =>
{
    assert.ok(to16(0) === to16(0));
    assert.ok(to16(1) === to16(1));
    assert.ok(to16(-1) === to16(-1));
    assert.ok(to16(NaN) === to16(NaN));

    assert.ok(!(to16(-0) === to16(0)));
    assert.ok(!(to16(1) === to16(0)));
    assert.ok(!(to16(0) === to16(1)));
    assert.ok(!(to16(-1) === to16(1)));

    assert.ok(!(to16(0) !== to16(0)));
    assert.ok(!(to16(1) !== to16(1)));
    assert.ok(!(to16(-1) !== to16(-1)));
    assert.ok(!(to16(NaN) !== to16(NaN)));

    assert.ok(to16(-0) !== to16(0));
    assert.ok(to16(1) !== to16(0));
    assert.ok(to16(0) !== to16(1));
    assert.ok(to16(-1) !== to16(1));

    assert.ok(Float_16.exactEquals(to16(NaN), to16(NaN)));
    assert.ok(!Float_16.exactEquals(to16(-0), to16(0)));
});

test("Float16.SpecialValueEncoding (JS-added)", () =>
{
    assert.equal(to16(Infinity), 0x7fff);      // Carbon encodes INF as 0x7fff, not 0x7c00
    assert.equal(to16(-Infinity), 0xffff);
    assert.equal(to16(NaN), 0x7fff);
    assert.equal(to16(65504), 0x7bff);         // largest finite half
    assert.equal(to16(65520), 0x7c00);         // rounds up into exponent 31
    assert.equal(to16(65536), 0x7c00);
    assert.equal(to16(100000), 0x7e1a);        // Carbon quirk: exponent 31 with mantissa bits
    assert.equal(to16(131072), 0x7fff);        // exponent > 31 -> INF pattern
    assert.equal(to16(-131072), 0xffff);
});

test("Float16.SubnormalEncoding (JS-added)", () =>
{
    assert.equal(to16(Math.pow(2, -24)), 0x0001);          // smallest subnormal
    assert.equal(to16(-Math.pow(2, -24)), 0x8001);
    assert.equal(to16(Math.pow(2, -25)), 0x0000);          // ties to even -> 0
    assert.equal(to16(Math.pow(2, -26)), 0x0000);          // too small
    assert.equal(to16(1023 * Math.pow(2, -24)), 0x03ff);   // largest subnormal
    assert.equal(to16(Math.pow(2, -14)), 0x0400);          // smallest normal
});

test("Float16.RoundHalfToEvenAtMantissaBoundaries (JS-added)", () =>
{
    assert.equal(to16(1 + 1 / 1024), 0x3c01);   // exactly representable
    assert.equal(to16(1 + 1 / 2048), 0x3c00);   // tie, even mantissa -> down
    assert.equal(to16(1 + 3 / 2048), 0x3c02);   // tie, odd mantissa -> up
    assert.equal(to16(f32(1 + 1 / 4096)), 0x3c00); // below the tie -> down
    assert.equal(to16(f32(1 + 3 / 4096)), 0x3c01); // above the tie -> up
});

test("Float16.Decoding (JS-added)", () =>
{
    assert.equal(to32(0x3c00), 1);
    assert.equal(to32(0xbc00), -1);
    assert.equal(to32(0x0001), Math.pow(2, -24));
    assert.equal(to32(0x03ff), 1023 * Math.pow(2, -24));
    assert.equal(to32(0x7bff), 65504);
    assert.equal(to32(0x7c00), 65536);          // Carbon quirk: not Infinity
    assert.ok(Number.isNaN(to32(0x7fff)));
    assert.ok(Number.isNaN(to32(0xffff)));
    assert.ok(Object.is(to32(0x8000), -0));
});

test("Float16.ExhaustiveDecodeEncodeRoundTrip (JS-added)", () =>
{
    // Every finite half (exponent < 31), both signs, must survive decode -> encode
    for (let u = 0; u <= 0x7bff; u++)
    {
        assert.equal(to16(to32(u)), u, `0x${u.toString(16)}`);
        const n = (u | 0x8000) >>> 0;
        assert.equal(to16(to32(n)), n, `0x${n.toString(16)}`);
    }
});

test("Float16.DecodingIEEE (JS-added)", () =>
{
    const ieee = Float_16.float16To32IEEE;
    assert.equal(ieee(0x3c00), 1);
    assert.equal(ieee(0xc000), -2);
    assert.equal(ieee(0x3555), 0.333251953125);
    assert.equal(ieee(0x7bff), 65504);
    assert.equal(ieee(0x0001), 2 ** -24);
    assert.ok(Object.is(ieee(0x8000), -0));
    // An all-ones exponent is infinity, or NaN with a fraction; Carbon's own half decodes these as numbers or NaN.
    assert.equal(ieee(0x7c00), Infinity);
    assert.equal(ieee(0xfc00), -Infinity);
    assert.ok(Number.isNaN(ieee(0x7e00)));
    assert.notEqual(to32(0x7c00), Infinity);
    // Every finite half decodes as Carbon's does.
    for (let word = 0; word < 0x10000; word++)
    {
        if (((word >> 10) & 0x1f) === 0x1f) continue;
        assert.ok(Object.is(ieee(word), to32(word)), "word " + word);
    }
});

test("Float16.PackedVectors (JS-added)", () =>
{
    const v2 = Vector2_16.set(Vector2_16.create(), 1, -2);
    assert.deepEqual(Array.from(v2), [0x3c00, 0xc000]);
    const outV2 = Vector2_16.toVector2(new Float32Array(2), v2);
    assert.deepEqual(Array.from(outV2), [1, -2]);

    const v3 = Vector3_16.fromVector3(Vector3_16.create(), new Float32Array([0.5, 65504, Math.pow(2, -24)]));
    const outV3 = Vector3_16.toVector3(new Float32Array(3), v3);
    assert.deepEqual(Array.from(outV3), [0.5, 65504, Math.pow(2, -24)]);

    const v4 = Vector4_16.set(Vector4_16.create(), 0, -0, 1.5, -1.5);
    assert.deepEqual(Array.from(v4), [0x0000, 0x8000, 0x3e00, 0xbe00]);
    const outV4 = Vector4_16.toVector4(new Float32Array(4), v4);
    assert.deepEqual(Array.from(outV4), [0, -0, 1.5, -1.5]);
});

// Carbon's branch conversions as Float16.cpp writes them, on numbers: the reference the tests below hold the
// library's conversions to.

function carbonFloat32To16(value)
{
    const bitsF = new Float32Array(1), bitsU = new Uint32Array(bitsF.buffer);
    const inF = f32(value);
    const sign = (inF < 0 || Object.is(inF, -0)) ? 1 : 0;
    let tmp = Math.abs(inF);
    let exp = 0;

    if (inF === Infinity || inF === -Infinity) return sign ? 0xffff : 0x7fff;
    if (Number.isNaN(inF))
    {
        bitsF[0] = value;
        return bitsU[0] >>> 31 ? 0xffff : 0x7fff;
    }
    if (inF === 0) return sign ? 0x8000 : 0x0000;

    while (tmp < 1024)
    {
        tmp *= 2;
        exp--;
    }
    while (tmp >= 2048)
    {
        tmp /= 2;
        exp++;
    }

    exp += 10;
    exp += 15;

    const origexp = exp;

    let mantissa = Math.floor(tmp);
    if ((tmp - mantissa === 0.5 && mantissa % 2 === 1) || (tmp - mantissa > 0.5)) mantissa++;
    if (mantissa === 2048)
    {
        mantissa = 1024;
        exp++;
    }

    let ret;
    if (exp > 31)
    {
        ret = 0x7fff;
    }
    else if (exp <= 0)
    {
        if (exp < -11) return sign ? 0x8000 : 0x0000;
        exp = origexp;
        mantissa = Math.floor(tmp * 8192);
        mantissa = mantissa >>> (1 - exp);
        mantissa -= ~(mantissa >>> 13) & 1;
        mantissa = mantissa >>> 12;
        const rounding = mantissa & 1;
        mantissa = mantissa >>> 1;
        ret = mantissa + rounding;
    }
    else
    {
        ret = (exp << 10) | (mantissa & 0x3ff);
    }

    ret |= sign << 15;
    return ret >>> 0;
}

function carbonFloat16To32(value)
{
    const u = value & 0xffff;
    const s = u & 0x8000;
    const e = (u & 0x7c00) >>> 10;
    const m = u & 0x3ff;
    const sgn = s ? -1 : 1;

    if ((u & 0x7fff) === 0x7fff) return NaN;
    if (e === 0) return m === 0 ? sgn * 0 : f32(sgn * Math.pow(2, -14) * (m / 1024));
    return f32(sgn * Math.pow(2, e - 15) * (1 + m / 1024));
}

test("Float16.EncodingMatchesCarbonBranchConversion (JS-added)", () =>
{
    const value = new Float32Array(1), bits = new Uint32Array(value.buffer);
    const check = pattern =>
    {
        bits[0] = pattern;
        const expected = carbonFloat32To16(value[0]);
        if (to16(value[0]) !== expected) assert.equal(to16(value[0]), expected, `0x${pattern.toString(16)}`);
    };

    // A sample of all 2^32 float32 bit patterns: every 65521st.
    for (let pattern = 0; pattern < 2 ** 32; pattern += 65521) check(pattern);

    // Every sign and exponent, with the fractions on and beside each rounding boundary.
    const fractions = [
        0, 1, 0xfff, 0x1000, 0x1001, 0x1fff, 0x2000, 0x2001, 0x2fff, 0x3000, 0x3001,
        0x3ff000, 0x400000, 0x7fdfff, 0x7fe000, 0x7fefff, 0x7ff000, 0x7ff001, 0x7fffff
    ];
    for (let high = 0; high < 512; high++)
    {
        for (let i = 0; i < fractions.length; i++) check((high * 0x800000 + fractions[i]) >>> 0);
    }

    // Every fraction of the exponents whose halves are denormal or round up into the next exponent.
    for (const exponent of [ 101, 102, 103, 112, 113, 143, 144 ])
    {
        for (let fraction = 0; fraction < 0x800000; fraction += 37) check((exponent * 0x800000 + fraction) >>> 0);
    }

    // A number that is not a float32 is rounded to one first.
    for (const number of [ 1 / 3, -1 / 3, 1e300, -1e300, 1e-300, 65519.999999, 2 ** -25 * (1 + 2 ** -40), "1.5", undefined ])
    {
        assert.equal(to16(number), carbonFloat32To16(number), String(number));
    }
});

test("Float16.DecodingMatchesCarbonBranchConversionForEveryHalf (JS-added)", () =>
{
    const ieee = Float_16.float16To32IEEE;
    const value = new Float32Array(1), bits = new Uint32Array(value.buffer);
    for (let word = 0; word < 0x10000; word++)
    {
        const expected = carbonFloat16To32(word), decoded = to32(word);
        if (!Object.is(decoded, expected)) assert.ok(Object.is(decoded, expected), `0x${word.toString(16)}`);

        const exponent = (word >> 10) & 0x1f, fraction = word & 0x3ff, sign = word & 0x8000 ? -1 : 1;
        const expectedIEEE = exponent === 0x1f
            ? (fraction === 0 ? sign * Infinity : NaN)
            : exponent === 0 ? sign * fraction * 2 ** -24 : sign * (0x400 + fraction) * 2 ** (exponent - 25);
        if (!Object.is(ieee(word), expectedIEEE)) assert.ok(Object.is(ieee(word), expectedIEEE), `IEEE 0x${word.toString(16)}`);

        // Bits above the low sixteen are ignored.
        if (!Object.is(to32(word + 0x30000), expected)) assert.ok(false, `high bits 0x${word.toString(16)}`);
        if (!Object.is(ieee(word - 0x10000), expectedIEEE)) assert.ok(false, `IEEE high bits 0x${word.toString(16)}`);
    }

    // The two NaN halves keep their sign in a float32.
    value[0] = to32(0x7fff);
    assert.equal(bits[0], 0x7fc00000);
    value[0] = to32(0xffff);
    assert.equal(bits[0], 0xffc00000);
});

test("Float16.ArrayAndVectorEncodingMatchesFloat32To16 (JS-added)", () =>
{
    const value = new Float32Array(4), bits = new Uint32Array(value.buffer);
    const doubles = new Float64Array(4), plain = [ 0, 0, 0, 0 ];
    const out2 = Vector2_16.create(), out3 = Vector3_16.create(), out4 = Vector4_16.create();
    const check = pattern =>
    {
        // Four floats a call: the pattern, its sign flipped, and the two patterns beside it.
        bits[0] = pattern;
        bits[1] = (pattern ^ 0x80000000) >>> 0;
        bits[2] = (pattern + 1) >>> 0;
        bits[3] = (pattern - 1) >>> 0;
        const expected = [ carbonFloat32To16(value[0]), carbonFloat32To16(value[1]), carbonFloat32To16(value[2]), carbonFloat32To16(value[3]) ];
        let same = true;
        for (let i = 0; i < 4; i++)
        {
            same = same && Float_16.float32To16At(value, i) === expected[i] && to16(value[i]) === expected[i];
        }
        Vector2_16.fromVector2(out2, value);
        same = same && out2[0] === expected[0] && out2[1] === expected[1];
        Vector2_16.set(out2, value[2], value[3]);
        same = same && out2[0] === expected[2] && out2[1] === expected[3];
        Vector3_16.fromVector3(out3, value);
        same = same && out3[0] === expected[0] && out3[1] === expected[1] && out3[2] === expected[2];
        Vector3_16.set(out3, value[3], value[2], value[1]);
        same = same && out3[0] === expected[3] && out3[1] === expected[2] && out3[2] === expected[1];
        Vector4_16.fromVector4(out4, value);
        same = same && out4[0] === expected[0] && out4[1] === expected[1] && out4[2] === expected[2] && out4[3] === expected[3];
        Vector4_16.set(out4, value[3], value[2], value[1], value[0]);
        same = same && out4[0] === expected[3] && out4[1] === expected[2] && out4[2] === expected[1] && out4[3] === expected[0];
        if (!same) assert.fail(`0x${pattern.toString(16)}`);
    };

    // A sample of all 2^32 float32 bit patterns: every 1048573rd.
    for (let pattern = 0; pattern < 2 ** 32; pattern += 1048573) check(pattern);

    // Every sign and exponent, with the fractions on each rounding boundary.
    const fractions = [ 0, 0x1000, 0x1fff, 0x3000, 0x400000, 0x7fefff, 0x7ff000, 0x7fffff ];
    for (let high = 0; high < 512; high++)
    {
        for (let i = 0; i < fractions.length; i++) check((high * 0x800000 + fractions[i]) >>> 0);
    }

    // A source that is not a Float32Array is rounded to float32 first, as float32To16 rounds its argument.
    const numbers = [ 1 / 3, -1e300, 2 ** -25 * (1 + 2 ** -40), 65519.999999 ];
    for (let i = 0; i < 4; i++)
    {
        doubles[i] = numbers[i];
        plain[i] = numbers[i];
    }
    const expected = numbers.map(carbonFloat32To16);
    for (let i = 0; i < 4; i++)
    {
        assert.equal(Float_16.float32To16At(doubles, i), expected[i]);
        assert.equal(Float_16.float32To16At(plain, i), expected[i]);
    }
    assert.deepEqual(Array.from(Vector4_16.fromVector4(out4, doubles)), expected);
    assert.deepEqual(Array.from(Vector4_16.fromVector4(out4, plain)), expected);
    assert.deepEqual(Array.from(Vector3_16.fromVector3(out3, plain)), expected.slice(0, 3));
    assert.deepEqual(Array.from(Vector2_16.fromVector2(out2, doubles)), expected.slice(0, 2));
    assert.deepEqual(Array.from(Vector4_16.set(out4, numbers[0], numbers[1], numbers[2], numbers[3])), expected);

    // The outputs are the arrays handed in.
    assert.equal(Vector2_16.set(out2, 1, 2), out2);
    assert.equal(Vector3_16.fromVector3(out3, value), out3);
    assert.equal(Vector4_16.fromVector4(out4, value), out4);
});
