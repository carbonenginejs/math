// DirectXMath routines that Carbon's code calls directly and its own maths library does not wrap.
// Users reach them through the type they act on: `Vector3.directX`, `Quaternion.directX` and `Matrix.directX`.
// This module holds the bodies and the XM_ constants. Each XMVECTOR temporary is a float32 store, as the port's other
// DirectXMath routines keep them (boundingBox.js, XMVector3InverseRotate).

import { Quaternion } from "./Quaternion.js";

/** Float32 scratch for the XMVECTOR temporaries. */
const scratch = {
    a: new Float32Array(4), // alloc: module scratch, made once at load
    q: new Float32Array(4), // alloc: module scratch, made once at load
    result: new Float32Array(4) // alloc: module scratch, made once at load
};

/**
 * Rotates a vector by a quaternion: DirectXMath's XMVector3Rotate( V, RotationQuaternion ), the conjugate product
 * q* then (v, 0) then q. Carbon's cmf transforms call it (mesh/include/cmf/transforms.h:31-40, :58-74).
 *
 * XMVector3Rotate: A = XMVectorSelect( g_XMSelect1110, V, g_XMSelect1110 ), the vector with w = 0;
 * Q = XMQuaternionConjugate( RotationQuaternion ); Result = XMQuaternionMultiply( Q, A );
 * return XMQuaternionMultiply( Result, RotationQuaternion ). XMQuaternionMultiply( Q1, Q2 ) is Carbon's Q1 * Q2,
 * `Quaternion.multiply( out, Q1, Q2 )`.
 *
 * @param {Float32Array} out Receives the rotated vector; may be `v`.
 * @param {ArrayLike<number>} v The vector.
 * @param {ArrayLike<number>} rotationQuaternion The rotation quaternion.
 * @returns {Float32Array} out
 */
export function vector3Rotate(out, v, rotationQuaternion)
{
    const a = scratch.a, q = scratch.q, result = scratch.result;
    a[0] = v[0];
    a[1] = v[1];
    a[2] = v[2];
    a[3] = 0;
    Quaternion.conjugate(q, rotationQuaternion);
    Quaternion.multiply(result, q, a);
    Quaternion.multiply(result, result, rotationQuaternion);
    out[0] = result[0];
    out[1] = result[1];
    out[2] = result[2];
    return out;
}

const f32 = Math.fround;

export const XM_PI = f32(3.141592654);

export const XM_2PI = f32(6.283185307);

/** XM3_DECOMP_EPSILON, 0.0001f (DirectXMathMatrix.inl). */
const XM3_DECOMP_EPSILON = f32(0.0001);

/** The XMMATRIX temporary of `matrixDecompose` and the look-at rows: three basis rows, float32 as an XMVECTOR is. */
const basisScratch = [
    new Float32Array(3), // alloc: module scratch, made once at load
    new Float32Array(3), // alloc: module scratch, made once at load
    new Float32Array(3) // alloc: module scratch, made once at load
];

/** XMVector3Normalize in place: the vector over its length, a zero vector staying zero. */
function vector3NormalizeInPlace(v)
{
    let length = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
    if (length > 0) length = 1 / length;
    v[0] *= length;
    v[1] *= length;
    v[2] *= length;
}

/** XMVector3Cross( a, b ) into out, which is neither a nor b. */
function vector3Cross(out, a, b)
{
    out[0] = a[1] * b[2] - a[2] * b[1];
    out[1] = a[2] * b[0] - a[0] * b[2];
    out[2] = a[0] * b[1] - a[1] * b[0];
}

/** XM3RANKDECOMPOSE's last index, c: the smallest of x, y and z, ties resolved as the macro's strict tests do. */
function rankSmallest(x, y, z)
{
    if (x < y) return y < z || x < z ? 0 : 2;
    return x < z || y < z ? 1 : 2;
}

