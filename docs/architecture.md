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
| `Matrix`, `Quaternion`, `Vector2`, `Vector3`, `Vector4` | `math`; the TriMath and TriUtil functions on each type | the classes of the same names |
| `Plane`, `Sphere`, `AxisAlignedBox`, `AxisAlignedEllipsoid`, `Ray` | `math` | the classes of the same names |
| `Color`, `Float_16`, `Vector2_16`, `Vector3_16`, `Vector4_16` | `math` | `Color`; the half-precision float and vectors |
| `Matrix4d`, `TriPerlinNoise` | `trinity/include/TriMath.h` | the double-precision matrix functions; one-dimensional Perlin noise |
| `Vector3d` | `destiny/src/Vector3d.h` | Destiny's double-precision vector, a `Float64Array` |
| `Float4x3` | `trinity/Utilities/MatrixUtils.h` | the 3x4 bone matrix |
| `scalar` | `trinity/include/TriMath.h`, `trinity/TriUtil.h` | maths on plain numbers: TriMath's typeless functions and constants, the gamma conversions, the random functions that return one number (the CRT stream, TriRand, the particle system's generator, and the standard library's `uniformInt` and `uniformRealFloat` over an engine), the per-channel sRGB pair, Blue's float `equals` and the Hermite curve's `hermiteDerivative`, and ours: the degree conversions, `smoothStep`, `dwordToFloat` and `floatToDword`, and the gl-matrix and three.js conveniences (`fract`, `euclideanModulo`, `pingPong`, `wrapAngle`, `remap`, `damp`, `gcd`, `lcm`, `isPowerOfTwo`) |
| `boundingBox`, `boundingSphere` | `trinity/Utilities` | the bounding helpers |
| `tangents` | `mesh/include/cmf/tangents.h` | tangent packing (`packTangents`, `unpackTangents`, `TangentCompression`), and ours: the format readers' four-angle frame helpers (`packFrames`, `decodeFrame`, `unpackMesh`) |
| `geometry` | ours; `trinity/Utilities/GeometryUtils.h` | the format readers' mesh helpers: face normals, generated normals, tangents and binormals, bounds; Carbon's ray and triangle tests, `intersectTri` and `intersectTriEdges`, and the squared distance to a segment |
| `polynomial` | `destiny/src/Collision.cpp` | root finding on plain numbers: Destiny's quadratic solver, `solveQuadratic` |
| `Matrix3` | ours | a 3x3 matrix, which Carbon's maths has none of, with gl-matrix's `mat3` operations in Carbon's order |
| `Vector3.directX`, `Quaternion.directX`, `Matrix.directX` | DirectXMath | the DirectXMath routines Carbon calls directly, on the type they act on: `Vector3.directX.rotate` and `lengthEst`, `Quaternion.directX.fromMatrix`, `Matrix.directX.lookAtLH`, `perspectiveRH` and `decompose`. Their bodies and the `XM_` constants live in `directXMath.js`, which the barrel does not export |
| `initialize` | ours | `initializeMath`, which selects the precision once |
| `random` | the C++ standard library | `random.mt19937( seed )` and `random.minstdRand( seed )`, callable `std::mt19937` and `std::minstd_rand` engines; `random.createMinStdRandom( seed )`, the floats in [0, 1) Carbon draws from a `std::minstd_rand`; and `random.randomDevice()` |

The barrel (`@carbonenginejs/math`) exports every module but `random`, which has its own subpath.

## Conventions

- **Names and arguments.** Each Carbon type is a class whose camelCase statics take the output first and return it
  (`Vector3.cross(out, a, b)`). A free function goes on the class it acts on (Carbon's `TriMatrixTranslate` is
  `Matrix.translateAfter`); one with no single type is in a camelCase namespace (`scalar.clamp`). Each of Carbon's
  overloads has its own name: the form taking the class shape is unsuffixed, and each other form says what it takes,
  `Values` for loose scalars (`Matrix.fromScaling(out, scaling)`, `Matrix.fromScalingValues(out, x, y, z)`).
  `exactEquals` compares exactly; `equals` takes a tolerance, Carbon's 1e-5 by default. The vectors also carry
  gl-matrix's operations under gl-matrix's names (`scaleAndAdd`, `distance`, `transformMat3`), ours, for consumers. Angles are radians, as
  Carbon's are; each function that takes or returns one has a `Degrees` form beside it, ours
  (`Matrix.fromAxisAngleDegrees`).
- **Row vectors.** Carbon is row-vector: `v' = v * M`, and compositions read left to right in application order.
  `Matrix.multiply(out, a, b)` is Carbon's `a * b`. `Matrix.transformVector4` (and its Vector3 and Vector2 forms) is `p * m`;
  `Matrix.transformByTranspose` is Carbon's `m * p`, which dots the matrix rows. An incremental operation names its
  order: `Matrix.rotateZBefore(out, angle, m)` is the Z rotation times `m`, the rotation applied first, as
  `translateBefore(out, v, m)` is; `Matrix3` and `Quaternion` follow the same rule.
- **Storage.** Values are plain `Float32Array`s (`Uint16Array` for half vectors) in Carbon's row-major order. That is
  byte-identical to a column-major matrix of the same transform: element `_rc` sits at `[(r - 1) * 4 + (c - 1)]`,
  the basis rows at `[0..2]`, `[4..6]`, `[8..10]`, the translation at `[12..14]`.
- **Precision.** `initializeMath({ precision: "double" })`, the default, computes scalar intermediates in double and
  rounds where Carbon stores a `float`: a value type such as a `Vector3` or `Matrix`, or a `float` local. A
  `"float32"` request throws `CARBON_FLOAT32_UNAVAILABLE`: native float agreement is not established.
- **Exactness of the random engines.** `random.mt19937` and `random.minstdRand` reproduce the native engines'
  sequences for every seed.
- **Temporaries.** `Vector2`, `Vector3`, `Vector3d`, `Vector4`, `Quaternion`, `Matrix`, `Plane`, `AxisAlignedBox`,
  `Sphere` and `Ray` have `alloc` and `unalloc` (and `Vector3.unallocMany`): ours, not Carbon's. Carbon keeps temporaries on the
  stack as value types; JavaScript has none, so a hot path takes scratch from a pool and hands it back. A pooled
  value holds whatever it last held.
