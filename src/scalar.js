// scalar: Carbon's maths on plain numbers: TriMath's typeless functions and constants
// (trinity/trinity/include/TriMath.h) and TriUtil's gamma conversions (trinity/trinity/TriUtil.h).

import { XM_PI } from "./directXMath.js";

const f32 = Math.fround;

/** Carbon: TRI_PI (Include/TriMath.h:243) */
export const PI = f32(3.141592654);

/** Carbon: TRI_1BYPI (Include/TriMath.h:244) */
export const ONE_BY_PI = f32(0.318309886);

/** Carbon: TRI_2PI (Include/TriMath.h:245) */
export const TWO_PI = f32(6.283185307);

/** Carbon: TRI_PIBY2 (Include/TriMath.h:246) */
export const PI_BY_2 = f32(1.570796327);

/** Carbon: TRI_E (Include/TriMath.h:247) */
export const E = f32(2.718281828);

/** Carbon: TRI_SQRT2 (Include/TriMath.h:248) */
export const SQRT2 = f32(1.414213562);

/** Carbon: TRI_SQRT3 (Include/TriMath.h:249) */
export const SQRT3 = f32(1.732050807);

// ------------------------------------------------------------------------------------
// Float extensions
// ------------------------------------------------------------------------------------

// TriRandomSeed/TriFloatRandom01 call the C runtime's srand/rand. This is the MSVC CRT
// generator the Windows client links (state * 214013 + 2531011, bits 16-30, RAND_MAX
// 32767, initial state 1); other platforms' CRTs produce other sequences. Carbon's state
// is per thread; JS has one thread per realm, so it is one module state, held as a uint32.
const crtRandState = new Uint32Array(1); // alloc: module state, made once at load

crtRandState[0] = 1;

const RAND_MAX = 32767;

/**
 * Carbon: TriRandomSeed (TriMath.cpp:209-212)
 * @param {number} seed - unsigned int
 */
export function crtSeed(seed)
{
    crtRandState[0] = seed;
} // TriMath.cpp:209

/**
 * The C runtime's `rand()`, which Carbon calls directly: the next integer of the stream `crtSeed` seeds and
 * `crtRandom01` draws from.
 * @returns {number} An integer in [0, 32767].
 */
export function crtRand()
{
    const state = Math.imul(crtRandState[0], 214013) + 2531011;
    crtRandState[0] = state;
    return (state >>> 16) & 0x7fff;
}

/**
 * Carbon: TriFloatRandom01 (TriMath.cpp:214-217)
 * @returns {number} rand() / RAND_MAX, in [0, 1]
 */
export function crtRandom01()
{
    return f32(f32(crtRand()) / f32(RAND_MAX));
} // TriMath.cpp:214

/**
 * Carbon: TriFloatSign (TriMath.cpp:219-226)
 * @param {number} f
 * @returns {number} -1 when f < 0, otherwise 1 (including -0 and NaN)
 */
export function sign(f)
{
    if (f < 0.0)
    {
        return -1.0;
    }
    return 1.0;
} // TriMath.cpp:219

/**
 * Carbon: TriFloatRandomGauss (TriMath.cpp:228-239)
 * Quirk (TriMath.cpp:228-239; Carbon known defect CE-482), reproduced: the guard `rand1 < 1e-100` stores the double
 * 1e-100 into a float, which rounds to 0, so a zero draw still reaches log(0) and returns an infinite
 * (or NaN) sample. The radius uses pow(r, 0.75), not Box-Muller's sqrt (pow 0.5), so the
 * spread is not the requested deviation.
 * @param {number} mu
 * @param {number} deviation
 * @returns {number}
 * @see Box and Muller 1958, A Note on the Generation of Random Normal Deviates (REFERENCES.md)
 */
export function crtRandomGauss(mu, deviation)
{
    let rand1 = crtRandom01();
    if (rand1 < 1e-100)
    {
        rand1 = f32(1e-100);
    }
    rand1 = f32(-2.0 * Math.log(rand1));
    const rand2 = f32(crtRandom01() * TWO_PI);
    return f32(mu + deviation * Math.pow(rand1, 0.75) * Math.cos(rand2));
} // TriMath.cpp:228

/**
 * Carbon: IsFinite( float value ) (TriMath.cpp:884-889)
 * @param {number} value
 * @returns {boolean} false for NaN and either infinity
 */
