// Carbon cmf tangent-frame packing, ported literally from mesh
// (mesh/include/cmf/tangents.h, mesh/src/cmf/tangents.cpp).
// tangents.h is a home for free functions, so this module is a camelCase namespace
// (`tangents.packTangents`). Only its maths is here: GenerateTangents, CompressTangents and
// DecompressTangents rewrite a cmf::Mesh's buffers through its MemoryAllocator and
// BufferManager, and FlipTangentOptions/CompressionErrorMetrics are their parameters; they
// belong with a mesh port, not maths.
// JS has no fma: `fma( a, b, c )` is fround( a * b + c ). The float product is exact in a
// double, so only the double-then-float rounding of the sum can differ from one fused rounding.

import { Quaternion } from "./Quaternion.js";
import { Vector3 } from "./Vector3.js";
import { XM_2PI, XM_PI } from "./directXMath.js";
import { clamp } from "./scalar.js";

const f32 = Math.fround;

/**
 * Carbon: cmf::TangentCompression (mesh/include/cmf/tangents.h:35-41)
 * @enum {number}
 */
export const TangentCompression = Object.freeze({
    /** Quaternion-based compression; cmf::Usage::PackedTangent */
    PackedTangent: 0,
    /** Angle-based compression; cmf::Usage::PackedTangentLegacy */
    PackedTangentLegacy: 1
});

/**
 * Carbon: cmf::PackTangents (tangents.cpp:440-447)
 * Packs an orthonormal tangent frame; anything but PackedTangent packs legacy, as Carbon.
 * @param {Float32Array} out - receives the packed Vector4
 * @param {number} compression - TangentCompression
 * @param {Float32Array} normal
 * @param {Float32Array} tangent
 * @param {Float32Array} bitangent
 * @returns {Float32Array} out
 */
export function packTangents(out, compression, normal, tangent, bitangent)
{
    if (compression === TangentCompression.PackedTangent)
    {
        return packTangentsQuaternion(out, normal, tangent, bitangent);
    }
    return packTangentsLegacy(out, normal, tangent, bitangent);
} // tangents.cpp:440

/**
 * Carbon: cmf::UnpackTangents (tangents.cpp:449-456)
 * Adapted: Carbon returns std::tuple<normal, tangent, bitangent>; JS writes the three
 * caller-owned vectors, in the tuple's order.
 * @param {Float32Array} normal - receives the normal
 * @param {Float32Array} tangent - receives the tangent
 * @param {Float32Array} bitangent - receives the bitangent
 * @param {number} compression - TangentCompression
 * @param {Float32Array} t - the packed Vector4
 */
export function unpackTangents(normal, tangent, bitangent, compression, t)
{
    if (compression === TangentCompression.PackedTangent)
    {
        unpackTangentsQuaternion(normal, tangent, bitangent, t);
        return;
    }
    unpackTangentsLegacy(normal, tangent, bitangent, t);
} // tangents.cpp:449

/**
 * Carbon: PackTangentsQuaternion (tangents.cpp:302-325, anonymous namespace)
 * The normalized quaternion of the TBN rows (tangent, bitangent, normal), kept with w >= 0
 * so unpacking can rebuild w; out.w carries the normal's sign.
 */
function packTangentsQuaternion(out, normal, tangent, bitangent)
{
    const vec3_0 = scratch.vec3_0, mat4_0 = scratch.mat4_0, quat_0 = scratch.quat_0;
    Vector3.cross(vec3_0, tangent, bitangent);
    const flipNormal = Vector3.dot(normal, vec3_0) < 0.0;
    const sign = flipNormal ? -1.0 : 1.0;

    mat4_0.fill(0);
    for (let i = 0; i < 3; ++i)
    {
        mat4_0[i] = tangent[i];
        mat4_0[4 + i] = bitangent[i];
        mat4_0[8 + i] = flipNormal ? -normal[i] : normal[i];
    }
    mat4_0[15] = 1.0;

    Quaternion.fromMatrix(quat_0, mat4_0);
    Quaternion.normalize(quat_0, quat_0);
    if (quat_0[3] < 0.0)
    {
        Quaternion.negate(quat_0, quat_0);
    }
    out[0] = quat_0[0];
    out[1] = quat_0[1];
    out[2] = quat_0[2];
    out[3] = sign;
    return out;
} // tangents.cpp:302

