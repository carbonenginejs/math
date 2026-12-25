# References

Published methods this package's code follows. Each site names its entry with a JSDoc `@see` line (author, year and
title). "Likely" marks code whose method matches the work where the code does not record its origin; "by way of
Carbon" marks code ported from CarbonEngine, which follows the work. Code licences are in `THIRD-PARTY-NOTICES.md`.
A patent line records a web search of Google Patents and other sources by title and authors on its date: a search,
not a clearance.

**Akenine-Möller 2001.** Tomas Akenine-Möller, "Fast 3D Triangle-Box Overlap Testing", *Journal of Graphics Tools*
6(1):29-33, 2001. doi:10.1080/10867651.2001.10487535
Patent: none found (searched 2026-12-25).
- `src/boundingBox.js`, `intersectTriangleOrientedBoxVertices`, by way of Carbon.

**Box and Muller 1958.** G. E. P. Box, Mervin E. Muller, "A Note on the Generation of Random Normal Deviates", *The
Annals of Mathematical Statistics* 29(2):610-611, 1958. doi:10.1214/aoms/1177706645
Patent: none found (searched 2026-12-25).
- `src/scalar.js`, `crtRandomGauss`, by way of Carbon, with Carbon's 0.75 exponent.

**Catmull and Rom 1974.** Edwin Catmull, Raphael Rom, "A Class of Local Interpolating Splines", *Computer Aided
Geometric Design*, Academic Press, 1974:317-326. doi:10.1016/B978-0-12-079050-0.50020-5
Patent: none found (searched 2026-12-25).
- `src/scalar.js`, `cubicInterpolate`, by way of Carbon.

**Gottschalk et al. 1996.** S. Gottschalk, M. C. Lin, D. Manocha, "OBBTree: A Hierarchical Structure for Rapid
Interference Detection", *SIGGRAPH '96*, 1996. doi:10.1145/237170.237244
Patent: none found (searched 2026-12-25).
- `src/boundingBox.js`, `intersectOrientedBoxOrientedBox`: the separating-axis test over fifteen axes. Likely, by way
  of DirectXMath.

**Matsumoto and Nishimura 1998.** Makoto Matsumoto, Takuji Nishimura, "Mersenne Twister: A 623-Dimensionally
Equidistributed Uniform Pseudo-Random Number Generator", *ACM Transactions on Modeling and Computer Simulation*
8(1):3-30, 1998. doi:10.1145/272991.272995
Patent: none found (searched 2026-12-25).
- `src/random.js`, `random.mt19937`, for Carbon's `std::mt19937`.

**Perlin 1985.** Ken Perlin, "An Image Synthesizer", *SIGGRAPH '85*, Computer Graphics 19(3):287-296, 1985.
doi:10.1145/325165.325247
Patent: none found on this noise (searched 2026-12-25); Perlin's later simplex-noise patent, US6867776,
expired 2022-01-08.
- `src/TriPerlinNoise.js`, by way of Carbon.

**Press et al. 1992.** William H. Press, Saul A. Teukolsky, William T. Vetterling, Brian P. Flannery, *Numerical
Recipes in C*, 2nd ed., Cambridge University Press, 1992, §7.1 (the constants 714025, 4096 and 150889, and the name
`jran`).
Patent: none found (searched 2026-12-25).
- `src/scalar.js`, the TriRand linear congruential generator, by way of Carbon. Likely.

**Welzl 1991.** Emo Welzl, "Smallest enclosing disks (balls and ellipsoids)", *New Results and New Trends in Computer
Science*, LNCS 555:359-370, 1991. doi:10.1007/BFb0038202
Patent: none found (searched 2026-12-25).
- `src/boundingSphere.js`, `fromPointsVector4d`, by way of Carbon.