export function isFinite(value)
{
    return value === value && value !== Infinity && value !== -Infinity;
} // TriMath.cpp:884

/**
 * Carbon: TriClamp (TriMath.cpp:896-902)
 * @param {number} f
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clamp(f, min, max)
{
    return (f < min) ? min : ((f > max) ? max : f);
} // TriMath.cpp:896

/**
 * Carbon: ClampInt (TriMath.cpp:904-910)
 * Arguments convert to int32_t, as the C++ parameters do.
 * @param {number} f
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clampInt(f, min, max)
{
    f |= 0;
    min |= 0;
    max |= 0;
    return (f < min) ? min : ((f > max) ? max : f);
} // TriMath.cpp:904

/**
 * Carbon: ClampUInt (TriMath.cpp:912-918)
 * Arguments convert to uint32_t, as the C++ parameters do.
 * @param {number} f
 * @param {number} min
 * @param {number} max
 * @returns {number}
 */
export function clampUint(f, min, max)
{
    f >>>= 0;
    min >>>= 0;
    max >>>= 0;
    return (f < min) ? min : ((f > max) ? max : f);
} // TriMath.cpp:912

/**
 * Carbon: Lerp (TriMath.cpp:920-926)
 * @param {number} min
 * @param {number} max
 * @param {number} s
 * @returns {number} min + s * (max - min)
 */
export function lerp(min, max, s)
{
    return f32(min + s * (max - min));
} // TriMath.cpp:920

/**
 * Carbon: Hermite (TriMath.cpp:928-949)
 * Hermite segment from v1 (out-tangent r) to v2 (in-tangent l) over dt, evaluated at t.
 * @param {number} v1
 * @param {number} r
 * @param {number} v2
 * @param {number} l
 * @param {number} t
 * @param {number} dt
 * @returns {number}
 */
export function hermite(v1, r, v2, l, t, dt)
{
    const _1_T = f32(1.0 / dt);
    const _1_T2 = f32(_1_T * _1_T);
    const t2 = f32(t * t);
    const t2_T = f32(t2 * _1_T);
    const t3_T2 = f32(t2 * t * _1_T2);
    const _2t3_T3 = f32(2.0 * t3_T2 * _1_T);
    const _3t2_T2 = f32(3.0 * t2 * _1_T2);
    return f32(v1 * (_2t3_T3 - _3t2_T2 + 1.0) +
        v2 * (-_2t3_T3 + _3t2_T2) +
        r * (t3_T2 - t2_T - t2_T + t) +
        l * (t3_T2 - t2_T));
} // TriMath.cpp:928

/**
 * Carbon: Tr2CurveScalar::GetSegmentTangent, the HERMITE case (trinity/trinity/Curves/Tr2CurveScalar.cpp:414-441)
 * The slope at t of the Hermite segment `hermite` evaluates, in Carbon's float steps.
 * Adapted: takes `hermite`'s loose arguments in place of the two keys: v1 and v2 are the keys' values, r is the
 * first key's right tangent, l the second key's left tangent, t the time past the first key and dt the time between
 * the keys. Carbon's zero-length case (:424-427) returns the second key's right tangent, which is not among these
 * arguments, so it stays with the caller; dt 0 here divides by zero.
 * @param {number} v1
 * @param {number} r
 * @param {number} v2
 * @param {number} l
 * @param {number} t
 * @param {number} dt
 * @returns {number}
 */
export function hermiteDerivative(v1, r, v2, l, t, dt)
{
    const length = f32(dt);
    const inTangent = f32(r * length);
    const outTangent = f32(l * length);
    const s = f32(t / length);
    const s2 = f32(s * s);
    const m2s = f32(2.0 * s);
    const c1 = f32(6.0 * s2 - 6.0 * s);
    const c2 = -c1;
    const c4 = f32(3.0 * s2 - m2s);
    const c3 = f32(c4 - m2s + 1);
    return f32((v1 * c1 + v2 * c2 + inTangent * c3 + outTangent * c4) / length);
} // Tr2CurveScalar.cpp:414

/**
 * Carbon: TriLinearize (TriMath.cpp:951-954)
 * @param {number} min
 * @param {number} max
 * @param {number} v
 * @returns {number} (v - min) / (max - min), clamped to [0, 1]
 */
export function linearize(min, max, v)
{
    return clamp(f32((v - min) / (max - min)), 0.0, 1.0);
} // TriMath.cpp:951

