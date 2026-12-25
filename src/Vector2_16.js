// Vector2_16: Carbon's vector of two half-precision floats (math/include/Float16.h:29).

import { Float_16 } from "./Float_16.js";

/**
 * Carbon Vector2_16, two packed halves
 * @typedef {Uint16Array} vector2_16
 */
export class Vector2_16
{
    /** Creates a zeroed vector2_16 */
    static create()
    {
        return new Uint16Array(2);
    } // Float16_inline.h:50

    /** Sets a vector2_16 from float values */
    static set(out, x, y)
    {
        out[0] = Float_16.float32To16(x);
        out[1] = Float_16.float32To16(y);
        return out;
    } // Float16_inline.h:55

    /** Sets a vector2_16 from a vector2 */
    static fromVector2(out, v)
    {
        return Vector2_16.set(out, v[0], v[1]);
    } // Float16_inline.h:69

    /** Decodes a vector2_16 into a vector2 (Float32Array(2)) */
    static toVector2(out, a)
    {
        out[0] = Float_16.float16To32(a[0]);
        out[1] = Float_16.float16To32(a[1]);
        return out;
    } // Float16_inline.h:76
}
