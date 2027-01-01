# Troubleshoot a field operation

Reproduce the problem with the [synthetic SQLite example](Getting-started.md). Keep keys, tokens, plaintext and decoys out of logs and issue reports.

## The sample or the selected interface disappears

If you see **Tab storage is unavailable**, keep working on the current page. A reload or a move to Guides may start a new sample. With storage available, use **Continue in guides** in the same tab. **Reset sample** clears the saved example and temporary key. The interface selection has its own setting.

When a value is invalid, use **Use example value** or enter a shorter synthetic value. After editing, choose **Recover value** again. The previous result no longer applies.

## The copy button asks for a shortcut

If clipboard access fails, the page selects the example. Use Command+C on macOS or Ctrl+C on Linux and Windows. On touch devices, select the text and choose **Copy**. Check whether you need the shell commands or the source file before pasting. You can also download the example.

## The installer finds an existing CLI

Follow [Check an existing installation](Command-line.md#check-an-existing-installation). A different binary stays in place. If the shell cannot find `gh` or the download fails, check [GitHub CLI](https://cli.github.com/), `gh auth status` and the release tag. Use an empty download directory.

## Find the failing step

```mermaid
flowchart TD
    Stage{"Which step failed?"} -->|Fetch| Git["Check revision and access"]
    Stage -->|Build| Build["Check toolchain"]
    Stage -->|Write| Write["Roll back"]
    Write --> Inputs["Check schema and inputs"]
    Stage -->|Read| Read["Preserve all rows"]
    Read --> Key["Check policy, epoch and context"]
```

## Git cannot find the source

Check the repository URL and the branch name.

```sh
git ls-remote --exit-code https://github.com/Warkanlock/senuelo.git refs/heads/main
```

A successful check prints an object ID and `refs/heads/main`. If Git reports a missing repository, check that the remote URL matches the command above.

If Git finds the branch but Cargo fails to fetch it, let Cargo use the Git command line. Run this in your application directory in a POSIX shell.

```sh
export CARGO_NET_GIT_FETCH_WITH_CLI=true
cargo add --git https://github.com/Warkanlock/senuelo.git --branch main senuelo senuelo-sqlite
```

## The example fails to build

| Symptom | What to check |
| --- | --- |
| The shell cannot find `cargo` | Install [rustup](https://rustup.rs/). Open a new shell and run `cargo --version`. |
| Cargo cannot find `senuelo-sqlite` or the `separate_rows` example | Run the example in the cloned workspace. In the separate `billing-demo` application, use `cargo run --locked`. |
| The build cannot find a C compiler | Install the C build tools for your platform. The SQLite adapter compiles its bundled SQLite library. |
| The dump test cannot find `sqlite3` | Install the SQLite command line client. Check that `sqlite3 --version` works in the test shell. Only the dump test needs the client. |

## A write returns `field operation failed`

Señuelo returns the same public error for every failed field operation. If any write fails, roll back the entire transaction. Check the inputs and schema in a local test.

1. Count the encoded bytes in the original value and each decoy separately. The limit is 253 bytes per value. A UTF-8 character can occupy several bytes.
2. Check that the context contains 1 to 65,535 bytes. Use a stable encoding for the tenant, record, and field.
3. Call `init` for the chosen layout during setup. Compare any existing tables with the [example schemas](Storage.md). The adapter leaves existing tables unchanged.
4. Check the primary key. Packed records use `token` alone. [Separate rows](Storage.md#separate-value-rows) use `id` alone. A partial unique index or a unique key on `(token, record)` can allow duplicate tokens. On PostgreSQL, check that the constraint is nondeferrable and that no child table uses `INHERITS`.
5. Check that the application stores the 32-byte code word as binary data. A hexadecimal string has a different type and length.
6. Check the [decoy count](Choosing-decoys.md#choose-a-count). Supply 1 to 255 decoys. Separate rows require exactly the count in the field policy. The fixed-count compatibility API requires three.

After fixing the cause, seal the field again with fresh randomness. Never overwrite a conflicting token or row ID.

## A read fails after a restart or deployment

1. Check the database connection. The example uses `Connection::open_in_memory()`, which creates a new database each time.
2. Read the current code word and [key epoch](Key-management.md) together. Load that epoch's key from your key manager. A replacement key cannot recover existing records.
3. Compare how the writer and reader construct the context. For example, `customer/42` and `customer/042` produce different bytes.
4. Check that the backup captured the application row and all associated data at the same committed state. Check `field_values` for separate rows, `senuelo_records_v2` for packed records or `senuelo_records` for fixed-count records. Use the original version, layout and field policy. Never try other layouts or counts after failure.
5. If the failure coincides with a rotation, check that both queries use [one snapshot](Storage.md#read-one-version-of-a-field) and that the previous key remains available to active readers.

If verification still fails, preserve all rows for recovery. Return the same error to the caller and release no plaintext.

## A separate row is missing

With three decoys, you need all four encrypted rows. Each row must match one of the IDs the service derived for this field. Check for missing, unexpected or duplicate IDs in a synthetic test. [Reproduce the failure in the browser](Integration-checks.md#check-separate-rows).

Never replace a missing row with a new decoy. Restore the reference and all rows together from a consistent backup. A complete older version can still pass verification. Check the restore point against an independent record of changes.

[Home](Home.md) · [How it works](How-it-works.md) · [Storage](Storage.md)
