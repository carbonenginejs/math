// Carbon Vector3, ported literally from math
// (Vector3.h / Vector3_inline.h / src\Vector3.cpp).
// Storage is a plain Float32Array [x, y, z]. Scalar locals that Carbon holds in a
// `float` retain selected Math.fround boundaries; other intermediates use doubles.
// Float32Array stores alone do not establish native float arithmetic parity.
// Deliberate drops: XMVECTOR interop (Vector3_inline.h:21,:27) has no JS analogue;
// operator[] (:33,:39) is native indexing; compound assignment operators are covered
// by passing `out === a`; operator!= (:139) is !exactEquals; the free
// `float * Vector3` (:157) is `scale`.

import * as scalar from "./scalar.js";
import { allocView, freeView } from "./pool.js";
import { GAMMA_DECODE, GAMMA_ENCODE } from "./scalar.js";

/**
 * Carbon Vector3
 * @typedef {Float32Array} vector3
 */
export class Vector3
{
    /** Creates a zeroed vector3 */
    static create()
    {
        return new Float32Array(3);
    } // Vector3_inline.h:5

    /**
     * Takes a Vector3 from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The vector, 3 floats.
     */
    static alloc()
    {
        return allocView(Float32Array, 3);
    }

    /**
     * Hands a Vector3 from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The vector; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        freeView(a);
    }

    /**
     * Hands several Vector3s from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array[]} vectors The vectors; the caller no longer uses them.
     * @returns {void}
     */
    static unallocMany(vectors)
    {
        for (let i = 0; i < vectors.length; i++) freeView(vectors[i]);
    }

    /** Creates a vector3 from values */
    static fromValues(x, y, z)
    {
        const out = new Float32Array(3);
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    } // Vector3_inline.h:13

    /** Copies a vector3 */
    static copy(out, a)
    {
        out[0] = a[0];
        out[1] = a[1];
        out[2] = a[2];
        return out;
    } // Vector3_inline.h:91
    /**
     * Clones a vector3: a new one holding its values, as Carbon copies the value type.
     * @meta.cjs
     * @param {vector3} a
     * @returns {vector3}
     */
    static clone(a)
    {
        return new Float32Array(a);
    } // Vector3.h:9 (implicit copy)

    /**
     * Ours: gl-matrix's `vec3.set`, for consumers: sets a vector3 from values.
     * @meta.cjs
     * @param {vector3} out
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {vector3} out
     */
    static set(out, x, y, z)
    {
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    }

    /** Adds two vector3s component-wise */
    static add(out, a, b)
    {
        out[0] = a[0] + b[0];
        out[1] = a[1] + b[1];
        out[2] = a[2] + b[2];
        return out;
    } // Vector3_inline.h:103

    /** Subtracts vector3 b from vector3 a component-wise */
    static subtract(out, a, b)
    {
        out[0] = a[0] - b[0];
        out[1] = a[1] - b[1];
        out[2] = a[2] - b[2];
        return out;
    } // Vector3_inline.h:109

    /** Multiplies two vector3s component-wise */
    static multiply(out, a, b)
    {
        out[0] = a[0] * b[0];
        out[1] = a[1] * b[1];
        out[2] = a[2] * b[2];
        return out;
    } // Vector3_inline.h:115

    /** Scales a vector3 by a scalar */
    static scale(out, a, f)
    {
        const s = f32(f);
        out[0] = a[0] * s;
        out[1] = a[1] * s;
        out[2] = a[2] * s;
        return out;
    } // Vector3_inline.h:121

    /** Divides a vector3 by a scalar (Carbon multiplies by the float reciprocal) */
    static divideScalar(out, a, f)
    {
        const fDiv = f32(1 / f32(f));
        out[0] = a[0] * fDiv;
        out[1] = a[1] * fDiv;
        out[2] = a[2] * fDiv;
        return out;
    } // Vector3_inline.h:127 (reciprocal per :81)

    /** Negates a vector3 */
    static negate(out, a)
    {
        out[0] = -a[0];
        out[1] = -a[1];
        out[2] = -a[2];
        return out;
    } // Vector3_inline.h:97

