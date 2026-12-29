import { describe, test } from "node:test";
import assert from "node:assert";
import { Matrix, Matrix3, Quaternion } from "../src/index.js";

// gtest EXPECT_FLOAT_EQ equivalent: 1e-6 relative tolerance
function closeTo(actual, expected, message)
{
    const tol = 1e-6 * Math.max(1.0, Math.abs(actual), Math.abs(expected));
    assert.ok(Math.abs(actual - expected) <= tol,
        `${message ?? ""} expected ${expected}, got ${actual}`);
}

// gtest EXPECT_EQ on floats: exact at Float32 precision (both sides frounded,
// mirroring the C++ float compare)
function feq(actual, expected, message)
{
    assert.strictEqual(Math.fround(actual), Math.fround(expected), message);
}

function m4(...values)
{
    return Matrix.set(new Float32Array(16), ...values);
}

function expectMatrixEq(expected, actual)
{
    for (let i = 0; i < 16; ++i)
    {
        closeTo(actual[i], expected[i], `[${i}]`);
    }
}

describe("Matrix", () =>
{
    test("Constructors", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat1[i * 4 + j], (i + 1) * 10 + (j + 1));
            }
        }

        const mat2 = Matrix.clone(mat1);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat2[i * 4 + j], (i + 1) * 10 + (j + 1));
            }
        }

        const elements = [
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44];
        const mat3 = new Float32Array(elements);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat3[i * 4 + j], (i + 1) * 10 + (j + 1));
            }
        }
    });

    test("ElementAccess", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat1[i * 4 + j], (i + 1) * 10 + (j + 1));
            }
        }

        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                mat1[i * 4 + j] *= i + j;
                assert.strictEqual(mat1[i * 4 + j], ((i + 1) * 10 + (j + 1)) * (i + j));
            }
        }
    });

    test("Additions", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat2 = m4(
            55, 56, 57, 58,
            65, 66, 67, 68,
            75, 76, 77, 78,
            85, 86, 87, 88);

        Matrix.add(mat1, mat1, mat2);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                const element = (i + 1) * 10 + (j + 1) + (i + 5) * 10 + (j + 5);
                assert.strictEqual(mat1[i * 4 + j], element);
            }
        }

        const mat3 = Matrix.add(new Float32Array(16), mat1, mat2);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat3[i * 4 + j], mat1[i * 4 + j] + mat2[i * 4 + j]);
            }
        }
    });

    test("Subtractions", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);

        const elements = new Array(16);
        for (let i = 0; i < 16; ++i)
        {
            elements[i] = 16 - i;
        }
        const mat2 = new Float32Array(elements);

        Matrix.subtract(mat1, mat1, mat2);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat1[i * 4 + j], (i + 1) * 10 + (j + 1) - mat2[i * 4 + j]);
            }
        }

        const mat3 = Matrix.subtract(new Float32Array(16), mat1, mat2);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat3[i * 4 + j], mat1[i * 4 + j] - mat2[i * 4 + j]);
            }
        }
    });

    test("Scaling", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);

        Matrix.scale(mat1, mat1, 0.5);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat1[i * 4 + j], ((i + 1) * 10 + (j + 1)) * 0.5);
            }
        }

        const mat2 = Matrix.scale(new Float32Array(16), mat1, 10);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat2[i * 4 + j], ((i + 1) * 10 + (j + 1)) * 5);
            }
        }

        Matrix.divide(mat2, mat2, 2);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat2[i * 4 + j], ((i + 1) * 10 + (j + 1)) * 2.5);
            }
        }

        const mat3 = Matrix.divide(new Float32Array(16), mat2, 0.1);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                feq(mat3[i * 4 + j], ((i + 1) * 10 + (j + 1)) * 25);
            }
        }

        Matrix.scale(mat2, mat2, 0);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat2[i * 4 + j], 0);
            }
        }

        Matrix.divide(mat3, mat3, mat2[0]);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.ok(!Number.isFinite(mat3[i * 4 + j]));
            }
        }

        const mat4 = Matrix.scale(new Float32Array(16), mat1, 3);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat4[i * 4 + j], ((i + 1) * 10 + (j + 1)) * 1.5);
            }
        }
    });

    test("Signs", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);

        const mat2 = Matrix.clone(mat1);
        for (let i = 0; i < 16; ++i)
        {
            assert.strictEqual(mat2[i], mat1[i]);
        }

        const mat3 = Matrix.negate(new Float32Array(16), mat1);
        for (let i = 0; i < 16; ++i)
        {
            assert.strictEqual(mat3[i], -mat1[i]);
        }
    });

    test("Comparisons", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat2 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat3 = m4(
            55, 56, 57, 58,
            65, 66, 67, 68,
            75, 76, 77, 78,
            85, 86, 87, 88);

        assert.ok(Matrix.exactEquals(mat1, mat2));
        assert.ok(!Matrix.exactEquals(mat1, mat3));
        assert.ok(!(!Matrix.exactEquals(mat1, mat2)));
        assert.ok(!Matrix.exactEquals(mat2, mat3));

        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                const mat4 = Matrix.clone(mat1);
                mat4[i * 4 + j] += 1;
                assert.ok(!Matrix.exactEquals(mat4, mat1));
                assert.ok(!Matrix.exactEquals(mat4, mat1));
            }
        }
    });

    test("Translation", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat2 = Matrix.clone(mat1);

        const t = Matrix.getTranslation([0, 0, 0], mat1);
        assert.deepStrictEqual(t, [41, 42, 43]);
        Matrix.viewTranslation(mat2)[0] = 123;
        assert.deepStrictEqual(Matrix.getTranslation([0, 0, 0], mat2), [123, 42, 43]);
    });

    test("XRow", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat2 = Matrix.clone(mat1);

        assert.deepStrictEqual(Matrix.getX([0, 0, 0], mat1), [11, 12, 13]);
        Matrix.viewX(mat2)[0] = 123;
        assert.deepStrictEqual(Matrix.getX([0, 0, 0], mat2), [123, 12, 13]);
    });

    test("YRow", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat2 = Matrix.clone(mat1);

        assert.deepStrictEqual(Matrix.getY([0, 0, 0], mat1), [21, 22, 23]);
        Matrix.viewY(mat2)[0] = 123;
        assert.deepStrictEqual(Matrix.getY([0, 0, 0], mat2), [123, 22, 23]);
    });

    test("ZRow", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat2 = Matrix.clone(mat1);

        assert.deepStrictEqual(Matrix.getZ([0, 0, 0], mat1), [31, 32, 33]);
        Matrix.viewZ(mat2)[0] = 123;
        assert.deepStrictEqual(Matrix.getZ([0, 0, 0], mat2), [123, 32, 33]);
    });

    test("MatrixIdentity", () =>
    {
        const mat2 = Matrix.identity(new Float32Array(16));
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat2[i * 4 + j], i === j ? 1 : 0);
            }
        }
    });

    test("MatrixDeterminant", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);

        assert.strictEqual(Matrix.determinant(mat1), 0);

        assert.strictEqual(Matrix.determinant(Matrix.create()), 1);
    });

    test("MatrixTranspose", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);

        const mat3 = Matrix.transpose(new Float32Array(16), mat1);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat3[j * 4 + i], mat1[i * 4 + j]);
            }
        }
    });

    test("MatrixMultiply", () =>
    {
        const mat1 = m4(
            11, 12, 13, 14,
            21, 22, 23, 24,
            31, 32, 33, 34,
            41, 42, 43, 44);
        const mat2 = m4(
            55, 56, 57, 58,
            65, 66, 67, 68,
            75, 76, 77, 78,
            85, 86, 87, 88);

        const mat12 = m4(
            3550, 3600, 3650, 3700,
            6350, 6440, 6530, 6620,
            9150, 9280, 9410, 9540,
            11950, 12120, 12290, 12460);
        const mat11 = m4(
            1350, 1400, 1450, 1500,
            2390, 2480, 2570, 2660,
            3430, 3560, 3690, 3820,
            4470, 4640, 4810, 4980);

        const mat3 = Matrix.multiply(new Float32Array(16), mat1, mat2);
        for (let i = 0; i < 16; ++i)
        {
            assert.strictEqual(mat3[i], mat12[i]);
        }

        const mat4 = Matrix.clone(mat1);
        Matrix.multiply(mat4, mat4, mat4);
        for (let i = 0; i < 16; ++i)
        {
            assert.strictEqual(mat4[i], mat11[i]);
        }
    });

    test("MatrixInverse", () =>
    {
        const mat1 = Matrix.create();
        const mat2 = new Float32Array(16);
        const det1 = Matrix.invertDeterminant(mat2, mat1);
        assert.ok(det1);
        assert.strictEqual(det1, 1);
        assert.ok(Matrix.exactEquals(mat2, mat1));

        const mat3 = new Float32Array(16);
        assert.ok(Matrix.invertDeterminant(mat3, mat1));
        assert.ok(Matrix.exactEquals(mat3, mat1));

        let mat4 = Matrix.invert(new Float32Array(16), mat1);
        assert.ok(Matrix.exactEquals(mat4, mat1));

        const mat6 = m4(
            9.45227336883545, 0, 0, 0,
            0, 6.616590976715088, 0, 0,
            0, 0, 1.001001000404358, 1,
            0, 0, -0.10010010004043579, 0);
        const mat6inv = m4(
            0.10579466074705124, 0, 0, 0,
            0, 0.15113522112369537, 0, 0,
            0, 0, 0, -9.989999771118164,
            0, 0, 1, 10);

        // gtest compared these with EXPECT_EQ on float-computed values; JS
        // computes in double before the Float32 store, so the honest
        // equivalent here is EXPECT_FLOAT_EQ tolerance.
        const det2 = Matrix.invertDeterminant(mat2, mat6);
        assert.ok(det2);
        closeTo(det2, 6.260443210601807);
        expectMatrixEq(mat6inv, mat2);

        assert.ok(Matrix.invertDeterminant(mat3, mat6));
        expectMatrixEq(mat6inv, mat3);

        mat4 = Matrix.invert(new Float32Array(16), mat6);
        expectMatrixEq(mat6inv, mat4);
    });

    test("MatrixScaling", () =>
    {
        const mat2 = Matrix.fromScalingValues(new Float32Array(16), 4, 3, 2);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                assert.strictEqual(mat2[i * 4 + j], i === j ? (4 - i) : 0);
            }
        }
    });

    test("MatrixTranslation", () =>
    {
        const mat2 = Matrix.fromTranslationValues(new Float32Array(16), 4, 3, 2);
        for (let i = 0; i < 4; ++i)
        {
            for (let j = 0; j < 4; ++j)
            {
                if (i === 3)
                {
                    assert.strictEqual(mat2[i * 4 + j], 4 - j);
                }
                else
                {
                    assert.strictEqual(mat2[i * 4 + j], i === j ? 1 : 0);
                }
            }
        }
    });

    test("MatrixRotationX", () =>
    {
        const rot03 = m4(
            1, 0, 0, 0,
            0, 0.9553365111351013, 0.29552021622657776, 0,
            0, -0.29552021622657776, 0.9553365111351013, 0,
            0, 0, 0, 1);

        expectMatrixEq(rot03, Matrix.fromXRotation(new Float32Array(16), 0.3));
    });

    test("MatrixRotationY", () =>
    {
        const rot04 = m4(
            0.9210609793663025, 0, -0.3894183337688446, 0,
            0, 1, 0, 0,
            0.3894183337688446, 0, 0.9210609793663025, 0,
            0, 0, 0, 1);

        expectMatrixEq(rot04, Matrix.fromYRotation(new Float32Array(16), 0.4));
    });

    test("MatrixRotationZ", () =>
    {
        const rot05 = m4(
            0.8775825500488281, 0.4794255495071411, 0, 0,
            -0.4794255495071411, 0.8775825500488281, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1);

        expectMatrixEq(rot05, Matrix.fromZRotation(new Float32Array(16), 0.5));
    });

    test("MatrixRotationAxis", () =>
    {
        const axis = new Float32Array([1, 2, 3]);
        const result = m4(
            0.9585267305374146, 0.24332378804683685, -0.148391455411911, 0,
            -0.23056279122829437, 0.9680975079536438, 0.0981225893, 0,
            0.16753295063972473, -0.059839606285095215, 0.9840487241744995, 0,
            0, 0, 0, 1);

        expectMatrixEq(result, Matrix.fromAxisAngle(new Float32Array(16), axis, 0.3));
    });

    test("MatrixRotationQuaternion", () =>
    {
        const q2 = Quaternion.set(Quaternion.create(), 1, 2, 3, 4);
        const result = m4(
            -25, 28, -10, 0,
            -20, -19, 20, 0,
            22, 4, -9, 0,
            0, 0, 0, 1);

        expectMatrixEq(result, Matrix.fromQuat(new Float32Array(16), q2));
    });

    // --- sanity additions beyond the gtest ports (3 of the allowed 5) ---

    test("sanity: three-operand multiply chain matches a hand-computed product", () =>
    {
        // Carbon row-vector: S(2,3,4) * T(1,2,3) * T(10,20,30) scales first,
        // then translates twice: diag(2,3,4), row 4 = (11, 22, 33, 1).
        const s = Matrix.fromScalingValues(new Float32Array(16), 2, 3, 4);
        const t1 = Matrix.fromTranslationValues(new Float32Array(16), 1, 2, 3);
        const t2 = Matrix.fromTranslationValues(new Float32Array(16), 10, 20, 30);
        const out = Matrix.multiply(new Float32Array(16), s, t1);
        Matrix.multiply(out, out, t2);
        const expected = m4(
            2, 0, 0, 0,
            0, 3, 0, 0,
            0, 0, 4, 0,
            11, 22, 33, 1);
        assert.ok(Matrix.exactEquals(out, expected));
    });

    test("sanity: decompose recovers transformationMatrix inputs", () =>
    {
        const scaling = new Float32Array([2, 3, 4]);
        const rotation = Quaternion.setAxisAngle(Quaternion.create(), new Float32Array([0, 0, 1]), 0.5);
        const translation = new Float32Array([5, 6, 7]);
        const m = Matrix.fromScalingRotationTranslation(new Float32Array(16), scaling, rotation, translation);

        const outS = new Float32Array(3);
        const outR = new Float32Array(4);
        const outT = new Float32Array(3);
        Matrix.decompose(outS, outR, outT, m);
        for (let i = 0; i < 3; ++i)
        {
            closeTo(outS[i], scaling[i]);
            closeTo(outT[i], translation[i]);
        }
        for (let i = 0; i < 4; ++i)
        {
            closeTo(outR[i], rotation[i]);
        }
    });

    test("sanity: transformCoords strided batch matches transformCoord", () =>
    {
        const m = Matrix.fromScalingRotationTranslation(
            new Float32Array(16),
            new Float32Array([2, 3, 4]),
            Quaternion.setAxisAngle(Quaternion.create(), new Float32Array([1, 2, 3]), 0.7),
            new Float32Array([5, -6, 7]));
        const input = new Float32Array(2 + 3 * 5);
        const points = [[1, 2, 3], [-4, 5, -6], [0.5, -0.25, 8]];
        for (let i = 0; i < 3; ++i)
        {
            input.set(points[i], 2 + i * 5);
        }
        const output = new Float32Array(1 + 3 * 4);
        Matrix.transformCoords(output, 1, 4, input, 2, 5, 3, m);
        for (let i = 0; i < 3; ++i)
        {
            const single = Matrix.transformCoord(new Float32Array(3), new Float32Array(points[i]), m);
            for (let k = 0; k < 3; ++k)
            {
                assert.strictEqual(output[1 + i * 4 + k], single[k]);
            }
        }
    });
});

