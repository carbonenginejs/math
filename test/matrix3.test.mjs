// Matrix3 is ours, shaped after gl-matrix's mat3 on the same nine floats. It is row-vector, as Matrix is: a
// composition is gl-matrix's with the operands swapped, and each test of one says so.
import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { Matrix, Matrix3, Quaternion, Vector3, scalar } from "../src/index.js";

const closeTo = (actual, expected, tolerance = 1e-6) =>
{
    assert.equal(actual.length, expected.length);
    for (let i = 0; i < expected.length; i++) assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance, `[${i}] ${actual[i]} vs ${expected[i]}`);
};

const m3 = () => new Float32Array(9);
const a = () => Matrix3.fromValues(2, -1, 0.5, 3, 4, -2, 0.25, 1, 5);
const b = () => Matrix3.fromValues(-1, 2, 3, 0.5, -4, 1, 2, 0.75, -3);

/** A 2D point as a row vector times a Matrix3: [x, y, 1] * m. */
const transformPoint = (p, m) => [ p[0] * m[0] + p[1] * m[3] + m[6], p[0] * m[1] + p[1] * m[4] + m[7] ];

describe("Matrix3", () =>
{
    test("fromValues and set fill row by row, and identity resets", () =>
    {
        const m = Matrix3.fromValues(1, 2, 3, 4, 5, 6, 7, 8, 9);
        assert.deepEqual([ ...m ], [ 1, 2, 3, 4, 5, 6, 7, 8, 9 ]);
        const out = m3();
        assert.equal(Matrix3.set(out, 9, 8, 7, 6, 5, 4, 3, 2, 1), out);
        assert.deepEqual([ ...out ], [ 9, 8, 7, 6, 5, 4, 3, 2, 1 ]);
        assert.equal(Matrix3.identity(out), out);
        assert.deepEqual([ ...out ], [ ...Matrix3.create() ]);
    });

    test("fromMatrix takes a Matrix's three basis rows", () =>
    {
        const m = Matrix.set(new Float32Array(16), 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16);
        assert.deepEqual([ ...Matrix3.fromMatrix(m3(), m) ], [ 1, 2, 3, 5, 6, 7, 9, 10, 11 ]);
    });

    test("fromQuat is the upper 3x3 of Matrix.fromQuat", () =>
    {
        const q = Quaternion.normalize(new Float32Array(4), Float32Array.of(0.2, -0.4, 0.3, 0.8));
        const expected = Matrix3.fromMatrix(m3(), Matrix.fromQuat(new Float32Array(16), q));
        assert.deepEqual([ ...Matrix3.fromQuat(m3(), q) ], [ ...expected ]);
    });

    test("fromRotation is the upper 3x3 of Matrix.fromZRotation, and has a Degrees form", () =>
    {
        const expected = Matrix3.fromMatrix(m3(), Matrix.fromZRotation(new Float32Array(16), 0.7));
        assert.deepEqual([ ...Matrix3.fromRotation(m3(), 0.7) ], [ ...expected ]);
        assert.deepEqual([ ...Matrix3.fromRotationDegrees(m3(), 37) ], [ ...Matrix3.fromRotation(m3(), scalar.degreesToRadians(37)) ]);
        // A quarter turn takes +X to +Y.
        closeTo(transformPoint([ 1, 0 ], Matrix3.fromRotation(m3(), Math.PI / 2)), [ 0, 1 ]);
    });

    test("fromTranslation, fromScaling and projection", () =>
    {
        assert.deepEqual([ ...Matrix3.fromTranslation(m3(), [ 4, -5 ]) ], [ 1, 0, 0, 0, 1, 0, 4, -5, 1 ]);
        assert.deepEqual([ ...Matrix3.fromScaling(m3(), [ 4, -5 ]) ], [ 4, 0, 0, 0, -5, 0, 0, 0, 1 ]);
        const projection = Matrix3.projection(m3(), 200, 100);
        closeTo(transformPoint([ 0, 0 ], projection), [ -1, 1 ]);
        closeTo(transformPoint([ 200, 100 ], projection), [ 1, -1 ]);
    });

    test("multiply is Carbon's a * b: a applied first", () =>
    {
        // Hand-computed row-vector product; gl-matrix's mat3.multiply(out, b, a) gives the same nine floats.
        closeTo(Matrix3.multiply(m3(), a(), b()), [ -1.5, 8.375, 3.5, -5, -11.5, 19, 10.25, 0.25, -13.25 ]);
        // Order matters, and reads left to right: translate, then rotate.
        const translate = Matrix3.fromTranslation(m3(), [ 1, 0 ]), rotate = Matrix3.fromRotation(m3(), Math.PI / 2);
        closeTo(transformPoint([ 0, 0 ], Matrix3.multiply(m3(), translate, rotate)), [ 0, 1 ]);
        closeTo(transformPoint([ 0, 0 ], Matrix3.multiply(m3(), rotate, translate)), [ 1, 0 ]);
    });

    test("multiply may write over either operand", () =>
    {
        const expected = Matrix3.multiply(m3(), a(), b());
        const left = a(), right = b();
        assert.deepEqual([ ...Matrix3.multiply(left, left, b()) ], [ ...expected ]);
        assert.deepEqual([ ...Matrix3.multiply(right, a(), right) ], [ ...expected ]);
    });

    test("multiply agrees with Matrix.multiply on the upper 3x3", () =>
    {
        const embed = (m) => Matrix.set(new Float32Array(16), m[0], m[1], m[2], 0, m[3], m[4], m[5], 0, m[6], m[7], m[8], 0, 0, 0, 0, 1);
        const expected = Matrix3.fromMatrix(m3(), Matrix.multiply(new Float32Array(16), embed(a()), embed(b())));
        closeTo(Matrix3.multiply(m3(), a(), b()), expected, 1e-5);
    });

    test("translateBefore, rotateBefore and scaleBefore are the named matrix times m", () =>
    {
        // gl-matrix's mat3.translate(out, m, v), rotate(out, m, rad) and scale(out, m, v).
        const v = [ 3, -2 ];
        closeTo(Matrix3.translateBefore(m3(), v, a()), Matrix3.multiply(m3(), Matrix3.fromTranslation(m3(), v), a()), 1e-5);
        closeTo(Matrix3.rotateBefore(m3(), 0.7, a()), Matrix3.multiply(m3(), Matrix3.fromRotation(m3(), 0.7), a()), 1e-5);
        closeTo(Matrix3.scaleBefore(m3(), v, a()), Matrix3.multiply(m3(), Matrix3.fromScaling(m3(), v), a()), 1e-5);
        assert.deepEqual([ ...Matrix3.rotateBeforeDegrees(m3(), 37, a()) ], [ ...Matrix3.rotateBefore(m3(), scalar.degreesToRadians(37), a()) ]);

        // Negative control: the other order is another matrix.
        const after = Matrix3.multiply(m3(), a(), Matrix3.fromTranslation(m3(), v));
        assert.ok(Math.abs(after[6] - Matrix3.translateBefore(m3(), v, a())[6]) > 1);
    });

    test("translateBefore, rotateBefore and scaleBefore may write over m", () =>
    {
        const v = [ 3, -2 ];
        let m = a();
        assert.deepEqual([ ...Matrix3.translateBefore(m, v, m) ], [ ...Matrix3.translateBefore(m3(), v, a()) ]);
        m = a();
        assert.deepEqual([ ...Matrix3.rotateBefore(m, 0.7, m) ], [ ...Matrix3.rotateBefore(m3(), 0.7, a()) ]);
        m = a();
        assert.deepEqual([ ...Matrix3.scaleBefore(m, v, m) ], [ ...Matrix3.scaleBefore(m3(), v, a()) ]);
    });

    test("transpose, in place too", () =>
    {
        const m = Matrix3.fromValues(1, 2, 3, 4, 5, 6, 7, 8, 9);
        assert.deepEqual([ ...Matrix3.transpose(m3(), m) ], [ 1, 4, 7, 2, 5, 8, 3, 6, 9 ]);
        assert.deepEqual([ ...Matrix3.transpose(m, m) ], [ 1, 4, 7, 2, 5, 8, 3, 6, 9 ]);
    });

    test("determinant, adjoint and invert", () =>
    {
        // 2 * (4*5 + 2*1) + 1 * (3*5 + 2*0.25) + 0.5 * (3*1 - 4*0.25)
        closeTo([ Matrix3.determinant(a()) ], [ 60.5 ], 1e-5);
        const inverse = Matrix3.invert(m3(), a());
        closeTo(Matrix3.multiply(m3(), a(), inverse), Matrix3.create(), 1e-5);
        closeTo(Matrix3.multiply(m3(), inverse, a()), Matrix3.create(), 1e-5);
        // The adjugate is the inverse times the determinant.
        closeTo(Matrix3.adjoint(m3(), a()), Matrix3.multiplyScalar(m3(), inverse, 60.5), 1e-4);
        const m = a();
        assert.deepEqual([ ...Matrix3.invert(m, m) ], [ ...inverse ]);
        const n = a();
        assert.deepEqual([ ...Matrix3.adjoint(n, n) ], [ ...Matrix3.adjoint(m3(), a()) ]);
    });

    test("invert gives a singular matrix back, as Matrix.invert does", () =>
    {
        const singular = Matrix3.fromValues(1, 2, 3, 2, 4, 6, 7, 8, 9);
        assert.equal(Matrix3.determinant(singular), 0);
        assert.deepEqual([ ...Matrix3.invert(m3(), singular) ], [ ...singular ]);
    });

    test("normalFromMatrix is the upper 3x3 of the transposed inverse", () =>
    {
        const q = Quaternion.normalize(new Float32Array(4), Float32Array.of(0.2, -0.4, 0.3, 0.8));
        const m = Matrix.fromScalingRotationTranslation(new Float32Array(16), Vector3.fromValues(2, 3, 4), q, Vector3.fromValues(5, -6, 7));
        const expected = Matrix.transpose(new Float32Array(16), Matrix.invert(new Float32Array(16), m));
        closeTo(Matrix3.normalFromMatrix(m3(), m), Matrix3.fromMatrix(m3(), expected), 1e-6);

        const singular = Matrix.fromScalingValues(new Float32Array(16), 2, 0, 4);
        singular[1] = 5;
        assert.deepEqual([ ...Matrix3.normalFromMatrix(m3(), singular) ], [ 2, 0, 0, 5, 0, 0, 0, 0, 4 ]);
    });

    test("frob, add, subtract, multiplyScalar and multiplyScalarAndAdd", () =>
    {
        assert.equal(Matrix3.frob(Matrix3.fromValues(1, 2, 3, 4, 5, 6, 7, 8, 9)), Math.sqrt(285));
        assert.deepEqual([ ...Matrix3.add(m3(), a(), b()) ], [ 1, 1, 3.5, 3.5, 0, -1, 2.25, 1.75, 2 ]);
        assert.deepEqual([ ...Matrix3.subtract(m3(), a(), b()) ], [ 3, -3, -2.5, 2.5, 8, -3, -1.75, 0.25, 8 ]);
        assert.deepEqual([ ...Matrix3.multiplyScalar(m3(), a(), 2) ], [ 4, -2, 1, 6, 8, -4, 0.5, 2, 10 ]);
        assert.deepEqual([ ...Matrix3.multiplyScalarAndAdd(m3(), a(), b(), 2) ], [ 0, 3, 6.5, 4, -4, 0, 4.25, 2.5, -1 ]);
    });

    test("exactEquals compares exactly; equals within a tolerance, 1e-5 by default", () =>
    {
        const near = a();
        near[4] += 1e-6;
        assert.equal(Matrix3.exactEquals(a(), a()), true);
        assert.equal(Matrix3.exactEquals(a(), near), false);
        assert.equal(Matrix3.equals(a(), near), true);
        near[4] += 1e-3;
        assert.equal(Matrix3.equals(a(), near), false);
        assert.equal(Matrix3.equals(a(), near, 1e-2), true);
    });
});