    /** Compares two vector3s for exact equality */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
    } // Vector3_inline.h:133

    /** Returns a live xy subarray view of a vector3 (GetXY) */
    static viewXY(a)
    {
        return a.subarray(0, 2);
    } // Vector3_inline.h:145

    /** Returns the dot product of two vector3s */
    static dot(a, b)
    {
        return f32(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]);
    } // Vector3_inline.h:163

    /** Returns the squared length of a vector3 */
    static squaredLength(a)
    {
        return f32(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    } // Vector3_inline.h:169

    /** Returns the length of a vector3 */
    static length(a)
    {
        return f32(Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]));
    } // Vector3_inline.h:175

    /** Normalizes a vector3 with Carbon's overflow guard (divide by the largest component first) */
    static normalize(out, a)
    {
        const x = a[0], y = a[1], z = a[2];
        // Prevent overflow to +inf for large vectors (due to the required squaring)
        const max = Math.max(Math.max(Math.abs(x), Math.abs(y)), Math.abs(z));
        const fDiv = f32(1 / (max ? max : 1));
        const mx = f32(x * fDiv), my = f32(y * fDiv), mz = f32(z * fDiv);
        let length = f32(Math.sqrt(mx * mx + my * my + mz * mz));
        if (length)
        {
            length = f32(1 / length);
        }
        out[0] = mx * length;
        out[1] = my * length;
        out[2] = mz * length;
        return out;
    } // Vector3_inline.h:181

    /** Sets out to the cross product of two vector3s */
    static cross(out, a, b)
    {
        const ax = a[0], ay = a[1], az = a[2];
        const bx = b[0], by = b[1], bz = b[2];
        // The donor holds the products in no float local (Vector3_inline.h:195-198): double products, rounded once at the store.
        out[0] = ay * bz - az * by;
        out[1] = az * bx - ax * bz;
        out[2] = ax * by - ay * bx;
        return out;
    } // Vector3_inline.h:195

    /** Clamps a vector3 to a maximum length */
    static clampLength(out, a, maxLength)
    {
        if (Vector3.length(a) <= f32(maxLength))
        {
            return Vector3.copy(out, a);
        }
        Vector3.normalize(out, a);
        return Vector3.scale(out, out, maxLength);
    } // Vector3_inline.h:201

    /** Linearly interpolates between two vector3s: v1 + (v2 - v1) * s */
    static lerp(out, a, b, s)
    {
        const t = f32(s);
        const ax = a[0], ay = a[1], az = a[2];
        out[0] = ax + f32(f32(b[0] - ax) * t);
        out[1] = ay + f32(f32(b[1] - ay) * t);
        out[2] = az + f32(f32(b[2] - az) * t);
        return out;
    } // Vector3_inline.h:211

    /**
     * Carbon: Maximize (math/include/Vector3_inline.h:217-220)
     * Selects each component, retaining the first operand on equality or unordered comparison.
     * @param {Float32Array} out Receiving vector; may overlap either input.
     * @param {Float32Array} a First vector.
     * @param {Float32Array} b Second vector.
     * @returns {Float32Array} out
     */
    static max(out, a, b)
    {
        const ax = a[0], ay = a[1], az = a[2];
        const bx = b[0], by = b[1], bz = b[2];
        out[0] = ax < bx ? bx : ax;
        out[1] = ay < by ? by : ay;
        out[2] = az < bz ? bz : az;
        return out;
    } // Vector3_inline.h:217

    /**
     * Carbon: Minimize (math/include/Vector3_inline.h:223-226)
     * Selects each component, retaining the first operand on equality or unordered comparison.
     * @param {Float32Array} out Receiving vector; may overlap either input.
     * @param {Float32Array} a First vector.
     * @param {Float32Array} b Second vector.
     * @returns {Float32Array} out
     */
    static min(out, a, b)
    {
        const ax = a[0], ay = a[1], az = a[2];
        const bx = b[0], by = b[1], bz = b[2];
        out[0] = ax > bx ? bx : ax;
        out[1] = ay > by ? by : ay;
        out[2] = az > bz ? bz : az;
        return out;
    } // Vector3_inline.h:223

    /** Component-wise absolute value of a vector3 */
    static abs(out, a)
    {
        out[0] = Math.abs(a[0]);
        out[1] = Math.abs(a[1]);
        out[2] = Math.abs(a[2]);
        return out;
    } // Vector3_inline.h:229

    /** Hermite interpolation between v1 and v2 with tangents t1 and t2 (Carbon's argument order) */
    static hermite(out, v1, t1, v2, t2, s)
    {
        const k3 = f32(2 * s * s * s - 3 * s * s + 1);
        const k2 = f32(-2 * s * s * s + 3 * s * s);
        const k1 = f32(s * s * s - 2 * s * s + s);
        const k0 = f32(s * s * s - s * s);
        const x = k3 * v1[0] + k2 * v2[0] + k1 * t1[0] + k0 * t2[0];
        const y = k3 * v1[1] + k2 * v2[1] + k1 * t1[1] + k0 * t2[1];
        const z = k3 * v1[2] + k2 * v2[2] + k1 * t1[2] + k0 * t2[2];
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    } // Vector3_inline.h:235

    /** Ray/sphere probe: true if the ray from rayPosition along rayDirection can hit the sphere */
    static sphereBoundProbe(center, radius, rayPosition, rayDirection)
    {
        const dx = f32(rayPosition[0] - center[0]);
        const dy = f32(rayPosition[1] - center[1]);
        const dz = f32(rayPosition[2] - center[2]);
        const a = f32(rayDirection[0] * rayDirection[0] + rayDirection[1] * rayDirection[1] + rayDirection[2] * rayDirection[2]);
        const b = f32(dx * rayDirection[0] + dy * rayDirection[1] + dz * rayDirection[2]);
        const c = f32(f32(dx * dx + dy * dy + dz * dz) - f32(radius) * f32(radius));
        const d = f32(b * b - a * c);
        return !((d <= 0) || (f32(2 * Math.sqrt(d)) <= b));
    } // Vector3_inline.h:249

    /** Angle in radians between two vectors that are not necessarily normalized */
    static angle(a, b)
    {
        const dot = Vector3.dot(a, b);
        let lenTimesLen = f32(Vector3.length(a) * Vector3.length(b));
        if (lenTimesLen === 0)
        {
            lenTimesLen = 1;
        }
        return f32(Math.acos(dot / lenTimesLen));
    } // Vector3_inline.h:263

    /** Angle in radians between two normalized vectors */
    static angleFromNormalized(a, b)
    {
        return f32(Math.acos(Vector3.dot(a, b)));
    } // Vector3_inline.h:274

    /** Computes a bounding sphere over count positions in a Float32Array (stride in floats); sets outCenter, returns radius */
    static computeBoundingSphere(outCenter, array, offset, stride, count)
    {
        let tx = 0, ty = 0, tz = 0;
        let radius = 0;
        if (!count)
        {
            outCenter[0] = tx;
            outCenter[1] = ty;
            outCenter[2] = tz;
            return radius;
        }

        let o = offset;
        for (let i = 0; i < count; i++)
        {
            tx = f32(tx + array[o]);
            ty = f32(ty + array[o + 1]);
            tz = f32(tz + array[o + 2]);
            o += stride;
        }

        const fDiv = f32(1 / f32(count));
        outCenter[0] = tx * fDiv;
        outCenter[1] = ty * fDiv;
        outCenter[2] = tz * fDiv;

        o = offset;
        for (let i = 0; i < count; i++)
        {
            const dx = f32(outCenter[0] - array[o]);
            const dy = f32(outCenter[1] - array[o + 1]);
            const dz = f32(outCenter[2] - array[o + 2]);
            const d = f32(dx * dx + dy * dy + dz * dz);
            o += stride;
            if (d > radius)
            {
                radius = d;
            }
        }
        return f32(Math.sqrt(radius));
    } // Vector3.cpp:7

    /**
     * Carbon: TRITRANSFORMAXIS (blue/include/ITriConstants.h:74-78)
     * Declared here because the maths library imports nothing outside itself; Carbon declares it with
     * the other ITriConstants enums.
     * @enum {number}
     */
    static TRITRANSFORMAXIS = Object.freeze({
        TRITA_X: 0,
        TRITA_Y: 1,
        TRITA_Z: 2
    });

    // ------------------------------------------------------------------------------------
    // Vector extensions
    // ------------------------------------------------------------------------------------

    /**
     * Carbon: TriVectorIsIdentical (TriMath.cpp:24-27)
     * @param {Float32Array} v1
     * @param {Float32Array} v2
     * @param {number} [epsilon=1e-5] Carbon's default argument (TriMath.h:42)
     * @returns {boolean}
     */
    static equals(v1, v2, epsilon = f32(1e-5))
    {
        const dx = f32(v1[0] - v2[0]), dy = f32(v1[1] - v2[1]), dz = f32(v1[2] - v2[2]);
        return f32(dx * dx + dy * dy + dz * dz) < f32(epsilon * epsilon);
    } // TriMath.cpp:24

    /**
     * Carbon: TriVectorRotateQuaternion (TriMath.cpp:29-56)
     * q * v * conjugate(q), treating v as a pure quaternion.
     * @param {Float32Array} out - may alias v
     * @param {Float32Array} v
     * @param {Float32Array} q
     * @returns {Float32Array} out
     */
    static transformQuat(out, v, q)
    {
        const ww = q[3] * q[3], wx = q[3] * q[0], wy = q[3] * q[1], wz = q[3] * q[2];
        const xx = q[0] * q[0], xy = q[0] * q[1], xz = q[0] * q[2];
        const yy = q[1] * q[1], yz = q[1] * q[2];
        const zz = q[2] * q[2];
        const x = v[0], y = v[1], z = v[2];
        out[0] = x * (ww + xx - yy - zz) + 2.0 * (y * (xy - wz) + z * (xz + wy));
        out[1] = y * (ww - xx + yy - zz) + 2.0 * (x * (xy + wz) + z * (yz - wx));
        out[2] = z * (ww - xx - yy + zz) + 2.0 * (x * (xz - wy) + y * (yz + wx));
        return out;
    } // TriMath.cpp:29

    /**
     * Carbon: TriVectorProjectOnPlane (TriMath.cpp:60-66)
     * Projects a point onto the plane through p0 with normal n.
     * @param {Float32Array} out - may alias any input
     * @param {Float32Array} point
     * @param {Float32Array} p0
     * @param {Float32Array} n
     * @returns {Float32Array} out
     */
    static projectOnPlane(out, point, p0, n)
    {
        const px = point[0], py = point[1], pz = point[2];
        const d = f32((px - p0[0]) * n[0] + (py - p0[1]) * n[1] + (pz - p0[2]) * n[2]);
        out[0] = px - n[0] * d;
        out[1] = py - n[1] * d;
        out[2] = pz - n[2] * d;
        return out;
    } // TriMath.cpp:60

    /**
     * Carbon: TriVectorRotateToPlane (TriMath.cpp:69-79)
     * Projects onto the plane, then restores the point's original distance from p0.
     * @param {Float32Array} out - may alias any input
     * @param {Float32Array} point
     * @param {Float32Array} p0
     * @param {Float32Array} n
     * @returns {Float32Array} out
     */
    static rotateToPlane(out, point, p0, n)
    {
        const { vec3_0 } = scratch;
        const p0x = p0[0], p0y = p0[1], p0z = p0[2];
        Vector3.subtract(vec3_0, point, p0);
        const length = f32(Vector3.length(vec3_0));
        Vector3.projectOnPlane(vec3_0, point, p0, n);
        vec3_0[0] -= p0x;
        vec3_0[1] -= p0y;
        vec3_0[2] -= p0z;
        Vector3.normalize(vec3_0, vec3_0);
        out[0] = vec3_0[0] * length + p0x;
        out[1] = vec3_0[1] * length + p0y;
        out[2] = vec3_0[2] * length + p0z;
        return out;
    } // TriMath.cpp:69

    /**
     * Carbon: TriVectorRotateMatrix (TriMath.cpp:81-94)
     * Rotates by the matrix's upper 3x3, ignoring translation.
     * @param {Float32Array} out - may alias v
     * @param {Float32Array} v
     * @param {Float32Array} m
     * @returns {Float32Array} out
     */
    static rotateByMatrix(out, v, m)
    {
        const x = v[0], y = v[1], z = v[2];
        out[0] = x * m[0] + y * m[4] + z * m[8];
        out[1] = x * m[1] + y * m[5] + z * m[9];
        out[2] = x * m[2] + y * m[6] + z * m[10];
        return out;
    } // TriMath.cpp:81

    /**
     * Carbon: TriVectorRotatedBasisQuaternion (TriMath.cpp:101-127)
     * Rotates the unit basis vector `xyz` by q, using Carbon's extended-array indexing.
     * @param {Float32Array} out
     * @param {number} xyz - TRITRANSFORMAXIS
     * @param {Float32Array} q
     * @returns {Float32Array} out
     */
    static rotatedBasisQuaternion(out, xyz, q)
    {
        const { sq, quat, ret } = scratch;
        const ww = f32(q[3] * q[3]);
        sq[0] = -q[0] * q[0];
        sq[1] = -q[1] * q[1];
        sq[2] = -q[2] * q[2];
        quat[0] = q[0];
        quat[1] = q[1];
        quat[2] = q[2];
        quat[3] = q[0];
        quat[4] = q[1];
        sq[xyz] = -sq[xyz];
        const basis0 = ww + sq[0] + sq[1] + sq[2];
        const basis1 = 2.0 * (quat[xyz] * quat[xyz + 1] + q[3] * quat[xyz + 2]);
        const basis2 = 2.0 * (quat[xyz] * quat[xyz + 2] - q[3] * quat[xyz + 1]);
        ret[0] = basis2;
        ret[1] = basis1;
        ret[2] = basis0;
        ret[3] = basis2;
        ret[4] = basis1;
        out[0] = ret[xyz + 2];
        out[1] = ret[xyz + 1];
        out[2] = ret[xyz];
        return out;
    } // TriMath.cpp:101

    /**
     * Carbon: TriVectorRotatedBasisMatrix (TriMath.cpp:131-138)
     * @param {Float32Array} out
     * @param {number} xyz - TRITRANSFORMAXIS
     * @param {Float32Array} m
     * @returns {Float32Array} out
     */
    static rotatedBasisMatrix(out, xyz, m)
    {
        out[0] = m[xyz * 4];
        out[1] = m[xyz * 4 + 1];
        out[2] = m[xyz * 4 + 2];
        return out;
    } // TriMath.cpp:131

    /**
     * Carbon: TriVectorSpherical (TriMath.cpp:140-151)
     * @param {Float32Array} v - receives the vector
     * @param {number} phi
     * @param {number} theta
     * @param {number} rad
     * @returns {Float32Array} v
     */
    static fromSpherical(v, phi, theta, rad)
    {
        v[0] = rad * Math.sin(phi);
        v[2] = v[0] * Math.sin(theta);
        v[0] *= Math.cos(theta);
        v[1] = rad * Math.cos(phi);
        return v;
    } // TriMath.cpp:140

    /**
     * Carbon: TriVectorExponentialDecayInteger( pos, x, v, a, m, k, t ) (TriMath.cpp:153-164)
     * Position under exponential drag; computes the decay factor e^(-k t / m) itself.
     * @param {Float32Array} pos - receives the position; may alias any vector input
     * @param {Float32Array} pos0
     * @param {Float32Array} vel0
     * @param {Float32Array} acc0
     * @param {number} mass
     * @param {number} drag
     * @param {number} time
     * @returns {Float32Array} pos
     */
    static exponentialDecayPosition(pos, pos0, vel0, acc0, mass, drag, time)
    {
        const pow = f32(Math.pow(scalar.E, -drag * time / mass));
        for (let i = 0; i < 3; ++i)
        {
            pos[i] = pos0[i] + acc0[i] * time / drag + mass * (vel0[i] * drag - acc0[i]) / (drag * drag) * (1.0 - pow);
        }
        return pos;
    } // TriMath.cpp:153

    /**
     * Carbon: TriVectorExponentialDecayInteger( pos, x, v, a, m, k, t, pow ) (TriMath.cpp:178-190)
     * As Vector3.exponentialDecayPosition with the caller's precomputed decay factor.
     * @param {Float32Array} pos - receives the position; may alias any vector input
     * @param {Float32Array} x
     * @param {Float32Array} v
     * @param {Float32Array} a
     * @param {number} m
     * @param {number} k
     * @param {number} t
     * @param {number} pow
     * @returns {Float32Array} pos
     */
    static exponentialDecayPositionPow(pos, x, v, a, m, k, t, pow)
    {
        for (let i = 0; i < 3; ++i)
        {
            pos[i] = x[i] + a[i] * t / k + m * (v[i] * k - a[i]) / (k * k) * (1.0 - pow);
        }
        return pos;
    } // TriMath.cpp:178

    /**
     * Carbon: TriVectorExponentialDecay( vel, v, a, m, k, t ) (TriMath.cpp:166-176)
     * Velocity under exponential drag; computes the decay factor e^(-k t / m) itself.
     * @param {Float32Array} vel - receives the velocity; may alias any vector input
     * @param {Float32Array} vel0
     * @param {Float32Array} acc0
     * @param {number} mass
     * @param {number} drag
     * @param {number} time
     * @returns {Float32Array} vel
     */
    static exponentialDecayVelocity(vel, vel0, acc0, mass, drag, time)
    {
        const pow = f32(Math.pow(scalar.E, -drag * time / mass));
        for (let i = 0; i < 3; ++i)
        {
            const terminal = f32(acc0[i] / drag);
            vel[i] = terminal + (vel0[i] - terminal) * pow;
        }
        return vel;
    } // TriMath.cpp:166

    /**
     * Carbon: TriVectorExponentialDecay( vel, v, a, k, pow ) (TriMath.cpp:192-201)
     * As Vector3.exponentialDecayVelocity with the caller's precomputed decay factor.
     * @param {Float32Array} vel - receives the velocity; may alias any vector input
     * @param {Float32Array} v
     * @param {Float32Array} a
     * @param {number} k
     * @param {number} pow
     * @returns {Float32Array} vel
     */
    static exponentialDecayVelocityPow(vel, v, a, k, pow)
    {
        for (let i = 0; i < 3; ++i)
        {
            const terminal = f32(a[i] / k);
            vel[i] = terminal + (v[i] - terminal) * pow;
        }
        return vel;
    } // TriMath.cpp:192

    /**
     * Carbon: IsFinite( const Vector3& vec ) (TriMath.cpp:891-894)
     * @param {Float32Array} vec
     * @returns {boolean}
     */
    static isFinite(vec)
    {
        return scalar.isFinite(vec[0]) && scalar.isFinite(vec[1]) && scalar.isFinite(vec[2]);
    } // TriMath.cpp:891

    /**
     * Carbon: TriLinearToGamma( const Vector3& value ) (TriUtil.h:86-89)
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static linearToGamma(out, value)
    {
        out[0] = Math.pow(value[0], GAMMA_ENCODE);
        out[1] = Math.pow(value[1], GAMMA_ENCODE);
        out[2] = Math.pow(value[2], GAMMA_ENCODE);
        return out;
    } // TriUtil.h:86

    /**
     * Carbon: TriGammaToLinear( const Vector3& value ) (TriUtil.h:164-167)
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static gammaToLinear(out, value)
    {
        out[0] = Math.pow(value[0], GAMMA_DECODE);
        out[1] = Math.pow(value[1], GAMMA_DECODE);
        out[2] = Math.pow(value[2], GAMMA_DECODE);
        return out;
    } // TriUtil.h:164
}

const f32 = Math.fround;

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