/**
 * Carbon: SinSmooth (TriMath.cpp:956-961)
 * @param {number} f - in [0, 1]
 * @returns {number} in [0, 1]
 */
export function sinSmooth(f)
{
    const ret = f32(f * XM_PI - XM_PI / 2.0);
    return f32(Math.sin(ret) / 2.0 + 0.5);
} // TriMath.cpp:956

/**
 * Carbon: CubicInterpolate (TriMath.cpp:963-966)
 * Catmull-Rom through p0..p1 at s, with neighbours pm1 and p2.
 * @param {number} pm1
 * @param {number} p0
 * @param {number} p1
 * @param {number} p2
 * @param {number} s
 * @returns {number}
 * @see Catmull and Rom 1974, A Class of Local Interpolating Splines (REFERENCES.md)
 */
export function cubicInterpolate(pm1, p0, p1, p2, s)
{
    return f32(p0 + 0.5 * s * (p1 - pm1 + s * (2.0 * pm1 - 5.0 * p0 + 4.0 * p1 - p2 + s * (3.0 * (p0 - p1) + p2 - pm1))));
} // TriMath.cpp:963

// ------------------------------------------------------------------------------------
// Random functions: a small LCG, state jran
// ------------------------------------------------------------------------------------

let jran = 1234;

/**
 * Carbon: TriSrand( Be::Time seed ) (TriMath.cpp:972-975)
 * uint32_t(seed) keeps the tick count's low 32 bits; for integer ticks below 2^53 that
 * is exactly `>>> 0`, so this returns scalar.lcgSeed's call.
 * @param {number} seed - Blue ticks
 */
export function lcgSeedTime(seed)
{
    lcgSeed(seed);
} // TriMath.cpp:972

/**
 * Carbon: TriSrand( uint32_t seed ) (TriMath.cpp:977-980)
 * @param {number} seed
 */
export function lcgSeed(seed)
{
    jran = (seed >>> 0) % 714025;
} // TriMath.cpp:977

/**
 * Advances jran: jran = (jran << 12 + 150889) % 714025. jran stays below 714025, so the sum is at most
 * 2924793193, below 2^32: no 32-bit wrap, and the remainder is taken of a uint32.
 *
 * @see Press et al. 1992, Numerical Recipes in C, §7.1 (REFERENCES.md)
 */
function advanceJran()
{
    jran = ((jran * 4096 + 150889) >>> 0) % 714025;
}

/**
 * Carbon: TriRand (TriMath.cpp:982-988)
 * @returns {number} in [0, 1)
 */
export function lcgRandom01()
{
    advanceJran();
    return f32(jran / 714025.0);
} // TriMath.cpp:982

/**
 * Carbon: TriRandInt( int hi ) (TriMath.cpp:990-996)
 * `hi * jran` mixes int and uint32_t, so C++ multiplies and divides unsigned and
 * converts back to int; reproduced with 32-bit wrap.
 * @param {number} hi
 * @returns {number} in [0, hi) for 0 <= hi
 */
export function lcgRandomInt(hi)
{
    advanceJran();
    return Math.floor((Math.imul(hi | 0, jran) >>> 0) / 714025) | 0;
} // TriMath.cpp:990

/**
 * Carbon: TriRandInt( int lo, int hi ) (TriMath.cpp:998-1004)
 * Unsigned arithmetic as scalar.lcgRandomInt, then + lo with 32-bit wrap.
 * @param {number} lo
 * @param {number} hi
 * @returns {number} in [lo, hi) for lo <= hi
 */
export function lcgRandomIntRange(lo, hi)
{
    advanceJran();
    return (Math.floor((Math.imul((hi - lo) | 0, jran) >>> 0) / 714025) + (lo | 0)) | 0;
} // TriMath.cpp:998

/**
 * Carbon: TriRandGetSeed (TriMath.cpp:1006-1009)
 * @returns {number} the current jran
 */
export function lcgGetSeed()
{
    return jran;
} // TriMath.cpp:1006

// ------------------------------------------------------------------------------------
// The particle system's generator, state globalSeed
// ------------------------------------------------------------------------------------

/** RandCheap's `static CcpAtomic<uint32_t> globalSeed( rand() )`: null until the first call seeds it from `rand()`. */
let globalSeed = null;

