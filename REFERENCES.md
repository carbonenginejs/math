# References

Published methods this package's code follows. Each site names its entry with a JSDoc `@see` line (author, year and
title). "Likely" marks code whose method matches the work where the code does not record its origin. Code licences
are in `THIRD-PARTY-NOTICES.md`.

**Akenine-Möller 2001.** Tomas Akenine-Möller, "Fast 3D Triangle-Box Overlap Testing", *Journal of Graphics Tools*
6(1):29-33, 2001. doi:10.1080/10867651.2001.10487535
- `src/boundingBox.js`, `intersectTriangleOrientedBoxVertices`.

**Box and Muller 1958.** G. E. P. Box, Mervin E. Muller, "A Note on the Generation of Random Normal Deviates", *The
Annals of Mathematical Statistics* 29(2):610-611, 1958. doi:10.1214/aoms/1177706645
- `src/scalar.js`, `crtRandomGauss`, with Carbon's 0.75 exponent.

**Catmull and Rom 1974.** Edwin Catmull, Raphael Rom, "A Class of Local Interpolating Splines", *Computer Aided
Geometric Design*, Academic Press, 1974:317-326. doi:10.1016/B978-0-12-079050-0.50020-5
- `src/scalar.js`, `cubicInterpolate`.

**Ericson 2004.** Christer Ericson, *Real-Time Collision Detection*, Morgan Kaufmann, 2004, §5.1.9, "Closest Points
of Two Line Segments". ISBN 978-1-55860-732-3
- `src/Ray.js`, `squaredDistanceToSegment`: the closest points of two segments, with the ray's end unbounded.

**Ericson 2004, closest point on a triangle.** Christer Ericson, *Real-Time Collision Detection*, Morgan Kaufmann,
2004, §5.1.5, "Closest Point on Triangle to Point". ISBN 978-1-55860-732-3
- `src/geometry.js`, `closestPointOnTriangle`: the Voronoi-region test.

**Gottschalk et al. 1996.** S. Gottschalk, M. C. Lin, D. Manocha, "OBBTree: A Hierarchical Structure for Rapid
Interference Detection", *SIGGRAPH '96*, 1996. doi:10.1145/237170.237244
- `src/boundingBox.js`, `intersectOrientedBoxOrientedBox`: the separating-axis test over fifteen axes. Likely, by way
  of DirectXMath.

**Kay and Kajiya 1986.** Timothy L. Kay, James T. Kajiya, "Ray Tracing Complex Scenes", *SIGGRAPH '86*, Computer
Graphics 20(4):269-278, 1986. doi:10.1145/15886.15916
- `src/BoxShape.js`, `intersectLine`: the three slabs.

**Marsaglia 1972.** George Marsaglia, "Choosing a Point from the Surface of a Sphere", *The Annals of Mathematical
Statistics* 43(2):645-646, 1972. doi:10.1214/aoms/1177692644
- `src/Vector4.js`, `random`: the two-disc rejection method, as gl-matrix's `vec4.random`.

**Matsumoto and Nishimura 1998.** Makoto Matsumoto, Takuji Nishimura, "Mersenne Twister: A 623-Dimensionally
Equidistributed Uniform Pseudo-Random Number Generator", *ACM Transactions on Modeling and Computer Simulation*
8(1):3-30, 1998. doi:10.1145/272991.272995
- `src/random.js`, `random.mt19937`, for Carbon's `std::mt19937`.

**Perlin 1985.** Ken Perlin, "An Image Synthesizer", *SIGGRAPH '85*, Computer Graphics 19(3):287-296, 1985.
doi:10.1145/325165.325247
- `src/TriPerlinNoise.js`.

**Press et al. 1992.** William H. Press, Saul A. Teukolsky, William T. Vetterling, Brian P. Flannery, *Numerical
Recipes in C*, 2nd ed., Cambridge University Press, 1992, §7.1 (the constants 714025, 4096 and 150889, and the name
`jran`).
- `src/scalar.js`, the TriRand linear congruential generator. Likely.

**Shoemake 1992.** Ken Shoemake, "Uniform Random Rotations", *Graphics Gems III*, ed. David Kirk, Academic Press,
1992:124-132.
- `src/Quaternion.js`, `random`: three uniform draws, as gl-matrix's `quat.random`.

**Welzl 1991.** Emo Welzl, "Smallest enclosing disks (balls and ellipsoids)", *New Results and New Trends in Computer
Science*, LNCS 555:359-370, 1991. doi:10.1007/BFb0038202
- `src/boundingSphere.js`, `fromPointsVector4d`.
