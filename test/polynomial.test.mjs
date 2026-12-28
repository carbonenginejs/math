import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { polynomial } from "../src/index.js";

describe("polynomial.solveQuadratic", () =>
{
    test("two roots, (-b + sqrt(D)) / 2a first", () =>
    {
        const out = new Float64Array(2);
        // (x - 1)(x - 3)
        assert.strictEqual(polynomial.solveQuadratic(out, 1, -4, 3), true);
        assert.deepStrictEqual(Array.from(out), [ 3, 1 ]);
        // a negative a turns the order round: -(x - 1)(x - 3)
        assert.strictEqual(polynomial.solveQuadratic(out, -1, 4, -3), true);
        assert.deepStrictEqual(Array.from(out), [ 1, 3 ]);
    });

    test("a zero discriminant gives the root twice", () =>
    {
        const out = new Float64Array(2);
        assert.strictEqual(polynomial.solveQuadratic(out, 1, -4, 4), true);
        assert.deepStrictEqual(Array.from(out), [ 2, 2 ]);
    });

    test("a negative discriminant returns false and leaves out alone", () =>
    {
        const out = new Float64Array([ 7, 8 ]);
        assert.strictEqual(polynomial.solveQuadratic(out, 1, 0, 1), false);
        assert.deepStrictEqual(Array.from(out), [ 7, 8 ]);
    });

    test("a of 0 solves the linear equation (Carbon known defect CE-509, fixed)", () =>
    {
        const out = new Float64Array([ 7, 8 ]);
        // 2x - 6 = 0. Carbon falls through to (-b +- |b|) * 0.5 / 0: NaN and -Infinity here.
        assert.strictEqual(polynomial.solveQuadratic(out, 0, 2, -6), true);
        assert.deepStrictEqual(Array.from(out), [ 3, 3 ]);
        assert.strictEqual(polynomial.solveQuadratic(out, 0, -4, -6), true);
        assert.deepStrictEqual(Array.from(out), [ -1.5, -1.5 ]);
    });

    test("a and b of 0 returns false and leaves out alone", () =>
    {
        const out = new Float64Array([ 7, 8 ]);
        assert.strictEqual(polynomial.solveQuadratic(out, 0, 0, 5), false);
        assert.strictEqual(polynomial.solveQuadratic(out, 0, 0, 0), false);
        assert.deepStrictEqual(Array.from(out), [ 7, 8 ]);
    });

    test("writes a plain array too", () =>
    {
        const out = [ 0, 0 ];
        assert.strictEqual(polynomial.solveQuadratic(out, 2, 0, -8), true);
        assert.deepStrictEqual(out, [ 2, -2 ]);
    });
});