describe("overload variants", () =>
{
    test("inverse__Out reports singularity and leaves out untouched, as inverse__Det does", () =>
    {
        const m = m4(2, 0, 0, 0, 0, 4, 0, 0, 0, 0, 8, 0, 1, 2, 3, 1);
        const viaOut = new Float32Array(16);
        const viaDet = new Float32Array(16);
        assert.strictEqual(Matrix.tryInvert(viaOut, m), true);
        Matrix.invertDeterminant(viaDet, m);
        assert.ok(Matrix.exactEquals(viaOut, viaDet));
        const singular = new Float32Array(16);
        const out = new Float32Array(16).fill(5);
        assert.strictEqual(Matrix.tryInvert(out, singular), false);
        assert.ok(out.every(x => x === 5));
    });


});

// Ours: gl-matrix's mat4 operations, in Carbon's order. A composition is gl-matrix's with the operands swapped.
describe("Matrix: gl-matrix's operations in Carbon's order", () =>
{
    const v3 = (x, y, z) => new Float32Array([ x, y, z ]);
    const m16 = () => new Float32Array(16);
    const unitQ = () => Quaternion.normalize(new Float32Array(4), new Float32Array([ 0.2, -0.4, 0.3, 0.8 ]));
    // Rotation, scale that differs per axis and translation: an order mistake shows in the translation row.
    const someMatrix = () => Matrix.fromScalingRotationTranslation(m16(), v3(2, 3, 4), unitQ(), v3(5, -6, 7));
    const expectMatrixNear = (expected, actual, tolerance = 1e-5) =>
    {
        for (let i = 0; i < 16; ++i)
        {
            assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance, `[${i}] expected ${expected[i]}, got ${actual[i]}`);
        }
    };

    test("fromValues fills row by row", () =>
    {
        const m = Matrix.fromValues(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16);
        assert.deepStrictEqual(Array.from(m), [ 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16 ]);
    });

    test("fromMatrix3 takes a Matrix3's rows as the basis, and Matrix3.fromMatrix takes them back", () =>
    {
        const m3 = Matrix3.fromValues(1, 2, 3, 4, 5, 6, 7, 8, 9);
        const out = Matrix.fromMatrix3(m16().fill(5), m3);
        assert.deepStrictEqual(Array.from(out), [ 1, 2, 3, 0, 4, 5, 6, 0, 7, 8, 9, 0, 0, 0, 0, 1 ]);
        assert.deepStrictEqual(Matrix3.fromMatrix(new Float32Array(9), out), m3);
    });

    test("getScaling is the scaling decompose reports", () =>
    {
        const m = someMatrix();
        const scaling = v3(0, 0, 0), rotation = new Float32Array(4), translation = v3(0, 0, 0);
        Matrix.decompose(scaling, rotation, translation, m);
        const out = Matrix.getScaling(v3(0, 0, 0), m);
        assert.deepStrictEqual(out, scaling);
        closeTo(out[0], 2);
        closeTo(out[1], 3);
        closeTo(out[2], 4);
    });

    test("fromRotationTranslation is fromScalingRotationTranslation with a unit scale", () =>
    {
        const expected = Matrix.fromScalingRotationTranslation(m16(), v3(1, 1, 1), unitQ(), v3(5, -6, 7));
        expectMatrixNear(expected, Matrix.fromRotationTranslation(m16(), unitQ(), v3(5, -6, 7)), 1e-6);
    });

    test("fromRotationTranslationScaleOrigin is T(-o) * S(s) * R(q) * T(o) * T(v)", () =>
    {
        const q = unitQ(), v = v3(5, -6, 7), s = v3(2, 3, 4), o = v3(-1, 2, 0.5);
        const expected = Matrix.fromTranslationValues(m16(), 1, -2, -0.5);
        Matrix.multiply(expected, expected, Matrix.fromScaling(m16(), s));
        Matrix.multiply(expected, expected, Matrix.fromQuat(m16(), q));
        Matrix.multiply(expected, expected, Matrix.fromTranslation(m16(), o));
        Matrix.multiply(expected, expected, Matrix.fromTranslation(m16(), v));
        expectMatrixNear(expected, Matrix.fromRotationTranslationScaleOrigin(m16(), q, v, s, o));
    });

    test("adjoint is the inverse times the determinant, in place too", () =>
    {
        const m = someMatrix();
        const expected = Matrix.scale(m16(), Matrix.invert(m16(), m), Matrix.determinant(m));
        expectMatrixNear(expected, Matrix.adjoint(m16(), m), 1e-4);
        assert.deepStrictEqual(Matrix.adjoint(m, m), Matrix.adjoint(m16(), someMatrix()));
    });

    test("frob, equals and multiplyScalarAndAdd", () =>
    {
        assert.strictEqual(Matrix.frob(Matrix.fromValues(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16)), Math.sqrt(1496));

        const near = someMatrix();
        near[5] += 1e-6;
        assert.strictEqual(Matrix.equals(someMatrix(), near), true);
        near[5] += 1e-3;
        assert.strictEqual(Matrix.equals(someMatrix(), near), false);
        assert.strictEqual(Matrix.equals(someMatrix(), near, 1e-2), true);

        const a = Matrix.fromValues(1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16);
        const out = Matrix.multiplyScalarAndAdd(m16(), a, Matrix.create(), 2);
        assert.deepStrictEqual(Array.from(out), [ 3, 2, 3, 4, 5, 8, 7, 8, 9, 10, 13, 12, 13, 14, 15, 18 ]);
    });

    test("frustum, perspectiveNO and orthoNO map depth to -1..1", () =>
    {
        const frustum = Matrix.frustum(m16(), -2, 4, -1, 3, 1, 10);
        // The near plane's corners go to the clip corners at depth -1; the far plane's centre line to depth 1.
        expectVec(Matrix.transformCoord(v3(0, 0, 0), v3(-2, -1, -1), frustum), [ -1, -1, -1 ]);
        expectVec(Matrix.transformCoord(v3(0, 0, 0), v3(4, 3, -1), frustum), [ 1, 1, -1 ]);
        closeTo(Matrix.transformCoord(v3(0, 0, 0), v3(0, 0, -10), frustum)[2], 1);

        // A symmetric frustum is the field-of-view form.
        const fovy = 2 * Math.atan(0.5);
        expectMatrixNear(Matrix.frustum(m16(), -1, 1, -0.5, 0.5, 1, 10), Matrix.perspectiveNO(m16(), fovy, 2, 1, 10), 1e-6);
        assert.deepStrictEqual(Matrix.perspectiveNODegrees(m16(), 60, 1.5, 0.1, 100), Matrix.perspectiveNO(m16(), 60 * Math.PI / 180, 1.5, 0.1, 100));

        // An infinite far plane.
        const infinite = Matrix.perspectiveNO(m16(), fovy, 2, 1, Infinity);
        assert.strictEqual(infinite[10], -1);
        assert.strictEqual(infinite[14], -2);

        const ortho = Matrix.orthoNO(m16(), -2, 4, -1, 3, 1, 10);
        expectVec(Matrix.transformCoord(v3(0, 0, 0), v3(-2, -1, -1), ortho), [ -1, -1, -1 ]);
        expectVec(Matrix.transformCoord(v3(0, 0, 0), v3(4, 3, -10), ortho), [ 1, 1, 1 ]);
    });

    test("perspectiveFromFieldOfView with four equal half angles is perspectiveZO", () =>
    {
        const fov = { upDegrees: 30, downDegrees: 30, leftDegrees: 30, rightDegrees: 30 };
        const expected = Matrix.perspectiveZODegrees(m16(), 60, 1, 0.1, 100);
        expectMatrixNear(expected, Matrix.perspectiveFromFieldOfView(m16(), fov, 0.1, 100), 1e-6);
        // Unequal angles move the centre.
        const offCentre = Matrix.perspectiveFromFieldOfView(m16(), { upDegrees: 40, downDegrees: 20, leftDegrees: 10, rightDegrees: 30 }, 0.1, 100);
        assert.ok(offCentre[8] > 0 && offCentre[9] > 0);
    });

    test("targetTo is the inverse of lookAt", () =>
    {
        const eye = v3(3, 4, -5), target = v3(-2, 1, 6), up = v3(0, 1, 0);
        const world = Matrix.targetTo(m16(), eye, target, up);
        const view = Matrix.lookAt(m16(), eye, target, up);
        expectMatrixNear(Matrix.create(), Matrix.multiply(m16(), world, view));
        // The translation is the eye, and the -Z row points at the target.
        assert.deepStrictEqual([ world[12], world[13], world[14] ], [ 3, 4, -5 ]);
        const distance = Math.hypot(5, 3, 11);
        expectVec(v3(-world[8], -world[9], -world[10]), [ -5 / distance, -3 / distance, 11 / distance ]);
    });

    test("rotateXBefore, rotateYBefore and rotateZBefore are the axis rotation times m", () =>
    {
        // gl-matrix's mat4.rotateX(out, m, angle): Carbon's RotationXMatrix(angle) * m, the rotation applied first.
        const forms = [
            [ Matrix.rotateXBefore, Matrix.rotateXBeforeDegrees, Matrix.fromXRotation ],
            [ Matrix.rotateYBefore, Matrix.rotateYBeforeDegrees, Matrix.fromYRotation ],
            [ Matrix.rotateZBefore, Matrix.rotateZBeforeDegrees, Matrix.fromZRotation ]
        ];
        for (const [ rotate, rotateDegrees, fromRotation ] of forms)
        {
            const rotation = fromRotation(m16(), 0.7);
            const expected = Matrix.multiply(m16(), rotation, someMatrix());
            const out = rotate(m16().fill(9), 0.7, someMatrix());
            expectMatrixNear(expected, out);
            // The rotation comes first, so m's translation row stands.
            assert.deepStrictEqual([ out[12], out[13], out[14] ], [ 5, -6, 7 ]);
            // Negative control: m * R turns the translation.
            const swapped = Matrix.multiply(m16(), someMatrix(), rotation);
            assert.ok(Math.abs(swapped[12] - out[12]) + Math.abs(swapped[13] - out[13]) + Math.abs(swapped[14] - out[14]) > 1);
            // In place.
            const m = someMatrix();
            assert.deepStrictEqual(rotate(m, 0.7, m), out);
            assert.deepStrictEqual(rotateDegrees(m16(), 37, someMatrix()), rotate(m16(), 37 * Math.PI / 180, someMatrix()));
        }
    });

    function expectVec(actual, expected)
    {
        for (let i = 0; i < expected.length; ++i) closeTo(actual[i], expected[i], `[${i}]`);
    }
});

