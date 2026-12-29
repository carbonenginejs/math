// Carbon BoundingBox helpers, ported literally from trinity
// (trinity/trinity/Utilities/BoundingBox.h, BoundingBox.cpp).
// BoundingBox.h is a home for free functions over min/max Vector3 pairs, so this module
// is a camelCase namespace (`boundingBox.updatePoint`). Left out: the Python
// conversions BlueExtractArgumentImpl/BlueWrapReturnValueImpl (BoundingBox.cpp:48-116),
// which are Blue's script binding, not maths.
// DirectXMath vector code is ported per lane: XMVectorMin/Max are SSE minps/maxps
// (`a < b ? a : b`, `a > b ? a : b`), and the unqualified min/max are std::min/std::max
// (trinity/trinity/StdAfx.h:45-46), whose NaN behaviour differs.
// Each of Carbon's overloads has its own name: the form taking the class shape is unsuffixed, and each other form
// says what it takes (`update`, `updatePoint`, `updateSphere`).

import { AxisAlignedBox } from "./AxisAlignedBox.js";
import { Matrix } from "./Matrix.js";
import { Quaternion } from "./Quaternion.js";
import { Vector3 } from "./Vector3.js";

const f32 = Math.fround;

const FLT_MAX = 3.4028234663852886e38;

/** std::min( a, b ): b when b < a, otherwise a */
const stdMin = (a, b) => (b < a) ? b : a;

/** std::max( a, b ): b when a < b, otherwise a */
const stdMax = (a, b) => (a < b) ? b : a;

/** SSE minps lane: a when a < b, otherwise b */
const xmMin = (a, b) => (a < b) ? a : b;

/** SSE maxps lane: a when a > b, otherwise b */
const xmMax = (a, b) => (a > b) ? a : b;

/**
 * Carbon: BoundingBoxInitialize( Vector3& min, Vector3& max ) (BoundingBox.cpp:118-127)
 * Sets the empty box: min FLT_MAX, max -FLT_MAX.
 * @param {Float32Array} min - receives FLT_MAX
 * @param {Float32Array} max - receives -FLT_MAX
 */
export function initialize(min, max)
{
    min[0] = FLT_MAX;
    min[1] = FLT_MAX;
    min[2] = FLT_MAX;
    max[0] = -FLT_MAX;
    max[1] = -FLT_MAX;
    max[2] = -FLT_MAX;
} // BoundingBox.cpp:118

/**
 * Carbon: BoundingBoxInitialize( const Vector4& sphere, Vector3& min, Vector3& max ) (BoundingBox.cpp:129-133)
 * The box around a sphere (center xyz, radius w).
 * @param {Float32Array} sphere
 * @param {Float32Array} min - receives the minimum
 * @param {Float32Array} max - receives the maximum
 */
export function initializeSphere(sphere, min, max)
{
    const x = sphere[0], y = sphere[1], z = sphere[2], w = sphere[3];
    min[0] = x - w;
    min[1] = y - w;
    min[2] = z - w;
    max[0] = x + w;
    max[1] = y + w;
    max[2] = z + w;
} // BoundingBox.cpp:129

/**
 * Carbon: BoundingBoxIsInside( min, max, pos ) (BoundingBox.cpp:135-150)
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @param {Float32Array} pos
 * @returns {boolean} true when pos lies in the box, faces included
 */
export function isInside(min, max, pos)
{
    if ((min[0] > pos[0]) || (max[0] < pos[0]))
    {
        return false;
    }
    if ((min[1] > pos[1]) || (max[1] < pos[1]))
    {
        return false;
    }
    if ((min[2] > pos[2]) || (max[2] < pos[2]))
    {
        return false;
    }
    return true;
} // BoundingBox.cpp:135

/**
 * Carbon: BoundingBoxIsInside( min, max, pos, epsilon ) (BoundingBox.cpp:152-167)
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @param {Float32Array} pos
 * @param {number} epsilon - grows the box on every side
 * @returns {boolean}
 */
export function isInsideEpsilon(min, max, pos, epsilon)
{
    if ((min[0] > f32(pos[0] + epsilon)) || (max[0] < f32(pos[0] - epsilon)))
    {
        return false;
    }
    if ((min[1] > f32(pos[1] + epsilon)) || (max[1] < f32(pos[1] - epsilon)))
    {
        return false;
    }
    if ((min[2] > f32(pos[2] + epsilon)) || (max[2] < f32(pos[2] - epsilon)))
    {
        return false;
    }
    return true;
} // BoundingBox.cpp:152

