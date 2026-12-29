//! Store an invoice email and verify it after commit in a disposable local database.
#[path = "../support/local.rs"]
mod local;

use senuelo::{MasterKey, CODE_LEN};
use senuelo_postgres::{init, insert, postgres::NoTls, resolve};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let url = std::env::var("SENUELO_POSTGRES_URL")
        .map_err(|_| "Set SENUELO_POSTGRES_URL to a disposable local PostgreSQL database")?;
    let mut db = local::config(&url)?.connect(NoTls)?;
    // Restrict both tables to this connection. Closing it discards the example.
    db.batch_execute(
        "SET search_path = pg_temp;
         CREATE TEMP TABLE customers (
            id INTEGER PRIMARY KEY,
            email_ref BYTEA NOT NULL UNIQUE CHECK (octet_length(email_ref) = 32),
            epoch INTEGER NOT NULL
         )",
    )?;
    init(&mut db)?;

    let key = MasterKey::generate()?;
    let context = b"tenant/7/customer/42/billing-email";
    let email = b"billing@example.org";
    let field = key.seal(
        context,
        email,
        [
            b"orders@example.org",
            b"support@example.org",
            b"accounts@example.org",
        ],
    )?;
    let mut tx = db.transaction()?;
    insert(&mut tx, &field)?;
    tx.execute(
        "INSERT INTO customers (id, email_ref, epoch) VALUES (42, $1, 1)",
        &[&field.code.as_slice()],
    )?;
    tx.commit()?;

    let row = db.query_one(
        "SELECT email_ref FROM customers WHERE id = 42 AND epoch = 1",
        &[],
    )?;
    let bytes: &[u8] = row.try_get(0)?;
    let code: &[u8; CODE_LEN] = bytes.try_into()?;
    let recovered = resolve(&mut db, &key, context, code)?;
    assert_eq!(recovered, email);
    println!("Verified the billing email after commit.");
    Ok(())
}
