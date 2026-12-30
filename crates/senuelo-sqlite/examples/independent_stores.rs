//! Two branches each have a customer 42. Each branch commits its own field locally.
use senuelo::{v2::rows::Policy, Error, MasterKey, CODE_LEN};
use senuelo_sqlite::{rows, rusqlite::Connection};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

// Trusted application settings bind the source, local customer and field.
const NORTH: &[u8] = b"branch/north/customer/42/billing-email";
const SOUTH: &[u8] = b"branch/south/customer/42/billing-email";
const DECOY_COUNT: usize = 3;

fn create_store(key: &MasterKey, context: &[u8], email: &[u8]) -> Result<Connection> {
    let mut db = Connection::open_in_memory()?;
    rows::init(&db)?;
    db.execute_batch(
        "CREATE TABLE customers (
             id INTEGER PRIMARY KEY,
             email_ref BLOB NOT NULL UNIQUE CHECK (length(email_ref) = 32)
         ) STRICT;",
    )?;
    let decoys: [&[u8]; DECOY_COUNT] = [
        b"orders@example.org",
        b"support@example.org",
        b"sales@example.org",
    ];
    let field = Policy::new(DECOY_COUNT)?.seal(key, context, email, &decoys)?;
    let tx = db.transaction()?;
    rows::insert(&tx, &field)?;
    if tx.execute(
        "INSERT INTO customers (id, email_ref) VALUES (42, ?1)",
        [field.code.as_slice()],
    )? != 1
    {
        return Err(Error.into());
    }
    tx.commit()?;
    Ok(db)
}

fn read(db: &mut Connection, key: &MasterKey, context: &[u8]) -> Result<Vec<u8>> {
    // Read the reference and all four encrypted rows in the same snapshot.
    let tx = db.transaction()?;
    let code: [u8; CODE_LEN] =
        tx.query_one("SELECT email_ref FROM customers WHERE id = 42", [], |row| {
            row.get(0)
        })?;
    let email = rows::resolve(&tx, key, Policy::new(DECOY_COUNT)?, context, &code)?;
    tx.commit()?;
    Ok(email)
}

fn main() -> Result<()> {
    // Persistent workers retrieve only their own branch's key from a key manager.
    let north_key = MasterKey::generate()?;
    let south_key = MasterKey::generate()?;
    let mut north = create_store(&north_key, NORTH, b"billing@example.org")?;
    let mut south = create_store(&south_key, SOUTH, b"accounts@example.org")?;

    assert_eq!(read(&mut north, &north_key, NORTH)?, b"billing@example.org");
    assert_eq!(
        read(&mut south, &south_key, SOUTH)?,
        b"accounts@example.org"
    );

    // Negative checks only. A worker never retries with another branch's key.
    assert!(read(&mut north, &south_key, NORTH).is_err());
    assert!(read(&mut south, &north_key, SOUTH).is_err());
    println!("Verified two independent stores and rejected both cross-store key swaps.");
    Ok(())
}
