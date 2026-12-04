# Changelog

All notable changes to this project are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
[Semantic Versioning](https://semver.org/).

## 0.1.1 - 2026-12-04

Fixed: the npm page shows the English README (translations moved to i18n/)

## [0.1.0] - 2026-12-04

First release.

### Added

- `equal(a, b, options)`: loose deep equality that follows `structuredClone`.
- `strictEqual(a, b, options)`: every strict flag on (prototypes, signed zero,
  symbol keys, holes, sharing shape).
- `diff(a, b, options)`: the first difference as a path, a reason, both values
  and a one line message.
- `formatPath(path)`: turns a path into an accessor chain such as
  `$.cache.get("k").value`.
- Support for plain objects, arrays, `Map`, `Set`, `Date`, `RegExp`,
  `ArrayBuffer`, typed arrays, `DataView`, errors, boxed primitives, `BigInt`,
  cycles and shared references.
- ESM and CommonJS builds with TypeScript types.
