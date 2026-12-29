// Ours: the mesh rebuild helpers the format readers share (generated vertex normals, tangents and binormals,
// bounds). Carbon's maths has no such group; these are the runtime's former `mesh` helpers, moved whole. They take
// plain or typed arrays and keep their arithmetic exactly: the vector operations they had from gl-matrix (cross, a
// length as the square root of the summed squares, a normalize through the reciprocal square root) are written out,
// so every result is what it was.
// Carbon's: `intersectTri` and `intersectTriEdges`, the ray and triangle tests from trinity's GeometryUtils, and
// Destiny's loose-shape maths, in double as Destiny's `Vector3d` works: the triangle functions of
// destiny/src/Triangle.cpp (`triangleNormal`, `closestPointOnTriangle`, `isPointInTriangle`), the sweeps of
// destiny/src/Collision.cpp (`sphereFirstContactPoint`, `intersectSegmentSphere`, `intersectSphereTriangle`,
// `collideTwoSpheres`), `collideSphereRectangle` from destiny/src/BoxShape.cpp, and `squaredDistanceToSegment`,
// with `closestPointOnSegment` modelled on it. Destiny's segment and plane test is `Plane.intersectSegment`.
// A Destiny function keeps Carbon's outputs: the collision point, the collision time and the normal are separate
// caller-owned arrays (the time is element 0 of its array), and a miss leaves whatever Carbon had written by then.

import { Plane } from "./Plane.js";
import { solveQuadratic } from "./polynomial.js";

function validatePositions(positions)
{
    if (!positions || positions.length % 3 !== 0)
    {
        throw new Error("Positions must contain complete xyz vertices");
    }
}

function validateIndices(indices, vertexCount)
{
    if (!indices || indices.length % 3 !== 0)
    {
        throw new Error("Indices must contain complete triangles");
    }

    for (let i = 0; i < indices.length; i++)
    {
        if (!Number.isInteger(indices[i]) || indices[i] < 0 || indices[i] >= vertexCount)
        {
            throw new Error(`Invalid vertex index at ${i}`);
        }
    }
}

/**
 * Carbon: Triangle::GetNormal (destiny/src/Triangle.cpp:14-20)
 * A triangle's unit face normal, (b - a) x (c - a) scaled by the reciprocal of its length, in double as Destiny's
 * `Vector3d::Normalize` works (destiny/src/Vector3d.h:61-71). A triangle with no area gives the zero vector.
 * `RectangleShape`'s normal is the same arithmetic (destiny/src/BoxShape.cpp:15-17).
 * @param {ArrayLike<number>} out Receiving xyz vector; may be a, b or c.
 * @param {ArrayLike<number>} a First xyz vertex.
 * @param {ArrayLike<number>} b Second xyz vertex.
 * @param {ArrayLike<number>} c Third xyz vertex.
 * @returns {ArrayLike<number>} out
 */
export function triangleNormal(out, a, b, c)
{
    const
        abX = b[0] - a[0],
        abY = b[1] - a[1],
        abZ = b[2] - a[2],
        acX = c[0] - a[0],
        acY = c[1] - a[1],
        acZ = c[2] - a[2];

    const
        x = abY * acZ - abZ * acY,
        y = abZ * acX - abX * acZ,
        z = abX * acY - abY * acX;

    let norm = Math.sqrt(x * x + y * y + z * z);
    if (norm === 0.0)
    {
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    }
    norm = 1.0 / norm;
    out[0] = x * norm;
    out[1] = y * norm;
    out[2] = z * norm;
    return out;
} // Triangle.cpp:14

/**
 * Ours: twice a triangle's area, the length of its edges' cross product.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} a First xyz vertex.
 * @param {ArrayLike<number>} b Second xyz vertex.
 * @param {ArrayLike<number>} c Third xyz vertex.
 * @returns {number} Twice the triangle area.
 */
export function triangleArea2(a, b, c)
{
    const
        abX = b[0] - a[0],
        abY = b[1] - a[1],
        abZ = b[2] - a[2],
        acX = c[0] - a[0],
        acY = c[1] - a[1],
        acZ = c[2] - a[2];

    const
        x = abY * acZ - abZ * acY,
        y = abZ * acX - abX * acZ,
        z = abX * acY - abY * acX;

    return Math.sqrt(x * x + y * y + z * z);
}

/**
 * Ours: whether a triangle has no useful area.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} a First xyz vertex.
 * @param {ArrayLike<number>} b Second xyz vertex.
 * @param {ArrayLike<number>} c Third xyz vertex.
 * @param {number} [epsilon=1e-12] The largest twice-area that counts as none.
 * @returns {boolean} True when the triangle has no useful area.
 */
export function isDegenerateTriangle(a, b, c, epsilon = 1e-12)
{
    return triangleArea2(a, b, c) <= epsilon;
}

/**
 * Ours: the axis-aligned bounds of flat xyz positions; zero bounds for none.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} positions Flat xyz positions.
 * @returns {{minBounds: number[], maxBounds: number[]}} Bounds.
 */
export function computeBoundsFromPositions(positions)
{
    validatePositions(positions);

    if (!positions.length)
    {
        return { minBounds: [ 0, 0, 0 ], maxBounds: [ 0, 0, 0 ] };
    }

    const
        minBounds = [ positions[0], positions[1], positions[2] ],
        maxBounds = [ positions[0], positions[1], positions[2] ];

    for (let i = 3; i < positions.length; i += 3)
    {
        for (let c = 0; c < 3; c++)
        {
            const value = positions[i + c];
            if (value < minBounds[c]) minBounds[c] = value;
            if (value > maxBounds[c]) maxBounds[c] = value;
        }
    }

    return { minBounds, maxBounds };
}

/**
 * Ours: the axis-aligned bounds of `{ vertices: [[x,y,z], ...] }` triangles; zero bounds for none.
 *
 * @meta.cjs
 * @param {Array<{vertices: Array<ArrayLike<number>>}>} triangles Triangle records.
 * @returns {{minBounds: number[], maxBounds: number[]}} Bounds.
 */
