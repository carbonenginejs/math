import { Quaternion } from "./Quaternion.js";
import { Vector3 } from "./Vector3.js";
import { matrixDecompose, matrixLookAtLH, matrixPerspectiveRH } from "./directXMath.js";
import { binOf } from "./pool.js";
import { degreesToRadians } from "./scalar.js";

/** The pool's bin of sixteen floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 16);

/**
 * Carbon Matrix algorithms with no explicit per-call temporary construction from math
 * (Matrix.h, Matrix_inline.h, src\Matrix.cpp).
 *
 * Storage is a plain Float32Array of 16 floats in Carbon's row-major order:
 * element _rc / m.m[r-1][c-1] sits at flat [(r-1)*4 + (c-1)], so the basis
 * rows X/Y/Z are [0..2]/[4..6]/[8..10] and translation _41 _42 _43 is
 * [12..14]. This is byte-identical to the gl-matrix column-major mat4 layout
 * (comment only; nothing here calls gl-matrix). Carbon composes row-vector
 * style: `a * b` applies a first - multiply unrolls the C++ loop with
 * no operand swap.
 *
 * `out` may alias inputs; locals are used wherever the C++ relied on
 * temporaries.
 *
 * Overload folding (documented deviations from 1:1 names):
 * - Inverse(m) is inverse(out, m) (singular copies m to out, as Matrix.cpp:7); JS sees
 *   it and Inverse(out, m) as the same (out, m), so the bare name is the form Carbon's
 *   code calls. Inverse(out, det, m) is invertDeterminant(out, m), returning the determinant
 *   and leaving out untouched when singular; Inverse(out, m) is tryInvert(out, m).
 * - TransformationMatrix's 6-pointer overload is fromTransformationCentered.
 * - Transform's Vector4/Vector3/Vector2 overloads dispatch on input length.
 * - The four TransformCoords batch overloads fold to one explicit
 *   offset/stride form (strides in floats).
 * - operator!= is the negation of exactEquals; unary + is copy/clone;
 *   operator(row, col) is plain [row * 4 + col] indexing;
 *   float*Matrix and Matrix*float are both scale; the XMMATRIX conversions
 *   have no JS counterpart.
 *
 * @typedef {Float32Array} matrix
 */

export class Matrix
{
    /**
     * The DirectXMath routines Carbon calls directly on a matrix, where Carbon's own maths gives a different result:
     * `lookAtLH` is XMMatrixLookAtLH (Carbon's LookAtMatrix is the right-handed form), `perspectiveRH` is
     * XMMatrixPerspectiveRH (Carbon's maths has no width and height form), and `decompose` is XMMatrixDecompose,
     * which handles a mirrored matrix where Carbon's Decompose does not. See `directXMath.js`.
     * @type {{lookAtLH: typeof matrixLookAtLH, perspectiveRH: typeof matrixPerspectiveRH, decompose: typeof matrixDecompose}}
     */
    static directX = { lookAtLH: matrixLookAtLH, perspectiveRH: matrixPerspectiveRH, decompose: matrixDecompose };

    /**
     * Creates an identity matrix (Carbon's default constructor)
     * @returns {matrix}
     */
    static create()
    {
        const out = new Float32Array(16);
        out[0] = out[5] = out[10] = out[15] = 1;
        return out;
    } // Matrix_inline.h:7

    /**
     * Takes a Matrix from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The matrix, 16 floats.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float32Array(16);
    }

    /**
     * Hands a Matrix from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The matrix; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /**
     * Sets a matrix from 16 values in Carbon row order (_11.._44)
     * @param {matrix} out
     * @returns {matrix} out
     */
    static set(
        out,
        f11, f12, f13, f14,
        f21, f22, f23, f24,
        f31, f32, f33, f34,
        f41, f42, f43, f44)
    {
        out[0] = f11; out[1] = f12; out[2] = f13; out[3] = f14;
        out[4] = f21; out[5] = f22; out[6] = f23; out[7] = f24;
        out[8] = f31; out[9] = f32; out[10] = f33; out[11] = f34;
        out[12] = f41; out[13] = f42; out[14] = f43; out[15] = f44;
        return out;
    } // Matrix_inline.h:16

    /**
     * Copies a matrix (Carbon's copy construction / unary operator+)
     * @param {matrix} out
     * @param {matrix} a
     * @returns {matrix} out
     */
    static copy(out, a)
    {
        for (let i = 0; i < 16; ++i) out[i] = a[i];
        return out;
    } // Matrix_inline.h:166

    /**
     * Clones a matrix
     * @param {matrix} a
     * @returns {matrix}
     */
    static clone(a)
    {
        return new Float32Array(a);
    } // Matrix_inline.h:166

    /**
     * Adds two matrices (Carbon operator+ / operator+=)
     * @param {matrix} out
     * @param {matrix} a
     * @param {matrix} b
     * @returns {matrix} out
     */
    static add(out, a, b)
    {
        for (let i = 0; i < 16; ++i) out[i] = a[i] + b[i];
        return out;
    } // Matrix_inline.h:53

    /**
     * Subtracts b from a (Carbon operator- / operator-=)
     * @param {matrix} out
     * @param {matrix} a
     * @param {matrix} b
     * @returns {matrix} out
     */
    static subtract(out, a, b)
    {
        for (let i = 0; i < 16; ++i) out[i] = a[i] - b[i];
        return out;
    } // Matrix_inline.h:79