describe("Matrix: scaleBefore and rotateAxisAngleBefore", () =>
{
    const v3 = (x, y, z) => new Float32Array([ x, y, z ]);
    const m16 = () => new Float32Array(16);
    const unitQ = () => Quaternion.normalize(new Float32Array(4), new Float32Array([ 0.2, -0.4, 0.3, 0.8 ]));
    const someMatrix = () => Matrix.fromScalingRotationTranslation(m16(), v3(2, 3, 4), unitQ(), v3(5, -6, 7));
    const near = (expected, actual, tolerance = 1e-5) =>
    {
        for (let i = 0; i < 16; ++i) assert.ok(Math.abs(actual[i] - expected[i]) <= tolerance, `[${i}] expected ${expected[i]}, got ${actual[i]}`);
    };

    test("scaleBefore is ScalingMatrix(v) * m", () =>
    {
        // gl-matrix's mat4.scale(out, m, v): the scaling applied first.
        const v = v3(1.5, -2, 0.25);
        const scaling = Matrix.fromScaling(m16(), v);
        const out = Matrix.scaleBefore(m16().fill(9), v, someMatrix());
        near(Matrix.multiply(m16(), scaling, someMatrix()), out);
        // The scaling comes first, so m's translation row stands.
        assert.deepStrictEqual([ out[12], out[13], out[14], out[15] ], [ 5, -6, 7, 1 ]);
        // Negative control: m * S scales the translation.
        const swapped = Matrix.multiply(m16(), someMatrix(), scaling);
        assert.ok(Math.abs(swapped[12] - out[12]) > 1);
        const m = someMatrix();
        assert.deepStrictEqual(Matrix.scaleBefore(m, v, m), out);
    });

    test("rotateAxisAngleBefore is RotationMatrix(axis, angle) * m, the axis normalized", () =>
    {
        // gl-matrix's mat4.rotate(out, m, angle, axis): the rotation applied first.
        const axis = v3(0.3, -0.5, 0.8);
        const rotation = Matrix.fromAxisAngle(m16(), axis, 0.7);
        const out = Matrix.rotateAxisAngleBefore(m16().fill(9), axis, 0.7, someMatrix());
        near(Matrix.multiply(m16(), rotation, someMatrix()), out);
        assert.deepStrictEqual([ out[12], out[13], out[14] ], [ 5, -6, 7 ]);
        // Negative control: m * R turns the translation.
        const swapped = Matrix.multiply(m16(), someMatrix(), rotation);
        assert.ok(Math.abs(swapped[12] - out[12]) + Math.abs(swapped[13] - out[13]) + Math.abs(swapped[14] - out[14]) > 1);
        // About Z it is rotateZBefore.
        near(Matrix.rotateZBefore(m16(), 0.7, someMatrix()), Matrix.rotateAxisAngleBefore(m16(), v3(0, 0, 3), 0.7, someMatrix()));
        const m = someMatrix();
        assert.deepStrictEqual(Matrix.rotateAxisAngleBefore(m, axis, 0.7, m), out);
        assert.deepStrictEqual(Matrix.rotateAxisAngleBeforeDegrees(m16(), axis, 37, someMatrix()), Matrix.rotateAxisAngleBefore(m16(), axis, 37 * Math.PI / 180, someMatrix()));
    });
});

