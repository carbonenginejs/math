import { binOf } from "./pool.js";

/** The pool's bin of six floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 6);

/**
 * Carbon AxisAlignedBox — literal port of math\include\AxisAlignedBox.h /
 * AxisAlignedBox_inline.h + src\AxisAlignedBox.cpp
 *
 * Storage: Float32Array(6) = [ minX, minY, minZ, maxX, maxY, maxZ ]
 * A default box is [ FLT_MAX,FLT_MAX,FLT_MAX, -FLT_MAX,-FLT_MAX,-FLT_MAX ] and is "not initialized".
 * Matrix arguments are 16-float arrays in Carbon row-major flat order
 * (element _rc at [(r-1)*4+(c-1)], translation at [12..14]).
 *
 * @typedef {Float32Array} axisAlignedBox
 */

export class AxisAlignedBox
{
    /**
     * Creates a box (Carbon default constructor: min FLT_MAX, max -FLT_MAX = uninitialized)  // AxisAlignedBox_inline.h:12
     * @returns {axisAlignedBox}
     */
    static create()
    {
        const out = new Float32Array(6);
        out[0] = FLT_MAX;
        out[1] = FLT_MAX;
        out[2] = FLT_MAX;
        out[3] = -FLT_MAX;
        out[4] = -FLT_MAX;
        out[5] = -FLT_MAX;
        return out;
    }

    /**
     * Takes a AxisAlignedBox from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The box, 6 floats.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float32Array(6);
    }

    /**
     * Hands a AxisAlignedBox from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The box; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /**
     * Creates a box from min and max vec3s (AxisAlignedBox(min, max))  // AxisAlignedBox_inline.h:18
     * @param {Float32Array} min - vec3
     * @param {Float32Array} max - vec3
     * @returns {axisAlignedBox}
     */
    static fromMinMax(min, max)
    {
        const out = new Float32Array(6);
        out[0] = min[0];
        out[1] = min[1];
        out[2] = min[2];
        out[3] = max[0];
        out[4] = max[1];
        out[5] = max[2];
        return out;
    }

    /**
     * Creates a box from six numbers. Ours: the allocating form of `set`, as gl-matrix's `fromValues`; Carbon builds
     * one with AxisAlignedBox( Vector3( ... ), Vector3( ... ) ) (AxisAlignedBox_inline.h:18). Replaces the runtime's
     * `box3.fromValues`.
     * @meta.cjs
     * @param {Number} minX
     * @param {Number} minY
     * @param {Number} minZ
     * @param {Number} maxX
     * @param {Number} maxY
     * @param {Number} maxZ
     * @returns {axisAlignedBox}
     */
    static fromValues(minX, minY, minZ, maxX, maxY, maxZ)
    {
        const out = new Float32Array(6);
        out[0] = minX;
        out[1] = minY;
        out[2] = minZ;
        out[3] = maxX;
        out[4] = maxY;
        out[5] = maxZ;
        return out;
    }

    /**
     * Creates a box copied from a box. Ours, as gl-matrix's `clone`; Carbon copy-constructs. Replaces the runtime's
     * `box3.clone`.
     * @meta.cjs
     * @param {axisAlignedBox} box
     * @returns {axisAlignedBox}
     */
    static clone(box)
    {
        const out = new Float32Array(6);
        out[0] = box[0];
        out[1] = box[1];
        out[2] = box[2];
        out[3] = box[3];
        out[4] = box[4];
        out[5] = box[5];
        return out;
    }

    /**
     * Copies a box into out. Ours, as gl-matrix's `copy`; Carbon assigns. Replaces the runtime's `box3.copy`.
     * @meta.cjs
     * @param {axisAlignedBox} out
     * @param {axisAlignedBox} box
     * @returns {axisAlignedBox} out
     */
    static copy(out, box)
    {
        out[0] = box[0];
        out[1] = box[1];
        out[2] = box[2];
        out[3] = box[3];
        out[4] = box[4];
        out[5] = box[5];
        return out;
    }

