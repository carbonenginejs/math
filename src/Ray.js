import { Matrix } from "./Matrix.js";
import { Vector3 } from "./Vector3.js";
import { intersectTri, triangleNormal } from "./geometry.js";
import { allocView, freeView } from "./pool.js";

/**
 * Carbon Ray — literal port of math\include\Ray.h / Ray_inline.h
 *
 * Storage: Float32Array(6) = [ originX, originY, originZ, directionX, directionY, directionZ ]
 * Carbon's Ray is a plain aggregate (origin, direction) with no methods beyond construction. The point, distance
 * and intersection functions here are ours or modelled on Carbon's tests elsewhere, as each one's note says; they
 * compute in doubles and take a direction of any length.
 *
 * @typedef {Float32Array} ray
 */

export class Ray
{
    /**
     * Creates a ray (Carbon default constructor: zero origin and direction)  // Ray.h:12
     * @returns {ray}
     */
    static create()
    {
        return new Float32Array(6);
    }

    /**
     * Takes a Ray from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The ray, 6 floats.
     */
    static alloc()
    {
        return allocView(Float32Array, 6);
    }

    /**
     * Hands a Ray from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The ray; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        freeView(a);
    }

    /**
     * Creates a ray from components (Ray(origin, direction))  // Ray_inline.h:7
     * @param {Number} ox
     * @param {Number} oy
     * @param {Number} oz
     * @param {Number} dx
     * @param {Number} dy
     * @param {Number} dz
     * @returns {ray}
     */
    static fromValues(ox, oy, oz, dx, dy, dz)
    {
        const out = new Float32Array(6);
        out[0] = ox;
        out[1] = oy;
        out[2] = oz;
        out[3] = dx;
        out[4] = dy;
        out[5] = dz;
        return out;
    }

    /**
     * Sets a ray from origin and direction vec3s (Ray(origin, direction))  // Ray_inline.h:7
     * @param {ray} out
     * @param {Float32Array} origin - vec3
     * @param {Float32Array} direction - vec3
     * @returns {ray}
     */
    static fromOriginDirection(out, origin, direction)
    {
        out[0] = origin[0];
        out[1] = origin[1];
        out[2] = origin[2];
        out[3] = direction[0];
        out[4] = direction[1];
        out[5] = direction[2];
        return out;
    }

    /**
     * Copies a ray
     * @meta.cjs
     * @param {ray} out
     * @param {ray} r
     * @returns {ray}
     */
    static copy(out, r)
    {
        out[0] = r[0];
        out[1] = r[1];
        out[2] = r[2];
        out[3] = r[3];
        out[4] = r[4];
        out[5] = r[5];
        return out;
    }

    // ------------------------------------------------------------------------------------
    // Coordinate system conversion
    // ------------------------------------------------------------------------------------

    /**
     * Carbon: ConvertProjectionCoordToWorldPickRay (TriMath.cpp:1070-1102)
     * Unprojects projection-space (x, y) at z 0 and z 0.5 through the inverse projection and
     * view, giving a world ray start and unit direction.
     * @param {number} x
     * @param {number} y
     * @param {Float32Array} projMat
     * @param {Float32Array} viewMat
     * @param {Float32Array} rayStart - receives the ray start
     * @param {Float32Array} rayDir - receives the ray direction
     * @returns {boolean} false when either matrix is singular (outputs untouched)
     */
    static fromProjectionCoord(x, y, projMat, viewMat, rayStart, rayDir)
    {
        const mat4_0 = scratch.mat4_0, mat4_1 = scratch.mat4_1, vec3_0 = scratch.vec3_0;
        if (!Matrix.tryInvert(mat4_0, projMat))
        {
            return false;
        }
        if (!Matrix.tryInvert(mat4_1, viewMat))
        {
            return false;
        }

        rayStart[0] = x;
        rayStart[1] = y;
        rayStart[2] = 0.0;
        // TransformCoord divides by w: this unprojects
        Matrix.transformCoord(rayStart, rayStart, mat4_0);
        Matrix.transformCoord(rayStart, rayStart, mat4_1);

        vec3_0[0] = x;
        vec3_0[1] = y;
        vec3_0[2] = 0.5;
        Matrix.transformCoord(vec3_0, vec3_0, mat4_0);
        Matrix.transformCoord(vec3_0, vec3_0, mat4_1);

        Vector3.subtract(vec3_0, vec3_0, rayStart);
        Vector3.normalize(rayDir, vec3_0);
        return true;
    } // TriMath.cpp:1070

