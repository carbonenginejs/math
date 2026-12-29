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
import { binOf } from "./pool.js";
import { vector3LengthEst, vector3Rotate } from "./directXMath.js";

/** The pool's bin of three floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 3);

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
        return bin.length > 0 ? bin.pop() : new Float32Array(3);
    }

    /**
     * Hands a Vector3 from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The vector; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /**
     * Hands several Vector3s from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array[]} vectors The vectors; the caller no longer uses them.
     * @returns {void}
     */
    static unallocMany(vectors)
    {
        for (let i = 0; i < vectors.length; i++) bin.push(vectors[i]);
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

    /**
     * Ours: gl-matrix's `vec3.zero`, for consumers: sets a vector3 to (0, 0, 0), as Carbon's default constructor
     * does (math/include/Vector3_inline.h:5-8).
     * @meta.cjs
     * @param {vector3} out
     * @returns {vector3} out
     */
    static zero(out)
    {
        out[0] = 0;
        out[1] = 0;
        out[2] = 0;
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

    /**
     * Ours: gl-matrix's `vec3.squaredDistance`, for consumers. Carbon writes `LengthSq( a - b )`
     * (math/include/Vector3_inline.h:169); the difference is a float Vector3, as it is there.
     * @meta.cjs
     * @param {vector3} a
     * @param {vector3} b
     * @returns {number} The squared length of a - b.
     */
    static squaredDistance(a, b)
    {
        const dx = f32(a[0] - b[0]), dy = f32(a[1] - b[1]), dz = f32(a[2] - b[2]);
        return f32(dx * dx + dy * dy + dz * dz);
    }

    /**
     * Ours: gl-matrix's `vec3.distance`, for consumers. Carbon writes `Length( a - b )`
     * (math/include/Vector3_inline.h:175); the difference is a float Vector3, as it is there.
     * @meta.cjs
     * @param {vector3} a
     * @param {vector3} b
     * @returns {number} The length of a - b.
     */
    static distance(a, b)
    {
        const dx = f32(a[0] - b[0]), dy = f32(a[1] - b[1]), dz = f32(a[2] - b[2]);
        return f32(Math.sqrt(dx * dx + dy * dy + dz * dz));
    }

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
     * Ours: gl-matrix's `vec3.scaleAndAdd`, for consumers: a + b * s. Carbon writes it with the operators
     * (math/include/Vector3_inline.h:103, :121); the scaled vector is a float Vector3, as it is there.
     * @meta.cjs
     * @param {vector3} out - may alias a or b
     * @param {vector3} a
     * @param {vector3} b
     * @param {number} s The scale applied to b.
     * @returns {vector3} out
     */
    static scaleAndAdd(out, a, b, s)
    {
        const t = f32(s);
        out[0] = a[0] + f32(b[0] * t);
        out[1] = a[1] + f32(b[1] * t);
        out[2] = a[2] + f32(b[2] * t);
        return out;
    }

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
     * Carbon: MaxVectorComponent (trinity/trinity/Tr2ShLightingManager.cpp:385-388)
     * The largest of x, y and z. A file-local function there; on Vector3 here. Each `std::max` keeps its first
     * argument on an unordered comparison.
     * @param {vector3} v
     * @returns {number}
     */
    static maxComponent(v)
    {
        const yz = v[1] < v[2] ? v[2] : v[1];
        return v[0] < yz ? yz : v[0];
    } // Tr2ShLightingManager.cpp:385

    /**
     * Ours: gl-matrix's `vec3.divide`, for consumers: a / b component-wise.
     * Modelled on: Vector2::operator/( const Vector2& ) (math/include/Vector2_inline.h:122); Carbon's Vector3 has
     * none.
     * @meta.cjs
     * @param {vector3} out - may alias a or b
     * @param {vector3} a
     * @param {vector3} b
     * @returns {vector3} out
     */
    static divide(out, a, b)
    {
        out[0] = a[0] / b[0];
        out[1] = a[1] / b[1];
        out[2] = a[2] / b[2];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.inverse`, for consumers: 1 / a component-wise.
     * @meta.cjs
     * @param {vector3} out - may alias a
     * @param {vector3} a
     * @returns {vector3} out
     */
    static inverse(out, a)
    {
        out[0] = 1 / a[0];
        out[1] = 1 / a[1];
        out[2] = 1 / a[2];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.ceil`, for consumers: Math.ceil component-wise.
     * @meta.cjs
     * @param {vector3} out - may alias a
     * @param {vector3} a
     * @returns {vector3} out
     */
    static ceil(out, a)
    {
        out[0] = Math.ceil(a[0]);
        out[1] = Math.ceil(a[1]);
        out[2] = Math.ceil(a[2]);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.floor`, for consumers: Math.floor component-wise.
     * @meta.cjs
     * @param {vector3} out - may alias a
     * @param {vector3} a
     * @returns {vector3} out
     */
    static floor(out, a)
    {
        out[0] = Math.floor(a[0]);
        out[1] = Math.floor(a[1]);
        out[2] = Math.floor(a[2]);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.round`, for consumers: rounds each component to the nearest integer, a half going
     * away from zero as gl-matrix 3.4's symmetric round sends it (Math.round alone sends -1.5 to -1).
     * @meta.cjs
     * @param {vector3} out - may alias a
     * @param {vector3} a
     * @returns {vector3} out
     */
    static round(out, a)
    {
        out[0] = Math.sign(a[0]) * Math.round(Math.abs(a[0]));
        out[1] = Math.sign(a[1]) * Math.round(Math.abs(a[1]));
        out[2] = Math.sign(a[2]) * Math.round(Math.abs(a[2]));
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.transformMat3`, for consumers: a * m for a Matrix3, the row vector times the matrix
     * whose basis rows sit at [0..2], [3..5] and [6..8]. The storage is gl-matrix's, so the result is its result.
     * @meta.cjs
     * @param {vector3} out - may alias a
     * @param {vector3} a
     * @param {Float32Array} m - 9 floats
     * @returns {vector3} out
     */
    static transformMat3(out, a, m)
    {
        const x = a[0], y = a[1], z = a[2];
        out[0] = x * m[0] + y * m[3] + z * m[6];
        out[1] = x * m[1] + y * m[4] + z * m[7];
        out[2] = x * m[2] + y * m[5] + z * m[8];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.rotateX`, for consumers: rotates a about the X axis through `origin`. The turn is
     * the one `Matrix.fromXRotation` applies to a row vector.
     * @meta.cjs
     * @param {vector3} out - may alias a or origin
     * @param {vector3} a
     * @param {vector3} origin The point the axis passes through.
     * @param {number} angle Radians.
     * @returns {vector3} out
     */
    static rotateX(out, a, origin, angle)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const ox = origin[0], oy = origin[1], oz = origin[2];
        const px = a[0] - ox, py = a[1] - oy, pz = a[2] - oz;
        out[0] = px + ox;
        out[1] = py * c - pz * s + oy;
        out[2] = py * s + pz * c + oz;
        return out;
    }

    /**
     * Ours: `rotateX` with the angle in degrees.
     * @meta.cjs
     * @param {vector3} out - may alias a or origin
     * @param {vector3} a
     * @param {vector3} origin The point the axis passes through.
     * @param {number} degrees
     * @returns {vector3} out
     */
    static rotateXDegrees(out, a, origin, degrees)
    {
        return Vector3.rotateX(out, a, origin, scalar.degreesToRadians(degrees));
    }

    /**
     * Ours: gl-matrix's `vec3.rotateY`, for consumers: rotates a about the Y axis through `origin`. The turn is
     * the one `Matrix.fromYRotation` applies to a row vector.
     * @meta.cjs
     * @param {vector3} out - may alias a or origin
     * @param {vector3} a
     * @param {vector3} origin The point the axis passes through.
     * @param {number} angle Radians.
     * @returns {vector3} out
     */
    static rotateY(out, a, origin, angle)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const ox = origin[0], oy = origin[1], oz = origin[2];
        const px = a[0] - ox, py = a[1] - oy, pz = a[2] - oz;
        out[0] = pz * s + px * c + ox;
        out[1] = py + oy;
        out[2] = pz * c - px * s + oz;
        return out;
    }

    /**
     * Ours: `rotateY` with the angle in degrees.
     * @meta.cjs
     * @param {vector3} out - may alias a or origin
     * @param {vector3} a
     * @param {vector3} origin The point the axis passes through.
     * @param {number} degrees
     * @returns {vector3} out
     */
    static rotateYDegrees(out, a, origin, degrees)
    {
        return Vector3.rotateY(out, a, origin, scalar.degreesToRadians(degrees));
    }

    /**
     * Ours: gl-matrix's `vec3.rotateZ`, for consumers: rotates a about the Z axis through `origin`. The turn is
     * the one `Matrix.fromZRotation` applies to a row vector.
     * @meta.cjs
     * @param {vector3} out - may alias a or origin
     * @param {vector3} a
     * @param {vector3} origin The point the axis passes through.
     * @param {number} angle Radians.
     * @returns {vector3} out
     */
    static rotateZ(out, a, origin, angle)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const ox = origin[0], oy = origin[1], oz = origin[2];
        const px = a[0] - ox, py = a[1] - oy, pz = a[2] - oz;
        out[0] = px * c - py * s + ox;
        out[1] = px * s + py * c + oy;
        out[2] = pz + oz;
        return out;
    }

    /**
     * Ours: `rotateZ` with the angle in degrees.
     * @meta.cjs
     * @param {vector3} out - may alias a or origin
     * @param {vector3} a
     * @param {vector3} origin The point the axis passes through.
     * @param {number} degrees
     * @returns {vector3} out
     */
    static rotateZDegrees(out, a, origin, degrees)
    {
        return Vector3.rotateZ(out, a, origin, scalar.degreesToRadians(degrees));
    }

    /**
     * Ours: gl-matrix's `vec3.slerp`, for consumers: spherical interpolation between two unit vectors. As in
     * gl-matrix, parallel inputs divide by a zero sine and give NaN.
     * @meta.cjs
     * @param {vector3} out - may alias a or b
     * @param {vector3} a
     * @param {vector3} b
     * @param {number} t Interpolation amount, 0 at a and 1 at b.
     * @returns {vector3} out
     */
    static slerp(out, a, b, t)
    {
        const angle = Math.acos(scalar.clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1));
        const sinTotal = Math.sin(angle);
        const ratioA = Math.sin((1 - t) * angle) / sinTotal;
        const ratioB = Math.sin(t * angle) / sinTotal;
        out[0] = ratioA * a[0] + ratioB * b[0];
        out[1] = ratioA * a[1] + ratioB * b[1];
        out[2] = ratioA * a[2] + ratioB * b[2];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.bezier`, for consumers: a cubic Bezier curve from a to d with control points b
     * and c.
     * @meta.cjs
     * @param {vector3} out - may alias any input
     * @param {vector3} a The start point.
     * @param {vector3} b The first control point.
     * @param {vector3} c The second control point.
     * @param {vector3} d The end point.
     * @param {number} t Interpolation amount, 0 at a and 1 at d.
     * @returns {vector3} out
     */
    static bezier(out, a, b, c, d, t)
    {
        const inverseFactor = 1 - t;
        const inverseFactorTimesTwo = inverseFactor * inverseFactor;
        const factorTimes2 = t * t;
        const factor1 = inverseFactorTimesTwo * inverseFactor;
        const factor2 = 3 * t * inverseFactorTimesTwo;
        const factor3 = 3 * factorTimes2 * inverseFactor;
        const factor4 = factorTimes2 * t;
        const x = a[0] * factor1 + b[0] * factor2 + c[0] * factor3 + d[0] * factor4;
        const y = a[1] * factor1 + b[1] * factor2 + c[1] * factor3 + d[1] * factor4;
        const z = a[2] * factor1 + b[2] * factor2 + c[2] * factor3 + d[2] * factor4;
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.forEach`, for consumers: runs a function over each vector3 in an array, writing each
     * result back. The function gets one scratch vector as both its output and its input.
     * @meta.cjs
     * @param {Float32Array} a The array of vectors.
     * @param {number} stride Floats between one vector and the next; 0 for 3.
     * @param {number} offset Floats to skip at the start.
     * @param {number} count Vectors to visit; 0 for all that remain.
     * @param {function(vector3, vector3, *): void} fn Called as fn(out, vector, arg).
     * @param {*} [arg] Passed to fn.
     * @returns {Float32Array} a
     */
    static forEach(a, stride, offset, count, fn, arg)
    {
        const vec = scratch.forEach;
        if (!stride) stride = 3;
        if (!offset) offset = 0;
        const end = count ? Math.min(count * stride + offset, a.length) : a.length;
        for (let i = offset; i < end; i += stride)
        {
            vec[0] = a[i];
            vec[1] = a[i + 1];
            vec[2] = a[i + 2];
            fn(vec, vec, arg);
            a[i] = vec[0];
            a[i + 1] = vec[1];
            a[i + 2] = vec[2];
        }
        return a;
    }

    /**
     * Ours: gl-matrix's `vec3.random`, for consumers: a vector of the given length in a direction uniform over the
     * sphere, from a uniform angle about Z and a uniform z. It draws two numbers from `scalar.lcgRandom01`, so
     * `scalar.lcgSeed` seeds it.
     * @meta.cjs
     * @param {vector3} out
     * @param {number} [scale=1] The vector's length.
     * @returns {vector3} out
     */
    static random(out, scale = 1)
    {
        const r = scalar.lcgRandom01() * 2.0 * Math.PI;
        const z = scalar.lcgRandom01() * 2.0 - 1.0;
        const zScale = Math.sqrt(1.0 - z * z) * scale;
        out[0] = Math.cos(r) * zScale;
        out[1] = Math.sin(r) * zScale;
        out[2] = z * scale;
        return out;
    }

    /**
     * Ours: v mirrored in the plane whose unit normal is given: v - 2 * (v . normal) * normal.
     * Modelled on: Capsule::ReactToCollision (destiny/src/Capsule.cpp:415-416), which turns a velocity about a
     * collision normal this way.
     * @meta.cjs
     * @param {vector3} out - may alias v or normal
     * @param {vector3} v
     * @param {vector3} normal Unit length.
     * @returns {vector3} out
     */
    static reflect(out, v, normal)
    {
        const nx = normal[0], ny = normal[1], nz = normal[2];
        const twice = 2.0 * (v[0] * nx + v[1] * ny + v[2] * nz);
        out[0] = v[0] - twice * nx;
        out[1] = v[1] - twice * ny;
        out[2] = v[2] - twice * nz;
        return out;
    }

    /**
     * Ours: the yaw and pitch of a direction, which need not be unit length.
     * Modelled on: Ball::CalculateYawPitchRoll (destiny/src/Ball.cpp:413-422): yaw is atan2(x, z) and pitch is
     * -asin(y / length), so +Z is yaw 0, +X is yaw PI / 2 and a direction above the horizon has a negative pitch. A
     * zero vector gives pitch 0, as there. These are the angles `Quaternion.fromYawPitchRoll` takes: that rotation,
     * with no roll, turns +Z onto the direction.
     * @meta.cjs
     * @param {Float32Array} out Receives [ yaw, pitch ], a vector2, in radians.
     * @param {vector3} v The direction.
     * @returns {Float32Array} out
     */
    static toYawPitch(out, v)
    {
        const x = v[0], y = v[1], z = v[2];
        const r = Math.sqrt(x * x + y * y + z * z);
        out[0] = Math.atan2(x, z);
        out[1] = r > 0.0 ? -Math.asin(Math.min(1.0, Math.max(-1.0, y / r))) : 0.0;
        return out;
    }

    /**
     * Ours: `toYawPitch` with the angles in degrees.
     * Modelled on: Ball::CalculateYawPitchRoll (destiny/src/Ball.cpp:413-422)
     * @meta.cjs
     * @param {Float32Array} out Receives [ yaw, pitch ], a vector2, in degrees.
     * @param {vector3} v The direction.
     * @returns {Float32Array} out
     */
    static toYawPitchDegrees(out, v)
    {
        Vector3.toYawPitch(out, v);
        out[0] = scalar.radiansToDegrees(out[0]);
        out[1] = scalar.radiansToDegrees(out[1]);
        return out;
    }

    /**
     * Ours: a point taken through a view-projection matrix into a viewport's pixels and depth.
     * Modelled on: Tr2Renderer::ProjectWorldToScreen (trinity/trinity/Tr2Renderer.cpp:495-506) and
     * Vec3TransformByViewport (trinity/trinity/TriViewport.h:81-86). The point is `v * viewProjection`, divided by w
     * when w is not 0; x maps to the viewport's width from its left and y to its height from its top, +Y up becoming
     * the top. Depth is minZ + z * (maxZ - minZ), Vec3TransformByViewport's, which `unproject` undoes;
     * ProjectWorldToScreen's minZ + z * maxZ (Carbon known defect CE-195) agrees with it only when minZ is 0.
     * @meta.cjs
     * @param {vector3} out - may alias v
     * @param {vector3} v The point.
     * @param {Float32Array} viewProjection Carbon's `view * projection`; `world * view * projection` for a local point.
     * @param {ArrayLike<number>} viewport [ x, y, width, height, minZ, maxZ ], Tr2Viewport's members in their order.
     * @returns {vector3} out [ pixel x, pixel y, depth ]
     */
    static project(out, v, viewProjection, viewport)
    {
        const m = viewProjection;
        const vx = v[0], vy = v[1], vz = v[2];
        let x = vx * m[0] + vy * m[4] + vz * m[8] + m[12];
        let y = vx * m[1] + vy * m[5] + vz * m[9] + m[13];
        let z = vx * m[2] + vy * m[6] + vz * m[10] + m[14];
        const w = vx * m[3] + vy * m[7] + vz * m[11] + m[15];
        if (w !== 0.0)
        {
            x /= w;
            y /= w;
            z /= w;
        }
        out[0] = viewport[0] + viewport[2] * (0.5 + 0.5 * x);
        out[1] = viewport[1] + viewport[3] * (0.5 - 0.5 * y);
        out[2] = viewport[4] + z * (viewport[5] - viewport[4]);
        return out;
    }

    /**
     * Ours: a viewport pixel and depth taken back through an inverse view-projection matrix, the inverse of
     * `project`.
     * Modelled on: TriVector::PyUnproject (trinity/trinity/TriVector.cpp:363-376). Carbon inverts the matrix on
     * every call; here the caller passes the inverse. The transform is Carbon's TransformCoord
     * (math/include/Matrix_inline.h:560-577), so a w of 0 gives the origin.
     * @meta.cjs
     * @param {vector3} out - may alias v
     * @param {vector3} v [ pixel x, pixel y, depth ]
     * @param {Float32Array} inverseViewProjection The inverse of the matrix `project` takes.
     * @param {ArrayLike<number>} viewport [ x, y, width, height, minZ, maxZ ], Tr2Viewport's members in their order.
     * @returns {vector3} out The point.
     */
    static unproject(out, v, inverseViewProjection, viewport)
    {
        const m = inverseViewProjection;
        const x = 2.0 * (v[0] - viewport[0]) / viewport[2] - 1.0;
        const y = 1.0 - 2.0 * (v[1] - viewport[1]) / viewport[3];
        const z = (v[2] - viewport[4]) / (viewport[5] - viewport[4]);
        const w = x * m[3] + y * m[7] + z * m[11] + m[15];
        if (w !== 0.0)
        {
            out[0] = (x * m[0] + y * m[4] + z * m[8] + m[12]) / w;
            out[1] = (x * m[1] + y * m[5] + z * m[9] + m[13]) / w;
            out[2] = (x * m[2] + y * m[6] + z * m[10] + m[14]) / w;
        }
        else
        {
            out[0] = 0.0;
            out[1] = 0.0;
            out[2] = 0.0;
        }
        return out;
    }

    /**
     * Ours: the point a + u * (b - a) + v * (c - a), as DirectXMath's `XMVectorBaryCentric`: u and v weight the
     * second and third points, as the u and v of `geometry.intersectTri` do, so they turn a triangle hit into its
     * position, normal or any other vertex value.
     * @meta.cjs
     * @param {vector3} out - may alias any input
     * @param {vector3} a The first point, weighted 1 - u - v.
     * @param {vector3} b The second point, weighted u.
     * @param {vector3} c The third point, weighted v.
     * @param {number} u
     * @param {number} v
     * @returns {vector3} out
     */
    static barycentric(out, a, b, c, u, v)
    {
        const ax = a[0], ay = a[1], az = a[2];
        const x = ax + u * (b[0] - ax) + v * (c[0] - ax);
        const y = ay + u * (b[1] - ay) + v * (c[1] - ay);
        const z = az + u * (b[2] - az) + v * (c[2] - az);
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    }

    /**
     * Carbon: GetDirectionFit (trinity/trinity/Eve/SpaceObject/EveSpaceObject2.cpp:2689-2697)
     * Scores how directly two directions oppose each other: the negated dot product on a square-root curve, 1 for
     * opposed unit vectors, 0.5 for perpendicular ones and 0 for the same direction. A file-local function there;
     * on Vector3 here. Carbon's `pow( x, 0.5f )` is the square root.
     * @param {vector3} v0 - the first direction
     * @param {vector3} v1 - the second direction
     * @returns {number} The fit, 0 to 1 for unit vectors.
     */
    static getDirectionFit(v0, v1)
    {
        const d = -Vector3.dot(v0, v1);
        const root = f32(Math.sqrt(Math.abs(d)));
        if (d < 0)
        {
            return f32(f32(1 - root) * 0.5);
        }
        return f32(f32(root + 1) * 0.5);
    } // EveSpaceObject2.cpp:2689

    /**
     * Carbon: GetDistanceFit (trinity/trinity/Eve/SpaceObject/EveSpaceObject2.cpp:2672-2687)
     * Scores a vector's length within a range on a square-root curve: 1 at minDist, 0.5 at the middle and 0 at
     * minDist + fitScale. A file-local function there; on Vector3 here. Carbon's `pow( x, 0.5f )` is the square
     * root.
     * Fix (EveSpaceObject2.cpp:2675; Carbon known defect CE-423): Carbon divides by fitScale, so a zero range gives
     * 0 / 0 and a NaN fit; ours scores a zero range as a full fit.
     * @param {number} minDist - the length that scores 1
     * @param {number} fitScale - the range of lengths, the largest less the smallest
     * @param {vector3} vec - the vector whose length is scored
     * @returns {number} The fit, 0 to 1 for a length inside the range.
     */
    static getDistanceFit(minDist, fitScale, vec)
    {
        const length = Vector3.length(vec);
        const scale = fitScale > 0 ? f32(1 - f32(f32(length - minDist) / fitScale)) : 1;
        let val = f32(2 * scale - 1);
        const root = f32(Math.sqrt(Math.abs(val)));
        val = val < 0 ? f32(1 - root) : f32(root + 1);
        return f32(val * 0.5);
    } // EveSpaceObject2.cpp:2672

    /**
     * The DirectXMath routines Carbon calls directly on a vector, where Carbon's own maths gives a different result:
     * `rotate` is XMVector3Rotate and `lengthEst` is XMVector3LengthEst (see `directXMath.js`).
     * @type {{rotate: typeof vector3Rotate, lengthEst: typeof vector3LengthEst}}
     */
    static directX = { rotate: vector3Rotate, lengthEst: vector3LengthEst };

    /**
     * Ours: the unit X axis. Shared: do not write to it.
     * @meta.cjs
     * @type {vector3}
     */
    static X_AXIS = new Float32Array([ 1, 0, 0 ]);

    /**
     * Ours: the unit Y axis. Shared: do not write to it.
     * @meta.cjs
     * @type {vector3}
     */
    static Y_AXIS = new Float32Array([ 0, 1, 0 ]);

    /**
     * Ours: the unit Z axis. Shared: do not write to it.
     * @meta.cjs
     * @type {vector3}
     */
    static Z_AXIS = new Float32Array([ 0, 0, 1 ]);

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
    static equals(v1, v2, epsilon = EPSILON)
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
        const vec3_0 = scratch.vec3_0;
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
        const sq = scratch.sq, quat = scratch.quat, ret = scratch.ret;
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
     * Adapted: each component goes through scalar's `linearToGamma`, which rounds it to a float as Carbon's float
     * argument does and reads the power from a table. For float components the result is the one Math.pow gave.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static linearToGamma(out, value)
    {
        out[0] = scalar.linearToGamma(value[0]);
        out[1] = scalar.linearToGamma(value[1]);
        out[2] = scalar.linearToGamma(value[2]);
        return out;
    } // TriUtil.h:86

    /**
     * Carbon: TriGammaToLinear( const Vector3& value ) (TriUtil.h:164-167)
     * Adapted: each component goes through scalar's `gammaToLinear`, which rounds it to a float as Carbon's float
     * argument does and reads the power from a table. For float components the result is the one Math.pow gave.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static gammaToLinear(out, value)
    {
        out[0] = scalar.gammaToLinear(value[0]);
        out[1] = scalar.gammaToLinear(value[1]);
        out[2] = scalar.gammaToLinear(value[2]);
        return out;
    } // TriUtil.h:164
}

const f32 = Math.fround;

/** Carbon: TriVectorIsIdentical's default epsilon, 1e-5f (Include/TriMath.h:42) */
const EPSILON = f32(1e-5);

const scratch = {
    vec3_0: new Float32Array(3),
    quat_0: new Float32Array(4),
    quat_1: new Float32Array(4),
    mat4_0: new Float32Array(16),
    mat4_1: new Float32Array(16),
    forEach: new Float32Array(3),
    sq: new Float32Array(3),
    quat: new Float32Array(5),
    ret: new Float32Array(5),
    tmp: new Float64Array(12),
    src: new Float64Array(16)
};
