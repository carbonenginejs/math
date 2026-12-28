// Ours: the mesh rebuild helpers the format readers share (face normals, generated vertex normals, tangents and
// binormals, bounds). Carbon's maths has no such group; these are the runtime's former `mesh` helpers, moved whole.
// They take plain or typed arrays and keep their arithmetic exactly: the vector operations they had from gl-matrix
// (cross, a length as the square root of the summed squares, a normalize through the reciprocal square root) are
// written out, so every result is what it was.
// Carbon's: `intersectTri` and `intersectTriEdges`, the ray and triangle tests from trinity's GeometryUtils, and
// `squaredDistanceToSegment`, Destiny's point and segment distance, with `closestPointOnSegment` modelled on it.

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
 * Ours: a triangle's unit face normal, into `out`. A triangle with no area leaves the unnormalized zero.
 *
 * @meta.cjs
 * @param {ArrayLike<number>} out Receiving xyz vector.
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

    out[0] = abY * acZ - abZ * acY;
    out[1] = abZ * acX - abX * acZ;
    out[2] = abX * acY - abY * acX;

    const length = Math.sqrt(out[0] * out[0] + out[1] * out[1] + out[2] * out[2]);

    if (length > 0)
    {
        out[0] /= length;
        out[1] /= length;
        out[2] /= length;
    }

    return out;
}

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

    const
        vertexCount = positions.length / 3,
        tan1 = new Float32Array(vertexCount * 3),
        tan2 = new Float32Array(vertexCount * 3);

    if (!normals || normals.length !== positions.length ||
        !uvs || uvs.length !== vertexCount * 2)
    {
        throw new Error("Tangent channels do not match the vertex count");
    }
    validateIndices(indices, vertexCount);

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

/** std::numeric_limits<float>::min(), the smallest normal float. */
const FLT_MIN = 1.1754943508222875e-38;
