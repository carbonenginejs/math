# Math architecture

Status: Experimental
Scope: `@carbonenginejs/math`
Audience: Library authors, engine authors and maintainers
Summary: Defines what the package holds and the conventions its modules keep.

## Purpose

The package is CarbonEngine's maths library in JavaScript: maths only, below every other CarbonEngineJS package
that needs it. It imports nothing but its own modules.

## Modules

| Module | Holds |
|---|---|
| `random` | `random.mt19937( seed )`, a callable `std::mt19937` engine, and `random.randomDevice()`, the stand-in for `std::random_device` |

## Conventions

- **Exactness.** `random.mt19937` reproduces the native engine's sequence for every seed, so a persisted seed
  replays the same values the native code draws.
- **Callables.** An engine is a function, called as Carbon calls `randGen()`, not a class.
