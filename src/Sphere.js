import { binOf } from "./pool.js";

/** The pool's bin of four floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 4);

/**
 * Carbon Sphere — literal port of math\include\Sphere.h / Sphere_inline.h + src\Sphere.cpp
 *
 * Storage: Float32Array(4) = [ centerX, centerY, centerZ, radius ]
 * A default sphere has radius -1 and is "not initialized" (Carbon's sentinel).
 * Matrix arguments are 16-float arrays in Carbon row-major flat order
 * (element _rc at [(r-1)*4+(c-1)], translation at [12..14]).
 *
 * @typedef {Float32Array} sphere
 */

export class Sphere
{
    /**
     * Creates a sphere (Carbon default constructor: center 0, radius -1 = uninitialized)  // Sphere_inline.h:9
     * @returns {sphere}
     */
    static create()
    {
        const out = new Float32Array(4);
        out[3] = -1;
        return out;
    }

    /**
     * Takes a Sphere from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The sphere, 4 floats.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float32Array(4);
    }

    /**
     * Hands a Sphere from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The sphere; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /**
     * Creates a sphere from center components and radius  // Sphere_inline.h:15
     * @param {Number} cx
     * @param {Number} cy
     * @param {Number} cz
     * @param {Number} radius
     * @returns {sphere}
     */
    static fromValues(cx, cy, cz, radius)
    {
        const out = new Float32Array(4);
        out[0] = cx;
        out[1] = cy;
        out[2] = cz;
        out[3] = radius;
        return out;
    }

    /**
     * Creates a sphere copied from a sphere. Ours, as gl-matrix's `clone`; Carbon copy-constructs. Replaces the
     * runtime's `sph3.clone`.
     * @meta.cjs
     * @param {sphere} s
     * @returns {sphere}
     */
    static clone(s)
    {
        const out = new Float32Array(4);
        out[0] = s[0];
        out[1] = s[1];
        out[2] = s[2];
        out[3] = s[3];
        return out;
    }

    /**
     * Copies a sphere into out. Ours, as gl-matrix's `copy`; Carbon assigns. Replaces the runtime's `sph3.copy`.
     * @meta.cjs
     * @param {sphere} out
     * @param {sphere} s
     * @returns {sphere} out
     */
    static copy(out, s)
    {
        out[0] = s[0];
        out[1] = s[1];
        out[2] = s[2];
        out[3] = s[3];
        return out;
    }

    /**
     * Sets a sphere from centre components and a radius. Ours, as gl-matrix's `set`: `fromValues` into an existing
     * sphere. Replaces the runtime's `sph3.set`.
     * @meta.cjs
     * @param {sphere} out
     * @param {Number} cx
     * @param {Number} cy
     * @param {Number} cz
     * @param {Number} radius
     * @returns {sphere} out
     */
    static set(out, cx, cy, cz, radius)
    {
        out[0] = cx;
        out[1] = cy;
        out[2] = cz;
        out[3] = radius;
        return out;
    }

    /**
     * Sets a sphere to the default, uninitialized sphere (centre 0, radius -1). Ours: Carbon assigns a
     * default-constructed Sphere() (Sphere_inline.h:9). Replaces the runtime's `sph3.empty`.
     * @meta.cjs
     * @param {sphere} out
     * @returns {sphere} out
     */
    static empty(out)
    {
        out[0] = 0;
        out[1] = 0;
        out[2] = 0;
        out[3] = -1;
        return out;
    }

    /**
     * Sets a sphere from a centre vec3 and a radius. Ours: Carbon's Sphere( center, radius ) (Sphere_inline.h:15)
     * into an existing sphere, where `fromValues` makes a new one from loose numbers. Replaces the runtime's
     * `sph3.fromPositionRadius`.
     * @meta.cjs
     * @param {sphere} out
     * @param {Float32Array} center - vec3
     * @param {Number} radius
     * @returns {sphere} out
     */
    static fromCenterRadius(out, center, radius)
    {
        out[0] = center[0];
        out[1] = center[1];
        out[2] = center[2];
        out[3] = radius;
        return out;
    }

    /**
     * Writes the sphere's centre into a vec3. Ours: Carbon reads the public member `center` (Sphere.h). With `radius`
     * it replaces the runtime's `sph3.extract`.
     * @meta.cjs
     * @param {Float32Array} outVec3
     * @param {sphere} s
     * @returns {Float32Array} outVec3
     */
    static getCenter(outVec3, s)
    {
        outVec3[0] = s[0];
        outVec3[1] = s[1];
        outVec3[2] = s[2];
        return outVec3;
    }

