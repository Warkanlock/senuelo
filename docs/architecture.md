# Architecture

An application can queue a billing job by customer ID. The customer row holds a random reference. Only the authorized mail worker needs the key to find and open the encrypted record. The key stays outside the database.

The reference keeps the address out of ordinary customer queries. [Decoys](decoys.md) let the writer place the real address among other encrypted values. A [database copy](threat-model.md#what-a-copy-reveals) can reveal which entries belong together without marking the real one. The worker reads and verifies them all before returning just the address. Encryption protects the values. We claim no additional confidentiality over one padded, authenticated ciphertext.

## Components

Use `main` for the [alpha specification](../SPEC.md) with [configurable decoys](adr/0010-configurable-decoys.md). The [tagged release](https://github.com/Warkanlock/senuelo/releases/tag/v1.0.0) supports fixed-count records only. The code on `main` still reads and writes that format.

```mermaid
flowchart TB
    JS["JavaScript implementation"] --> Vectors["Shared protocol vectors"]
    Core --> Vectors
    Tool["senuelo command"] --> Core["senuelo"]
    Tool --> Recovery["senuelo-recovery"]
    Recovery --> Core
    Python["Python binding"] --> FFI["senuelo-ffi"]
    Rust["Rust application"] --> Core
    Rust --> SQLite["senuelo-sqlite"]
    Rust --> PG["senuelo-postgres"]
    C["C application"] --> FFI
    SQLite --> Core
    PG --> Core
    FFI --> Core
    SQLite --> Lite[("SQLite")]
    PG --> Server[("PostgreSQL")]
```

The [protocol kit](../protocol/) contains the specification, vectors and supporting documents.
Implementers can use it without the Rust workspace.
The [command, C and Python bindings](adr/0009-tool-and-language-boundaries.md) share the same Rust core.

The [workspace](../Cargo.toml) builds each adapter independently. A Rust application can also call the core directly or provide a custom store.

| Component | Responsibilities |
| --- | --- |
| [JavaScript module](../site/src/sdk/) | Encode UTF-8 fields, seal and open both packed formats, and derive row IDs independently of Rust. |
| [`cmd/senuelo`](../cmd/senuelo/) | Exchange one synthetic field using raw files and Unix standard streams. |
| [`bindings/python`](../bindings/python/) | Convert Python byte strings to C buffers and translate failures to a single exception. |
| [`senuelo`](../crates/senuelo/src/lib.rs) | Derive keys and tokens, seal candidates, verify records and return the original field. |
| [`senuelo-recovery`](../crates/senuelo-recovery/) | Split and restore one random master key with two of three custodians. Each custodian stores a complete packed record. |
| [`senuelo-sqlite`](../crates/senuelo-sqlite/src/lib.rs) | Cache statements on a borrowed SQLite connection or transaction. |
| [`senuelo-postgres`](../crates/senuelo-postgres/src/lib.rs) | Bind binary parameters through a synchronous PostgreSQL client or transaction. |
| [`senuelo-ffi`](../crates/senuelo-ffi/include/senuelo.h) | Validate sizes and expose the core through a versioned C ABI with caller-owned buffers. |

## One logical record, two storage layouts

The [field policy](../GLOSSARY.md) determines the layout before lookup. Packed storage uses one record per field. The [separate layout](adr/0011-separate-value-rows.md) stores each encrypted value in its own row. The application supplies the decoy count from trusted policy so the worker can fetch every expected row and reconstruct the same record bytes.

```mermaid
flowchart TB
    App["Authorized reference, key and field context"] --> Layout{"Field policy"}
    Layout -->|Packed| T["One lookup token"]
    Layout -->|Separate| IDs["One derived ID per slot"]
    T --> Pair[("senuelo_records_v2")]
    IDs --> Rows[("field_values")]
    Rows --> Collect["Check the exact ID set and restore slot order"]
    Collect --> Open["Verify the complete record"]
    Pair --> Open
    Open --> Result["One field or failure"]
```

The [Rust row module](../crates/senuelo/src/v2/rows.rs) owns addresses, count bounds and ordering. The [SQLite](../crates/senuelo-sqlite/src/rows.rs) and [PostgreSQL](../crates/senuelo-postgres/src/rows.rs) adapters own a bounded batch query, uniqueness checks and mutations inside the caller's transaction. Both use the same verifier. A custom store passes one fetch to `Policy::resolve_with` and returns the complete set in any order. Never deduplicate results before validation.

The [JavaScript implementation](../site/src/sdk/rows.ts) and Rust use the same [address vectors](../vectors/rows-v2.json). The explorer keeps both layouts in memory for comparison. Persisting both would let someone match the identical slot bytes.

In the [layout comparison](https://blog.ignaciobrasca.com/senuelo/explorer.html#value-rows), choose **Save and compare** and then **Read field**. Switch between layouts to see which rows the worker fetches. In **Separate rows**, choose **Try a missing row**. The worker returns no value.

## One write

The diagrams below use a packed record with three decoys. [Configurable records](../SPEC.md#10-configurable-records) accept 1 to 255 decoys and occupy 597 to 75,781 bytes. For a mixed store, keep the format with the reference and use it to choose the table and lookup procedure. The [storage guide](wiki/Storage.md#migrate-a-fixed-count-record) shows how to migrate existing fields.

`MasterKey::seal_v2` takes a trusted field context, one value and three [decoys](decoys.md). It returns three binary objects. The application opens a transaction and passes it to the adapter.

```mermaid
flowchart LR
    Field["v2::Sealed"] -->|"code · 32 B"| Row["Application row"]
    Field -->|"token · 32 B"| Pair["senuelo_records_v2"]
    Field -->|"record · 1,189 B"| Pair
    Row --> Check{"Both inserts succeed?"}
    Pair --> Check
    Check -->|Yes| Commit["Commit"]
    Check -->|No| Rollback["Roll back"]
```

The application enforces code word uniqueness. The adapter uses the token as the primary key. Roll back the whole transaction on any error. A duplicate token aborts a PostgreSQL transaction. SQLite can leave earlier statements pending. For a collision, retry in a new transaction with a fresh call to `seal_v2`. See [replacement and deletion](wiki/Storage.md#replace-or-delete-a-field) for conditional updates.

For a caller-owned buffer, [`seal_in_place_v2`](rust-api.md#in-place-encryption-on-main) writes the record in place and returns the code word and token separately. It clears the entire buffer on failure.

## One read

```mermaid
sequenceDiagram
    participant A as Application
    participant S as SQL adapter
    participant K as Rust core
    participant DB as Database
    A->>DB: Start a read transaction
    A->>DB: Read customer by ID
    DB-->>A: Code word and key epoch
    A->>S: v2::resolve with key, context and code word
    S->>K: resolve_with_v2 and fetch callback
    K->>S: Invoke callback with derived token
    S->>DB: Select record by token
    DB-->>S: One complete record
    S-->>K: 1,189 bytes
    K->>K: Authenticate and validate all four slots
    K-->>S: Verified value
    S-->>A: Verified value
    A->>DB: Commit
```

Read both rows in [one snapshot](adr/0008-storage-consistency.md) so a concurrent rotation cannot remove the record between queries. Use a short SQLite transaction or a read-only PostgreSQL transaction at `REPEATABLE READ`. Retain the old key until the last reader of its epoch finishes.

The application selects the key for the stored epoch and reconstructs the context from the authorized request. [`resolve_with_v2`](../crates/senuelo/src/v2.rs) derives the token once and uses it for both lookup and authentication. An invalid context length fails before the callback. A missing record or failed check returns one error and no plaintext. Query timing and repeated token lookups [remain observable](threat-model.md).

For a custom store, implement the synchronous callback in the [Rust API](rust-api.md). When the caller already has the record, call `MasterKey::open_v2` directly.

## Independent databases

A retailer can total invoices across branches without giving Finance either branch’s billing key. Each branch keeps the customer reference and all encrypted rows in its own database. Its authorized worker uses an independent key and a context that includes the branch, customer and field. The same customer ID can appear at both branches.

The [Rust example](../crates/senuelo-sqlite/examples/independent_stores.rs) checks that swapping keys fails. The [JavaScript report](../site/branches.mjs) adds $120 and $80 without opening any address. Both examples simulate two branches in one process. In deployment, restrict each worker to its own key and send Finance just the totals.

Independent keys limit which branch a worker can read. Decoys conceal the real value’s position within that branch. Transactions cover one database at a time. A report that needs a common cutoff must coordinate it separately.

## Extending the implementation

- **Adapters** own their SQL statements. Applications own connections, migrations and transactions. Test duplicate rejection, conditional replacement, rollback, deletion and a dump with synthetic data.
- **Bindings** must check buffer lengths before writing and preserve outputs on failure. Run the [configurable](../vectors/v2.json) and [fixed-count fixtures](../vectors/v1.json) through the binding.
- **Wire changes** require a versioned specification and independently generated expected bytes. Run the [local checks](../CONTRIBUTING.md#local-checks), including Rust documentation tests and the [C smoke test](../crates/senuelo-ffi/tests/smoke.sh).

[Package boundaries](adr/0002-package-boundaries.md) · [Core implementation](adr/0005-v1-performance.md) · [Database statements](adr/0006-database-statements.md) · [Engineering review](engineering-review.md) · [Benchmarks](benchmarks.md)
