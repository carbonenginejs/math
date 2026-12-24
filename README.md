# @carbonenginejs/math

**Coming Soon™.** Pre-alpha; the API will change without notice.

A JavaScript port of CarbonEngine's maths library, the maths behind EVE Online's engine. Every function keeps
Carbon's name (camelCased), Carbon's argument order after a leading `out`, and Carbon's row-vector conventions, so
a Carbon expression transcribes in source order: `Matrix.multiply(out, a, b)` is Carbon's `a * b`, `a` applied
first.

## Install

```sh
npm install @carbonenginejs/math
```

## Quick start

```js
import { Matrix, Quaternion, Vector3 } from "@carbonenginejs/math";

const rotation = Quaternion.rotationQuaternion__AxisAngle(Quaternion.create(), Vector3.fromValues(0, 1, 0), Math.PI / 2);
const local = Matrix.transformationMatrix(Matrix.create(), Vector3.fromValues(1, 1, 1), rotation, Vector3.fromValues(0, 0, 5));
const parent = Matrix.translationMatrix__XYZ(Matrix.create(), 10, 0, 0);
const world = Matrix.multiply(Matrix.create(), local, parent); // Carbon: local * parent, local first
```

## Documentation

Start with the [package documentation](docs/README.md) and the [architecture](docs/architecture.md).

## License

MIT. Ported CarbonEngine and DirectXMath material keeps its own MIT notices; see [LICENSE](LICENSE) and
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
