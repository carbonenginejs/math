# Math architecture

Status: Experimental
Scope: `@carbonenginejs/math`
Audience: Library authors, engine authors and maintainers
Summary: Defines what the package holds and the conventions its modules keep.

## Purpose

The package is CarbonEngine's maths library in JavaScript: maths only, below every other CarbonEngineJS package
that needs it. It imports nothing but its own modules.

## Modules

| Module | Carbon source | Holds |
|---|---|---|
| `matrix`, `quaternion`, `vector2`, `vector3`, `vector4` | `math` | `Matrix`, `Quaternion`, `Vector2`, `Vector3`, `Vector4` |
| `plane`, `sphere`, `axisAlignedBox`, `axisAlignedEllipsoid`, `ray` | `math` | `Plane`, `Sphere`, `AxisAlignedBox`, `AxisAlignedEllipsoid`, `Ray` |
| `color`, `float16` | `math` | `Color`; `Float_16` and the half vectors |
| `triMath` | `trinity/Include/TriMath.h` | TriMath's free functions, `TriPerlinNoise` and the double-precision `Matrix4d` functions |
| `triUtil` | `trinity/TriUtil.h` | the gamma conversions |
| `boundingBox`, `boundingSphere`, `matrixUtils` | `trinity/Utilities` | the bounding helpers; `Float4x3` |
| `tangents` | `mesh/include/cmf/tangents.h` | tangent packing (`packTangents`, `unpackTangents`, `TangentCompression`) |
| `directXMath` | DirectXMath | the DirectXMath routines Carbon calls directly: `xmVector3Rotate` |
| `initialize` | ours | `initializeMath`, which selects the precision once |
| `random` | the C++ standard library | `random.mt19937( seed )`, a callable `std::mt19937`, and `random.randomDevice()` |

The barrel (`@carbonenginejs/math`) exports every module but `random`, which has its own subpath.

## Conventions

- **Names and arguments.** Each Carbon type is a class whose camelCase statics take the output first and return it
  (`Vector3.cross(out, a, b)`). A Carbon header that holds only free functions is a camelCase namespace
  (`triMath.triClamp`). Overloads are split by a discriminator suffix (`translationMatrix__XYZ`); the bare name
  routes by argument count.
- **Row vectors.** Carbon is row-vector: `v' = v * M`, and compositions read left to right in application order.
  `Matrix.multiply(out, a, b)` is Carbon's `a * b`. `Matrix.transform` is `p * m`;
  `Matrix.transformByTranspose` is Carbon's `m * p`, which dots the matrix rows.
- **Storage.** Values are plain `Float32Array`s (`Uint16Array` for half vectors) in Carbon's row-major order. That is
  byte-identical to a column-major matrix of the same transform: element `_rc` sits at `[(r - 1) * 4 + (c - 1)]`,
  the basis rows at `[0..2]`, `[4..6]`, `[8..10]`, the translation at `[12..14]`.
- **Precision.** `initializeMath({ precision: "double" })`, the default, computes scalar intermediates in double and
  rounds where Carbon stores a `float`: a value type such as a `Vector3` or `Matrix`, or a `float` local. A
  `"float32"` request throws `CARBON_FLOAT32_UNAVAILABLE`: native float agreement is not established.
- **Exactness of the random engine.** `random.mt19937` reproduces the native engine's sequence for every seed.
- **Temporaries.** `Vector2`, `Vector3`, `Vector4`, `Quaternion`, `Matrix`, `Plane`, `AxisAlignedBox`, `Sphere` and
  `Ray` have `alloc` and `unalloc` (and `Vector3.unallocMany`): ours, not Carbon's. Carbon keeps temporaries on the
  stack as value types; JavaScript has none, so a hot path takes scratch from a pool and hands it back. A pooled
  value holds whatever it last held.
