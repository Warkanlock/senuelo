# Software architecture

## Workspace today

The root [Cargo manifest](../Cargo.toml) defines a virtual workspace. Its only member, [`senuelo-verification`](../tools/verification/Cargo.toml), is a development tool with publishing disabled.

| Path | Responsibility |
| --- | --- |
| [`tools/verification/src/`](../tools/verification/src/) | Shared fixture helpers and offline unit tests |
| [`tools/verification/tests/`](../tools/verification/tests/) | Rust regression tests for the recorded examples |
| [`tools/verification/check.sh`](../tools/verification/check.sh) | Fetch pinned artifacts, verify their identity and run the external checks |
| [`tools/verification/replay.sh`](../tools/verification/replay.sh) | Run the historical program in an isolated container |

The [contributor guide](../CONTRIBUTING.md#local-checks) lists the same checks that run in CI. The ordinary Cargo suite runs without fetching external fixtures. A separate job step retrieves the pinned inputs.

## Proposed library boundaries

**Pending approval.** [Decision 0002](adr/0002-package-boundaries.md) proposes the following crates. The approved specification and its test vectors must precede the library implementation.

| Crate | Owns | Depends on |
| --- | --- | --- |
| `senuelo` | Public Rust interface and protocol implementation | No database driver or binding |
| `senuelo-sqlite` | SQLite storage, transactions and migrations | `senuelo` and the SQLite driver |
| `senuelo-postgres` | PostgreSQL storage, transactions and migrations | `senuelo` and the PostgreSQL driver |
| `senuelo-ffi` | Foreign calling conventions, memory ownership and error translation | `senuelo` |

Keep shared behavior in `senuelo`. Each adapter owns the database-specific work. A Rust application using SQLite can then build without PostgreSQL or foreign bindings. Adding another database requires a new adapter and the same storage tests.

Separate crates add version coordination and release checks. A single crate with feature flags would simplify releases but require testing more combinations of enabled drivers and bindings. Start with the library, then add each adapter when its first working integration is ready.

## How to verify the boundaries

- **Examples.** Use the same runnable source for the quickstart and the Rust documentation. Compile it as an external consumer in CI so it can only use public items.
- **Interoperability.** Keep versioned fixtures on disk with the specification. Rust tests and independent language bindings should read the same inputs and expected bytes. Tests must never regenerate expected results from the implementation they check.
- **Storage.** Run one suite against both adapters. Keep engine-specific migration and transaction cases alongside their adapter.
- **Performance.** Measure library operations, database round trips and binding overhead separately in release builds. Report input sizes, row counts, concurrency, environment and latency percentiles. Keep fixture setup outside the timed operation.
