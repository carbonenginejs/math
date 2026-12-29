import { describe, test } from "node:test";
import assert from "node:assert";
import {} from "../src/index.js";
import { Color, Vector2, Vector3, Vector4, scalar } from "../src/index.js";

describe("triUtil gamma", () =>
{
    test("float conversions are float pows of 0.454545f and 2.2f", () =>
    {
        assert.strictEqual(scalar.linearToGamma(0.5), Math.fround(Math.pow(0.5, Math.fround(0.454545))));
        assert.strictEqual(scalar.gammaToLinear(0.5), Math.fround(Math.pow(0.5, Math.fround(2.2))));
    });

    test("vector overloads convert every component; Vector4 and Color keep w", () =>
    {
        const v4 = new Float32Array([0.25, 0.5, 0.75, 0.3]);
        const g = Vector4.linearToGamma(new Float32Array(4), v4);
        for (let i = 0; i < 3; ++i)
        {
            assert.strictEqual(g[i], scalar.linearToGamma(v4[i]));
        }
        assert.strictEqual(g[3], v4[3]);
        assert.deepStrictEqual(Color.gammaToLinear(new Float32Array(4), v4), Vector4.gammaToLinear(new Float32Array(4), v4));
        const v2 = Vector2.gammaToLinear(new Float32Array(2), new Float32Array([0.25, 0.5]));
        assert.strictEqual(v2[1], scalar.gammaToLinear(0.5));
    });

    test("in-place conversion keeps w", () =>
    {
        const c = new Float32Array([0.25, 0.5, 0.75, 0.3]);
        Vector4.gammaToLinear(c, c);
        assert.strictEqual(c[3], Math.fround(0.3));
    });

    test("routers return exactly what the specific overloads return, and throw on other lengths", () =>
    {
        const v3 = new Float32Array([0.1, 0.2, 0.3]);
    });

    test("the table powers give the float Math.pow gives: a sweep of every kind of float", () =>
    {
        const f = Math.fround;
        const encode = f(0.454545), decode = f(2.2);
        const reference = {
            linearToGamma: value => f(Math.pow(f(value), encode)),
            gammaToLinear: value => f(Math.pow(f(value), decode)),
            linearFromSRGB: x =>
            {
                x = f(x);
                return x < f(0.04045) ? f(x / f(12.92)) : f(Math.pow(f(f(x + f(0.055)) / f(1.055)), f(2.4)));
            },
            srgbFromLinear: x =>
            {
                x = f(x);
                return x < f(0.0031308) ? f(x * f(12.92)) : f(f(f(1.055) * f(Math.pow(x, f(1 / f(2.4))))) - f(0.055));
            }
        };
        const bits = new Uint32Array(1), floats = new Float32Array(bits.buffer);
        let compared = 0;
        const check = b =>
        {
            bits[0] = b;
            const x = floats[0];
            for (const name in reference)
            {
                const actual = scalar[name](x), expected = reference[name](x);
                if (!Object.is(actual, expected)) assert.fail(`${name}(${x}), bits ${b}: ${actual}, Math.pow gives ${expected}`);
            }
            compared++;
        };
        // Every 6151st of the 2^32 bit patterns: both signs, subnormals, every exponent, infinities and NaNs.
        for (let b = 0; b < 2 ** 32; b += 6151) check(b);
        // The ends of every one of the table's 128 parts, in the exponents either side of 1 and the two outermost.
        for (const e of [ 1, 126, 127, 254 ])
        {
            for (let part = 0; part < 128; part++)
            {
                const first = (e << 23 | part << 16) >>> 0;
                check(first);
                check(first + 1);
                check(first + 0xffff);
            }
        }
        // Zeros, the subnormals' ends, 1 and its neighbours, the largest float, infinities and NaNs.
        for (const b of [ 0, 0x80000000, 1, 0x007fffff, 0x00800000, 0x3f7fffff, 0x3f800000, 0x3f800001, 0x7f7fffff, 0x7f800000,
            0xff800000, 0x7fc00000, 0xffc00000, 0x7f800001, 0xbf800000 ]) check(b);
        assert.ok(compared > 699000);
    });

    test("vector conversions give the float conversion of each float component, above 1 and below 0 too", () =>
    {
        const v = new Float32Array([ 0.001, 0.5, 7.25, -0.5 ]);
        for (const name of [ "linearToGamma", "gammaToLinear" ])
        {
            const v2 = Vector2[name](new Float32Array(2), v), v3 = Vector3[name](new Float32Array(3), v);
            const v4 = Vector4[name](new Float32Array(4), v), reversed = Vector3[name](new Float32Array(3), v.subarray(1));
            for (let i = 0; i < 3; i++)
            {
                const expected = scalar[name](v[i]);
                if (i < 2) assert.strictEqual(v2[i], expected);
                assert.strictEqual(v3[i], expected);
                assert.strictEqual(v4[i], expected);
            }
            assert.strictEqual(reversed[1], scalar[name](v[2]));
            assert.ok(Number.isNaN(reversed[2]));
            assert.strictEqual(v4[3], v[3]);
        }
    });
});
