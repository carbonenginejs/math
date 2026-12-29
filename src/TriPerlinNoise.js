// TriPerlinNoise: Carbon's one-dimensional Perlin noise (trinity/trinity/include/TriMath.h:256-294).

import { random } from "./random.js";

// ------------------------------------------------------------------------------------
// Noise
// ------------------------------------------------------------------------------------

/**
 * Carbon: TriPerlinNoise (Include/TriMath.h:256-294, TriMath.cpp:1012-1061)
 * One-dimensional Perlin noise over a 256-entry gradient table filled from std::mt19937.
 * A Carbon class, so a class here: the constructor is both of Carbon's, the seeded one and,
 * with no argument, the one seeded from std::random_device (represented by host entropy).
 * TriPerlinNoise.fromSeed is the seeded one under a name.
 *
 * @see Perlin 1985, An Image Synthesizer (REFERENCES.md)
 */
export class TriPerlinNoise
{
    static TABLE_SIZE = 256;
    static TABLE_MASK = TriPerlinNoise.TABLE_SIZE - 1;

    /**
     * Carbon: TriPerlinNoise::TriPerlinNoise( uint32_t seed ) (TriMath.cpp:1021-1027)
     * Carbon: TriPerlinNoise::TriPerlinNoise() (TriMath.cpp:1029-1032), which passes std::random_device()() as the seed
     * @param {number} [seed] Unsigned 32-bit seed; host entropy when not given.
     */
    constructor(seed = random.randomDevice())
    {
        /** Carbon: m_gradients (private) */
        this._m_gradients = new Float64Array(TriPerlinNoise.TABLE_SIZE);
        this._Seed(seed);
    }

    /**
     * Carbon: TriPerlinNoise::TriPerlinNoise( uint32_t seed ) (TriMath.cpp:1021-1027)
     * @param {number} seed
     * @returns {TriPerlinNoise}
     */
    static fromSeed(seed)
    {
        return new TriPerlinNoise(seed);
    }

    /**
     * Fills m_gradients from std::mt19937( seed ), as Carbon's seeded constructor body.
     * Ours: that body as a method.
     * @param {number} seed
     */
    _Seed(seed)
    {
        const TABLE_SIZE = TriPerlinNoise.TABLE_SIZE;
        const randGen = random.mt19937(seed);
        const gradients = this._m_gradients;
        for (let i = 0; i < TABLE_SIZE; ++i)
        {
            gradients[i] = ((randGen() % (TABLE_SIZE + TABLE_SIZE)) - TABLE_SIZE) / TABLE_SIZE;
        }
    }

    /**
     * Carbon: TriPerlinNoise::operator()( double x ) const (TriMath.cpp:1034-1046)
     * Renamed: a JS object cannot be called, so Carbon's call operator is a method.
     * @param {number} x
     * @returns {number} in [-1, 1]
     */
    Sample(x)
    {
        const TABLE_MASK = TriPerlinNoise.TABLE_MASK;
        const b0 = Math.floor(x) & TABLE_MASK;
        const b1 = (b0 + 1) & TABLE_MASK;
        const rx0 = x - Math.floor(x);
        const rx1 = rx0 - 1.0;
        const v0 = rx0 * this._m_gradients[b0];
        const v1 = rx1 * this._m_gradients[b1];
        return v0 + sCurve(rx0) * (v1 - v0);
    } // TriMath.cpp:1034

    /**
     * Carbon: TriPerlinNoise::FractalSum (TriMath.cpp:1048-1061)
     * @param {number} x
     * @param {number} octaves - size_t
     * @param {number} [amplitudeScale=0.5]
     * @param {number} [frequencyScale=2]
     * @returns {number}
     */
    FractalSum(x, octaves, amplitudeScale = 0.5, frequencyScale = 2)
    {
        // The octave's x is a local the engine can hold as a raw double. The parameter itself, when a caller hands
        // it over as a number on the heap, stays one through the loop, and each octave's product is put on the heap
        // again, 16 bytes an octave.
        let octaveX = +x;
        let sum = 0.0;
        let scale = 1.0;
        for (let i = 0; i < octaves; ++i)
        {
            const val = this.Sample(octaveX);
            sum += val * scale;
            scale *= amplitudeScale;
            octaveX *= frequencyScale;
        }
        return sum;
    } // TriMath.cpp:1048

    /**
     * Carbon: PerlinNoise1D (TriMath.cpp:1063-1067)
     * Fractal sum over a fixed-seed (0) TriPerlinNoise, reproducible across runs.
     * @param {number} x
     * @param {number} invAmplitude
     * @param {number} frequency
     * @param {number} octaves - int; negative counts as 0
     * @returns {number}
     */
    static perlinNoise1D(x, invAmplitude, frequency, octaves)
    {
        if (perlinNoise1DNoise === null)
        {
            perlinNoise1DNoise = TriPerlinNoise.fromSeed(0);
        }
        return perlinNoise1DNoise.FractalSum(x, Math.max(0, octaves | 0), 1.0 / invAmplitude, frequency);
    } // TriMath.cpp:1063
}

/**
 * Carbon: SCurve (TriMath.cpp:1014-1017, anonymous namespace)
 * @param {number} t
 * @returns {number}
 */
function sCurve(t)
{
    return t * t * (3.0 - 2.0 * t);
}

/** Carbon's function-static `TriPerlinNoise noise{ 0 }`, built on first use */
let perlinNoise1DNoise = null;
