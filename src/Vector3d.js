// Vector3d: Destiny's double-precision vector (destiny/src/Vector3d.h).
// Storage is a plain Float64Array [x, y, z], and every function computes in double, as the donor does.
// A function that reads a vector takes any typed array, so the donor's Vector3 overloads (Vector3d.h:15, :29-30,
// :42-43, :53-54) are the same functions given a Float32Array.
// Deliberate drops: the `double*` casts (Vector3d.h:20-21) are the array itself; the compound assignment operators
// (:24-30) are covered by passing `out === a`; unary plus (:33) is `copy`; operator!= (:57) is !exactEquals; the free
// `double * Vector3d` (:52) is `scale`.

import { binOf } from "./pool.js";

/** The pool's bin of three doubles: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float64Array, 3);

/**
 * Destiny Vector3d
 * @typedef {Float64Array} vector3d
 */
export class Vector3d
{
    /**
     * Creates a zeroed vector3d.
     * @returns {vector3d}
     */
    static create()
    {
        return new Float64Array(3);
    } // Vector3d.h:12

    /**
     * Takes a Vector3d from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {vector3d} The vector, 3 doubles.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float64Array(3);
    }

    /**
     * Hands a Vector3d from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {vector3d} a The vector; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /**
     * Creates a vector3d from values.
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {vector3d}
     */
    static fromValues(x, y, z)
    {
        const out = new Float64Array(3);
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    } // Vector3d.h:16

    /**
     * Copies a vector into a vector3d: the donor's constructors from a Vector3d, a Vector3, doubles and floats.
     * @param {vector3d} out
     * @param {ArrayLike<number>} a - a Vector3d or a Vector3
     * @returns {vector3d} out
     */
    static copy(out, a)
    {
        out[0] = a[0];
        out[1] = a[1];
        out[2] = a[2];
        return out;
    } // Vector3d.h:13-15, :17

    /**
     * Ours: gl-matrix's `vec3.set`, for consumers: sets a vector3d from values.
     * @meta.cjs
     * @param {vector3d} out
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @returns {vector3d} out
     */
    static set(out, x, y, z)
    {
        out[0] = x;
        out[1] = y;
        out[2] = z;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.zero`, for consumers: sets a vector3d to (0, 0, 0), as Carbon's default constructor
     * does (destiny/src/Vector3d.h:12).
     * @meta.cjs
     * @param {vector3d} out
     * @returns {vector3d} out
     */
    static zero(out)
    {
        out[0] = 0.0;
        out[1] = 0.0;
        out[2] = 0.0;
        return out;
    }

    /**
     * Narrows a vector3d to a Vector3, each component cast to float.
     * @param {Float32Array} out - receives the Vector3
     * @param {vector3d} a
     * @returns {Float32Array} out
     */
    static asVector3(out, a)
    {
        out[0] = a[0];
        out[1] = a[1];
        out[2] = a[2];
        return out;
    } // Vector3d.h:22

    /**
     * Adds two vectors component-wise.
     * @param {vector3d} out - may alias a or b
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {vector3d} out
     */
    static add(out, a, b)
    {
        out[0] = a[0] + b[0];
        out[1] = a[1] + b[1];
        out[2] = a[2] + b[2];
        return out;
    } // Vector3d.h:39, :42, :53

    /**
     * Subtracts vector b from vector a component-wise.
     * @param {vector3d} out - may alias a or b
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {vector3d} out
     */
    static subtract(out, a, b)
    {
        out[0] = a[0] - b[0];
        out[1] = a[1] - b[1];
        out[2] = a[2] - b[2];
        return out;
    } // Vector3d.h:40, :43, :54

    /**
     * Scales a vector3d by a scalar.
     * @param {vector3d} out - may alias a
     * @param {vector3d} a
     * @param {number} c
     * @returns {vector3d} out
     */
    static scale(out, a, c)
    {
        out[0] = a[0] * c;
        out[1] = a[1] * c;
        out[2] = a[2] * c;
        return out;
    } // Vector3d.h:45

    /**
     * Ours: gl-matrix's `vec3.scaleAndAdd`, for consumers: a + b * s, in double. Carbon writes it with the
     * operators (destiny/src/Vector3d.h:39, :45).
     * @meta.cjs
     * @param {vector3d} out - may alias a or b
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {number} s The scale applied to b.
     * @returns {vector3d} out
     */
    static scaleAndAdd(out, a, b, s)
    {
        out[0] = a[0] + b[0] * s;
        out[1] = a[1] + b[1] * s;
        out[2] = a[2] + b[2] * s;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec3.lerp`, for consumers: a + (b - a) * t, in double.
     * @meta.cjs
     * @param {vector3d} out - may alias a or b
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {number} t The weight of b: 0 gives a and 1 gives b.
     * @returns {vector3d} out
     */
    static lerp(out, a, b, t)
    {
        const ax = a[0], ay = a[1], az = a[2];
        out[0] = ax + (b[0] - ax) * t;
        out[1] = ay + (b[1] - ay) * t;
        out[2] = az + (b[2] - az) * t;
        return out;
    }

    /**
     * Divides a vector3d by a scalar: multiplies by its reciprocal, as the donor does.
     * @param {vector3d} out - may alias a
     * @param {vector3d} a
     * @param {number} c
     * @returns {vector3d} out
     */
    static divideScalar(out, a, c)
    {
        c = 1.0 / c;
        out[0] = a[0] * c;
        out[1] = a[1] * c;
        out[2] = a[2] * c;
        return out;
    } // Vector3d.h:46

    /**
     * Negates a vector3d.
     * @param {vector3d} out - may alias a
     * @param {vector3d} a
     * @returns {vector3d} out
     */
    static negate(out, a)
    {
        out[0] = -a[0];
        out[1] = -a[1];
        out[2] = -a[2];
        return out;
    } // Vector3d.h:34

    /**
     * Dot product, which the donor writes as `a * b`.
     * @param {vector3d} a
     * @param {vector3d} b
     * @returns {number}
     */
    static dot(a, b)
    {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    } // Vector3d.h:49

    /**
     * Exact component equality, the donor's operator==.
     * @param {vector3d} a
     * @param {vector3d} b
     * @returns {boolean}
     */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
    } // Vector3d.h:56

