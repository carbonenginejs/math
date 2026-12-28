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
