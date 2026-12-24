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
