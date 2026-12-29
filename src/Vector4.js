// Carbon Vector4, ported literally from math (Vector4.h / Vector4_inline.h).
// Storage is a plain Float32Array [x, y, z, w]. Scalar locals that Carbon holds in a
// `float` retain selected Math.fround boundaries; other intermediates use doubles.
// Float32Array stores alone do not establish native float arithmetic parity.
// Deliberate drops: XMVECTOR interop (Vector4_inline.h:33,:39) has no JS analogue;
// operator[] (:45,:51) is native indexing; compound assignment operators are covered
// by passing `out === a`; operator!= (:156) is !exactEquals; the free
// `float * Vector4` (:174) is `scale`.

import { binOf } from "./pool.js";
import { Vector3 } from "./Vector3.js";
import { gammaToLinear, lcgRandom01, linearToGamma } from "./scalar.js";

/** The pool's bin of four floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 4);

/**
 * Carbon Vector4
 * @typedef {Float32Array} vector4
 */
export class Vector4
{
    /** Creates a zeroed vector4 */
    static create()
    {
        return new Float32Array(4);
    } // Vector4_inline.h:6

    /**
     * Takes a Vector4 from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The vector, 4 floats.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float32Array(4);
    }

    /**
     * Hands a Vector4 from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The vector; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /** Creates a vector4 from values */
    static fromValues(x, y, z, w)
    {
        const out = new Float32Array(4);
        out[0] = x;
        out[1] = y;
        out[2] = z;
        out[3] = w;
        return out;
    } // Vector4_inline.h:15

    /** Sets a vector4 from a vector3 and a w value */
    static fromVector3(out, xyz, w)
    {
        out[0] = xyz[0];
        out[1] = xyz[1];
        out[2] = xyz[2];
        out[3] = w;
        return out;
    } // Vector4_inline.h:24

    /** Copies a vector4 */
    static copy(out, a)
    {
        out[0] = a[0];
        out[1] = a[1];
        out[2] = a[2];
        out[3] = a[3];
        return out;
    } // Vector4_inline.h:108

    /**
     * Clones a vector4: a new one holding its values, as Carbon copies the value type.
     * @meta.cjs
     * @param {vector4} a
     * @returns {vector4}
     */
    static clone(a)
    {
        return new Float32Array(a);
    } // Vector4.h (implicit copy)

