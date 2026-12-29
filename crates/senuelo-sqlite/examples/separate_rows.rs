//! Two customers share a table of encrypted slots. No decoy is a customer.
use senuelo::{v2::rows::Policy, Error, MasterKey, CODE_LEN};
use senuelo_sqlite::{rows, rusqlite::Connection};

pub fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut db = Connection::open_in_memory()?;
    rows::init(&db)?;
    db.execute_batch(
        "CREATE TABLE customers (
             id INTEGER PRIMARY KEY,
             email_ref BLOB NOT NULL UNIQUE CHECK (length(email_ref) = 32)
         ) STRICT;",
    )?;

    // One trusted policy and key epoch for every billing email in this example.
    let key = MasterKey::generate()?;
    let policy = Policy::new(3)?;
    let decoys: [&[u8]; 3] = [
        b"sales@example.org",
        b"orders@example.org",
        b"help@example.org",
    ];
    for (id, email) in [(42, "billing@example.org"), (43, "accounts@example.org")] {
        let context = format!("tenant/7/customer/{id}/billing-email");
        let field = policy.seal(&key, context.as_bytes(), email.as_bytes(), &decoys)?;
        let tx = db.transaction()?;
        rows::insert(&tx, &field)?;
        if tx.execute(
            "INSERT INTO customers (id, email_ref) VALUES (?1, ?2)",
            (id, field.code),
        )? != 1
        {
            return Err(Error.into());
        }
        tx.commit()?;
    }

    // Access to customer 42 was authorized. Read the reference and slots together.
    let tx = db.transaction()?;
    let code: [u8; CODE_LEN] =
        tx.query_one("SELECT email_ref FROM customers WHERE id = 42", [], |row| {
            row.get(0)
        })?;
    let email = rows::resolve(
        &tx,
        &key,
        policy,
        b"tenant/7/customer/42/billing-email",
        &code,
    )?;
    tx.commit()?;
    assert_eq!(email, b"billing@example.org");
    let count: i64 = db.query_one("SELECT count(*) FROM field_values", [], |row| row.get(0))?;
    assert_eq!(count, 8);
    println!("Verified one billing email from {count} value rows shared by two customers.");
    Ok(())
}