/**
 * Carbon: BoundingBoxUpdate( min, max, pos ) (BoundingBox.cpp:175-203)
 * Grows min/max to include pos.
 * It serves as Destiny's `AABB::Update` (destiny/src/AABB.cpp:17-43) too: it stores no rounded value, so a
 * Float64Array pair keeps Destiny's double. `AABB::Update` tests the low corner only when the point is not above
 * the high one (`else if`), which gives another box only when min is above max, and Destiny builds no such box.
 * @param {ArrayLike<number>} min
 * @param {ArrayLike<number>} max
 * @param {ArrayLike<number>} pos
 */
export function updatePoint(min, max, pos)
{
    for (let i = 0; i < 3; ++i)
    {
        if (pos[i] < min[i])
        {
            min[i] = pos[i];
        }
        if (pos[i] > max[i])
        {
            max[i] = pos[i];
        }
    }
} // BoundingBox.cpp:175

/**
 * Carbon: AABB::CanExcludeCollision (destiny/src/AABB.cpp:45-55)
 * Whether a sphere moving from p0 to p1 certainly misses the box: true when the sphere is wholly beyond the same
 * face of the box at the start and at the end. In double; a Float64Array pair keeps Destiny's corners.
 * @param {ArrayLike<number>} min The box's low corner.
 * @param {ArrayLike<number>} max The box's high corner.
 * @param {ArrayLike<number>} p0 The sphere's centre at the start.
 * @param {ArrayLike<number>} p1 The sphere's centre at the end.
 * @param {number} radius The sphere's radius.
 * @returns {boolean} True when the sweep cannot touch the box; false when it may.
 */
export function excludesSweptSphere(min, max, p0, p1, radius)
{
    // If the sphere is on one side of the aligned box before and after moving
    // it definitely does NOT collide with the box.
    return (p0[0] - radius > max[0] && p1[0] - radius > max[0]) ||
        (p0[0] + radius < min[0] && p1[0] + radius < min[0]) ||
        (p0[1] - radius > max[1] && p1[1] - radius > max[1]) ||
        (p0[1] + radius < min[1] && p1[1] + radius < min[1]) ||
        (p0[2] - radius > max[2] && p1[2] - radius > max[2]) ||
        (p0[2] + radius < min[2] && p1[2] + radius < min[2]);
} // AABB.cpp:45

/**
 * Carbon: AABB::GetLongestWidth (destiny/src/AABB.cpp:57-62)
 * The longest of the box's three extents, in double.
 * @param {ArrayLike<number>} min The box's low corner.
 * @param {ArrayLike<number>} max The box's high corner.
 * @returns {number} The longest extent.
 */
export function longestWidth(min, max)
{
    const
        dx = max[0] - min[0],
        dy = max[1] - min[1],
        dz = max[2] - min[2];
    return stdMax(dx, stdMax(dy, dz));
} // AABB.cpp:57

/**
 * Carbon: BoundingBoxUpdate( min, max, otherMin, otherMax ) (BoundingBox.cpp:169-173)
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @param {Float32Array} otherMin
 * @param {Float32Array} otherMax
 */
export function update(min, max, otherMin, otherMax)
{
    updatePoint(min, max, otherMin);
    updatePoint(min, max, otherMax);
} // BoundingBox.cpp:169

/**
 * Carbon: BoundingBoxUpdate( min, max, const Vector4& sphere ) (BoundingBox.cpp:205-209)
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @param {Float32Array} sphere
 */
export function updateSphere(min, max, sphere)
{
    const vec3_0 = scratch.vec3_0;
    const x = sphere[0], y = sphere[1], z = sphere[2], w = sphere[3];
    vec3_0[0] = x - w;
    vec3_0[1] = y - w;
    vec3_0[2] = z - w;
    updatePoint(min, max, vec3_0);
    vec3_0[0] = x + w;
    vec3_0[1] = y + w;
    vec3_0[2] = z + w;
    updatePoint(min, max, vec3_0);
} // BoundingBox.cpp:205

/**
 * Carbon: BoundingBoxTransform (BoundingBox.cpp:211-266)
 * Replaces min/max with the box around the eight transformed corners.
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @param {Float32Array} tf
 */
