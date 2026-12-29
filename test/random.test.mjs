import assert from "node:assert/strict";
import { test } from "node:test";
import { random } from "../src/random.js";

test("std::mt19937 gives the C++ standard's required value: 4123659995 on the 10000th draw from seed 5489", () =>
{
    const engine = random.mt19937(5489);
    let value = 0;
    for (let i = 0; i < 10000; i++) value = engine();
    assert.equal(value, 4123659995);
});

test("std::mt19937 starts from seed 5489 with 3499211612, the standard sequence's first value", () =>
{
    assert.equal(random.mt19937(5489)(), 3499211612);
});

test("two engines with one seed give one sequence; the seed is taken as unsigned 32-bit", () =>
{
    const a = random.mt19937(1234), b = random.mt19937(1234 + 2 ** 32);
    for (let i = 0; i < 700; i++) assert.equal(a(), b());
});

test("randomDevice gives unsigned 32-bit integers", () =>
{
    for (let i = 0; i < 16; i++)
    {
        const value = random.randomDevice();
        assert.ok(Number.isInteger(value) && value >= 0 && value <= 0xffffffff);
    }
});

test("std::minstd_rand gives the C++ standard's required value: 399268537 on the 10000th draw from seed 1", () =>
{
    const engine = random.minstdRand(1);
    let value = 0;
    for (let i = 0; i < 10000; i++) value = engine();
    assert.equal(value, 399268537);
});

test("std::minstd_rand steps by 48271 modulo 2^31 - 1, checked against BigInt arithmetic", () =>
{
    const engine = random.minstdRand(0xdeadbeef);
    let state = BigInt(0xdeadbeef) % 2147483647n;
    for (let i = 0; i < 2000; i++)
    {
        state = state * 48271n % 2147483647n;
        assert.equal(engine(), Number(state));
    }
});

test("std::minstd_rand takes its seed modulo 2^31 - 1, and a zero result as 1", () =>
{
    assert.equal(random.minstdRand(1)(), 48271);
    assert.equal(random.minstdRand(0)(), 48271);
    assert.equal(random.minstdRand(2147483647)(), 48271);
    assert.equal(random.minstdRand(2147483648)(), 48271);
    assert.equal(random.minstdRand(2147483649)(), 2 * 48271);
    // the seed is unsigned 32-bit
    assert.equal(random.minstdRand(2 + 2 ** 32)(), 2 * 48271);
});

test("createMinStdRandom gives generate_canonical<float, 24> of minstd_rand: floor((draw - 1) / 127) * 2^-24", () =>
{
    const next = random.createMinStdRandom(1);
    // draws 48271 and 182605794
    assert.equal(next(), Math.floor(48270 / 127) * 2 ** -24);
    assert.equal(next(), Math.floor(182605793 / 127) * 2 ** -24);
});

test("createMinStdRandom redraws a value in the incomplete top bucket and stays a float in [0, 1)", () =>
{
    // The reference draws from its own engine and applies the standard's rejection: S >= 127 * 2^24 is redrawn.
    const seed = 12345;
    const engine = random.minstdRand(seed), next = random.createMinStdRandom(seed);
    let redraws = 0;
    for (let i = 0; i < 20000; i++)
    {
        let s = engine() - 1;
        while (s >= 127 * 2 ** 24)
        {
            redraws++;
            s = engine() - 1;
        }
        const expected = Math.floor(s / 127) * 2 ** -24;
        const value = next();
        assert.equal(value, expected);
        assert.ok(value >= 0 && value < 1);
        assert.equal(value, Math.fround(value));
    }
    // about 0.78% of draws fall in the top bucket
    assert.ok(redraws > 0);
});

test("std::minstd_rand steps a sample of its states, and both ends, to state * 48271 modulo 2^31 - 1", () =>
{
    const modulus = 2147483647;
    // below 2^53, so the product is exact
    const check = state => assert.equal(random.minstdRand(state)(), state * 48271 % modulus, "state " + state);

    // every 16381st of the 2^31 - 2 states
    for (let state = 1; state < modulus; state += 16381) check(state);

    // the ends, and the states about each multiple of Schrage's quotient, 44488, where the high part steps
    for (let state = 1; state < 2000; state++) check(state);
    for (let state = modulus - 2000; state < modulus; state++) check(state);
    for (let high = 1; high <= 48271; high += 97)
    {
        const edge = high * 44488;
        if (edge - 1 < modulus) check(edge - 1);
        if (edge < modulus) check(edge);
        if (edge + 1 < modulus) check(edge + 1);
    }
});

test("randomDevice gives a new draw on each call", () =>
{
    const seen = new Set();
    for (let i = 0; i < 64; i++) seen.add(random.randomDevice());
    assert.ok(seen.size > 60);
});

test("std::mt19937 regenerates its state as the standard's recurrence, with every index taken modulo 624", () =>
{
    // The standard's engine written with remainders, as the reference.
    function reference(seed)
    {
        const state = new Uint32Array(624);
        state[0] = seed;
        for (let i = 1; i < 624; i++) state[i] = Math.imul(1812433253, state[i - 1] ^ state[i - 1] >>> 30) + i;
        let cursor = 624;
        return function()
        {
            if (cursor === 624)
            {
                for (let i = 0; i < 624; i++)
                {
                    const bits = state[i] & 0x80000000 | state[(i + 1) % 624] & 0x7fffffff;
                    state[i] = state[(i + 397) % 624] ^ bits >>> 1 ^ (bits & 1 ? 0x9908b0df : 0);
                }
                cursor = 0;
            }
            let value = state[cursor++];
            value ^= value >>> 11;
            value ^= value << 7 & 0x9d2c5680;
            value ^= value << 15 & 0xefc60000;
            value ^= value >>> 18;
            return value >>> 0;
        };
    }

    for (const seed of [ 0, 1, 5489, 0x80000000, 0xffffffff ])
    {
        const engine = random.mt19937(seed), expected = reference(seed);
        // sixteen passes over the state
        for (let i = 0; i < 16 * 624; i++)
        {
            const value = engine(), want = expected();
            if (value !== want) assert.equal(value, want, "seed " + seed + ", draw " + i);
        }
    }
});
