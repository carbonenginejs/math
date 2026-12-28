// Ours: a 3x3 matrix. Carbon's maths has no 3x3 type; consumers had gl-matrix's mat3, whose storage this keeps: nine
// floats, Carbon's row-major basis rows at [0..2], [3..5] and [6..8]. As a 2D transform the translation is the third
// row, [6..7]. Like Matrix it is row-vector: `Matrix3.multiply(out, a, b)` is a * b, a applied first, which is
// gl-matrix's `mat3.multiply(out, b, a)`. gl-matrix's `fromMat2d` and `str` are not here.

import { degreesToRadians } from "./scalar.js";

/**
 * Ours: a 3x3 matrix, nine floats.
 * @typedef {Float32Array} matrix3
 */
export class Matrix3
{
    /**
     * Ours: the identity, as gl-matrix's `mat3.create` makes it.
     * @meta.cjs
     * @returns {matrix3}
     */
    static create()
    {
        const out = new Float32Array(9);
        out[0] = 1;
        out[4] = 1;
        out[8] = 1;
        return out;
    }

    /**
     * Ours: copies a matrix3.
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} a
     * @returns {matrix3} out
     */
    static copy(out, a)
    {
        for (let i = 0; i < 9; i++) out[i] = a[i];
        return out;
    }

    /**
     * Ours: a new matrix3 holding a copy, as gl-matrix's `mat3.clone` makes it.
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @returns {matrix3}
     */
    static clone(a)
    {
        return Float32Array.from(a);
    }

    /**
     * Ours: a new matrix3 from nine numbers, row by row, as gl-matrix's `mat3.fromValues` makes it.
     * @meta.cjs
     * @param {number} m00
     * @param {number} m01
     * @param {number} m02
     * @param {number} m10
     * @param {number} m11
     * @param {number} m12
     * @param {number} m20
     * @param {number} m21
     * @param {number} m22
     * @returns {matrix3}
     */
    static fromValues(m00, m01, m02, m10, m11, m12, m20, m21, m22)
    {
        return Matrix3.set(new Float32Array(9), m00, m01, m02, m10, m11, m12, m20, m21, m22);
    }

    /**
     * Ours: sets nine numbers, row by row (gl-matrix's `mat3.set`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {number} m00
     * @param {number} m01
     * @param {number} m02
     * @param {number} m10
     * @param {number} m11
     * @param {number} m12
     * @param {number} m20
     * @param {number} m21
     * @param {number} m22
     * @returns {matrix3} out
     */
    static set(out, m00, m01, m02, m10, m11, m12, m20, m21, m22)
    {
        out[0] = m00;
        out[1] = m01;
        out[2] = m02;
        out[3] = m10;
        out[4] = m11;
        out[5] = m12;
        out[6] = m20;
        out[7] = m21;
        out[8] = m22;
        return out;
    }

    /**
     * Ours: sets the identity (gl-matrix's `mat3.identity`).
     * @meta.cjs
     * @param {matrix3} out
     * @returns {matrix3} out
     */
    static identity(out)
    {
        return Matrix3.set(out, 1, 0, 0, 0, 1, 0, 0, 0, 1);
    }

