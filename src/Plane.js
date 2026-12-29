import { binOf } from "./pool.js";

/** The pool's bin of four floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 4);

/**
 * Carbon Plane — literal port of math\include\Plane.h / Plane_inline.h
 *
 * Storage: Float32Array(4) = [ a, b, c, d ]
 *
 * @typedef {Float32Array} plane
 */

export class Plane
{
    /**
     * Creates a plane (Carbon default constructor: a=b=c=d=0)  // Plane_inline.h:6
     * @returns {plane}
     */
    static create()
    {
        return new Float32Array(4);
    }

    /**
     * Takes a Plane from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The plane, 4 floats.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float32Array(4);
    }

    /**
     * Hands a Plane from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The plane; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /**
     * Creates a plane from components  // Plane_inline.h:15
     * @param {Number} a
     * @param {Number} b
     * @param {Number} c
     * @param {Number} d
     * @returns {plane}
     */
    static fromValues(a, b, c, d)
    {
        const out = new Float32Array(4);
        out[0] = a;
        out[1] = b;
        out[2] = c;
        out[3] = d;
        return out;
    }

    /**
     * Copies a plane (Carbon copy construction / unary operator +)  // Plane_inline.h:45
     * @param {plane} out
     * @param {plane} p
     * @returns {plane}
     */
    static copy(out, p)
    {
        out[0] = p[0];
        out[1] = p[1];
        out[2] = p[2];
        out[3] = p[3];
        return out;
    }

    /**
     * Multiplies a plane by a scalar (operator *=, operator *, scale * plane)  // Plane_inline.h:24,57,82
     * @param {plane} out
     * @param {plane} p
     * @param {Number} scale
     * @returns {plane}
     */
    static multiplyScalar(out, p, scale)
    {
        out[0] = p[0] * scale;
        out[1] = p[1] * scale;
        out[2] = p[2] * scale;
        out[3] = p[3] * scale;
        return out;
    }

    /**
     * Divides a plane by a scalar via reciprocal multiply (operator /=, operator /)  // Plane_inline.h:34,63
     * @param {plane} out
     * @param {plane} p
     * @param {Number} div
     * @returns {plane}
     */
    static divideScalar(out, p, div)
    {
        const scale = 1.0 / div;
        out[0] = p[0] * scale;
        out[1] = p[1] * scale;
        out[2] = p[2] * scale;
        out[3] = p[3] * scale;
        return out;
    }

    /**
     * Negates a plane (unary operator -)  // Plane_inline.h:51
     * @param {plane} out
     * @param {plane} p
     * @returns {plane}
     */
    static negate(out, p)
    {
        out[0] = -p[0];
        out[1] = -p[1];
        out[2] = -p[2];
        out[3] = -p[3];
        return out;
    }