export function computeBoundsFromTriangles(triangles)
{
    if (!triangles.length)
    {
        return { minBounds: [ 0, 0, 0 ], maxBounds: [ 0, 0, 0 ] };
    }

    const
        minBounds = [ Infinity, Infinity, Infinity ],
        maxBounds = [ -Infinity, -Infinity, -Infinity ];

    let hasVertex = false;
    for (let t = 0; t < triangles.length; t++)
    {
        const vertices = triangles[t].vertices;
        for (let v = 0; v < vertices.length; v++)
        {
            const vertex = vertices[v];
            hasVertex = true;
            for (let c = 0; c < 3; c++)
            {
                if (vertex[c] < minBounds[c]) minBounds[c] = vertex[c];
                if (vertex[c] > maxBounds[c]) maxBounds[c] = vertex[c];
            }
        }
    }

    if (!hasVertex)
    {
        return { minBounds: [ 0, 0, 0 ], maxBounds: [ 0, 0, 0 ] };
    }

    return { minBounds, maxBounds };
}

/**
 * Ours: area-weighted vertex normals from positions and triangle indices. Each face normal is the unnormalized cross
 * product of its edges, worked in doubles; only the summed normal is stored as float32.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} positions Flat xyz positions.
 * @param {ArrayLike<number>} indices Flat triangle indices.
 * @returns {Float32Array} Flat xyz normals.
 */
export function generateNormals(positions, indices)
{
    validatePositions(positions);
    validateIndices(indices, positions.length / 3);

    const
        vertexCount = positions.length / 3,
        normals = new Float32Array(positions.length);

    for (let t = 0; t < indices.length; t += 3)
    {
        const
            ia = indices[t] * 3,
            ib = indices[t + 1] * 3,
            ic = indices[t + 2] * 3,
            ax = positions[ia],
            ay = positions[ia + 1],
            az = positions[ia + 2],
            bx = positions[ib] - ax,
            by = positions[ib + 1] - ay,
            bz = positions[ib + 2] - az,
            cx = positions[ic] - ax,
            cy = positions[ic + 1] - ay,
            cz = positions[ic + 2] - az,
            nx = by * cz - bz * cy,
            ny = bz * cx - bx * cz,
            nz = bx * cy - by * cx;

        normals[ia] += nx;
        normals[ia + 1] += ny;
        normals[ia + 2] += nz;
        normals[ib] += nx;
        normals[ib + 1] += ny;
        normals[ib + 2] += nz;
        normals[ic] += nx;
        normals[ic + 1] += ny;
        normals[ic + 2] += nz;
    }

    for (let i = 0; i < vertexCount; i++)
    {
        const
            offset = i * 3,
            length = Math.sqrt(normals[offset] * normals[offset] + normals[offset + 1] * normals[offset + 1] + normals[offset + 2] * normals[offset + 2]) || 1;

        normals[offset] /= length;
        normals[offset + 1] /= length;
        normals[offset + 2] /= length;
    }

    return normals;
}

/**
 * Ours: per-vertex tangents from positions, normals, UVs and indices, with each vertex's UV handedness.
 *
 * @meta.cjs
 * @see Lengyel 2001, Computing Tangent Space Basis Vectors for an Arbitrary Mesh (REFERENCES.md)
 * @param {ArrayLike<number>} positions Flat xyz positions.
 * @param {ArrayLike<number>} normals Flat xyz normals.
 * @param {ArrayLike<number>} uvs Flat uv coordinates.
 * @param {ArrayLike<number>} indices Flat triangle indices.
 * @returns {{tangents: Float32Array, handedness: Float32Array}} Flat xyz tangents, and each vertex's UV handedness
 *   (`1` or `-1`), which generateBiNormals takes as `options.handedness`.
 */
export function generateTangents(positions, normals, uvs, indices)
{
    validatePositions(positions);

    const vertexCount = positions.length / 3;

    if (!normals || normals.length !== positions.length ||
        !uvs || uvs.length !== vertexCount * 2)
    {
        throw new Error("Tangent channels do not match the vertex count");
    }
    validateIndices(indices, vertexCount);

    // The two per-vertex sums, in scratch that grows to the largest mesh seen and is cleared for this one
    if (tangentSums1.length < positions.length)
    {
        tangentSums1 = new Float32Array(positions.length);
        tangentSums2 = new Float32Array(positions.length);
    }
    const tan1 = tangentSums1, tan2 = tangentSums2;
    tan1.fill(0, 0, positions.length);
    tan2.fill(0, 0, positions.length);

    for (let t = 0; t < indices.length; t += 3)
    {
        const
            i0 = indices[t],
            i1 = indices[t + 1],
            i2 = indices[t + 2],
            p0 = i0 * 3,
            p1 = i1 * 3,
            p2 = i2 * 3,
            t0 = i0 * 2,
            t1 = i1 * 2,
            t2 = i2 * 2,
            x1 = positions[p1] - positions[p0],
            y1 = positions[p1 + 1] - positions[p0 + 1],
            z1 = positions[p1 + 2] - positions[p0 + 2],
            x2 = positions[p2] - positions[p0],
            y2 = positions[p2 + 1] - positions[p0 + 1],
            z2 = positions[p2 + 2] - positions[p0 + 2],
            s1 = uvs[t1] - uvs[t0],
            v1 = uvs[t1 + 1] - uvs[t0 + 1],
            s2 = uvs[t2] - uvs[t0],
            v2 = uvs[t2 + 1] - uvs[t0 + 1],
            divisor = s1 * v2 - s2 * v1,
            scale = divisor ? 1 / divisor : 0,
            sx = (v2 * x1 - v1 * x2) * scale,
            sy = (v2 * y1 - v1 * y2) * scale,
            sz = (v2 * z1 - v1 * z2) * scale,
            tx = (s1 * x2 - s2 * x1) * scale,
            ty = (s1 * y2 - s2 * y1) * scale,
            tz = (s1 * z2 - s2 * z1) * scale;

        tan1[p0] += sx;
        tan1[p0 + 1] += sy;
        tan1[p0 + 2] += sz;
        tan2[p0] += tx;
        tan2[p0 + 1] += ty;
        tan2[p0 + 2] += tz;
        tan1[p1] += sx;
        tan1[p1 + 1] += sy;
        tan1[p1 + 2] += sz;
        tan2[p1] += tx;
        tan2[p1 + 1] += ty;
        tan2[p1 + 2] += tz;
        tan1[p2] += sx;
        tan1[p2 + 1] += sy;
        tan1[p2 + 2] += sz;
        tan2[p2] += tx;
        tan2[p2 + 1] += ty;
        tan2[p2 + 2] += tz;
    }

    const
        tangents = new Float32Array(vertexCount * 3),
        handedness = new Float32Array(vertexCount);

    for (let i = 0; i < vertexCount; i++)
    {
        const
            offset = i * 3,
            nx = normals[offset],
            ny = normals[offset + 1],
            nz = normals[offset + 2],
            tx = tan1[offset],
            ty = tan1[offset + 1],
            tz = tan1[offset + 2],
            normalDotTangent = nx * tx + ny * ty + nz * tz;

        let ox = tx - nx * normalDotTangent,
            oy = ty - ny * normalDotTangent,
            oz = tz - nz * normalDotTangent;

        const length = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;

        ox /= length;
        oy /= length;
        oz /= length;

        tangents[offset] = ox;
        tangents[offset + 1] = oy;
        tangents[offset + 2] = oz;
        handedness[i] = (
            (ny * oz - nz * oy) * tan2[offset] +
            (nz * ox - nx * oz) * tan2[offset + 1] +
            (nx * oy - ny * ox) * tan2[offset + 2]
        ) < 0 ? -1 : 1;
    }

    return { tangents, handedness };
}

