// Run from the package root: node scripts/perf/verify-degrees.mjs
// Compares scalar.degreesToRadians and radiansToDegrees, each one multiply by a constant, with the multiply and divide
// they replace (`degrees * Math.PI / 180`, `radians * 180 / Math.PI`): for every one of the 2^32 float bit patterns,
// and for 2^27 random doubles that are not floats, each a random float moved a random part of the way to the next.
// Prints, per function, how many results differ once stored as floats and by how many float steps at most, and how
// many differ as doubles; exits 1 when a float result is more than one step away.
import { degreesToRadians, radiansToDegrees } from "../../src/scalar.js";

const bits = new Uint32Array(3), floats = new Float32Array(bits.buffer);
const functions = [
    [ "degreesToRadians", degreesToRadians, x => x * Math.PI / 180 ],
    [ "radiansToDegrees", radiansToDegrees, x => x * 180 / Math.PI ]
];
let failed = false;

for (let f = 0; f < functions.length; f++)
{
    const name = functions[f][0], ours = functions[f][1], theirs = functions[f][2];
    let asFloat = 0, asDouble = 0, steps = 0;
    const count = (a, b) =>
    {
        if (a !== b && (a === a || b === b)) asDouble++;
        floats[0] = a;
        floats[1] = b;
        if (bits[0] !== bits[1] && (a === a || b === b))
        {
            asFloat++;
            // A step count means something between two finite floats of one sign; anything else counts as the most.
            const d = (bits[0] ^ bits[1]) >>> 31 || floats[0] !== floats[0] || floats[1] !== floats[1]
                ? 0xffffffff : Math.abs(bits[0] - bits[1]);
            if (d > steps) steps = d;
        }
    };
    for (let b = 0; b < 2 ** 32; b++)
    {
        bits[0] = b;
        const x = floats[0];
        count(ours(x), theirs(x));
    }
    const floatLine = `${asFloat} differ as floats (most ${steps} steps), ${asDouble} as doubles`;
    console.log(`scalar.${name}: of 4294967296 float inputs, ${floatLine}`);
    failed = failed || steps > 1;

    asFloat = asDouble = steps = 0;
    let state = 0x9e3779b9;
    const next = () => (state = Math.imul(state ^ state >>> 15, 0x2c1b3c6d) + 0x297a2d39 | 0) >>> 0;
    for (let i = 0; i < 2 ** 27; i++)
    {
        bits[2] = next();
        const x = floats[2] * (1 + next() * 2 ** -56);
        count(ours(x), theirs(x));
    }
    const doubleLine = `${asFloat} differ as floats (most ${steps} steps), ${asDouble} as doubles`;
    console.log(`scalar.${name}: of 134217728 random doubles, ${doubleLine}`);
    failed = failed || steps > 1;
}
process.exit(failed ? 1 : 0);