export function transform(min, max, tf)
{
    const corners = scratch.corners;
    const minX = min[0], minY = min[1], minZ = min[2];
    const maxX = max[0], maxY = max[1], maxZ = max[2];
    corners[0] = minX;
    corners[1] = minY;
    corners[2] = minZ;
    corners[3] = minX;
    corners[4] = minY;
    corners[5] = maxZ;
    corners[6] = maxX;
    corners[7] = minY;
    corners[8] = minZ;
    corners[9] = maxX;
    corners[10] = minY;
    corners[11] = maxZ;
    corners[12] = maxX;
    corners[13] = maxY;
    corners[14] = maxZ;
    corners[15] = maxX;
    corners[16] = maxY;
    corners[17] = minZ;
    corners[18] = minX;
    corners[19] = maxY;
    corners[20] = maxZ;
    corners[21] = minX;
    corners[22] = maxY;
    corners[23] = minZ;
    // TransformCoords( corners, tf ), the fixed-array overload, through the library's
    // strided form
    Matrix.transformCoords(corners, 0, 3, corners, 0, 3, 8, tf);

    min[0] = max[0] = corners[0];
    min[1] = max[1] = corners[1];
    min[2] = max[2] = corners[2];
    for (let i = 1; i < 8; ++i)
    {
        for (let component = 0; component < 3; ++component)
        {
            const value = corners[i * 3 + component];
            if (value < min[component])
            {
                min[component] = value;
            }
            if (value > max[component])
            {
                max[component] = value;
            }
        }
    }
} // BoundingBox.cpp:211

/**
 * Carbon: IntersectAxisAlignedBoxAxisAlignedBox (BoundingBox.cpp:268-280)
 * @param {Float32Array} minBoundsA
 * @param {Float32Array} maxBoundsA
 * @param {Float32Array} minBoundsB
 * @param {Float32Array} maxBoundsB
 * @returns {boolean} false when the boxes are disjoint on any axis
 */
export function intersectAxisAlignedBox(minBoundsA, maxBoundsA, minBoundsB, maxBoundsB)
{
    for (let i = 0; i < 3; ++i)
    {
        if (minBoundsA[i] > maxBoundsB[i] || minBoundsB[i] > maxBoundsA[i])
        {
            return false;
        }
    }
    return true;
} // BoundingBox.cpp:268

/**
 * Carbon: IntersectAxisAlignedBoxRay (BoundingBox.cpp:294-319)
 * Slab test; intersection receives the entry point rayOrigin + minT * rayDir even on a miss.
 * Quirk (BoundingBox.cpp:317-318; Carbon known defect CE-511): the test returns `minT < maxT` with no test that
 * maxT is at least 0, so a box wholly behind the ray's origin reports a hit, with the entry point behind the
 * origin. Carbon documents the result as "may intersect"; reproduced. `Ray.intersectBox` is the exact test.
 * Carbon quirk, reproduced: for a degenerate box (min == max) the test is
 * `LengthSq( Normalize( min - rayOrigin ) - rayDir ) < 1e10`; both vectors are unit
 * length, so the left side is at most 4 and the point case reports a hit for any ray
 * (only NaN fails).
 * @param {Float32Array} minBounds
 * @param {Float32Array} maxBounds
 * @param {Float32Array} rayOrigin
 * @param {Float32Array} rayDir - normalized
 * @param {Float32Array} intersection - receives the entry point
 * @returns {boolean} true when the ray may intersect the box
 */
export function intersectRay(minBounds, maxBounds, rayOrigin, rayDir, intersection)
{
    if (Vector3.exactEquals(minBounds, maxBounds))
    {
        const vec3_0 = scratch.vec3_0;
        Vector3.subtract(vec3_0, minBounds, rayOrigin);
        Vector3.normalize(vec3_0, vec3_0);
        Vector3.subtract(vec3_0, vec3_0, rayDir);
        Vector3.copy(intersection, minBounds);
        return Vector3.squaredLength(vec3_0) < 1e10;
    }

    const smaller = scratch.smaller, bigger = scratch.bigger;
    for (let i = 0; i < 3; ++i)
    {
        const invRayDir = f32(1.0 / rayDir[i]);
        const t0 = f32(f32(minBounds[i] - rayOrigin[i]) * invRayDir);
        const t1 = f32(f32(maxBounds[i] - rayOrigin[i]) * invRayDir);
        smaller[i] = xmMin(t0, t1);
        bigger[i] = xmMax(t0, t1);
    }
    const minT = stdMax(smaller[0], stdMax(smaller[1], smaller[2]));
    const maxT = stdMin(bigger[0], stdMin(bigger[1], bigger[2]));

    const ox = rayOrigin[0], oy = rayOrigin[1], oz = rayOrigin[2];
    const dx = rayDir[0], dy = rayDir[1], dz = rayDir[2];
    intersection[0] = ox + f32(minT * dx);
    intersection[1] = oy + f32(minT * dy);
    intersection[2] = oz + f32(minT * dz);
    return minT < maxT;
} // BoundingBox.cpp:294