/**
 * Ours: a whole tangent frame, its binormals keeping each vertex's UV handedness.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} positions Flat xyz positions.
 * @param {ArrayLike<number>} normals Flat xyz normals.
 * @param {ArrayLike<number>} uvs Flat uv coordinates.
 * @param {ArrayLike<number>} indices Flat triangle indices.
 * @param {object} [options] Generation options, as generateBiNormals takes them.
 * @returns {{tangents: Float32Array, binormals: number[], handedness: Float32Array}} The frame.
 */
export function generateTangentFrames(positions, normals, uvs, indices, options = {})
{
    const generated = generateTangents(positions, normals, uvs, indices);
    const binormals = generateBiNormals(normals, generated.tangents, {
        uvHandedness: options.uvHandedness,
        handedness: generated.handedness
    });

    return { tangents: generated.tangents, binormals, handedness: generated.handedness };
}

/**
 * Ours: binormals as the normalized `normal x tangent`, signed by the convention and each vertex's handedness.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} normals Flat xyz normals.
 * @param {ArrayLike<number>} tangents Flat xyz tangents.
 * @param {object} [options] Generation options.
 * @param {"right"|"left"} [options.uvHandedness] Handedness of the generated basis.
 * @param {ArrayLike<number>|null} [options.handedness] Per-vertex UV handedness from generateTangents; every vertex
 *   counts as `1` when absent.
 * @returns {number[]} Flat xyz binormals.
 */
export function generateBiNormals(normals, tangents, options = {})
{
    if (normals.length !== tangents.length || normals.length % 3 !== 0)
    {
        throw new Error("generateBiNormals requires matching complete xyz channels");
    }

    const
        conventionSign = options.uvHandedness === "left" ? -1 : 1,
        handedness = options.handedness ?? null,
        binormals = new Array(normals.length);

    for (let i = 0; i < normals.length; i += 3)
    {
        const
            vertexSign = handedness === null ? 1 : handedness[i / 3] ?? 1,
            sign = conventionSign * vertexSign,
            x = normals[i + 1] * tangents[i + 2] - normals[i + 2] * tangents[i + 1],
            y = normals[i + 2] * tangents[i] - normals[i] * tangents[i + 2],
            z = normals[i] * tangents[i + 1] - normals[i + 1] * tangents[i];

        let inverse = x * x + y * y + z * z;
        if (inverse > 0) inverse = 1 / Math.sqrt(inverse);

        binormals[i] = x * inverse * sign;
        binormals[i + 1] = y * inverse * sign;
        binormals[i + 2] = z * inverse * sign;
    }

    return binormals;
}

/**
 * Carbon: IntersectTri (trinity/trinity/Utilities/GeometryUtils.cpp:298-342)
 * Ray against triangle, the Möller–Trumbore algorithm, in Carbon's float steps. Both faces hit; a hit behind the
 * ray's start (dist below 0) does not. dist is in units of rayDir's length, and u and v are the barycentric
 * weights of vertex1 and vertex2.
 * Adapted: Carbon's `float& u, float& v, float& dist` outputs are one caller-owned array, since JS has no float
 * references and the return value is already the hit flag.
 * @param {Float32Array} out Receives [ u, v, dist ] on a hit; untouched on a miss.
 * @param {ArrayLike<number>} vertex0 First triangle vertex.
 * @param {ArrayLike<number>} vertex1 Second triangle vertex.
 * @param {ArrayLike<number>} vertex2 Third triangle vertex.
 * @param {ArrayLike<number>} rayPos Ray start.
 * @param {ArrayLike<number>} rayDir Ray direction.
 * @returns {boolean} True on a hit.
 */
