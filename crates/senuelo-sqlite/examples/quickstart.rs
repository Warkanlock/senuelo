use senuelo::{MasterKey, CODE_LEN};
use senuelo_sqlite::{init, insert, resolve, rusqlite::Connection};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut db = Connection::open_in_memory()?;
    init(&db)?;
    db.execute_batch(
        "CREATE TABLE customers (
             id INTEGER PRIMARY KEY,
             email_ref BLOB NOT NULL UNIQUE CHECK (length(email_ref) = 32)
         ) STRICT;",
    )?;

    // Real applications provision this key outside SQLite and retain it across runs.
    let key = MasterKey::generate()?;
    let context = b"tenant/7/customer/42/billing-email";
    let input = "billing@example.org";
    let decoys: [&[u8]; 3] = [
        b"orders@example.org",
        b"support@example.org",
        b"accounts@example.org",
    ];
    let sealed = key.seal(context, input.as_bytes(), decoys)?;

    let tx = db.transaction()?;
    insert(&tx, &sealed)?;
    tx.execute(
        "INSERT INTO customers (id, email_ref) VALUES (42, ?1)",
        [sealed.code.as_slice()],
    )?;
    tx.commit()?;

    let code: [u8; CODE_LEN] =
        db.query_row("SELECT email_ref FROM customers WHERE id = 42", [], |row| {
            row.get(0)
        })?;
    let result = String::from_utf8(resolve(&db, &key, context, &code)?)?;
    assert_eq!(result, input);
    // Display only the synthetic example. Keep production values out of logs.
    println!("Input  {input}");
    println!("Read   {result}");
    Ok(())
}
