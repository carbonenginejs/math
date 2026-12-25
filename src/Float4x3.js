// Float4x3: Carbon's 3x4 bone matrix (trinity/trinity/Utilities/MatrixUtils.h:9-17).

/**
 * Carbon: Float4x3 (Utilities/MatrixUtils.h:9-17)
 * A 3x4 bone matrix: float elements[12], the transpose of a Matrix's first three
 * columns (elements[r * 4 + c] is Matrix _{c+1}{r+1}). Storage is a plain
 * Float32Array(12), as every value in this library.
 */
export class Float4x3
{
    /**
     * Carbon: Float4x3() = default (MatrixUtils.h:11); elements are uninitialized in C++,
     * zero here.
     * @returns {Float32Array}
     */
    static create()
    {
        return new Float32Array(12);
    }

    /**
     * Carbon: explicit Float4x3( const Matrix& m ) (MatrixUtils.cpp:6-20)
     * @param {Float32Array} m
     * @returns {Float32Array} a new Float4x3
     */
    static fromMatrix(m)
    {
        const out = new Float32Array(12);
        out[0] = m[0];
        out[1] = m[4];
        out[2] = m[8];
        out[3] = m[12];
        out[4] = m[1];
        out[5] = m[5];
        out[6] = m[9];
        out[7] = m[13];
        out[8] = m[2];
        out[9] = m[6];
        out[10] = m[10];
        out[11] = m[14];
        return out;
    } // MatrixUtils.cpp:6

    /**
     * Carbon: Float4x3::operator Matrix() const (MatrixUtils.cpp:22-26)
     * Renamed: JS has no conversion operators. The fourth column is (0, 0, 0, 1).
     * @param {Float32Array} out - receives the Matrix
     * @param {Float32Array} f - Float4x3
     * @returns {Float32Array} out
     */
    static toMatrix(out, f)
    {
        out[0] = f[0];
        out[1] = f[4];
        out[2] = f[8];
        out[3] = 0.0;
        out[4] = f[1];
        out[5] = f[5];
        out[6] = f[9];
        out[7] = 0.0;
        out[8] = f[2];
        out[9] = f[6];
        out[10] = f[10];
        out[11] = 0.0;
        out[12] = f[3];
        out[13] = f[7];
        out[14] = f[11];
        out[15] = 1.0;
        return out;
    } // MatrixUtils.cpp:22
}
