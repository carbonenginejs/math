import { Vector4 } from "./Vector4.js";

// Carbon Color, ported literally from math (Color.h / Color_inline.h;
// src\Color.cpp holds no definitions). Storage is a plain Float32Array [r, g, b, a].
// The uint32 pack order is ARGB: (a << 24) | (r << 16) | (g << 8) | b.
// Scalar locals that Carbon holds in a `float` are rounded with Math.fround;
// component stores round via the Float32Array itself.
// Deliberate drops: compound assignment operators are covered by passing `out === a`;
// operator!= (:143) is !exactEquals; the free `float * Color` (:149) is `scale`;
// operator Vector4 (:54) / Color(const Vector4&) (:25) are `copy` between the two
// identically-shaped Float32Array(4) layouts, so no dedicated converters are needed.

const f32 = Math.fround;

/**
 * Carbon Color
 * @typedef {Float32Array} color
 */
export class Color
{
    /** Creates a zeroed color */
    static create()
    {
        return new Float32Array(4);
    } // Color_inline.h:6

    /** Creates a color from values */
    static fromValues(r, g, b, a)
    {
        const out = new Float32Array(4);
        out[0] = r;
        out[1] = g;
        out[2] = b;
        out[3] = a;
        return out;
    } // Color_inline.h:34

    /**
     * Sets a color's four components. Ours, as gl-matrix's `set`; Carbon assigns Color( r, g, b, a )
     * (Color_inline.h:34). Replaces the runtime's `color.set`.
     * @meta.cjs
     * @param {Float32Array} out Receiving color.
     * @param {number} r Red.
     * @param {number} g Green.
     * @param {number} b Blue.
     * @param {number} a Alpha.
     * @returns {Float32Array} out
     */
    static set(out, r, g, b, a)
    {
        out[0] = r;
        out[1] = g;
        out[2] = b;
        out[3] = a;
        return out;
    }

    /** Sets a color from a packed ARGB uint32 */
    static fromUint32(out, dw)
    {
        const f = f32(1 / 255);
        out[0] = f * ((dw >>> 16) & 0xff);
        out[1] = f * ((dw >>> 8) & 0xff);
        out[2] = f * (dw & 0xff);
        out[3] = f * ((dw >>> 24) & 0xff);
        return out;
    } // Color_inline.h:15

    /** Packs a color into an ARGB uint32 with Carbon's clamp and +0.5 rounding */
    static toUint32(a)
    {
        const r = a[0], g = a[1], b = a[2], al = a[3];
        const dwR = r >= 1 ? 0xff : r <= 0 ? 0x00 : f32(f32(r * 255) + 0.5) | 0;
        const dwG = g >= 1 ? 0xff : g <= 0 ? 0x00 : f32(f32(g * 255) + 0.5) | 0;
        const dwB = b >= 1 ? 0xff : b <= 0 ? 0x00 : f32(f32(b * 255) + 0.5) | 0;
        const dwA = al >= 1 ? 0xff : al <= 0 ? 0x00 : f32(f32(al * 255) + 0.5) | 0;
        return ((dwA << 24) | (dwR << 16) | (dwG << 8) | dwB) >>> 0;
    } // Color_inline.h:43

    /** Copies a color (also serves Color<->Vector4 conversion, both are Float32Array(4)) */
    static copy(out, a)
    {
        out[0] = a[0];
        out[1] = a[1];
        out[2] = a[2];
        out[3] = a[3];
        return out;
    } // Color_inline.h:101 (and :25, :54)

    /** Adds two colors component-wise */
    static add(out, a, b)
    {
        out[0] = a[0] + b[0];
        out[1] = a[1] + b[1];
        out[2] = a[2] + b[2];
        out[3] = a[3] + b[3];
        return out;
    } // Color_inline.h:113

    /** Subtracts color b from color a component-wise */
    static subtract(out, a, b)
    {
        out[0] = a[0] - b[0];
        out[1] = a[1] - b[1];
        out[2] = a[2] - b[2];
        out[3] = a[3] - b[3];
        return out;
    } // Color_inline.h:119