/**
 * Carbon: Tr2ParticleSystem::RandCheap (trinity/trinity/Particle/Tr2ParticleSystem.h:145-159)
 * The minimal-standard generator, 16807 * seed mod (2^31 - 1), by the two-halves method. Its state is seeded once,
 * on the first call, from the CRT `rand()`.
 * @returns {number} An unsigned integer below 2^31.
 */
export function particleRandCheap()
{
    if (globalSeed === null) globalSeed = crtRand();
    const seed = globalSeed;
    let lo = Math.imul(16807, seed & 0xffff) >>> 0;
    const hi = Math.imul(16807, seed >>> 16) >>> 0;
    lo = (lo + ((hi & 0x7fff) << 16)) >>> 0;
    lo = (lo + (hi >>> 15)) >>> 0;
    lo = ((lo & 0x7fffffff) + (lo >>> 31)) >>> 0;
    globalSeed = lo;
    return lo;
} // Tr2ParticleSystem.h:145

/**
 * Carbon: Tr2ParticleSystem::RandFloat (trinity/trinity/Particle/Tr2ParticleSystem.h:170-174)
 * @returns {number} A float in [0, 1].
 */
export function particleRandFloat()
{
    const r = particleRandCheap() & 0x7fffffff;
    return f32(f32(r) / f32(0x7fffffff));
} // Tr2ParticleSystem.h:170

// ------------------------------------------------------------------------------------
// The standard library's distributions over a 32-bit engine such as random.mt19937
// ------------------------------------------------------------------------------------

/**
 * `std::uniform_int_distribution<int>( min, max )` over a 32-bit engine, as Carbon draws damage locators
 * (trinity/trinity/Eve/SpaceObject/Attachments/EveDamageOverlay.cpp:484). The standard leaves the algorithm to the
 * implementation; this is the Microsoft standard library's, which the Windows client runs: the result is the high
 * word of draw * range, and a draw whose low word falls under (2^32 - range) % range is drawn again.
 * @param {function(): number} engine A 32-bit engine, such as one from `random.mt19937`.
 * @param {number} min Inclusive lower bound, an int.
 * @param {number} max Inclusive upper bound, an int.
 * @returns {number} An integer in [min, max].
 */
export function uniformInt(engine, min, max)
{
    const range = (max - min + 1) >>> 0;
    // The full 32-bit range takes the draw as it is.
    if (range === 0) return (engine() + min) | 0;

    let draw = engine();
    let low = Math.imul(draw, range) >>> 0;
    if (low < range)
    {
        const threshold = (0x100000000 - range) % range;
        while (low < threshold)
        {
            draw = engine();
            low = Math.imul(draw, range) >>> 0;
        }
    }

    // The high word of the 64-bit product draw * range, from 16-bit halves: every partial sum stays below 2^53.
    const drawHi = draw >>> 16, drawLo = draw & 0xffff;
    const rangeHi = range >>> 16, rangeLo = range & 0xffff;
    const middle = drawHi * rangeLo + drawLo * rangeHi + Math.floor(drawLo * rangeLo / 0x10000);
    const high = drawHi * rangeHi + Math.floor(middle / 0x10000);
    return (high + min) | 0;
}

/**
 * `std::uniform_real_distribution<float>( min, max )` over a 32-bit engine, as Carbon draws damage sizes
 * (trinity/trinity/Eve/SpaceObject/Attachments/EveDamageOverlay.cpp:485). The standard leaves the algorithm to the
 * implementation; this is the Microsoft standard library's: the top 24 bits of one draw times 2^-24, then
 * canonical * (max - min) + min in float. It is right only for an engine that returns 32 bits a draw.
 * @param {function(): number} engine A 32-bit engine, such as one from `random.mt19937`.
 * @param {number} min Lower bound.
 * @param {number} max Upper bound.
 * @returns {number} A float in [min, max]; float rounding can reach max.
 */
export function uniformRealFloat(engine, min, max)
{
    const canonical = f32((engine() >>> 8) * 2 ** -24);
    const lower = f32(min);
    return f32(f32(canonical * f32(f32(max) - lower)) + lower);
}

/**
 * The view `dwordToFloat`, `floatToDword` and `powFloat` reinterpret through: one uint32 and the float over the
 * same bytes.
 */
const DWORD_BITS = new Uint32Array(1), DWORD_FLOAT = new Float32Array(DWORD_BITS.buffer);

