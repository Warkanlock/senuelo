# 0002. Rust package boundaries

Proposed, pending author approval.

## Single crate with optional features

A single `senuelo` crate could expose SQLite, PostgreSQL and foreign language bindings through optional feature flags. Consumers would track one version, but a change to any integration would require a release of the whole crate. CI would need to test supported feature combinations.

## Recommendation

Keep the public Rust API in `senuelo`. Put the database drivers in `senuelo-sqlite` and `senuelo-postgres`, and the foreign function interface in `senuelo-ffi`. Each integration would depend on `senuelo`. Applications could select only the packages they use.

Separate packages let an adapter ship a fix independently. A breaking change to the public API would require coordinating compatible versions, testing each affected package and publishing the core crate first. The [architecture guide](../architecture.md) describes how to check these boundaries.

## Precedents

[Automerge’s Rust workspace](https://github.com/automerge/automerge/blob/bc2d09ef52672fc7b1453d249c2995e9345ea381/rust/Cargo.toml) separates the library from its C and WebAssembly bindings. Follow [egg’s rustdoc example](https://github.com/egraphs-good/egg/blob/73975c9819efb4af2f3c6c1b44fa53f8c5742574/src/lib.rs) by running the public quickstart as a documentation test. Keep citation metadata at the repository root, as [DuckDB](https://github.com/duckdb/duckdb/blob/963fdefcd1046f08835a685cf7ededad2c471994/CITATION.cff) does.