/**
 * Carbon: IntersectOrientedBoxAxisAlignedBox (BoundingBox.cpp:321-328)
 * @param {Float32Array} centerA
 * @param {Float32Array} extentsA
 * @param {Float32Array} orientationA - unit quaternion
 * @param {Float32Array} minBounds
 * @param {Float32Array} maxBounds
 * @returns {boolean}
 */
export function intersectOrientedBoxAxisAlignedBox(centerA, extentsA, orientationA, minBounds, maxBounds)
{
    const centerB = scratch.centerB, extentsB = scratch.extentsB, orientationB = scratch.orientationB;
    for (let i = 0; i < 3; ++i)
    {
        centerB[i] = 0.5 * f32(maxBounds[i] + minBounds[i]);
        extentsB[i] = maxBounds[i] - centerB[i];
    }
    orientationB[0] = 0.0;
    orientationB[1] = 0.0;
    orientationB[2] = 0.0;
    orientationB[3] = 1.0;
    return intersectOrientedBoxOrientedBox(centerA, extentsA, orientationA, centerB, extentsB, orientationB);
} // BoundingBox.cpp:321

/**
 * Carbon: IntersectOrientedBoxOrientedBox (BoundingBox.cpp:330-535)
 * Separating-axis test over the 15 candidate axes, DirectXMath's oriented-box test.
 * Lanes are ported one per float, in scalars; XMVectorPermute indices 0-3 pick from the first
 * vector, 4-7 from the second. Not ported: the debug asserts that both orientations are
 * unit quaternions (BoundingBox.cpp:343-344), compiled out of release builds.
 * @param {Float32Array} centerA
 * @param {Float32Array} extentsA
 * @param {Float32Array} orientationA - unit quaternion
 * @param {Float32Array} centerB
 * @param {Float32Array} extentsB
 * @param {Float32Array} orientationB - unit quaternion
 * @returns {boolean} true unless a separating axis exists
 * @see Gottschalk et al. 1996, OBBTree: A Hierarchical Structure for Rapid Interference Detection (REFERENCES.md)
 */