test("transformVector3 takes w from the point, fixing CE-508", () =>
{
    const point = new Float32Array([ 1, 2, 3 ]);

    // An affine matrix: w is 1, as Carbon's column sum also gives.
    const affine = Matrix.create();
    affine[12] = 4;
    affine[13] = 5;
    affine[14] = 6;
    const a = Matrix.transformVector3(new Float32Array(4), point, affine);
    assert.deepStrictEqual(Array.from(a), [ 5, 7, 9, 1 ]);

    // A projection: w is the point's z (row-vector _34 = 1, _44 = 0), not the column sum 1.
    const projection = Matrix.create();
    projection[11] = 1;
    projection[15] = 0;
    const p = Matrix.transformVector3(new Float32Array(4), point, projection);
    assert.equal(p[3], 3);
});

test("invert copies a singular matrix; invertDeterminant returns zero and leaves out untouched", () =>
{
    const singular = Matrix.set(new Float32Array(16), 1, 2, 3, 4, 2, 4, 6, 8, 0, 1, 0, 0, 5, 0, 0, 1);
    assert.strictEqual(Matrix.determinant(singular), 0);
    assert.deepStrictEqual(Matrix.invert(new Float32Array(16).fill(9), singular), singular);

    const out = new Float32Array(16).fill(9);
    assert.strictEqual(Matrix.invertDeterminant(out, singular), 0);
    assert.deepStrictEqual(out, new Float32Array(16).fill(9));
});