    // ------------------------------------------------------------------------------------
    // Points along the ray
    // ------------------------------------------------------------------------------------

    /**
     * The point at parameter t along a ray, origin + t * direction. Ours: three.js's `Ray.at`.
     * @meta.cjs
     * @param {Float32Array} out Receives the point, 3 floats.
     * @param {ray} ray The ray.
     * @param {number} t The parameter, in units of the direction's length.
     * @returns {Float32Array} out
     */
    static at(out, ray, t)
    {
        out[0] = ray[0] + t * ray[3];
        out[1] = ray[1] + t * ray[4];
        out[2] = ray[2] + t * ray[5];
        return out;
    }

    /**
     * The point on a ray closest to a point: the point's projection on the ray's line, or the origin when that
     * lies behind it. The direction need not be unit length; a ray with no direction gives its origin.
     * Ours: three.js's `Ray.closestPointToPoint`.
     * @meta.cjs
     * @param {Float32Array} out Receives the closest point, 3 floats; may be point.
     * @param {ray} ray The ray.
     * @param {ArrayLike<number>} point The point.
     * @returns {Float32Array} out
     */
    static closestPointToPoint(out, ray, point)
    {
        return Ray.at(out, ray, closestParameter(ray, point));
    }

    /**
     * The distance from a point to a ray: to its projection on the ray's line, or to the origin when that lies
     * behind it. Ours: three.js's `Ray.distanceToPoint`.
     * @meta.cjs
     * @param {ray} ray The ray.
     * @param {ArrayLike<number>} point The point.
     * @returns {number} The distance.
     */
    static distanceToPoint(ray, point)
    {
        const
            t = closestParameter(ray, point),
            x = ray[0] + t * ray[3] - point[0],
            y = ray[1] + t * ray[4] - point[1],
            z = ray[2] + t * ray[5] - point[2];
        return Math.sqrt(x * x + y * y + z * z);
    }

    /**
     * The squared distance between a ray and a line segment, with the closest point on each: for picking lines.
     * The direction need not be unit length. A parallel pair gives the closest points nearest the ray's origin.
     * Ours: three.js's `Ray.distanceSqToSegment`, written as the closest points of two segments with the first
     * unbounded at its far end.
     * @meta.cjs
     * @param {ray} ray The ray.
     * @param {ArrayLike<number>} a The segment's start.
     * @param {ArrayLike<number>} b The segment's end.
     * @param {Float32Array} [outRayPoint] Receives the closest point on the ray, 3 floats.
     * @param {Float32Array} [outSegmentPoint] Receives the closest point on the segment, 3 floats.
     * @returns {number} The squared distance between the two closest points.
     * @see Ericson 2004, Real-Time Collision Detection, §5.1.9 (REFERENCES.md)
     */
    static squaredDistanceToSegment(ray, a, b, outRayPoint, outSegmentPoint)
    {
        const
            ox = ray[0], oy = ray[1], oz = ray[2],
            dx = ray[3], dy = ray[4], dz = ray[5],
            ax = a[0], ay = a[1], az = a[2],
            ex = b[0] - ax, ey = b[1] - ay, ez = b[2] - az,
            rx = ox - ax, ry = oy - ay, rz = oz - az;

        const
            dd = dx * dx + dy * dy + dz * dz,
            ee = ex * ex + ey * ey + ez * ez,
            de = dx * ex + dy * ey + dz * ez,
            dr = dx * rx + dy * ry + dz * rz,
            er = ex * rx + ey * ry + ez * rz;

        // s runs along the ray from 0, u along the segment from 0 to 1
        let s = 0, u = 0;
        if (dd === 0)
        {
            // the ray is a point
            if (ee !== 0)
            {
                u = clamp01(er / ee);
            }
        }
        else if (ee === 0)
        {
            // the segment is a point
            s = Math.max(-dr / dd, 0);
        }
        else
        {
            // the closest points of the two lines, s held on the ray; parallel lines start from the origin
            const denominator = dd * ee - de * de;
            if (denominator !== 0)
            {
                s = Math.max((de * er - dr * ee) / denominator, 0);
            }
            u = (de * s + er) / ee;

            // where that leaves the segment, its end is the closest point, and s is that end's projection
            if (u < 0)
            {
                u = 0;
                s = Math.max(-dr / dd, 0);
            }
            else if (u > 1)
            {
                u = 1;
                s = Math.max((de - dr) / dd, 0);
            }
        }

        const
            px = ox + s * dx, py = oy + s * dy, pz = oz + s * dz,
            qx = ax + u * ex, qy = ay + u * ey, qz = az + u * ez;

        if (outRayPoint)
        {
            outRayPoint[0] = px;
            outRayPoint[1] = py;
            outRayPoint[2] = pz;
        }
        if (outSegmentPoint)
        {
            outSegmentPoint[0] = qx;
            outSegmentPoint[1] = qy;
            outSegmentPoint[2] = qz;
        }

        const x = px - qx, y = py - qy, z = pz - qz;
        return x * x + y * y + z * z;
    }