export function intersectTri(out, vertex0, vertex1, vertex2, rayPos, rayDir)
{
    const f = Math.fround;
    const
        v0x = vertex0[0], v0y = vertex0[1], v0z = vertex0[2],
        dx = rayDir[0], dy = rayDir[1], dz = rayDir[2];

    // Vector3 e1 = vertex1 - vertex0, e2 = vertex2 - vertex0
    const
        e1x = f(vertex1[0] - v0x), e1y = f(vertex1[1] - v0y), e1z = f(vertex1[2] - v0z),
        e2x = f(vertex2[0] - v0x), e2y = f(vertex2[1] - v0y), e2z = f(vertex2[2] - v0z);

    // Vector3 a = Cross( rayDir, e2 )
    const
        ax = f(f(dy * e2z) - f(dz * e2y)),
        ay = f(f(dz * e2x) - f(dx * e2z)),
        az = f(f(dx * e2y) - f(dy * e2x));

    const det = f(f(f(e1x * ax) + f(e1y * ay)) + f(e1z * az));
    if (Math.abs(det) < FLT_MIN)
    {
        return false;
    }
    const invDet = f(1 / det);

    // Vector3 t0 = rayPos - vertex0
    const t0x = f(rayPos[0] - v0x), t0y = f(rayPos[1] - v0y), t0z = f(rayPos[2] - v0z);
    const uu = f(f(f(f(t0x * ax) + f(t0y * ay)) + f(t0z * az)) * invDet);
    if (uu < 0 || uu > 1)
    {
        return false;
    }

    // Vector3 b = Cross( t0, e1 )
    const
        bx = f(f(t0y * e1z) - f(t0z * e1y)),
        by = f(f(t0z * e1x) - f(t0x * e1z)),
        bz = f(f(t0x * e1y) - f(t0y * e1x));
    const vv = f(f(f(f(dx * bx) + f(dy * by)) + f(dz * bz)) * invDet);
    if (vv < 0 || f(uu + vv) > 1)
    {
        return false;
    }

    const t = f(f(f(f(e2x * bx) + f(e2y * by)) + f(e2z * bz)) * invDet);
    if (t < 0)
    {
        return false;
    }

    out[0] = uu;
    out[1] = vv;
    out[2] = t;
    return true;
} // GeometryUtils.cpp:298

/**
 * Carbon: IntersectTriXM (trinity/trinity/Utilities/GeometryUtils.cpp:346-390)
 * Ray against a triangle given as its first vertex and the two edges from it, the Möller–Trumbore algorithm, in
 * Carbon's float steps. Both faces hit; a hit behind the ray's start (dist below 0) does not. dist is in units of
 * rayDir's length, and u and v are the barycentric weights of the vertices at the ends of edge1 and edge2.
 * Adapted: Carbon's `float& u, float& v, float& dist` outputs are one caller-owned array, as `intersectTri`'s are.
 * @param {Float32Array} out Receives [ u, v, dist ] on a hit; untouched on a miss.
 * @param {ArrayLike<number>} vertex0 First triangle vertex.
 * @param {ArrayLike<number>} edge1 The second vertex less the first.
 * @param {ArrayLike<number>} edge2 The third vertex less the first.
 * @param {ArrayLike<number>} rayPos Ray start.
 * @param {ArrayLike<number>} rayDir Ray direction.
 * @returns {boolean} True on a hit.
 */
export function intersectTriEdges(out, vertex0, edge1, edge2, rayPos, rayDir)
{
    const f = Math.fround;
    const
        e1x = edge1[0], e1y = edge1[1], e1z = edge1[2],
        e2x = edge2[0], e2y = edge2[1], e2z = edge2[2],
        dx = rayDir[0], dy = rayDir[1], dz = rayDir[2];

    // XMVECTOR a = XMVector3Cross( rayDir, edge2 )
    const
        ax = f(f(dy * e2z) - f(dz * e2y)),
        ay = f(f(dz * e2x) - f(dx * e2z)),
        az = f(f(dx * e2y) - f(dy * e2x));

    const det = f(f(f(e1x * ax) + f(e1y * ay)) + f(e1z * az));
    if (Math.abs(det) < FLT_MIN)
    {
        return false;
    }
    const invDet = f(1 / det);

    // XMVECTOR t0 = XMVectorSubtract( rayPos, vertex0 )
    const t0x = f(rayPos[0] - vertex0[0]), t0y = f(rayPos[1] - vertex0[1]), t0z = f(rayPos[2] - vertex0[2]);
    const uu = f(f(f(f(t0x * ax) + f(t0y * ay)) + f(t0z * az)) * invDet);
    if (uu < 0 || uu > 1)
    {
        return false;
    }

    // XMVECTOR b = XMVector3Cross( t0, edge1 )
    const
        bx = f(f(t0y * e1z) - f(t0z * e1y)),
        by = f(f(t0z * e1x) - f(t0x * e1z)),
        bz = f(f(t0x * e1y) - f(t0y * e1x));
    const vv = f(f(f(f(dx * bx) + f(dy * by)) + f(dz * bz)) * invDet);
    if (vv < 0 || f(uu + vv) > 1)
    {
        return false;
    }

    const t = f(f(f(f(e2x * bx) + f(e2y * by)) + f(e2z * bz)) * invDet);
    if (t < 0)
    {
        return false;
    }

    out[0] = uu;
    out[1] = vv;
    out[2] = t;
    return true;
} // GeometryUtils.cpp:346

/**
 * Carbon: GetSquaredDistanceFromClosestPointOnLineSegment (destiny/src/Thunkers.cpp:1693-1719)
 * The squared distance from a point to a line segment, in doubles as Carbon's `Vector3d` works. The segment is
 * given as its start and the vector to its end. A segment with no length measures to its start.
 * @param {ArrayLike<number>} a The segment's start.
 * @param {ArrayLike<number>} ab The vector from the segment's start to its end.
 * @param {ArrayLike<number>} p The point.
 * @returns {number} The squared distance from p to the closest point on the segment.
 */
export function squaredDistanceToSegment(a, ab, p)
{
    const
        abx = ab[0], aby = ab[1], abz = ab[2],
        apx = p[0] - a[0], apy = p[1] - a[1], apz = p[2] - a[2];

    const c1 = apx * abx + apy * aby + apz * abz;
    if (c1 <= 0)
    {
        // A is the closest point
        return apx * apx + apy * apy + apz * apz;
    }
    const c2 = abx * abx + aby * aby + abz * abz;
    if (c2 <= c1)
    {
        // B is the closest point
        const
            bx = p[0] - (a[0] + abx),
            by = p[1] - (a[1] + aby),
            bz = p[2] - (a[2] + abz);
        return bx * bx + by * by + bz * bz;
    }

    // The closest point is between the ends of the line segment
    const
        b = c1 / c2,
        cx = a[0] + b * abx - p[0],
        cy = a[1] + b * aby - p[1],
        cz = a[2] + b * abz - p[2];
    return cx * cx + cy * cy + cz * cz;
} // Thunkers.cpp:1693

