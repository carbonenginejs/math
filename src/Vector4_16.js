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
        floats[0] = x;
        floats[1] = y;
        floats[2] = z;
        floats[3] = w;
        out[0] = Float_16.float32To16At(floats, 0);
        out[1] = Float_16.float32To16At(floats, 1);
        out[2] = Float_16.float32To16At(floats, 2);
        out[3] = Float_16.float32To16At(floats, 3);
        return out;
    } // Float16_inline.h:131

    /** Sets a vector4_16 from a vector4 */
    static fromVector4(out, v)
    {
        floats[0] = v[0];
        floats[1] = v[1];
        floats[2] = v[2];
        floats[3] = v[3];
        out[0] = Float_16.float32To16At(floats, 0);
        out[1] = Float_16.float32To16At(floats, 1);
        out[2] = Float_16.float32To16At(floats, 2);
        out[3] = Float_16.float32To16At(floats, 3);
        return out;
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

// The floats `set` and `fromVector4` encode, float32 as Carbon's arguments are. They are stored here and read by
// `Float_16.float32To16At`, and not passed to `Float_16.float32To16`: a double handed to a call that is not inlined
// is put on the heap, 16 bytes a call.
const floats = new Float32Array(4); // alloc: module scratch, made once at load