test("invertDeterminant returns Matrix.determinant's number, unrounded, and writes what invert writes", () =>
{
    const m = Matrix.set(new Float32Array(16), 0.3, 2, -1, 0.1, 4, 0.7, 6, 0, -2, 1, 0.9, 0.2, 5, -6, 7, 1.1);
    const out = new Float32Array(16);
    assert.strictEqual(Matrix.invertDeterminant(out, m), Matrix.determinant(m));
    assert.deepStrictEqual(out, Matrix.invert(new Float32Array(16), m));

    // out may be m
    const inPlace = new Float32Array(m);
    assert.strictEqual(Matrix.invertDeterminant(inPlace, inPlace), Matrix.determinant(m));
    assert.deepStrictEqual(inPlace, out);
});

test("transformCoords in place matches transformCoord point by point, and a zero norm gives the origin", () =>
{
    const m = Matrix.set(new Float32Array(16), 0.3, 2, -1, 0.1, 4, 0.7, 6, 0, -2, 1, 0.9, 0.2, 5, -6, 7, 1.1);
    const points = Float32Array.of(1, 2, 3, -4, 5, -6, 0.5, -0.25, 8, 0, 0, 0);
    const expected = new Float32Array(12);
    for (let i = 0; i < 4; i++)
    {
        expected.set(Matrix.transformCoord(new Float32Array(3), points.subarray(i * 3, i * 3 + 3), m), i * 3);
    }
    assert.strictEqual(Matrix.transformCoords(points, 0, 3, points, 0, 3, 4, m), points);
    assert.deepStrictEqual(points, expected);

    // the fourth column is all zero, so every norm is zero
    const flat = Matrix.set(new Float32Array(16), 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0);
    assert.deepStrictEqual(Matrix.transformCoords(new Float32Array(6).fill(9), 0, 3, Float32Array.of(1, 2, 3, 4, 5, 6), 0, 3, 2, flat), new Float32Array(6));
});