/**
 * Modelled on: GetSquaredDistanceFromClosestPointOnLineSegment (destiny/src/Thunkers.cpp:1693-1719)
 * The point on a line segment closest to a point: Carbon's three cases (the start, the end, between them), with
 * the closest point written out where Carbon returns its squared distance. The segment is given as its start and
 * the vector to its end.
 * @param {ArrayLike<number>} out Receives the closest point; may be a, ab or p.
 * @param {ArrayLike<number>} a The segment's start.
 * @param {ArrayLike<number>} ab The vector from the segment's start to its end.
 * @param {ArrayLike<number>} p The point.
 * @returns {ArrayLike<number>} out
 */
export function closestPointOnSegment(out, a, ab, p)
{
    const
        ax = a[0], ay = a[1], az = a[2],
        abx = ab[0], aby = ab[1], abz = ab[2];

    const c1 = (p[0] - ax) * abx + (p[1] - ay) * aby + (p[2] - az) * abz;
    let b = 0;
    if (c1 > 0)
    {
        const c2 = abx * abx + aby * aby + abz * abz;
        b = c2 <= c1 ? 1 : c1 / c2;
    }

    out[0] = ax + b * abx;
    out[1] = ay + b * aby;
    out[2] = az + b * abz;
    return out;
}

/**
 * Carbon: Triangle::GetClosestPoint (destiny/src/Triangle.cpp:22-78)
 * The point of a triangle closest to a point, by the triangle's Voronoi regions: a vertex, a point on an edge, or
 * a point of the face. In double.
 * @see Ericson 2004, Real-Time Collision Detection, §5.1.5 (REFERENCES.md)
 * @param {ArrayLike<number>} out Receives the closest point; may be a, b, c or p.
 * @param {ArrayLike<number>} a First triangle vertex.
 * @param {ArrayLike<number>} b Second triangle vertex.
 * @param {ArrayLike<number>} c Third triangle vertex.
 * @param {ArrayLike<number>} p The point.
 * @returns {ArrayLike<number>} out
 */
export function closestPointOnTriangle(out, a, b, c, p)
{
    const
        ax = a[0], ay = a[1], az = a[2],
        bx = b[0], by = b[1], bz = b[2],
        cx = c[0], cy = c[1], cz = c[2],
        px = p[0], py = p[1], pz = p[2];

    const
        abx = bx - ax, aby = by - ay, abz = bz - az,
        acx = cx - ax, acy = cy - ay, acz = cz - az;

    const
        apx = px - ax, apy = py - ay, apz = pz - az,
        d1 = abx * apx + aby * apy + abz * apz,
        d2 = acx * apx + acy * apy + acz * apz;

    if (d1 <= 0.0 && d2 <= 0.0)
    {
        out[0] = ax;
        out[1] = ay;
        out[2] = az;
        return out;
    }

    const
        bpx = px - bx, bpy = py - by, bpz = pz - bz,
        d3 = abx * bpx + aby * bpy + abz * bpz,
        d4 = acx * bpx + acy * bpy + acz * bpz;

    if (d3 >= 0.0 && d4 <= d3)
    {
        out[0] = bx;
        out[1] = by;
        out[2] = bz;
        return out;
    }

    const vc = d1 * d4 - d3 * d2;
    if (vc <= 0.0 && d1 >= 0.0 && d3 <= 0.0)
    {
        const v = d1 / (d1 - d3);
        out[0] = ax + abx * v;
        out[1] = ay + aby * v;
        out[2] = az + abz * v;
        return out;
    }

    const
        cpx = px - cx, cpy = py - cy, cpz = pz - cz,
        d5 = abx * cpx + aby * cpy + abz * cpz,
        d6 = acx * cpx + acy * cpy + acz * cpz;

    if (d6 > 0.0 && d5 <= d6)
    {
        out[0] = cx;
        out[1] = cy;
        out[2] = cz;
        return out;
    }

    const vb = d5 * d2 - d1 * d6;
    if (vb <= 0.0 && d2 >= 0.0 && d6 <= 0.0)
    {
        const w = d2 / (d2 - d6);
        out[0] = ax + acx * w;
        out[1] = ay + acy * w;
        out[2] = az + acz * w;
        return out;
    }

    const va = d3 * d6 - d5 * d4;
    if (va <= 0.0 && (d4 - d3) >= 0.0 && d5 - d6 >= 0.0)
    {
        const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
        out[0] = bx + (cx - bx) * w;
        out[1] = by + (cy - by) * w;
        out[2] = bz + (cz - bz) * w;
        return out;
    }

    const
        denom = 1.0 / (va + vb + vc),
        v = vb * denom,
        w = vc * denom;

    out[0] = ax + abx * v + acx * w;
    out[1] = ay + aby * v + acy * w;
    out[2] = az + abz * v + acz * w;
    return out;
} // Triangle.cpp:22

/**
 * Carbon: Triangle::ContainsPoint (destiny/src/Triangle.cpp:80-99)
 * Whether a point lies within a triangle, by its barycentric weights on the edges from a. In double.
 * Quirk (Triangle.cpp:80-99; Carbon known defect CE-512): the test is `u + v < 1`, strict, so a point on the edge
 * from b to c is outside while the other two edges are inside; and nothing tests the point against the triangle's
 * plane, so a point off the plane is inside when its projection is. A triangle with no area contains nothing.
 * Reproduced as Carbon has it.
 * @param {ArrayLike<number>} a First triangle vertex.
 * @param {ArrayLike<number>} b Second triangle vertex.
 * @param {ArrayLike<number>} c Third triangle vertex.
 * @param {ArrayLike<number>} p The point.
 * @returns {boolean} True when the point's projection is within the triangle.
 */