    /**
     * Carbon: Matrix::operator* (math/include/Matrix_inline.h:193-204)
     * Multiplies matrices in Carbon order: a applied first, then b.
     * Adapted: Unrolled double arithmetic with cached operands and caller-owned output.
     * @param {matrix} out - may alias a or b
     * @param {matrix} a
     * @param {matrix} b
     * @returns {matrix} out
     */
    static multiply(out, a, b)
    {
        const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3],
            a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7],
            a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11],
            a30 = a[12], a31 = a[13], a32 = a[14], a33 = a[15];
        const b00 = b[0], b01 = b[1], b02 = b[2], b03 = b[3],
            b10 = b[4], b11 = b[5], b12 = b[6], b13 = b[7],
            b20 = b[8], b21 = b[9], b22 = b[10], b23 = b[11],
            b30 = b[12], b31 = b[13], b32 = b[14], b33 = b[15];

        // out.m[i][j] = m[i][0]*other.m[0][j] + m[i][1]*other.m[1][j] + m[i][2]*other.m[2][j] + m[i][3]*other.m[3][j]
        out[0] = a00 * b00 + a01 * b10 + a02 * b20 + a03 * b30;
        out[1] = a00 * b01 + a01 * b11 + a02 * b21 + a03 * b31;
        out[2] = a00 * b02 + a01 * b12 + a02 * b22 + a03 * b32;
        out[3] = a00 * b03 + a01 * b13 + a02 * b23 + a03 * b33;
        out[4] = a10 * b00 + a11 * b10 + a12 * b20 + a13 * b30;
        out[5] = a10 * b01 + a11 * b11 + a12 * b21 + a13 * b31;
        out[6] = a10 * b02 + a11 * b12 + a12 * b22 + a13 * b32;
        out[7] = a10 * b03 + a11 * b13 + a12 * b23 + a13 * b33;
        out[8] = a20 * b00 + a21 * b10 + a22 * b20 + a23 * b30;
        out[9] = a20 * b01 + a21 * b11 + a22 * b21 + a23 * b31;
        out[10] = a20 * b02 + a21 * b12 + a22 * b22 + a23 * b32;
        out[11] = a20 * b03 + a21 * b13 + a22 * b23 + a23 * b33;
        out[12] = a30 * b00 + a31 * b10 + a32 * b20 + a33 * b30;
        out[13] = a30 * b01 + a31 * b11 + a32 * b21 + a33 * b31;
        out[14] = a30 * b02 + a31 * b12 + a32 * b22 + a33 * b32;
        out[15] = a30 * b03 + a31 * b13 + a32 * b23 + a33 * b33;
        return out;
    } // Matrix_inline.h:193

    /**
     * Scales a matrix by a scalar (Carbon operator* float; also covers float * Matrix)
     * @param {matrix} out
     * @param {matrix} a
     * @param {number} f
     * @returns {matrix} out
     */
    static scale(out, a, f)
    {
        for (let i = 0; i < 16; ++i) out[i] = a[i] * f;
        return out;
    } // Matrix_inline.h:112 (and :287)

    /**
     * Divides a matrix by a scalar (Carbon operator/ float: multiplies by 1/f)
     * @param {matrix} out
     * @param {matrix} a
     * @param {number} f
     * @returns {matrix} out
     */
    static divide(out, a, f)
    {
        const fDiv = 1.0 / f;
        for (let i = 0; i < 16; ++i) out[i] = a[i] * fDiv;
        return out;
    } // Matrix_inline.h:138

    /**
     * Negates a matrix (Carbon unary operator-)
     * @param {matrix} out
     * @param {matrix} a
     * @returns {matrix} out
     */
    static negate(out, a)
    {
        for (let i = 0; i < 16; ++i) out[i] = -a[i];
        return out;
    } // Matrix_inline.h:172

    /**
     * Compares two matrices exactly (Carbon operator==; != is the negation)
     * @param {matrix} a
     * @param {matrix} b
     * @returns {boolean}
     */
    static exactEquals(a, b)
    {
        for (let i = 0; i < 16; ++i)
        {
            if (a[i] !== b[i]) return false;
        }
        return true;
    } // Matrix_inline.h:219

    /**
     * Copies the X basis row (_11 _12 _13) into out
     * @param {Float32Array} out - receiving vec3
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static getX(out, m)
    {
        out[0] = m[0];
        out[1] = m[1];
        out[2] = m[2];
        return out;
    } // Matrix_inline.h:251

    /**
     * Copies the Y basis row (_21 _22 _23) into out
     * @param {Float32Array} out - receiving vec3
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static getY(out, m)
    {
        out[0] = m[4];
        out[1] = m[5];
        out[2] = m[6];
        return out;
    } // Matrix_inline.h:263

    /**
     * Copies the Z basis row (_31 _32 _33) into out
     * @param {Float32Array} out - receiving vec3
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static getZ(out, m)
    {
        out[0] = m[8];
        out[1] = m[9];
        out[2] = m[10];
        return out;
    } // Matrix_inline.h:275

    /**
     * Copies the translation row (_41 _42 _43) into out
     * @param {Float32Array} out - receiving vec3
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static getTranslation(out, m)
    {
        out[0] = m[12];
        out[1] = m[13];
        out[2] = m[14];
        return out;
    } // Matrix_inline.h:239

    /**
     * Mutable zero-copy view of the X basis row (aliases m)
     * @param {matrix} m
     * @returns {Float32Array}
     */
    static viewX(m)
    {
        return m.subarray(0, 3);
    } // Matrix_inline.h:257

    /**
     * Mutable zero-copy view of the Y basis row (aliases m)
     * @param {matrix} m
     * @returns {Float32Array}
     */
    static viewY(m)
    {
        return m.subarray(4, 7);
    } // Matrix_inline.h:269

    /**
     * Mutable zero-copy view of the Z basis row (aliases m)
     * @param {matrix} m
     * @returns {Float32Array}
     */
    static viewZ(m)
    {
        return m.subarray(8, 11);
    } // Matrix_inline.h:281

    /**
     * Mutable zero-copy view of the translation row (aliases m)
     * @param {matrix} m
     * @returns {Float32Array}
     */
    static viewTranslation(m)
    {
        return m.subarray(12, 15);
    } // Matrix_inline.h:245

    /**
     * Sets the identity matrix
     * @param {matrix} out
     * @returns {matrix} out
     */
    static identity(out)
    {
        return Matrix.set(out,
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1);
    } // Matrix_inline.h:315

    /**
     * Carbon: TranslationMatrix (math/include/Matrix.h:76-77)
     * Routes Carbon's two overloads by arity, which JS sees exactly; engine code calls
     * fromTranslationValues or fromTranslation.
     * @param {matrix} out
     * @param {number|Float32Array} x X, or the translation vector
     * @param {number} [y]
     * @param {number} [z]
     * @returns {matrix} out
     */
    static translationMatrix(out, x, y, z)
    {
        if (y === undefined) return Matrix.fromTranslation(out, x);
        return Matrix.fromTranslationValues(out, x, y, z);
    }

    /**
     * Carbon: TranslationMatrix( float x, float y, float z ) (math/include/Matrix_inline.h:325)
     * @param {matrix} out
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {matrix} out
     */
    static fromTranslationValues(out, x, y, z)
    {
        return Matrix.set(out,
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            x, y, z, 1);
    } // Matrix_inline.h:325

    /**
     * Carbon: TranslationMatrix( const Vector3& translation ) (math/include/Matrix_inline.h:335)
     * @param {matrix} out
     * @param {Float32Array} translation
     * @returns {matrix} out
     */
    static fromTranslation(out, translation)
    {
        return Matrix.set(out,
            1, 0, 0, 0,
            0, 1, 0, 0,
            0, 0, 1, 0,
            translation[0], translation[1], translation[2], 1);
    } // Matrix_inline.h:335

    /**
     * Carbon: ScalingMatrix (math/include/Matrix.h:78-79)
     * Routes Carbon's two overloads by arity, which JS sees exactly; engine code calls
     * fromScalingValues or fromScaling.
     * @param {matrix} out
     * @param {number|Float32Array} sx X scale, or the scaling vector
     * @param {number} [sy]
     * @param {number} [sz]
     * @returns {matrix} out
     */
    static scalingMatrix(out, sx, sy, sz)
    {
        if (sy === undefined) return Matrix.fromScaling(out, sx);
        return Matrix.fromScalingValues(out, sx, sy, sz);
    }

    /**
     * Carbon: ScalingMatrix( float sx, float sy, float sz ) (math/include/Matrix_inline.h:345)
     * @param {matrix} out
     * @param {number} sx
     * @param {number} sy
     * @param {number} sz
     * @returns {matrix} out
     */
    static fromScalingValues(out, sx, sy, sz)
    {
        // Written element by element, as fromScaling is.
        out[0] = sx;
        out[1] = 0;
        out[2] = 0;
        out[3] = 0;
        out[4] = 0;
        out[5] = sy;
        out[6] = 0;
        out[7] = 0;
        out[8] = 0;
        out[9] = 0;
        out[10] = sz;
        out[11] = 0;
        out[12] = 0;
        out[13] = 0;
        out[14] = 0;
        out[15] = 1;
        return out;
    } // Matrix_inline.h:345

    /**
     * Carbon: ScalingMatrix( const Vector3& scaling ) (math/include/Matrix_inline.h:355)
     * @param {matrix} out
     * @param {Float32Array} scaling
     * @returns {matrix} out
     */
    static fromScaling(out, scaling)
    {
        // Written element by element and not through Matrix.set: a call to set that is not inlined puts each
        // scale on the heap to hand it over.
        const sx = scaling[0], sy = scaling[1], sz = scaling[2];
        out[0] = sx;
        out[1] = 0;
        out[2] = 0;
        out[3] = 0;
        out[4] = 0;
        out[5] = sy;
        out[6] = 0;
        out[7] = 0;
        out[8] = 0;
        out[9] = 0;
        out[10] = sz;
        out[11] = 0;
        out[12] = 0;
        out[13] = 0;
        out[14] = 0;
        out[15] = 1;
        return out;
    } // Matrix_inline.h:355

    /**
     * Carbon: RotationMatrix (math/include/Matrix.h:80-81)
     * Routes Carbon's two overloads by arity, which JS sees exactly; engine code calls
     * fromQuat or fromAxisAngle.
     * @param {matrix} out
     * @param {Float32Array} a Quaternion, or the rotation axis
     * @param {number} [angle]
     * @returns {matrix} out
     */
    static rotationMatrix(out, a, angle)
    {
        if (angle !== undefined) return Matrix.fromAxisAngle(out, a, angle);
        return Matrix.fromQuat(out, a);
    }

    /**
     * Rotation matrix from a quaternion (not normalized first, as C++)
     * @param {matrix} out
     * @param {Float32Array} q - quaternion [x, y, z, w]
     * @returns {matrix} out
     */
    static fromQuat(out, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        out[0] = 1.0 - 2.0 * (y * y + z * z);
        out[1] = 2.0 * (x * y + z * w);
        out[2] = 2.0 * (x * z - y * w);
        out[3] = 0.0;
        out[4] = 2.0 * (x * y - z * w);
        out[5] = 1.0 - 2.0 * (x * x + z * z);
        out[6] = 2.0 * (y * z + x * w);
        out[7] = 0.0;
        out[8] = 2.0 * (x * z + y * w);
        out[9] = 2.0 * (y * z - x * w);
        out[10] = 1.0 - 2.0 * (x * x + y * y);
        out[11] = 0.0;
        out[12] = 0.0;
        out[13] = 0.0;
        out[14] = 0.0;
        out[15] = 1.0;
        return out;
    } // Matrix_inline.h:365

    /**
     * Carbon: RotationMatrix (math/include/Matrix_inline.h:388-413)
     * Rotation matrix from an axis (normalized internally) and an angle
     * @param {matrix} out
     * @param {Float32Array} axis - 3 floats
     * @param {number} angle
     * @returns {matrix} out
     */
    static fromAxisAngle(out, axis, angle)
    {
        axisAngle[0] = angle;
        return axisAngleInto(out, axis);
    } // Matrix_inline.h:388

    /**
     * Modelled on: RotationMatrix (math/include/Matrix_inline.h:388-413)
     * Ours: `fromAxisAngle` with the angle in degrees.
     * @param {matrix} out
     * @param {Float32Array} axis - 3 floats
     * @param {number} degrees
     * @returns {matrix} out
     */
    static fromAxisAngleDegrees(out, axis, degrees)
    {
        axisAngle[0] = degreesToRadians(degrees);
        return axisAngleInto(out, axis);
    }

    /**
     * Rotation matrix about the X axis
     * @param {matrix} out
     * @param {number} angle
     * @returns {matrix} out
     */
    static fromXRotation(out, angle)
    {
        const sinAngle = Math.sin(angle);
        const cosAngle = Math.cos(angle);
        return Matrix.set(out,
            1, 0, 0, 0,
            0, cosAngle, sinAngle, 0,
            0, -sinAngle, cosAngle, 0,
            0, 0, 0, 1);
    } // Matrix_inline.h:416

    /**
     * Modelled on: RotationXMatrix (math/include/Matrix_inline.h:416)
     * Ours: `fromXRotation` with the angle in degrees.
     * @param {matrix} out
     * @param {number} degrees
     * @returns {matrix} out
     */
    static fromXRotationDegrees(out, degrees)
    {
        return Matrix.fromXRotation(out, degreesToRadians(degrees));
    }

    /**
     * Rotation matrix about the Y axis
     * @param {matrix} out
     * @param {number} angle
     * @returns {matrix} out
     */
    static fromYRotation(out, angle)
    {
        const sinAngle = Math.sin(angle);
        const cosAngle = Math.cos(angle);
        return Matrix.set(out,
            cosAngle, 0, -sinAngle, 0,
            0, 1, 0, 0,
            sinAngle, 0, cosAngle, 0,
            0, 0, 0, 1);
    } // Matrix_inline.h:442

    /**
     * Modelled on: RotationYMatrix (math/include/Matrix_inline.h:442)
     * Ours: `fromYRotation` with the angle in degrees.
     * @param {matrix} out
     * @param {number} degrees
     * @returns {matrix} out
     */
    static fromYRotationDegrees(out, degrees)
    {
        return Matrix.fromYRotation(out, degreesToRadians(degrees));
    }

    /**
     * Rotation matrix about the Z axis
     * @param {matrix} out
     * @param {number} angle
     * @returns {matrix} out
     */
    static fromZRotation(out, angle)
    {
        const sinAngle = Math.sin(angle);
        const cosAngle = Math.cos(angle);
        return Matrix.set(out,
            cosAngle, sinAngle, 0, 0,
            -sinAngle, cosAngle, 0, 0,
            0, 0, 1, 0,
            0, 0, 0, 1);
    } // Matrix_inline.h:468

    /**
     * Modelled on: RotationZMatrix (math/include/Matrix_inline.h:468)
     * Ours: `fromZRotation` with the angle in degrees.
     * @param {matrix} out
     * @param {number} degrees
     * @returns {matrix} out
     */
    static fromZRotationDegrees(out, degrees)
    {
        return Matrix.fromZRotation(out, degreesToRadians(degrees));
    }

    /**
     * Carbon: OrthoNormalBasisZ (math/include/Matrix_inline.h:531-546)
     * Ortho-normal basis whose Z row is the (normalized) given direction
     * @param {matrix} out
     * @param {Float32Array} z - 3 floats (may alias out)
     * @returns {matrix} out
     */
    static orthoNormalBasisZ(out, z)
    {
        const vec3_0 = v3Normalize(scratch.vec3_0, z[0], z[1], z[2]);
        Matrix.identity(out);
        out[8] = vec3_0[0];
        out[9] = vec3_0[1];
        out[10] = vec3_0[2];
        let xx, xy, xz;
        if (Math.abs(out[8]) > Math.fround(0.99))
        {
            xx = 0; xy = 1; xz = 0;
        }
        else
        {
            xx = 1; xy = 0; xz = 0;
        }
        const vec3_1 = v3Cross(scratch.vec3_1, xx, xy, xz, out[8], out[9], out[10]);
        const vec3_2 = v3Normalize(scratch.vec3_2, vec3_1[0], vec3_1[1], vec3_1[2]);
        out[4] = vec3_2[0];
        out[5] = vec3_2[1];
        out[6] = vec3_2[2];
        const vec3_3 = v3Cross(scratch.vec3_3, out[4], out[5], out[6], out[8], out[9], out[10]);
        out[0] = vec3_3[0];
        out[1] = vec3_3[1];
        out[2] = vec3_3[2];
        return out;
    } // Matrix_inline.h:531

    /**
     * Orthographic projection from width/height and near/far
     * @param {matrix} out
     * @param {number} width
     * @param {number} height
     * @param {number} zNear
     * @param {number} zFar
     * @returns {matrix} out
     */
    static orthographicProjection(out, width, height, zNear, zFar)
    {
        Matrix.identity(out);
        out[0] = 2.0 / width;
        out[5] = 2.0 / height;
        out[10] = 1.0 / (zNear - zFar);
        out[14] = zNear / (zNear - zFar);
        return out;
    } // Matrix_inline.h:549

    /**
     * Carbon: TransformationMatrix (math/include/Matrix_inline.h:662-668)
     * Transformation matrix from scaling, rotation quaternion and translation:
     * ScalingMatrix(s) * RotationMatrix(r) * TranslationMatrix(t) (row-vector: scale first).
     * Adapted: Cached scalar intermediates replace temporary matrices; float32 matrix
     * storage boundaries and all zero terms are retained. No temporary allocation.
     * @param {matrix} out
     * @param {Float32Array} scaling - 3 floats
     * @param {Float32Array} rotation - quaternion
     * @param {Float32Array} translation - 3 floats
     * @returns {matrix} out
     */
    static fromScalingRotationTranslation(out, scaling, rotation, translation)
    {
        const f = Math.fround;
        const sx = f(scaling[0]), sy = f(scaling[1]), sz = f(scaling[2]);
        const x = rotation[0], y = rotation[1], z = rotation[2], w = rotation[3];
        const tx = f(translation[0]), ty = f(translation[1]), tz = f(translation[2]);

        // RotationMatrix stores each component as float before S * R.
        const r0 = f(1 - 2 * (y * y + z * z));
        const r1 = f(2 * (x * y + z * w));
        const r2 = f(2 * (x * z - y * w));
        const r4 = f(2 * (x * y - z * w));
        const r5 = f(1 - 2 * (x * x + z * z));
        const r6 = f(2 * (y * z + x * w));
        const r8 = f(2 * (x * z + y * w));
        const r9 = f(2 * (y * z - x * w));
        const r10 = f(1 - 2 * (x * x + y * y));

        // Keep zero terms: removing them changes non-finite and signed-zero behavior.
        const sr0 = f(sx * r0 + 0 * r4 + 0 * r8 + 0 * 0);
        const sr1 = f(sx * r1 + 0 * r5 + 0 * r9 + 0 * 0);
        const sr2 = f(sx * r2 + 0 * r6 + 0 * r10 + 0 * 0);
        const sr3 = f(sx * 0 + 0 * 0 + 0 * 0 + 0 * 1);
        const sr4 = f(0 * r0 + sy * r4 + 0 * r8 + 0 * 0);
        const sr5 = f(0 * r1 + sy * r5 + 0 * r9 + 0 * 0);
        const sr6 = f(0 * r2 + sy * r6 + 0 * r10 + 0 * 0);
        const sr7 = f(0 * 0 + sy * 0 + 0 * 0 + 0 * 1);
        const sr8 = f(0 * r0 + 0 * r4 + sz * r8 + 0 * 0);
        const sr9 = f(0 * r1 + 0 * r5 + sz * r9 + 0 * 0);
        const sr10 = f(0 * r2 + 0 * r6 + sz * r10 + 0 * 0);
        const sr11 = f(0 * 0 + 0 * 0 + sz * 0 + 0 * 1);
        const sr12 = f(0 * r0 + 0 * r4 + 0 * r8 + 1 * 0);
        const sr13 = f(0 * r1 + 0 * r5 + 0 * r9 + 1 * 0);
        const sr14 = f(0 * r2 + 0 * r6 + 0 * r10 + 1 * 0);
        const sr15 = f(0 * 0 + 0 * 0 + 0 * 0 + 1 * 1);

        // All inputs are captured before output writes, including aliased TRS views.
        out[0] = sr0 * 1 + sr1 * 0 + sr2 * 0 + sr3 * tx;
        out[1] = sr0 * 0 + sr1 * 1 + sr2 * 0 + sr3 * ty;
        out[2] = sr0 * 0 + sr1 * 0 + sr2 * 1 + sr3 * tz;
        out[3] = sr0 * 0 + sr1 * 0 + sr2 * 0 + sr3 * 1;
        out[4] = sr4 * 1 + sr5 * 0 + sr6 * 0 + sr7 * tx;
        out[5] = sr4 * 0 + sr5 * 1 + sr6 * 0 + sr7 * ty;
        out[6] = sr4 * 0 + sr5 * 0 + sr6 * 1 + sr7 * tz;
        out[7] = sr4 * 0 + sr5 * 0 + sr6 * 0 + sr7 * 1;
        out[8] = sr8 * 1 + sr9 * 0 + sr10 * 0 + sr11 * tx;
        out[9] = sr8 * 0 + sr9 * 1 + sr10 * 0 + sr11 * ty;
        out[10] = sr8 * 0 + sr9 * 0 + sr10 * 1 + sr11 * tz;
        out[11] = sr8 * 0 + sr9 * 0 + sr10 * 0 + sr11 * 1;
        out[12] = sr12 * 1 + sr13 * 0 + sr14 * 0 + sr15 * tx;
        out[13] = sr12 * 0 + sr13 * 1 + sr14 * 0 + sr15 * ty;
        out[14] = sr12 * 0 + sr13 * 0 + sr14 * 1 + sr15 * tz;
        out[15] = sr12 * 0 + sr13 * 0 + sr14 * 0 + sr15 * 1;
        return out;
    } // Matrix_inline.h:662

    /**
     * Carbon: TransformationMatrix (math/src/Matrix.cpp:66-143)
     * Transformation matrix with centers (Carbon's 6-pointer overload; any argument may be null):
     * T(-sc) * SR^-1 * S * SR * T(sc - rc) * R * T(rc + t)
     * Adapted: the six products are worked out by `transformationInto`, which leaves out the terms that the
     * translation, scaling and rotation matrices fix at zero or one. Tolerance: none for finite values; see there.
     * @param {matrix} out
     * @param {?Float32Array} scalingCenter - 3 floats or null
     * @param {?Float32Array} scalingRotation - quaternion or null
     * @param {?Float32Array} scaling - 3 floats or null
     * @param {?Float32Array} rotationCenter - 3 floats or null
     * @param {?Float32Array} rotation - quaternion or null
     * @param {?Float32Array} translation - 3 floats or null
     * @returns {matrix} out
     */
    static fromTransformationCentered(out, scalingCenter, scalingRotation, scaling, rotationCenter, rotation, translation)
    {
        const
            vec3_0 = scratch.vec3_0,
            vec3_1 = scratch.vec3_1,
            vec3_2 = scratch.vec3_2,
            vec3_3 = scratch.vec3_3,
            mat4_1 = scratch.mat4_1,
            mat4_3 = scratch.mat4_3,
            mat4_5 = scratch.mat4_5;

        let pscx = 0, pscy = 0, pscz = 0;
        if (scalingCenter)
        {
            pscx = scalingCenter[0];
            pscy = scalingCenter[1];
            pscz = scalingCenter[2];
        }
        let prcx = 0, prcy = 0, prcz = 0;
        if (rotationCenter)
        {
            prcx = rotationCenter[0];
            prcy = rotationCenter[1];
            prcz = rotationCenter[2];
        }
        let ptx = 0, pty = 0, ptz = 0;
        if (translation)
        {
            ptx = translation[0];
            pty = translation[1];
            ptz = translation[2];
        }
        vec3_0[0] = -pscx;
        vec3_0[1] = -pscy;
        vec3_0[2] = -pscz;
        if (!scalingRotation)
        {
            Matrix.identity(mat4_1);
            Matrix.identity(mat4_3);
        }
        else
        {
            Matrix.fromQuat(mat4_3, scalingRotation);
            Matrix.invert(mat4_1, mat4_3);
        }
        if (!scaling)
        {
            vec3_1[0] = 1;
            vec3_1[1] = 1;
            vec3_1[2] = 1;
        }
        else
        {
            vec3_1[0] = scaling[0];
            vec3_1[1] = scaling[1];
            vec3_1[2] = scaling[2];
        }
        if (!rotation)
        {
            Matrix.identity(mat4_5);
        }
        else
        {
            Matrix.fromQuat(mat4_5, rotation);
        }
        vec3_2[0] = pscx - prcx;
        vec3_2[1] = pscy - prcy;
        vec3_2[2] = pscz - prcz;
        vec3_3[0] = prcx + ptx;
        vec3_3[1] = prcy + pty;
        vec3_3[2] = prcz + ptz;
        return transformationInto(out);
    } // Matrix.cpp:66

    /**
     * Carbon: Transformation2DMatrix (math/src/Matrix.cpp:147-222)
     * 2D transformation matrix (Carbon's Vector2 overload; vector arguments may be null, rotations are scalars)
     * Adapted: the six products are worked out by `transformationInto`, which leaves out the terms that the
     * translation, scaling and rotation matrices fix at zero or one. Tolerance: none for finite values; see there.
     * @param {matrix} out
     * @param {?Float32Array} scalingCenter - 2 floats or null
     * @param {number} scalingRotation
     * @param {?Float32Array} scaling - 2 floats or null
     * @param {?Float32Array} rotationCenter - 2 floats or null
     * @param {number} rotation
     * @param {?Float32Array} translation - 2 floats or null
     * @returns {matrix} out
     */
    static fromTransformation2D(out, scalingCenter, scalingRotation, scaling, rotationCenter, rotation, translation)
    {
        const
            vec3_0 = scratch.vec3_0,
            vec3_1 = scratch.vec3_1,
            vec3_2 = scratch.vec3_2,
            vec3_3 = scratch.vec3_3,
            mat4_1 = scratch.mat4_1,
            mat4_3 = scratch.mat4_3,
            mat4_5 = scratch.mat4_5;

        let pscx = 0, pscy = 0;
        if (scalingCenter)
        {
            pscx = scalingCenter[0];
            pscy = scalingCenter[1];
        }
        const pscz = 0;
        let prcx = 0, prcy = 0;
        if (rotationCenter)
        {
            prcx = rotationCenter[0];
            prcy = rotationCenter[1];
        }
        const prcz = 0;
        let ptx = 0, pty = 0;
        if (translation)
        {
            ptx = translation[0];
            pty = translation[1];
        }
        const ptz = 0;
        vec3_0[0] = -pscx;
        vec3_0[1] = -pscy;
        vec3_0[2] = -pscz;
        if (scalingRotation === 0)
        {
            Matrix.identity(mat4_1);
            Matrix.identity(mat4_3);
        }
        else
        {
            Matrix.fromZRotation(mat4_3, scalingRotation);
            Matrix.invert(mat4_1, mat4_3);
        }
        if (!scaling)
        {
            vec3_1[0] = 1;
            vec3_1[1] = 1;
            vec3_1[2] = 1;
        }
        else
        {
            vec3_1[0] = scaling[0];
            vec3_1[1] = scaling[1];
            vec3_1[2] = 1.0;
        }
        if (rotation === 0)
        {
            Matrix.identity(mat4_5);
        }
        else
        {
            Matrix.fromZRotation(mat4_5, rotation);
        }
        vec3_2[0] = pscx - prcx;
        vec3_2[1] = pscy - prcy;
        vec3_2[2] = pscz - prcz;
        vec3_3[0] = prcx + ptx;
        vec3_3[1] = prcy + pty;
        vec3_3[2] = prcz + ptz;
        return transformationInto(out);
    } // Matrix.cpp:147

    /**
     * Carbon: LookAtMatrix (math/include/Matrix_inline.h:671-701)
     * Look-at view matrix (eye, target, up)
     * @param {matrix} out
     * @param {Float32Array} peye - 3 floats
     * @param {Float32Array} pat - 3 floats
     * @param {Float32Array} pup - 3 floats
     * @returns {matrix} out
     */
    static lookAt(out, peye, pat, pup)
    {
        const ex = peye[0], ey = peye[1], ez = peye[2];
        const vec2x = pat[0] - ex, vec2y = pat[1] - ey, vec2z = pat[2] - ez;
        const vec3_0 = v3Normalize(scratch.vec3_0, vec2x, vec2y, vec2z);
        const vec3_1 = v3Cross(scratch.vec3_1, pup[0], pup[1], pup[2], vec3_0[0], vec3_0[1], vec3_0[2]);
        const vec3_2 = v3Cross(scratch.vec3_2, vec3_0[0], vec3_0[1], vec3_0[2], vec3_1[0], vec3_1[1], vec3_1[2]);
        const vec3_3 = v3Normalize(scratch.vec3_3, vec3_1[0], vec3_1[1], vec3_1[2]);
        const vec3_4 = v3Normalize(scratch.vec3_4, vec3_2[0], vec3_2[1], vec3_2[2]);
        out[0] = -vec3_3[0];
        out[4] = -vec3_3[1];
        out[8] = -vec3_3[2];
        out[12] = v3Dot(vec3_3[0], vec3_3[1], vec3_3[2], ex, ey, ez);
        out[1] = vec3_4[0];
        out[5] = vec3_4[1];
        out[9] = vec3_4[2];
        out[13] = -v3Dot(vec3_4[0], vec3_4[1], vec3_4[2], ex, ey, ez);
        out[2] = -vec3_0[0];
        out[6] = -vec3_0[1];
        out[10] = -vec3_0[2];
        out[14] = v3Dot(vec3_0[0], vec3_0[1], vec3_0[2], ex, ey, ez);
        out[3] = 0.0;
        out[7] = 0.0;
        out[11] = 0.0;
        out[15] = 1.0;
        return out;
    } // Matrix_inline.h:671

    /**
     * Perspective projection from vertical field of view and aspect ratio
     * @param {matrix} out
     * @param {number} fovy
     * @param {number} aspect
     * @param {number} zn
     * @param {number} zf
     * @returns {matrix} out
     */
    static perspectiveZO(out, fovy, aspect, zn, zf)
    {
        Matrix.identity(out);
        out[0] = 1.0 / (aspect * Math.tan(fovy / 2.0));
        out[5] = 1.0 / Math.tan(fovy / 2.0);
        out[10] = zf / (zn - zf);
        out[11] = -1.0;
        out[14] = (zf * zn) / (zn - zf);
        out[15] = 0.0;
        return out;
    } // Matrix_inline.h:704

    /**
     * Modelled on: PerspectiveFovMatrix (math/include/Matrix_inline.h:704)
     * Ours: `perspectiveZO` with the vertical field of view in degrees.
     * @param {matrix} out
     * @param {number} fovyDegrees
     * @param {number} aspect
     * @param {number} zn
     * @param {number} zf
     * @returns {matrix} out
     */
    static perspectiveZODegrees(out, fovyDegrees, aspect, zn, zf)
    {
        return Matrix.perspectiveZO(out, degreesToRadians(fovyDegrees), aspect, zn, zf);
    }

    /**
     * Off-center perspective projection
     * @param {matrix} out
     * @param {number} l
     * @param {number} r
     * @param {number} b
     * @param {number} t
     * @param {number} zn
     * @param {number} zf
     * @returns {matrix} out
     */
    static perspectiveOffCenter(out, l, r, b, t, zn, zf)
    {
        Matrix.identity(out);
        out[0] = 2.0 * zn / (r - l);
        out[5] = -2.0 * zn / (b - t);
        out[8] = 1.0 + 2.0 * l / (r - l);
        out[9] = -1.0 - 2.0 * t / (b - t);
        out[10] = zf / (zn - zf);
        out[14] = (zn * zf) / (zn - zf);
        out[11] = -1.0;
        out[15] = 0.0;
        return out;
    } // Matrix_inline.h:717

    /**
     * Orthographic projection from width/height
     * @param {matrix} out
     * @param {number} w
     * @param {number} h
     * @param {number} zn
     * @param {number} zf
     * @returns {matrix} out
     */
    static orthoCentered(out, w, h, zn, zf)
    {
        Matrix.identity(out);
        out[0] = 2.0 / w;
        out[5] = 2.0 / h;
        out[10] = 1.0 / (zn - zf);
        out[14] = zn / (zn - zf);
        return out;
    } // Matrix_inline.h:738

    /**
     * Off-center orthographic projection
     * @param {matrix} out
     * @param {number} l
     * @param {number} r
     * @param {number} b
     * @param {number} t
     * @param {number} zn
     * @param {number} zf
     * @returns {matrix} out
     */
    static orthoZO(out, l, r, b, t, zn, zf)
    {
        Matrix.identity(out);
        out[0] = 2.0 / (r - l);
        out[5] = 2.0 / (t - b);
        out[10] = 1.0 / (zn - zf);
        out[12] = -1.0 - 2.0 * l / (r - l);
        out[13] = 1.0 + 2.0 * t / (b - t);
        out[14] = zn / (zn - zf);
        return out;
    } // Matrix_inline.h:749

    /**
     * Transposes a matrix
     * @param {matrix} out - may alias m
     * @param {matrix} m
     * @returns {matrix} out
     */
    static transpose(out, m)
    {
        const m01 = m[1], m02 = m[2], m03 = m[3],
            m10 = m[4], m12 = m[6], m13 = m[7],
            m20 = m[8], m21 = m[9], m23 = m[11],
            m30 = m[12], m31 = m[13], m32 = m[14];
        out[0] = m[0]; out[1] = m10; out[2] = m20; out[3] = m30;
        out[4] = m01; out[5] = m[5]; out[6] = m21; out[7] = m31;
        out[8] = m02; out[9] = m12; out[10] = m[10]; out[11] = m32;
        out[12] = m03; out[13] = m13; out[14] = m23; out[15] = m[15];
        return out;
    } // Matrix_inline.h:494

    /**
     * Determinant of a matrix
     * @param {matrix} m
     * @returns {number}
     */
    static determinant(m)
    {
        const a0 = m[0] * m[5] - m[1] * m[4];
        const a1 = m[0] * m[6] - m[2] * m[4];
        const a2 = m[0] * m[7] - m[3] * m[4];
        const a3 = m[1] * m[6] - m[2] * m[5];
        const a4 = m[1] * m[7] - m[3] * m[5];
        const a5 = m[2] * m[7] - m[3] * m[6];
        const b0 = m[8] * m[13] - m[9] * m[12];
        const b1 = m[8] * m[14] - m[10] * m[12];
        const b2 = m[8] * m[15] - m[11] * m[12];
        const b3 = m[9] * m[14] - m[10] * m[13];
        const b4 = m[9] * m[15] - m[11] * m[13];
        const b5 = m[10] * m[15] - m[11] * m[14];
        return a0 * b5 - a1 * b4 + a2 * b3 + a3 * b2 - a4 * b1 + a5 * b0;
    } // Matrix_inline.h:505

    /**
     * Carbon: Inverse (math/src/Matrix.cpp:7-46)
     * Inverts a matrix; a singular matrix is copied through unchanged.
     * Adapted: Caller-owned output, double scalar intermediates, float32 result storage.
     * @param {matrix} out - may alias m
     * @param {matrix} m
     * @returns {matrix} out
     */
    static invert(out, m)
    {
        return inverseInto(out, m, true);
    } // Matrix.cpp:7

    /**
     * Carbon: bool Inverse( Matrix& out, float& det, const Matrix& m ) (math/src/Matrix.cpp:49-62)
     * Inverts a matrix and returns the determinant; when singular (0) out is left
     * untouched. Adapted: Returns the determinant in place of the C++ output reference
     * and the bool; test it against zero, not JS truthiness (NaN still takes the
     * inversion path, as C++ `!det` does).
     * @param {matrix} out - may alias m
     * @param {matrix} m
     * @returns {number} determinant
     */
    static invertDeterminant(out, m)
    {
        inverseInto(out, m, false);
        return inverseDeterminant[0];
    } // Matrix.cpp:49

    /**
     * Carbon: bool Inverse( Matrix& out, const Matrix& m ) (math/include/Matrix_inline.h:524-528)
     * Forwards to invertDeterminant with a discarded determinant, as Carbon does.
     * @param {matrix} out - may alias m
     * @param {matrix} m
     * @returns {boolean} false when m is singular and out was left untouched
     */
    static tryInvert(out, m)
    {
        return Matrix.invertDeterminant(out, m) !== 0;
    } // Matrix_inline.h:524

    /**
     * Carbon: TransformCoord (math/include/Matrix_inline.h:560-577)
     * Transforms a coordinate (row-vector v * M with perspective divide; zero norm yields the origin)
     * @param {Float32Array} out - receiving vec3 (may alias coord or the matrix)
     * @param {Float32Array} coord - 3 floats
     * @param {matrix} transform
     * @returns {Float32Array} out
     */
    static transformCoord(out, coord, transform)
    {
        const x = coord[0], y = coord[1], z = coord[2];
        const norm = transform[3] * x + transform[7] * y + transform[11] * z + transform[15];
        if (norm !== 0)
        {
            const result0 = (x * transform[0] + y * transform[4] + z * transform[8] + transform[12]) / norm;
            const result1 = (x * transform[1] + y * transform[5] + z * transform[9] + transform[13]) / norm;
            const result2 = (x * transform[2] + y * transform[6] + z * transform[10] + transform[14]) / norm;
            out[0] = result0;
            out[1] = result1;
            out[2] = result2;
        }
        else
        {
            out[0] = 0.0;
            out[1] = 0.0;
            out[2] = 0.0;
        }
        return out;
    } // Matrix_inline.h:560

    /**
     * Carbon: TransformNormal (math/include/Matrix_inline.h:580-586)
     * Transforms a normal (row-vector v * M, rotation part only)
     * @param {Float32Array} out - receiving vec3 (may alias normal or the matrix)
     * @param {Float32Array} normal - 3 floats
     * @param {matrix} transform
     * @returns {Float32Array} out
     */
    static transformNormal(out, normal, transform)
    {
        const x = normal[0], y = normal[1], z = normal[2];
        const result0 = x * transform[0] + y * transform[4] + z * transform[8];
        const result1 = x * transform[1] + y * transform[5] + z * transform[9];
        const result2 = x * transform[2] + y * transform[6] + z * transform[10];
        out[0] = result0;
        out[1] = result1;
        out[2] = result2;
        return out;
    } // Matrix_inline.h:580

    /**
     * Carbon: Transform (math/include/Matrix.h, three overloads)
     * Routes by point.length, exactly 4, 3 or 2, and throws otherwise: a length is all JS
     * can see of the C++ point type, so engine code calls transformVector4,
     * transformVector3 or transformVector2.
     * @param {Float32Array} out - receiving vec4 (may alias point or the matrix)
     * @param {Float32Array} point - 4, 3 or 2 floats
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static transform(out, point, m)
    {
        switch (point.length)
        {
            case 4: return Matrix.transformVector4(out, point, m);
            case 3: return Matrix.transformVector3(out, point, m);
            case 2: return Matrix.transformVector2(out, point, m);
        }
        throw new TypeError(`Matrix.transform: no Carbon overload takes a ${point.length}-component point.`);
    }

    /**
     * Carbon: Transform( const Vector4& point, const Matrix& transform ) (math/include/Matrix_inline.h:589)
     * Row-vector transform p * m; also Carbon's operator*( Vector4, Matrix ) (:293, identical arithmetic).
     * @param {Float32Array} out - receiving vec4 (may alias point or the matrix)
     * @param {Float32Array} point - 4 floats
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static transformVector4(out, point, m)
    {
        const x = point[0], y = point[1], z = point[2], w = point[3];
        const result0 = x * m[0] + y * m[4] + z * m[8] + w * m[12];
        const result1 = x * m[1] + y * m[5] + z * m[9] + w * m[13];
        const result2 = x * m[2] + y * m[6] + z * m[10] + w * m[14];
        const result3 = x * m[3] + y * m[7] + z * m[11] + w * m[15];
        out[0] = result0;
        out[1] = result1;
        out[2] = result2;
        out[3] = result3;
        return out;
    } // Matrix_inline.h:589

    /**
     * Carbon: Transform( const Vector3& point, const Matrix& transform ) (math/include/Matrix_inline.h:599)
     * Point transform with an implicit w of 1.
     * Fix (Matrix_inline.h:599-606; Carbon known defect CE-508): Carbon's w is the plain sum of the fourth column,
     * with no point term, which is right only for an affine matrix. Here w is x * _14 + y * _24 + z * _34 + _44, the
     * same for every affine matrix and right for a projection.
     * @param {Float32Array} out - receiving vec4 (may alias point or the matrix)
     * @param {Float32Array} point - 3 floats
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static transformVector3(out, point, m)
    {
        const x = point[0], y = point[1], z = point[2];
        const result0 = x * m[0] + y * m[4] + z * m[8] + m[12];
        const result1 = x * m[1] + y * m[5] + z * m[9] + m[13];
        const result2 = x * m[2] + y * m[6] + z * m[10] + m[14];
        const result3 = x * m[3] + y * m[7] + z * m[11] + m[15];
        out[0] = result0;
        out[1] = result1;
        out[2] = result2;
        out[3] = result3;
        return out;
    } // Matrix_inline.h:599

    /**
     * Carbon: Transform( const Vector2& v, const Matrix& m ) (math/include/Matrix_inline.h:609)
     * @param {Float32Array} out - receiving vec4 (may alias v or the matrix)
     * @param {Float32Array} v - 2 floats
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static transformVector2(out, v, m)
    {
        const x = v[0], y = v[1];
        const result0 = x * m[0] + y * m[4] + m[12];
        const result1 = x * m[1] + y * m[5] + m[13];
        const result2 = x * m[2] + y * m[6] + m[14];
        const result3 = x * m[3] + y * m[7] + m[15];
        out[0] = result0;
        out[1] = result1;
        out[2] = result2;
        out[3] = result3;
        return out;
    } // Matrix_inline.h:609

    /**
     * Carbon: Matrix::operator* (math/include/Matrix_inline.h:304-311)
     * Carbon operator*(Matrix, Vector4): dots the matrix ROWS with p - the
     * transpose of Matrix.transform, deliberately a different function
     * @param {Float32Array} out - receiving vec4 (may alias p or the matrix)
     * @param {Float32Array} p - 4 floats
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static transformByTranspose(out, p, m)
    {
        const x = p[0], y = p[1], z = p[2], w = p[3];
        const result0 = m[0] * x + m[1] * y + m[2] * z + m[3] * w;
        const result1 = m[4] * x + m[5] * y + m[6] * z + m[7] * w;
        const result2 = m[8] * x + m[9] * y + m[10] * z + m[11] * w;
        const result3 = m[12] * x + m[13] * y + m[14] * z + m[15] * w;
        out[0] = result0;
        out[1] = result1;
        out[2] = result2;
        out[3] = result3;
        return out;
    } // Matrix_inline.h:304

    /**
     * Carbon: TransformCoords (math/include/Matrix_inline.h:620-660)
     * Batch TransformCoord over strided arrays (folds Carbon's four TransformCoords
     * overloads; offsets/strides are in floats, out may be the same array as in)
     * @param {Float32Array} outArray
     * @param {number} outOffset
     * @param {number} outStride
     * @param {Float32Array} inArray
     * @param {number} inOffset
     * @param {number} inStride
     * @param {number} count
     * @param {matrix} m
     * @returns {Float32Array} outArray
     */
    static transformCoords(outArray, outOffset, outStride, inArray, inOffset, inStride, count, m)
    {
        // TransformCoord (Matrix_inline.h:560-577) per point, written out. Each point is read before it is written,
        // and m is read again for each point, as Carbon reads it: outArray may hold m.
        for (let i = 0; i < count; ++i)
        {
            const src = inOffset + i * inStride;
            const dst = outOffset + i * outStride;
            const x = inArray[src], y = inArray[src + 1], z = inArray[src + 2];
            const norm = m[3] * x + m[7] * y + m[11] * z + m[15];
            if (norm !== 0)
            {
                const result0 = (x * m[0] + y * m[4] + z * m[8] + m[12]) / norm;
                const result1 = (x * m[1] + y * m[5] + z * m[9] + m[13]) / norm;
                const result2 = (x * m[2] + y * m[6] + z * m[10] + m[14]) / norm;
                outArray[dst] = result0;
                outArray[dst + 1] = result1;
                outArray[dst + 2] = result2;
            }
            else
            {
                outArray[dst] = 0.0;
                outArray[dst + 1] = 0.0;
                outArray[dst + 2] = 0.0;
            }
        }
        return outArray;
    } // Matrix_inline.h:620 (also :631, :640, :650)

    /**
     * Carbon: Decompose (math/src/Matrix.cpp:225-269)
     * Decomposes a matrix into scaling, rotation quaternion and translation (Carbon's argument order)
     * @param {Float32Array} scaling - receiving vec3
     * @param {Float32Array} rotation - receiving quaternion
     * @param {Float32Array} translation - receiving vec3
     * @param {matrix} m
     */
    static decompose(scaling, rotation, translation, m)
    {
        scaling[0] = v3Length(m[0], m[1], m[2]);
        scaling[1] = v3Length(m[4], m[5], m[6]);
        scaling[2] = v3Length(m[8], m[9], m[10]);

        translation[0] = m[12];
        translation[1] = m[13];
        translation[2] = m[14];

        if (scaling[0] === 0.0 || scaling[1] === 0.0 || scaling[2] === 0.0)
        {
            rotation[0] = 0.0;
            rotation[1] = 0.0;
            rotation[2] = 0.0;
            rotation[3] = 1.0;
        }
        else
        {
            const mat4_7 = Matrix.identity(scratch.mat4_7);
            mat4_7[0] = m[0] / scaling[0];
            mat4_7[1] = m[1] / scaling[0];
            mat4_7[2] = m[2] / scaling[0];
            mat4_7[4] = m[4] / scaling[1];
            mat4_7[5] = m[5] / scaling[1];
            mat4_7[6] = m[6] / scaling[1];
            mat4_7[8] = m[8] / scaling[2];
            mat4_7[9] = m[9] / scaling[2];
            mat4_7[10] = m[10] / scaling[2];
            Quaternion.fromMatrix(rotation, mat4_7);
        }
    } // Matrix.cpp:225

    /**
     * Ours: decomposes a matrix that may mirror into scaling, rotation and translation, in `decompose`'s argument
     * order, keeping the mirror as a negative X scale so the parts recompose the matrix. Carbon's Decompose keeps
     * every scale positive and reads the rotation from the improper basis; glTF node matrices and SKINR placements must
     * recompose exactly, so a reflected basis negates X here, and a zero-length axis is rebuilt from the others. The
     * rotation is read with `Quaternion.fromMatrix` from the scale-normalized basis.
     * @meta.cjs
     * @param {Float32Array} scaling - receiving vec3
     * @param {Float32Array} rotation - receiving quaternion
     * @param {Float32Array} translation - receiving vec3
     * @param {matrix} m
     * @returns {matrix} m
     */
    static decomposeSigned(scaling, rotation, translation, m)
    {
        let
            scaleX = Math.sqrt(m[0] * m[0] + m[1] * m[1] + m[2] * m[2]),
            scaleY = Math.sqrt(m[4] * m[4] + m[5] * m[5] + m[6] * m[6]),
            scaleZ = Math.sqrt(m[8] * m[8] + m[9] * m[9] + m[10] * m[10]);

        if (Matrix.determinant(m) < 0) scaleX = -scaleX;

        translation[0] = m[12];
        translation[1] = m[13];
        translation[2] = m[14];
        scaling[0] = scaleX;
        scaling[1] = scaleY;
        scaling[2] = scaleZ;

        const nonZeroScaleCount = Number(scaleX !== 0) + Number(scaleY !== 0) + Number(scaleZ !== 0);
        if (nonZeroScaleCount === 0)
        {
            rotation[0] = 0;
            rotation[1] = 0;
            rotation[2] = 0;
            rotation[3] = 1;
            return m;
        }

        const normalized = Matrix.copy(scratch.mat4_0, m);
        if (scaleX !== 0)
        {
            normalized[0] /= scaleX;
            normalized[1] /= scaleX;
            normalized[2] /= scaleX;
        }
        if (scaleY !== 0)
        {
            normalized[4] /= scaleY;
            normalized[5] /= scaleY;
            normalized[6] /= scaleY;
        }
        if (scaleZ !== 0)
        {
            normalized[8] /= scaleZ;
            normalized[9] /= scaleZ;
            normalized[10] /= scaleZ;
        }

        if (nonZeroScaleCount >= 2 && scaleX === 0)
        {
            normalized[0] = normalized[5] * normalized[10] - normalized[6] * normalized[9];
            normalized[1] = normalized[6] * normalized[8] - normalized[4] * normalized[10];
            normalized[2] = normalized[4] * normalized[9] - normalized[5] * normalized[8];
        }
        else if (nonZeroScaleCount >= 2 && scaleY === 0)
        {
            normalized[4] = normalized[9] * normalized[2] - normalized[10] * normalized[1];
            normalized[5] = normalized[10] * normalized[0] - normalized[8] * normalized[2];
            normalized[6] = normalized[8] * normalized[1] - normalized[9] * normalized[0];
        }
        else if (nonZeroScaleCount >= 2 && scaleZ === 0)
        {
            normalized[8] = normalized[1] * normalized[6] - normalized[2] * normalized[5];
            normalized[9] = normalized[2] * normalized[4] - normalized[0] * normalized[6];
            normalized[10] = normalized[0] * normalized[5] - normalized[1] * normalized[4];
        }
        else if (nonZeroScaleCount === 1)
        {
            // One axis left: the other two are made perpendicular to it from a helper axis, as gl-matrix normalizes.
            // The rows x, y and z of normalized start at 0, 4 and 8.
            if (scaleX !== 0)
            {
                v3CrossAt(normalized, 8, normalized, 0, Math.abs(normalized[1]) < 0.9 ? Matrix._axisY : Matrix._axisZ, 0);
                normalizeAxisAt(normalized, 8);
                v3CrossAt(normalized, 4, normalized, 8, normalized, 0);
            }
            else if (scaleY !== 0)
            {
                v3CrossAt(normalized, 0, normalized, 4, Math.abs(normalized[6]) < 0.9 ? Matrix._axisZ : Matrix._axisX, 0);
                normalizeAxisAt(normalized, 0);
                v3CrossAt(normalized, 8, normalized, 0, normalized, 4);
            }
            else
            {
                v3CrossAt(normalized, 0, Math.abs(normalized[9]) < 0.9 ? Matrix._axisY : Matrix._axisX, 0, normalized, 8);
                normalizeAxisAt(normalized, 0);
                v3CrossAt(normalized, 4, normalized, 8, normalized, 0);
            }
        }

        Quaternion.fromMatrix(rotation, normalized);
        return m;
    }

    /** `decomposeSigned`'s helper axes. */
    static _axisX = Float32Array.of(1, 0, 0);
    static _axisY = Float32Array.of(0, 1, 0);
    static _axisZ = Float32Array.of(0, 0, 1);

    /** Normalizes an axis in place as gl-matrix does: by the reciprocal square root, a zero axis staying zero. */
    static _normalizeAxis(a)
    {
        normalizeAxisAt(a, 0);
        return a;
    }

    /**
     * Carbon: IsMirrored (MatrixUtils.cpp:28-31)
     * @param {Float32Array} m
     * @returns {boolean} true for a negative determinant
     */
    static isMirrored(m)
    {
        return Matrix.determinant(m) < 0.0;
    } // MatrixUtils.cpp:28

    /**
     * Carbon: DecomposeMirrorAware (MatrixUtils.cpp:33-46)
     * Decompose, except that a mirrored matrix has row mirrorAxis negated first and the
     * matching scale component negated after.
     * @param {Float32Array} scale - receives the scale
     * @param {Float32Array} rotation - receives the quaternion
     * @param {Float32Array} translation - receives the translation
     * @param {Float32Array} m
     * @param {number} [mirrorAxis=0] Carbon's default argument (MatrixUtils.h:33)
     */
    static decomposeMirrorAware(scale, rotation, translation, m, mirrorAxis = 0)
    {
        if (!Matrix.isMirrored(m))
        {
            Matrix.decompose(scale, rotation, translation, m);
            return;
        }
        const mirrored = Matrix.copy(scratch.mat4_0, m);
        mirrored[mirrorAxis * 4] = -mirrored[mirrorAxis * 4];
        mirrored[mirrorAxis * 4 + 1] = -mirrored[mirrorAxis * 4 + 1];
        mirrored[mirrorAxis * 4 + 2] = -mirrored[mirrorAxis * 4 + 2];
        Matrix.decompose(scale, rotation, translation, mirrored);
        scale[mirrorAxis] = -scale[mirrorAxis];
    } // MatrixUtils.cpp:33

    /**
     * Carbon: DeconstructProjectionMatrix (MatrixUtils.cpp:48-63)
     * Aspect ratio, field of view and clip distances of a perspective projection. Carbon's
     * comment derives front = -_43/_33 for a left-handed matrix; the code is _43/_33, which
     * is the near distance for the right-handed projections Carbon builds.
     * Adapted: Carbon writes four `float&` outputs; JS has no float references, so they land
     * in one caller-owned array, out = [asp, fov, frontClip, backClip].
     * @param {Float32Array} out - receives [asp, fov, frontClip, backClip]
     * @param {Float32Array} proj
     * @returns {Float32Array} out
     */
    static deconstructProjection(out, proj)
    {
        out[0] = proj[0] ? proj[5] / proj[0] : 0.0;
        out[1] = proj[5] ? 2.0 * Math.atan(Math.fround(1.0 / proj[5])) : 0.0;
        out[2] = proj[10] ? proj[14] / proj[10] : 0.0;
        out[3] = out[2] * proj[10] / (proj[10] + 1);
        return out;
    } // MatrixUtils.cpp:48

    /**
     * Carbon: TriMatrixCopyFrom3x4( Matrix* out, const Float4x3* in ) (MatrixUtils.cpp:101-116)
     * Copies the 3x4 into the first three columns; the fourth column of out is unchanged.
     * @param {Float32Array} out
     * @param {Float32Array} input - Float4x3, Carbon's `in`
     * @returns {Float32Array} out
     */
    static copyFrom3x4(out, input)
    {
        out[0] = input[0];
        out[4] = input[1];
        out[8] = input[2];
        out[12] = input[3];
        out[1] = input[4];
        out[5] = input[5];
        out[9] = input[6];
        out[13] = input[7];
        out[2] = input[8];
        out[6] = input[9];
        out[10] = input[10];
        out[14] = input[11];
        return out;
    } // MatrixUtils.cpp:98

    /**
     * Carbon: TriMatrixCopyFrom3x4( Matrix* out, const granny_matrix_3x4* in ) (MatrixUtils.cpp:74-89, WITH_GRANNY)
     * Indexes (*in)[r][c] exactly as the Float4x3 overload indexes elements[r * 4 + c], so
     * this returns Matrix.copyFrom3x4's call.
     * @param {Float32Array} out
     * @param {Float32Array} input - twelve floats, [r][c] row-major
     * @returns {Float32Array} out
     */
    static copyFrom3x4Granny(out, input)
    {
        return Matrix.copyFrom3x4(out, input);
    } // MatrixUtils.cpp:66

    // ------------------------------------------------------------------------------------
    // Matrix extensions
    // ------------------------------------------------------------------------------------

    /**
     * Carbon: TriMatrixTranspose (TriMath.cpp:526-567)
     * Transposes, storing only the elements that fit in sizeInBytes (32: 4x2, 48: 4x3, 64: 4x4);
     * the unstored elements of out keep their values.
     * @param {Float32Array} out - may alias input
     * @param {Float32Array} input - Carbon's `in`
     * @param {number} sizeInBytes
     * @returns {Float32Array} out
     */
    static transposeSizeInBytes(out, input, sizeInBytes)
    {
        let f;
        out[0] = input[0];
        out[5] = input[5];
        f = input[1];
        out[1] = input[4];
        out[4] = f;
        f = input[2];
        out[2] = input[8];
        if (sizeInBytes > 32)
        {
            out[8] = f;
        }
        f = input[6];
        out[6] = input[9];
        if (sizeInBytes > 32)
        {
            out[9] = f;
        }
        f = input[3];
        out[3] = input[12];
        if (sizeInBytes > 48)
        {
            out[12] = f;
        }
        f = input[7];
        out[7] = input[13];
        if (sizeInBytes > 48)
        {
            out[13] = f;
        }
        if (sizeInBytes > 32)
        {
            out[10] = input[10];
            f = input[11];
            out[11] = input[14];
            if (sizeInBytes > 48)
            {
                out[14] = f;
            }
            if (sizeInBytes > 48)
            {
                out[15] = input[15];
            }
        }
        return out;
    } // TriMath.cpp:526

    /**
     * Carbon: TriMatrixRotationArc (TriMath.cpp:570-577)
     * The rotation matrix of `Quaternion.rotationTo`: taking direction v1 to direction v2.
     * Quirk (TriMath.cpp:288-326; Carbon known defect CE-514): within about 0.26 degrees of antiparallel it is a half
     * turn, taking v1 to -v1, not to v2, as `Quaternion.rotationTo`. Reproduced.
     * @param {Float32Array} out
     * @param {Float32Array} v1
     * @param {Float32Array} v2
     * @returns {Float32Array} out
     */
    static rotationTo(out, v1, v2)
    {
        const quat_1 = triMathScratch.quat_1;
        Quaternion.rotationTo(quat_1, v1, v2);
        return Matrix.fromQuat(out, quat_1);
    } // TriMath.cpp:570

    /**
     * Carbon: TriMatrixArcFromForward (TriMath.cpp:580-611)
     * @param {Float32Array} out
     * @param {Float32Array} v
     * @returns {Float32Array} out
     */
    static arcFromForward(out, v)
    {
        // Float32: Carbon's norm is a Vector3
        const vec3_0 = triMathScratch.vec3_0;
        Vector3.normalize(vec3_0, v);
        const x = vec3_0[0], y = vec3_0[1], z = vec3_0[2];
        Matrix.identity(out);
        if (z < f32(-0.99999))
        {
            return out;
        }
        if (z > f32(0.99999))
        {
            out[5] = -1.0;
            out[10] = -1.0;
            return out;
        }
        const h = f32((1.0 + z) / f32(x * x + y * y));
        out[0] = h * y * y - z;
        out[1] = -h * x * y;
        out[2] = x;

        out[4] = out[1];
        out[5] = h * x * x - z;
        out[6] = y;

        out[8] = -x;
        out[9] = -y;
        out[10] = -z;
        return out;
    } // TriMath.cpp:580

    /**
     * Carbon: TriMatrixTranslate( Matrix* out, const Matrix* m, const Vector3* v ) (TriMath.cpp:613-620)
     * Transforms by m, then translates by v: m * TranslationMatrix(v) without the multiply.
     * @param {Float32Array} out - may alias m
     * @param {Float32Array} m
     * @param {Float32Array} v
     * @returns {Float32Array} out
     */
    static translateAfter(out, m, v)
    {
        Matrix.copy(out, m);
        out[12] += v[0];
        out[13] += v[1];
        out[14] += v[2];
        return out;
    } // TriMath.cpp:613

    /**
     * Carbon: TriMatrixTranslate( Matrix* out, const Vector3* v, const Matrix* m ) (TriMath.cpp:622-629)
     * Translates by v, then transforms by m: TranslationMatrix(v) * m without the multiply.
     * @param {Float32Array} out - may alias m
     * @param {Float32Array} v
     * @param {Float32Array} m
     * @returns {Float32Array} out
     */
    static translateBefore(out, v, m)
    {
        const x = v[0], y = v[1], z = v[2];
        Matrix.copy(out, m);
        out[12] += x * out[0] + y * out[4] + z * out[8];
        out[13] += x * out[1] + y * out[5] + z * out[9];
        out[14] += x * out[2] + y * out[6] + z * out[10];
        return out;
    } // TriMath.cpp:622

    /**
     * Carbon: TriMatrixRotate( Matrix* out, const Matrix* m, const Quaternion* q ) (TriMath.cpp:631-637)
     * out = m * RotationMatrix(q): transforms by m, then rotates by q.
     * @param {Float32Array} out - may alias m
     * @param {Float32Array} m
     * @param {Float32Array} q
     * @returns {Float32Array} out
     */
    static rotateAfter(out, m, q)
    {
        const mat4_0 = scratch.mat4_0;
        Matrix.fromQuat(mat4_0, q);
        return Matrix.multiply(out, m, mat4_0);
    } // TriMath.cpp:631

    /**
     * Carbon: TriMatrixRotate( Matrix* out, const Quaternion* q, const Matrix* m ) (TriMath.cpp:639-645)
     * out = RotationMatrix(q) * m: rotates by q, then transforms by m.
     * @param {Float32Array} out - may alias m
     * @param {Float32Array} q
     * @param {Float32Array} m
     * @returns {Float32Array} out
     */
    static rotateBefore(out, q, m)
    {
        const mat4_0 = scratch.mat4_0;
        Matrix.fromQuat(mat4_0, q);
        return Matrix.multiply(out, mat4_0, m);
    } // TriMath.cpp:639

    /**
     * Carbon: TriMatrixChangeBase (TriMath.cpp:647-671)
     * Rows X = Cross(up, fwd), Y = up, Z = fwd; no translation.
     * @param {Float32Array} out
     * @param {Float32Array} fwd
     * @param {Float32Array} up
     * @returns {Float32Array} out
     */
    static changeBase(out, fwd, up)
    {
        // Float32: Carbon's cross is a Vector3
        const vec3_0 = triMathScratch.vec3_0;
        Vector3.cross(vec3_0, up, fwd);
        out[0] = vec3_0[0];
        out[1] = vec3_0[1];
        out[2] = vec3_0[2];
        out[3] = 0.0;

        out[4] = up[0];
        out[5] = up[1];
        out[6] = up[2];
        out[7] = 0.0;

        out[8] = fwd[0];
        out[9] = fwd[1];
        out[10] = fwd[2];
        out[11] = 0.0;

        out[12] = 0.0;
        out[13] = 0.0;
        out[14] = 0.0;
        out[15] = 1.0;
        return out;
    } // TriMath.cpp:647

    /**
     * Carbon: TriMatrixRemoveScaling (TriMath.cpp:683-693)
     * Normalizes the X, Y and Z basis rows.
     * @param {Float32Array} out - may alias input
     * @param {Float32Array} input - Carbon's `in`
     * @returns {Float32Array} out
     */
    static removeScaling(out, input)
    {
        if (out !== input)
        {
            Matrix.copy(out, input);
        }
        normalizeRow(out, 0);
        normalizeRow(out, 4);
        normalizeRow(out, 8);
        return out;
    } // TriMath.cpp:683

    /**
     * Carbon: TriMatrixRemoveTranslation (TriMath.cpp:704-712)
     * @param {Float32Array} out - may alias input
     * @param {Float32Array} input - Carbon's `in`
     * @returns {Float32Array} out
     */
    static removeTranslation(out, input)
    {
        if (out !== input)
        {
            Matrix.copy(out, input);
        }
        out[12] = out[13] = out[14] = 0.0;
        return out;
    } // TriMath.cpp:704

    /**
     * Carbon: TriMatrixOverwriteTranslation (TriMath.cpp:724-734)
     * @param {Float32Array} out - may alias input
     * @param {Float32Array} input - Carbon's `in`
     * @param {Float32Array} t
     * @returns {Float32Array} out
     */
    static setTranslation(out, input, t)
    {
        if (out !== input)
        {
            Matrix.copy(out, input);
        }
        out[12] = t[0];
        out[13] = t[1];
        out[14] = t[2];
        return out;
    } // TriMath.cpp:724

    // ------------------------------------------------------------------------------------
    // Ours: gl-matrix's mat4 operations the port lacks, in Carbon's order
    // ------------------------------------------------------------------------------------

    /**
     * Ours: a new matrix from sixteen numbers, row by row, as gl-matrix's `mat4.fromValues` makes it.
     * @meta.cjs
     * @param {number} m00
     * @param {number} m01
     * @param {number} m02
     * @param {number} m03
     * @param {number} m10
     * @param {number} m11
     * @param {number} m12
     * @param {number} m13
     * @param {number} m20
     * @param {number} m21
     * @param {number} m22
     * @param {number} m23
     * @param {number} m30
     * @param {number} m31
     * @param {number} m32
     * @param {number} m33
     * @returns {matrix}
     */
    static fromValues(m00, m01, m02, m03, m10, m11, m12, m13, m20, m21, m22, m23, m30, m31, m32, m33)
    {
        return Matrix.set(new Float32Array(16), m00, m01, m02, m03, m10, m11, m12, m13, m20, m21, m22, m23, m30, m31, m32, m33);
    }

    /**
     * Ours: a matrix whose basis rows are a Matrix3's, with no translation. Replaces the runtime's `mat4.fromMat3`.
     * @meta.cjs
     * @param {matrix} out
     * @param {ArrayLike<number>} m - Matrix3, 9 floats
     * @returns {matrix} out
     */
    static fromMatrix3(out, m)
    {
        // Written element by element, as fromScaling is. Every element of m is read before out is written.
        const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3], m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7], m8 = m[8];
        out[0] = m0;
        out[1] = m1;
        out[2] = m2;
        out[3] = 0;
        out[4] = m3;
        out[5] = m4;
        out[6] = m5;
        out[7] = 0;
        out[8] = m6;
        out[9] = m7;
        out[10] = m8;
        out[11] = 0;
        out[12] = 0;
        out[13] = 0;
        out[14] = 0;
        out[15] = 1;
        return out;
    }

    /**
     * Modelled on: Decompose (math/src/Matrix.cpp:225-269)
     * Ours: the length of each basis row, the scaling `decompose` reports, without the rest of the decomposition
     * (gl-matrix's `mat4.getScaling`).
     * @meta.cjs
     * @param {Float32Array} out - receiving vec3
     * @param {matrix} m
     * @returns {Float32Array} out
     */
    static getScaling(out, m)
    {
        const x = v3Length(m[0], m[1], m[2]), y = v3Length(m[4], m[5], m[6]), z = v3Length(m[8], m[9], m[10]);
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    }

    /**
     * Modelled on: TransformationMatrix (math/include/Matrix_inline.h:662-668)
     * Ours: rotates by q, then translates by v: `fromScalingRotationTranslation` with a unit scale (gl-matrix's
     * `mat4.fromRotationTranslation`).
     * @meta.cjs
     * @param {matrix} out
     * @param {Float32Array} q - quaternion
     * @param {Float32Array} v - translation, 3 floats
     * @returns {matrix} out
     */
    static fromRotationTranslation(out, q, v)
    {
        const x = v[0], y = v[1], z = v[2];
        Matrix.fromQuat(out, q);
        out[12] = x;
        out[13] = y;
        out[14] = z;
        return out;
    }

    /**
     * Ours: scales by s about the origin o, rotates by q about it, then translates by v (gl-matrix's
     * `mat4.fromRotationTranslationScaleOrigin`): in Carbon's order, T( -o ) * S( s ) * R( q ) * T( o ) * T( v ).
     * @meta.cjs
     * @param {matrix} out
     * @param {Float32Array} q - quaternion
     * @param {Float32Array} v - translation, 3 floats
     * @param {Float32Array} s - scaling, 3 floats
     * @param {Float32Array} o - origin of the scaling and rotation, 3 floats
     * @returns {matrix} out
     */
    static fromRotationTranslationScaleOrigin(out, q, v, s, o)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        const sx = s[0], sy = s[1], sz = s[2];
        const ox = o[0], oy = o[1], oz = o[2];
        const vx = v[0], vy = v[1], vz = v[2];

        const out0 = (1.0 - 2.0 * (y * y + z * z)) * sx;
        const out1 = 2.0 * (x * y + z * w) * sx;
        const out2 = 2.0 * (x * z - y * w) * sx;
        const out4 = 2.0 * (x * y - z * w) * sy;
        const out5 = (1.0 - 2.0 * (x * x + z * z)) * sy;
        const out6 = 2.0 * (y * z + x * w) * sy;
        const out8 = 2.0 * (x * z + y * w) * sz;
        const out9 = 2.0 * (y * z - x * w) * sz;
        const out10 = (1.0 - 2.0 * (x * x + y * y)) * sz;

        return Matrix.set(out,
            out0, out1, out2, 0,
            out4, out5, out6, 0,
            out8, out9, out10, 0,
            vx + ox - (out0 * ox + out4 * oy + out8 * oz),
            vy + oy - (out1 * ox + out5 * oy + out9 * oz),
            vz + oz - (out2 * ox + out6 * oy + out10 * oz),
            1);
    }

    /**
     * Ours: the adjugate (gl-matrix's `mat4.adjoint`): the inverse times the determinant.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {matrix} m
     * @returns {matrix} out
     */
    static adjoint(out, m)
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

        out[0] = a11 * b11 - a12 * b10 + a13 * b09;
        out[1] = a02 * b10 - a01 * b11 - a03 * b09;
        out[2] = a31 * b05 - a32 * b04 + a33 * b03;
        out[3] = a22 * b04 - a21 * b05 - a23 * b03;
        out[4] = a12 * b08 - a10 * b11 - a13 * b07;
        out[5] = a00 * b11 - a02 * b08 + a03 * b07;
        out[6] = a32 * b02 - a30 * b05 - a33 * b01;
        out[7] = a20 * b05 - a22 * b02 + a23 * b01;
        out[8] = a10 * b10 - a11 * b08 + a13 * b06;
        out[9] = a01 * b08 - a00 * b10 - a03 * b06;
        out[10] = a30 * b04 - a31 * b02 + a33 * b00;
        out[11] = a21 * b02 - a20 * b04 - a23 * b00;
        out[12] = a11 * b07 - a10 * b09 - a12 * b06;
        out[13] = a00 * b09 - a01 * b07 + a02 * b06;
        out[14] = a31 * b01 - a30 * b03 - a32 * b00;
        out[15] = a20 * b03 - a21 * b01 + a22 * b00;
        return out;
    }

    /**
     * Ours: the Frobenius norm (gl-matrix's `mat4.frob`).
     * @meta.cjs
     * @param {matrix} m
     * @returns {number}
     */
    static frob(m)
    {
        let sum = 0;
        for (let i = 0; i < 16; ++i) sum += m[i] * m[i];
        return Math.sqrt(sum);
    }

    /**
     * Modelled on: TriVectorIsIdentical (TriMath.cpp:24-27)
     * Ours: compares within a tolerance: the length of the difference, over all sixteen elements, is under epsilon.
     * gl-matrix's `mat4.equals` tests each element against a relative tolerance.
     * @meta.cjs
     * @param {matrix} a
     * @param {matrix} b
     * @param {number} [epsilon=1e-5] Carbon's default (TriMath.h:40)
     * @returns {boolean}
     */
    static equals(a, b, epsilon = 1e-5)
    {
        let sum = 0;
        for (let i = 0; i < 16; ++i)
        {
            const d = a[i] - b[i];
            sum += d * d;
        }
        return sum < epsilon * epsilon;
    }

    /**
     * Ours: a + b * f, element by element (gl-matrix's `mat4.multiplyScalarAndAdd`). gl-matrix's
     * `mat4.multiplyScalar` is `scale`.
     * @meta.cjs
     * @param {matrix} out
     * @param {matrix} a
     * @param {matrix} b
     * @param {number} f
     * @returns {matrix} out
     */
    static multiplyScalarAndAdd(out, a, b, f)
    {
        for (let i = 0; i < 16; ++i) out[i] = a[i] + b[i] * f;
        return out;
    }

    /**
     * Ours: a right-handed perspective projection from the bounds of the near plane, depth -1 to 1 as OpenGL clips
     * it (gl-matrix's `mat4.frustum`). Carbon's, with depth 0 to 1, is `perspectiveOffCenter`.
     * @meta.cjs
     * @param {matrix} out
     * @param {number} left
     * @param {number} right
     * @param {number} bottom
     * @param {number} top
     * @param {number} near
     * @param {number} far
     * @returns {matrix} out
     */
    static frustum(out, left, right, bottom, top, near, far)
    {
        const rl = 1 / (right - left);
        const tb = 1 / (top - bottom);
        const nf = 1 / (near - far);
        return Matrix.set(out,
            near * 2 * rl, 0, 0, 0,
            0, near * 2 * tb, 0, 0,
            (right + left) * rl, (top + bottom) * tb, (far + near) * nf, -1,
            0, 0, far * near * 2 * nf, 0);
    }

    /**
     * Ours: a right-handed perspective projection from a vertical field of view, depth -1 to 1 as OpenGL clips it
     * (gl-matrix's `mat4.perspectiveNO`, which its `mat4.perspective` names too). An infinite far plane gives the
     * infinite projection. Carbon's, with depth 0 to 1, is `perspectiveZO`.
     * @meta.cjs
     * @param {matrix} out
     * @param {number} fovy - vertical field of view, radians
     * @param {number} aspect - width over height
     * @param {number} near
     * @param {number} far - may be Infinity
     * @returns {matrix} out
     */
    static perspectiveNO(out, fovy, aspect, near, far)
    {
        const f = 1.0 / Math.tan(fovy / 2);
        Matrix.set(out,
            f / aspect, 0, 0, 0,
            0, f, 0, 0,
            0, 0, -1, -1,
            0, 0, -2 * near, 0);
        if (far !== Infinity)
        {
            const nf = 1 / (near - far);
            out[10] = (far + near) * nf;
            out[14] = 2 * far * near * nf;
        }
        return out;
    }

    /**
     * Ours: `perspectiveNO` with the vertical field of view in degrees.
     * @meta.cjs
     * @param {matrix} out
     * @param {number} fovyDegrees
     * @param {number} aspect
     * @param {number} near
     * @param {number} far
     * @returns {matrix} out
     */
    static perspectiveNODegrees(out, fovyDegrees, aspect, near, far)
    {
        return Matrix.perspectiveNO(out, degreesToRadians(fovyDegrees), aspect, near, far);
    }

    /**
     * The four half angles of a field of view, in degrees, as WebXR gives them.
     * @typedef {object} FieldOfView
     * @property {number} upDegrees
     * @property {number} downDegrees
     * @property {number} leftDegrees
     * @property {number} rightDegrees
     */

    /**
     * Ours: a right-handed perspective projection from the four half angles of a field of view, depth 0 to 1
     * (gl-matrix's `mat4.perspectiveFromFieldOfView`).
     * @meta.cjs
     * @param {matrix} out
     * @param {FieldOfView} fov
     * @param {number} near
     * @param {number} far
     * @returns {matrix} out
     */
    static perspectiveFromFieldOfView(out, fov, near, far)
    {
        const upTan = Math.tan(degreesToRadians(fov.upDegrees));
        const downTan = Math.tan(degreesToRadians(fov.downDegrees));
        const leftTan = Math.tan(degreesToRadians(fov.leftDegrees));
        const rightTan = Math.tan(degreesToRadians(fov.rightDegrees));
        const xScale = 2.0 / (leftTan + rightTan);
        const yScale = 2.0 / (upTan + downTan);
        return Matrix.set(out,
            xScale, 0, 0, 0,
            0, yScale, 0, 0,
            -((leftTan - rightTan) * xScale * 0.5), (upTan - downTan) * yScale * 0.5, far / (near - far), -1,
            0, 0, far * near / (near - far), 0);
    }

    /**
     * Ours: an orthographic projection from the bounds of the view volume, depth -1 to 1 as OpenGL clips it
     * (gl-matrix's `mat4.orthoNO`, which its `mat4.ortho` names too). Carbon's, with depth 0 to 1, is `orthoZO`.
     * @meta.cjs
     * @param {matrix} out
     * @param {number} left
     * @param {number} right
     * @param {number} bottom
     * @param {number} top
     * @param {number} near
     * @param {number} far
     * @returns {matrix} out
     */
    static orthoNO(out, left, right, bottom, top, near, far)
    {
        const lr = 1 / (left - right);
        const bt = 1 / (bottom - top);
        const nf = 1 / (near - far);
        return Matrix.set(out,
            -2 * lr, 0, 0, 0,
            0, -2 * bt, 0, 0,
            0, 0, 2 * nf, 0,
            (left + right) * lr, (top + bottom) * bt, (far + near) * nf, 1);
    }

    /**
     * Ours: the world matrix of an object at eye whose -Z row points at target (gl-matrix's `mat4.targetTo`): rows
     * X = Normalize( Cross( up, Z ) ), Y = Cross( Z, X ) and Z = Normalize( eye - target ), with eye as the
     * translation. A zero-length axis stays zero. `lookAt` is the view matrix, this one's inverse.
     * @meta.cjs
     * @param {matrix} out
     * @param {Float32Array} eye - 3 floats
     * @param {Float32Array} target - 3 floats
     * @param {Float32Array} up - 3 floats
     * @returns {matrix} out
     */
    static targetTo(out, eye, target, up)
    {
        const eyex = eye[0], eyey = eye[1], eyez = eye[2];
        const upx = up[0], upy = up[1], upz = up[2];
        let z0 = eyex - target[0], z1 = eyey - target[1], z2 = eyez - target[2];
        let len = z0 * z0 + z1 * z1 + z2 * z2;
        if (len > 0)
        {
            len = 1 / Math.sqrt(len);
            z0 *= len;
            z1 *= len;
            z2 *= len;
        }
        let x0 = upy * z2 - upz * z1, x1 = upz * z0 - upx * z2, x2 = upx * z1 - upy * z0;
        len = x0 * x0 + x1 * x1 + x2 * x2;
        if (len > 0)
        {
            len = 1 / Math.sqrt(len);
            x0 *= len;
            x1 *= len;
            x2 *= len;
        }
        return Matrix.set(out,
            x0, x1, x2, 0,
            z1 * x2 - z2 * x1, z2 * x0 - z0 * x2, z0 * x1 - z1 * x0, 0,
            z0, z1, z2, 0,
            eyex, eyey, eyez, 1);
    }

    /**
     * Modelled on: TriMatrixRotate( Matrix* out, const Quaternion* q, const Matrix* m ) (TriMath.cpp:639-645)
     * Ours: rotates about X by the angle, then transforms by m: fromXRotation( angle ) * m without the multiply.
     * gl-matrix's `mat4.rotateX(out, m, angle)`.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {number} angle - radians
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateXBefore(out, angle, m)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const m10 = m[4], m11 = m[5], m12 = m[6], m13 = m[7];
        const m20 = m[8], m21 = m[9], m22 = m[10], m23 = m[11];
        if (out !== m) Matrix.copy(out, m);
        out[4] = m10 * c + m20 * s;
        out[5] = m11 * c + m21 * s;
        out[6] = m12 * c + m22 * s;
        out[7] = m13 * c + m23 * s;
        out[8] = m20 * c - m10 * s;
        out[9] = m21 * c - m11 * s;
        out[10] = m22 * c - m12 * s;
        out[11] = m23 * c - m13 * s;
        return out;
    }

    /**
     * Ours: `rotateXBefore` with the angle in degrees.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {number} degrees
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateXBeforeDegrees(out, degrees, m)
    {
        return Matrix.rotateXBefore(out, degreesToRadians(degrees), m);
    }

    /**
     * Modelled on: TriMatrixRotate( Matrix* out, const Quaternion* q, const Matrix* m ) (TriMath.cpp:639-645)
     * Ours: rotates about Y by the angle, then transforms by m: fromYRotation( angle ) * m without the multiply.
     * gl-matrix's `mat4.rotateY(out, m, angle)`.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {number} angle - radians
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateYBefore(out, angle, m)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const m00 = m[0], m01 = m[1], m02 = m[2], m03 = m[3];
        const m20 = m[8], m21 = m[9], m22 = m[10], m23 = m[11];
        if (out !== m) Matrix.copy(out, m);
        out[0] = m00 * c - m20 * s;
        out[1] = m01 * c - m21 * s;
        out[2] = m02 * c - m22 * s;
        out[3] = m03 * c - m23 * s;
        out[8] = m00 * s + m20 * c;
        out[9] = m01 * s + m21 * c;
        out[10] = m02 * s + m22 * c;
        out[11] = m03 * s + m23 * c;
        return out;
    }

    /**
     * Ours: `rotateYBefore` with the angle in degrees.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {number} degrees
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateYBeforeDegrees(out, degrees, m)
    {
        return Matrix.rotateYBefore(out, degreesToRadians(degrees), m);
    }

    /**
     * Modelled on: TriMatrixRotate( Matrix* out, const Quaternion* q, const Matrix* m ) (TriMath.cpp:639-645)
     * Ours: rotates about Z by the angle, then transforms by m: fromZRotation( angle ) * m without the multiply.
     * gl-matrix's `mat4.rotateZ(out, m, angle)`.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {number} angle - radians
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateZBefore(out, angle, m)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const m00 = m[0], m01 = m[1], m02 = m[2], m03 = m[3];
        const m10 = m[4], m11 = m[5], m12 = m[6], m13 = m[7];
        if (out !== m) Matrix.copy(out, m);
        out[0] = m00 * c + m10 * s;
        out[1] = m01 * c + m11 * s;
        out[2] = m02 * c + m12 * s;
        out[3] = m03 * c + m13 * s;
        out[4] = m10 * c - m00 * s;
        out[5] = m11 * c - m01 * s;
        out[6] = m12 * c - m02 * s;
        out[7] = m13 * c - m03 * s;
        return out;
    }

    /**
     * Ours: `rotateZBefore` with the angle in degrees.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {number} degrees
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateZBeforeDegrees(out, degrees, m)
    {
        return Matrix.rotateZBefore(out, degreesToRadians(degrees), m);
    }

    /**
     * Modelled on: TriMatrixTranslate( Matrix* out, const Vector3* v, const Matrix* m ) (TriMath.cpp:622-629) and
     * ScalingMatrix( const Vector3& ) (math/include/Matrix_inline.h:355)
     * Ours: scales by v, then transforms by m: ScalingMatrix( v ) * m without the multiply. Carbon has no
     * TriMatrixScale. gl-matrix's `mat4.scale(out, m, v)`. `scale` multiplies every element by one number.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {Float32Array} v - scaling, 3 floats
     * @param {matrix} m
     * @returns {matrix} out
     */
    static scaleBefore(out, v, m)
    {
        const x = v[0], y = v[1], z = v[2];
        out[0] = m[0] * x;
        out[1] = m[1] * x;
        out[2] = m[2] * x;
        out[3] = m[3] * x;
        out[4] = m[4] * y;
        out[5] = m[5] * y;
        out[6] = m[6] * y;
        out[7] = m[7] * y;
        out[8] = m[8] * z;
        out[9] = m[9] * z;
        out[10] = m[10] * z;
        out[11] = m[11] * z;
        out[12] = m[12];
        out[13] = m[13];
        out[14] = m[14];
        out[15] = m[15];
        return out;
    }

    /**
     * Modelled on: TriMatrixRotate( Matrix* out, const Quaternion* q, const Matrix* m ) (TriMath.cpp:639-645), with
     * RotationMatrix( const Vector3& axis, float angle ) (math/include/Matrix_inline.h:388-413)
     * Ours: rotates about the axis by the angle, then transforms by m: RotationMatrix( axis, angle ) * m.
     * gl-matrix's `mat4.rotate(out, m, angle, axis)`. The axis is normalized as `fromAxisAngle` does it; a zero
     * axis gives no null, where gl-matrix returns one. `rotateBefore` takes a quaternion.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {Float32Array} axis - 3 floats
     * @param {number} angle - radians
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateAxisAngleBefore(out, axis, angle, m)
    {
        const mat4_0 = scratch.mat4_0;
        axisAngle[0] = angle;
        axisAngleInto(mat4_0, axis);
        return Matrix.multiply(out, mat4_0, m);
    }

    /**
     * Ours: `rotateAxisAngleBefore` with the angle in degrees.
     * @meta.cjs
     * @param {matrix} out - may alias m
     * @param {Float32Array} axis - 3 floats
     * @param {number} degrees
     * @param {matrix} m
     * @returns {matrix} out
     */
    static rotateAxisAngleBeforeDegrees(out, axis, degrees, m)
    {
        return Matrix.rotateAxisAngleBefore(out, axis, degreesToRadians(degrees), m);
    }
}

