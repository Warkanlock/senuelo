//! SQLite storage for complete Señuelo constellations.
//!
//! Keep the application row and protected record in the same transaction.
//! Read both rows in one transaction as well if another writer can rotate the key.
//! Pass a borrowed [`rusqlite::Transaction`] anywhere a connection is accepted.
//! The application owns its reference column and enforces code word uniqueness.
//! Use [packed records](v2) or [separate rows](rows) for configurable decoys.
//! The top-level functions support fixed-count records.
//!
//! # Packed record example
//!
//! ```
#![doc = include_str!("../examples/quickstart.rs")]
//! ```

pub use rusqlite;
use rusqlite::{params, Connection};
use senuelo::{Error, MasterKey, Sealed, CODE_LEN, RECORD_LEN, TOKEN_LEN};

// Naming the conflict target requires SQLite to find a matching unique key.
// A duplicate affects zero rows and becomes the same error as any other failure.
macro_rules! insert_sql {
    ($table:literal) => {
        concat!(
            "INSERT INTO ",
            $table,
            " (token, record) VALUES (?1, ?2)
                 ON CONFLICT(token) DO NOTHING"
        )
    };
}

// An existing table may lack a primary key. Reject ambiguous deletes even in autocommit.
macro_rules! remove_sql {
    ($table:literal) => {
        concat!(
            "DELETE FROM ",
            $table,
            " WHERE token = ?1 AND NOT EXISTS (
                    SELECT 1 FROM ",
            $table,
            " WHERE token = ?1 LIMIT 1 OFFSET 1
                 )"
        )
    };
}

fn change_one(db: &Connection, sql: &str, values: impl rusqlite::Params) -> Result<(), Error> {
    let mut statement = db.prepare_cached(sql).map_err(|_| Error)?;
    match statement.execute(values) {
        Ok(1) => Ok(()),
        _ => Err(Error),
    }
}

pub mod rows;
pub mod v2;

/// Create the fixed-count relation if absent. Requires SQLite 3.37 or later for STRICT tables.
pub fn init(db: &Connection) -> Result<(), Error> {
    db.execute_batch(&format!(
        "CREATE TABLE IF NOT EXISTS senuelo_records (
             token  BLOB PRIMARY KEY NOT NULL CHECK (length(token) = {TOKEN_LEN}),
             record BLOB NOT NULL CHECK (length(record) = {RECORD_LEN})
         ) STRICT, WITHOUT ROWID;"
    ))
    .map_err(|_| Error)
}

/// Insert one protected record. Requires a unique key on the token.
/// The caller must roll back the transaction on error.
pub fn insert(db: &Connection, sealed: &Sealed) -> Result<(), Error> {
    change_one(
        db,
        insert_sql!("senuelo_records"),
        params![sealed.token.as_slice(), sealed.record.as_slice()],
    )
}

/// Look up the entire record in one query and release only the verified value.
pub fn resolve(
    db: &Connection,
    key: &MasterKey,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<Vec<u8>, Error> {
    key.resolve_with(context, code, |token| {
        db.prepare_cached("SELECT record FROM senuelo_records WHERE token = ?1")
            .map_err(|_| Error)?
            .query_one([token.as_slice()], |row| row.get(0))
            .map_err(|_| Error)
    })
}

/// Delete exactly one protected record. Missing or ambiguous tokens leave the table unchanged.
pub fn remove(db: &Connection, token: &[u8; TOKEN_LEN]) -> Result<(), Error> {
    change_one(db, remove_sql!("senuelo_records"), [token.as_slice()])
}