test("transformCoords reads the matrix again for each point when the output array holds it", () =>
{
    // points at [0..5], the matrix at [3..18]: the first point's result is written before the second is read
    const data = Float32Array.of(1, 2, 3, 2, 0, 0, 0, 0, 2, 0, 0, 0, 0, 2, 0, 1, 2, 3, 1);
    const expected = new Float32Array(data);
    Matrix.transformCoord(expected.subarray(0, 3), expected.subarray(0, 3), expected.subarray(3, 19));
    Matrix.transformCoord(expected.subarray(3, 6), expected.subarray(3, 6), expected.subarray(3, 19));
    Matrix.transformCoords(data, 0, 3, data, 0, 3, 2, data.subarray(3, 19));
    assert.deepStrictEqual(data, expected);
});

describe("the float32 kernels' matrix functions", () =>
{
    test("determinant, invert and inverseDet agree, and each call's determinant is its own", async () =>
    {
        const { matrixFloat32 } = await import("../src/float32/matrixFloat32.js");
        const a = m4(1.5, 0.2, 0.1, 0, -0.3, 2, 0.4, 0, 0.7, -0.4, 1, 0, 1.1, 0.7, -0.4, 1);
        const b = m4(2, 0, 0, 0, 0, 4, 0, 0, 0, 0, 8, 0, 1, 2, 3, 1);
        const singular = m4(1, 2, 3, 4, 2, 4, 6, 8, 0, 1, 0, 0, 0, 0, 1, 0);

        assert.strictEqual(matrixFloat32.determinant(b), 64);
        const detA = matrixFloat32.determinant(a);
        closeTo(detA, Matrix.determinant(a));

        // inverseDet returns its own matrix's determinant, whatever was worked out before it
        const inverse = new Float32Array(16);
        assert.strictEqual(matrixFloat32.determinant(b), 64);
        assert.strictEqual(matrixFloat32.inverseDet(inverse, a), detA);
        expectMatrixEq(Matrix.identity(new Float32Array(16)), Matrix.multiply(new Float32Array(16), a, inverse));
        assert.deepStrictEqual(matrixFloat32.invert(new Float32Array(16), a), inverse);
        assert.deepStrictEqual(matrixFloat32.invert(new Float32Array(a), a), inverse);
        expectMatrixEq(m4(0.5, 0, 0, 0, 0, 0.25, 0, 0, 0, 0, 0.125, 0, -0.5, -0.5, -0.375, 1),
            matrixFloat32.invert(new Float32Array(16), b));

        // singular: inverseDet returns 0 and leaves out alone; invert copies the matrix through
        const untouched = new Float32Array(16).fill(9);
        assert.strictEqual(matrixFloat32.inverseDet(untouched, singular), 0);
        assert.deepStrictEqual(untouched, new Float32Array(16).fill(9));
        assert.deepStrictEqual(matrixFloat32.invert(new Float32Array(16).fill(9), singular), singular);
        assert.strictEqual(matrixFloat32.determinant(singular), 0);
    });

    test("orthoNormalBasisZ and lookAt are the Matrix functions to float32 rounding", async () =>
    {
        const { matrixFloat32 } = await import("../src/float32/matrixFloat32.js");
        for (const z of [ Float32Array.of(0.3, -1.2, 2.5), Float32Array.of(5, 0.01, -0.02), Float32Array.of(0, 0, 0) ])
        {
            expectMatrixEq(Matrix.orthoNormalBasisZ(new Float32Array(16), z), matrixFloat32.orthoNormalBasisZ(new Float32Array(16).fill(9), z));

            // z may be a row of out
            const out = new Float32Array(16).fill(9);
            out.set(z, 8);
            expectMatrixEq(Matrix.orthoNormalBasisZ(new Float32Array(16), z), matrixFloat32.orthoNormalBasisZ(out, out.subarray(8, 11)));
        }
        const eye = Float32Array.of(0.3, 2, -10), at = Float32Array.of(0.5, -1, 0.25), up = Float32Array.of(0, 1, 0);
        expectMatrixEq(Matrix.lookAt(new Float32Array(16), eye, at, up), matrixFloat32.lookAt(new Float32Array(16).fill(9), eye, at, up));
    });

    test("hermite starts at v1 and ends at v2, and each call's s is its own", async () =>
    {
        const { vector3Float32 } = await import("../src/float32/vector3Float32.js");
        const v1 = Float32Array.of(1, 2, 3), t1 = Float32Array.of(0.5, -1, 2), v2 = Float32Array.of(-4, 0.25, 8), t2 = Float32Array.of(3, 1, -2);
        const middle = vector3Float32.hermite(new Float32Array(3), v1, t1, v2, t2, 0.5);
        assert.deepStrictEqual(vector3Float32.hermite(new Float32Array(3), v1, t1, v2, t2, 0), v1);
        assert.deepStrictEqual(vector3Float32.hermite(new Float32Array(3), v1, t1, v2, t2, 1), v2);
        // 0.5 v1 + 0.5 v2 + 0.125 t1 - 0.125 t2
        assert.deepStrictEqual(middle, Float32Array.of(-1.8125, 0.875, 6));
        assert.deepStrictEqual(vector3Float32.hermite(new Float32Array(3), v1, t1, v2, t2, 0.5), middle);
    });

    test("fromTransformationCentered and fromTransformation2D give the six full products for finite arguments", () =>
    {
        // Carbon's own steps (Matrix.cpp:66-222): seven matrices, six full products, each stored as float.
        const product = (m1, m2, m3, m4, m5, m6, m7) =>
        {
            const out = new Float32Array(16);
            Matrix.multiply(out, m1, m2);
            Matrix.multiply(out, out, m3);
            Matrix.multiply(out, out, m4);
            Matrix.multiply(out, out, m5);
            Matrix.multiply(out, out, m6);
            return Matrix.multiply(out, out, m7);
        };
        const m = () => Matrix.identity(new Float32Array(16));
        const translation = (x, y, z) => Matrix.fromTranslationValues(m(), x, y, z);
        const centered = (sc, sr, s, rc, r, t) =>
        {
            const psc = sc || [ 0, 0, 0 ], prc = rc || [ 0, 0, 0 ], pt = t || [ 0, 0, 0 ];
            const m4 = sr ? Matrix.fromQuat(m(), sr) : m();
            return product(
                translation(-psc[0], -psc[1], -psc[2]),
                sr ? Matrix.invert(m(), m4) : m(),
                s ? Matrix.fromScaling(m(), s) : m(),
                m4,
                translation(psc[0] - prc[0], psc[1] - prc[1], psc[2] - prc[2]),
                r ? Matrix.fromQuat(m(), r) : m(),
                translation(prc[0] + pt[0], prc[1] + pt[1], prc[2] + pt[2]));
        };
        const flat = (sc, sr, s, rc, r, t) =>
        {
            const psc = sc || [ 0, 0 ], prc = rc || [ 0, 0 ], pt = t || [ 0, 0 ];
            const m4 = sr === 0 ? m() : Matrix.fromZRotation(m(), sr);
            return product(
                translation(-psc[0], -psc[1], -0),
                sr === 0 ? m() : Matrix.invert(m(), m4),
                s ? Matrix.fromScalingValues(m(), s[0], s[1], 1) : m(),
                m4,
                translation(psc[0] - prc[0], psc[1] - prc[1], 0),
                r === 0 ? m() : Matrix.fromZRotation(m(), r),
                translation(prc[0] + pt[0], prc[1] + pt[1], 0));
        };
        // Equal as numbers: the same float, or two zeros of either sign. A NaN fails.
        const same = (actual, expected, label) =>
        {
            for (let i = 0; i < 16; i++)
            {
                if (actual[i] !== expected[i]) assert.fail(`${label} [${i}]: ${actual[i]}, the products give ${expected[i]}`);
            }
        };

        let state = 12345;
        const random = () => (state = Math.imul(state, 1103515245) + 12345 >>> 0) / 2 ** 32 * 2 - 1;
        const vector = (n, size) => Float32Array.from({ length: n }, () => random() * size);
        let compared = 0;
        for (let round = 0; round < 4000; round++)
        {
            // Sizes from 1e-3 to 1e3; quaternions of any length, unit ones among them; every argument null in turn.
            const size = 10 ** (random() * 3);
            const quaternion = () =>
            {
                const q = vector(4, 1);
                return round % 3 === 0 ? q : Quaternion.normalize(q, q);
            };
            const sc = round % 5 === 1 ? null : vector(3, size), rc = round % 7 === 2 ? null : vector(3, size);
            const t = round % 11 === 3 ? null : vector(3, size), s = round % 4 === 1 ? null : vector(3, 4);
            const sr = round % 2 === 1 ? null : quaternion(), r = round % 13 === 5 ? null : quaternion();
            same(Matrix.fromTransformationCentered(new Float32Array(16).fill(9), sc, sr, s, rc, r, t), centered(sc, sr, s, rc, r, t), `centered ${round}`);

            const srAngle = round % 2 === 1 ? 0 : random() * 7, rAngle = round % 13 === 5 ? 0 : random() * 7;
            same(Matrix.fromTransformation2D(new Float32Array(16).fill(9), sc, srAngle, s, rc, rAngle, t), flat(sc, srAngle, s, rc, rAngle, t), `2D ${round}`);
            compared += 2;
        }
        assert.strictEqual(compared, 8000);

        // The result may be one of the arguments' storage: every argument is read before out is written.
        const out = new Float32Array(16).fill(0.5);
        const expected = centered(out.subarray(0, 3), out.subarray(4, 8), out.subarray(8, 11), out.subarray(1, 4), out.subarray(12, 16), out.subarray(5, 8));
        same(Matrix.fromTransformationCentered(out, out.subarray(0, 3), out.subarray(4, 8), out.subarray(8, 11), out.subarray(1, 4), out.subarray(12, 16), out.subarray(5, 8)), expected, "aliased");
    });
});