    /** Scales a color by a scalar */
    static scale(out, a, f)
    {
        const s = f32(f);
        out[0] = a[0] * s;
        out[1] = a[1] * s;
        out[2] = a[2] * s;
        out[3] = a[3] * s;
        return out;
    } // Color_inline.h:125

    /** Divides a color by a scalar (Carbon multiplies by the float reciprocal) */
    static divideScalar(out, a, f)
    {
        const scale = f32(1 / f32(f));
        out[0] = a[0] * scale;
        out[1] = a[1] * scale;
        out[2] = a[2] * scale;
        out[3] = a[3] * scale;
        return out;
    } // Color_inline.h:131 (reciprocal per :90)

    /** Negates a color */
    static negate(out, a)
    {
        out[0] = -a[0];
        out[1] = -a[1];
        out[2] = -a[2];
        out[3] = -a[3];
        return out;
    } // Color_inline.h:107

    /** Compares two colors for exact equality */
    static exactEquals(a, b)
    {
        return a[0] === b[0] && a[1] === b[1] && a[2] === b[2] && a[3] === b[3];
    } // Color_inline.h:137

    /** Linearly interpolates between two colors: v1 + (v2 - v1) * s */
    static lerp(out, a, b, s)
    {
        const t = f32(s);
        const r = a[0], g = a[1], bl = a[2], al = a[3];
        out[0] = r + f32(f32(b[0] - r) * t);
        out[1] = g + f32(f32(b[1] - g) * t);
        out[2] = bl + f32(f32(b[2] - bl) * t);
        out[3] = al + f32(f32(b[3] - al) * t);
        return out;
    } // Color_inline.h:155

    /**
     * Carbon: Saturate (math/include/Color_inline.h:161-172)
     * Interpolates every component from perceived-intensity grey, preserving native exceptional values.
     * @param {Float32Array} out Receiving color; may overlap a.
     * @param {Float32Array} a Color.
     * @param {number} saturation Native float saturation.
     * @returns {Float32Array} out
     */
    static saturate(out, a, saturation)
    {
        const s = f32(saturation);
        const r = a[0], g = a[1], b = a[2], al = a[3];
        if (s === 1)
        {
            out[0] = r;
            out[1] = g;
            out[2] = b;
            out[3] = al;
            return out;
        }

        const i = Color.intensity(a);

        const t = 0 < s ? s : 0;
        out[0] = i + f32(f32(r - i) * t);
        out[1] = i + f32(f32(g - i) * t);
        out[2] = i + f32(f32(b - i) * t);
        out[3] = al + f32(f32(al - al) * t);
        return out;
    } // Color_inline.h:161

    /**
     * A color's perceived intensity, ( r * 0.299f ) + ( g * 0.587f ) + ( b * 0.114f ), as a float: the weights say
     * how strongly the eye perceives each channel. Ours: Carbon writes the sum inline, in Saturate
     * (math/include/Color_inline.h:169) and Tr2CurveColorMixer::GetValue
     * (trinity/trinity/Curves/Tr2CurveColorMixer.cpp:33); `saturate` takes it from here.
     * @meta.cjs
     * @param {Float32Array} a Color; alpha is not read.
     * @returns {number} The intensity.
     */
    static intensity(a)
    {
        return f32(f32(f32(a[0] * f32(0.299)) + f32(a[1] * f32(0.587))) + f32(a[2] * f32(0.114)));
    }

    // ------------------------------------------------------------------------------------
    // Color extensions
    // ------------------------------------------------------------------------------------

    /**
     * Carbon: TriColorFromVector (TriMath.cpp:245-255)
     * Maps a normalized direction to a colour: rgb = 0.5 * v + 0.5, a = height.
     * @param {Float32Array} c - receives the colour
     * @param {Float32Array} v
     * @param {number} [height=0] Carbon's default argument (TriMath.h:118)
     * @returns {Float32Array} c
     */
    static fromNormal(c, v, height = 0.0)
    {
        c[0] = 0.5 * v[0] + 0.5;
        c[1] = 0.5 * v[1] + 0.5;
        c[2] = 0.5 * v[2] + 0.5;
        c[3] = height;
        return c;
    } // TriMath.cpp:245