    /**
     * The sphere's radius. Ours: Carbon reads the public member `radius` (Sphere.h). Replaces the runtime's
     * `sph3.radius`.
     * @meta.cjs
     * @param {sphere} s
     * @returns {Number}
     */
    static radius(s)
    {
        return s[3];
    }

    /**
     * Sets a sphere from a packed Vector4 [x,y,z,w=radius] (Sphere(const Vector4&))  // Sphere_inline.h:21
     * @param {sphere} out
     * @param {Float32Array} packedSphere - vec4
     * @returns {sphere}
     */
    static fromVector4(out, packedSphere)
    {
        out[0] = packedSphere[0];
        out[1] = packedSphere[1];
        out[2] = packedSphere[2];
        out[3] = packedSphere[3];
        return out;
    }

    /**
     * Sets a sphere from an axis-aligned box (Sphere(const AxisAlignedBox&))  // Sphere_inline.h:27
     * @param {sphere} out
     * @param {Float32Array} box - axisAlignedBox [minX,minY,minZ,maxX,maxY,maxZ]
     * @returns {sphere}
     */
    static fromBox(out, box)
    {
        const dx = box[3] - box[0],
            dy = box[4] - box[1],
            dz = box[5] - box[2];
        out[0] = (box[0] + box[3]) * 0.5;
        out[1] = (box[1] + box[4]) * 0.5;
        out[2] = (box[2] + box[5]) * 0.5;
        out[3] = Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.5;
        return out;
    }

    /**
     * Sets a sphere from a box transformed by a matrix (Sphere(const AxisAlignedBox&, const Matrix&))  // Sphere.cpp:10
     * Note Carbon transforms only min and max (not all 8 corners) — kept literally.
     * @param {sphere} out
     * @param {Float32Array} box - axisAlignedBox [minX,minY,minZ,maxX,maxY,maxZ]
     * @param {Float32Array} m - 16-float Carbon row-major matrix
     * @returns {sphere}
     */
    static fromBoxTransformed(out, box, m)
    {
        const min = transformCoord(scratchA, box[0], box[1], box[2], m);
        const max = transformCoord(scratchB, box[3], box[4], box[5], m);
        const dx = max[0] - min[0],
            dy = max[1] - min[1],
            dz = max[2] - min[2];
        out[0] = (min[0] + max[0]) * 0.5;
        out[1] = (min[1] + max[1]) * 0.5;
        out[2] = (min[2] + max[2]) * 0.5;
        out[3] = Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.5;
        return out;
    }

    /**
     * True when the sphere has been given content (radius >= 0)  // Sphere_inline.h:33
     * @param {sphere} s
     * @returns {Boolean}
     */
    static isInitialized(s)
    {
        return s[3] >= 0;
    }

