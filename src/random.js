// The C++ standard library's random engines that Carbon's maths reaches for directly.
//
// Carbon seeds `std::mt19937 randGen( seed )` in TriPerlinNoise's constructor (trinity/trinity/TriMath.cpp:1023) and
// draws seeds from `std::random_device`. JavaScript ships no such generator, and a persisted seed must reproduce the
// native sequence exactly, so the engine itself is ported. It is a callable, as Carbon uses it (`randGen()`), not a
// class.
//
// The distribution spawn modifiers seed a `std::minstd_rand` per placement and draw floats in [0, 1) from it through
// `std::uniform_real_distribution<float>( 0.f, 1.f )`. A placement's seed must give the native values, so that engine
// and that draw are ported too.

/**
 * The standard-library engines Carbon's maths uses: `std::mt19937`, `std::minstd_rand` and `std::random_device`.
 *
 * @type {{mt19937: function(number): function(): number, minstdRand: function(number): function(): number, createMinStdRandom: function(number): function(): number, randomDevice: function(): number}}
 */
export const random = {};

const STATE_WORDS = 624;

const TWIST_OFFSET = 397;

/**
 * Builds a seeded MT19937 engine, the standard library's `std::mt19937`.
 *
 * Source: trinity/trinity/TriMath.cpp:1021-1027 (usage)
 * Source: trinity/trinity/Curves/Tr2CurveRandomAxisRotation.cpp:122-135 (usage)
 * Carbon: TriPerlinNoise::TriPerlinNoise; Tr2CurveRandomAxisRotation::SeedChanged (consumers)
 * The donor sites consume the engine; the C++ standard defines its algorithm.
 *
 * @param {number} seed Unsigned 32-bit seed.
 * @returns {() => number} Returns the next 32-bit unsigned value on each call.
 * @see Matsumoto and Nishimura 1998, Mersenne Twister: A 623-Dimensionally Equidistributed Uniform Pseudo-Random Number Generator (REFERENCES.md)
 */
random.mt19937 = function(seed)
{
    const state = new Uint32Array(STATE_WORDS);

    state[0] = Number(seed) >>> 0;
    for (let index = 1; index < STATE_WORDS; index++)
    {
        const previous = state[index - 1] ^ state[index - 1] >>> 30;
        state[index] = Math.imul(1812433253, previous) + index >>> 0;
    }

    let cursor = STATE_WORDS;

    return function()
    {
        if (cursor >= STATE_WORDS)
        {
            // One pass over the state in three runs, so that no index needs a remainder.
            let index = 0;
            for (; index < STATE_WORDS - TWIST_OFFSET; index++)
            {
                const bits = state[index] & 0x80000000 | state[index + 1] & 0x7fffffff;
                state[index] = state[index + TWIST_OFFSET] ^ bits >>> 1 ^ (bits & 1 ? 0x9908b0df : 0);
            }
            for (; index < STATE_WORDS - 1; index++)
            {
                const bits = state[index] & 0x80000000 | state[index + 1] & 0x7fffffff;
                state[index] = state[index + TWIST_OFFSET - STATE_WORDS] ^ bits >>> 1 ^ (bits & 1 ? 0x9908b0df : 0);
            }
            const bits = state[STATE_WORDS - 1] & 0x80000000 | state[0] & 0x7fffffff;
            state[STATE_WORDS - 1] = state[TWIST_OFFSET - 1] ^ bits >>> 1 ^ (bits & 1 ? 0x9908b0df : 0);
            cursor = 0;
        }

        let value = state[cursor++];

        value ^= value >>> 11;
        value ^= value << 7 & 0x9d2c5680;
        value ^= value << 15 & 0xefc60000;
        value ^= value >>> 18;
        return value >>> 0;
    };
};

const MINSTD_MULTIPLIER = 48271;

const MINSTD_MODULUS = 2147483647;

// Schrage's quotient and remainder of the modulus by the multiplier: 2147483647 = 48271 * 44488 + 3399.
const MINSTD_QUOTIENT = 44488;

const MINSTD_REMAINDER = 3399;