// `powFloat` accepts its table's value when the value times POW_LOW and times POW_HIGH round to the same float. The
// table's largest relative error against Math.pow is 9.5e-12, over every significand and the four exponents used
// here; the margin is twice that.
const POW_LOW = 1 - 2e-11, POW_HIGH = 1 + 2e-11;

/**
 * The table `powFloat` reads for one exponent: 769 doubles, filled once at load. Elements 0 to 255 hold
 * 2^(e - 127) raised to the exponent, by a float's biased exponent e. Elements 256 to 767 hold, for each of the 128
 * equal parts of [1, 2), the four coefficients of the cubic that matches the power and its slope at the part's two
 * ends (cubic Hermite), in t, the place in the part from 0 to 1. Element 768 is the exponent.
 * @param {number} exponent The power's exponent, a float.
 * @returns {Float64Array} The table.
 */
function createPowTable(exponent)
{
    const table = new Float64Array(769); // alloc: module table, made once at load
    for (let e = 1; e < 255; e++)
    {
        table[e] = Math.pow(2 ** (e - 127), exponent);
    }
    for (let i = 0; i < 128; i++)
    {
        const m0 = 1 + i / 128, m1 = 1 + (i + 1) / 128;
        const f0 = Math.pow(m0, exponent), f1 = Math.pow(m1, exponent);
        const d0 = exponent * f0 / m0 / 128, d1 = exponent * f1 / m1 / 128;
        const o = 256 + i * 4;
        table[o] = f0;
        table[o + 1] = d0;
        table[o + 2] = 3 * (f1 - f0) - 2 * d0 - d1;
        table[o + 3] = 2 * (f0 - f1) + d0 + d1;
    }
    table[768] = exponent;
    return table;
}

/**
 * Ours: replaces the float x in `DWORD_FLOAT[0]` with `Math.fround(Math.pow(x, exponent))`, the same float for
 * every x, without the call to Math.pow for all but about one x in two thousand. The float is read from the module
 * slot and the power left there, not passed and returned: a double that crosses a call that is not inlined is put
 * on the heap, 16 bytes a call.
 *
 * A positive normal x is 2^(e - 127) times a significand in [1, 2): the table gives the first factor's power and a
 * cubic for the second's, and their product is the power to a relative 9.5e-12. That is not yet the float Math.pow
 * rounds to when it lies that near the midpoint of two floats, so the product is rounded twice, lowered and raised
 * by 2e-11: where the two floats agree, Math.pow's result lies between them and rounds the same; where they differ,
 * and for zero, a subnormal, a negative, an infinity and NaN, Math.pow is called as before.
 * @param {Float64Array} table `createPowTable( exponent )`.
 * @returns {void}
 */
function powFloat(table)
{
    const bits = DWORD_BITS[0];
    if (bits - 0x00800000 >>> 0 < 0x7f000000)
    {
        const i = 256 + (bits >>> 14 & 0x1fc);
        const t = (bits & 0xffff) * 2 ** -16;
        const power = table[bits >>> 23] * (table[i] + t * (table[i + 1] + t * (table[i + 2] + t * table[i + 3])));
        const low = f32(power * POW_LOW);
        if (low === f32(power * POW_HIGH))
        {
            DWORD_FLOAT[0] = low;
            return;
        }
    }
    DWORD_FLOAT[0] = Math.pow(DWORD_FLOAT[0], table[768]);
}

export const GAMMA_ENCODE = f32(0.454545);

export const GAMMA_DECODE = f32(2.2);

const GAMMA_ENCODE_TABLE = createPowTable(GAMMA_ENCODE), GAMMA_DECODE_TABLE = createPowTable(GAMMA_DECODE);

const SRGB_DECODE_TABLE = createPowTable(f32(2.4)), SRGB_ENCODE_TABLE = createPowTable(f32(1 / f32(2.4)));

/**
 * Carbon: TriLinearToGamma( float value ) (TriUtil.h:58-61)
 * Adapted: the power is read from a table, `powFloat`. Tolerance: none. The result is the float
 * `Math.fround(Math.pow(value, 0.454545f))` gives for every one of the 2^32 float inputs, negative, above 1,
 * infinite and NaN included; `scripts/perf/verify-colour-curves.mjs` compares them all.
 * @param {number} value - linear
 * @returns {number} pow(value, 0.454545f), gamma 2.2
 */
export function linearToGamma(value)
{
    DWORD_FLOAT[0] = value;
    powFloat(GAMMA_ENCODE_TABLE);
    return DWORD_FLOAT[0];
} // TriUtil.h:58