    /**
     * Sets a box from six numbers. Ours, as gl-matrix's `set`; Carbon assigns AxisAlignedBox( min, max ). Replaces the
     * runtime's `box3.set`.
     * @meta.cjs
     * @param {axisAlignedBox} out
     * @param {Number} minX
     * @param {Number} minY
     * @param {Number} minZ
     * @param {Number} maxX
     * @param {Number} maxY
     * @param {Number} maxZ
     * @returns {axisAlignedBox} out
     */
    static set(out, minX, minY, minZ, maxX, maxY, maxZ)
    {
        out[0] = minX;
        out[1] = minY;
        out[2] = minZ;
        out[3] = maxX;
        out[4] = maxY;
        out[5] = maxZ;
        return out;
    }

    /**
     * Sets a box from min and max vec3s. Ours: `fromMinMax` into an existing box, with no allocation. Replaces the
     * runtime's `box3.fromBounds`.
     * @meta.cjs
     * @param {axisAlignedBox} out
     * @param {Float32Array} min - vec3
     * @param {Float32Array} max - vec3
     * @returns {axisAlignedBox} out
     */
    static setMinMax(out, min, max)
    {
        out[0] = min[0];
        out[1] = min[1];
        out[2] = min[2];
        out[3] = max[0];
        out[4] = max[1];
        out[5] = max[2];
        return out;
    }

    /**
     * Sets a box to the default, uninitialized box (min FLT_MAX, max -FLT_MAX). Ours: Carbon assigns a
     * default-constructed AxisAlignedBox() (AxisAlignedBox_inline.h:12). Replaces the runtime's `box3.empty`.
     * @meta.cjs
     * @param {axisAlignedBox} out
     * @returns {axisAlignedBox} out
     */
    static empty(out)
    {
        out[0] = FLT_MAX;
        out[1] = FLT_MAX;
        out[2] = FLT_MAX;
        out[3] = -FLT_MAX;
        out[4] = -FLT_MAX;
        out[5] = -FLT_MAX;
        return out;
    }

    /**
     * Sets a box around a sphere given as a centre and a radius. Ours: Carbon's
     * AxisAlignedBox( Sphere( center, radius ) ) (AxisAlignedBox_inline.h:30, Sphere_inline.h:15) in one call, with
     * no temporary sphere. Replaces the runtime's `box3.fromPositionRadius`.
     * @meta.cjs
     * @param {axisAlignedBox} out
     * @param {Float32Array} center - vec3
     * @param {Number} radius
     * @returns {axisAlignedBox} out
     */
    static fromCenterRadius(out, center, radius)
    {
        const x = center[0], y = center[1], z = center[2];
        out[0] = x - radius;
        out[1] = y - radius;
        out[2] = z - radius;
        out[3] = x + radius;
        out[4] = y + radius;
        out[5] = z + radius;
        return out;
    }

    /**
     * Sets a box from a packed sphere Vector4 [x,y,z,w=radius] (AxisAlignedBox(const Vector4&))  // AxisAlignedBox_inline.h:24
     * @param {axisAlignedBox} out
     * @param {Float32Array} packedSphere - vec4
     * @returns {axisAlignedBox}
     */
    static fromVector4Sphere(out, packedSphere)
    {
        out[0] = packedSphere[0] - packedSphere[3];
        out[1] = packedSphere[1] - packedSphere[3];
        out[2] = packedSphere[2] - packedSphere[3];
        out[3] = packedSphere[0] + packedSphere[3];
        out[4] = packedSphere[1] + packedSphere[3];
        out[5] = packedSphere[2] + packedSphere[3];
        return out;
    }

    /**
     * Sets a box from a sphere (AxisAlignedBox(const Sphere&))  // AxisAlignedBox_inline.h:30
     * @param {axisAlignedBox} out
     * @param {Float32Array} s - sphere [cx,cy,cz,radius]
     * @returns {axisAlignedBox}
     */
    static fromSphere(out, s)
    {
        out[0] = s[0] - s[3];
        out[1] = s[1] - s[3];
        out[2] = s[2] - s[3];
        out[3] = s[0] + s[3];
        out[4] = s[1] + s[3];
        out[5] = s[2] + s[3];
        return out;
    }