export function isPointInTriangle(a, b, c, p)
{
    const
        ax = a[0], ay = a[1], az = a[2],
        v0x = c[0] - ax, v0y = c[1] - ay, v0z = c[2] - az,
        v1x = b[0] - ax, v1y = b[1] - ay, v1z = b[2] - az,
        v2x = p[0] - ax, v2y = p[1] - ay, v2z = p[2] - az;

    const
        dot00 = v0x * v0x + v0y * v0y + v0z * v0z,
        dot01 = v0x * v1x + v0y * v1y + v0z * v1z,
        dot02 = v0x * v2x + v0y * v2y + v0z * v2z,
        dot11 = v1x * v1x + v1y * v1y + v1z * v1z,
        dot12 = v1x * v2x + v1y * v2y + v1z * v2z;

    // Compute barycentric coordinates
    const
        invDenom = 1.0 / (dot00 * dot11 - dot01 * dot01),
        u = (dot11 * dot02 - dot01 * dot12) * invDenom,
        v = (dot00 * dot12 - dot01 * dot02) * invDenom;

    // Check if point is in triangle
    return (u >= 0) && (v >= 0) && (u + v < 1);
} // Triangle.cpp:80

/**
 * Carbon: GetPointOnBallThatFirstIntersectsPlane (destiny/src/Collision.cpp:6-9)
 * The point of a ball that first meets a plane facing it: ballPos - planeNormal * ballRadius. In double.
 * @param {ArrayLike<number>} out Receives the point; may be ballPos or planeNormal.
 * @param {ArrayLike<number>} ballPos The ball's centre.
 * @param {number} ballRadius The ball's radius.
 * @param {ArrayLike<number>} planeNormal The plane's normal, towards the ball.
 * @returns {ArrayLike<number>} out
 */
export function sphereFirstContactPoint(out, ballPos, ballRadius, planeNormal)
{
    out[0] = ballPos[0] - planeNormal[0] * ballRadius;
    out[1] = ballPos[1] - planeNormal[1] * ballRadius;
    out[2] = ballPos[2] - planeNormal[2] * ballRadius;
    return out;
} // Collision.cpp:6

/**
 * Carbon: IntersectSegmentSphere (destiny/src/Collision.cpp:29-65)
 * Where the segment from p0 to p1 first meets a sphere, in double. The time is a fraction of the segment, 0 at p0
 * and 1 at p1; a segment that starts inside the sphere hits at p0, at time 0. A segment that reaches the sphere
 * only past p1 misses, with the time it would have hit at already written, as Carbon writes it.
 * Fix (Collision.cpp:50-63; Carbon known defect CE-513): for a segment with no length that starts exactly on the
 * sphere, Carbon divides the zero distance by the zero length, and returns true with a NaN time and a NaN point,
 * since its comparisons do not reject NaN. We return false and write nothing.
 * @param {ArrayLike<number>} collisionPoint Receives the hit point on a hit; may be p0, p1 or spherePos.
 * @param {ArrayLike<number>} collisionTime Receives the time at element 0, on a hit and on a miss past p1.
 * @param {ArrayLike<number>} p0 The segment's start.
 * @param {ArrayLike<number>} p1 The segment's end.
 * @param {ArrayLike<number>} spherePos The sphere's centre.
 * @param {number} sphereRad The sphere's radius.
 * @returns {boolean} True on a hit.
 */
export function intersectSegmentSphere(collisionPoint, collisionTime, p0, p1, spherePos, sphereRad)
{
    SPHERE_RADIUS[0] = sphereRad;
    return segmentSphereInto(collisionPoint, collisionTime, p0, p1, spherePos);
} // Collision.cpp:29

/**
 * Carbon: IntersectSegmentSphere (destiny/src/Collision.cpp:29-65)
 * `intersectSegmentSphere`'s arithmetic, for the radius in `SPHERE_RADIUS`. The radius is read from the module slot
 * and not passed, so that no caller has to put it on the heap to hand it over.
 * @param {ArrayLike<number>} collisionPoint Receives the hit point on a hit; may be p0, p1 or spherePos.
 * @param {ArrayLike<number>} collisionTime Receives the time at element 0, on a hit and on a miss past p1.
 * @param {ArrayLike<number>} p0 The segment's start.
 * @param {ArrayLike<number>} p1 The segment's end.
 * @param {ArrayLike<number>} spherePos The sphere's centre.
 * @returns {boolean} True on a hit.
 */
function segmentSphereInto(collisionPoint, collisionTime, p0, p1, spherePos)
{
    const sphereRad = SPHERE_RADIUS[0];
    const
        p0x = p0[0], p0y = p0[1], p0z = p0[2],
        dx = p1[0] - p0x, dy = p1[1] - p0y, dz = p1[2] - p0z;

    // normalizedDirection.Normalize(): a direction with no length stays as it is
    const length = Math.sqrt(dx * dx + dy * dy + dz * dz);
    let nx = dx, ny = dy, nz = dz;
    if (length !== 0.0)
    {
        const norm = 1.0 / length;
        nx *= norm;
        ny *= norm;
        nz *= norm;
    }

    const
        mx = p0x - spherePos[0], my = p0y - spherePos[1], mz = p0z - spherePos[2],
        b = mx * nx + my * ny + mz * nz,
        c = mx * mx + my * my + mz * mz - sphereRad * sphereRad;

    if (c > 0.0 && b > 0.0)
    {
        return false;
    }

    const discriminant = b * b - c;
    if (discriminant < 0.0)
    {
        return false;
    }

    let time = -b - Math.sqrt(discriminant);
    if (time < 0.0)
    {
        time = 0.0;
    }
    else
    {
        // Fix (Collision.cpp:57; Carbon known defect CE-513): Carbon divides by the zero length here.
        if (length === 0.0)
        {
            return false;
        }
        time /= length;
    }
    collisionTime[0] = time;
    if (time > 1.0)
    {
        return false;
    }
    collisionPoint[0] = p0x + dx * time;
    collisionPoint[1] = p0y + dy * time;
    collisionPoint[2] = p0z + dz * time;
    return true;
} // Collision.cpp:29

