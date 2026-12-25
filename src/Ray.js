import { Matrix } from "./Matrix.js";
import { Vector3 } from "./Vector3.js";
import { allocView, freeView } from "./pool.js";

/**
 * Carbon Ray — literal port of math\include\Ray.h / Ray_inline.h
 *
 * Storage: Float32Array(6) = [ originX, originY, originZ, directionX, directionY, directionZ ]
 * Carbon's Ray is a plain aggregate (origin, direction) with no methods beyond construction.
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
        const { mat4_0, mat4_1, vec3_0 } = scratch;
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
    src: new Float64Array(16)
};
