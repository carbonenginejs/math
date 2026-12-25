// Vector3_16: Carbon's vector of three half-precision floats (math/include/Float16.h:42).

import { Float_16 } from "./Float_16.js";

/**
 * Carbon Vector3_16, three packed halves
 * @typedef {Uint16Array} vector3_16
 */
export class Vector3_16
{
    /** Creates a zeroed vector3_16 */
    static create()
    {
        return new Uint16Array(3);
    } // Float16_inline.h:82

    /** Sets a vector3_16 from float values */
    static set(out, x, y, z)
    {
        out[0] = Float_16.float32To16(x);
        out[1] = Float_16.float32To16(y);
        out[2] = Float_16.float32To16(z);
        return out;
    } // Float16_inline.h:95

    /** Sets a vector3_16 from a vector3 */
    static fromVector3(out, v)
    {
        return Vector3_16.set(out, v[0], v[1], v[2]);
    } // Float16_inline.h:103

    /** Decodes a vector3_16 into a vector3 (Float32Array(3)) */
    static toVector3(out, a)
    {
        out[0] = Float_16.float16To32(a[0]);
        out[1] = Float_16.float16To32(a[1]);
        out[2] = Float_16.float16To32(a[2]);
        return out;
    } // Float16_inline.h:111
}