export function intersectOrientedBoxOrientedBox(centerA, extentsA, orientationA, centerB, extentsB, orientationB)
{
    const s = scratch;

    // Rotation of B relative to A: Q = A * conjugate(B), as XMQuaternionMultiply( A, conj( B ) )
    Quaternion.conjugate(s.quat_0, orientationB);
    Quaternion.multiply(s.quat_0, orientationA, s.quat_0);
    // XMMatrixRotationQuaternion builds the rows RotationMatrix( q ) builds (Matrix_inline.h:365);
    // last-bit rounding may differ
    Matrix.fromQuat(s.mat4_0, s.quat_0);

    // t = XMVector3InverseRotate( B - A, A ) = A * (B - A, 0) * conjugate( A )
    s.quat_1[0] = centerB[0] - centerA[0];
    s.quat_1[1] = centerB[1] - centerA[1];
    s.quat_1[2] = centerB[2] - centerA[2];
    s.quat_1[3] = 0.0;
    Quaternion.multiply(s.quat_1, orientationA, s.quat_1);
    Quaternion.conjugate(s.quat_2, orientationA);
    Quaternion.multiply(s.quat_1, s.quat_1, s.quat_2);
    const tx = s.quat_1[0], ty = s.quat_1[1], tz = s.quat_1[2];
    const hAx = f32(extentsA[0]), hAy = f32(extentsA[1]), hAz = f32(extentsA[2]);
    const hBx = f32(extentsB[0]), hBy = f32(extentsB[1]), hBz = f32(extentsB[2]);

    // R's elements, row then column, and their absolute values. Row i of R is Carbon's RiX, column j its RXj; lane w
    // of each is the matrix's fourth column or row, which the permutes below move into the dot products.
    const R = s.mat4_0;
    const
        r00 = R[0],
        r01 = R[1],
        r02 = R[2],
        r03 = R[3],
        r10 = R[4],
        r11 = R[5],
        r12 = R[6],
        r13 = R[7],
        r20 = R[8],
        r21 = R[9],
        r22 = R[10],
        r23 = R[11],
        r30 = R[12],
        r31 = R[13],
        r32 = R[14];
    const
        a00 = Math.abs(r00),
        a01 = Math.abs(r01),
        a02 = Math.abs(r02),
        a03 = Math.abs(r03),
        a10 = Math.abs(r10),
        a11 = Math.abs(r11),
        a12 = Math.abs(r12),
        a13 = Math.abs(r13),
        a20 = Math.abs(r20),
        a21 = Math.abs(r21),
        a22 = Math.abs(r22),
        a23 = Math.abs(r23),
        a30 = Math.abs(r30),
        a31 = Math.abs(r31),
        a32 = Math.abs(r32);

    // Each axis is XMVectorGreater( XMVectorAbs( d ), d_A + d_B ), with XMVector3Dot as (x * x' + y * y') + z * z'
    // in float and each XMVectorPermute written as the lanes it selects. Carbon ORs all 15 lane results without an
    // early out; returning at the first separating axis gives the same answer.
    let d, dA, dB;

    // l = a(u)
    d = tx;
    dA = hAx;
    dB = f32(f32(f32(hBx * a00) + f32(hBy * a01)) + f32(hBz * a02));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(v)
    d = ty;
    dA = hAy;
    dB = f32(f32(f32(hBx * a10) + f32(hBy * a11)) + f32(hBz * a12));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(w)
    d = tz;
    dA = hAz;
    dB = f32(f32(f32(hBx * a20) + f32(hBy * a21)) + f32(hBz * a22));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = b(u)
    d = f32(f32(f32(tx * r00) + f32(ty * r10)) + f32(tz * r20));
    dA = f32(f32(f32(hAx * a00) + f32(hAy * a10)) + f32(hAz * a20));
    dB = hBx;
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = b(v)
    d = f32(f32(f32(tx * r01) + f32(ty * r11)) + f32(tz * r21));
    dA = f32(f32(f32(hAx * a01) + f32(hAy * a11)) + f32(hAz * a21));
    dB = hBy;
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = b(w)
    d = f32(f32(f32(tx * r02) + f32(ty * r12)) + f32(tz * r22));
    dA = f32(f32(f32(hAx * a02) + f32(hAy * a12)) + f32(hAz * a22));
    dB = hBz;
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(u) x b(u): Permute0W1Z0Y0X( RX0, -RX0 ), PermuteWZYX( ARX0 ), PermuteWZYX( AR0X )
    d = f32(f32(f32(tx * r30) + f32(ty * -r20)) + f32(tz * r10));
    dA = f32(f32(f32(hAx * a30) + f32(hAy * a20)) + f32(hAz * a10));
    dB = f32(f32(f32(hBx * a03) + f32(hBy * a02)) + f32(hBz * a01));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(u) x b(v): Permute0W1Z0Y0X( RX1, -RX1 ), PermuteWZYX( ARX1 ), PermuteZWXY( AR0X )
    d = f32(f32(f32(tx * r31) + f32(ty * -r21)) + f32(tz * r11));
    dA = f32(f32(f32(hAx * a31) + f32(hAy * a21)) + f32(hAz * a11));
    dB = f32(f32(f32(hBx * a02) + f32(hBy * a03)) + f32(hBz * a00));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(u) x b(w): Permute0W1Z0Y0X( RX2, -RX2 ), PermuteWZYX( ARX2 ), PermuteYXWZ( AR0X )
    d = f32(f32(f32(tx * r32) + f32(ty * -r22)) + f32(tz * r12));
    dA = f32(f32(f32(hAx * a32) + f32(hAy * a22)) + f32(hAz * a12));
    dB = f32(f32(f32(hBx * a01) + f32(hBy * a00)) + f32(hBz * a03));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(v) x b(u): Permute0Z0W1X0Y( RX0, -RX0 ), PermuteZWXY( ARX0 ), PermuteWZYX( AR1X )
    d = f32(f32(f32(tx * r20) + f32(ty * r30)) + f32(tz * -r00));
    dA = f32(f32(f32(hAx * a20) + f32(hAy * a30)) + f32(hAz * a00));
    dB = f32(f32(f32(hBx * a13) + f32(hBy * a12)) + f32(hBz * a11));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(v) x b(v): Permute0Z0W1X0Y( RX1, -RX1 ), PermuteZWXY( ARX1 ), PermuteZWXY( AR1X )
    d = f32(f32(f32(tx * r21) + f32(ty * r31)) + f32(tz * -r01));
    dA = f32(f32(f32(hAx * a21) + f32(hAy * a31)) + f32(hAz * a01));
    dB = f32(f32(f32(hBx * a12) + f32(hBy * a13)) + f32(hBz * a10));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(v) x b(w): Permute0Z0W1X0Y( RX2, -RX2 ), PermuteZWXY( ARX2 ), PermuteYXWZ( AR1X )
    d = f32(f32(f32(tx * r22) + f32(ty * r32)) + f32(tz * -r02));
    dA = f32(f32(f32(hAx * a22) + f32(hAy * a32)) + f32(hAz * a02));
    dB = f32(f32(f32(hBx * a11) + f32(hBy * a10)) + f32(hBz * a13));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(w) x b(u): Permute1Y0X0W0Z( RX0, -RX0 ), PermuteYXWZ( ARX0 ), PermuteWZYX( AR2X )
    d = f32(f32(f32(tx * -r10) + f32(ty * r00)) + f32(tz * r30));
    dA = f32(f32(f32(hAx * a10) + f32(hAy * a00)) + f32(hAz * a30));
    dB = f32(f32(f32(hBx * a23) + f32(hBy * a22)) + f32(hBz * a21));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(w) x b(v): Permute1Y0X0W0Z( RX1, -RX1 ), PermuteYXWZ( ARX1 ), PermuteZWXY( AR2X )
    d = f32(f32(f32(tx * -r11) + f32(ty * r01)) + f32(tz * r31));
    dA = f32(f32(f32(hAx * a11) + f32(hAy * a01)) + f32(hAz * a31));
    dB = f32(f32(f32(hBx * a22) + f32(hBy * a23)) + f32(hBz * a20));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }
    // l = a(w) x b(w): Permute1Y0X0W0Z( RX2, -RX2 ), PermuteYXWZ( ARX2 ), PermuteYXWZ( AR2X )
    d = f32(f32(f32(tx * -r12) + f32(ty * r02)) + f32(tz * r32));
    dA = f32(f32(f32(hAx * a12) + f32(hAy * a02)) + f32(hAz * a32));
    dB = f32(f32(f32(hBx * a21) + f32(hBy * a20)) + f32(hBz * a23));
    if (Math.abs(d) > f32(dA + dB))
    {
        return false;
    }

    // No separating axis found, boxes must intersect.
    return true;
} // BoundingBox.cpp:330

