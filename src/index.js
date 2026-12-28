// Carbon math, ported. Every function carries Carbon's name (camelCased),
// Carbon's argument order after the leading `out`, and donor algorithms/branches.
// Scalar arithmetic uses double intermediates; float storage boundaries alone
// do not establish native float arithmetic parity.
//
// Storage is plain Float32Array in Carbon's row-major flat order, which is
// byte-identical to gl-matrix's column-major layout: element _rc sits at
// [(r-1)*4 + (c-1)], basis rows X/Y/Z at [0..2]/[4..6]/[8..10], translation
// at [12..14]. Values produced here are therefore valid gl-matrix values and
// vice versa; only the composition conventions differ (Carbon is row-vector,
// v' = v * M, compositions read left-to-right in application order).
//

export * from "./AxisAlignedBox.js";
export * from "./AxisAlignedEllipsoid.js";
export * from "./BoxShape.js";
export * from "./Color.js";
export * from "./Float4x3.js";
export * from "./Float_16.js";
export * from "./Matrix.js";
export * from "./Matrix3.js";
export * from "./Matrix4d.js";
export * from "./Vector3d.js";
export * from "./Plane.js";
export * from "./Quaternion.js";
export * from "./Ray.js";
export * from "./Sphere.js";
export * from "./TriPerlinNoise.js";
export * from "./Vector2.js";
export * from "./Vector2_16.js";
export * from "./Vector3.js";
export * from "./Vector3_16.js";
export * from "./Vector4.js";
export * from "./Vector4_16.js";
export * as scalar from "./scalar.js";
export * as boundingBox from "./boundingBox.js";
export * as boundingSphere from "./boundingSphere.js";
export * as tangents from "./tangents.js";
export * as geometry from "./geometry.js";
export * as polynomial from "./polynomial.js";

export { initializeMath } from "./initialize.js";
