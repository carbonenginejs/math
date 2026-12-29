// Carbon Vector2, ported literally from math (Vector2.h / Vector2_inline.h).
// Storage is a plain Float32Array [x, y]. Scalar locals that Carbon holds in a
// `float` retain selected Math.fround boundaries; other intermediates use doubles.
// Float32Array stores alone do not establish native float arithmetic parity.
// Deliberate drops: XMVECTOR interop (Vector2_inline.h:19,:25) has no JS analogue;
// operator[] (:31,:37) is native indexing; compound assignment operators are covered
// by passing `out === a`; operator!= (:146) is !exactEquals; the free
// `float * Vector2` (:152) is `scale`.

import { binOf } from "./pool.js";
import { degreesToRadians, lcgRandom01, radiansToDegrees } from "./scalar.js";
import { gammaToLinear, linearToGamma } from "./scalar.js";

/** The pool's bin of two floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 2);

/**
 * Carbon Vector2
 * @typedef {Float32Array} vector2
 */
export class Vector2
{
    /** Creates a zeroed vector2 */
    static create()
    {
        return new Float32Array(2);
    } // Vector2_inline.h:5

    /**
     * Takes a Vector2 from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The vector, 2 floats.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float32Array(2);
    }

    /**
     * Hands a Vector2 from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The vector; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /** Creates a vector2 from values */
    static fromValues(x, y)
    {
        const out = new Float32Array(2);
        out[0] = x;
        out[1] = y;
        return out;
    } // Vector2_inline.h:12

    /** Copies a vector2 */
    static copy(out, a)
    {
        out[0] = a[0];
        out[1] = a[1];
        return out;
    } // Vector2_inline.h:92

    /**
     * Clones a vector2: a new one holding its values, as Carbon copies the value type.
     * @meta.cjs
     * @param {vector2} a
     * @returns {vector2}
     */
    static clone(a)
    {
        return new Float32Array(a);
    } // Vector2.h (implicit copy)

