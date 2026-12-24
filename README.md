# @carbonenginejs/math

**Coming Soon™.** Pre-alpha; the API will change without notice.

A JavaScript port of CarbonEngine's maths library, the maths behind EVE Online's engine, with Carbon's names,
argument orders and row-vector conventions. This first piece is the C++ standard library's `std::mt19937` engine
and `std::random_device`, which Carbon's maths seeds its noise from.

## Install

```sh
npm install @carbonenginejs/math
```

## Quick start

```js
import { random } from "@carbonenginejs/math/random";

const engine = random.mt19937(5489);
const first = engine(); // 3499211612, as std::mt19937
```

## Documentation

Start with the [package documentation](docs/README.md) and the [architecture](docs/architecture.md).

## License

MIT. See [LICENSE](LICENSE) and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
