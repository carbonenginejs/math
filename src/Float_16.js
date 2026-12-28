// Float_16: Carbon's half-precision float (math/include/Float16.h, Float16_inline.h).

// Carbon Float_16 and packed half vectors, ported literally from math
// (Float16.h / Float16_inline.h / src\Float16.cpp). Carbon's conversion is a branch
// conversion (no bit tables). Carbon quirks preserved deliberately:
// only 0x7fff/0xffff decode as NaN (0x7c00 decodes to 65536, not Infinity), and
// values in [65520, 131072) encode with exponent 31 rather than clamping to INF.
// Halves are JS numbers holding uint16 bit patterns; packed vectors are Uint16Arrays.
// NaN signs are preserved through typed storage on engines that retain them across
// Number boundaries. JavaScript does not guarantee that retention or a NaN payload.

const f32 = Math.fround;

/**
 * Carbon Float_16
 * @typedef {number} float16
 */
export class Float_16
{
    /**
     * Carbon: Float_16::Float32To16 (math/src/Float16.cpp:83-176)
     * Converts to the native uint16 encoding, retaining the stored float32 sign.
     * @param {number} value Native float input.
     * @returns {number} Packed uint16 value.
     */
    static float32To16(value)
    {
        const inF = f32(value);
        const sign = (inF < 0 || Object.is(inF, -0)) ? 1 : 0;
        let tmp = Math.abs(inF);
        let exp = 0;

        /* Deal with special numbers */
        if (inF === Infinity || inF === -Infinity)
        {
            return sign ? 0xffff : 0x7fff;
        }
        if (Number.isNaN(inF))
        {
            scratch.float32_0[0] = value;
            return scratch.uint32_0[0] >>> 31 ? 0xffff : 0x7fff;
        }
        if (inF === 0)
        {
            return sign ? 0x8000 : 0x0000;
        }

        if (tmp < 1024)
        {
            do
            {
                tmp *= 2;
                exp--;
            } while (tmp < 1024);
        }
        else if (tmp >= 2048)
        {
            do
            {
                tmp /= 2;
                exp++;
            } while (tmp >= 2048);
        }

        exp += 10; /* Normalize the mantissa */
        exp += 15; /* Exponent is encoded with excess 15 */

        const origexp = exp;

        let mantissa = Math.floor(tmp);
        if ((tmp - mantissa === 0.5 && mantissa % 2 === 1) || /* round half to even */
            (tmp - mantissa > 0.5))
        {
            mantissa++; /* round to nearest, away from zero */
        }
        if (mantissa === 2048)
        {
            mantissa = 1024;
            exp++;
        }

        let ret;
        if (exp > 31)
        {
            /* too big */
            ret = 0x7fff; /* INF */
        }
        else if (exp <= 0)
        {
            /* Denormalized half float */

            /* return 0x0000 (=0.0) for numbers too small to represent in half floats */
            if (exp < -11)
            {
                return sign ? 0x8000 : 0x0000;
            }
            exp = origexp;

            /* the 13 extra bits from single precision are used for rounding */
            mantissa = Math.floor(tmp * 8192);
            mantissa = mantissa >>> (1 - exp); /* denormalize */

            mantissa -= ~(mantissa >>> 13) & 1; /* round half to even */
            /* remove 13 least significant bits to get half float precision */
            mantissa = mantissa >>> 12;
            const rounding = mantissa & 1;
            mantissa = mantissa >>> 1;

            ret = mantissa + rounding;
        }
        else
        {
            ret = (exp << 10) | (mantissa & 0x3ff);
        }

        ret |= sign << 15; /* Add the sign */
        return ret >>> 0;
    } // Float16.cpp:83

    /**
     * Carbon: Float_16::Float16To32 (math/src/Float16.cpp:179-207)
     * Decodes the native half encoding; NaN sign retention depends on the JS engine.
     * @param {number} value Packed uint16 value.
     * @returns {number} Float32 value; native NaN payload matching is not promised.
     */
    static float16To32(value)
    {
        const u = value & 0xffff;
        const s = u & 0x8000;
        const e = (u & 0x7c00) >>> 10;
        const m = u & 0x3ff;
        const sgn = s ? -1 : 1;

        if ((u & ~0x8000 & 0xffff) === 0x7fff)
        {
            scratch.uint32_0[0] = s ? 0xffc00000 : 0x7fc00000;
            return scratch.float32_0[0];
        }

        if (e === 0)
        {
            if (m === 0)
            {
                return sgn * 0; /* +0.0 or -0.0 */
            }
            return f32(sgn * Math.pow(2, -14) * (m / 1024));
        }
        return f32(sgn * Math.pow(2, e - 15) * (1 + m / 1024));
    } // Float16.cpp:179

    /**
     * Ours: decodes an IEEE 754 binary16 half: an all-ones exponent is infinity, or NaN with a fraction. For
     * callers whose donor converts as IEEE (D3DX, Granny); Carbon's own half is `float16To32`.
     * @meta.cjs
     * @param {number} value Packed uint16 value.
     * @returns {number} The float.
     */
    static float16To32IEEE(value)
    {
        const sign = value & 0x8000 ? -1 : 1, exponent = (value >> 10) & 0x1f, fraction = value & 0x3ff;

        if (exponent === 0x1f) return fraction === 0 ? sign * Infinity : NaN;
        if (exponent === 0) return sign * fraction * 2 ** -24;
        return sign * (0x400 + fraction) * 2 ** (exponent - 25);
    }

    /** Compares two halves for exact bit equality */
    static exactEquals(a, b)
    {
        return (a & 0xffff) === (b & 0xffff);
    } // Float16_inline.h:38
}

/**
 * Private overlapping bit views; four bytes of payload, allocated once.
 * Dirty on entry: each codec writes before reading and caches values before reuse.
 * Never returned or retained by callers; no callbacks or nested scratch users.
 */
const scratch = {};

scratch.float32_0 = new Float32Array(1);

scratch.uint32_0 = new Uint32Array(scratch.float32_0.buffer);
