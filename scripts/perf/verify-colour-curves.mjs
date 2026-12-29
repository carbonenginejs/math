// Run from the package root: node scripts/perf/verify-colour-curves.mjs (env WORKERS, default 8).
// Compares scalar.linearToGamma, gammaToLinear, linearFromSRGB and srgbFromLinear, which read their power from a
// table, with the same float steps through Math.pow, for every one of the 2^32 float bit patterns: negatives, zeros,
// subnormals, values above 1, infinities and every NaN included. Prints, per function, how many inputs gave another
// float and the largest difference in float steps, and exits 1 when any did. It takes some minutes of processor time.
import { isMainThread, parentPort, Worker, workerData } from "node:worker_threads";
import * as scalar from "../../src/scalar.js";

const f32 = Math.fround;
const GAMMA_ENCODE = f32(0.454545), GAMMA_DECODE = f32(2.2);

/** The four functions as they are with Math.pow, by name. */
const reference = {
    linearToGamma: value => f32(Math.pow(f32(value), GAMMA_ENCODE)),
    gammaToLinear: value => f32(Math.pow(f32(value), GAMMA_DECODE)),
    linearFromSRGB: x =>
    {
        x = f32(x);
        if (x < f32(0.04045))
        {
            return f32(x / f32(12.92));
        }
        return f32(Math.pow(f32(f32(x + f32(0.055)) / f32(1.055)), f32(2.4)));
    },
    srgbFromLinear: x =>
    {
        x = f32(x);
        if (x < f32(0.0031308))
        {
            return f32(x * f32(12.92));
        }
        return f32(f32(f32(1.055) * f32(Math.pow(x, f32(1 / f32(2.4))))) - f32(0.055));
    }
};
const names = Object.keys(reference);

/**
 * Compares one function over a range of bit patterns.
 * @param {function(number): number} ours The table function.
 * @param {function(number): number} theirs The Math.pow function.
 * @param {number} from First bit pattern.
 * @param {number} to One past the last.
 * @returns {{ differing: number, steps: number }} Inputs that gave another float, and the largest difference.
 */
function compare(ours, theirs, from, to)
{
    const bits = new Uint32Array(3), floats = new Float32Array(bits.buffer);
    let differing = 0, steps = 0;
    for (let b = from; b < to; b++)
    {
        bits[0] = b;
        const x = floats[0];
        floats[1] = ours(x);
        floats[2] = theirs(x);
        if (bits[1] !== bits[2] && !(floats[1] !== floats[1] && floats[2] !== floats[2]))
        {
            differing++;
            // A step count means something between two finite floats of one sign; anything else counts as the most.
            const d = (bits[1] ^ bits[2]) >>> 31 || floats[1] !== floats[1] || floats[2] !== floats[2]
                ? 0xffffffff : Math.abs(bits[1] - bits[2]);
            if (d > steps) steps = d;
        }
    }
    return { differing, steps };
}

if (isMainThread)
{
    const workers = +(process.env.WORKERS || 8), SLICE = 2 ** 24;
    const totals = names.map(() => ({ differing: 0, steps: 0 }));
    let next = 0, done = 0;
    await new Promise(resolve =>
    {
        for (let w = 0; w < workers; w++)
        {
            const worker = new Worker(new URL(import.meta.url), { workerData: true });
            const feed = () =>
            {
                if (next < 2 ** 32)
                {
                    worker.postMessage(next);
                    next += SLICE;
                }
                else
                {
                    worker.terminate();
                    if (++done === workers) resolve();
                }
            };
            worker.on("message", result =>
            {
                for (let i = 0; i < names.length; i++)
                {
                    totals[i].differing += result[i].differing;
                    totals[i].steps = Math.max(totals[i].steps, result[i].steps);
                }
                feed();
            });
            feed();
        }
    });
    let failed = false;
    for (let i = 0; i < names.length; i++)
    {
        const total = totals[i];
        console.log(`scalar.${names[i]}: ${total.differing} of 4294967296 inputs differ, most ${total.steps} float steps`);
        failed = failed || totals[i].differing !== 0;
    }
    process.exit(failed ? 1 : 0);
}
else if (workerData)
{
    parentPort.on("message", from =>
    {
        parentPort.postMessage(names.map(name => compare(scalar[name], reference[name], from, from + 2 ** 24)));
    });
}