    /**
     * Sets a box from an axis-aligned ellipsoid (AxisAlignedBox(const AxisAlignedEllipsoid&))  // AxisAlignedBox_inline.h:37
     * @param {axisAlignedBox} out
     * @param {Float32Array} e - axisAlignedEllipsoid [radiiX,radiiY,radiiZ,centerX,centerY,centerZ]
     * @returns {axisAlignedBox}
     */
    static fromEllipsoid(out, e)
    {
        out[0] = e[3] - e[0];
        out[1] = e[4] - e[1];
        out[2] = e[5] - e[2];
        out[3] = e[3] + e[0];
        out[4] = e[4] + e[1];
        out[5] = e[5] + e[2];
        return out;
    }

    /**
     * True when the box differs from the default (uninitialized) box  // AxisAlignedBox_inline.h:43
     * @param {axisAlignedBox} box
     * @returns {Boolean}
     */
    static isInitialized(box)
    {
        return box[0] !== FLT_MAX || box[1] !== FLT_MAX || box[2] !== FLT_MAX ||
            box[3] !== -FLT_MAX || box[4] !== -FLT_MAX || box[5] !== -FLT_MAX;
    }

    /**
     * Exact equality (operator ==)  // AxisAlignedBox_inline.h:53
     * @param {axisAlignedBox} a
     * @param {axisAlignedBox} b
     * @returns {Boolean}
     */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] &&
            a[3] === b[3] && a[4] === b[4] && a[5] === b[5];
    }

    

    /**
     * Writes the box size (max - min) into a vec3  // AxisAlignedBox_inline.h:63
     * @param {Float32Array} outVec3
     * @param {axisAlignedBox} box
     * @returns {Float32Array}
     */
    static getSize(outVec3, box)
    {
        outVec3[0] = box[3] - box[0];
        outVec3[1] = box[4] - box[1];
        outVec3[2] = box[5] - box[2];
        return outVec3;
    }

    /**
     * Writes the box center into a vec3  // AxisAlignedBox_inline.h:68
     * @param {Float32Array} outVec3
     * @param {axisAlignedBox} box
     * @returns {Float32Array}
     */
    static getCenter(outVec3, box)
    {
        outVec3[0] = (box[0] + box[3]) * 0.5;
        outVec3[1] = (box[1] + box[4]) * 0.5;
        outVec3[2] = (box[2] + box[5]) * 0.5;
        return outVec3;
    }

    /**
     * Writes the box's min corner into a vec3. Ours: Carbon reads the public member m_min (AxisAlignedBox.h).
     * Replaces the runtime's `box3.getMin`.
     * @meta.cjs
     * @param {Float32Array} outVec3
     * @param {axisAlignedBox} box
     * @returns {Float32Array} outVec3
     */
    static getMin(outVec3, box)
    {
        outVec3[0] = box[0];
        outVec3[1] = box[1];
        outVec3[2] = box[2];
        return outVec3;
    }

    /**
     * Writes the box's max corner into a vec3. Ours: Carbon reads the public member m_max (AxisAlignedBox.h).
     * Replaces the runtime's `box3.getMax`.
     * @meta.cjs
     * @param {Float32Array} outVec3
     * @param {axisAlignedBox} box
     * @returns {Float32Array} outVec3
     */
    static getMax(outVec3, box)
    {
        outVec3[0] = box[3];
        outVec3[1] = box[4];
        outVec3[2] = box[5];
        return outVec3;
    }

    /**
     * Half the length of the box's diagonal: the radius Carbon's Sphere( const AxisAlignedBox& ) takes
     * (Sphere_inline.h:27-31), as a float. Ours: the radius alone, without building the sphere. Like Carbon's
     * constructor it does not test for an uninitialized box, which the runtime's `box3.radius` it replaces gave 0.
     * @meta.cjs
     * @param {axisAlignedBox} box
     * @returns {Number}
     */
    static radius(box)
    {
        const dx = box[3] - box[0],
            dy = box[4] - box[1],
            dz = box[5] - box[2];
        return Math.fround(Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.5);
    }

    /**
     * Modelled on: ClosestPointToBoundingBox (trinity/trinity/Utilities/BoundingBox.cpp:748-751)
     * Writes the point of the box nearest to a point: Minimize( Maximize( point, min ), max ), which
     * `boundingBox.closestPoint` ports for a min/max pair; this is the same selection on a box. Replaces the
     * runtime's `box3.getClampedPoint`, without its test for an empty box.
     * @param {Float32Array} outVec3 - may alias point
     * @param {axisAlignedBox} box
     * @param {Float32Array} point - vec3
     * @returns {Float32Array} outVec3
     */
    static closestPoint(outVec3, box, point)
    {
        outVec3[0] = minValue(maxValue(point[0], box[0]), box[3]);
        outVec3[1] = minValue(maxValue(point[1], box[1]), box[4]);
        outVec3[2] = minValue(maxValue(point[2], box[2]), box[5]);
        return outVec3;
    }

    /**
     * Carbon: AxisAlignedBox::IncludePoint (math/include/AxisAlignedBox_inline.h:73-77)
     * Grows the box in place to include a point (mutates box, as Carbon mutates the receiver)  // AxisAlignedBox_inline.h:73
     * @param {axisAlignedBox} box
     * @param {Float32Array} pos - vec3
     * @returns {axisAlignedBox}
     */
    static includePoint(box, pos)
    {
        box[0] = minValue(box[0], pos[0]);
        box[1] = minValue(box[1], pos[1]);
        box[2] = minValue(box[2], pos[2]);
        box[3] = maxValue(box[3], pos[0]);
        box[4] = maxValue(box[4], pos[1]);
        box[5] = maxValue(box[5], pos[2]);
        return box;
    }

    /**
     * Carbon: AxisAlignedBox::IncludeBox (math/include/AxisAlignedBox_inline.h:79-83)
     * Grows the box in place to include another box (mutates box)  // AxisAlignedBox_inline.h:79
     * @param {axisAlignedBox} box
     * @param {axisAlignedBox} other
     * @returns {axisAlignedBox}
     */
    static includeBox(box, other)
    {
        box[0] = minValue(box[0], other[0]);
        box[1] = minValue(box[1], other[1]);
        box[2] = minValue(box[2], other[2]);
        box[3] = maxValue(box[3], other[0]);
        box[4] = maxValue(box[4], other[1]);
        box[5] = maxValue(box[5], other[2]);
        // IncludePoint(other.m_max)
        box[0] = minValue(box[0], other[3]);
        box[1] = minValue(box[1], other[4]);
        box[2] = minValue(box[2], other[5]);
        box[3] = maxValue(box[3], other[3]);
        box[4] = maxValue(box[4], other[4]);
        box[5] = maxValue(box[5], other[5]);
        return box;
    }

    /**
     * Grows the box in place to include a sphere (mutates box)  // AxisAlignedBox_inline.h:85
     * @param {axisAlignedBox} box
     * @param {Float32Array} s - sphere [cx,cy,cz,radius]
     * @returns {axisAlignedBox}
     */
    static includeSphere(box, s)
    {
        return AxisAlignedBox.includeBox(box, AxisAlignedBox.fromSphere(scratchBox, s));
    }

    /**
     * True when a point is inside the box (inclusive bounds)  // AxisAlignedBox_inline.h:105
     * @param {axisAlignedBox} box
     * @param {Float32Array} pos - vec3
     * @returns {Boolean}
     */
    static isPointInside(box, pos)
    {
        if (box[0] > pos[0] || box[3] < pos[0])
        {
            return false;
        }
        if (box[1] > pos[1] || box[4] < pos[1])
        {
            return false;
        }
        if (box[2] > pos[2] || box[5] < pos[2])
        {
            return false;
        }
        return true;
    }

    /**
     * Carbon: AxisAlignedBox::Intersects (math/include/AxisAlignedBox_inline.h:122-126)
     * Box-box intersection test. Boxes that touch intersect; an uninitialized box intersects nothing.
     * Fix (AxisAlignedBox_inline.h:122-126; Carbon known defect CE-478): Carbon's comparisons are inverted,
     * `m_max > other.m_min` and `m_min < other.m_max` where it means `<` and `>`, so overlapping boxes report
     * false and Intersection() (inline.h:184), which consumes this, returns an empty box for them. We test that
     * neither box lies wholly past the other on any axis, as IntersectAxisAlignedBoxAxisAlignedBox does
     * (trinity/trinity/Utilities/BoundingBox.cpp:268-280).
     * @param {axisAlignedBox} a
     * @param {axisAlignedBox} b
     * @returns {Boolean} True when the boxes overlap or touch.
     */
    static intersectsBox(a, b)
    {
        return !(a[3] < b[0] || a[4] < b[1] || a[5] < b[2] ||
            a[0] > b[3] || a[1] > b[4] || a[2] > b[5]);
    }

    /**
     * Offsets the box in place by a vector (mutates box)  // AxisAlignedBox_inline.h:128
     * @param {axisAlignedBox} box
     * @param {Float32Array} by - vec3
     * @returns {axisAlignedBox}
     */
    static offset(box, by)
    {
        box[0] += by[0];
        box[1] += by[1];
        box[2] += by[2];
        box[3] += by[0];
        box[4] += by[1];
        box[5] += by[2];
        return box;
    }

    /**
     * Grows the box in place by a vector on each side; no-op when uninitialized (mutates box)  // AxisAlignedBox_inline.h:134
     * @param {axisAlignedBox} box
     * @param {Float32Array} by - vec3
     * @returns {axisAlignedBox}
     */
    static growVector(box, by)
    {
        if (!AxisAlignedBox.isInitialized(box))
        {
            return box;
        }
        box[0] -= by[0];
        box[1] -= by[1];
        box[2] -= by[2];
        box[3] += by[0];
        box[4] += by[1];
        box[5] += by[2];
        return box;
    }

    /**
     * Grows the box in place by a scalar on each side; no-op when uninitialized (mutates box)  // AxisAlignedBox_inline.h:144
     * @param {axisAlignedBox} box
     * @param {Number} by
     * @returns {axisAlignedBox}
     */
    static growScalar(box, by)
    {
        if (!AxisAlignedBox.isInitialized(box))
        {
            return box;
        }
        box[0] -= by;
        box[1] -= by;
        box[2] -= by;
        box[3] += by;
        box[4] += by;
        box[5] += by;
        return box;
    }

    /**
     * Scales min and max in place by a scalar; no-op when uninitialized (mutates box)  // AxisAlignedBox_inline.h:154
     * @param {axisAlignedBox} box
     * @param {Number} scale
     * @returns {axisAlignedBox}
     */
    static scale(box, scale)
    {
        if (!AxisAlignedBox.isInitialized(box))
        {
            return box;
        }
        box[0] *= scale;
        box[1] *= scale;
        box[2] *= scale;
        box[3] *= scale;
        box[4] *= scale;
        box[5] *= scale;
        return box;
    }

    /**
     * Writes the 8 box corners in Carbon's EnumerateVertices order into a flat Float32Array(24)  // AxisAlignedBox_inline.h:164
     * Order: (min,min,min) (min,min,max) (min,max,min) (min,max,max)
     *        (max,min,min) (max,min,max) (max,max,min) (max,max,max)
     * @param {Float32Array} outFlat24
     * @param {axisAlignedBox} box
     * @returns {Float32Array}
     */
    static getVertices(outFlat24, box)
    {
        let o = 0;
        for (let ix = 0; ix < 2; ++ix)
        {
            for (let iy = 0; iy < 2; ++iy)
            {
                for (let iz = 0; iz < 2; ++iz)
                {
                    outFlat24[o++] = box[ix * 3];
                    outFlat24[o++] = box[1 + iy * 3];
                    outFlat24[o++] = box[2 + iz * 3];
                }
            }
        }
        return outFlat24;
    }

    /**
     * Transforms the box by a matrix and re-bounds the 8 transformed corners  // AxisAlignedBox.cpp:9
     * (also covers the free function Transform(aabb, m) at AxisAlignedBox_inline.h:177)
     * No-op copy when uninitialized. `out` may alias `box`.
     * @param {axisAlignedBox} out
     * @param {axisAlignedBox} box
     * @param {Float32Array} m - 16-float Carbon row-major matrix
     * @returns {axisAlignedBox}
     */
    static transform(out, box, m)
    {
        if (!AxisAlignedBox.isInitialized(box))
        {
            if (out !== box)
            {
                for (let i = 0; i < 6; ++i) out[i] = box[i];
            }
            return out;
        }
        let minX = FLT_MAX, minY = FLT_MAX, minZ = FLT_MAX;
        let maxX = -FLT_MAX, maxY = -FLT_MAX, maxZ = -FLT_MAX;

        const corners = AxisAlignedBox.getVertices(scratchCorners, box);
        for (let i = 0; i < 8; ++i)
        {
            const pos = transformCoord(scratchPos, corners[i * 3], corners[i * 3 + 1], corners[i * 3 + 2], m);
            if (pos[0] < minX) minX = pos[0];
            if (pos[0] > maxX) maxX = pos[0];
            if (pos[1] < minY) minY = pos[1];
            if (pos[1] > maxY) maxY = pos[1];
            if (pos[2] < minZ) minZ = pos[2];
            if (pos[2] > maxZ) maxZ = pos[2];
        }
        out[0] = minX;
        out[1] = minY;
        out[2] = minZ;
        out[3] = maxX;
        out[4] = maxY;
        out[5] = maxZ;
        return out;
    }

    /**
     * Carbon: AxisAlignedBox::Intersects (math/src/AxisAlignedBox.cpp:36-61)
     * Box-ray intersection (slab test); writes the entry point to outIntersection and returns hit  // AxisAlignedBox.cpp:36
     * Ported literally: uninitialized box returns false without writing outIntersection;
     * a degenerate point box writes m_min and compares the normalized direction with
     * Carbon's `< 1e10` threshold.
     * Fix (AxisAlignedBox.cpp:49-51, :60; Carbon known defect CE-479): Carbon scales the slabs by the scalar
     * 1/Length(direction), so t0 and t1 are distances along the axes, not ray parameters, and an axis-parallel ray
     * through the box reports false; and it returns `minT < maxT` alone, so a box wholly behind the ray's origin
     * reports a hit. We scale each axis by its own inverse direction component, as IntersectAxisAlignedBoxRay does
     * (trinity/trinity/Utilities/BoundingBox.cpp:307-310), and also require maxT >= 0, as the BVH's slab test does
     * (trinity/trinity/Utilities/BVH.cpp:190).
     * The entry point is still origin + minT * direction, so it is behind the origin when the ray starts inside
     * the box, and it is written on a miss too. `Ray.intersectBox` is the exact test with a hit record.
     * @param {Float32Array} outIntersection - vec3
     * @param {axisAlignedBox} box
     * @param {Float32Array} ray - [originX,originY,originZ,directionX,directionY,directionZ]
     * @returns {Boolean}
     */
    static intersectsRay(outIntersection, box, ray)
    {
        if (!AxisAlignedBox.isInitialized(box))
        {
            return false;
        }
        if (box[0] === box[3] && box[1] === box[4] && box[2] === box[5])
        {
            // we are actually dealing with a point but not a box
            outIntersection[0] = box[0];
            outIntersection[1] = box[1];
            outIntersection[2] = box[2];
            const n = normalize3(scratchPos, box[0] - ray[0], box[1] - ray[1], box[2] - ray[2]);
            const dx = n[0] - ray[3],
                dy = n[1] - ray[4],
                dz = n[2] - ray[5];
            return dx * dx + dy * dy + dz * dz < 1e10;
        }

        const rdx = 1.0 / ray[3],
            rdy = 1.0 / ray[4],
            rdz = 1.0 / ray[5];
        const t0x = (box[0] - ray[0]) * rdx,
            t0y = (box[1] - ray[1]) * rdy,
            t0z = (box[2] - ray[2]) * rdz;
        const t1x = (box[3] - ray[0]) * rdx,
            t1y = (box[4] - ray[1]) * rdy,
            t1z = (box[5] - ray[2]) * rdz;

        const sx = minValue(t0x, t1x),
            sy = minValue(t0y, t1y),
            sz = minValue(t0z, t1z);
        const bx = maxValue(t0x, t1x),
            by = maxValue(t0y, t1y),
            bz = maxValue(t0z, t1z);

        const minT = maxValue(sx, maxValue(sy, sz));
        const maxT = minValue(bx, minValue(by, bz));

        outIntersection[0] = ray[0] + minT * ray[3];
        outIntersection[1] = ray[1] + minT * ray[4];
        outIntersection[2] = ray[2] + minT * ray[5];
        return minT < maxT && maxT >= 0;
    }

    /**
     * Carbon: Intersection (math/include/AxisAlignedBox_inline.h:184-200)
     * Intersection of two boxes; returns the default (uninitialized) box when intersectsBox says no  // AxisAlignedBox_inline.h:184
     * It consumes intersectsBox, so it carries that function's fix (Carbon known defect CE-478): overlapping boxes
     * give their overlap, where Carbon gives the default box.
     * @param {axisAlignedBox} out
     * @param {axisAlignedBox} a
     * @param {axisAlignedBox} b
     * @returns {axisAlignedBox}
     */
    static intersection(out, a, b)
    {
        if (!AxisAlignedBox.intersectsBox(a, b))
        {
            out[0] = FLT_MAX;
            out[1] = FLT_MAX;
            out[2] = FLT_MAX;
            out[3] = -FLT_MAX;
            out[4] = -FLT_MAX;
            out[5] = -FLT_MAX;
            return out;
        }
        const minX = maxValue(a[0], b[0]),
            minY = maxValue(a[1], b[1]),
            minZ = maxValue(a[2], b[2]);
        const maxX = minValue(a[3], b[3]),
            maxY = minValue(a[4], b[4]),
            maxZ = minValue(a[5], b[5]);
        out[0] = minX;
        out[1] = minY;
        out[2] = minZ;
        out[3] = maxX;
        out[4] = maxY;
        out[5] = maxZ;
        return out;
    }
}