// ---------------------------------------------------------------------------
// Inlined Carbon vector arithmetic (Vector3/Vector4 modules are not a
// dependency of this file; these are literal ports used internally).
// ---------------------------------------------------------------------------

/** Vector3 dot product */
function v3Dot(ax, ay, az, bx, by, bz)
{
    return ax * bx + ay * by + az * bz;
} // Vector3_inline.h:163

/** Vector3 length */
function v3Length(x, y, z)
{
    return Math.sqrt(v3Dot(x, y, z, x, y, z));
} // Vector3_inline.h:175

/** Vector3 normalize (overflow-guarded, writes [x, y, z] into out3) */
function v3Normalize(out3, x, y, z)
{
    const max = Math.max(Math.max(Math.abs(x), Math.abs(y)), Math.abs(z));
    const d = max ? max : 1;
    const mx = x / d, my = y / d, mz = z / d;
    // Length, written out: a double handed back by a call that is not inlined is put on the heap
    let length = Math.sqrt(mx * mx + my * my + mz * mz);
    if (length) length = 1 / length;
    out3[0] = mx * length;
    out3[1] = my * length;
    out3[2] = mz * length;
    return out3;
} // Vector3_inline.h:181

/**
 * Normalizes one basis row of a matrix in place, in the float steps of `Vector3.normalize`: Carbon's
 * `out->GetX() = Normalize( out->GetX() )` without a view of the row.
 * @param {matrix} m The matrix.
 * @param {number} o The row's first index: 0, 4 or 8.
 * @returns {void}
 */