/**
 * Carbon: UnpackTangentsQuaternion (tangents.cpp:328-386, anonymous namespace)
 * Carbon's shader-ready form: w = sqrt( clamp( 1 - x^2 - y^2 - z^2, 0, 1 ) ) by an fma
 * chain, then the rotation-matrix rows, the normal times t.w.
 */
function unpackTangentsQuaternion(normal, tangent, bitangent, t)
{
    const x = t[0], y = t[1], z = t[2], sign = t[3];
    const x2 = f32(x * x), y2 = f32(y * y), z2 = f32(z * z);
    const w2 = Math.min(Math.max(fma(z, -z, fma(y, -y, fma(x, -x, 1.0))), 0.0), 1.0);
    const w = f32(Math.sqrt(w2));

    const xy = f32(f32(x * y) * 2.0), xz = f32(f32(x * z) * 2.0), yz = f32(f32(y * z) * 2.0);
    const xw = f32(f32(x * w) * 2.0), yw = f32(f32(y * w) * 2.0), zw = f32(f32(z * w) * 2.0);

    tangent[0] = fma(-2.0, y2, fma(-2.0, z2, 1.0));
    tangent[1] = xy + zw;
    tangent[2] = xz - yw;
    bitangent[0] = -zw + xy;
    bitangent[1] = fma(-2.0, x2, fma(-2.0, z2, 1.0));
    bitangent[2] = yz + xw;
    normal[0] = f32(yw + xz) * sign;
    normal[1] = f32(yz - xw) * sign;
    normal[2] = fma(-2.0, x2, fma(-2.0, y2, 1.0)) * sign;
} // tangents.cpp:328

/**
 * Carbon: Remap (tangents.cpp:389-392, anonymous namespace)
 * Maps [oldMin, oldMax] to [0, 1], clamped.
 */
function remap(x, oldMin, oldMax)
{
    return Math.min(Math.max(f32(f32(x - oldMin) / f32(oldMax - oldMin)), 0.0), 1.0);
}

/**
 * Carbon: PackTangentsLegacy (tangents.cpp:394-412, anonymous namespace)
 * Azimuth and polar angle of tangent and bitangent, the polar angles negated for a frame
 * of negative handedness, each remapped from [-pi, pi] to [0, 1]. A zero polar angle
 * cannot carry the sign, as in Carbon.
 */
function packTangentsLegacy(out, normal, tangent, bitangent)
{
    const angles = scratch.angles, vec3_0 = scratch.vec3_0;
    angles[0] = Math.atan2(tangent[1], tangent[0]);
    angles[1] = Math.acos(Math.min(1.0, Math.max(-1.0, tangent[2])));
    angles[2] = Math.atan2(bitangent[1], bitangent[0]);
    angles[3] = Math.acos(Math.min(1.0, Math.max(-1.0, bitangent[2])));
    Vector3.cross(vec3_0, tangent, bitangent);
    if (Vector3.dot(normal, vec3_0) < 0)
    {
        angles[1] = -angles[1];
        angles[3] = -angles[3];
    }
    out[0] = remap(angles[0], -XM_PI, +XM_PI);
    out[1] = remap(angles[1], -XM_PI, +XM_PI);
    out[2] = remap(angles[2], -XM_PI, +XM_PI);
    out[3] = remap(angles[3], -XM_PI, +XM_PI);
    return out;
} // tangents.cpp:394

/**
 * Carbon: UnpackTangentsLegacy (tangents.cpp:415-436, anonymous namespace)
 * The normal is Cross( bitangent, tangent ), negated when both polar angles are positive.
 */