    /**
     * Modelled on: EveImpactOverlay::GetShieldImpactPosition (EveImpactOverlay.cpp:278-279)
     * Moves a ray into another space, as Carbon moves one into object space before its ellipsoid test: the origin
     * by TransformCoord and the direction by TransformNormal. Carbon's maths has no Ray transform. The direction
     * is not normalized, so a hit's t is the same in both spaces (EveSpaceObject2.cpp:2091-2095 says why).
     * @param {ray} out Receives the transformed ray; may be ray.
     * @param {ray} ray The ray.
     * @param {Float32Array} matrix The transform, a Carbon row-vector matrix (v' = v * M).
     * @returns {ray} out
     */
    static transform(out, ray, matrix)
    {
        const direction = scratch.direction;
        direction[0] = ray[3];
        direction[1] = ray[4];
        direction[2] = ray[5];
        Matrix.transformNormal(direction, direction, matrix);
        Matrix.transformCoord(out, ray, matrix);
        out[3] = direction[0];
        out[4] = direction[1];
        out[5] = direction[2];
        return out;
    }

    // ------------------------------------------------------------------------------------
    // Intersections
    //
    // `intersectsX(ray, ...)` returns whether the ray hits. `intersectX(out, ray, ...)` returns the same and, on a
    // hit, writes a hit record into `out`; a miss leaves `out` alone.
    //
    // The record is 9 floats: the hit point [0..2], the surface's unit normal there [3..5], t [6], and the
    // barycentric weights u [7] and v [8], which only the triangle test writes.
    //
    // t is in units of the direction's length, so a unit direction makes it a distance, and a segment given as
    // direction = end - start is hit when t <= 1. A hit is the smallest t >= 0: a ray that starts inside a shape
    // hits where it leaves. Normals point out of the shape and are never turned to face the ray.
    // ------------------------------------------------------------------------------------

    /**
     * Modelled on: RayHit (trinity/trinity/Utilities/BVH.h:78-85)
     * Creates a hit record for the `intersectX` functions: 9 floats, point (3), normal (3), t, u, v. Carbon's
     * RayHit carries the mesh and primitive indices with u, v and the distance; this record carries the point and
     * the normal in their place.
     * @returns {Float32Array} The record, zeroed.
     */
    static createHit()
    {
        return new Float32Array(9);
    }