function normalizeRow(m, o)
{
    const x = m[o], y = m[o + 1], z = m[o + 2];
    // Prevent overflow to +inf for large vectors (due to the required squaring)
    const max = Math.max(Math.max(Math.abs(x), Math.abs(y)), Math.abs(z));
    const fDiv = f32(1 / (max ? max : 1));
    const mx = f32(x * fDiv), my = f32(y * fDiv), mz = f32(z * fDiv);
    let length = f32(Math.sqrt(mx * mx + my * my + mz * mz));
    if (length)
    {
        length = f32(1 / length);
    }
    m[o] = mx * length;
    m[o + 1] = my * length;
    m[o + 2] = mz * length;
} // Vector3_inline.h:181

/**
 * Cross product of three floats of a at ao and three of b at bo, into three floats of out at o, as
 * `Vector3.cross` works it out. Both inputs are read before out is written.
 * @param {Float32Array} out
 * @param {number} o
 * @param {Float32Array} a
 * @param {number} ao
 * @param {Float32Array} b
 * @param {number} bo
 * @returns {void}
 */
function v3CrossAt(out, o, a, ao, b, bo)
{
    const ax = a[ao], ay = a[ao + 1], az = a[ao + 2];
    const bx = b[bo], by = b[bo + 1], bz = b[bo + 2];
    out[o] = ay * bz - az * by;
    out[o + 1] = az * bx - ax * bz;
    out[o + 2] = ax * by - ay * bx;
} // Vector3_inline.h:195