    /**
     * Carbon: TriLinearToGamma( const Color& value ) (TriUtil.h:119-125)
     * Converts r, g and b; alpha is copied unchanged. The same arithmetic as the Vector4
     * overload, so this returns Vector4.linearToGamma's call.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value - Color [r, g, b, a]
     * @returns {Float32Array} out
     */
    static linearToGamma(out, value)
    {
        return Vector4.linearToGamma(out, value);
    } // TriUtil.h:119

    /**
     * Carbon: TriGammaToLinear( const Color& value ) (TriUtil.h:196-201)
     * Converts r, g and b; alpha is copied unchanged. The same arithmetic as the Vector4
     * overload, so this returns Vector4.gammaToLinear's call.
     * @param {Float32Array} out - may alias value
     * @param {Float32Array} value - Color [r, g, b, a]
     * @returns {Float32Array} out
     */
    static gammaToLinear(out, value)
    {
        return Vector4.gammaToLinear(out, value);
    } // TriUtil.h:196

    /**
     * Carbon: Tr2CurveColorMixer::InvertLinearColor (trinity/trinity/Curves/Tr2CurveColorMixer.cpp:72-89)
     * Decodes sRGB r, g and b to linear with the piecewise sRGB curve, x / 12.92f below 0.04045f and
     * pow( ( x + 0.055f ) / 1.055f, 2.4f ) from there; alpha is copied unchanged. Carbon's name and comment call
     * this linear to sRGB, but the arithmetic is the decode. `gammaToLinear` is the plain 2.2 power, a different
     * curve. Math.pow stands in for the float pow, so the last bit can differ from native.
     * @param {Float32Array} out - may alias srgb
     * @param {Float32Array} srgb - Color [r, g, b, a], sRGB encoded
     * @returns {Float32Array} out
     */
    static fromSRGB(out, srgb)
    {
        const a = srgb[3];
        out[0] = srgbToLinear(srgb[0]);
        out[1] = srgbToLinear(srgb[1]);
        out[2] = srgbToLinear(srgb[2]);
        out[3] = a;
        return out;
    } // Tr2CurveColorMixer.cpp:72

    /**
     * Encodes linear r, g and b to sRGB with the piecewise sRGB curve, x * 12.92f below 0.0031308f and
     * 1.055f * pow( x, 1 / 2.4f ) - 0.055f from there; alpha is copied unchanged. Ours: the inverse of `fromSRGB`,
     * in the same float steps; Carbon has the decode only. Replaces the runtime's `color.srgbFromLinear`, which left
     * out's alpha alone. `linearToGamma` is the plain 2.2 power, a different curve.
     * @meta.cjs
     * @param {Float32Array} out - may alias linear
     * @param {Float32Array} linear - Color [r, g, b, a], linear
     * @returns {Float32Array} out
     */
    static toSRGB(out, linear)
    {
        const a = linear[3];
        out[0] = linearToSRGB(linear[0]);
        out[1] = linearToSRGB(linear[1]);
        out[2] = linearToSRGB(linear[2]);
        out[3] = a;
        return out;
    }