    /**
     * Exact equality (operator ==)  // Plane_inline.h:69
     * @param {plane} a
     * @param {plane} b
     * @returns {Boolean}
     */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
    }

    

    /**
     * Ours: the plane through a point with a given normal, as DirectXMath's `XMPlaneFromPointNormal`: (a, b, c) is
     * the normal as given, not normalized, and d = -(normal . point), so that `dotCoord` is 0 on the plane, Carbon's
     * a*x + b*y + c*z + d = 0.
     * It is also Destiny's `Planed` constructor (destiny/src/Plane.cpp:6-10) with the sign of d flipped: `Planed`
     * stores d = point . normal, and ours is exactly its negative, the same products summed in the same order.
     * `intersectSegment` negates it back. It computes in double and rounds only on storage, so a Destiny plane is
     * built into a Float64Array(4).
     * @meta.cjs
     * @param {ArrayLike<number>} out - the plane; a Float64Array(4) keeps double
     * @param {ArrayLike<number>} point - vec3 on the plane
     * @param {ArrayLike<number>} normal - vec3
     * @returns {ArrayLike<number>} out
     */
    static fromPointNormal(out, point, normal)
    {
        const nx = normal[0], ny = normal[1], nz = normal[2];
        out[3] = -(nx * point[0] + ny * point[1] + nz * point[2]);
        out[0] = nx;
        out[1] = ny;
        out[2] = nz;
        return out;
    }

    /**
     * Ours: the plane through three points, as DirectXMath's `XMPlaneFromPoints`: the normal is the unit vector
     * along (b - a) x (c - a) and d = -(normal . a). Points in one line have no plane and give all zeros, as
     * normalizing a zero vector gives zeros.
     * @meta.cjs
     * @param {plane} out
     * @param {Float32Array} a - vec3
     * @param {Float32Array} b - vec3
     * @param {Float32Array} c - vec3
     * @returns {plane} out
     */
    static fromPoints(out, a, b, c)
    {
        const ax = a[0], ay = a[1], az = a[2];
        const abx = b[0] - ax, aby = b[1] - ay, abz = b[2] - az;
        const acx = c[0] - ax, acy = c[1] - ay, acz = c[2] - az;
        let nx = aby * acz - abz * acy;
        let ny = abz * acx - abx * acz;
        let nz = abx * acy - aby * acx;
        let length = Math.sqrt(nx * nx + ny * ny + nz * nz);
        if (length > 0.0)
        {
            length = 1.0 / length;
        }
        nx *= length;
        ny *= length;
        nz *= length;
        out[0] = nx;
        out[1] = ny;
        out[2] = nz;
        out[3] = -(nx * ax + ny * ay + nz * az);
        return out;
    }

    /**
     * Intersects a line (v1,v2) with the plane; returns Carbon's pair.first, writes pair.second to outPoint  // Plane_inline.h:88
     * On a parallel line returns false and writes (0,0,0), exactly as Carbon does.
     * @param {Float32Array} outPoint - vec3 receiving the intersection point
     * @param {plane} p
     * @param {Float32Array} v1 - vec3 line start
     * @param {Float32Array} v2 - vec3 line end
     * @returns {Boolean}
     */
    static intersectLine(outPoint, p, v1, v2)
    {
        const dirX = v2[0] - v1[0],
            dirY = v2[1] - v1[1],
            dirZ = v2[2] - v1[2];

        const dot = p[0] * dirX + p[1] * dirY + p[2] * dirZ;
        if (dot === 0.0)
        {
            outPoint[0] = 0;
            outPoint[1] = 0;
            outPoint[2] = 0;
            return false;
        }
        const temp = (p[3] + (p[0] * v1[0] + p[1] * v1[1] + p[2] * v1[2])) / dot;
        outPoint[0] = v1[0] - temp * dirX;
        outPoint[1] = v1[1] - temp * dirY;
        outPoint[2] = v1[2] - temp * dirZ;
        return true;
    }

    /**
     * Carbon: IntersectSegmentPlane (destiny/src/Collision.cpp:11-27)
     * Where the segment from p0 to p1 crosses a plane, in double as Destiny computes it. The time is a fraction of
     * the segment, 0 at p0 and 1 at p1. A segment parallel to the plane (a dot of exactly 0) misses and writes
     * nothing. A segment that reaches the plane only outside [0, 1] misses with the time written, as Carbon writes
     * it, and the point untouched.
     * Adapted: the plane is ours, a*x + b*y + c*z + d = 0, where Destiny's `Planed` tests normal . x = d; the d
     * read here is negated, which gives Carbon's time exactly.
     * @param {ArrayLike<number>} collisionPoint - vec3 receiving the crossing point on a hit; may be p0 or p1
     * @param {ArrayLike<number>} collisionTime - receives the time at element 0, unless the segment is parallel
     * @param {ArrayLike<number>} p0 - vec3 segment start
     * @param {ArrayLike<number>} p1 - vec3 segment end
     * @param {ArrayLike<number>} plane - the plane, normal not necessarily unit; a Float64Array(4) keeps double
     * @returns {Boolean} True when the segment crosses the plane.
     */
    static intersectSegment(collisionPoint, collisionTime, p0, p1, plane)
    {
        const
            p0x = p0[0], p0y = p0[1], p0z = p0[2],
            p0p1x = p1[0] - p0x, p0p1y = p1[1] - p0y, p0p1z = p1[2] - p0z,
            nx = plane[0], ny = plane[1], nz = plane[2];

        const planeNormalDotAB = nx * p0p1x + ny * p0p1y + nz * p0p1z;
        if (planeNormalDotAB === 0.0)
        {
            // The line segment is parallel to the plane
            return false;
        }
        const time = (-plane[3] - (nx * p0x + ny * p0y + nz * p0z)) / planeNormalDotAB;
        collisionTime[0] = time;
        if (time >= 0.0 && time <= 1.0)
        {
            collisionPoint[0] = p0x + p0p1x * time;
            collisionPoint[1] = p0y + p0p1y * time;
            collisionPoint[2] = p0z + p0p1z * time;
            return true;
        }
        return false;
    } // Collision.cpp:11

    /**
     * Normalizes a plane by the length of its (a,b,c) normal  // Plane_inline.h:112
     * @param {plane} out
     * @param {plane} p
     * @returns {plane}
     */
    static normalize(out, p)
    {
        const l = 1.0 / Math.sqrt(p[0] * p[0] + p[1] * p[1] + p[2] * p[2]);
        out[0] = p[0] * l;
        out[1] = p[1] * l;
        out[2] = p[2] * l;
        out[3] = p[3] * l;
        return out;
    }

    /**
     * Dot of the plane with a coordinate (includes d)  // Plane_inline.h:123
     * @param {plane} p
     * @param {Float32Array} v - vec3
     * @returns {Number}
     */
    static dotCoord(p, v)
    {
        return p[0] * v[0] + p[1] * v[1] + p[2] * v[2] + p[3];
    }

    /**
     * Dot of the plane normal with a vector (excludes d)  // Plane_inline.h:129
     * @param {plane} p
     * @param {Float32Array} v - vec3
     * @returns {Number}
     */
    static dotNormal(p, v)
    {
        return p[0] * v[0] + p[1] * v[1] + p[2] * v[2];
    }
}