/**
 * Normalizes three floats of a at o in place as gl-matrix does: by the reciprocal square root, a zero axis staying
 * zero.
 * @param {Float32Array} a
 * @param {number} o
 * @returns {void}
 */
function normalizeAxisAt(a, o)
{
    let inverse = a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2];
    if (inverse > 0) inverse = 1 / Math.sqrt(inverse);
    a[o] *= inverse;
    a[o + 1] *= inverse;
    a[o + 2] *= inverse;
}

/** Vector3 cross product (writes [x, y, z] into out3) */
function v3Cross(out3, ax, ay, az, bx, by, bz)
{
    out3[0] = ay * bz - az * by;
    out3[1] = az * bx - ax * bz;
    out3[2] = ax * by - ay * bx;
    return out3;
} // Vector3_inline.h:195

// ---------------------------------------------------------------------------
// Construction / element access
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Compound operators
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Basis accessors. Carbon returns mutable Vector3 references into the matrix;
// the view* forms are the equivalent zero-copy aliases (subarrays SHARE the
// matrix storage - writes through them write the matrix), the get* forms copy.
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Factories
// ---------------------------------------------------------------------------

// ---------------------------------------------------------------------------
// Transpose / determinant / inverse
// ---------------------------------------------------------------------------

/**
 * Carbon: Inverse (math/src/Matrix.cpp:7-46)
 * Unrolls the donor row gathers and Vector4 Cross expressions into caller-owned storage.
 * Adapted: Double scalar intermediates; preserve the returned Matrix's float32 storage.
 * Cache all input elements before writing so out may overlap the input.
 * @param {matrix} out Receiving matrix.
 * @param {matrix} m Input matrix.
 * @param {boolean} copySingular What a zero determinant does: true copies m to out (Matrix.cpp:13-16), false leaves
 * out untouched (Matrix.cpp:54-57). A NaN determinant follows the donor arithmetic path.
 * @returns {matrix} out
 */