/**
 * Carbon: TriGammaToLinear( float value ) (TriUtil.h:136-139)
 * Adapted: the power is read from a table, `powFloat`. Tolerance: none. The result is the float
 * `Math.fround(Math.pow(value, 2.2f))` gives for every one of the 2^32 float inputs, negative, above 1, infinite
 * and NaN included; `scripts/perf/verify-colour-curves.mjs` compares them all.
 * @param {number} value - gamma 2.2
 * @returns {number} pow(value, 2.2f), linear
 */
export function gammaToLinear(value)
{
    DWORD_FLOAT[0] = value;
    powFloat(GAMMA_DECODE_TABLE);
    return DWORD_FLOAT[0];
} // TriUtil.h:136

/**
 * Ours: the float whose bits an unsigned 32-bit integer holds, as Carbon keeps float render states and annotation
 * payloads in DWORDs and reads them back by reinterpreting the bits, not converting the value.
 * @meta.cjs
 * @param {number} value Unsigned 32-bit integer holding float bits.
 * @returns {number} The float.
 */
export function dwordToFloat(value)
{
    DWORD_BITS[0] = value >>> 0;
    return DWORD_FLOAT[0];
}

/**
 * Ours: the unsigned 32-bit integer that holds a float's bits, the inverse of `dwordToFloat`. The number is rounded
 * to a float first.
 * @meta.cjs
 * @param {number} value The float.
 * @returns {number} Unsigned 32-bit integer holding the float's bits.
 */
export function floatToDword(value)
{
    DWORD_FLOAT[0] = value;
    return DWORD_BITS[0];
}

// One multiply each way: a division is several times slower than a multiply, and every Degrees form waits on it.
const DEGREES_TO_RADIANS = Math.PI / 180, RADIANS_TO_DEGREES = 180 / Math.PI;

/**
 * Ours: degrees to radians, for the Degrees forms beside Carbon's radian functions. Carbon takes radians only.
 * One multiply by PI / 180. Tolerance: stored as a float, the result is within one float step of
 * `degrees * Math.PI / 180`; `scripts/perf/verify-degrees.mjs` compares the two for every float input and a large
 * random set of doubles. The doubles themselves can differ in their last places.
 * @meta.cjs
 * @param {number} degrees
 * @returns {number} radians
 */
export function degreesToRadians(degrees)
{
    return degrees * DEGREES_TO_RADIANS;
}

/**
 * Ours: radians to degrees, for the Degrees forms beside Carbon's radian functions. Carbon takes radians only.
 * One multiply by 180 / PI. Tolerance: stored as a float, the result is within one float step of
 * `radians * 180 / Math.PI`; `scripts/perf/verify-degrees.mjs` compares the two for every float input and a large
 * random set of doubles. The doubles themselves can differ in their last places.
 * @meta.cjs
 * @param {number} radians
 * @returns {number} degrees
 */
export function radiansToDegrees(radians)
{
    return radians * RADIANS_TO_DEGREES;
}

/**
 * Ours: the smooth step of a value between two edges: 0 at or below min, 1 at or above max, and the cubic
 * t * t * (3 - 2 * t) between, t being the value's place in the range.
 * @meta.cjs
 * @param {number} a
 * @param {number} min
 * @param {number} max
 * @returns {number} in [0, 1]
 */
export function smoothStep(a, min, max)
{
    if (a <= min) return 0;
    if (a >= max) return 1;
    a = (a - min) / (max - min);
    return a * a * (3 - 2 * a);
}

/**
 * Ours: the fractional part, x - floor(x), as HLSL's `frac`: in [0, 1) for either sign.
 * @meta.cjs
 * @param {number} x
 * @returns {number} in [0, 1)
 */
export function fract(x)
{
    return x - Math.floor(x);
}

/**
 * Ours: the remainder of x / m that takes m's sign (three.js's `euclideanModulo`): for a positive m, x wrapped into
 * [0, m).
 * @meta.cjs
 * @param {number} x
 * @param {number} m
 * @returns {number}
 */
export function euclideanModulo(x, m)
{
    return ((x % m) + m) % m;
}

/**
 * Ours: x bounced between 0 and length (three.js's `pingPong`): it rises from 0 to length, falls back to 0, and
 * repeats every 2 * length.
 * @meta.cjs
 * @param {number} x
 * @param {number} [length=1]
 * @returns {number} in [0, length]
 */
