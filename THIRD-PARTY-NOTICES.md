# Third-Party Notices

## CarbonEngine math

`src/matrix.js`, `quaternion.js`, `vector2.js`, `vector3.js`, `vector4.js`, `plane.js`, `sphere.js`,
`axisAlignedBox.js`, `axisAlignedEllipsoid.js`, `ray.js`, `color.js`, `float16.js` and their `*Float32.js` tables port
CarbonEngine's `math` library.

- Project: CarbonEngine `math`
- Copyright (c) 2026 CCP Games
- License: MIT; terms reproduced below

## CarbonEngine Trinity and mesh

`src/triMath.js`, `triUtil.js`, `boundingBox.js`, `boundingSphere.js` and `matrixUtils.js` port maths from
CarbonEngine's `trinity` repository (`TriMath.h`, `TriUtil.h`, `Utilities/BoundingBox.h`, `BoundingSphere.h`,
`MatrixUtils.h`). `src/tangents.js` ports the packing maths of the `mesh` repository's `cmf/tangents.h`.

- Projects: CarbonEngine `trinity` and `mesh`
- Copyright (c) 2026 Fenris Creations
- License: MIT; terms reproduced below

## DirectXMath

Where Carbon's maths calls DirectXMath, the port reproduces those routines lane by lane, among them the oriented-box
separating-axis test and the vector permutes in `src/boundingBox.js`, and the vector routines `boundingSphere.js`,
`quaternion.js`, `triMath.js` and `triUtil.js` follow. `src/directXMath.js` ports the routines Carbon's code calls
directly, which `Vector3.directX`, `Quaternion.directX` and `Matrix.directX` expose: `XMVector3Rotate`,
`XMVector3LengthEst`, `XMQuaternionRotationMatrix`, `XMMatrixLookAtLH`, `XMMatrixPerspectiveRH` and
`XMMatrixDecompose`.

- Project: <https://github.com/microsoft/DirectXMath>
- Copyright (c) Microsoft Corporation.
- License: MIT; terms reproduced below

## The C++ standard library's random engines

`src/random.js` implements `std::mt19937` from the algorithm the C++ standard specifies (Matsumoto and
Nishimura's Mersenne Twister, with the standard's parameters and seeding), and `std::random_device` from the host's
cryptographic random source. It copies no library's source.

## MIT terms for CarbonEngine and DirectXMath material

Permission is hereby granted, free of charge, to any person obtaining a copy of
this software and associated documentation files (the "Software"), to deal in
the Software without restriction, including without limitation the rights to
use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
the Software, and to permit persons to whom the Software is furnished to do so,
subject to the following conditions:

The above copyright notices and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