    /**
     * Exact equality (operator ==)  // Sphere_inline.h:43
     * @param {sphere} a
     * @param {sphere} b
     * @returns {Boolean}
     */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
    }

    

    /**
     * Grows the sphere in place to include a point (mutates s, as Carbon mutates the receiver)  // Sphere_inline.h:53
     * @param {sphere} s
     * @param {Float32Array} pos - vec3
     * @returns {sphere}
     */
    static includePoint(s, pos)
    {
        if (!Sphere.isInitialized(s))
        {
            s[0] = pos[0];
            s[1] = pos[1];
            s[2] = pos[2];
            s[3] = 0;
            return s;
        }
        if (Sphere.isPointInside(s, pos))
        {
            return s;
        }
        const dx = pos[0] - s[0],
            dy = pos[1] - s[1],
            dz = pos[2] - s[2];
        const deltaLen = Math.sqrt(dx * dx + dy * dy + dz * dz);

        const t = 0.5 * (1.0 - s[3] / deltaLen);
        s[0] += t * dx;
        s[1] += t * dy;
        s[2] += t * dz;
        s[3] = 0.5 * (s[3] + deltaLen);
        return s;
    }

    /**
     * Grows the sphere in place to include another sphere (mutates s)  // Sphere_inline.h:72
     * Fix (Sphere_inline.h:83-87; Carbon known defect CE-385): Carbon returns without change when either sphere lies
     * inside the other, so a sphere inside the added one stays the smaller sphere; ours takes the added sphere, which
     * holds both.
     * @param {sphere} s
     * @param {sphere} other
     * @returns {sphere}
     */
    static includeSphere(s, other)
    {
        if (!Sphere.isInitialized(other))
        {
            return s;
        }
        if (!Sphere.isInitialized(s))
        {
            s[0] = other[0];
            s[1] = other[1];
            s[2] = other[2];
            s[3] = other[3];
            return s;
        }
        // do not update if is inside
        if (Sphere.isSphereInside(s, other))
        {
            return s;
        }
        // Fix (Sphere_inline.h:83-87; Carbon known defect CE-385): Carbon returns here too, keeping the smaller sphere.
        if (Sphere.isSphereInside(other, s))
        {
            s[0] = other[0];
            s[1] = other[1];
            s[2] = other[2];
            s[3] = other[3];
            return s;
        }

        // extend sphere
        const dx = other[0] - s[0],
            dy = other[1] - s[1],
            dz = other[2] - s[2];
        const deltaLen = Math.sqrt(dx * dx + dy * dy + dz * dz);

        const t = 0.5 * (1.0 + (other[3] - s[3]) / deltaLen);
        s[0] += t * dx;
        s[1] += t * dy;
        s[2] += t * dz;
        s[3] = 0.5 * (s[3] + other[3] + deltaLen);
        return s;
    }

    /**
     * True when a point is inside the sphere (Carbon radiusEpsilon 1e-4 on the squared compare)  // Sphere_inline.h:107
     * @param {sphere} s
     * @param {Float32Array} pos - vec3
     * @returns {Boolean}
     */
    static isPointInside(s, pos)
    {
        if (!Sphere.isInitialized(s))
        {
            return false;
        }
        const radiusEpsilon = 1e-4;
        const dx = pos[0] - s[0],
            dy = pos[1] - s[1],
            dz = pos[2] - s[2];
        return dx * dx + dy * dy + dz * dz <= s[3] * s[3] + radiusEpsilon;
    }

    /**
     * True when another sphere is entirely inside this one  // Sphere_inline.h:119
     * @param {sphere} s
     * @param {sphere} other
     * @returns {Boolean}
     */
    static isSphereInside(s, other)
    {
        if (!Sphere.isInitialized(s) || !Sphere.isInitialized(other))
        {
            return false;
        }
        // pre-check radiuses
        if (s[3] < other[3])
        {
            return false;
        }
        const dx = other[0] - s[0],
            dy = other[1] - s[1],
            dz = other[2] - s[2];
        return dx * dx + dy * dy + dz * dz <= (s[3] - other[3]) * (s[3] - other[3]);
    }

    /**
     * True when two spheres overlap: the squared distance between the centres is less than the squared sum of the
     * radii. The comparison is strict, as the donor's, so spheres that only touch do not overlap.
     * Modelled on: EveChildMesh::IsCastingShadow (trinity/trinity/Eve/SpaceObject/Children/EveChildMesh.cpp:344-357),
     * which tests its bounding sphere against a position and radius inline.
     * @param {sphere} a
     * @param {sphere} b
     * @returns {Boolean}
     */
    static intersectsSphere(a, b)
    {
        const dx = a[0] - b[0],
            dy = a[1] - b[1],
            dz = a[2] - b[2];
        const radius = a[3] + b[3];
        return dx * dx + dy * dy + dz * dz - radius * radius < 0;
    }

    /**
     * Carbon: Sphere::Transform (math/src/Sphere.cpp:19-33)
     * Transforms a sphere by a matrix; radius scales by the largest basis-row scale  // Sphere.cpp:19
     * @param {sphere} out - may alias s
     * @param {sphere} s
     * @param {Float32Array} m - 16-float Carbon row-major matrix
     * @returns {sphere}
     */
    static transform(out, s, m)
    {
        if (!Sphere.isInitialized(s))
        {
            if (out !== s)
            {
                out[0] = s[0];
                out[1] = s[1];
                out[2] = s[2];
                out[3] = s[3];
            }
            return out;
        }
        // translate center
        const c = transformCoord(scratchA, s[0], s[1], s[2], m);
        // scale with highest scale factor (GetX/GetY/GetZ basis rows)
        const scaleX = m[0] * m[0] + m[1] * m[1] + m[2] * m[2];
        const scaleY = m[4] * m[4] + m[5] * m[5] + m[6] * m[6];
        const scaleZ = m[8] * m[8] + m[9] * m[9] + m[10] * m[10];
        const scale = Math.sqrt(maxValue(scaleX, maxValue(scaleY, scaleZ)));
        out[0] = c[0];
        out[1] = c[1];
        out[2] = c[2];
        out[3] = s[3] * scale;
        return out;
    }
}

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

const scratchA = new Float32Array(3);

const scratchB = new Float32Array(3);

/**
 * Carbon: std::max selection (math/src/Sphere.cpp:31)
 * Retains the first operand on equality or an unordered comparison.
 * @param {number} a First value.
 * @param {number} b Second value.
 * @returns {number} Selected value.
 */
function maxValue(a, b)
{
    return a < b ? b : a;
}