/**
 * Builds a seeded `std::minstd_rand` engine: the linear congruential engine with multiplier 48271, increment 0 and
 * modulus 2^31 - 1. The seed is taken modulo the modulus, and a zero result becomes 1, as the standard requires of an
 * engine with no increment. Carbon builds the engine with no seed and then seeds it; the unseeded engine is seed 1.
 *
 * Source: trinity/trinity/Eve/SpaceObject/Utils/EveDistributionMethods/DistributionSpawnModifiers/EveDistributionSpawnModifierRandomOffset.cpp:26-35 (usage)
 * Carbon: EveDistributionSpawnModifierRandomOffset::ProcessSpawnModifier (consumer); also the LifeTimeOffset, RandomRotation and RandomScale modifiers beside it
 * The donor sites consume the engine; the C++ standard defines its algorithm ([rand.eng.lcong], [rand.predef]).
 * The step is Schrage's method, which keeps every intermediate in 32 bits: with q = 44488 and r = 3399,
 * 48271 * state mod (2^31 - 1) is 48271 * (state mod q) - r * floor(state / q), plus the modulus when that is
 * negative. Both products stay below the modulus because r < q.
 *
 * @param {number} seed Unsigned 32-bit seed.
 * @returns {() => number} Returns the next value, an integer in [1, 2147483646], on each call.
 */
random.minstdRand = function(seed)
{
    let state = (Number(seed) >>> 0) % MINSTD_MODULUS;
    if (state === 0) state = 1;

    return function()
    {
        const high = (state / MINSTD_QUOTIENT) | 0;
        const next = MINSTD_MULTIPLIER * (state - high * MINSTD_QUOTIENT) - MINSTD_REMAINDER * high;
        state = next < 0 ? next + MINSTD_MODULUS : next;
        return state;
    };
};

// generate_canonical<float, 24> over minstd_rand: the engine has R = 2147483646 values, so one draw covers the 24 bits,
// x = floor(R / 2^24) draws share each result, and a draw at or past x * 2^24 is redrawn.
const MINSTD_CANONICAL_DIVISOR = 127;

const MINSTD_CANONICAL_LIMIT = 2130706432;

/**
 * Builds a seeded generator of floats in [0, 1): `std::uniform_real_distribution<float>( 0.f, 1.f )` drawing from a
 * `std::minstd_rand`. Each value is `std::generate_canonical<float, 24>` of the engine ([rand.util.canonical]): one
 * draw less the engine's minimum, redrawn while it is in the incomplete top bucket, divided down to 24 bits and
 * scaled by 2^-24. The distribution's own step, `canonical * ( max - min ) + min`, changes nothing for 0 and 1.
 *
 * Source: trinity/trinity/Eve/SpaceObject/Utils/EveDistributionMethods/DistributionSpawnModifiers/EveDistributionSpawnModifierRandomOffset.cpp:26-27 (usage)
 * Carbon: EveDistributionSpawnModifierRandomOffset::ProcessSpawnModifier (consumer); also the LifeTimeOffset, RandomRotation and RandomScale modifiers beside it
 * The donor sites consume the distribution; this is the standard's generate_canonical as the Windows toolset's
 * library computes it.
 *
 * @param {number} seed Unsigned 32-bit seed for the engine.
 * @returns {() => number} Returns the next float in [0, 1), a multiple of 2^-24, on each call.
 */
random.createMinStdRandom = function(seed)
{
    const engine = random.minstdRand(seed);

    return function()
    {
        let value;
        do
        {
            value = engine() - 1;
        }
        while (value >= MINSTD_CANONICAL_LIMIT);
        return Math.floor(value / MINSTD_CANONICAL_DIVISOR) * 2 ** -24;
    };
};

/**
 * Entropy for `std::random_device` consumers; never substitutes for a seeded engine.
 *
 * @returns {number} An unsigned 32-bit value from the host's cryptographic random source.
 */
random.randomDevice = function()
{
    return globalThis.crypto.getRandomValues(entropy)[0];
};

/** The array `crypto.getRandomValues` fills for `randomDevice`; written before each read. */
const entropy = new Uint32Array(1); // alloc: uint32 entropy output required by crypto, made once at load