/**
 * The rotation quaternion of a matrix's upper 3x3, read as it stands: DirectXMath's XMQuaternionRotationMatrix( M )
 * (DirectXMathMisc.inl), which picks the largest quaternion component. No scale is divided out. Carbon calls it
 * at trinity/Eve/SpaceObject/Attachments/Sets/EveHazeSet.cpp:343 and EvePlaneSet.cpp:397. `Quaternion.fromMatrix`
 * is Carbon's own RotationQuaternion, whose branches differ.
 * @param {Float32Array} out Receives the quaternion.
 * @param {ArrayLike<number>} m The matrix, 16 floats.
 * @returns {Float32Array} out
 */
export function quaternionRotationMatrix(out, m)
{
    const m00 = m[0], m01 = m[1], m02 = m[2], m10 = m[4], m11 = m[5], m12 = m[6], m20 = m[8], m21 = m[9], r22 = m[10];
    if (r22 <= 0) // x^2 + y^2 >= z^2 + w^2
    {
        const dif10 = m11 - m00;
        const omr22 = 1 - r22;
        if (dif10 <= 0) // x^2 >= y^2
        {
            const fourXSqr = omr22 - dif10;
            const inv4x = 0.5 / Math.sqrt(fourXSqr);
            out[0] = fourXSqr * inv4x;
            out[1] = (m01 + m10) * inv4x;
            out[2] = (m02 + m20) * inv4x;
            out[3] = (m12 - m21) * inv4x;
        }
        else // y^2 >= x^2
        {
            const fourYSqr = omr22 + dif10;
            const inv4y = 0.5 / Math.sqrt(fourYSqr);
            out[0] = (m01 + m10) * inv4y;
            out[1] = fourYSqr * inv4y;
            out[2] = (m12 + m21) * inv4y;
            out[3] = (m20 - m02) * inv4y;
        }
    }
    else // z^2 + w^2 >= x^2 + y^2
    {
        const sum10 = m11 + m00;
        const opr22 = 1 + r22;
        if (sum10 <= 0) // z^2 >= w^2
        {
            const fourZSqr = opr22 - sum10;
            const inv4z = 0.5 / Math.sqrt(fourZSqr);
            out[0] = (m02 + m20) * inv4z;
            out[1] = (m12 + m21) * inv4z;
            out[2] = fourZSqr * inv4z;
            out[3] = (m01 - m10) * inv4z;
        }
        else // w^2 >= z^2
        {
            const fourWSqr = opr22 + sum10;
            const inv4w = 0.5 / Math.sqrt(fourWSqr);
            out[0] = (m12 - m21) * inv4w;
            out[1] = (m20 - m02) * inv4w;
            out[2] = (m01 - m10) * inv4w;
            out[3] = fourWSqr * inv4w;
        }
    }
    return out;
}

/**
 * A left-handed look-at view matrix: DirectXMath's XMMatrixLookAtLH( EyePosition, FocusPosition, UpDirection ),
 * which is XMMatrixLookToLH with the direction focus - eye (DirectXMathMatrix.inl). Carbon calls it at
 * trinity/Interior/Tr2InteriorScene.cpp:1251. `Matrix.lookAt` is Carbon's own right-handed LookAtMatrix.
 *
 * XMMatrixLookToLH: R2 = Normalize( EyeDirection ); R0 = Normalize( Cross( UpDirection, R2 ) );
 * R1 = Cross( R2, R0 ); the columns are R0, R1 and R2, and the translation row is their dots with -EyePosition.
 * DirectXMath asserts a direction and an up that are not zero; like it, this has no fallback for them.
 *
 * @param {Float32Array} out Receives the matrix, 16 floats.
 * @param {ArrayLike<number>} eyePosition The eye.
 * @param {ArrayLike<number>} focusPosition The point looked at.
 * @param {ArrayLike<number>} upDirection The up direction.
 * @returns {Float32Array} out
 */