    /**
     * Ours: the upper 3x3 of a Matrix, its three basis rows (gl-matrix's `mat3.fromMat4`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} m - Matrix, 16 floats
     * @returns {matrix3} out
     */
    static fromMatrix(out, m)
    {
        return Matrix3.set(out, m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]);
    }

    /**
     * Modelled on: RotationMatrix( const Quaternion& ) (math/include/Matrix_inline.h:364-385)
     * Ours: the rotation matrix of a quaternion (gl-matrix's `mat3.fromQuat`), the upper 3x3 of `Matrix.fromQuat`.
     * The quaternion is not normalized first.
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} q - quaternion [x, y, z, w]
     * @returns {matrix3} out
     */
    static fromQuat(out, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        out[0] = 1.0 - 2.0 * (y * y + z * z);
        out[1] = 2.0 * (x * y + z * w);
        out[2] = 2.0 * (x * z - y * w);
        out[3] = 2.0 * (x * y - z * w);
        out[4] = 1.0 - 2.0 * (x * x + z * z);
        out[5] = 2.0 * (y * z + x * w);
        out[6] = 2.0 * (x * z + y * w);
        out[7] = 2.0 * (y * z - x * w);
        out[8] = 1.0 - 2.0 * (x * x + y * y);
        return out;
    }

    /**
     * Ours: a 2D translation matrix, the translation in the third row (gl-matrix's `mat3.fromTranslation`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} v - 2 floats
     * @returns {matrix3} out
     */
    static fromTranslation(out, v)
    {
        return Matrix3.set(out, 1, 0, 0, 0, 1, 0, v[0], v[1], 1);
    }

    /**
     * Ours: a 2D rotation matrix (gl-matrix's `mat3.fromRotation`), the upper 3x3 of `Matrix.fromZRotation`.
     * @meta.cjs
     * @param {matrix3} out
     * @param {number} angle - radians
     * @returns {matrix3} out
     */
    static fromRotation(out, angle)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        return Matrix3.set(out, c, s, 0, -s, c, 0, 0, 0, 1);
    }

    /**
     * Ours: `fromRotation` with the angle in degrees.
     * @meta.cjs
     * @param {matrix3} out
     * @param {number} degrees
     * @returns {matrix3} out
     */
    static fromRotationDegrees(out, degrees)
    {
        return Matrix3.fromRotation(out, degreesToRadians(degrees));
    }

    /**
     * Ours: a 2D scaling matrix (gl-matrix's `mat3.fromScaling`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} v - 2 floats
     * @returns {matrix3} out
     */
    static fromScaling(out, v)
    {
        return Matrix3.set(out, v[0], 0, 0, 0, v[1], 0, 0, 0, 1);
    }

    /**
     * Ours: a 2D projection matrix for a width and height in pixels, y down (gl-matrix's `mat3.projection`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {number} width
     * @param {number} height
     * @returns {matrix3} out
     */
    static projection(out, width, height)
    {
        return Matrix3.set(out, 2 / width, 0, 0, 0, -2 / height, 0, -1, 1, 1);
    }

    /**
     * Ours: the transpose (gl-matrix's `mat3.transpose`).
     * @meta.cjs
     * @param {matrix3} out - may alias a
     * @param {ArrayLike<number>} a
     * @returns {matrix3} out
     */
    static transpose(out, a)
    {
        return Matrix3.set(out, a[0], a[3], a[6], a[1], a[4], a[7], a[2], a[5], a[8]);
    }

    /**
     * Ours: the determinant (gl-matrix's `mat3.determinant`).
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @returns {number}
     */
    static determinant(a)
    {
        const a00 = a[0], a01 = a[1], a02 = a[2], a10 = a[3], a11 = a[4], a12 = a[5], a20 = a[6], a21 = a[7], a22 = a[8];
        return a00 * (a22 * a11 - a12 * a21) + a01 * (-a22 * a10 + a12 * a20) + a02 * (a21 * a10 - a11 * a20);
    }

    /**
     * Modelled on: Inverse( const Matrix& ) (math/src/Matrix.cpp:7-16)
     * Ours: the inverse (gl-matrix's `mat3.invert`). A singular matrix gives the input back, as `Matrix.invert` and
     * Carbon's Inverse do, where gl-matrix returns null.
     * @meta.cjs
     * @param {matrix3} out - may alias a
     * @param {ArrayLike<number>} a
     * @returns {matrix3} out
     */
    static invert(out, a)
    {
        const a00 = a[0], a01 = a[1], a02 = a[2], a10 = a[3], a11 = a[4], a12 = a[5], a20 = a[6], a21 = a[7], a22 = a[8];
        const b01 = a22 * a11 - a12 * a21;
        const b11 = -a22 * a10 + a12 * a20;
        const b21 = a21 * a10 - a11 * a20;
        const det = a00 * b01 + a01 * b11 + a02 * b21;
        if (det === 0) return Matrix3.set(out, a00, a01, a02, a10, a11, a12, a20, a21, a22);
        const f = 1.0 / det;
        return Matrix3.set(out,
            b01 * f, (-a22 * a01 + a02 * a21) * f, (a12 * a01 - a02 * a11) * f,
            b11 * f, (a22 * a00 - a02 * a20) * f, (-a12 * a00 + a02 * a10) * f,
            b21 * f, (-a21 * a00 + a01 * a20) * f, (a11 * a00 - a01 * a10) * f);
    }

    /**
     * Ours: the adjugate (gl-matrix's `mat3.adjoint`).
     * @meta.cjs
     * @param {matrix3} out - may alias a
     * @param {ArrayLike<number>} a
     * @returns {matrix3} out
     */
    static adjoint(out, a)
    {
        const a00 = a[0], a01 = a[1], a02 = a[2], a10 = a[3], a11 = a[4], a12 = a[5], a20 = a[6], a21 = a[7], a22 = a[8];
        return Matrix3.set(out,
            a11 * a22 - a12 * a21, a02 * a21 - a01 * a22, a01 * a12 - a02 * a11,
            a12 * a20 - a10 * a22, a00 * a22 - a02 * a20, a02 * a10 - a00 * a12,
            a10 * a21 - a11 * a20, a01 * a20 - a00 * a21, a00 * a11 - a01 * a10);
    }

    /**
     * Modelled on: Matrix::operator* (math/include/Matrix_inline.h:193-204)
     * Ours: multiplies in Carbon's order, a applied first, then b. gl-matrix's `mat3.multiply(out, b, a)`.
     * @meta.cjs
     * @param {matrix3} out - may alias a or b
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {matrix3} out
     */
    static multiply(out, a, b)
    {
        const a00 = a[0], a01 = a[1], a02 = a[2], a10 = a[3], a11 = a[4], a12 = a[5], a20 = a[6], a21 = a[7], a22 = a[8];
        const b00 = b[0], b01 = b[1], b02 = b[2], b10 = b[3], b11 = b[4], b12 = b[5], b20 = b[6], b21 = b[7], b22 = b[8];
        out[0] = a00 * b00 + a01 * b10 + a02 * b20;
        out[1] = a00 * b01 + a01 * b11 + a02 * b21;
        out[2] = a00 * b02 + a01 * b12 + a02 * b22;
        out[3] = a10 * b00 + a11 * b10 + a12 * b20;
        out[4] = a10 * b01 + a11 * b11 + a12 * b21;
        out[5] = a10 * b02 + a11 * b12 + a12 * b22;
        out[6] = a20 * b00 + a21 * b10 + a22 * b20;
        out[7] = a20 * b01 + a21 * b11 + a22 * b21;
        out[8] = a20 * b02 + a21 * b12 + a22 * b22;
        return out;
    }

    /**
     * Modelled on: TriMatrixTranslate( Matrix* out, const Vector3* v, const Matrix* m ) (TriMath.cpp:622-629)
     * Ours: translates by v, then transforms by m: fromTranslation(v) * m without the multiply. gl-matrix's
     * `mat3.translate(out, m, v)`.
     * @meta.cjs
     * @param {matrix3} out - may alias m
     * @param {ArrayLike<number>} v - 2 floats
     * @param {ArrayLike<number>} m
     * @returns {matrix3} out
     */
    static translateBefore(out, v, m)
    {
        const x = v[0], y = v[1];
        const m00 = m[0], m01 = m[1], m02 = m[2], m10 = m[3], m11 = m[4], m12 = m[5];
        return Matrix3.set(out,
            m00, m01, m02,
            m10, m11, m12,
            x * m00 + y * m10 + m[6], x * m01 + y * m11 + m[7], x * m02 + y * m12 + m[8]);
    }

    /**
     * Ours: rotates by the angle, then transforms by m: fromRotation(angle) * m without the multiply. gl-matrix's
     * `mat3.rotate(out, m, angle)`.
     * @meta.cjs
     * @param {matrix3} out - may alias m
     * @param {number} angle - radians
     * @param {ArrayLike<number>} m
     * @returns {matrix3} out
     */
    static rotateBefore(out, angle, m)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const m00 = m[0], m01 = m[1], m02 = m[2], m10 = m[3], m11 = m[4], m12 = m[5];
        return Matrix3.set(out,
            c * m00 + s * m10, c * m01 + s * m11, c * m02 + s * m12,
            c * m10 - s * m00, c * m11 - s * m01, c * m12 - s * m02,
            m[6], m[7], m[8]);
    }

    /**
     * Ours: `rotateBefore` with the angle in degrees.
     * @meta.cjs
     * @param {matrix3} out - may alias m
     * @param {number} degrees
     * @param {ArrayLike<number>} m
     * @returns {matrix3} out
     */
    static rotateBeforeDegrees(out, degrees, m)
    {
        return Matrix3.rotateBefore(out, degreesToRadians(degrees), m);
    }

    /**
     * Ours: scales by v, then transforms by m: fromScaling(v) * m without the multiply. gl-matrix's
     * `mat3.scale(out, m, v)`.
     * @meta.cjs
     * @param {matrix3} out - may alias m
     * @param {ArrayLike<number>} v - 2 floats
     * @param {ArrayLike<number>} m
     * @returns {matrix3} out
     */
    static scaleBefore(out, v, m)
    {
        const x = v[0], y = v[1];
        return Matrix3.set(out, x * m[0], x * m[1], x * m[2], y * m[3], y * m[4], y * m[5], m[6], m[7], m[8]);
    }

    /**
     * Modelled on: Transpose( Inverse( m ) ) (math/src/Matrix.cpp:7-16, math/include/Matrix_inline.h:494)
     * Ours: the upper 3x3 of the transposed inverse of a Matrix, the matrix that transforms normals (gl-matrix's
     * `mat3.normalFromMat4`). A singular matrix gives the transpose of its own upper 3x3, as Carbon's Inverse gives
     * the input back, where gl-matrix returns null.
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} m - Matrix, 16 floats
     * @returns {matrix3} out
     */
    static normalFromMatrix(out, m)
    {
        const a00 = m[0], a01 = m[1], a02 = m[2], a03 = m[3];
        const a10 = m[4], a11 = m[5], a12 = m[6], a13 = m[7];
        const a20 = m[8], a21 = m[9], a22 = m[10], a23 = m[11];
        const a30 = m[12], a31 = m[13], a32 = m[14], a33 = m[15];

        const b00 = a00 * a11 - a01 * a10;
        const b01 = a00 * a12 - a02 * a10;
        const b02 = a00 * a13 - a03 * a10;
        const b03 = a01 * a12 - a02 * a11;
        const b04 = a01 * a13 - a03 * a11;
        const b05 = a02 * a13 - a03 * a12;
        const b06 = a20 * a31 - a21 * a30;
        const b07 = a20 * a32 - a22 * a30;
        const b08 = a20 * a33 - a23 * a30;
        const b09 = a21 * a32 - a22 * a31;
        const b10 = a21 * a33 - a23 * a31;
        const b11 = a22 * a33 - a23 * a32;

        const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
        if (det === 0) return Matrix3.set(out, a00, a10, a20, a01, a11, a21, a02, a12, a22);
        const f = 1.0 / det;
        return Matrix3.set(out,
            (a11 * b11 - a12 * b10 + a13 * b09) * f, (a12 * b08 - a10 * b11 - a13 * b07) * f, (a10 * b10 - a11 * b08 + a13 * b06) * f,
            (a02 * b10 - a01 * b11 - a03 * b09) * f, (a00 * b11 - a02 * b08 + a03 * b07) * f, (a01 * b08 - a00 * b10 - a03 * b06) * f,
            (a31 * b05 - a32 * b04 + a33 * b03) * f, (a32 * b02 - a30 * b05 - a33 * b01) * f, (a30 * b04 - a31 * b02 + a33 * b00) * f);
    }

    /**
     * Ours: the Frobenius norm (gl-matrix's `mat3.frob`).
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @returns {number}
     */
    static frob(a)
    {
        let sum = 0;
        for (let i = 0; i < 9; i++) sum += a[i] * a[i];
        return Math.sqrt(sum);
    }

    /**
     * Ours: adds element by element (gl-matrix's `mat3.add`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {matrix3} out
     */
    static add(out, a, b)
    {
        for (let i = 0; i < 9; i++) out[i] = a[i] + b[i];
        return out;
    }

    /**
     * Ours: subtracts element by element (gl-matrix's `mat3.subtract`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {matrix3} out
     */
    static subtract(out, a, b)
    {
        for (let i = 0; i < 9; i++) out[i] = a[i] - b[i];
        return out;
    }

    /**
     * Ours: multiplies every element by a number (gl-matrix's `mat3.multiplyScalar`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} a
     * @param {number} f
     * @returns {matrix3} out
     */
    static multiplyScalar(out, a, f)
    {
        for (let i = 0; i < 9; i++) out[i] = a[i] * f;
        return out;
    }

    /**
     * Ours: a + b * f, element by element (gl-matrix's `mat3.multiplyScalarAndAdd`).
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {number} f
     * @returns {matrix3} out
     */
    static multiplyScalarAndAdd(out, a, b, f)
    {
        for (let i = 0; i < 9; i++) out[i] = a[i] + b[i] * f;
        return out;
    }

    /**
     * Ours: compares exactly (gl-matrix's `mat3.exactEquals`).
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {boolean}
     */
    static exactEquals(a, b)
    {
        for (let i = 0; i < 9; i++)
        {
            if (a[i] !== b[i]) return false;
        }
        return true;
    }

    /**
     * Modelled on: TriVectorIsIdentical (TriMath.cpp:24-27)
     * Ours: compares within a tolerance: the length of the difference, over all nine elements, is under epsilon.
     * gl-matrix's `mat3.equals` tests each element against a relative tolerance.
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {number} [epsilon=1e-5] Carbon's default (TriMath.h:40)
     * @returns {boolean}
     */
    static equals(a, b, epsilon = 1e-5)
    {
        let sum = 0;
        for (let i = 0; i < 9; i++)
        {
            const d = a[i] - b[i];
            sum += d * d;
        }
        return sum < epsilon * epsilon;
    }
}
