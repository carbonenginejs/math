// JavaScript addition: the initialization-time precision selection.
// Carbon supplies the operations; the host owns this once-per-module-instance choice.
import { AxisAlignedBox } from "./AxisAlignedBox.js";
import { AxisAlignedEllipsoid } from "./AxisAlignedEllipsoid.js";
import { Color } from "./Color.js";
import { Float4x3 } from "./Float4x3.js";
import { Float_16 } from "./Float_16.js";
import { Matrix } from "./Matrix.js";
import { Matrix4d } from "./Matrix4d.js";
import { Plane } from "./Plane.js";
import { Quaternion } from "./Quaternion.js";
import { Ray } from "./Ray.js";
import { Sphere } from "./Sphere.js";
import { TriPerlinNoise } from "./TriPerlinNoise.js";
import { Vector2 } from "./Vector2.js";
import { Vector2_16 } from "./Vector2_16.js";
import { Vector3 } from "./Vector3.js";
import { Vector3_16 } from "./Vector3_16.js";
import { Vector4 } from "./Vector4.js";
import { Vector4_16 } from "./Vector4_16.js";
import * as scalar from "./scalar.js";
import * as boundingBox from "./boundingBox.js";
import * as boundingSphere from "./boundingSphere.js";
import * as tangents from "./tangents.js";

let initialized;

/**
 * Selects the math API once per module instance, before consumer arithmetic.
 * JavaScript addition: repeated identical selection returns the same API.
 * Float32 selection is unavailable until the complete native-math backend is verified;
 * failure leaves initialization untouched and never substitutes double arithmetic.
 * All value APIs retain their documented Float32Array/Uint16Array storage contracts.
 * @meta.cjs
 * @param {{precision?: "double"|"float32"}} [options={}] Initialization options.
 * @returns {object} API holding the classes directly, unwrapped.
 * @throws {TypeError} For malformed options or an unknown precision.
 * @throws {Error} For conflicting initialization or an unavailable exact backend.
 */
export function initializeMath(options = {})
{
    if (options === null || typeof options !== "object" || Array.isArray(options))
    {
        throw new TypeError("Math initialization options must be an object.");
    }
    for (const key of Object.keys(options))
    {
        if (key !== "precision") throw new TypeError(`Unknown math initialization option: ${key}`);
    }
    const requestedPrecision = options.precision;
    const precision = requestedPrecision === undefined ? "double" : requestedPrecision;
    if (precision !== "double" && precision !== "float32")
    {
        throw new TypeError("Math precision must be 'double' or 'float32'.");
    }
    if (initialized)
    {
        if (precision !== initialized.precision)
        {
            throw new Error("Math precision is immutable after initialization.");
        }
        return initialized;
    }
    if (precision === "float32")
    {
        const error = new Error("Native-exact float32 math is unavailable: the complete CRT/DirectXMath backend has not been verified. No fallback was selected.");
        error.code = "CARBON_FLOAT32_UNAVAILABLE";
        throw error;
    }
    initialized = {
        precision, AxisAlignedBox, AxisAlignedEllipsoid, Color, Float4x3, Float_16, Matrix, Matrix4d, Plane, Quaternion,
        Ray, Sphere, TriPerlinNoise, Vector2, Vector2_16, Vector3, Vector3_16, Vector4, Vector4_16, scalar, boundingBox,
        boundingSphere, tangents
    };
    return initialized;
}