export function matrixLookAtLH(out, eyePosition, focusPosition, upDirection)
{
    const r0 = basisScratch[0], r1 = basisScratch[1], r2 = basisScratch[2];
    const ex = eyePosition[0], ey = eyePosition[1], ez = eyePosition[2];
    r2[0] = focusPosition[0] - ex;
    r2[1] = focusPosition[1] - ey;
    r2[2] = focusPosition[2] - ez;
    vector3NormalizeInPlace(r2);
    vector3Cross(r0, upDirection, r2);
    vector3NormalizeInPlace(r0);
    vector3Cross(r1, r2, r0);

    out[0] = r0[0]; out[1] = r1[0]; out[2] = r2[0]; out[3] = 0;
    out[4] = r0[1]; out[5] = r1[1]; out[6] = r2[1]; out[7] = 0;
    out[8] = r0[2]; out[9] = r1[2]; out[10] = r2[2]; out[11] = 0;
    out[12] = -(r0[0] * ex + r0[1] * ey + r0[2] * ez);
    out[13] = -(r1[0] * ex + r1[1] * ey + r1[2] * ez);
    out[14] = -(r2[0] * ex + r2[1] * ey + r2[2] * ez);
    out[15] = 1;
    return out;
}

/**
 * A right-handed perspective projection over a view width and height at the near plane, depth 0 to 1:
 * DirectXMath's XMMatrixPerspectiveRH( ViewWidth, ViewHeight, NearZ, FarZ ) (DirectXMathMatrix.inl). Carbon calls
 * it at trinity/Eve/EveSpaceScene.cpp:1798. Carbon's own perspectives are `Matrix.perspectiveZO` (field of view)
 * and `Matrix.perspectiveOffCenter`.
 * @param {Float32Array} out Receives the matrix, 16 floats.
 * @param {number} viewWidth Width of the view volume at the near plane.
 * @param {number} viewHeight Height of the view volume at the near plane.
 * @param {number} nearZ Distance to the near plane.
 * @param {number} farZ Distance to the far plane.
 * @returns {Float32Array} out
 */
export function matrixPerspectiveRH(out, viewWidth, viewHeight, nearZ, farZ)
{
    const twoNearZ = nearZ + nearZ;
    const range = farZ / (nearZ - farZ);
    out[0] = twoNearZ / viewWidth; out[1] = 0; out[2] = 0; out[3] = 0;
    out[4] = 0; out[5] = twoNearZ / viewHeight; out[6] = 0; out[7] = 0;
    out[8] = 0; out[9] = 0; out[10] = range; out[11] = -1;
    out[12] = 0; out[13] = 0; out[14] = range * nearZ; out[15] = 0;
    return out;
}

/**
 * Decomposes a matrix into scale, rotation and translation: DirectXMath's XMMatrixDecompose( outScale, outRotQuat,
 * outTrans, M ) (DirectXMathMatrix.inl). Carbon calls it at trinity/Particle/Tr2GpuUniqueEmitter.cpp:35 and
 * trinity/Eve/SpaceObject/EveSpaceObject2.cpp:984. `Matrix.decompose` is Carbon's own Decompose, which never fails
 * and keeps every scale positive.
 *
 * The basis rows are normalized from the longest to the shortest, a row shorter than 0.0001 being rebuilt from the
 * others. A mirrored basis negates the longest row and its scale. The scale and translation are written first; the
 * rotation is written only when the normalized basis is a rotation, by `quaternionRotationMatrix`.
 *
 * @param {Float32Array} outScale Receives the scale, 3 floats.
 * @param {Float32Array} outRotQuat Receives the rotation quaternion; left as it was when the result is false.
 * @param {Float32Array} outTrans Receives the translation, 3 floats.
 * @param {ArrayLike<number>} m The matrix, 16 floats; none of the outputs.
 * @returns {boolean} False when the matrix is not a scale, rotation and translation.
 */