    /**
     * Length of a vector3d.
     * @param {vector3d} a
     * @returns {number}
     */
    static length(a)
    {
        return Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
    } // Vector3d.h:59

    /**
     * Squared length of a vector3d.
     * @param {vector3d} a
     * @returns {number}
     */
    static squaredLength(a)
    {
        return a[0] * a[0] + a[1] * a[1] + a[2] * a[2];
    } // Vector3d.h:60

    /**
     * Ours: gl-matrix's `vec3.distance`, for consumers, in double. Carbon writes `(a - b).Length()`
     * (destiny/src/Vector3d.h:59).
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {number} The length of a - b.
     */
    static distance(a, b)
    {
        const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
        return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /**
     * Ours: gl-matrix's `vec3.squaredDistance`, for consumers, in double. Carbon writes `(a - b).LengthSq()`
     * (destiny/src/Vector3d.h:60).
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {number} The squared length of a - b.
     */
    static squaredDistance(a, b)
    {
        const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2];
        return dx * dx + dy * dy + dz * dz;
    }

    /**
     * Normalizes a vector3d by the reciprocal of its length. A zero-length vector is left as it is.
     * @param {vector3d} out - may alias a
     * @param {vector3d} a
     * @returns {vector3d} out
     */
    static normalize(out, a)
    {
        let norm = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]);
        if (norm === 0.0)
        {
            out[0] = a[0];
            out[1] = a[1];
            out[2] = a[2];
            return out;
        }
        norm = 1.0 / norm;
        out[0] = a[0] * norm;
        out[1] = a[1] * norm;
        out[2] = a[2] * norm;
        return out;
    } // Vector3d.h:61-71

    /**
     * Cross product a x b. The donor's member writes it into `a`; pass `out === a` for that.
     * @param {vector3d} out - may alias a or b
     * @param {vector3d} a
     * @param {vector3d} b
     * @returns {vector3d} out
     */
    static cross(out, a, b)
    {
        const xt = a[1] * b[2] - a[2] * b[1];
        const yt = a[2] * b[0] - a[0] * b[2];
        const zt = a[0] * b[1] - a[1] * b[0];
        out[0] = xt;
        out[1] = yt;
        out[2] = zt;
        return out;
    } // Vector3d.h:73-85
}
