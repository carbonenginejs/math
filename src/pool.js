// Ours, not Carbon's: plumbing for temporaries. Carbon keeps its temporaries on the stack as value types; JavaScript
// has none, so a hot path takes its scratch from here and hands it back. The classes' `alloc` and `unalloc` statics
// are the doors; this module is internal and not exported.
//
// Typed arrays are kept in bins by constructor and length. A returned array is handed out again as it is: pooling only
// its buffer would make a new view on every allocation, which is the garbage the pool is there to avoid.

/** Bins of returned arrays, by constructor and then length. */
const bins = new Map();

/**
 * The bin for one constructor and length, made on first use.
 *
 * @param {Function} Type A typed-array constructor.
 * @param {number} length The array length.
 * @returns {Array} The bin.
 */
function binOf(Type, length)
{
    let byLength = bins.get(Type);
    if (byLength === undefined) bins.set(Type, byLength = new Map());

    let bin = byLength.get(length);
    if (bin === undefined) byLength.set(length, bin = []);

    return bin;
}

/**
 * Takes an array of a type and length from its bin, or makes one when none waits. Its contents are whatever it last
 * held.
 *
 * @meta.cjs
 * @param {Function} Type A typed-array constructor.
 * @param {number} length The array length.
 * @returns {ArrayBufferView} The array.
 */
export function allocView(Type, length)
{
    const bin = binOf(Type, length);
    return bin.length > 0 ? bin.pop() : new Type(length);
}

/**
 * Hands an array back to the bin of its type and length.
 *
 * @meta.cjs
 * @param {ArrayBufferView} array The array; the caller no longer uses it.
 * @returns {void}
 */
export function freeView(array)
{
    binOf(array.constructor, array.length).push(array);
}
