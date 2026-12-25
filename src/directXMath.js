// DirectXMath routines that Carbon's code calls directly and its own maths library does not wrap.
// DirectXMath is a header of free functions, so this module is a camelCase namespace
// (`directXMath.vector3Rotate`). Each XMVECTOR temporary is a float32 store, as the port's other DirectXMath
// routines keep them (boundingBox.js, XMVector3InverseRotate).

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
    const { a, q, result } = scratch;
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
