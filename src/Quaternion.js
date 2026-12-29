import { Vector3 } from "./Vector3.js";
import { XM_PI, quaternionRotationMatrix } from "./directXMath.js";
import { binOf } from "./pool.js";
import { degreesToRadians, lcgRandom01, radiansToDegrees } from "./scalar.js";

/** The pool's bin of four floats: `alloc` pops it and `unalloc` pushes it. */
const bin = binOf(Float32Array, 4);

/**
 * Carbon Quaternion, ported literally from math
 * (Quaternion.h, Quaternion_inline.h, src\Quaternion.cpp).
 *
 * Storage is a plain Float32Array [x, y, z, w] - byte-identical to the
 * gl-matrix quat layout (comment only; nothing here calls gl-matrix).
 * Carbon composes row-vector style: `a * b` applies a first - see multiply.
 * `out` may alias inputs; locals are used wherever the C++ relied on
 * temporaries.
 *
 * C++ overloads folded by arity: rotationQuaternion(out, m) from a Matrix,
 * (out, axis, angle) from axis+angle, (out, yaw, pitch, roll) from Euler.
 *
 * @typedef {Float32Array} quaternion
 */

export class Quaternion
{
    /**
     * The DirectXMath routine Carbon calls directly on a quaternion: `fromMatrix` is XMQuaternionRotationMatrix,
     * which Carbon's attachment sets call (EveHazeSet.cpp:343, EvePlaneSet.cpp:397). See `directXMath.js`.
     * @type {{fromMatrix: typeof quaternionRotationMatrix}}
     */
    static directX = { fromMatrix: quaternionRotationMatrix };

    /**
     * Creates an identity quaternion (Carbon's default constructor)
     * @returns {quaternion}
     */
    static create()
    {
        const out = new Float32Array(4);
        out[3] = 1;
        return out;
    } // Quaternion_inline.h:7

    /**
     * Takes a Quaternion from the pool, or makes one when none waits. Ours, not Carbon's: plumbing for temporaries,
     * which Carbon keeps on the stack as value types. Its contents are whatever it last held; hand it back with
     * `unalloc`.
     * @meta.cjs
     * @returns {Float32Array} The quaternion, 4 floats.
     */
    static alloc()
    {
        return bin.length > 0 ? bin.pop() : new Float32Array(4);
    }

    /**
     * Hands a Quaternion from `alloc` back to the pool. Ours, not Carbon's: plumbing for temporaries.
     * @meta.cjs
     * @param {Float32Array} a The quaternion; the caller no longer uses it.
     * @returns {void}
     */
    static unalloc(a)
    {
        bin.push(a);
    }

    /**
     * Sets a quaternion from values
     * @param {quaternion} out
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} w
     * @returns {quaternion} out
     */
    static set(out, x, y, z, w)
    {
        out[0] = x;
        out[1] = y;
        out[2] = z;
        out[3] = w;
        return out;
    } // Quaternion_inline.h:16

    /**
     * Copies a quaternion
     * @param {quaternion} out
     * @param {quaternion} a
     * @returns {quaternion} out
     */
    static copy(out, a)
    {
        out[0] = a[0];
        out[1] = a[1];
        out[2] = a[2];
        out[3] = a[3];
        return out;
    } // Quaternion.h:11 (implicit copy)

    /**
     * Clones a quaternion
     * @param {quaternion} a
     * @returns {quaternion}
     */
    static clone(a)
    {
        return new Float32Array(a);
    } // Quaternion.h:11 (implicit copy)

    /**
     * Adds two quaternions (Carbon operator+ / operator+=)
     * @param {quaternion} out
     * @param {quaternion} a
     * @param {quaternion} b
     * @returns {quaternion} out
     */
    static add(out, a, b)
    {
        out[0] = a[0] + b[0];
        out[1] = a[1] + b[1];
        out[2] = a[2] + b[2];
        out[3] = a[3] + b[3];
        return out;
    } // Quaternion_inline.h:46

    /**
     * Subtracts b from a (Carbon operator- / operator-=)
     * @param {quaternion} out
     * @param {quaternion} a
     * @param {quaternion} b
     * @returns {quaternion} out
     */
    static subtract(out, a, b)
    {
        out[0] = a[0] - b[0];
        out[1] = a[1] - b[1];
        out[2] = a[2] - b[2];
        out[3] = a[3] - b[3];
        return out;
    } // Quaternion_inline.h:56

    /**
     * Multiplies quaternions: Carbon `a * b` (a applied first), ported literally - do not swap
     * @param {quaternion} out - may alias a or b
     * @param {quaternion} a
     * @param {quaternion} b
     * @returns {quaternion} out
     */
    static multiply(out, a, b)
    {
        const ax = a[0], ay = a[1], az = a[2], aw = a[3];
        const bx = b[0], by = b[1], bz = b[2], bw = b[3];
        out[0] = bw * ax + bx * aw + by * az - bz * ay;
        out[1] = bw * ay - bx * az + by * aw + bz * ax;
        out[2] = bw * az + bx * ay - by * ax + bz * aw;
        out[3] = bw * aw - bx * ax - by * ay - bz * az;
        return out;
    } // Quaternion_inline.h:118

    /**
     * Scales a quaternion by a scalar (Carbon operator* float; also covers float * q)
     * @param {quaternion} out
     * @param {quaternion} a
     * @param {number} f
     * @returns {quaternion} out
     */
    static scale(out, a, f)
    {
        out[0] = a[0] * f;
        out[1] = a[1] * f;
        out[2] = a[2] * f;
        out[3] = a[3] * f;
        return out;
    } // Quaternion_inline.h:73 (and :153)

