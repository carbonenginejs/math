// Matrix4d: Carbon's double-precision matrix functions (trinity/trinity/include/TriMath.h).

const scratch = {
    vec3_0: new Float32Array(3),
    quat_0: new Float32Array(4),
    quat_1: new Float32Array(4),
    mat4_0: new Float32Array(16),
    mat4_1: new Float32Array(16),
    sq: new Float32Array(3),
    quat: new Float32Array(5),
    ret: new Float32Array(5),
    tmp: new Float64Array(12),
    src: new Float64Array(16)
};

/**
 * Carbon's Matrix4d functions, gathered on one class.
 */
export class Matrix4d
{
    // ------------------------------------------------------------------------------------
    // Double precision matrix functions (row-major double[16], as Carbon's)
    // ------------------------------------------------------------------------------------

    /**
     * Carbon: Matrix4dInvert (TriMath.cpp:740-822)
     * Cofactor inverse; no singular check, so a zero determinant yields non-finite values.
     * @param {Float64Array} result - may alias mat
     * @param {Float64Array} mat
     * @returns {Float64Array} result
     */
    static invert(result, mat)
    {
        const tmp = scratch.tmp, src = scratch.src;
        // transpose matrix
        for (let i = 0; i < 4; i++)
        {
            src[i] = mat[i * 4];
            src[i + 4] = mat[i * 4 + 1];
            src[i + 8] = mat[i * 4 + 2];
            src[i + 12] = mat[i * 4 + 3];
        }
        // pairs for the first 8 elements (cofactors)
        tmp[0] = src[10] * src[15];
        tmp[1] = src[11] * src[14];
        tmp[2] = src[9] * src[15];
        tmp[3] = src[11] * src[13];
        tmp[4] = src[9] * src[14];
        tmp[5] = src[10] * src[13];
        tmp[6] = src[8] * src[15];
        tmp[7] = src[11] * src[12];
        tmp[8] = src[8] * src[14];
        tmp[9] = src[10] * src[12];
        tmp[10] = src[8] * src[13];
        tmp[11] = src[9] * src[12];
        // first 8 elements (cofactors)
        result[0] = tmp[0] * src[5] + tmp[3] * src[6] + tmp[4] * src[7];
        result[0] -= tmp[1] * src[5] + tmp[2] * src[6] + tmp[5] * src[7];
        result[1] = tmp[1] * src[4] + tmp[6] * src[6] + tmp[9] * src[7];
        result[1] -= tmp[0] * src[4] + tmp[7] * src[6] + tmp[8] * src[7];
        result[2] = tmp[2] * src[4] + tmp[7] * src[5] + tmp[10] * src[7];
        result[2] -= tmp[3] * src[4] + tmp[6] * src[5] + tmp[11] * src[7];
        result[3] = tmp[5] * src[4] + tmp[8] * src[5] + tmp[11] * src[6];
        result[3] -= tmp[4] * src[4] + tmp[9] * src[5] + tmp[10] * src[6];
        result[4] = tmp[1] * src[1] + tmp[2] * src[2] + tmp[5] * src[3];
        result[4] -= tmp[0] * src[1] + tmp[3] * src[2] + tmp[4] * src[3];
        result[5] = tmp[0] * src[0] + tmp[7] * src[2] + tmp[8] * src[3];
        result[5] -= tmp[1] * src[0] + tmp[6] * src[2] + tmp[9] * src[3];
        result[6] = tmp[3] * src[0] + tmp[6] * src[1] + tmp[11] * src[3];
        result[6] -= tmp[2] * src[0] + tmp[7] * src[1] + tmp[10] * src[3];
        result[7] = tmp[4] * src[0] + tmp[9] * src[1] + tmp[10] * src[2];
        result[7] -= tmp[5] * src[0] + tmp[8] * src[1] + tmp[11] * src[2];
        // pairs for the second 8 elements (cofactors)
        tmp[0] = src[2] * src[7];
        tmp[1] = src[3] * src[6];
        tmp[2] = src[1] * src[7];
        tmp[3] = src[3] * src[5];
        tmp[4] = src[1] * src[6];
        tmp[5] = src[2] * src[5];
        tmp[6] = src[0] * src[7];
        tmp[7] = src[3] * src[4];
        tmp[8] = src[0] * src[6];
        tmp[9] = src[2] * src[4];
        tmp[10] = src[0] * src[5];
        tmp[11] = src[1] * src[4];
        // second 8 elements (cofactors)
        result[8] = tmp[0] * src[13] + tmp[3] * src[14] + tmp[4] * src[15];
        result[8] -= tmp[1] * src[13] + tmp[2] * src[14] + tmp[5] * src[15];
        result[9] = tmp[1] * src[12] + tmp[6] * src[14] + tmp[9] * src[15];
        result[9] -= tmp[0] * src[12] + tmp[7] * src[14] + tmp[8] * src[15];
        result[10] = tmp[2] * src[12] + tmp[7] * src[13] + tmp[10] * src[15];
        result[10] -= tmp[3] * src[12] + tmp[6] * src[13] + tmp[11] * src[15];
        result[11] = tmp[5] * src[12] + tmp[8] * src[13] + tmp[11] * src[14];
        result[11] -= tmp[4] * src[12] + tmp[9] * src[13] + tmp[10] * src[14];
        result[12] = tmp[2] * src[10] + tmp[5] * src[11] + tmp[1] * src[9];
        result[12] -= tmp[4] * src[11] + tmp[0] * src[9] + tmp[3] * src[10];
        result[13] = tmp[8] * src[11] + tmp[0] * src[8] + tmp[7] * src[10];
        result[13] -= tmp[6] * src[10] + tmp[9] * src[11] + tmp[1] * src[8];
        result[14] = tmp[6] * src[9] + tmp[11] * src[11] + tmp[3] * src[8];
        result[14] -= tmp[10] * src[11] + tmp[2] * src[8] + tmp[7] * src[9];
        result[15] = tmp[10] * src[10] + tmp[4] * src[8] + tmp[9] * src[9];
        result[15] -= tmp[8] * src[9] + tmp[11] * src[10] + tmp[5] * src[8];
        // determinant
        let det = src[0] * result[0] + src[1] * result[1] + src[2] * result[2] + src[3] * result[3];
        det = 1.0 / det;
        for (let j = 0; j < 16; j++)
        {
            result[j] *= det;
        }
        return result;
    } // TriMath.cpp:740

