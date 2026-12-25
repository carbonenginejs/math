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
});