    /**
     * Divides a quaternion by a scalar (Carbon operator/ float: multiplies by 1/f)
     * @param {quaternion} out
     * @param {quaternion} a
     * @param {number} f
     * @returns {quaternion} out
     */
    static divide(out, a, f)
    {
        const fDiv = 1.0 / f;
        out[0] = a[0] * fDiv;
        out[1] = a[1] * fDiv;
        out[2] = a[2] * fDiv;
        out[3] = a[3] * fDiv;
        return out;
    } // Quaternion_inline.h:83

    /**
     * Negates a quaternion (Carbon unary operator-)
     * @param {quaternion} out
     * @param {quaternion} a
     * @returns {quaternion} out
     */
    static negate(out, a)
    {
        out[0] = -a[0];
        out[1] = -a[1];
        out[2] = -a[2];
        out[3] = -a[3];
        return out;
    } // Quaternion_inline.h:100

    /**
     * Compares two quaternions exactly (Carbon operator==; != is the negation)
     * @param {quaternion} a
     * @param {quaternion} b
     * @returns {boolean}
     */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
    } // Quaternion_inline.h:141

    /**
     * Sets the identity quaternion
     * @param {quaternion} out
     * @returns {quaternion} out
     */
    static identity(out)
    {
        out[0] = 0;
        out[1] = 0;
        out[2] = 0;
        out[3] = 1;
        return out;
    } // Quaternion_inline.h:159

    /**
     * Returns the squared length of a quaternion
     * @param {quaternion} q
     * @returns {number}
     */
    static squaredLength(q)
    {
        return q[0] * q[0] + q[1] * q[1] + q[2] * q[2] + q[3] * q[3];
    } // Quaternion_inline.h:165

    /**
     * Returns the length of a quaternion
     * @param {quaternion} q
     * @returns {number}
     */
    static length(q)
    {
        return Math.sqrt(Quaternion.squaredLength(q));
    } // Quaternion_inline.h:171

    /**
     * Carbon: Normalize (math/include/Quaternion_inline.h:177-181)
     * Normalizes a quaternion (Carbon scales by 1/Length; a zero quaternion yields NaNs)
     * @param {quaternion} out
     * @param {quaternion} q
     * @returns {quaternion} out
     */
    static normalize(out, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        const l = 1.0 / Quaternion.length(q);
        out[0] = x * l;
        out[1] = y * l;
        out[2] = z * l;
        out[3] = w * l;
        return out;
    } // Quaternion_inline.h:177

    /**
     * Carbon: Inverse (math/include/Quaternion_inline.h:184-188)
     * Inverts a quaternion (conjugate over squared length)
     * @param {quaternion} out
     * @param {quaternion} q
     * @returns {quaternion} out
     */
    static invert(out, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        const l = 1.0 / Quaternion.squaredLength(q);
        out[0] = -x * l;
        out[1] = -y * l;
        out[2] = -z * l;
        out[3] = w * l;
        return out;
    } // Quaternion_inline.h:184

    /**
     * Conjugates a quaternion
     * @param {quaternion} out
     * @param {quaternion} q
     * @returns {quaternion} out
     */
    static conjugate(out, q)
    {
        out[0] = -q[0];
        out[1] = -q[1];
        out[2] = -q[2];
        out[3] = q[3];
        return out;
    } // Quaternion_inline.h:191

    /**
     * Carbon: Exp (math/include/Quaternion_inline.h:202-224)
     * Quaternion exponential (of a pure/vector quaternion; w input is ignored, as C++)
     * @param {quaternion} out
     * @param {quaternion} q
     * @returns {quaternion} out
     */
    static exp(out, q)
    {
        const norm = Math.sqrt(q[0] * q[0] + q[1] * q[1] + q[2] * q[2]);
        if (norm !== 0)
        {
            const s = Math.sin(norm);
            out[0] = s * q[0] / norm;
            out[1] = s * q[1] / norm;
            out[2] = s * q[2] / norm;
            out[3] = Math.cos(norm);
        }
        else
        {
            out[0] = 0;
            out[1] = 0;
            out[2] = 0;
            out[3] = 1;
        }
        return out;
    } // Quaternion_inline.h:202

    /**
     * Dot product of two quaternions
     * @param {quaternion} q1
     * @param {quaternion} q2
     * @returns {number}
     */
    static dot(q1, q2)
    {
        return q1[0] * q2[0] + q1[1] * q2[1] + q1[2] * q2[2] + q1[3] * q2[3];
    } // Quaternion_inline.h:226

    /**
     * Carbon: RotationQuaternion (math/include/Quaternion.h:56-58)
     * Routes Carbon's three overloads by arity, which JS sees exactly: (out, m) from a
     * Matrix [Quaternion.cpp:7], (out, axis, angle) [Quaternion_inline.h:232] and
     * (out, yaw, pitch, roll) [Quaternion.cpp:60]. Engine code calls
     * fromMatrix, setAxisAngle or
     * fromYawPitchRoll.
     * @param {quaternion} out
     * @param {Float32Array|number} a Matrix, axis, or yaw
     * @param {number} [b] Angle, or pitch
     * @param {number} [c] Roll
     * @returns {quaternion} out
     */
    static rotationQuaternion(out, a, b, c)
    {
        if (c !== undefined) return Quaternion.fromYawPitchRoll(out, a, b, c);
        if (b !== undefined) return Quaternion.setAxisAngle(out, a, b);
        return Quaternion.fromMatrix(out, a);
    }

    /**
     * Rotation quaternion from a Matrix (Carbon's 53-line branch version, ported exactly)
     * @param {quaternion} out
     * @param {Float32Array} m - matrix (16 floats, Carbon m[r][c] at [r*4+c])
     * @returns {quaternion} out
     */
    static fromMatrix(out, m)
    {
        let i, maxi;
        let maxdiag, S;

        const trace = m[0] + m[5] + m[10] + 1.0;
        if (trace > 1.0)
        {
            out[0] = (m[6] - m[9]) / (2.0 * Math.sqrt(trace));
            out[1] = (m[8] - m[2]) / (2.0 * Math.sqrt(trace));
            out[2] = (m[1] - m[4]) / (2.0 * Math.sqrt(trace));
            out[3] = Math.sqrt(trace) / 2.0;
            return out;
        }
        maxi = 0;
        maxdiag = m[0];
        for (i = 1; i < 3; i++)
        {
            if (m[i * 4 + i] > maxdiag)
            {
                maxi = i;
                maxdiag = m[i * 4 + i];
            }
        }
        switch (maxi)
        {
            case 0:
                S = 2.0 * Math.sqrt(1.0 + m[0] - m[5] - m[10]);
                out[0] = 0.25 * S;
                out[1] = (m[1] + m[4]) / S;
                out[2] = (m[2] + m[8]) / S;
                out[3] = (m[6] - m[9]) / S;
                break;
            case 1:
                S = 2.0 * Math.sqrt(1.0 + m[5] - m[0] - m[10]);
                out[0] = (m[1] + m[4]) / S;
                out[1] = 0.25 * S;
                out[2] = (m[6] + m[9]) / S;
                out[3] = (m[8] - m[2]) / S;
                break;
            case 2:
                S = 2.0 * Math.sqrt(1.0 + m[10] - m[0] - m[5]);
                out[0] = (m[2] + m[8]) / S;
                out[1] = (m[6] + m[9]) / S;
                out[2] = 0.25 * S;
                out[3] = (m[1] - m[4]) / S;
                break;
        }
        return out;
    } // Quaternion.cpp:7

    /**
     * Rotation quaternion from yaw/pitch/roll. Carbon calls
     * XMQuaternionRotationRollPitchYaw(pitch, yaw, roll); DirectXMath's documented
     * formula (half-angle products, x = cr*sp*cy + sr*cp*sy etc.) is identical to
     * Carbon's own scalar __APPLE__ branch, which is what is ported here.
     * @param {quaternion} out
     * @param {number} yaw
     * @param {number} pitch
     * @param {number} roll
     * @returns {quaternion} out
     */
    static fromYawPitchRoll(out, yaw, pitch, roll)
    {
        const sinYaw = Math.sin(yaw / 2.0);
        const cosYaw = Math.cos(yaw / 2.0);
        const sinPitch = Math.sin(pitch / 2.0);
        const cosPitch = Math.cos(pitch / 2.0);
        const sinRoll = Math.sin(roll / 2.0);
        const cosRoll = Math.cos(roll / 2.0);

        out[0] = sinYaw * cosPitch * sinRoll + cosYaw * sinPitch * cosRoll;
        out[1] = sinYaw * cosPitch * cosRoll - cosYaw * sinPitch * sinRoll;
        out[2] = cosYaw * cosPitch * sinRoll - sinYaw * sinPitch * cosRoll;
        out[3] = cosYaw * cosPitch * cosRoll + sinYaw * sinPitch * sinRoll;
        return out;
    } // Quaternion.cpp:60 (scalar branch :65-77)

    /**
     * Modelled on: RotationQuaternion (math/src/Quaternion.cpp:60)
     * Ours: `fromYawPitchRoll` with the angles in degrees.
     * @param {quaternion} out
     * @param {number} yaw
     * @param {number} pitch
     * @param {number} roll
     * @returns {quaternion} out
     */
    static fromYawPitchRollDegrees(out, yaw, pitch, roll)
    {
        return Quaternion.fromYawPitchRoll(out, degreesToRadians(yaw), degreesToRadians(pitch), degreesToRadians(roll));
    }

    /**
     * Rotation quaternion from a (normalized-internally) axis and an angle
     * @param {quaternion} out
     * @param {Float32Array} axis - 3 floats
     * @param {number} angle
     * @returns {quaternion} out
     */
    static setAxisAngle(out, axis, angle)
    {
        // Vector3 Normalize, ported from Vector3_inline.h:181 (overflow-guarded)
        const ax = axis[0], ay = axis[1], az = axis[2];
        const max = Math.max(Math.max(Math.abs(ax), Math.abs(ay)), Math.abs(az));
        const d = max ? max : 1;
        const mx = ax / d, my = ay / d, mz = az / d;
        let len = Math.sqrt(mx * mx + my * my + mz * mz);
        if (len) len = 1 / len;
        const tx = mx * len, ty = my * len, tz = mz * len;

        const s = Math.sin(angle / 2.0);
        out[0] = s * tx;
        out[1] = s * ty;
        out[2] = s * tz;
        out[3] = Math.cos(angle / 2.0);
        return out;
    } // Quaternion_inline.h:232

    /**
     * Modelled on: RotationQuaternion (math/include/Quaternion_inline.h:232)
     * Ours: `setAxisAngle` with the angle in degrees.
     * @param {quaternion} out
     * @param {Float32Array} axis - 3 floats
     * @param {number} degrees
     * @returns {quaternion} out
     */
    static setAxisAngleDegrees(out, axis, degrees)
    {
        return Quaternion.setAxisAngle(out, axis, degreesToRadians(degrees));
    }

    /**
     * Spherical linear interpolation with Carbon's exact 0.001 threshold branch
     * @param {quaternion} out
     * @param {quaternion} q1
     * @param {quaternion} q2
     * @param {number} t
     * @returns {quaternion} out
     */
    static slerp(out, q1, q2, t)
    {
        slerpT[0] = t;
        return slerpInto(out, q1, q2);
    } // Quaternion_inline.h:244

    /**
     * Extracts axis and angle: writes the raw (x, y, z) to outAxis and returns acos(w) * 2
     * @param {Float32Array} outAxis - receiving vec3
     * @param {quaternion} q
     * @returns {number} angle
     */
    static getAxisAngle(outAxis, q)
    {
        outAxis[0] = q[0];
        outAxis[1] = q[1];
        outAxis[2] = q[2];
        return Math.acos(q[3]) * 2;
    } // Quaternion_inline.h:270

    /**
     * Modelled on: Quaternion_inline.h:270
     * Ours: `getAxisAngle` with the angle returned in degrees.
     * @param {Float32Array} outAxis - receiving vec3
     * @param {quaternion} q
     * @returns {number} degrees
     */
    static getAxisAngleDegrees(outAxis, q)
    {
        return radiansToDegrees(Quaternion.getAxisAngle(outAxis, q));
    }

    // ------------------------------------------------------------------------------------
    // Quaternion extensions
    // ------------------------------------------------------------------------------------

    /**
     * Carbon: TriQuaternionDirVector (TriMath.cpp:262-269)
     * The pure unit quaternion along v's direction.
     * @param {Float32Array} out
     * @param {Float32Array} v
     * @returns {Float32Array} out
     */
    static fromDirection(out, v)
    {
        const vec3_0 = scratch.vec3_0;
        Vector3.normalize(vec3_0, v);
        out[0] = vec3_0[0];
        out[1] = vec3_0[1];
        out[2] = vec3_0[2];
        out[3] = 0.0;
        return out;
    } // TriMath.cpp:262

    /**
     * Carbon: TriQuaternionScale (TriMath.cpp:271-286)
     * @param {Float32Array} out - may alias input
     * @param {Float32Array} input - Carbon's `in`
     * @param {number} length
     * @returns {Float32Array} out
     */
    static scaleAngle(out, input, length)
    {
        if (f32(length) === 1.0)
        {
            return Quaternion.copy(out, input);
        }
        out[0] = input[0] * length;
        out[1] = input[1] * length;
        out[2] = input[2] * length;
        out[3] = input[3] * length;
        return out;
    } // TriMath.cpp:271

    /**
     * Carbon: TriQuaternionSqrt (TriMath.cpp:288-326)
     * Half the rotation of a unit quaternion about the same axis. Near a full turn
     * (w + 0.99999 < 0) it returns the pure quaternion along the axis, or (1, 0, 0, 0)
     * when the axis cannot be normalized.
     * @param {Float32Array} out - may alias q1
     * @param {Float32Array} q1
     * @returns {Float32Array} out
     */
    static sqrt(out, q1)
    {
        Quaternion.copy(out, q1);
        const magic2 = f32(out[3] + f32(0.99999));
        if (0.0 > magic2)
        {
            const vec3_0 = scratch.vec3_0;
            vec3_0[0] = out[0] * 1000000.0;
            vec3_0[1] = out[1] * 1000000.0;
            vec3_0[2] = out[2] * 1000000.0;
            Vector3.normalize(vec3_0, vec3_0);
            if (Vector3.squaredLength(vec3_0) < 0.5)
            {
                out[0] = 1.0;
                out[1] = 0.0;
                out[2] = 0.0;
                out[3] = 0.0;
            }
            else
            {
                out[0] = vec3_0[0];
                out[1] = vec3_0[1];
                out[2] = vec3_0[2];
                out[3] = 0.0;
            }
            return out;
        }
        out[3]++;
        return Quaternion.normalize(out, out);
    } // TriMath.cpp:288

    /**
     * Carbon: TriQuaternionRotationArc (TriMath.cpp:328-339)
     * The rotation taking direction v1 to direction v2 about the origin. Both are normalized first.
     * Quirk (TriMath.cpp:288-326; Carbon known defect CE-514): the square root turns `dir(v1) * conj(dir(v2))` into
     * a half turn about the cross product whenever its w is below -0.99999, so within about 0.26 degrees of
     * antiparallel v1 is taken to -v1, not to v2; with no usable cross product the half turn is about X. Reproduced.
     * @param {Float32Array} out
     * @param {Float32Array} v1
     * @param {Float32Array} v2
     * @returns {Float32Array} out
     */
    static rotationTo(out, v1, v2)
    {
        const quat_0 = scratch.quat_0;
        Quaternion.fromDirection(out, v1);
        Quaternion.fromDirection(quat_0, v2);
        Quaternion.conjugate(quat_0, quat_0);
        Quaternion.multiply(out, out, quat_0);
        return Quaternion.sqrt(out, out);
    } // TriMath.cpp:328

    /**
     * Carbon: TriQuaternionArcFromForward (TriMath.cpp:341-356)
     * @param {Float32Array} out
     * @param {Float32Array} v
     * @returns {Float32Array} out
     */
    static arcFromForward(out, v)
    {
        const vec3_0 = scratch.vec3_0;
        Vector3.normalize(vec3_0, v);
        if (vec3_0[2] < f32(0.99999))
        {
            vec3_0[2] = 1.0 - vec3_0[2];
            vec3_0[2] = Math.sqrt(vec3_0[2]);
            const div = f32(f32(0.707106781187) / vec3_0[2]);
            out[0] = vec3_0[1] * div;
            out[1] = -vec3_0[0] * div;
            out[2] = 0.0;
            out[3] = f32(0.707106781187) * vec3_0[2];
            return out;
        }
        out[0] = 1.0;
        out[1] = 0.0;
        out[2] = 0.0;
        out[3] = 0.0;
        return out;
    } // TriMath.cpp:341

    /**
     * Carbon: TriQuaternionToYawPitchRoll (TriMath.cpp:358-519)
     * Yaw in [0, 2pi[, pitch in [-pi/2, pi/2], roll in [-pi, pi]; yaw then pitch then roll
     * reproduces q.
     * Adapted: Carbon writes three `float*` outputs; JS has no float references, so they
     * land in one caller-owned array, out = [yaw, pitch, roll].
     * @param {Float32Array} out - receives [yaw, pitch, roll]
     * @param {Float32Array} q - a unit quaternion
     * @returns {Float32Array} out
     */
    static toYawPitchRoll(out, q)
    {
        const qx = q[0], qy = q[1], qz = q[2], qw = q[3];
        const invSqrtOf2 = f32(0.70710678118654752440084436210485);
        // equivalent to q * (0,0,-1,0) * q^-1
        let y = f32(2.0 * (qx * qw - qz * qy));
        let temp = f32(1.0 - y * y);
        if (temp < 0.0)
        {
            temp = 0.0;
        }
        const w = f32(Math.sqrt(temp));
        const gamma = f32(invSqrtOf2 / f32(Math.sqrt(w + 1.0)));

        if (Math.abs(y) < 1.0)
        {
            // in range
        }
        else if (y - 1.0 > 0.0)
        {
            y = 1.0;
        }
        else if (y + 1.0 < 0.0)
        {
            y = -1.0;
        }
        const phi = f32(Math.asin(y));
        const pitchX = f32(y * gamma);
        const pitchW = f32((w + 1.0) * gamma);

        // y == +-1 makes the denominator below degenerate; Carbon takes a short cut
        if (Math.abs(Math.abs(y) - 1.0) < f32(0.00001))
        {
            // combinedRoll = q * conjugate(qPitch), qPitch = (pitchX, 0, 0, pitchW)
            const quat_0 = scratch.quat_0, quat_1 = scratch.quat_1;
            quat_1[0] = -pitchX;
            quat_1[1] = 0.0;
            quat_1[2] = 0.0;
            quat_1[3] = pitchW;
            Quaternion.multiply(quat_0, q, quat_1);
            let combinedW = quat_0[3];
            if (Math.abs(combinedW) < 1.0)
            {
                // in range
            }
            else if (combinedW - 1.0 > 0.0)
            {
                combinedW = 1.0;
            }
            else if (combinedW + 1.0 < 0.0)
            {
                combinedW = -1.0;
            }
            let psi = f32(2.0 * f32(Math.acos(combinedW)));
            if (psi > XM_PI)
            {
                psi = f32(psi - XM_PI * 2.0);
            }
            if (quat_0[2] > 0.0)
            {
                psi = -psi;
            }
            out[0] = 0.0;
            out[1] = phi;
            out[2] = -psi;
            return out;
        }

        const denominator = f32(1.0 / f32(pitchX * pitchX - pitchW * pitchW));
        const yawRollX = f32((qw * pitchX - qx * pitchW) * denominator);
        let yawRollY = f32(-(qz * pitchX + qy * pitchW) * denominator);
        const yawRollZ = f32(-(qz * pitchW + qy * pitchX) * denominator);
        let yawRollW = f32((qx * pitchX - qw * pitchW) * denominator);

        // Carbon's divide-by-zero handler: a zero norm uses 0.0
        const divByZero = f32(Math.sqrt(yawRollW * yawRollW + yawRollZ * yawRollZ));
        const rollGamma = divByZero === 0.0 ? 0.0 : f32(1.0 / divByZero);
        let rollConW = f32(yawRollW * rollGamma);

        if (Math.abs(rollConW) < 1.0)
        {
            // in range
        }
        else if (rollConW - 1.0 > 0.0)
        {
            rollConW = 1.0;
        }
        else if (rollConW + 1.0 < 0.0)
        {
            rollConW = -1.0;
        }
        let psi = f32(2.0 * f32(Math.acos(rollConW)));
        if (psi > XM_PI)
        {
            psi = f32(psi - XM_PI * 2.0);
        }
        if (yawRollZ < 0.0)
        {
            psi = -psi;
        }

        // yawRoll.y must be calculated before yawRoll.w, which reads the original w
        yawRollY = f32((yawRollX * yawRollZ + yawRollY * yawRollW) * rollGamma);
        yawRollW = f32((yawRollZ * yawRollZ + yawRollW * yawRollW) * rollGamma);

        if (Math.abs(yawRollY) < 1.0)
        {
            // in range
        }
        else if (yawRollY - 1.0 > 0.0)
        {
            yawRollY = 1.0;
        }
        else if (yawRollY + 1.0 < 0.0)
        {
            yawRollY = -1.0;
        }
        let theta = f32(Math.asin(yawRollY));
        if (yawRollW < 0.0)
        {
            theta = f32(XM_PI - theta);
        }
        if (theta < 0.0)
        {
            theta = f32(theta + XM_PI);
        }

        out[0] = theta * 2.0;
        out[1] = phi;
        out[2] = psi;
        return out;
    } // TriMath.cpp:358

    /**
     * Modelled on: TriQuaternionToYawPitchRoll (TriMath.cpp:358-519)
     * Ours: `toYawPitchRoll` with the angles written in degrees.
     * @param {Float32Array} out - receives [yaw, pitch, roll]
     * @param {Float32Array} q - a unit quaternion
     * @returns {Float32Array} out
     */
    static toYawPitchRollDegrees(out, q)
    {
        Quaternion.toYawPitchRoll(out, q);
        out[0] = radiansToDegrees(out[0]);
        out[1] = radiansToDegrees(out[1]);
        out[2] = radiansToDegrees(out[2]);
        return out;
    }

    // ------------------------------------------------------------------------------------
    // Ours: gl-matrix's quat operations the port lacks, in Carbon's order
    // ------------------------------------------------------------------------------------

    /**
     * Ours: a new quaternion from four numbers, as gl-matrix's `quat.fromValues` makes it.
     * @meta.cjs
     * @param {number} x
     * @param {number} y
     * @param {number} z
     * @param {number} w
     * @returns {quaternion}
     */
    static fromValues(x, y, z, w)
    {
        return Quaternion.set(new Float32Array(4), x, y, z, w);
    }

    /**
     * Modelled on: RotationQuaternion( const Matrix& ) (math/src/Quaternion.cpp:7-57)
     * Ours: the rotation quaternion of a Matrix3 (gl-matrix's `quat.fromMat3`), by `fromMatrix`'s branches on nine
     * floats. Neither normalizes its result nor divides out a scale.
     * @meta.cjs
     * @param {quaternion} out
     * @param {ArrayLike<number>} m - Matrix3, 9 floats, row r column c at [r * 3 + c]
     * @returns {quaternion} out
     */
    static fromMatrix3(out, m)
    {
        const m00 = m[0], m01 = m[1], m02 = m[2], m10 = m[3], m11 = m[4], m12 = m[5], m20 = m[6], m21 = m[7], m22 = m[8];
        const trace = m00 + m11 + m22 + 1.0;
        if (trace > 1.0)
        {
            const root = Math.sqrt(trace);
            out[0] = (m12 - m21) / (2.0 * root);
            out[1] = (m20 - m02) / (2.0 * root);
            out[2] = (m01 - m10) / (2.0 * root);
            out[3] = root / 2.0;
            return out;
        }
        let maxi = 0;
        let maxdiag = m00;
        if (m11 > maxdiag)
        {
            maxi = 1;
            maxdiag = m11;
        }
        if (m22 > maxdiag) maxi = 2;
        if (maxi === 0)
        {
            const S = 2.0 * Math.sqrt(1.0 + m00 - m11 - m22);
            out[0] = 0.25 * S;
            out[1] = (m01 + m10) / S;
            out[2] = (m02 + m20) / S;
            out[3] = (m12 - m21) / S;
        }
        else if (maxi === 1)
        {
            const S = 2.0 * Math.sqrt(1.0 + m11 - m00 - m22);
            out[0] = (m01 + m10) / S;
            out[1] = 0.25 * S;
            out[2] = (m12 + m21) / S;
            out[3] = (m20 - m02) / S;
        }
        else
        {
            const S = 2.0 * Math.sqrt(1.0 + m22 - m00 - m11);
            out[0] = (m02 + m20) / S;
            out[1] = (m12 + m21) / S;
            out[2] = 0.25 * S;
            out[3] = (m01 - m10) / S;
        }
        return out;
    }

    /**
     * Ours: keeps x, y and z and sets the w that makes a unit quaternion (gl-matrix's `quat.calculateW`).
     * @meta.cjs
     * @param {quaternion} out
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static calculateW(out, q)
    {
        const x = q[0], y = q[1], z = q[2];
        out[0] = x;
        out[1] = y;
        out[2] = z;
        out[3] = Math.sqrt(Math.abs(1.0 - x * x - y * y - z * z));
        return out;
    }

    /**
     * Modelled on: TriVectorIsIdentical (TriMath.cpp:24-27)
     * Ours: compares within a tolerance: the length of the difference is under epsilon. A quaternion and its
     * negation are one rotation but are not equal here. gl-matrix's `quat.equals` tests each component against a
     * relative tolerance.
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {number} [epsilon=1e-5] Carbon's default (TriMath.h:40)
     * @returns {boolean}
     */
    static equals(a, b, epsilon = 1e-5)
    {
        const dx = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2], dw = a[3] - b[3];
        return dx * dx + dy * dy + dz * dz + dw * dw < epsilon * epsilon;
    }

    /**
     * Ours: the angle between the rotations of two unit quaternions (gl-matrix's `quat.getAngle`).
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {number} radians
     */
    static getAngle(a, b)
    {
        const dot = Quaternion.dot(a, b);
        return Math.acos(2 * dot * dot - 1);
    }

    /**
     * Ours: `getAngle` with the angle returned in degrees.
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @returns {number} degrees
     */
    static getAngleDegrees(a, b)
    {
        return radiansToDegrees(Quaternion.getAngle(a, b));
    }

    /**
     * Ours: a + (b - a) * t, component by component, not normalized (gl-matrix's `quat.lerp`).
     * @meta.cjs
     * @param {quaternion} out - may alias a or b
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {number} t
     * @returns {quaternion} out
     */
    static lerp(out, a, b, t)
    {
        const ax = a[0], ay = a[1], az = a[2], aw = a[3];
        out[0] = ax + t * (b[0] - ax);
        out[1] = ay + t * (b[1] - ay);
        out[2] = az + t * (b[2] - az);
        out[3] = aw + t * (b[3] - aw);
        return out;
    }

    /**
     * Ours: the natural logarithm (gl-matrix's `quat.ln`). A unit quaternion gives a pure one, which `exp` takes back.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static ln(out, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        const r = Math.sqrt(x * x + y * y + z * z);
        const t = r > 0 ? Math.atan2(r, w) / r : 0;
        out[0] = x * t;
        out[1] = y * t;
        out[2] = z * t;
        out[3] = 0.5 * Math.log(x * x + y * y + z * z + w * w);
        return out;
    }

    /**
     * Ours: a quaternion raised to a power, exp( ln( q ) * b ) (gl-matrix's `quat.pow`). Carbon's Exp takes a pure
     * quaternion, so the real part of the scaled logarithm is applied here as the factor e^w.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {ArrayLike<number>} q
     * @param {number} b
     * @returns {quaternion} out
     */
    static pow(out, q, b)
    {
        Quaternion.ln(out, q);
        const et = Math.exp(out[3] * b);
        out[0] *= b;
        out[1] *= b;
        out[2] *= b;
        Quaternion.exp(out, out);
        return Quaternion.scale(out, out, et);
    }

    /**
     * Ours: a quaternion from rotations about X, Y and Z in gl-matrix's default order, "zyx" (gl-matrix's
     * `quat.fromEuler`, which takes degrees: that is `fromEulerDegrees`). Carbon's own Euler form is
     * `fromYawPitchRoll`, another convention.
     * @meta.cjs
     * @param {quaternion} out
     * @param {number} x - radians
     * @param {number} y - radians
     * @param {number} z - radians
     * @returns {quaternion} out
     */
    static fromEuler(out, x, y, z)
    {
        const sx = Math.sin(x * 0.5), cx = Math.cos(x * 0.5);
        const sy = Math.sin(y * 0.5), cy = Math.cos(y * 0.5);
        const sz = Math.sin(z * 0.5), cz = Math.cos(z * 0.5);
        out[0] = sx * cy * cz - cx * sy * sz;
        out[1] = cx * sy * cz + sx * cy * sz;
        out[2] = cx * cy * sz - sx * sy * cz;
        out[3] = cx * cy * cz + sx * sy * sz;
        return out;
    }

    /**
     * Ours: `fromEuler` with the angles in degrees, as gl-matrix's `quat.fromEuler` takes them.
     * @meta.cjs
     * @param {quaternion} out
     * @param {number} x - degrees
     * @param {number} y - degrees
     * @param {number} z - degrees
     * @returns {quaternion} out
     */
    static fromEulerDegrees(out, x, y, z)
    {
        return Quaternion.fromEuler(out, degreesToRadians(x), degreesToRadians(y), degreesToRadians(z));
    }

    /**
     * Modelled on: Quaternion::operator* (math/include/Quaternion_inline.h:118-126)
     * Ours: rotates about X by the angle, then by q: the X rotation times q in Carbon's order, without building it.
     * gl-matrix's `quat.rotateX(out, q, angle)`.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {number} angle - radians
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static rotateXBefore(out, angle, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        const bx = Math.sin(angle * 0.5), bw = Math.cos(angle * 0.5);
        out[0] = x * bw + w * bx;
        out[1] = y * bw + z * bx;
        out[2] = z * bw - y * bx;
        out[3] = w * bw - x * bx;
        return out;
    }

    /**
     * Ours: `rotateXBefore` with the angle in degrees.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {number} degrees
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static rotateXBeforeDegrees(out, degrees, q)
    {
        return Quaternion.rotateXBefore(out, degreesToRadians(degrees), q);
    }

    /**
     * Modelled on: Quaternion::operator* (math/include/Quaternion_inline.h:118-126)
     * Ours: rotates about Y by the angle, then by q: the Y rotation times q in Carbon's order, without building it.
     * gl-matrix's `quat.rotateY(out, q, angle)`.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {number} angle - radians
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static rotateYBefore(out, angle, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        const by = Math.sin(angle * 0.5), bw = Math.cos(angle * 0.5);
        out[0] = x * bw - z * by;
        out[1] = y * bw + w * by;
        out[2] = z * bw + x * by;
        out[3] = w * bw - y * by;
        return out;
    }

    /**
     * Ours: `rotateYBefore` with the angle in degrees.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {number} degrees
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static rotateYBeforeDegrees(out, degrees, q)
    {
        return Quaternion.rotateYBefore(out, degreesToRadians(degrees), q);
    }

    /**
     * Modelled on: Quaternion::operator* (math/include/Quaternion_inline.h:118-126)
     * Ours: rotates about Z by the angle, then by q: the Z rotation times q in Carbon's order, without building it.
     * gl-matrix's `quat.rotateZ(out, q, angle)`.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {number} angle - radians
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static rotateZBefore(out, angle, q)
    {
        const x = q[0], y = q[1], z = q[2], w = q[3];
        const bz = Math.sin(angle * 0.5), bw = Math.cos(angle * 0.5);
        out[0] = x * bw + y * bz;
        out[1] = y * bw - x * bz;
        out[2] = z * bw + w * bz;
        out[3] = w * bw - z * bz;
        return out;
    }

    /**
     * Ours: `rotateZBefore` with the angle in degrees.
     * @meta.cjs
     * @param {quaternion} out - may alias q
     * @param {number} degrees
     * @param {ArrayLike<number>} q
     * @returns {quaternion} out
     */
    static rotateZBeforeDegrees(out, degrees, q)
    {
        return Quaternion.rotateZBefore(out, degreesToRadians(degrees), q);
    }

    /**
     * Ours: the unit quaternion of three perpendicular axes (gl-matrix's `quat.setAxes`): the Matrix3 whose columns
     * are right, up and the reversed view direction, through `fromMatrix3`, normalized.
     * @meta.cjs
     * @param {quaternion} out
     * @param {ArrayLike<number>} view - the direction looked along, 3 floats
     * @param {ArrayLike<number>} right - 3 floats
     * @param {ArrayLike<number>} up - 3 floats
     * @returns {quaternion} out
     */
    static setAxes(out, view, right, up)
    {
        const mat3_0 = scratch.mat3_0;
        mat3_0[0] = right[0];
        mat3_0[3] = right[1];
        mat3_0[6] = right[2];
        mat3_0[1] = up[0];
        mat3_0[4] = up[1];
        mat3_0[7] = up[2];
        mat3_0[2] = -view[0];
        mat3_0[5] = -view[1];
        mat3_0[8] = -view[2];
        return Quaternion.normalize(out, Quaternion.fromMatrix3(out, mat3_0));
    }

    /**
     * Ours: spherical interpolation through two control quaternions (gl-matrix's `quat.sqlerp`):
     * slerp( slerp( a, d, t ), slerp( b, c, t ), 2t( 1 - t ) ), each by Carbon's `slerp`.
     * @meta.cjs
     * @param {quaternion} out - may alias any input
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {ArrayLike<number>} c
     * @param {ArrayLike<number>} d
     * @param {number} t
     * @returns {quaternion} out
     */
    static sqlerp(out, a, b, c, d, t)
    {
        const quat_0 = scratch.quat_0, quat_1 = scratch.quat_1;
        slerpT[0] = t;
        slerpInto(quat_0, a, d);
        slerpInto(quat_1, b, c);
        slerpT[0] = 2 * t * (1 - t);
        return slerpInto(out, quat_0, quat_1);
    }

    /**
     * Ours: gl-matrix's `quat.random`, for consumers: a unit quaternion uniform over all rotations, by Shoemake's
     * method. It draws three numbers from `scalar.lcgRandom01`, so `scalar.lcgSeed` seeds it.
     * @meta.cjs
     * @param {quaternion} out
     * @returns {quaternion} out
     * @see Shoemake 1992, Uniform Random Rotations (REFERENCES.md)
     */
    static random(out)
    {
        const u1 = lcgRandom01();
        const u2 = lcgRandom01();
        const u3 = lcgRandom01();
        const sqrt1MinusU1 = Math.sqrt(1.0 - u1);
        const sqrtU1 = Math.sqrt(u1);
        out[0] = sqrt1MinusU1 * Math.sin(2.0 * Math.PI * u2);
        out[1] = sqrt1MinusU1 * Math.cos(2.0 * Math.PI * u2);
        out[2] = sqrtU1 * Math.sin(2.0 * Math.PI * u3);
        out[3] = sqrtU1 * Math.cos(2.0 * Math.PI * u3);
        return out;
    }

    /**
     * Ours: the normalized linear interpolation of two quaternions, a cheaper stand-in for `slerp` that follows the
     * same arc at a speed that is not constant.
     * Modelled on: Slerp (math/include/Quaternion_inline.h:244-265), whose near-parallel branch is this lerp: when
     * the dot product is negative b is negated, so the shorter arc is taken as `slerp` takes it. Opposite
     * quaternions (a and -a are the same rotation) therefore give a, not a zero length.
     * @meta.cjs
     * @param {quaternion} out - may alias a or b
     * @param {ArrayLike<number>} a
     * @param {ArrayLike<number>} b
     * @param {number} t Interpolation amount, 0 at a and 1 at b.
     * @returns {quaternion} out Unit length.
     */
    static nlerp(out, a, b, t)
    {
        const ax = a[0], ay = a[1], az = a[2], aw = a[3];
        const bx = b[0], by = b[1], bz = b[2], bw = b[3];
        const u = ax * bx + ay * by + az * bz + aw * bw < 0.0 ? -t : t;
        const temp = 1.0 - t;
        const x = temp * ax + u * bx;
        const y = temp * ay + u * by;
        const z = temp * az + u * bz;
        const w = temp * aw + u * bw;
        const l = 1.0 / Math.sqrt(x * x + y * y + z * z + w * w);
        out[0] = x * l;
        out[1] = y * l;
        out[2] = z * l;
        out[3] = w * l;
        return out;
    }
}