/**
 * Carbon: IntersectSphereTriangle (destiny/src/Collision.cpp:67-106)
 * A moving sphere against a one-sided triangle, in double. The sphere's leading point is swept along the velocity
 * against the triangle's plane; if that hit is outside the triangle, the triangle's point closest to it is cast
 * back along the velocity against the sphere. The time is a fraction of the velocity. The leading point is the one
 * furthest against the triangle's normal, so a sphere moving along the plane or away from its front misses, one
 * that starts already through the plane misses, and one coming from behind hits only when its far side crosses.
 * A miss keeps Carbon's writes: the plane test's time once the sweep is not parallel to the plane, and, when the
 * plane hit was outside the triangle, the closest point in collisionPoint, the negated velocity in normal and
 * whatever time `intersectSegmentSphere` wrote.
 * The inputs are read as Carbon's by-value arguments are: an output may be spherePosition or sphereVelocity.
 * @param {ArrayLike<number>} collisionPoint Receives the point of the triangle that is hit.
 * @param {ArrayLike<number>} collisionTime Receives the time at element 0.
 * @param {ArrayLike<number>} normal Receives the unit normal of the contact: the triangle's for a hit on its
 *   face, from the hit point towards the sphere's centre for a hit on an edge or a vertex.
 * @param {ArrayLike<number>} spherePosition The sphere's centre at the start.
 * @param {number} sphereRadius The sphere's radius.
 * @param {ArrayLike<number>} sphereVelocity The sphere's displacement over the tested interval.
 * @param {ArrayLike<number>} a First triangle vertex.
 * @param {ArrayLike<number>} b Second triangle vertex.
 * @param {ArrayLike<number>} c Third triangle vertex.
 * @returns {boolean} True on a hit.
 */
export function intersectSphereTriangle(collisionPoint, collisionTime, normal, spherePosition, sphereRadius,
    sphereVelocity, a, b, c)
{
    SPHERE_RADIUS[0] = sphereRadius;
    return sphereTriangleInto(collisionPoint, collisionTime, normal, spherePosition, sphereVelocity, a, b, c);
} // Collision.cpp:67

/**
 * Carbon: IntersectSphereTriangle (destiny/src/Collision.cpp:67-106)
 * `intersectSphereTriangle`'s arithmetic, for the radius in `SPHERE_RADIUS`. The radius is read from the module slot
 * and not passed, so that no caller has to put it on the heap to hand it over; `segmentSphereInto` reads the same
 * slot.
 * @param {ArrayLike<number>} collisionPoint Receives the point of the triangle that is hit.
 * @param {ArrayLike<number>} collisionTime Receives the time at element 0.
 * @param {ArrayLike<number>} normal Receives the unit normal of the contact.
 * @param {ArrayLike<number>} spherePosition The sphere's centre at the start.
 * @param {ArrayLike<number>} sphereVelocity The sphere's displacement over the tested interval.
 * @param {ArrayLike<number>} a First triangle vertex.
 * @param {ArrayLike<number>} b Second triangle vertex.
 * @param {ArrayLike<number>} c Third triangle vertex.
 * @returns {boolean} True on a hit.
 */
function sphereTriangleInto(collisionPoint, collisionTime, normal, spherePosition, sphereVelocity, a, b, c)
{
    const sphereRadius = SPHERE_RADIUS[0];
    const vx = sphereVelocity[0], vy = sphereVelocity[1], vz = sphereVelocity[2];
    SPHERE_POSITION[0] = spherePosition[0];
    SPHERE_POSITION[1] = spherePosition[1];
    SPHERE_POSITION[2] = spherePosition[2];

    triangleNormal(TRIANGLE_NORMAL, a, b, c);
    sphereFirstContactPoint(SEGMENT_P0, SPHERE_POSITION, sphereRadius, TRIANGLE_NORMAL);
    SEGMENT_P1[0] = SEGMENT_P0[0] + vx;
    SEGMENT_P1[1] = SEGMENT_P0[1] + vy;
    SEGMENT_P1[2] = SEGMENT_P0[2] + vz;
    // Planed plane(triangle.a, triangleNormal): our plane stores -d, which Plane.intersectSegment negates back
    Plane.fromPointNormal(TRIANGLE_PLANE, a, TRIANGLE_NORMAL);

    if (!Plane.intersectSegment(HIT_POINT, collisionTime, SEGMENT_P0, SEGMENT_P1, TRIANGLE_PLANE))
    {
        return false;
    }
    if (isPointInTriangle(a, b, c, HIT_POINT))
    {
        collisionPoint[0] = HIT_POINT[0];
        collisionPoint[1] = HIT_POINT[1];
        collisionPoint[2] = HIT_POINT[2];
        normal[0] = TRIANGLE_NORMAL[0];
        normal[1] = TRIANGLE_NORMAL[1];
        normal[2] = TRIANGLE_NORMAL[2];
        return true;
    }

    // The collision is not inside the triangle. If there is a collision, it will be on the point on the triangle
    // that is closest to the collision point.
    closestPointOnTriangle(HIT_POINT, a, b, c, HIT_POINT);
    collisionPoint[0] = HIT_POINT[0];
    collisionPoint[1] = HIT_POINT[1];
    collisionPoint[2] = HIT_POINT[2];

    // Cast a ray from the possible intersection point towards the sphere to find out if the latter intersects
    // the former.
    SEGMENT_P1[0] = HIT_POINT[0] - vx;
    SEGMENT_P1[1] = HIT_POINT[1] - vy;
    SEGMENT_P1[2] = HIT_POINT[2] - vz;
    normal[0] = -vx;
    normal[1] = -vy;
    normal[2] = -vz;
    if (!segmentSphereInto(IMPACT_POINT, collisionTime, HIT_POINT, SEGMENT_P1, SPHERE_POSITION))
    {
        return false;
    }

    // normal = spherePosition - impactPointOnSphere; normal.Normalize()
    const
        nx = SPHERE_POSITION[0] - IMPACT_POINT[0],
        ny = SPHERE_POSITION[1] - IMPACT_POINT[1],
        nz = SPHERE_POSITION[2] - IMPACT_POINT[2];
    let norm = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (norm === 0.0)
    {
        normal[0] = nx;
        normal[1] = ny;
        normal[2] = nz;
        return true;
    }
    norm = 1.0 / norm;
    normal[0] = nx * norm;
    normal[1] = ny * norm;
    normal[2] = nz * norm;
    return true;
} // Collision.cpp:67