export function pingPong(x, length = 1)
{
    return length - Math.abs(euclideanModulo(x, length * 2) - length);
}

/**
 * Ours: an angle wrapped to [-PI, PI]. Both ends are kept: PI stays PI and -PI stays -PI.
 * @meta.cjs
 * @param {number} radians
 * @returns {number} radians, in [-PI, PI]
 */
export function wrapAngle(radians)
{
    radians %= 2 * Math.PI;
    if (radians > Math.PI) return radians - 2 * Math.PI;
    if (radians < -Math.PI) return radians + 2 * Math.PI;
    return radians;
}

/**
 * Ours: `wrapAngle` with the angle in degrees, wrapped to [-180, 180].
 * @meta.cjs
 * @param {number} degrees
 * @returns {number} degrees, in [-180, 180]
 */
export function wrapAngleDegrees(degrees)
{
    degrees %= 360;
    if (degrees > 180) return degrees - 360;
    if (degrees < -180) return degrees + 360;
    return degrees;
}

/**
 * Carbon: Modulo2pi (destiny/src/Ball.cpp:777-807)
 * Brings two angles to within a turn of 0 and then b one turn nearer a, in double: each is reduced by `fmod` with
 * 2 * PI, keeping its sign, and then of b, b + 2PI and b - 2PI the nearest to a wins. b loses its ties: exactly
 * half a turn from a, it moves to the other side. b moves one turn at most, so two angles of opposite sign, which
 * can be up to two turns apart after the reduction, can stay more than half a turn apart.
 * Adapted: Carbon's `double& a, double& b` are one caller-owned array, since JS has no double references.
 * @param {Float64Array|number[]} out Receives [ a, b ] wrapped.
 * @param {number} a The angle b is brought near, in radians.
 * @param {number} b The angle that moves, in radians.
 * @returns {Float64Array|number[]} out
 */
export function wrapAngleNear(out, a, b)
{
    b %= _2PI_;
    a %= _2PI_;
    out[0] = a;

    if (Math.abs(b - a) < Math.abs(b + _2PI_ - a))
    {
        // Unchanged values are fine
        out[1] = Math.abs(b - a) < Math.abs(b - _2PI_ - a) ? b : b - _2PI_;
    }
    else
    {
        out[1] = Math.abs(b + _2PI_ - a) < Math.abs(b - _2PI_ - a) ? b + _2PI_ : b - _2PI_;
    }
    return out;
} // Ball.cpp:777

/** Carbon: _2PI_ (destiny/src/Ball.cpp:16) */
const _2PI_ = 6.2831853071795862;

/**
 * Ours: `wrapAngleNear` with the angles in degrees: each reduced to within 360 of 0, then b moved by 360 if that
 * brings it nearer a, with the same ties.
 * @meta.cjs
 * @param {Float64Array|number[]} out Receives [ a, b ] wrapped.
 * @param {number} a The angle b is brought near, in degrees.
 * @param {number} b The angle that moves, in degrees.
 * @returns {Float64Array|number[]} out
 */
export function wrapAngleNearDegrees(out, a, b)
{
    b %= 360;
    a %= 360;
    out[0] = a;

    if (Math.abs(b - a) < Math.abs(b + 360 - a))
    {
        out[1] = Math.abs(b - a) < Math.abs(b - 360 - a) ? b : b - 360;
    }
    else
    {
        out[1] = Math.abs(b + 360 - a) < Math.abs(b - 360 - a) ? b + 360 : b - 360;
    }
    return out;
}

/**
 * Ours: x carried from the range [a0, a1] to the range [b0, b1], linearly and without clamping (three.js's
 * `mapLinear`).
 * @meta.cjs
 * @param {number} x
 * @param {number} a0 The source range's start.
 * @param {number} a1 The source range's end.
 * @param {number} b0 The target range's start.
 * @param {number} b1 The target range's end.
 * @returns {number}
 */
export function remap(x, a0, a1, b0, b1)
{
    return b0 + (x - a0) * (b1 - b0) / (a1 - a0);
}

/**
 * Ours: a moved towards b by the fraction 1 - e^(-lambda * dt), a lerp that covers the same ground over any split
 * of the time step (three.js's `damp`).
 * @meta.cjs
 * @param {number} a The current value.
 * @param {number} b The target.
 * @param {number} lambda The rate; higher closes the gap sooner.
 * @param {number} dt The time step.
 * @returns {number}
 */