/**
 * Carbon: Slerp (math/include/Quaternion_inline.h:244-265)
 * Spherical linear interpolation by the t in `slerpT`: `slerp`'s arithmetic. t is read from the module slot and not
 * passed, so that no caller has to put it on the heap to hand it over.
 * @param {quaternion} out Receiving quaternion; may be q1 or q2.
 * @param {quaternion} q1 The quaternion at t = 0.
 * @param {quaternion} q2 The quaternion at t = 1.
 * @returns {quaternion} out
 */
function slerpInto(out, q1, q2)
{
    const t = slerpT[0];
    let epsilon = 1.0;
    let temp = 1.0 - t;
    let u = t;
    let dot = Quaternion.dot(q1, q2);
    if (dot < 0.0)
    {
        epsilon = -1.0;
        dot = -dot;
    }
    if (1.0 - dot > 0.001)
    {
        const theta = Math.acos(dot);
        temp = Math.sin(theta * temp) / Math.sin(theta);
        u = Math.sin(theta * u) / Math.sin(theta);
    }
    const x1 = q1[0], y1 = q1[1], z1 = q1[2], w1 = q1[3];
    out[0] = temp * x1 + epsilon * u * q2[0];
    out[1] = temp * y1 + epsilon * u * q2[1];
    out[2] = temp * z1 + epsilon * u * q2[2];
    out[3] = temp * w1 + epsilon * u * q2[3];
    return out;
} // Quaternion_inline.h:244

// The t slerpInto interpolates by, set by its callers. It is not passed as a number: a double handed to a call that
// is not inlined is put on the heap, 16 bytes a call, and one that arrives that way keeps `u` there too.
const slerpT = new Float64Array(1);

const f32 = Math.fround;

const scratch = {
    vec3_0: new Float32Array(3),
    quat_0: new Float32Array(4),
    quat_1: new Float32Array(4),
    mat3_0: new Float32Array(9)
};
