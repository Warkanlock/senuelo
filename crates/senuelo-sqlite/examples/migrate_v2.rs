//! Migrate one authorized pickup order while older rows remain readable.
use senuelo::{Error, MasterKey, CODE_LEN};
use senuelo_sqlite::{insert, remove, resolve, rusqlite::Connection, v2};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const CONTEXT: &[u8] = b"tenant/7/order/84/pickup-phone";

// The caller has authorized access to order 84 and supplied its current key.
pub fn migrate(db: &mut Connection, key: &MasterKey, decoys: &[&[u8]]) -> Result<()> {
    let tx = db.transaction()?;
    let old: [u8; CODE_LEN] = tx.query_one(
        "SELECT pickup_phone_ref FROM orders WHERE id = 84 AND wire_version = 1",
        [],
        |row| row.get(0),
    )?;
    let value = resolve(&tx, key, CONTEXT, &old)?;
    let new = key.seal_v2(CONTEXT, &value, decoys)?;
    v2::insert(&tx, &new)?;
    let changed = tx.execute(
        "UPDATE orders SET pickup_phone_ref = ?1, wire_version = 2
         WHERE id = 84 AND pickup_phone_ref = ?2 AND wire_version = 1",
        (new.code.as_slice(), old.as_slice()),
    )?;
    if changed != 1 {
        return Err(Error.into());
    }
    remove(&tx, &key.lookup(CONTEXT, &old)?)?;
    tx.commit()?;
    Ok(())
}

pub fn read(db: &mut Connection, key: &MasterKey) -> Result<Vec<u8>> {
    let tx = db.transaction()?;
    let (version, code): (i64, [u8; CODE_LEN]) = tx.query_one(
        "SELECT wire_version, pickup_phone_ref FROM orders WHERE id = 84",
        [],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )?;
    let value = match version {
        1 => resolve(&tx, key, CONTEXT, &code)?,
        2 => v2::resolve(&tx, key, CONTEXT, &code)?,
        _ => return Err(Error.into()),
    };
    tx.commit()?;
    Ok(value)
}

pub fn main() -> Result<()> {
    let mut db = Connection::open_in_memory()?;
    let key = MasterKey::generate()?;
    let phone = b"+12025550142";
    let old = key.seal(
        CONTEXT,
        phone,
        [b"+12025550173", b"+12025550126", b"+12025550191"],
    )?;
    let tx = db.transaction()?;
    senuelo_sqlite::init(&tx)?;
    tx.execute_batch(
        "CREATE TABLE orders (
             id INTEGER PRIMARY KEY,
             pickup_phone_ref BLOB NOT NULL UNIQUE CHECK (length(pickup_phone_ref) = 32)
         ) STRICT;",
    )?;
    insert(&tx, &old)?;
    tx.execute(
        "INSERT INTO orders (id, pickup_phone_ref) VALUES (84, ?1)",
        [old.code.as_slice()],
    )?;
    tx.commit()?;

    // Run this schema migration once. Existing orders default to v1.
    let tx = db.transaction()?;
    tx.execute_batch(
        "ALTER TABLE orders ADD COLUMN wire_version INTEGER NOT NULL
             DEFAULT 1 CHECK (wire_version IN (1, 2));",
    )?;
    v2::init(&tx)?;
    tx.commit()?;

    assert!(read(&mut db, &key)? == phone);
    migrate(&mut db, &key, &[b"+12025550123", b"+12025550155"])?;
    assert!(read(&mut db, &key)? == phone);
    assert!(resolve(&db, &key, CONTEXT, &old.code).is_err());
    println!("Migrated one pickup reference from v1 to v2 with two decoys.");
    Ok(())
}