function inverseInto(out, m, copySingular)
{
    const det = inverseDeterminant[0] = Matrix.determinant(m);
    if (det === 0 && !copySingular)
    {
        return out;
    }
    const f = Math.fround;
    const m0 = m[0], m1 = m[1], m2 = m[2], m3 = m[3];
    const m4 = m[4], m5 = m[5], m6 = m[6], m7 = m[7];
    const m8 = m[8], m9 = m[9], m10 = m[10], m11 = m[11];
    const m12 = m[12], m13 = m[13], m14 = m[14], m15 = m[15];

    if (det === 0)
    {
        out[0] = m0; out[1] = m1; out[2] = m2; out[3] = m3;
        out[4] = m4; out[5] = m5; out[6] = m6; out[7] = m7;
        out[8] = m8; out[9] = m9; out[10] = m10; out[11] = m11;
        out[12] = m12; out[13] = m13; out[14] = m14; out[15] = m15;
        return out;
    }

    const signedDet0 = 1 / det;
    out[0] = f(signedDet0 * (m5 * (m10 * m15 - m14 * m11) - m6 * (m9 * m15 - m13 * m11) + m7 * (m9 * m14 - m10 * m13)));
    out[4] = f(signedDet0 * (-(m4 * (m10 * m15 - m14 * m11) - m6 * (m8 * m15 - m12 * m11) + m7 * (m8 * m14 - m12 * m10))));
    out[8] = f(signedDet0 * (m4 * (m9 * m15 - m13 * m11) - m5 * (m8 * m15 - m12 * m11) + m7 * (m8 * m13 - m12 * m9)));
    out[12] = f(signedDet0 * (-(m4 * (m9 * m14 - m13 * m10) - m5 * (m8 * m14 - m12 * m10) + m6 * (m8 * m13 - m12 * m9))));

    const signedDet1 = -1 / det;
    out[1] = f(signedDet1 * (m1 * (m10 * m15 - m14 * m11) - m2 * (m9 * m15 - m13 * m11) + m3 * (m9 * m14 - m10 * m13)));
    out[5] = f(signedDet1 * (-(m0 * (m10 * m15 - m14 * m11) - m2 * (m8 * m15 - m12 * m11) + m3 * (m8 * m14 - m12 * m10))));
    out[9] = f(signedDet1 * (m0 * (m9 * m15 - m13 * m11) - m1 * (m8 * m15 - m12 * m11) + m3 * (m8 * m13 - m12 * m9)));
    out[13] = f(signedDet1 * (-(m0 * (m9 * m14 - m13 * m10) - m1 * (m8 * m14 - m12 * m10) + m2 * (m8 * m13 - m12 * m9))));

    const signedDet2 = 1 / det;
    out[2] = f(signedDet2 * (m1 * (m6 * m15 - m14 * m7) - m2 * (m5 * m15 - m13 * m7) + m3 * (m5 * m14 - m6 * m13)));
    out[6] = f(signedDet2 * (-(m0 * (m6 * m15 - m14 * m7) - m2 * (m4 * m15 - m12 * m7) + m3 * (m4 * m14 - m12 * m6))));
    out[10] = f(signedDet2 * (m0 * (m5 * m15 - m13 * m7) - m1 * (m4 * m15 - m12 * m7) + m3 * (m4 * m13 - m12 * m5)));
    out[14] = f(signedDet2 * (-(m0 * (m5 * m14 - m13 * m6) - m1 * (m4 * m14 - m12 * m6) + m2 * (m4 * m13 - m12 * m5))));

    const signedDet3 = -1 / det;
    out[3] = f(signedDet3 * (m1 * (m6 * m11 - m10 * m7) - m2 * (m5 * m11 - m9 * m7) + m3 * (m5 * m10 - m6 * m9)));
    out[7] = f(signedDet3 * (-(m0 * (m6 * m11 - m10 * m7) - m2 * (m4 * m11 - m8 * m7) + m3 * (m4 * m10 - m8 * m6))));
    out[11] = f(signedDet3 * (m0 * (m5 * m11 - m9 * m7) - m1 * (m4 * m11 - m8 * m7) + m3 * (m4 * m9 - m8 * m5)));
    out[15] = f(signedDet3 * (-(m0 * (m5 * m10 - m9 * m6) - m1 * (m4 * m10 - m8 * m6) + m2 * (m4 * m9 - m8 * m5))));
    return out;
}