/**
 * Carbon: IntersectTriangleOrientedBox( const Vector3* triangleVertices, invOrientedBox ) (BoundingBox.cpp:537-557)
 * Quick test against the box faces only; can report false positives.
 * @param {Float32Array} triangleVertices - three contiguous Vector3s (9 floats)
 * @param {Float32Array} invOrientedBox - inverse transform of the box (-1, -1, -1) - (1, 1, 1)
 * @returns {boolean}
 */
export function intersectTriangleOrientedBox(triangleVertices, invOrientedBox)
{
    const triangle = scratch.triangle;
    // TransformCoords( v, first, first + 3, tf ), the iterator overload, through the
    // library's strided form
    Matrix.transformCoords(triangle, 0, 3, triangleVertices, 0, 3, 3, invOrientedBox);
    return !separatedByBoxFace(triangle);
} // BoundingBox.cpp:537

/** BoundingBox.cpp:543-554 / 638-649: all three vertices beyond one face of the unit box */
function separatedByBoxFace(v)
{
    for (let axis = 0; axis < 3; ++axis)
    {
        if ((v[axis] < -1.0) && (v[3 + axis] < -1.0) && (v[6 + axis] < -1.0))
        {
            return true;
        }
        if ((v[axis] > 1.0) && (v[3 + axis] > 1.0) && (v[6 + axis] > 1.0))
        {
            return true;
        }
    }
    return false;
}

/**
 * Carbon: AxisTest (BoundingBox.cpp:602-612, anonymous namespace)
 * Adapted: Carbon passes four floats, (e[ia], -e[ib], |e[ia]|, |e[ib]|) or with the first two negated. This takes
 * the edge, the two components and the negation, so that no float crosses the call: a float argument to a
 * function that is not inlined is allocated on the heap.
 * @param {Float32Array} e - the triangle edge
 * @param {number} ia - the component of e that gives a and fa
 * @param {number} ib - the component of e that gives b and fb
 * @param {boolean} negate - false for (e[ia], -e[ib]), true for (-e[ia], e[ib])
 * @param {Float32Array} v - the triangle's nine floats
 * @param {number} i0 - first vertex
 * @param {number} i1 - second vertex
 * @param {number} axis0
 * @param {number} axis1
 * @returns {boolean} false if a separating plane was found
 */
function axisTest(e, ia, ib, negate, v, i0, i1, axis0, axis1)
{
    const a = negate ? -e[ia] : e[ia], b = negate ? e[ib] : -e[ib];
    const fa = Math.abs(e[ia]), fb = Math.abs(e[ib]);
    let p0 = f32(a * v[i0 * 3 + axis0] + b * v[i0 * 3 + axis1]);
    let p2 = f32(a * v[i1 * 3 + axis0] + b * v[i1 * 3 + axis1]);
    if (p2 < p0)
    {
        const swap = p0;
        p0 = p2;
        p2 = swap;
    }
    const rad = f32(fa + fb);
    return !(p0 > rad || p2 < -rad);
}

