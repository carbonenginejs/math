// Vector4_16: Carbon's vector of four half-precision floats (math/include/Float16.h).

import { Float_16 } from "./Float_16.js";

/**
 * Carbon Vector4_16, four packed halves
 * @typedef {Uint16Array} vector4_16
 */
export class Vector4_16
{
    /** Creates a zeroed vector4_16 */
    static create()
    {
        return new Uint16Array(4);
    } // Float16_inline.h:117

    /** Sets a vector4_16 from float values */
    static set(out, x, y, z, w)
    {
        out[0] = Float_16.float32To16(x);
        out[1] = Float_16.float32To16(y);
        out[2] = Float_16.float32To16(z);
        out[3] = Float_16.float32To16(w);
        return out;
    } // Float16_inline.h:131

    /** Sets a vector4_16 from a vector4 */
    static fromVector4(out, v)
    {
        return Vector4_16.set(out, v[0], v[1], v[2], v[3]);
    } // Float16_inline.h:140

    /** Decodes a vector4_16 into a vector4 (Float32Array(4)) */
    static toVector4(out, a)
    {
        out[0] = Float_16.float16To32(a[0]);
        out[1] = Float_16.float16To32(a[1]);
        out[2] = Float_16.float16To32(a[2]);
        out[3] = Float_16.float16To32(a[3]);
        return out;
    } // Float16_inline.h:149
}