function unpackTangentsLegacy(normal, tangent, bitangent, t)
{
    const angles = scratch.angles;
    for (let i = 0; i < 4; ++i)
    {
        angles[i] = f32(t[i] * XM_2PI) - XM_PI;
    }
    const sc0x = f32(Math.sin(angles[0])), sc0y = f32(Math.cos(angles[0]));
    const sc0z = f32(Math.sin(angles[1])), sc0w = f32(Math.cos(angles[1]));
    const sc1x = f32(Math.sin(angles[2])), sc1y = f32(Math.cos(angles[2]));
    const sc1z = f32(Math.sin(angles[3])), sc1w = f32(Math.cos(angles[3]));

    tangent[0] = sc0y * Math.abs(sc0z);
    tangent[1] = sc0x * Math.abs(sc0z);
    tangent[2] = sc0w;
    bitangent[0] = sc1y * Math.abs(sc1z);
    bitangent[1] = sc1x * Math.abs(sc1z);
    bitangent[2] = sc1w;
    Vector3.cross(normal, bitangent, tangent);
    if (angles[3] > 0 && angles[1] > 0)
    {
        Vector3.negate(normal, normal);
    }
} // tangents.cpp:415

/** fma( a, b, c ) in float: one rounding of the exact a * b + c, emulated as described above */
function fma(a, b, c)
{
    return f32(a * b + c);
}

const scratch = {
    vec3_0: new Float32Array(3),
    mat4_0: new Float32Array(16),
    quat_0: new Float32Array(4),
    angles: new Float32Array(4)
};

// Ours, below the port: the format readers' packed-frame helpers (the runtime's former tangent helpers). Their
// four-angle encoding is the one EVE's granny files carry; they keep their arithmetic exactly, the vector operations
// they had from gl-matrix written out.

/** The full and half turns the packed angles are scaled by: the tangent-frame shader's float32 constants, this file's XM_2PI and XM_PI. */
const FRAME_TAU = XM_2PI, FRAME_PI = XM_PI;

/** The polar angle encodeFrame puts in place of zero, so its handedness survives. */
const POLAR_EPSILON = 1e-6;

/** The shortest axis, or frame normal, packFrames packs; anything shorter is the null frame. */
const PACK_EPSILON = 1e-6;

/**
 * Ours: the packed UNorm sentinel for a vertex with no authored tangent frame.
 *
 * @type {number[]}
 */
export const NULL_TANGENT_UNORM = [ 0, 1, 0, 1 ];

/**
 * Ours: whether a packed tangent payload is the null-frame sentinel.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} u Four UNorm values.
 * @returns {boolean} Whether the payload marks a missing authored frame.
 */
export function isNull(u)
{
    const
        e1 = u[1],
        e3 = u[3];

    return (e1 <= 1e-3 || e1 >= 1 - 1e-3) && (e3 <= 1e-3 || e3 >= 1 - 1e-3);
}

const
    frameT = new Float64Array(3),
    frameB = new Float64Array(3),
    frameN = new Float64Array(3);

function decodeFrameInto(u0, u1, u2, u3, outT, outB, outN)
{
    const
        a0 = u0 * FRAME_TAU - FRAME_PI,
        a1 = u1 * FRAME_TAU - FRAME_PI,
        a2 = u2 * FRAME_TAU - FRAME_PI,
        a3 = u3 * FRAME_TAU - FRAME_PI,
        s1 = Math.abs(Math.sin(a1)),
        s3 = Math.abs(Math.sin(a3));

    outT[0] = s1 * Math.cos(a0);
    outT[1] = s1 * Math.sin(a0);
    outT[2] = Math.cos(a1);

    outB[0] = s3 * Math.cos(a2);
    outB[1] = s3 * Math.sin(a2);
    outB[2] = Math.cos(a3);

    const sign = (a1 > 0 && a3 > 0) ? 1 : -1;
    outN[0] = (outT[1] * outB[2] - outT[2] * outB[1]) * sign;
    outN[1] = (outT[2] * outB[0] - outT[0] * outB[2]) * sign;
    outN[2] = (outT[0] * outB[1] - outT[1] * outB[0]) * sign;

    return s1 < 1e-6 && s3 < 1e-6;
}

/**
 * Ours: decodes a packed tangent frame.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} u Four UNorm values in `[0, 1]`.
 * @returns {{T: number[], B: number[], N: number[], null: boolean}} The basis, and whether it is the null frame.
 */