const FLT_MAX = 3.4028234663852886e38;

const scratchBox = new Float32Array(6);

// TransformCoord(v, m) — Carbon row-vector v' = v * M with w-normalization  // Matrix_inline.h:560
function transformCoord(outX3, v0, v1, v2, m)
{
    const norm = m[3] * v0 + m[7] * v1 + m[11] * v2 + m[15];
    if (norm !== 0)
    {
        outX3[0] = (v0 * m[0] + v1 * m[4] + v2 * m[8] + m[12]) / norm;
        outX3[1] = (v0 * m[1] + v1 * m[5] + v2 * m[9] + m[13]) / norm;
        outX3[2] = (v0 * m[2] + v1 * m[6] + v2 * m[10] + m[14]) / norm;
    }
    else
    {
        outX3[0] = 0;
        outX3[1] = 0;
        outX3[2] = 0;
    }
    return outX3;
}

const scratchCorners = new Float32Array(24);

const scratchPos = new Float32Array(3);

/**
 * Carbon: Normalize (math/include/Vector3_inline.h:181-192)
 * Applies the fast overflow guard with native maximum selection.
 * @param {Float32Array} outX3 Receiving vector.
 * @param {number} x X component.
 * @param {number} y Y component.
 * @param {number} z Z component.
 * @returns {Float32Array} outX3
 */
function normalize3(outX3, x, y, z)
{
    const max = maxValue(maxValue(Math.abs(x), Math.abs(y)), Math.abs(z));
    const inv = 1 / (max ? max : 1);
    const mx = x * inv, my = y * inv, mz = z * inv;
    let length = Math.sqrt(mx * mx + my * my + mz * mz);
    if (length)
    {
        length = 1 / length;
    }
    outX3[0] = mx * length;
    outX3[1] = my * length;
    outX3[2] = mz * length;
    return outX3;
}

/**
 * Carbon: std::max selection (math/src/AxisAlignedBox.cpp:53-57)
 * Retains the first operand on equality or an unordered comparison.
 * @param {number} a First value.
 * @param {number} b Second value.
 * @returns {number} Selected value.
 */
function maxValue(a, b)
{
    return a < b ? b : a;
}

/**
 * Carbon: std::min selection (math/src/AxisAlignedBox.cpp:53-57)
 * Retains the first operand on equality or an unordered comparison.
 * @param {number} a First value.
 * @param {number} b Second value.
 * @returns {number} Selected value.
 */
function minValue(a, b)
{
    return a > b ? b : a;
}
