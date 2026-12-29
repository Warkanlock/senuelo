# Troubleshoot a field operation

Reproduce the problem with the [synthetic SQLite example](Getting-started.md). Keep keys, tokens, plaintext and decoys out of logs and issue reports.

```mermaid
flowchart TD
    Stage{"Which step failed?"} -->|Fetch| Git["Check tag and Git credentials"]
    Stage -->|Build| Build["Check toolchain and workspace"]
    Stage -->|Write| Write["Roll back both writes"]
    Write --> Inputs["Check byte limits and schema"]
    Stage -->|Read| Read["Preserve both rows"]
    Read --> Key["Check epoch, context and backup"]
```

## Git cannot find the release

Check whether your current Git credentials can read the tag.

```sh
git ls-remote --exit-code https://github.com/Warkanlock/senuelo.git refs/tags/v1.0.0
```

A successful check prints an object ID and `refs/tags/v1.0.0`. If Git reports a missing repository, confirm that the account in your Git credential manager has read access to the private repository.

If Git finds the tag but Cargo fails to fetch it, let Cargo use the Git command line. Run this in your application directory in a POSIX shell.

```sh
export CARGO_NET_GIT_FETCH_WITH_CLI=true
cargo add --git https://github.com/Warkanlock/senuelo.git --tag v1.0.0 senuelo senuelo-sqlite
```

## The example fails to build

| Symptom | What to check |
| --- | --- |
| The shell cannot find `cargo` | Install [rustup](https://rustup.rs/). Open a new shell and run `cargo --version`. |
| Cargo cannot find `senuelo-sqlite` or the `quickstart` example | Run the example in the cloned workspace. In the separate `billing-demo` application, use `cargo run --locked`. |
| The build cannot find a C compiler | Install the C build tools for your platform. The SQLite adapter compiles its bundled SQLite library. |
| The dump test cannot find `sqlite3` | Install the SQLite command line client. Check that `sqlite3 --version` works in the test shell. Only the dump test needs the client. |

## A write returns `field operation failed`

Señuelo returns the same public error for every failed operation. If either insert fails, roll back the entire transaction. Check the inputs and schema in a local test.

1. Count the encoded bytes in the original value and each decoy separately. The limit is 253 bytes per value. A UTF-8 character can occupy several bytes.
2. Check that the context contains 1 to 65,535 bytes. Use a stable encoding for the tenant, record, and field.
3. Call the adapter's `init` during setup. Compare any existing tables with the [storage guide](Storage.md). The adapter leaves existing tables unchanged.
4. Verify that `token` is the primary key. A partial unique index or a unique key on `(token, record)` can allow duplicate tokens. On PostgreSQL, check that the constraint is nondeferrable and that no child table uses `INHERITS`.
5. Check that the application stores the 32-byte code word as binary data. A hexadecimal string has a different type and length.

After fixing the cause, call `seal` again to get a fresh code word, token and record. Never overwrite a conflicting token.

## A read fails after a restart or deployment

1. Check the database connection. The example uses `Connection::open_in_memory()`, which creates a new database each time.
2. Read the current code word and [key epoch](Key-management.md) together. Load that epoch's key from your key manager. A replacement key cannot recover existing records.
3. Compare how the writer and reader construct the context. For example, `customer/42` and `customer/042` produce different bytes.
4. Confirm that the backup or migration included both the application table and `senuelo_records` at the same committed state.
5. If the failure coincides with a rotation, check that both queries use [one snapshot](Storage.md#read-one-version-of-a-field) and that the previous key remains available to active readers.

If verification still fails, preserve both rows for recovery. Return the same error to the caller and release no plaintext.

[Home](Home.md) · [How it works](How-it-works.md) · [Storage](Storage.md)