export function decodeFrame(u)
{
    const frameIsNull = decodeFrameInto(u[0], u[1], u[2], u[3], frameT, frameB, frameN);
    return {
        T: [ frameT[0], frameT[1], frameT[2] ],
        B: [ frameB[0], frameB[1], frameB[2] ],
        N: [ frameN[0], frameN[1], frameN[2] ],
        null: frameIsNull
    };
}

/**
 * Ours: encodes a tangent frame as four UNorm angles. Not Carbon's encoder (`packTangents` with
 * `PackedTangentLegacy` is): for a frame of negative handedness Carbon negates both polar angles and this only the
 * tangent's, and this nudges a zero polar angle by 1e-6 so its handedness survives, which Carbon does not. Both decode
 * to the same frame; the bytes differ.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} T Unit tangent.
 * @param {ArrayLike<number>} B Unit binormal.
 * @param {ArrayLike<number>} [N] Unit normal; only its handedness is used.
 * @returns {number[]} Four UNorm values in `[0, 1]`.
 */
export function encodeFrame(T, B, N)
{
    encodeFrameInto(encoded, 0, T, B, N);
    return [ encoded[0], encoded[1], encoded[2], encoded[3] ];
}

/** The four values encodeFrame returns, between encodeFrameInto and the array it builds. */
const encoded = new Float64Array(4);

/** encodeFrame's arithmetic, written to `out` at `offset` so that packFrames makes no array for each vertex. */
function encodeFrameInto(out, offset, T, B, N)
{
    const a0 = Math.atan2(T[1], T[0]);
    let a1 = Math.acos(clamp(T[2], -1, 1));

    const a2 = Math.atan2(B[1], B[0]);
    let a3 = Math.acos(clamp(B[2], -1, 1));

    const negativeHandedness = N && (
        N[0] * (T[1] * B[2] - T[2] * B[1]) +
        N[1] * (T[2] * B[0] - T[0] * B[2]) +
        N[2] * (T[0] * B[1] - T[1] * B[0])
    ) < 0;
    if (negativeHandedness)
    {
        a1 = a1 === 0 ? -POLAR_EPSILON : -a1;
    }
    else
    {
        if (a1 === 0) a1 = POLAR_EPSILON;
        if (a3 === 0) a3 = POLAR_EPSILON;
    }

    out[offset] = encodeAngle(a0);
    out[offset + 1] = encodeAngle(a1);
    out[offset + 2] = encodeAngle(a2);
    out[offset + 3] = encodeAngle(a3);
}

function encodeAngle(angle)
{
    return clamp((angle + FRAME_PI) / FRAME_TAU, 0, 1);
}

/** Whether a vertex channel is absent or has no values. */
function isEmptyChannel(value)
{
    return !value || value.length === 0;
}

function vertexCount(mesh, count)
{
    if (count !== undefined) return count;
    const p = mesh.vertex && mesh.vertex.position;
    return p ? (p.length / 3) | 0 : 0;
}

/**
 * Ours: whether a shared mesh's tangent frames are packed: four components a vertex, with no normal or binormal.
 *
 * @meta.cjs
 * @param {object} mesh Shared mesh.
 * @param {number} [count] Vertex count when the payload has no position channel.
 * @returns {boolean} Whether the mesh has packed tangent frames.
 */
export function isPacked(mesh, count)
{
    const v = mesh.vertex;
    if (!v || !v.tangent || !v.tangent.length) return false;

    const n = vertexCount(mesh, count);
    if (!n) return false;

    return v.tangent.length / n === 4 && isEmptyChannel(v.normal) && isEmptyChannel(v.binormal);
}

/**
 * Ours: unpacks a shared mesh's packed tangent frames in place, into normal, tangent and binormal channels.
 *
 * @meta.cjs
 * @param {object} mesh Shared mesh to change.
 * @param {number} [count] Vertex count when the payload has no position channel.
 * @returns {boolean} Whether it was packed and is now unpacked.
 */