    /**
     * Modelled on: IntersectLine (math/include/Plane_inline.h:88-109)
     * True when a ray hits a plane, Carbon's `a*x + b*y + c*z + d = 0`. A ray parallel to the plane misses, as
     * Carbon's line does, even when it lies in the plane.
     * @param {ray} ray The ray.
     * @param {Float32Array} plane The plane, [ a, b, c, d ].
     * @returns {boolean} True on a hit.
     */
    static intersectsPlane(ray, plane)
    {
        return planeParameter(ray, plane) >= 0;
    }

    /**
     * Modelled on: IntersectLine (math/include/Plane_inline.h:88-109)
     * Ray against a plane, Carbon's `a*x + b*y + c*z + d = 0`. Carbon intersects the whole line through two
     * points and returns the point alone; this keeps its parallel test, takes only t >= 0, and writes the hit
     * record. The normal is the plane's (a, b, c) at unit length, whichever side the ray comes from.
     * @param {Float32Array} out Receives the hit record on a hit (point, normal, t); untouched on a miss.
     * @param {ray} ray The ray.
     * @param {Float32Array} plane The plane, [ a, b, c, d ].
     * @returns {boolean} True on a hit.
     */
    static intersectPlane(out, ray, plane)
    {
        const t = planeParameter(ray, plane);
        if (!(t >= 0))
        {
            return false;
        }
        const
            a = plane[0], b = plane[1], c = plane[2],
            inverseLength = 1 / Math.sqrt(a * a + b * b + c * c);
        writeHit(out, ray, t, a * inverseLength, b * inverseLength, c * inverseLength);
        return true;
    }

    /**
     * Modelled on: IntersectSegmentSphere (destiny/src/Collision.cpp:29-65)
     * True when a ray hits a sphere. An uninitialized sphere (radius below 0) and a ray with no direction miss.
     * @param {ray} ray The ray.
     * @param {Float32Array} sphere The sphere, [ centerX, centerY, centerZ, radius ].
     * @returns {boolean} True on a hit.
     */
    static intersectsSphere(ray, sphere)
    {
        return sphereParameter(ray, sphere) >= 0;
    }

    /**
     * Modelled on: IntersectSegmentSphere (destiny/src/Collision.cpp:29-65)
     * Ray against a sphere, by Carbon's quadratic in the offset from the centre. Carbon normalizes the direction,
     * bounds the hit to the segment and gives time 0 for a start inside; this takes the direction as it is, has no
     * far bound, and from inside gives the exit, as IntersectEllipsoidRay does (BoundingSphere.cpp:141-146). The
     * normal points out from the centre; a sphere of radius 0 leaves it zero.
     * @param {Float32Array} out Receives the hit record on a hit (point, normal, t); untouched on a miss.
     * @param {ray} ray The ray.
     * @param {Float32Array} sphere The sphere, [ centerX, centerY, centerZ, radius ].
     * @returns {boolean} True on a hit.
     */
    static intersectSphere(out, ray, sphere)
    {
        const t = sphereParameter(ray, sphere);
        if (!(t >= 0))
        {
            return false;
        }
        const
            x = ray[0] + t * ray[3] - sphere[0],
            y = ray[1] + t * ray[4] - sphere[1],
            z = ray[2] + t * ray[5] - sphere[2];
        let scale = Math.sqrt(x * x + y * y + z * z);
        if (scale > 0)
        {
            scale = 1 / scale;
        }
        writeHit(out, ray, t, x * scale, y * scale, z * scale);
        return true;
    }

    /**
     * Modelled on: Intersects (trinity/trinity/Utilities/BVH.cpp:174-191)
     * True when a ray hits an axis-aligned box. An uninitialized box and a ray with no direction miss.
     * @param {ray} ray The ray.
     * @param {Float32Array} box The box, [ minX, minY, minZ, maxX, maxY, maxZ ].
     * @returns {boolean} True on a hit.
     */
    static intersectsBox(ray, box)
    {
        return boxParameter(ray, box) >= 0;
    }