/**
 * Carbon: IntersectTriangleOrientedBox( v0, v1, v2, invOrientedBox ) (BoundingBox.cpp:626-734)
 * Full test: box faces, the triangle plane, and the nine edge-by-face-axis planes.
 * @param {Float32Array} v0
 * @param {Float32Array} v1
 * @param {Float32Array} v2
 * @param {Float32Array} invOrientedBox - inverse transform of the box (-1, -1, -1) - (1, 1, 1)
 * @returns {boolean}
 * @see Akenine-Möller 2001, Fast 3D Triangle-Box Overlap Testing (REFERENCES.md)
 */
export function intersectTriangleOrientedBoxVertices(v0, v1, v2, invOrientedBox)
{
    const
        triangle = scratch.triangle,
        vec3_0 = scratch.vec3_0,
        e0 = scratch.e0,
        e1 = scratch.e1,
        e2 = scratch.e2,
        normal = scratch.normal,
        vmin = scratch.vmin,
        vmax = scratch.vmax;
    Matrix.transformCoord(vec3_0, v0, invOrientedBox);
    triangle[0] = vec3_0[0];
    triangle[1] = vec3_0[1];
    triangle[2] = vec3_0[2];
    Matrix.transformCoord(vec3_0, v1, invOrientedBox);
    triangle[3] = vec3_0[0];
    triangle[4] = vec3_0[1];
    triangle[5] = vec3_0[2];
    Matrix.transformCoord(vec3_0, v2, invOrientedBox);
    triangle[6] = vec3_0[0];
    triangle[7] = vec3_0[1];
    triangle[8] = vec3_0[2];
    const v = triangle;

    if (separatedByBoxFace(v))
    {
        return false;
    }

    for (let i = 0; i < 3; ++i)
    {
        e0[i] = v[3 + i] - v[i];
        e1[i] = v[6 + i] - v[3 + i];
        e2[i] = v[i] - v[6 + i];
    }

    // check triangle plane as a separating plane
    Vector3.cross(normal, e0, e1);
    for (let i = 0; i < 3; ++i)
    {
        if (normal[i] > 0)
        {
            vmin[i] = -1 - v[i];
            vmax[i] = 1 - v[i];
        }
        else
        {
            vmin[i] = 1 - v[i];
            vmax[i] = -1 - v[i];
        }
    }
    if (Vector3.dot(vmin, normal) > 0)
    {
        return false;
    }
    if (Vector3.dot(vmax, normal) < 0)
    {
        return false;
    }

    // 9 more separating plane checks for cross products between triangle edges and box sides
    // AxisTest( e.z, -e.y, fez, fey, ... ), AxisTest( -e.z, e.x, fez, fex, ... ), AxisTest( e.y, -e.x, fey, fex, ... )
    if (!axisTest(e0, 2, 1, false, v, 0, 2, 1, 2)) return false;
    if (!axisTest(e0, 2, 0, true, v, 0, 2, 0, 2)) return false;
    if (!axisTest(e0, 1, 0, false, v, 1, 2, 0, 1)) return false;

    if (!axisTest(e1, 2, 1, false, v, 0, 2, 1, 2)) return false;
    if (!axisTest(e1, 2, 0, true, v, 0, 2, 0, 2)) return false;
    if (!axisTest(e1, 1, 0, false, v, 0, 1, 0, 1)) return false;

    if (!axisTest(e2, 2, 1, false, v, 0, 1, 1, 2)) return false;
    if (!axisTest(e2, 2, 0, true, v, 0, 1, 0, 2)) return false;
    if (!axisTest(e2, 1, 0, false, v, 1, 2, 0, 1)) return false;

    return true;
} // BoundingBox.cpp:626

/**
 * Carbon: IntersectTriangleAABB (BoundingBox.cpp:569-589)
 * Quick pre-test; can report false positives.
 * @param {Float32Array} v0
 * @param {Float32Array} v1
 * @param {Float32Array} v2
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @returns {boolean}
 */
export function intersectTriangleAxisAlignedBox(v0, v1, v2, min, max)
{
    for (let i = 0; i < 3; ++i)
    {
        if ((v0[i] < min[i]) && (v1[i] < min[i]) && (v2[i] < min[i]))
        {
            return false;
        }
        if ((v0[i] > max[i]) && (v1[i] > max[i]) && (v2[i] > max[i]))
        {
            return false;
        }
    }
    return true;
} // BoundingBox.cpp:569

/**
 * Carbon: IsBoundingBoxEmpty (BoundingBox.cpp:736-747)
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @returns {boolean} true when any extent is zero or negative
 */
export function isEmpty(min, max)
{
    for (let i = 0; i < 3; ++i)
    {
        if (max[i] <= min[i])
        {
            return true;
        }
    }
    return false;
} // BoundingBox.cpp:736

