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
        floats[0] = x;
        floats[1] = y;
        floats[2] = z;
        out[0] = Float_16.float32To16At(floats, 0);
        out[1] = Float_16.float32To16At(floats, 1);
        out[2] = Float_16.float32To16At(floats, 2);
        return out;
    } // Float16_inline.h:95

    /** Sets a vector3_16 from a vector3 */
    static fromVector3(out, v)
    {
        floats[0] = v[0];
        floats[1] = v[1];
        floats[2] = v[2];
        out[0] = Float_16.float32To16At(floats, 0);
        out[1] = Float_16.float32To16At(floats, 1);
        out[2] = Float_16.float32To16At(floats, 2);
        return out;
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

// The floats `set` and `fromVector3` encode, float32 as Carbon's arguments are. They are stored here and read by
// `Float_16.float32To16At`, and not passed to `Float_16.float32To16`: a double handed to a call that is not inlined
// is put on the heap, 16 bytes a call.
const floats = new Float32Array(3); // alloc: module scratch, made once at load
