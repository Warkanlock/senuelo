# Protect one field with Señuelo

An application keeps a code word where it used to store a sensitive field. The code word identifies a constellation of four encrypted slots. One slot holds the field and three hold synthetic alternatives supplied by the application.

Version 1 is experimental. Start with synthetic data and a temporary key.

## Try a round trip

From the repository root, run the in-memory example.

```sh
cargo run --locked -p senuelo --example field
```

The following Rust example also checks how the application finds the protected record.

```rust
use senuelo::{Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"tenant/7/customer/42/billing-email";
    let email = b"billing@example.org";
    let sealed = key.seal(
        context,
        email,
        [b"orders@example.org", b"support@example.org", b"sales@example.org"],
    )?;

    let token = key.lookup(context, &sealed.code)?;
    assert_eq!(token, sealed.token);
    let value = key.open(context, &sealed.code, &sealed.record)?;
    assert_eq!(value, email);
    Ok(())
}
```

## What crosses the storage boundary

| Output of `seal` | Bytes | Destination |
| --- | ---: | --- |
| `code` | 32 | Unique binary reference on the customer row |
| `token` | 32 | Primary key of `senuelo_records` |
| `record` | 1,188 | Entire four-slot constellation in one binary column |

Each write creates a fresh code word, even for the same email. A read derives the token locally, fetches the entire record and verifies every slot before releasing the value.

The context identifies the tenant, logical record and field. Construct its 1 to 65,535 bytes from authoritative application information. Fix the component boundaries and encoding so readers reproduce the exact bytes. In this example the two IDs are decimal integers and the other components are fixed labels.

Each candidate can contain 0 to 253 bytes. Apply the same domain rules to all four. These example addresses illustrate the interface. Realistic decoys require evidence about the application's own population.

## Next steps

- [Storage](Storage.md) shows how to commit both records together in SQLite or PostgreSQL.
- [Key management](Key-management.md) covers provisioning, rotating and retiring a persistent key.

The database still exposes counts and public metadata. Repeated lookups expose access patterns to a live observer. The protocol cannot detect restoration of a complete earlier valid state.