    /**
     * Ours: gl-matrix's `vec4.set`, for consumers: sets a vector4 from values.
     * @meta.cjs
     * @param {vector4} out
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} w
     * @returns {vector4} out
     */
    static set(out, x, y, z, w)
    {
        out[0] = x;
        out[1] = y;
        out[2] = z;
        out[3] = w;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.zero`, for consumers: sets a vector4 to (0, 0, 0, 0), as Carbon's default
     * constructor does (math/include/Vector4_inline.h:6).
     * @meta.cjs
     * @param {vector4} out
     * @returns {vector4} out
     */
    static zero(out)
    {
        out[0] = 0;
        out[1] = 0;
        out[2] = 0;
        out[3] = 0;
        return out;
    }

    /** Adds two vector4s component-wise */
    static add(out, a, b)
    {
        out[0] = a[0] + b[0];
        out[1] = a[1] + b[1];
        out[2] = a[2] + b[2];
        out[3] = a[3] + b[3];
        return out;
    } // Vector4_inline.h:120

    /** Subtracts vector4 b from vector4 a component-wise */
    static subtract(out, a, b)
    {
        out[0] = a[0] - b[0];
        out[1] = a[1] - b[1];
        out[2] = a[2] - b[2];
        out[3] = a[3] - b[3];
        return out;
    } // Vector4_inline.h:126

    /** Multiplies two vector4s component-wise */
    static multiply(out, a, b)
    {
        out[0] = a[0] * b[0];
        out[1] = a[1] * b[1];
        out[2] = a[2] * b[2];
        out[3] = a[3] * b[3];
        return out;
    } // Vector4_inline.h:132

    /** Scales a vector4 by a scalar */
    static scale(out, a, f)
    {
        const s = f32(f);
        out[0] = a[0] * s;
        out[1] = a[1] * s;
        out[2] = a[2] * s;
        out[3] = a[3] * s;
        return out;
    } // Vector4_inline.h:138

    /** Divides a vector4 by a scalar (Carbon multiplies by the float reciprocal) */
    static divideScalar(out, a, f)
    {
        const fDiv = f32(1 / f32(f));
        out[0] = a[0] * fDiv;
        out[1] = a[1] * fDiv;
        out[2] = a[2] * fDiv;
        out[3] = a[3] * fDiv;
        return out;
    } // Vector4_inline.h:144 (reciprocal per :97)

    /** Negates a vector4 */
    static negate(out, a)
    {
        out[0] = -a[0];
        out[1] = -a[1];
        out[2] = -a[2];
        out[3] = -a[3];
        return out;
    } // Vector4_inline.h:114

    /** Compares two vector4s for exact equality */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
    } // Vector4_inline.h:150

    /** Returns a live xyz subarray view of a vector4 (GetXYZ) */
    static viewXYZ(a)
    {
        return a.subarray(0, 3);
    } // Vector4_inline.h:162

    /** Returns the dot product of two vector4s */
    static dot(a, b)
    {
        return f32(a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]);
    } // Vector4_inline.h:180

    /**
     * Ours: gl-matrix's `vec4.squaredLength`, for consumers.
     * Modelled on: LengthSq( const Vector3& ) (math/include/Vector3_inline.h:169); Carbon's Vector4 has none.
     * @meta.cjs
     * @param {vector4} a
     * @returns {number}
     */
    static squaredLength(a)
    {
        return f32(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]);
    }

    /**
     * Ours: gl-matrix's `vec4.length`, for consumers.
     * Modelled on: Length( const Vector3& ) (math/include/Vector3_inline.h:175); Carbon's Vector4 has none.
     * @meta.cjs
     * @param {vector4} a
     * @returns {number}
     */
    static length(a)
    {
        return f32(Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2] + a[3] * a[3]));
    }

    /**
     * Ours: gl-matrix's `vec4.squaredDistance`, for consumers: the squared length of a - b, the difference a float
     * Vector4 as Carbon's `a - b` is.
     * @meta.cjs
     * @param {vector4} a
     * @param {vector4} b
     * @returns {number}
     */
    static squaredDistance(a, b)
    {
        const dx = f32(a[0] - b[0]), dy = f32(a[1] - b[1]), dz = f32(a[2] - b[2]), dw = f32(a[3] - b[3]);
        return f32(dx * dx + dy * dy + dz * dz + dw * dw);
    }

    /**
     * Ours: gl-matrix's `vec4.distance`, for consumers: the length of a - b, the difference a float Vector4 as
     * Carbon's `a - b` is.
     * @meta.cjs
     * @param {vector4} a
     * @param {vector4} b
     * @returns {number}
     */
    static distance(a, b)
    {
        const dx = f32(a[0] - b[0]), dy = f32(a[1] - b[1]), dz = f32(a[2] - b[2]), dw = f32(a[3] - b[3]);
        return f32(Math.sqrt(dx * dx + dy * dy + dz * dz + dw * dw));
    }

    /**
     * Ours: gl-matrix's `vec4.normalize`, for consumers: scales to unit length; a zero vector stays zero.
     * Modelled on: Normalize( const Vector2& ) (math/include/Vector2_inline.h:164).
     * @meta.cjs
     * @param {vector4} out - may alias a
     * @param {vector4} a
     * @returns {vector4} out
     */
    static normalize(out, a)
    {
        const x = a[0], y = a[1], z = a[2], w = a[3];
        let length = f32(Math.sqrt(x * x + y * y + z * z + w * w));
        if (length)
        {
            length = f32(1 / length);
        }
        out[0] = x * length;
        out[1] = y * length;
        out[2] = z * length;
        out[3] = w * length;
        return out;
    }

    /** Sets out to the 4D cross product of three vector4s */
    static cross(out, a, b, c)
    {
        const ax = a[0], ay = a[1], az = a[2], aw = a[3];
        const bx = b[0], by = b[1], bz = b[2], bw = b[3];
        const cx = c[0], cy = c[1], cz = c[2], cw = c[3];
        out[0] = ay * (bz * cw - cz * bw) - az * (by * cw - cy * bw) + aw * (by * cz - bz * cy);
        out[1] = -(ax * (bz * cw - cz * bw) - az * (bx * cw - cx * bw) + aw * (bx * cz - cx * bz));
        out[2] = ax * (by * cw - cy * bw) - ay * (bx * cw - cx * bw) + aw * (bx * cy - cx * by);
        out[3] = -(ax * (by * cz - cy * bz) - ay * (bx * cz - cx * bz) + az * (bx * cy - cx * by));
        return out;
    } // Vector4_inline.h:186

    /**
     * Ours: gl-matrix's `vec4.scaleAndAdd`, for consumers: a + b * s. Carbon writes it with the operators
     * (math/include/Vector4_inline.h:120, :138); the scaled vector is a float Vector4, as it is there.
     * @meta.cjs
     * @param {vector4} out - may alias a or b
     * @param {vector4} a
     * @param {vector4} b
     * @param {number} s The scale applied to b.
     * @returns {vector4} out
     */
    static scaleAndAdd(out, a, b, s)
    {
        const t = f32(s);
        out[0] = a[0] + f32(b[0] * t);
        out[1] = a[1] + f32(b[1] * t);
        out[2] = a[2] + f32(b[2] * t);
        out[3] = a[3] + f32(b[3] * t);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.lerp`, for consumers: a + (b - a) * s.
     * Modelled on: Lerp( const Vector3&, const Vector3&, float ) (math/include/Vector3_inline.h:211).
     * @meta.cjs
     * @param {vector4} out - may alias a or b
     * @param {vector4} a
     * @param {vector4} b
     * @param {number} s Interpolation amount, 0 at a and 1 at b.
     * @returns {vector4} out
     */
    static lerp(out, a, b, s)
    {
        const t = f32(s);
        const ax = a[0], ay = a[1], az = a[2], aw = a[3];
        out[0] = ax + f32(f32(b[0] - ax) * t);
        out[1] = ay + f32(f32(b[1] - ay) * t);
        out[2] = az + f32(f32(b[2] - az) * t);
        out[3] = aw + f32(f32(b[3] - aw) * t);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.max`, for consumers: the larger of each component.
     * Modelled on: Maximize (math/include/Vector3_inline.h:217), keeping the first operand on equality or an
     * unordered comparison.
     * @meta.cjs
     * @param {vector4} out - may alias a or b
     * @param {vector4} a
     * @param {vector4} b
     * @returns {vector4} out
     */
    static max(out, a, b)
    {
        const ax = a[0], ay = a[1], az = a[2], aw = a[3];
        const bx = b[0], by = b[1], bz = b[2], bw = b[3];
        out[0] = ax < bx ? bx : ax;
        out[1] = ay < by ? by : ay;
        out[2] = az < bz ? bz : az;
        out[3] = aw < bw ? bw : aw;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.min`, for consumers: the smaller of each component.
     * Modelled on: Minimize (math/include/Vector3_inline.h:223), keeping the first operand on equality or an
     * unordered comparison.
     * @meta.cjs
     * @param {vector4} out - may alias a or b
     * @param {vector4} a
     * @param {vector4} b
     * @returns {vector4} out
     */
    static min(out, a, b)
    {
        const ax = a[0], ay = a[1], az = a[2], aw = a[3];
        const bx = b[0], by = b[1], bz = b[2], bw = b[3];
        out[0] = ax > bx ? bx : ax;
        out[1] = ay > by ? by : ay;
        out[2] = az > bz ? bz : az;
        out[3] = aw > bw ? bw : aw;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.divide`, for consumers: a / b component-wise.
     * Modelled on: Vector2::operator/( const Vector2& ) (math/include/Vector2_inline.h:122); Carbon's Vector4 has
     * none.
     * @meta.cjs
     * @param {vector4} out - may alias a or b
     * @param {vector4} a
     * @param {vector4} b
     * @returns {vector4} out
     */
    static divide(out, a, b)
    {
        out[0] = a[0] / b[0];
        out[1] = a[1] / b[1];
        out[2] = a[2] / b[2];
        out[3] = a[3] / b[3];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.inverse`, for consumers: 1 / a component-wise.
     * @meta.cjs
     * @param {vector4} out - may alias a
     * @param {vector4} a
     * @returns {vector4} out
     */
    static inverse(out, a)
    {
        out[0] = 1 / a[0];
        out[1] = 1 / a[1];
        out[2] = 1 / a[2];
        out[3] = 1 / a[3];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.ceil`, for consumers: Math.ceil component-wise.
     * @meta.cjs
     * @param {vector4} out - may alias a
     * @param {vector4} a
     * @returns {vector4} out
     */
    static ceil(out, a)
    {
        out[0] = Math.ceil(a[0]);
        out[1] = Math.ceil(a[1]);
        out[2] = Math.ceil(a[2]);
        out[3] = Math.ceil(a[3]);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.floor`, for consumers: Math.floor component-wise.
     * @meta.cjs
     * @param {vector4} out - may alias a
     * @param {vector4} a
     * @returns {vector4} out
     */
    static floor(out, a)
    {
        out[0] = Math.floor(a[0]);
        out[1] = Math.floor(a[1]);
        out[2] = Math.floor(a[2]);
        out[3] = Math.floor(a[3]);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.round`, for consumers: rounds each component to the nearest integer, a half going
     * away from zero as gl-matrix 3.4's symmetric round sends it (Math.round alone sends -1.5 to -1).
     * @meta.cjs
     * @param {vector4} out - may alias a
     * @param {vector4} a
     * @returns {vector4} out
     */
    static round(out, a)
    {
        out[0] = Math.sign(a[0]) * Math.round(Math.abs(a[0]));
        out[1] = Math.sign(a[1]) * Math.round(Math.abs(a[1]));
        out[2] = Math.sign(a[2]) * Math.round(Math.abs(a[2]));
        out[3] = Math.sign(a[3]) * Math.round(Math.abs(a[3]));
        return out;
    }

    /**
     * Ours: compares two vector4s within a tolerance.
     * Modelled on: TriVectorIsIdentical (trinity/trinity/TriMath.cpp:24-27), `Vector3.equals`.
     * @meta.cjs
     * @param {vector4} v1
     * @param {vector4} v2
     * @param {number} [epsilon=1e-5] Carbon's default argument (TriMath.h:42)
     * @returns {boolean}
     */
    static equals(v1, v2, epsilon = EPSILON)
    {
        const dx = f32(v1[0] - v2[0]), dy = f32(v1[1] - v2[1]), dz = f32(v1[2] - v2[2]), dw = f32(v1[3] - v2[3]);
        return f32(dx * dx + dy * dy + dz * dz + dw * dw) < f32(epsilon * epsilon);
    }

    /**
     * Ours: gl-matrix's `vec4.transformQuat`, for consumers: rotates x, y and z by a quaternion as
     * `Vector3.transformQuat` does (Carbon's TriVectorRotateQuaternion); w is copied unchanged.
     * @meta.cjs
     * @param {vector4} out - may alias v
     * @param {vector4} v
     * @param {Float32Array} q The quaternion.
     * @returns {vector4} out
     */
    static transformQuat(out, v, q)
    {
        const w = v[3];
        Vector3.transformQuat(out, v, q);
        out[3] = w;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec4.forEach`, for consumers: runs a function over each vector4 in an array, writing each
     * result back. The function gets one scratch vector as both its output and its input.
     * @meta.cjs
     * @param {Float32Array} a The array of vectors.
     * @param {number} stride Floats between one vector and the next; 0 for 4.
     * @param {number} offset Floats to skip at the start.
     * @param {number} count Vectors to visit; 0 for all that remain.
     * @param {function(vector4, vector4, *): void} fn Called as fn(out, vector, arg).
     * @param {*} [arg] Passed to fn.
     * @returns {Float32Array} a
     */
    static forEach(a, stride, offset, count, fn, arg)
    {
        const vec = forEachVector;
        if (!stride) stride = 4;
        if (!offset) offset = 0;
        const end = count ? Math.min(count * stride + offset, a.length) : a.length;
        for (let i = offset; i < end; i += stride)
        {
            vec[0] = a[i];
            vec[1] = a[i + 1];
            vec[2] = a[i + 2];
            vec[3] = a[i + 3];
            fn(vec, vec, arg);
            a[i] = vec[0];
            a[i + 1] = vec[1];
            a[i + 2] = vec[2];
            a[i + 3] = vec[3];
        }
        return a;
    }

    /**
     * Ours: gl-matrix's `vec4.random`, for consumers: a vector of the given length in a direction uniform over the
     * 4D sphere, by Marsaglia's method: two points drawn uniformly inside the unit disc, each by rejection, the
     * second scaled to complete the first. It draws from `scalar.lcgRandom01`, so `scalar.lcgSeed` seeds it.
     * @meta.cjs
     * @param {vector4} out
     * @param {number} [scale=1] The vector's length.
     * @returns {vector4} out
     * @see Marsaglia 1972, Choosing a Point from the Surface of a Sphere (REFERENCES.md)
     */
    static random(out, scale = 1)
    {
        let v1, v2, v3, v4, s1, s2;
        do
        {
            v1 = lcgRandom01() * 2.0 - 1.0;
            v2 = lcgRandom01() * 2.0 - 1.0;
            s1 = v1 * v1 + v2 * v2;
        }
        while (s1 >= 1.0);
        do
        {
            v3 = lcgRandom01() * 2.0 - 1.0;
            v4 = lcgRandom01() * 2.0 - 1.0;
            s2 = v3 * v3 + v4 * v4;
        }
        while (s2 >= 1.0);

        const d = Math.sqrt((1.0 - s1) / s2);
        out[0] = scale * v1;
        out[1] = scale * v2;
        out[2] = scale * v3 * d;
        out[3] = scale * v4 * d;
        return out;
    }

    /**
     * Carbon: TriLinearToGamma( const Vector4& value ) (TriUtil.h:101-107)
     * Converts x, y and z; w is copied unchanged.
     * Adapted: each component goes through scalar's `linearToGamma`, which rounds it to a float as Carbon's float
     * argument does and reads the power from a table. For float components the result is the one Math.pow gave.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static linearToGamma(out, value)
    {
        const w = value[3];
        out[0] = linearToGamma(value[0]);
        out[1] = linearToGamma(value[1]);
        out[2] = linearToGamma(value[2]);
        out[3] = w;
        return out;
    } // TriUtil.h:101

    /**
     * Carbon: TriGammaToLinear( const Vector4& value ) (TriUtil.h:179-184)
     * Converts x, y and z; w is copied unchanged.
     * Adapted: each component goes through scalar's `gammaToLinear`, which rounds it to a float as Carbon's float
     * argument does and reads the power from a table. For float components the result is the one Math.pow gave.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static gammaToLinear(out, value)
    {
        const w = value[3];
        out[0] = gammaToLinear(value[0]);
        out[1] = gammaToLinear(value[1]);
        out[2] = gammaToLinear(value[2]);
        out[3] = w;
        return out;
    } // TriUtil.h:179
}

// The gamma conversions are Carbon's TriUtil functions (trinity/trinity/TriUtil.h:49-201), which Carbon overloads
// on float, Vector2, Vector3, Vector4 and Color; each type has its own here, and scalar has the float's. Vector4
// and Color are both four floats and compute the same thing, so Color's calls Vector4's. Each conversion is a float
// pow per component (XMVectorPow); native transcendental parity is not certified (see the package documentation).

const f32 = Math.fround;

/** Carbon: TriVectorIsIdentical's default epsilon, 1e-5f (Include/TriMath.h:42) */
const EPSILON = f32(1e-5);

/** The scratch vector `forEach` hands its function. */
const forEachVector = new Float32Array(4); // alloc: module scratch, made once at load