export function damp(a, b, lambda, dt)
{
    return a + (b - a) * (1 - Math.exp(-lambda * dt));
}

/**
 * Ours: the greatest common divisor of two integers, as C++'s `std::gcd`: never negative, and gcd(0, 0) is 0.
 * @meta.cjs
 * @param {number} a An integer.
 * @param {number} b An integer.
 * @returns {number}
 */
export function gcd(a, b)
{
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0)
    {
        const remainder = a % b;
        a = b;
        b = remainder;
    }
    return a;
}

/**
 * Ours: the least common multiple of two integers, as C++'s `std::lcm`, which Carbon aligns a buffer with
 * (trinity/trinity/Tr2QuadRenderer.cpp:83): never negative, and 0 when either is 0.
 * @meta.cjs
 * @param {number} a An integer.
 * @param {number} b An integer.
 * @returns {number}
 */
export function lcm(a, b)
{
    if (a === 0 || b === 0) return 0;
    return Math.abs(a) / gcd(a, b) * Math.abs(b);
}

/**
 * Ours: whether an integer is a power of two (three.js's `isPowerOfTwo`). The test is on 32 bits; 0 is not one.
 * @meta.cjs
 * @param {number} n An integer.
 * @returns {boolean}
 */
export function isPowerOfTwo(n)
{
    return (n & (n - 1)) === 0 && n !== 0;
}

/** Carbon: FLOAT_PRECISION_ERROR (blueexposure/BlueVariable.cpp:37), the default tolerance of `equals`. */
const FLOAT_PRECISION_ERROR = f32(1e-6);

/**
 * Carbon: AreEqual<Be::FLOAT> (blueexposure/BlueVariable.cpp:200-204)
 * Whether two floats differ by less than a tolerance: an absolute test, not one scaled by the values.
 * Adapted: the tolerance is an argument, defaulting to the FLOAT_PRECISION_ERROR Carbon compares with.
 * @param {number} a
 * @param {number} b
 * @param {number} [epsilon=1e-6] Carbon's FLOAT_PRECISION_ERROR (BlueVariable.cpp:37).
 * @returns {boolean}
 */
export function equals(a, b, epsilon = FLOAT_PRECISION_ERROR)
{
    const d = f32(f32(a) - f32(b));
    return Math.abs(d) < epsilon;
} // BlueVariable.cpp:200

/**
 * Carbon: Tr2CurveColorMixer::InvertLinearValue (trinity/trinity/Curves/Tr2CurveColorMixer.cpp:81-89)
 * One sRGB-encoded channel to linear, by the piecewise sRGB curve. Carbon names and comments it "linear to srgb";
 * its arithmetic is the decode. Carbon's general conversion is the 2.2 power curve, `gammaToLinear`.
 * Adapted: the power is read from a table, `powFloat`. Tolerance: none. The result is the float the same steps
 * give with `Math.pow` for every one of the 2^32 float inputs; `scripts/perf/verify-colour-curves.mjs` compares
 * them all.
 * @param {number} x - sRGB
 * @returns {number} linear, a float
 */
export function linearFromSRGB(x)
{
    x = f32(x);
    if (x < f32(0.04045))
    {
        return f32(x / f32(12.92));
    }
    DWORD_FLOAT[0] = f32(x + f32(0.055)) / f32(1.055);
    powFloat(SRGB_DECODE_TABLE);
    return DWORD_FLOAT[0];
} // Tr2CurveColorMixer.cpp:81

/**
 * Ours: one linear channel to sRGB-encoded, the inverse of `linearFromSRGB` in the same float steps. The power is
 * read from a table, `powFloat`. Tolerance: none. The result is the float the same steps give with `Math.pow` for
 * every one of the 2^32 float inputs; `scripts/perf/verify-colour-curves.mjs` compares them all.
 * @meta.cjs
 * @param {number} x - linear
 * @returns {number} sRGB, a float
 */
export function srgbFromLinear(x)
{
    x = f32(x);
    if (x < f32(0.0031308))
    {
        return f32(x * f32(12.92));
    }
    DWORD_FLOAT[0] = x;
    powFloat(SRGB_ENCODE_TABLE);
    return f32(f32(f32(1.055) * DWORD_FLOAT[0]) - f32(0.055));
}
