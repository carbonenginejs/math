// Float_16: Carbon's half-precision float (math/include/Float16.h, Float16_inline.h).

// Carbon Float_16 and packed half vectors, ported from math
// (Float16.h / Float16_inline.h / src\Float16.cpp). Carbon's conversion is a branch
// conversion. The encoder runs its branches on the float's bits; the decoder reads a
// table filled once by Carbon's branches. Carbon quirks preserved deliberately:
// only 0x7fff/0xffff decode as NaN (0x7c00 decodes to 65536, not Infinity), and
// values in [65520, 131072) encode with exponent 31 rather than clamping to INF.
// Halves are JS numbers holding uint16 bit patterns; packed vectors are Uint16Arrays.
// NaN signs are preserved through typed storage on engines that retain them across
// Number boundaries. JavaScript does not guarantee that retention or a NaN payload.

/**
 * Carbon Float_16
 * @typedef {number} float16
 */
export class Float_16
{
    /**
     * Carbon: Float_16::Float32To16 (math/src/Float16.cpp:83-176)
     * Converts to the native uint16 encoding, retaining the stored float32 sign.
     * Adapted: Carbon normalizes the float to [1024, 2048) by loops and rounds it; this reads the same exponent and
     * significand from the float's bits. The result is the same for every float32.
     * @param {number} value Native float input.
     * @returns {number} Packed uint16 value.
     */
    static float32To16(value)
    {
        scratch.float32_0[0] = value;
        return encodeFloat16();
    } // Float16.cpp:83

    /**
     * Ours: `float32To16` of one element of an array. The float is read from the array and not passed, so that a
     * caller whose floats are in an array hands no number over: a double handed to a call that is not inlined is
     * put on the heap, 16 bytes a call.
     * @meta.cjs
     * @param {ArrayLike<number>} source The array that holds the float.
     * @param {number} index The float's index in it.
     * @returns {number} Packed uint16 value.
     */
    static float32To16At(source, index)
    {
        scratch.float32_0[0] = source[index];
        return encodeFloat16();
    }

    /**
     * Carbon: Float_16::Float16To32 (math/src/Float16.cpp:179-207)
     * Decodes the native half encoding; NaN sign retention depends on the JS engine.
     * Adapted: reads `decodeTable`, which holds Carbon's result for every half.
     * @param {number} value Packed uint16 value.
     * @returns {number} Float32 value; native NaN payload matching is not promised.
     */
    static float16To32(value)
    {
        return decodeTable[value & 0xffff];
    } // Float16.cpp:179

    /**
     * Ours: decodes an IEEE 754 binary16 half: an all-ones exponent is infinity, or NaN with a fraction. For
     * callers whose donor converts as IEEE (D3DX, Granny); Carbon's own half is `float16To32`, which gives the
     * same float for every other exponent.
     * @meta.cjs
     * @param {number} value Packed uint16 value.
     * @returns {number} The float.
     */
    static float16To32IEEE(value)
    {
        if ((value & 0x7c00) === 0x7c00)
        {
            if ((value & 0x3ff) !== 0) return NaN;
            return value & 0x8000 ? -Infinity : Infinity;
        }
        return decodeTable[value & 0xffff];
    }

    /** Compares two halves for exact bit equality */
    static exactEquals(a, b)
    {
        return (a & 0xffff) === (b & 0xffff);
    } // Float16_inline.h:38
}

/**
 * Private overlapping bit views; four bytes of payload, allocated once.
 * `float32To16` and `float32To16At` write the float and `encodeFloat16` reads its bits, with nothing run between.
 * Never returned or retained by callers; no callbacks or nested scratch users.
 */
const scratch = {};

scratch.float32_0 = new Float32Array(1);

scratch.uint32_0 = new Uint32Array(scratch.float32_0.buffer);

/**
 * Carbon: Float_16::Float32To16 (math/src/Float16.cpp:83-176)
 * `float32To16`'s arithmetic, for the float in `scratch.float32_0`. The float is read from the module slot and not
 * passed: this function is too long for the engine to inline, and a double handed to a call that is not inlined is
 * put on the heap, 16 bytes a call.
 * @returns {number} Packed uint16 value.
 */
function encodeFloat16()
{
    const bits = scratch.uint32_0[0];
    const sign = bits >>> 31;
    const biased = (bits >>> 23) & 0xff;

    /* Deal with special numbers: infinities and NaN */
    if (biased === 0xff)
    {
        return sign ? 0xffff : 0x7fff;
    }

    /* The 24-bit significand is Carbon's tmp, normalized to [1024, 2048), times 8192 */
    const significand = (bits & 0x7fffff) | 0x800000;

    /* Mantissa normalized, exponent encoded with excess 15 */
    let exp = biased - 112;
    const origexp = exp;

    let mantissa = significand >>> 13;
    const remainder = significand & 0x1fff;
    if ((remainder === 0x1000 && (mantissa & 1) === 1) || /* round half to even */
        (remainder > 0x1000))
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
            return sign << 15;
        }
        exp = origexp;

        /* the 13 extra bits from single precision are used for rounding */
        mantissa = significand >>> (1 - exp); /* denormalize */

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

    return ret | (sign << 15); /* Add the sign */
} // Float16.cpp:83

/**
 * Every half's float, indexed by its uint16 bits: Carbon's Float16To32 worked out once for all 65536 encodings.
 * The two NaN encodings, 0x7fff and 0xffff, are written as bits so each keeps its sign.
 */
const decodeTable = new Float32Array(0x10000); // alloc: lookup table, made once at load

// Carbon: Float_16::Float16To32 (math/src/Float16.cpp:179-207), the branch conversion, run for every half. The
// product `sgn * pow( 2, e - 15 )` is the same for a sign and exponent's 1024 halves, so it is worked out once for
// them: the same expression in the same order, and the same float for every half.
for (let u = 0; u < 0x10000; u += 1024)
{
    const e = (u & 0x7c00) >>> 10;
    const sgn = u & 0x8000 ? -1 : 1;

    if (e === 0)
    {
        const scale = sgn * Math.pow(2, -14);
        decodeTable[u] = sgn * 0; /* +0.0 or -0.0 */
        for (let m = 1; m < 1024; m++)
        {
            decodeTable[u + m] = scale * (m / 1024);
        }
    }
    else
    {
        const scale = sgn * Math.pow(2, e - 15);
        for (let m = 0; m < 1024; m++)
        {
            decodeTable[u + m] = scale * (1 + m / 1024);
        }
    }
} // Float16.cpp:179

const decodeTableBits = new Uint32Array(decodeTable.buffer);

decodeTableBits[0x7fff] = 0x7fc00000;
decodeTableBits[0xffff] = 0xffc00000;