    /**
     * Modelled on: Intersects (trinity/trinity/Utilities/BVH.cpp:174-191)
     * Ray against an axis-aligned box, by the BVH's slab test: the latest entry and the earliest exit over the
     * three axes, a hit when the exit is neither behind the origin nor before the entry. Carbon returns the entry
     * distance, which is negative from inside; this gives the exit there. An axis the ray runs parallel to is
     * tested by the origin's place in its slab, where Carbon multiplies by an infinite inverse. The normal is the
     * face's, pointing out of the box; on an edge or corner it is the first such axis's.
     * @param {Float32Array} out Receives the hit record on a hit (point, normal, t); untouched on a miss.
     * @param {ray} ray The ray.
     * @param {Float32Array} box The box, [ minX, minY, minZ, maxX, maxY, maxZ ].
     * @returns {boolean} True on a hit.
     */
    static intersectBox(out, ray, box)
    {
        const t = boxParameter(ray, box);
        if (!(t >= 0))
        {
            return false;
        }
        writeHit(out, ray, t, 0, 0, 0);
        out[3 + boxFaceAxis] = boxFaceSign;
        return true;
    }

    /**
     * Modelled on: IntersectEllipsoidRay (trinity/trinity/Utilities/BoundingSphere.cpp:127-148)
     * True when a ray hits an axis-aligned ellipsoid. A ray with no direction and a zero radius miss.
     * @param {ray} ray The ray.
     * @param {Float32Array} ellipsoidCenter The ellipsoid's centre.
     * @param {Float32Array} ellipsoidRadii The ellipsoid's radii along x, y and z.
     * @returns {boolean} True on a hit.
     */
    static intersectsEllipsoid(ray, ellipsoidCenter, ellipsoidRadii)
    {
        return ellipsoidParameter(ray, ellipsoidCenter, ellipsoidRadii) >= 0;
    }

    /**
     * Modelled on: IntersectEllipsoidRay (trinity/trinity/Utilities/BoundingSphere.cpp:127-148)
     * Ray against an axis-aligned ellipsoid given as centre and radii, by Carbon's quadratic in the space where
     * the ellipsoid is the unit sphere, worked in doubles. An ellipsoid wholly behind the ray is a miss (Carbon
     * known defect CE-510, which `boundingSphere.intersectEllipsoidRay` fixes too). The normal is the surface's,
     * pointing out.
     * @param {Float32Array} out Receives the hit record on a hit (point, normal, t); untouched on a miss.
     * @param {ray} ray The ray.
     * @param {Float32Array} ellipsoidCenter The ellipsoid's centre.
     * @param {Float32Array} ellipsoidRadii The ellipsoid's radii along x, y and z.
     * @returns {boolean} True on a hit.
     */
    static intersectEllipsoid(out, ray, ellipsoidCenter, ellipsoidRadii)
    {
        const t = ellipsoidParameter(ray, ellipsoidCenter, ellipsoidRadii);
        if (!(t >= 0))
        {
            return false;
        }
        // the gradient of the ellipsoid's equation: the offset from the centre over the squared radii
        const
            x = (ray[0] + t * ray[3] - ellipsoidCenter[0]) / (ellipsoidRadii[0] * ellipsoidRadii[0]),
            y = (ray[1] + t * ray[4] - ellipsoidCenter[1]) / (ellipsoidRadii[1] * ellipsoidRadii[1]),
            z = (ray[2] + t * ray[5] - ellipsoidCenter[2]) / (ellipsoidRadii[2] * ellipsoidRadii[2]),
            inverseLength = 1 / Math.sqrt(x * x + y * y + z * z);
        writeHit(out, ray, t, x * inverseLength, y * inverseLength, z * inverseLength);
        return true;
    }