    /**
     * Carbon: HSVtoRGB (trinity/trinity/TriColor.cpp:11-66), the static helper behind TriColor::SetHSV
     * Converts hue in degrees [0, 360] and saturation and value in [0, 1] to r, g and b in [0, 1]. Writes r, g and
     * b only: out's alpha is left alone, as SetHSV leaves it when given no alpha. A saturation of exactly 0 becomes
     * 0.000000001f instead of taking a grey path, as Carbon's commented-out early return leaves it. Hue is in
     * degrees because Carbon's is.
     * Fix (TriColor.cpp:28-29, :61-65; Carbon known defect CE-507): at a hue of 360 Carbon's sector is 6, which
     * falls to the sector-5 default branch with no fraction and returns ( v, p, v ), magenta. Here the sector is
     * taken modulo 6, so 360 gives red, as 0 does, and hues above 360 wrap.
     * @param {Float32Array} out - receives r, g and b; may alias hsv
     * @param {Float32Array} hsv - [ hue, saturation, value ]
     * @returns {Float32Array} out
     */
    static fromHSV(out, hsv)
    {
        let h = f32(hsv[0]), s = f32(hsv[1]);
        const v = f32(hsv[2]);
        if (s === 0)
        {
            s = f32(0.000000001);
        }
        h = f32(h / 60); // sector 0 to 5
        const sector = Math.floor(h);
        const i = sector % 6;
        const f = f32(h - sector); // factorial part of h
        const p = f32(v * f32(1 - s));
        const q = f32(v * f32(1 - f32(s * f)));
        const t = f32(v * f32(1 - f32(s * f32(1 - f))));
        switch (i)
        {
            case 0:
                out[0] = v;
                out[1] = t;
                out[2] = p;
                break;
            case 1:
                out[0] = q;
                out[1] = v;
                out[2] = p;
                break;
            case 2:
                out[0] = p;
                out[1] = v;
                out[2] = t;
                break;
            case 3:
                out[0] = p;
                out[1] = q;
                out[2] = v;
                break;
            case 4:
                out[0] = t;
                out[1] = p;
                out[2] = v;
                break;
            default: // case 5:
                out[0] = v;
                out[1] = p;
                out[2] = q;
                break;
        }
        return out;
    } // TriColor.cpp:11

    /**
     * Carbon: RGBtoHSV (trinity/trinity/TriColor.cpp:78-118), the static helper behind TriColor::GetHSV
     * Converts r, g and b in [0, 1] to hue in degrees [0, 360) and saturation and value in [0, 1]. A grey gives
     * hue 0 and saturation 0; black takes that path too, so Carbon's hue -1 branch is reached only by a NaN.
     * Hue is in degrees because Carbon's is.
     * @param {Float32Array} out - receives [ hue, saturation, value ]; may alias rgb
     * @param {Float32Array} rgb - Color or vec3; alpha is not read
     * @returns {Float32Array} out
     */
    static toHSV(out, rgb)
    {
        const r = f32(rgb[0]), g = f32(rgb[1]), b = f32(rgb[2]);
        const min = r < g ? (r < b ? r : b) : g < b ? g : b;
        const max = r > g ? (r > b ? r : b) : g > b ? g : b;
        const delta = f32(max - min);
        out[2] = max; // v

        if (delta === 0)
        {
            out[0] = 0;
            out[1] = 0;
            return out;
        }
        else if (max !== 0)
        {
            out[1] = f32(delta / max); // s
        }
        else
        {
            // r = g = b = 0		// s = 0, v is undefined
            out[1] = 0;
            out[0] = -1;
            return out;
        }

        let h;
        if (r === max)
        {
            h = f32(f32(g - b) / delta); // between yellow & magenta
        }
        else if (g === max)
        {
            h = f32(2 + f32(f32(b - r) / delta)); // between cyan & yellow
        }
        else
        {
            h = f32(4 + f32(f32(r - g) / delta)); // between magenta & cyan
        }
        h = f32(h * 60); // degrees
        if (h < 0)
        {
            h = f32(h + 360);
        }
        out[0] = h;
        return out;
    } // TriColor.cpp:78
}

/**
 * Carbon: Tr2CurveColorMixer::InvertLinearValue (trinity/trinity/Curves/Tr2CurveColorMixer.cpp:81-89)
 * One sRGB channel to linear.
 * @param {number} x sRGB channel.
 * @returns {number} Linear channel, a float.
 */
function srgbToLinear(x)
{
    x = f32(x);
    if (x < f32(0.04045))
    {
        return f32(x / f32(12.92));
    }
    return f32(Math.pow(f32(f32(x + f32(0.055)) / f32(1.055)), f32(2.4)));
}

/**
 * Ours: one linear channel to sRGB, the inverse of srgbToLinear in the same float steps.
 * @param {number} x Linear channel.
 * @returns {number} sRGB channel, a float.
 */
function linearToSRGB(x)
{
    x = f32(x);
    if (x < f32(0.0031308))
    {
        return f32(x * f32(12.92));
    }
    return f32(f32(f32(1.055) * f32(Math.pow(x, f32(1 / f32(2.4))))) - f32(0.055));
}