/**
 * Carbon: TransformationMatrix (math/src/Matrix.cpp:66-143), Transformation2DMatrix (math/src/Matrix.cpp:147-222)
 * The product `m1 * m2 * m3 * m4 * m5 * m6 * m7` both end in, from scratch its two callers fill: `vec3_0` is m1's
 * translation, `mat4_1` m2, `vec3_1` m3's scaling, `mat4_3` m4, `vec3_2` m5's translation, `mat4_5` m6 and
 * `vec3_3` m7's translation. They are read from scratch and not passed, so that no caller hands a number over.
 * Adapted: Carbon multiplies six times in full. Of the seven matrices three are translations, one is a scaling and
 * two are rotations with no translation, so most terms of those products are a value times zero or one. This works
 * out the others alone, in Carbon's order, each product rounded to float as Carbon's Matrix stores it. m2 is read
 * in full: it is an inverse, and nothing fixes its last row and column.
 * Tolerance: none for finite values. A term left out is a finite value times zero, which is a zero, or times one,
 * which is the value, so every element is the float the six full products give. Two things differ. A zero can
 * have the other sign, since Carbon's sums add zeros and -0 + 0 is +0; the last column's is kept as Carbon's. And
 * where an element is infinite or NaN, Carbon's infinity times zero makes the whole row NaN and this does not.
 * `test/matrix.test.mjs` compares the two over random finite arguments.
 * @param {matrix} out Receiving matrix.
 * @returns {matrix} out
 */