    /**
     * Ray against a triangle, through `geometry.intersectTri` (Carbon's IntersectTri, GeometryUtils.cpp:298-342),
     * so in Carbon's float steps: both faces hit, and a triangle with no area misses. Ours: the hit record around
     * it. The normal is the face's, the unit cross of (v1 - v0) and (v2 - v0), not turned for a back face. u and v
     * are the barycentric weights of v1 and v2.
     * @meta.cjs
     * @param {Float32Array} out Receives the hit record on a hit (point, normal, t, u, v); untouched on a miss.
     * @param {ray} ray The ray.
     * @param {ArrayLike<number>} v0 First triangle vertex.
     * @param {ArrayLike<number>} v1 Second triangle vertex.
     * @param {ArrayLike<number>} v2 Third triangle vertex.
     * @returns {boolean} True on a hit.
     */
    static intersectTriangle(out, ray, v0, v1, v2)
    {
        const direction = scratch.direction, uvt = scratch.uvt;
        direction[0] = ray[3];
        direction[1] = ray[4];
        direction[2] = ray[5];
        // intersectTri reads the origin from the ray's first three floats
        if (!intersectTri(uvt, v0, v1, v2, ray, direction))
        {
            return false;
        }
        triangleNormal(direction, v0, v1, v2);
        writeHit(out, ray, uvt[2], direction[0], direction[1], direction[2]);
        out[7] = uvt[0];
        out[8] = uvt[1];
        return true;
    }
}

/**
 * The parameter of the point on a ray closest to a point, held at 0 when the projection lies behind the origin
 * or the ray has no direction.
 * @param {ray} ray The ray.
 * @param {ArrayLike<number>} point The point.
 * @returns {number} t, at least 0.
 */
function closestParameter(ray, point)
{
    const
        dx = ray[3], dy = ray[4], dz = ray[5],
        projection = (point[0] - ray[0]) * dx + (point[1] - ray[1]) * dy + (point[2] - ray[2]) * dz,
        t = projection / (dx * dx + dy * dy + dz * dz);
    // not above 0 covers a projection behind the origin and the NaN of a ray with no direction
    return t > 0 ? t : 0;
}

/**
 * Holds a number to [0, 1].
 * @param {number} value The number.
 * @returns {number} The held number.
 */
function clamp01(value)
{
    return value < 0 ? 0 : value > 1 ? 1 : value;
}

/**
 * Writes a hit record's point, normal and t.
 * @param {Float32Array} out The record.
 * @param {ray} ray The ray.
 * @param {number} t The hit parameter.
 * @param {number} nx The normal's x.
 * @param {number} ny The normal's y.
 * @param {number} nz The normal's z.
 * @returns {void}
 */
function writeHit(out, ray, t, nx, ny, nz)
{
    out[0] = ray[0] + t * ray[3];
    out[1] = ray[1] + t * ray[4];
    out[2] = ray[2] + t * ray[5];
    out[3] = nx;
    out[4] = ny;
    out[5] = nz;
    out[6] = t;
}

/**
 * The ray parameter where a ray's line meets a plane (Plane_inline.h:96-105, with t = -temp).
 * @param {ray} ray The ray.
 * @param {Float32Array} plane The plane, [ a, b, c, d ].
 * @returns {number} t, negative when the plane is behind the ray; -1 when they are parallel.
 */
function planeParameter(ray, plane)
{
    const
        a = plane[0], b = plane[1], c = plane[2],
        dot = a * ray[3] + b * ray[4] + c * ray[5];
    if (dot === 0)
    {
        return -1;
    }
    return -(plane[3] + a * ray[0] + b * ray[1] + c * ray[2]) / dot;
}

/**
 * The smallest t >= 0 where a ray meets a sphere.
 * @param {ray} ray The ray.
 * @param {Float32Array} sphere The sphere, [ centerX, centerY, centerZ, radius ].
 * @returns {number} t, or -1 on a miss.
 */
function sphereParameter(ray, sphere)
{
    const
        radius = sphere[3],
        dx = ray[3], dy = ray[4], dz = ray[5],
        a = dx * dx + dy * dy + dz * dz;
    if (radius < 0 || a === 0)
    {
        return -1;
    }
    const
        mx = ray[0] - sphere[0], my = ray[1] - sphere[1], mz = ray[2] - sphere[2],
        b = mx * dx + my * dy + mz * dz,
        c = mx * mx + my * my + mz * mz - radius * radius,
        discriminant = b * b - a * c;
    if (discriminant < 0)
    {
        return -1;
    }
    const root = Math.sqrt(discriminant);
    let t = (-b - root) / a;
    if (t < 0)
    {
        // the origin is inside, or the sphere is behind
        t = (-b + root) / a;
        if (t < 0)
        {
            return -1;
        }
    }
    return t;
}

