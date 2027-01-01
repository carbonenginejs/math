# References

Published works this package's code draws on, credited by author, year and title. An entry names a code location
only where that is provable: for our own code, where we followed the work; for Carbon's or a third party's code, only
where that code's own source cites the work. A named site carries a JSDoc `@see` line for its entry. Code licences
are in `THIRD-PARTY-NOTICES.md`.

**Akenine-Möller 2001.** Tomas Akenine-Möller, "Fast 3D Triangle-Box Overlap Testing", *Journal of Graphics Tools*
6(1):29-33, 2001. doi:10.1080/10867651.2001.10487535

**Box and Muller 1958.** G. E. P. Box, Mervin E. Muller, "A Note on the Generation of Random Normal Deviates", *The
Annals of Mathematical Statistics* 29(2):610-611, 1958. doi:10.1214/aoms/1177706645
- `src/scalar.js`, `crtRandomGauss`, with Carbon's 0.75 exponent.

**Capens.** Nicolas Capens, "Smallest Enclosing Spheres", flipcode.
https://www.flipcode.com/archives/Smallest_Enclosing_Spheres.shtml
- `src/boundingSphere.js`, `fromPointsVector4d`, as Carbon's `BoundingSphereFromPoints` cites it.

**Catmull and Rom 1974.** Edwin Catmull, Raphael Rom, "A Class of Local Interpolating Splines", *Computer Aided
Geometric Design*, Academic Press, 1974:317-326. doi:10.1016/B978-0-12-079050-0.50020-5

**Ericson 2004.** Christer Ericson, *Real-Time Collision Detection*, Morgan Kaufmann, 2004, §5.1.9, "Closest Points
of Two Line Segments". ISBN 978-1-55860-732-3

**Ericson 2004, closest point on a triangle.** Christer Ericson, *Real-Time Collision Detection*, Morgan Kaufmann,
2004, §5.1.5, "Closest Point on Triangle to Point". ISBN 978-1-55860-732-3

**Fischer, Gärtner and Kutz.** Kaspar Fischer, Bernd Gärtner, Martin Kutz, "Fast Smallest-Enclosing-Ball Computation
in High Dimensions". http://hbf.github.io/miniball/seb.pdf
- `src/boundingSphere.js`, `fromPointsVector4d`, as Carbon's `BoundingSphereFromPoints` cites it.

**Gottschalk et al. 1996.** S. Gottschalk, M. C. Lin, D. Manocha, "OBBTree: A Hierarchical Structure for Rapid
Interference Detection", *SIGGRAPH '96*, 1996. doi:10.1145/237170.237244

**Kay and Kajiya 1986.** Timothy L. Kay, James T. Kajiya, "Ray Tracing Complex Scenes", *SIGGRAPH '86*, Computer
Graphics 20(4):269-278, 1986. doi:10.1145/15886.15916
- `src/BoxShape.js`, `intersectLine`: the three slabs.

**Lengyel 2001.** Eric Lengyel, "Computing Tangent Space Basis Vectors for an Arbitrary Mesh", Terathon Software,
2001, revised 2004. https://terathon.com/blog/tangent-space.html
- `src/geometry.js`, `generateTangents`.

**Marsaglia 1972.** George Marsaglia, "Choosing a Point from the Surface of a Sphere", *The Annals of Mathematical
Statistics* 43(2):645-646, 1972. doi:10.1214/aoms/1177692644

**Matsumoto and Nishimura 1998.** Makoto Matsumoto, Takuji Nishimura, "Mersenne Twister: A 623-Dimensionally
Equidistributed Uniform Pseudo-Random Number Generator", *ACM Transactions on Modeling and Computer Simulation*
8(1):3-30, 1998. doi:10.1145/272991.272995
- `src/random.js`, `random.mt19937`, for Carbon's `std::mt19937`.

**Perlin 1985.** Ken Perlin, "An Image Synthesizer", *SIGGRAPH '85*, Computer Graphics 19(3):287-296, 1985.
doi:10.1145/325165.325247

**Press et al. 1992.** William H. Press, Saul A. Teukolsky, William T. Vetterling, Brian P. Flannery, *Numerical
Recipes in C*, 2nd ed., Cambridge University Press, 1992, §7.1 (the constants 714025, 4096 and 150889, and the name
`jran`).

**Shoemake 1992.** Ken Shoemake, "Uniform Random Rotations", *Graphics Gems III*, ed. David Kirk, Academic Press,
1992:124-132.

**Welzl 1991.** Emo Welzl, "Smallest enclosing disks (balls and ellipsoids)", *New Results and New Trends in Computer
Science*, LNCS 555:359-370, 1991. doi:10.1007/BFb0038202
