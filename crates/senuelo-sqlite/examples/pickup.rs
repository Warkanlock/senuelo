//! Simulate a pickup notification for one tenant. No messages are sent.
use senuelo::{MasterKey, CODE_LEN};
use senuelo_sqlite::{rusqlite::Connection, v2};
use std::collections::VecDeque;

fn pickup_context(order_id: i64) -> String {
    format!("tenant/7/order/{order_id}/pickup-phone")
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut db = Connection::open_in_memory()?;
    v2::init(&db)?;
    db.execute_batch(
        "CREATE TABLE orders (
             id INTEGER PRIMARY KEY,
             pickup_phone_ref BLOB NOT NULL UNIQUE CHECK (length(pickup_phone_ref) = 32)
         ) STRICT;",
    )?;

    let key = MasterKey::generate()?;
    let order_id = 84;
    let phone = b"+12025550142";
    let sealed = key.seal_v2(
        pickup_context(order_id).as_bytes(),
        phone,
        &[b"+12025550173", b"+12025550126", b"+12025550191"],
    )?;

    let tx = db.transaction()?;
    v2::insert(&tx, &sealed)?;
    tx.execute(
        "INSERT INTO orders (id, pickup_phone_ref) VALUES (?1, ?2)",
        (order_id, sealed.code.as_slice()),
    )?;
    tx.commit()?;

    // The ready queue carries only order IDs. The authorized worker resolves each one.
    let mut ready = VecDeque::from([order_id]);
    while let Some(id) = ready.pop_front() {
        let read = db.transaction()?;
        let code: [u8; CODE_LEN] = read.query_row(
            "SELECT pickup_phone_ref FROM orders WHERE id = ?1",
            [id],
            |row| row.get(0),
        )?;
        let number = v2::resolve(&read, &key, pickup_context(id).as_bytes(), &code)?;
        assert!(v2::resolve(&read, &key, pickup_context(85).as_bytes(), &code).is_err());
        read.commit()?;
        assert!(number.as_slice() == phone);
    }
    println!("Verified pickup lookup and rejected a different order context.");
    Ok(())
}
