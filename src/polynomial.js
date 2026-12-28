// polynomial: root finding on plain numbers. Carbon's own solver is Destiny's Quadratic (destiny/src/Collision.cpp),
// which works in double.

/**
 * Carbon: Quadratic (destiny/src/Collision.cpp:137-159)
 * The real roots of a * x^2 + b * x + c = 0, in double as Destiny computes them. The first root is
 * (-b + sqrt(D)) / 2a and the second (-b - sqrt(D)) / 2a, so for a positive a the larger comes first; a zero
 * discriminant gives the same root twice.
 * Adapted: Carbon's `double& v1, double& v2` outputs are one caller-owned array, since JS has no double references
 * and the return value is already the flag.
 * Fix (Collision.cpp:139-148; Carbon known defect CE-509): when a is 0 and b is not, Carbon stores the linear root
 * -c / b in both outputs and then falls through to the quadratic formula, which divides by the zero a and
 * overwrites both with NaN or an infinity. We return the linear root.
 * @param {Float64Array|number[]} out Receives [ v1, v2 ] when there is a real root; untouched when there is none.
 * @param {number} a The coefficient of x^2.
 * @param {number} b The coefficient of x.
 * @param {number} c The constant.
 * @returns {boolean} False when a and b are both 0 or the discriminant is negative.
 */
export function solveQuadratic(out, a, b, c)
{
    if (a === 0.0)
    {
        if (b === 0.0)
        {
            return false;
        }
        out[0] = out[1] = -c / b;
        return true;
    }

    let det = b * b - 4.0 * a * c;
    if (det < 0.0)
    {
        return false;
    }

    det = Math.sqrt(det);
    out[0] = (-b + det) * 0.5 / a;
    out[1] = (-b - det) * 0.5 / a;

    return true;
} // Collision.cpp:137