    /**
     * Ours: gl-matrix's `vec2.set`, for consumers: sets a vector2 from values.
     * @meta.cjs
     * @param {vector2} out
     * @param {number} x
     * @param {number} y
     * @returns {vector2} out
     */
    static set(out, x, y)
    {
        out[0] = x;
        out[1] = y;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.zero`, for consumers: sets a vector2 to (0, 0), as Carbon's default constructor does
     * (math/include/Vector2_inline.h:5).
     * @meta.cjs
     * @param {vector2} out
     * @returns {vector2} out
     */
    static zero(out)
    {
        out[0] = 0;
        out[1] = 0;
        return out;
    }

    /** Adds two vector2s component-wise */
    static add(out, a, b)
    {
        out[0] = a[0] + b[0];
        out[1] = a[1] + b[1];
        return out;
    } // Vector2_inline.h:104

    /** Subtracts vector2 b from vector2 a component-wise */
    static subtract(out, a, b)
    {
        out[0] = a[0] - b[0];
        out[1] = a[1] - b[1];
        return out;
    } // Vector2_inline.h:110

    /** Multiplies two vector2s component-wise */
    static multiply(out, a, b)
    {
        out[0] = a[0] * b[0];
        out[1] = a[1] * b[1];
        return out;
    } // Vector2_inline.h:116

    /** Divides vector2 a by vector2 b component-wise */
    static divide(out, a, b)
    {
        out[0] = a[0] / b[0];
        out[1] = a[1] / b[1];
        return out;
    } // Vector2_inline.h:122

    /** Scales a vector2 by a scalar */
    static scale(out, a, f)
    {
        const s = f32(f);
        out[0] = a[0] * s;
        out[1] = a[1] * s;
        return out;
    } // Vector2_inline.h:128

    /** Divides a vector2 by a scalar (Carbon multiplies by the float reciprocal) */
    static divideScalar(out, a, f)
    {
        const fDiv = f32(1 / f32(f));
        out[0] = a[0] * fDiv;
        out[1] = a[1] * fDiv;
        return out;
    } // Vector2_inline.h:134 (reciprocal per :83)

    /** Negates a vector2 */
    static negate(out, a)
    {
        out[0] = -a[0];
        out[1] = -a[1];
        return out;
    } // Vector2_inline.h:98

    /** Compares two vector2s for exact equality */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1];
    } // Vector2_inline.h:140

    /**
     * Ours: gl-matrix's `vec2.dot`, for consumers.
     * Modelled on: Dot( const Vector3&, const Vector3& ) (math/include/Vector3_inline.h:163); Carbon's Vector2 has
     * none.
     * @meta.cjs
     * @param {vector2} a
     * @param {vector2} b
     * @returns {number}
     */
    static dot(a, b)
    {
        return f32(a[0] * b[0] + a[1] * b[1]);
    }

    /**
     * Ours: gl-matrix's `vec2.squaredLength`, for consumers.
     * Modelled on: LengthSq( const Vector3& ) (math/include/Vector3_inline.h:169); Carbon's Vector2 has none.
     * @meta.cjs
     * @param {vector2} a
     * @returns {number}
     */
    static squaredLength(a)
    {
        return f32(a[0] * a[0] + a[1] * a[1]);
    }

    /**
     * Ours: gl-matrix's `vec2.squaredDistance`, for consumers: the squared length of a - b, the difference a float
     * Vector2 as Carbon's `a - b` is.
     * @meta.cjs
     * @param {vector2} a
     * @param {vector2} b
     * @returns {number}
     */
    static squaredDistance(a, b)
    {
        const dx = f32(a[0] - b[0]), dy = f32(a[1] - b[1]);
        return f32(dx * dx + dy * dy);
    }

    /**
     * Ours: gl-matrix's `vec2.distance`, for consumers: Carbon's `Length( a - b )`
     * (math/include/Vector2_inline.h:158), the difference a float Vector2.
     * @meta.cjs
     * @param {vector2} a
     * @param {vector2} b
     * @returns {number}
     */
    static distance(a, b)
    {
        const dx = f32(a[0] - b[0]), dy = f32(a[1] - b[1]);
        return f32(Math.sqrt(dx * dx + dy * dy));
    }

    /** Returns the length of a vector2 */
    static length(a)
    {
        return f32(Math.sqrt(a[0] * a[0] + a[1] * a[1]));
    } // Vector2_inline.h:158

    /** Normalizes a vector2 (zero-length input yields zero) */
    static normalize(out, a)
    {
        const x = a[0], y = a[1];
        let length = f32(Math.sqrt(x * x + y * y));
        if (length)
        {
            length = f32(1 / length);
        }
        out[0] = x * length;
        out[1] = y * length;
        return out;
    } // Vector2_inline.h:164

    /**
     * Ours: gl-matrix's `vec2.scaleAndAdd`, for consumers: a + b * s. Carbon writes it with the operators
     * (math/include/Vector2_inline.h:104, :128); the scaled vector is a float Vector2, as it is there.
     * @meta.cjs
     * @param {vector2} out - may alias a or b
     * @param {vector2} a
     * @param {vector2} b
     * @param {number} s The scale applied to b.
     * @returns {vector2} out
     */
    static scaleAndAdd(out, a, b, s)
    {
        const t = f32(s);
        out[0] = a[0] + f32(b[0] * t);
        out[1] = a[1] + f32(b[1] * t);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.lerp`, for consumers: a + (b - a) * s.
     * Modelled on: Lerp( const Vector3&, const Vector3&, float ) (math/include/Vector3_inline.h:211).
     * @meta.cjs
     * @param {vector2} out - may alias a or b
     * @param {vector2} a
     * @param {vector2} b
     * @param {number} s Interpolation amount, 0 at a and 1 at b.
     * @returns {vector2} out
     */
    static lerp(out, a, b, s)
    {
        const t = f32(s);
        const ax = a[0], ay = a[1];
        out[0] = ax + f32(f32(b[0] - ax) * t);
        out[1] = ay + f32(f32(b[1] - ay) * t);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.max`, for consumers: the larger of each component.
     * Modelled on: Maximize (math/include/Vector3_inline.h:217), keeping the first operand on equality or an
     * unordered comparison.
     * @meta.cjs
     * @param {vector2} out - may alias a or b
     * @param {vector2} a
     * @param {vector2} b
     * @returns {vector2} out
     */
    static max(out, a, b)
    {
        const ax = a[0], ay = a[1];
        const bx = b[0], by = b[1];
        out[0] = ax < bx ? bx : ax;
        out[1] = ay < by ? by : ay;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.min`, for consumers: the smaller of each component.
     * Modelled on: Minimize (math/include/Vector3_inline.h:223), keeping the first operand on equality or an
     * unordered comparison.
     * @meta.cjs
     * @param {vector2} out - may alias a or b
     * @param {vector2} a
     * @param {vector2} b
     * @returns {vector2} out
     */
    static min(out, a, b)
    {
        const ax = a[0], ay = a[1];
        const bx = b[0], by = b[1];
        out[0] = ax > bx ? bx : ax;
        out[1] = ay > by ? by : ay;
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.inverse`, for consumers: 1 / a component-wise.
     * @meta.cjs
     * @param {vector2} out - may alias a
     * @param {vector2} a
     * @returns {vector2} out
     */
    static inverse(out, a)
    {
        out[0] = 1 / a[0];
        out[1] = 1 / a[1];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.ceil`, for consumers: Math.ceil component-wise.
     * @meta.cjs
     * @param {vector2} out - may alias a
     * @param {vector2} a
     * @returns {vector2} out
     */
    static ceil(out, a)
    {
        out[0] = Math.ceil(a[0]);
        out[1] = Math.ceil(a[1]);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.floor`, for consumers: Math.floor component-wise.
     * @meta.cjs
     * @param {vector2} out - may alias a
     * @param {vector2} a
     * @returns {vector2} out
     */
    static floor(out, a)
    {
        out[0] = Math.floor(a[0]);
        out[1] = Math.floor(a[1]);
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.round`, for consumers: rounds each component to the nearest integer, a half going
     * away from zero as gl-matrix 3.4's symmetric round sends it (Math.round alone sends -1.5 to -1).
     * @meta.cjs
     * @param {vector2} out - may alias a
     * @param {vector2} a
     * @returns {vector2} out
     */
    static round(out, a)
    {
        out[0] = Math.sign(a[0]) * Math.round(Math.abs(a[0]));
        out[1] = Math.sign(a[1]) * Math.round(Math.abs(a[1]));
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.cross`, for consumers: the cross product of two vector2s, which lies on Z, so the
     * output is a vector3 (0, 0, a.x * b.y - a.y * b.x).
     * @meta.cjs
     * @param {Float32Array} out - 3 floats
     * @param {vector2} a
     * @param {vector2} b
     * @returns {Float32Array} out
     */
    static cross(out, a, b)
    {
        const z = a[0] * b[1] - a[1] * b[0];
        out[0] = 0;
        out[1] = 0;
        out[2] = z;
        return out;
    }

    /**
     * Ours: compares two vector2s within a tolerance.
     * Modelled on: TriVectorIsIdentical (trinity/trinity/TriMath.cpp:24-27), `Vector3.equals`.
     * @meta.cjs
     * @param {vector2} v1
     * @param {vector2} v2
     * @param {number} [epsilon=1e-5] Carbon's default argument (TriMath.h:42)
     * @returns {boolean}
     */
    static equals(v1, v2, epsilon = EPSILON)
    {
        const dx = f32(v1[0] - v2[0]), dy = f32(v1[1] - v2[1]);
        return f32(dx * dx + dy * dy) < f32(epsilon * epsilon);
    }

    /**
     * Ours: gl-matrix's `vec2.rotate`, for consumers: rotates a about `origin`, counter-clockwise for a positive
     * angle with X right and Y up. The turn is the one `Matrix.fromZRotation` applies to a row vector.
     * @meta.cjs
     * @param {vector2} out - may alias a or origin
     * @param {vector2} a
     * @param {vector2} origin The point to turn about.
     * @param {number} angle Radians.
     * @returns {vector2} out
     */
    static rotate(out, a, origin, angle)
    {
        const s = Math.sin(angle), c = Math.cos(angle);
        const ox = origin[0], oy = origin[1];
        const px = a[0] - ox, py = a[1] - oy;
        out[0] = px * c - py * s + ox;
        out[1] = px * s + py * c + oy;
        return out;
    }

    /**
     * Ours: `rotate` with the angle in degrees.
     * @meta.cjs
     * @param {vector2} out - may alias a or origin
     * @param {vector2} a
     * @param {vector2} origin The point to turn about.
     * @param {number} degrees
     * @returns {vector2} out
     */
    static rotateDegrees(out, a, origin, degrees)
    {
        return Vector2.rotate(out, a, origin, degreesToRadians(degrees));
    }

    /**
     * Ours: gl-matrix's `vec2.angle`, for consumers: the unsigned angle between two vector2s, in [0, pi].
     * @meta.cjs
     * @param {vector2} a
     * @param {vector2} b
     * @returns {number} Radians.
     */
    static angle(a, b)
    {
        const ax = a[0], ay = a[1], bx = b[0], by = b[1];
        return f32(Math.abs(Math.atan2(ay * bx - ax * by, ax * bx + ay * by)));
    }

    /**
     * Ours: `angle` in degrees.
     * @meta.cjs
     * @param {vector2} a
     * @param {vector2} b
     * @returns {number} Degrees.
     */
    static angleDegrees(a, b)
    {
        return radiansToDegrees(Vector2.angle(a, b));
    }

    /**
     * Ours: gl-matrix's `vec2.signedAngle`, for consumers: the angle from a to b in (-pi, pi], positive when b is
     * counter-clockwise of a.
     * @meta.cjs
     * @param {vector2} a
     * @param {vector2} b
     * @returns {number} Radians.
     */
    static signedAngle(a, b)
    {
        const ax = a[0], ay = a[1], bx = b[0], by = b[1];
        return f32(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
    }

    /**
     * Ours: `signedAngle` in degrees.
     * @meta.cjs
     * @param {vector2} a
     * @param {vector2} b
     * @returns {number} Degrees.
     */
    static signedAngleDegrees(a, b)
    {
        return radiansToDegrees(Vector2.signedAngle(a, b));
    }

    /**
     * Ours: gl-matrix's `vec2.transformMat3`, for consumers: the point (x, y, 1) times a Matrix3, whose rows sit
     * at [0..2], [3..5] and [6..8] with the translation at [6..7]. The storage is gl-matrix's, so the result is its
     * result.
     * @meta.cjs
     * @param {vector2} out - may alias a
     * @param {vector2} a
     * @param {Float32Array} m - 9 floats
     * @returns {vector2} out
     */
    static transformMat3(out, a, m)
    {
        const x = a[0], y = a[1];
        out[0] = m[0] * x + m[3] * y + m[6];
        out[1] = m[1] * x + m[4] * y + m[7];
        return out;
    }

    /**
     * Ours: gl-matrix's `vec2.forEach`, for consumers: runs a function over each vector2 in an array, writing each
     * result back. The function gets one scratch vector as both its output and its input.
     * @meta.cjs
     * @param {Float32Array} a The array of vectors.
     * @param {number} stride Floats between one vector and the next; 0 for 2.
     * @param {number} offset Floats to skip at the start.
     * @param {number} count Vectors to visit; 0 for all that remain.
     * @param {function(vector2, vector2, *): void} fn Called as fn(out, vector, arg).
     * @param {*} [arg] Passed to fn.
     * @returns {Float32Array} a
     */
    static forEach(a, stride, offset, count, fn, arg)
    {
        const vec = forEachVector;
        if (!stride) stride = 2;
        if (!offset) offset = 0;
        const end = count ? Math.min(count * stride + offset, a.length) : a.length;
        for (let i = offset; i < end; i += stride)
        {
            vec[0] = a[i];
            vec[1] = a[i + 1];
            fn(vec, vec, arg);
            a[i] = vec[0];
            a[i + 1] = vec[1];
        }
        return a;
    }

    /**
     * Ours: gl-matrix's `vec2.random`, for consumers: a vector of the given length in a uniformly random
     * direction. It draws one number from `scalar.lcgRandom01`, so `scalar.lcgSeed` seeds it.
     * @meta.cjs
     * @param {vector2} out
     * @param {number} [scale=1] The vector's length.
     * @returns {vector2} out
     */
    static random(out, scale = 1)
    {
        const r = lcgRandom01() * 2.0 * Math.PI;
        out[0] = Math.cos(r) * scale;
        out[1] = Math.sin(r) * scale;
        return out;
    }

    /**
     * Ours: the point a + u * (b - a) + v * (c - a), as DirectXMath's `XMVectorBaryCentric`: u and v weight the
     * second and third points, as the u and v of `geometry.intersectTri` do.
     * @meta.cjs
     * @param {vector2} out - may alias any input
     * @param {vector2} a The first point, weighted 1 - u - v.
     * @param {vector2} b The second point, weighted u.
     * @param {vector2} c The third point, weighted v.
     * @param {number} u
     * @param {number} v
     * @returns {vector2} out
     */
    static barycentric(out, a, b, c, u, v)
    {
        const ax = a[0], ay = a[1];
        const x = ax + u * (b[0] - ax) + v * (c[0] - ax);
        const y = ay + u * (b[1] - ay) + v * (c[1] - ay);
        out[0] = x;
        out[1] = y;
        return out;
    }

    /**
     * Carbon: TriLinearToGamma( const Vector2& value ) (TriUtil.h:72-75)
     * Adapted: each component goes through scalar's `linearToGamma`, which rounds it to a float as Carbon's float
     * argument does and reads the power from a table. For float components the result is the one Math.pow gave.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static linearToGamma(out, value)
    {
        out[0] = linearToGamma(value[0]);
        out[1] = linearToGamma(value[1]);
        return out;
    } // TriUtil.h:72

    /**
     * Carbon: TriGammaToLinear( const Vector2& value ) (TriUtil.h:150-153)
     * Adapted: each component goes through scalar's `gammaToLinear`, which rounds it to a float as Carbon's float
     * argument does and reads the power from a table. For float components the result is the one Math.pow gave.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value
     * @returns {Float32Array} out
     */
    static gammaToLinear(out, value)
    {
        out[0] = gammaToLinear(value[0]);
        out[1] = gammaToLinear(value[1]);
        return out;
    } // TriUtil.h:150
}

// The gamma conversions are Carbon's TriUtil functions (trinity/trinity/TriUtil.h:49-201), which Carbon overloads
// on float, Vector2, Vector3, Vector4 and Color; each type has its own here, and scalar has the float's. Vector4
// and Color are both four floats and compute the same thing, so Color's calls Vector4's. Each conversion is a float
// pow per component (XMVectorPow); native transcendental parity is not certified (see the package documentation).

const f32 = Math.fround;

/** Carbon: TriVectorIsIdentical's default epsilon, 1e-5f (Include/TriMath.h:42) */
const EPSILON = f32(1e-5);

/** The scratch vector `forEach` hands its function. */
const forEachVector = new Float32Array(2); // alloc: module scratch, made once at load