/**
 * The smallest t >= 0 where a ray meets an axis-aligned box, with the face it meets left in `boxFaceAxis` and
 * `boxFaceSign`.
 * @param {ray} ray The ray.
 * @param {Float32Array} box The box, [ minX, minY, minZ, maxX, maxY, maxZ ].
 * @returns {number} t, or -1 on a miss.
 */
function boxParameter(ray, box)
{
    let minT = -Infinity, maxT = Infinity, minAxis = -1, maxAxis = -1;
    for (let i = 0; i < 3; i++)
    {
        const origin = ray[i], direction = ray[i + 3];
        if (direction === 0)
        {
            // parallel to this slab: outside it is a miss, inside it the axis bounds nothing
            if (origin < box[i] || origin > box[i + 3])
            {
                return -1;
            }
            continue;
        }
        // the slab's near and far planes by the direction's sign, so an inverted box has near past far
        const
            inverse = 1 / direction,
            near = ((direction > 0 ? box[i] : box[i + 3]) - origin) * inverse,
            far = ((direction > 0 ? box[i + 3] : box[i]) - origin) * inverse;
        if (near > minT)
        {
            minT = near;
            minAxis = i;
        }
        if (far < maxT)
        {
            maxT = far;
            maxAxis = i;
        }
    }
    // no bounding axis is a ray with no direction
    if (maxAxis < 0 || minT > maxT || maxT < 0)
    {
        return -1;
    }
    if (minT >= 0)
    {
        // the entry face looks back along the ray
        boxFaceAxis = minAxis;
        boxFaceSign = ray[minAxis + 3] > 0 ? -1 : 1;
        return minT;
    }
    // from inside, the exit face looks along it
    boxFaceAxis = maxAxis;
    boxFaceSign = ray[maxAxis + 3] > 0 ? 1 : -1;
    return maxT;
}

/** The axis (0, 1 or 2) and sign of the face boxParameter's last hit met. */
let boxFaceAxis = 0, boxFaceSign = 0;

/**
 * The smallest t >= 0 where a ray meets an axis-aligned ellipsoid (BoundingSphere.cpp:129-146, in doubles).
 * @param {ray} ray The ray.
 * @param {Float32Array} center The ellipsoid's centre.
 * @param {Float32Array} radii The ellipsoid's radii.
 * @returns {number} t, or -1 on a miss.
 */
function ellipsoidParameter(ray, center, radii)
{
    const
        vx = ray[3] / radii[0], vy = ray[4] / radii[1], vz = ray[5] / radii[2],
        sx = (ray[0] - center[0]) / radii[0],
        sy = (ray[1] - center[1]) / radii[1],
        sz = (ray[2] - center[2]) / radii[2],
        v_v = vx * vx + vy * vy + vz * vz,
        v_s = vx * sx + vy * sy + vz * sz,
        s_s = sx * sx + sy * sy + sz * sz,
        vsvv = v_s / v_v;
    let pq = vsvv * vsvv - s_s / v_v + 1 / v_v;
    // below 0 the line misses; NaN is a ray with no direction or a zero radius
    if (!(pq >= 0))
    {
        return -1;
    }
    pq = Math.sqrt(pq);
    let t = -pq - vsvv;
    if (t < 0)
    {
        t = pq - vsvv;
        if (t < 0)
        {
            return -1;
        }
    }
    return t;
}

const scratch = {
    vec3_0: new Float32Array(3),
    quat_0: new Float32Array(4),
    quat_1: new Float32Array(4),
    mat4_0: new Float32Array(16),
    mat4_1: new Float32Array(16),
    sq: new Float32Array(3),
    quat: new Float32Array(5),
    ret: new Float32Array(5),
    tmp: new Float64Array(12),
    src: new Float64Array(16),
    direction: new Float64Array(3),
    uvt: new Float32Array(3)
};