export function matrixDecompose(outScale, outRotQuat, outTrans, m)
{
    const basis = basisScratch;
    outTrans[0] = m[12];
    outTrans[1] = m[13];
    outTrans[2] = m[14];
    for (let i = 0; i < 3; i++)
    {
        const row = basis[i];
        row[0] = m[i * 4];
        row[1] = m[i * 4 + 1];
        row[2] = m[i * 4 + 2];
        outScale[i] = Math.sqrt(row[0] * row[0] + row[1] * row[1] + row[2] * row[2]);
    }

    // XM3RANKDECOMPOSE( a, b, c, x, y, z ): a the longest row, c the shortest.
    const x = outScale[0], y = outScale[1], z = outScale[2];
    const c = rankSmallest(x, y, z);
    let a, b;
    if (x < y)
    {
        if (y < z) { a = 2; b = 1; }
        else { a = 1; b = x < z ? 2 : 0; }
    }
    else if (x < z) { a = 2; b = 0; }
    else { a = 0; b = y < z ? 2 : 1; }

    if (outScale[a] < XM3_DECOMP_EPSILON)
    {
        basis[a][0] = a === 0 ? 1 : 0;
        basis[a][1] = a === 1 ? 1 : 0;
        basis[a][2] = a === 2 ? 1 : 0;
    }
    vector3NormalizeInPlace(basis[a]);

    if (outScale[b] < XM3_DECOMP_EPSILON)
    {
        const cc = rankSmallest(Math.abs(basis[a][0]), Math.abs(basis[a][1]), Math.abs(basis[a][2]));
        canonicalScratch[0] = cc === 0 ? 1 : 0;
        canonicalScratch[1] = cc === 1 ? 1 : 0;
        canonicalScratch[2] = cc === 2 ? 1 : 0;
        vector3Cross(basis[b], basis[a], canonicalScratch);
    }
    vector3NormalizeInPlace(basis[b]);

    if (outScale[c] < XM3_DECOMP_EPSILON) vector3Cross(basis[c], basis[a], basis[b]);
    vector3NormalizeInPlace(basis[c]);

    // XMMatrixDeterminant of the basis with the identity's fourth row: row 0 dotted with row 1 cross row 2.
    const r0 = basis[0], r1 = basis[1], r2 = basis[2];
    let det = r0[0] * (r1[1] * r2[2] - r1[2] * r2[1])
        + r0[1] * (r1[2] * r2[0] - r1[0] * r2[2])
        + r0[2] * (r1[0] * r2[1] - r1[1] * r2[0]);

    // Kramer's rule for handedness: negate the scale and the basis row.
    if (det < 0)
    {
        outScale[a] = -outScale[a];
        basis[a][0] = -basis[a][0];
        basis[a][1] = -basis[a][1];
        basis[a][2] = -basis[a][2];
        det = -det;
    }

    det -= 1;
    det *= det;
    if (XM3_DECOMP_EPSILON < det) return false; // not a scale, rotation and translation

    const rows = matrixScratch;
    rows[0] = r0[0]; rows[1] = r0[1]; rows[2] = r0[2];
    rows[4] = r1[0]; rows[5] = r1[1]; rows[6] = r1[2];
    rows[8] = r2[0]; rows[9] = r2[1]; rows[10] = r2[2];
    quaternionRotationMatrix(outRotQuat, rows);
    return true;
}

/**
 * DirectXMath: XMVector3LengthEst, its SSE path (Inc/DirectXMathVector.inl): the float squares summed
 * (x + z) + y, then a square root. That path takes no reciprocal-root estimate, so the result is the float
 * length in that summing order. Carbon calls it at trinity/trinity/Particle/Tr2ParticleFluidDragForce.cpp:28.
 * @param {ArrayLike<number>} a The vector.
 * @returns {number} The length.
 */
export function vector3LengthEst(a)
{
    const x = f32(a[0]), y = f32(a[1]), z = f32(a[2]);
    return f32(Math.sqrt(f32(f32(f32(x * x) + f32(z * z)) + f32(y * y))));
}

/** `matrixDecompose`'s canonical basis vector and the basis as a matrix for `quaternionRotationMatrix`. */
const canonicalScratch = new Float32Array(3); // alloc: module scratch, made once at load
const matrixScratch = new Float32Array(16); // alloc: module scratch, made once at load
