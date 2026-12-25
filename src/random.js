// The C++ standard library's random engines that Carbon's maths reaches for directly.
//
// Carbon seeds `std::mt19937 randGen( seed )` in TriPerlinNoise's constructor (trinity/trinity/TriMath.cpp:1023) and
// draws seeds from `std::random_device`. JavaScript ships no such generator, and a persisted seed must reproduce the
// native sequence exactly, so the engine itself is ported. It is a callable, as Carbon uses it (`randGen()`), not a
// class.

/**
 * The standard-library engines Carbon's maths uses: `std::mt19937` and `std::random_device`.
 *
 * @type {{mt19937: function(number): function(): number, randomDevice: function(): number}}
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
            for (let index = 0; index < STATE_WORDS; index++)
            {
                const bits = state[index] & 0x80000000 | state[(index + 1) % STATE_WORDS] & 0x7fffffff;
                state[index] = state[(index + TWIST_OFFSET) % STATE_WORDS] ^ bits >>> 1 ^ (bits & 1 ? 0x9908b0df : 0);
            }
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

/**
 * Entropy for `std::random_device` consumers; never substitutes for a seeded engine.
 *
 * @returns {number} An unsigned 32-bit value from the host's cryptographic random source.
 */
random.randomDevice = function()
{
    return globalThis.crypto.getRandomValues(new Uint32Array(1))[0]; // alloc: uint32 entropy output required by crypto; no uint32 scalar math type
};
