// Ours, not Carbon's: plumbing for temporaries. Carbon keeps its temporaries on the stack as value types; JavaScript
// has none, so a hot path takes its scratch from here and hands it back. The classes' `alloc` and `unalloc` statics
// are the doors; this module is internal and not exported.
//
// Typed arrays are kept in bins by constructor and length. A class asks for its bin once, when its module loads, and
// its `alloc` and `unalloc` then pop and push that array with no lookup. Classes of one type and length share a bin.
// A returned array is handed out again as it is: pooling only its buffer would make a new view on every allocation,
// which is the garbage the pool is there to avoid.

/** Bins of returned arrays, by constructor and then length. */
const bins = new Map();

/**
 * The bin for one constructor and length, made on first use. Called once per class, at module load; never per
 * allocation.
 *
 * @meta.cjs
 * @param {Function} Type A typed-array constructor.
 * @param {number} length The array length.
 * @returns {Array<ArrayBufferView>} The bin: the arrays of that type and length that wait to be handed out again.
 */
export function binOf(Type, length)
{
    let byLength = bins.get(Type);
    if (byLength === undefined) bins.set(Type, byLength = new Map());

    let bin = byLength.get(length);
    if (bin === undefined) byLength.set(length, bin = []);

    return bin;
}