export function unpackMesh(mesh, count)
{
    if (!isPacked(mesh, count)) return false;

    const
        v = mesh.vertex,
        n = vertexCount(mesh, count),
        src = v.tangent,
        normal = new Array(n * 3),
        tangent = new Array(n * 3),
        binormal = new Array(n * 3);

    for (let i = 0; i < n; i++)
    {
        const
            s = i * 4,
            o = i * 3,
            frameIsNull = decodeFrameInto(src[s], src[s + 1], src[s + 2], src[s + 3], frameT, frameB, frameN);

        if (frameIsNull)
        {
            normal[o] = normal[o + 1] = normal[o + 2] = 0;
            tangent[o] = tangent[o + 1] = tangent[o + 2] = 0;
            binormal[o] = binormal[o + 1] = binormal[o + 2] = 0;
        }
        else
        {
            normal[o] = frameN[0];
            normal[o + 1] = frameN[1];
            normal[o + 2] = frameN[2];
            tangent[o] = frameT[0];
            tangent[o + 1] = frameT[1];
            tangent[o + 2] = frameT[2];
            binormal[o] = frameB[0];
            binormal[o + 1] = frameB[1];
            binormal[o + 2] = frameB[2];
        }
    }

    v.normal = normal;
    v.tangent = tangent;
    v.binormal = binormal;
    return true;
}

/** A plain-array vector a vertex's axis is normalized into: doubles, as the frame is worked in. */
const packNormal = [ 0, 0, 0 ], packTangent = [ 0, 0, 0 ], packBinormal = [ 0, 0, 0 ];

/** Normalizes the xyz at `offset` into `out`, a zero vector staying zero. */
function normalizeAt(out, values, offset)
{
    const x = values[offset], y = values[offset + 1], z = values[offset + 2];
    let inverse = x * x + y * y + z * z;
    if (inverse > 0) inverse = 1 / Math.sqrt(inverse);
    out[0] = x * inverse;
    out[1] = y * inverse;
    out[2] = z * inverse;
    return out;
}

/** The length of a plain-array vector. */
function lengthOf(v)
{
    return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]);
}

/**
 * Ours: packs explicit tangent frames into four-component tangent data, a frame too short to pack as the null frame.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} normals Flat xyz normals.
 * @param {ArrayLike<number>} tangents Flat xyz tangents.
 * @param {ArrayLike<number>} binormals Flat xyz binormals.
 * @returns {number[]} Flat xyzw packed tangent-frame values.
 */
export function packFrames(normals, tangents, binormals)
{
    if (normals.length !== tangents.length ||
        normals.length !== binormals.length ||
        normals.length % 3 !== 0)
    {
        throw new Error("packFrames requires matching complete xyz channels");
    }

    const packed = new Array((normals.length / 3) * 4);
    for (let i = 0, o = 0; i < normals.length; i += 3, o += 4)
    {
        for (let c = 0; c < 3; c++)
        {
            if (!Number.isFinite(normals[i + c]) || !Number.isFinite(tangents[i + c]) || !Number.isFinite(binormals[i + c]))
            {
                throw new Error(`packFrames received non-finite data at vertex ${i / 3}`);
            }
        }

        const
            normal = normalizeAt(packNormal, normals, i),
            tangent = normalizeAt(packTangent, tangents, i),
            binormal = normalizeAt(packBinormal, binormals, i),
            cx = tangent[1] * binormal[2] - tangent[2] * binormal[1],
            cy = tangent[2] * binormal[0] - tangent[0] * binormal[2],
            cz = tangent[0] * binormal[1] - tangent[1] * binormal[0],
            frameNormalLength = Math.sqrt(cx * cx + cy * cy + cz * cz);

        if (lengthOf(normal) <= PACK_EPSILON ||
            lengthOf(tangent) <= PACK_EPSILON ||
            lengthOf(binormal) <= PACK_EPSILON ||
            frameNormalLength <= PACK_EPSILON)
        {
            packed[o] = NULL_TANGENT_UNORM[0];
            packed[o + 1] = NULL_TANGENT_UNORM[1];
            packed[o + 2] = NULL_TANGENT_UNORM[2];
            packed[o + 3] = NULL_TANGENT_UNORM[3];
            continue;
        }

        encodeFrameInto(packed, o, tangent, binormal, normal);
    }

    return packed;
}