function transformationInto(out)
{
    const m2 = scratch.mat4_1, m4 = scratch.mat4_3, m6 = scratch.mat4_5;
    const t1 = scratch.vec3_0, s3 = scratch.vec3_1, t5 = scratch.vec3_2, t7 = scratch.vec3_3;

    // m1 * m2: m2 with its last row replaced. Each element of the row reads its own column alone.
    const t1x = t1[0], t1y = t1[1], t1z = t1[2];
    m2[12] = t1x * m2[0] + t1y * m2[4] + t1z * m2[8] + m2[12];
    m2[13] = t1x * m2[1] + t1y * m2[5] + t1z * m2[9] + m2[13];
    m2[14] = t1x * m2[2] + t1y * m2[6] + t1z * m2[10] + m2[14];
    m2[15] = t1x * m2[3] + t1y * m2[7] + t1z * m2[11] + m2[15];

    const sx = s3[0], sy = s3[1], sz = s3[2];
    const a00 = m4[0], a01 = m4[1], a02 = m4[2];
    const a10 = m4[4], a11 = m4[5], a12 = m4[6];
    const a20 = m4[8], a21 = m4[9], a22 = m4[10];
    const t5x = t5[0], t5y = t5[1], t5z = t5[2];
    const b00 = m6[0], b01 = m6[1], b02 = m6[2];
    const b10 = m6[4], b11 = m6[5], b12 = m6[6];
    const b20 = m6[8], b21 = m6[9], b22 = m6[10];
    const t7x = t7[0], t7y = t7[1], t7z = t7[2];

    // The other five products, a row at a time. No product changes a row's last element, w. The inverse leaves -0
    // there, and Carbon's products add zeros to it, which makes it +0: so does the zero added here.
    for (let i = 0; i < 16; i += 4)
    {
        const w = m2[i + 3] + 0;
        // * m3
        let x = f32(m2[i] * sx), y = f32(m2[i + 1] * sy), z = f32(m2[i + 2] * sz);
        // * m4
        const x4 = f32(x * a00 + y * a10 + z * a20);
        const y4 = f32(x * a01 + y * a11 + z * a21);
        const z4 = f32(x * a02 + y * a12 + z * a22);
        // * m5
        x = f32(x4 + w * t5x);
        y = f32(y4 + w * t5y);
        z = f32(z4 + w * t5z);
        // * m6
        const x6 = f32(x * b00 + y * b10 + z * b20);
        const y6 = f32(x * b01 + y * b11 + z * b21);
        const z6 = f32(x * b02 + y * b12 + z * b22);
        // * m7
        out[i] = x6 + w * t7x;
        out[i + 1] = y6 + w * t7y;
        out[i + 2] = z6 + w * t7z;
        out[i + 3] = w;
    }
    return out;
}

/**
 * Carbon: RotationMatrix (math/include/Matrix_inline.h:388-413)
 * The rotation about an axis by the angle in `axisAngle`: `fromAxisAngle`'s arithmetic. The angle is read from the
 * module slot and not passed, so that no caller has to put it on the heap to hand it over.
 * @param {matrix} out Receiving matrix.
 * @param {Float32Array} axis The axis, 3 floats; normalized here.
 * @returns {matrix} out
 */
function axisAngleInto(out, axis)
{
    const vec3_0 = v3Normalize(scratch.vec3_0, axis[0], axis[1], axis[2]);
    const nx = vec3_0[0], ny = vec3_0[1], nz = vec3_0[2];

    const angle = axisAngle[0];
    const sinAngle = Math.sin(angle);
    const cosAngle = Math.cos(angle);

    out[0] = (1.0 - cosAngle) * nx * nx + cosAngle;
    out[4] = (1.0 - cosAngle) * nx * ny - sinAngle * nz;
    out[8] = (1.0 - cosAngle) * nx * nz + sinAngle * ny;
    out[12] = 0;
    out[1] = (1.0 - cosAngle) * ny * nx + sinAngle * nz;
    out[5] = (1.0 - cosAngle) * ny * ny + cosAngle;
    out[9] = (1.0 - cosAngle) * ny * nz - sinAngle * nx;
    out[13] = 0;
    out[2] = (1.0 - cosAngle) * nz * nx - sinAngle * ny;
    out[6] = (1.0 - cosAngle) * nz * ny + sinAngle * nx;
    out[10] = (1.0 - cosAngle) * nz * nz + cosAngle;
    out[14] = 0;
    out[3] = 0;
    out[7] = 0;
    out[11] = 0;
    out[15] = 1;
    return out;
} // Matrix_inline.h:388

// ---------------------------------------------------------------------------
// Transforms
// ---------------------------------------------------------------------------

// Private, dirty scratch: every used component is written before it is read.
// These algorithms do not call one another or pass callbacks while holding slots.
// Vectors and matrices are Float32Array: Carbon's `Vector3` and `Matrix` locals are float, so each one stored here
// rounds as Carbon's does. Scratch never escapes this module.
const scratch = {
    vec3_0: new Float32Array(3),
    vec3_1: new Float32Array(3),
    vec3_2: new Float32Array(3),
    vec3_3: new Float32Array(3),
    vec3_4: new Float32Array(3),
    mat4_0: Matrix.create(),
    mat4_1: Matrix.create(),
    mat4_3: Matrix.create(),
    mat4_5: Matrix.create(),
    mat4_7: Matrix.create()
};

// The determinant inverseInto last worked out, for invertDeterminant to return. It is neither passed in nor returned
// as a number: a double that crosses a call that is not inlined is put on the heap, 16 bytes a call. Float64, so the
// determinant is the double Matrix.determinant returned.
const inverseDeterminant = new Float64Array(1);

// The angle axisAngleInto turns by, set by its callers. It is not passed as a number: this function is too long for
// the engine to inline, and a double handed to a call that is not inlined is put on the heap, 16 bytes a call.
const axisAngle = new Float64Array(1);

const f32 = Math.fround;

// Scratch for the TriMath functions, whose Carbon locals are float: a Vector3 and a Quaternion.
const triMathScratch = {
    vec3_0: new Float32Array(3),
    quat_1: new Float32Array(4)
};