/**
 * Carbon: ClosestPointToBoundingBox (BoundingBox.cpp:748-751)
 * Minimize( Maximize( point, min ), max ).
 * @param {Float32Array} out - may alias point
 * @param {Float32Array} min
 * @param {Float32Array} max
 * @param {Float32Array} point
 * @returns {Float32Array} out
 */
export function closestPoint(out, min, max, point)
{
    Vector3.max(out, point, min);
    return Vector3.min(out, out, max);
} // BoundingBox.cpp:748

/**
 * Carbon: CreateItemSetBoundingBoxes (BoundingBox.h:56-87)
 * Groups item bounds by bone: skinned items with a bone index go to that bone's box,
 * everything else to staticBounds. boneBounds receives [boneIndex, box] pairs in
 * ascending bone order, as Carbon's std::map yields them.
 * Adapted: Carbon takes an iterator pair; JS takes the iterable itself.
 * @param {Float32Array} staticBounds - AxisAlignedBox, reset then filled
 * @param {Array<[number, Float32Array]>} boneBounds - cleared then filled
 * @param {boolean} skinned
 * @param {Iterable<{GetBounds(): Float32Array, GetBoneIndex(): number}>} items
 */
export function createItemSetBoxes(staticBounds, boneBounds, skinned, items)
{
    boneBounds.length = 0;
    staticBounds.set(AxisAlignedBox.create());

    const boxes = new Map();
    for (const item of items)
    {
        const itemBounds = item.GetBounds();
        const boneIndex = item.GetBoneIndex();
        if (skinned && boneIndex >= 0)
        {
            const found = boxes.get(boneIndex);
            if (found !== undefined)
            {
                AxisAlignedBox.includeBox(found, itemBounds);
            }
            else
            {
                boxes.set(boneIndex, Float32Array.from(itemBounds));
            }
        }
        else
        {
            // Group together all static items not attached to any bone
            AxisAlignedBox.includeBox(staticBounds, itemBounds);
        }
    }
    for (const boneIndex of Array.from(boxes.keys()).sort((a, b) => a - b))
    {
        boneBounds.push([ boneIndex, boxes.get(boneIndex) ]);
    }
} // BoundingBox.h:53

/**
 * Carbon: GetItemSetAabb (BoundingBox.cpp:753-772)
 * The union of staticBounds and each bone box, transformed by its bone when the bone
 * index is below boneCount and included untransformed otherwise.
 * @param {Float32Array} out - receives the AxisAlignedBox; may alias staticBounds
 * @param {Float32Array} staticBounds
 * @param {Array<[number, Float32Array]>} boneBounds
 * @param {Float32Array} bones - boneCount contiguous Float4x3s (12 floats each)
 * @param {number} boneCount
 * @returns {Float32Array} out
 */
export function getItemSetBox(out, staticBounds, boneBounds, bones, boneCount)
{
    const boneTF = scratch.boneTF, bone = scratch.bone, boxAabb = scratch.boxAabb;
    for (let i = 0; i < 6; ++i)
    {
        out[i] = staticBounds[i];
    }
    for (let b = 0; b < boneBounds.length; b++)
    {
        const boneIndex = boneBounds[b][0], box = boneBounds[b][1];
        if (boneIndex < (boneCount | 0))
        {
            Matrix.identity(boneTF);
            for (let i = 0; i < 12; ++i)
            {
                bone[i] = bones[boneIndex * 12 + i];
            }
            Matrix.copyFrom3x4(boneTF, bone);
            for (let i = 0; i < 6; ++i)
            {
                boxAabb[i] = box[i];
            }
            AxisAlignedBox.transform(boxAabb, boxAabb, boneTF);
            AxisAlignedBox.includeBox(out, boxAabb);
        }
        else
        {
            AxisAlignedBox.includeBox(out, box);
        }
    }
    return out;
} // BoundingBox.cpp:753

const scratch = {
    vec3_0: new Float32Array(3),
    corners: new Float32Array(24),
    smaller: new Float32Array(3),
    bigger: new Float32Array(3),
    centerB: new Float32Array(3),
    extentsB: new Float32Array(3),
    orientationB: new Float32Array(4),
    quat_0: new Float32Array(4),
    quat_1: new Float32Array(4),
    quat_2: new Float32Array(4),
    mat4_0: new Float32Array(16),
    triangle: new Float32Array(9),
    e0: new Float32Array(3),
    e1: new Float32Array(3),
    e2: new Float32Array(3),
    normal: new Float32Array(3),
    vmin: new Float32Array(3),
    vmax: new Float32Array(3),
    boneTF: new Float32Array(16),
    bone: new Float32Array(12),
    boxAabb: new Float32Array(6)
};