    /**
     * Carbon: Matrix4dMultiply (TriMath.cpp:825-835)
     * result = m0 * m1 (row-vector order, as Matrix.multiply).
     * Carbon quirk, reproduced: it writes result while still reading m0 and m1, so result
     * must not alias either input.
     * @param {Float64Array} result
     * @param {Float64Array} m0
     * @param {Float64Array} m1
     * @returns {Float64Array} result
     */
    static multiply(result, m0, m1)
    {
        for (let r = 0; r < 4; r++)
        {
            for (let c = 0; c < 4; c++)
            {
                result[r * 4 + c] = m0[r * 4] * m1[c] + m0[r * 4 + 1] * m1[c + 4] + m0[r * 4 + 2] * m1[c + 8] + m0[r * 4 + 3] * m1[c + 12];
            }
        }
        return result;
    } // TriMath.cpp:825

    /**
     * Carbon: Matrix4dCopy (TriMath.cpp:837-841)
     * @param {Float64Array} result
     * @param {Float64Array} mat
     * @returns {Float64Array} result
     */
    static copy(result, mat)
    {
        result.set(mat.subarray(0, 16));
        return result;
    } // TriMath.cpp:837

    /**
     * Carbon: Matrix4dTransform (TriMath.cpp:843-850)
     * Row-vector point * mat in double precision.
     * @param {Float64Array} out - receives the Vector4d; may alias point
     * @param {Float64Array} point - Vector4d
     * @param {Float64Array} mat
     * @returns {Float64Array} out
     */
    static transform(out, point, mat)
    {
        const x = point[0], y = point[1], z = point[2], w = point[3];
        out[0] = x * mat[0] + y * mat[4] + z * mat[8] + w * mat[12];
        out[1] = x * mat[1] + y * mat[5] + z * mat[9] + w * mat[13];
        out[2] = x * mat[2] + y * mat[6] + z * mat[10] + w * mat[14];
        out[3] = x * mat[3] + y * mat[7] + z * mat[11] + w * mat[15];
        return out;
    } // TriMath.cpp:843

    /**
     * Carbon: Matrix4dToMatrix (TriMath.cpp:853-864)
     * @param {Float32Array} out - receives the float Matrix
     * @param {Float64Array} mat
     * @returns {Float32Array} out
     */
    static toMatrix(out, mat)
    {
        for (let i = 0; i < 16; i++)
        {
            out[i] = mat[i];
        }
        return out;
    } // TriMath.cpp:853

    /**
     * Carbon: Matrix4dFromMatrix (TriMath.cpp:867-877)
     * @param {Float64Array} result
     * @param {Float32Array} mat
     * @returns {Float64Array} result
     */
    static fromMatrix(result, mat)
    {
        for (let i = 0; i < 16; i++)
        {
            result[i] = mat[i];
        }
        return result;
    } // TriMath.cpp:867
}

