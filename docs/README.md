# Math documentation

Status: Experimental
Scope: `@carbonenginejs/math`
Audience: Library authors, engine authors and maintainers
Summary: Routes readers to the package's structure and its conventions.

> **This public documentation ships inside the npm artifact:** no machine paths, credentials or internal-only
> material.

## Pages

- [Architecture](architecture.md): what the package holds, its modules and their conventions.

## Current

- The Carbon maths classes (`Matrix`, `Quaternion`, `Vector2`/`3`/`4`, `Plane`, `Sphere`, `AxisAlignedBox`,
  `AxisAlignedEllipsoid`, `Ray`, `Color`, `Float_16`), TriMath, TriUtil, the bounding helpers, `Float4x3` and
  tangent packing, with Carbon's names and row-vector conventions.
- `random`: the C++ standard library's `std::mt19937` and `std::minstd_rand` engines and `std::random_device`, as
  Carbon uses them.

## Planned

- A Carbon-exact float32 precision mode, once native float agreement is established.