/**
 * Carbon: CollideTwoSpheres (destiny/src/Collision.cpp:108-135)
 * When two spheres moving in straight lines first touch, in double: p moves from p0 to p1 while q moves from q0
 * to q1, and they touch when their centres are collRadius apart. The time is a fraction of the movement.
 * Fix (Collision.cpp:123; Carbon known defect CE-509): the roots come from `solveQuadratic`, which has Carbon's
 * `Quadratic` fixed. It matters only when the squared relative movement underflows to 0 while the movement is not
 * 0: Carbon's roots are then NaN or infinite and it returns -1, where we test the linear root.
 * @param {ArrayLike<number>} p0 The first sphere's centre at the start.
 * @param {ArrayLike<number>} p1 The first sphere's centre at the end.
 * @param {ArrayLike<number>} q0 The second sphere's centre at the start.
 * @param {ArrayLike<number>} q1 The second sphere's centre at the end.
 * @param {number} collRadius The distance between the centres at contact, the sum of the two radii.
 * @returns {number} The time of first contact in [0, 1]; 0 when they already overlap at the start; -1 when they
 *   do not touch.
 */
export function collideTwoSpheres(p0, p1, q0, q1, collRadius)
{
    const
        p0q0x = p0[0] - q0[0], p0q0y = p0[1] - q0[1], p0q0z = p0[2] - q0[2],
        p0q0_2 = p0q0x * p0q0x + p0q0y * p0q0y + p0q0z * p0q0z;

    // We are already in collision, return current time as collision time
    if (p0q0_2 <= collRadius * collRadius)
    {
        return 0.0;
    }

    const
        dpqx = (p1[0] - p0[0]) - (q1[0] - q0[0]),
        dpqy = (p1[1] - p0[1]) - (q1[1] - q0[1]),
        dpqz = (p1[2] - p0[2]) - (q1[2] - q0[2]),
        dpq_2 = dpqx * dpqx + dpqy * dpqy + dpqz * dpqz,
        p0q0dpq = p0q0x * dpqx + p0q0y * dpqy + p0q0z * dpqz;

    if (solveQuadratic(ROOTS, dpq_2, 2.0 * p0q0dpq, p0q0_2 - collRadius * collRadius))
    {
        // We have a bona fide collision. Just a question of when
        // Use the fact that s2 <= s1, always, and that we are not starting in overlap, meaning the collisions are
        // both positive or both negative.
        const s2 = ROOTS[1];
        if (s2 >= 0.0 && s2 <= 1.0)
        {
            return s2;
        }
    }

    // No collision, return -1.0
    return -1.0;
} // Collision.cpp:108

/**
 * Carbon: RectangleShape::CollideWithSphere (destiny/src/BoxShape.cpp:20-32)
 * A moving sphere against a one-sided rectangle, in double: `intersectSphereTriangle` on the half of the rectangle
 * the sphere is heading for, the triangle (a, c, d) or (a, b, c), chosen by the side of the diagonal from a to c
 * the velocity points to. The outputs, and what a miss leaves in them, are `intersectSphereTriangle`'s.
 * @param {ArrayLike<number>} collisionPoint Receives the point of the rectangle that is hit.
 * @param {ArrayLike<number>} collisionTime Receives the time at element 0.
 * @param {ArrayLike<number>} normal Receives the unit normal of the contact.
 * @param {ArrayLike<number>} spherePosition The sphere's centre at the start.
 * @param {number} sphereRadius The sphere's radius.
 * @param {ArrayLike<number>} sphereVelocity The sphere's displacement over the tested interval.
 * @param {ArrayLike<number>} a First rectangle vertex.
 * @param {ArrayLike<number>} b Second rectangle vertex.
 * @param {ArrayLike<number>} c Third rectangle vertex, opposite the first.
 * @param {ArrayLike<number>} d Fourth rectangle vertex.
 * @returns {boolean} True on a hit.
 */
export function collideSphereRectangle(collisionPoint, collisionTime, normal, spherePosition, sphereRadius,
    sphereVelocity, a, b, c, d)
{
    const
        pax = a[0] - spherePosition[0], pay = a[1] - spherePosition[1], paz = a[2] - spherePosition[2],
        pcx = c[0] - spherePosition[0], pcy = c[1] - spherePosition[1], pcz = c[2] - spherePosition[2];

    // m = pc x pa; v = sphereVelocity . m
    const v =
        sphereVelocity[0] * (pcy * paz - pcz * pay) +
        sphereVelocity[1] * (pcz * pax - pcx * paz) +
        sphereVelocity[2] * (pcx * pay - pcy * pax);

    SPHERE_RADIUS[0] = sphereRadius;
    if (v <= 0.0)
    {
        return sphereTriangleInto(collisionPoint, collisionTime, normal, spherePosition, sphereVelocity, a, b, c);
    }
    return sphereTriangleInto(collisionPoint, collisionTime, normal, spherePosition, sphereVelocity, a, c, d);
} // BoxShape.cpp:20

// generateTangents' sums along each UV direction for every vertex: float32, as they are accumulated. Replaced by a
// longer pair when a mesh has more vertices than any before it.
let
    tangentSums1 = new Float32Array(0),
    tangentSums2 = new Float32Array(0);

// Scratch for the Destiny sweeps, made once. No function here calls itself, and each reads its scratch before it
// calls another that writes the same slot.
const
    SPHERE_POSITION = new Float64Array(3),
    TRIANGLE_NORMAL = new Float64Array(3),
    TRIANGLE_PLANE = new Float64Array(4),
    SEGMENT_P0 = new Float64Array(3),
    SEGMENT_P1 = new Float64Array(3),
    HIT_POINT = new Float64Array(3),
    IMPACT_POINT = new Float64Array(3),
    ROOTS = new Float64Array(2);

// The radius sphereTriangleInto and segmentSphereInto test, set by their callers. It is not passed as a number: a
// double handed to a call that is not inlined is put on the heap, 16 bytes a call.
const SPHERE_RADIUS = new Float64Array(1);

/** std::numeric_limits<float>::min(), the smallest normal float. */
const FLT_MIN = 1.1754943508222875e-38;
