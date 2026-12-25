// Ours: a 3x3 matrix. Carbon's maths has no 3x3 type; the format readers had gl-matrix's mat3, whose storage this
// keeps: nine floats, Carbon's row-major basis rows at [0..2], [3..5] and [6..8]. Only what the readers use is here;
// the rest of gl-matrix's mat3 operations are the class map's gaps.

/**
 * Ours: a 3x3 matrix, nine floats.
 * @typedef {Float32Array} matrix3
 */
export class Matrix3
{
    /**
     * Ours: the identity, as gl-matrix's `mat3.create` makes it.
     * @meta.cjs
     * @returns {matrix3}
     */
    static create()
    {
        const out = new Float32Array(9);
        out[0] = 1;
        out[4] = 1;
        out[8] = 1;
        return out;
    }

    /**
     * Ours: copies a matrix3.
     * @meta.cjs
     * @param {matrix3} out
     * @param {ArrayLike<number>} a
     * @returns {matrix3} out
     */
    static copy(out, a)
    {
        for (let i = 0; i < 9; i++) out[i] = a[i];
        return out;
    }

    /**
     * Ours: a new matrix3 holding a copy, as gl-matrix's `mat3.clone` makes it.
     * @meta.cjs
     * @param {ArrayLike<number>} a
     * @returns {matrix3}
     */
    static clone(a)
    {
        return Float32Array.from(a);
    }
}
