//! SQLite storage for complete Señuelo constellations.
//!
//! Keep the application row and protected record in the same transaction.
//! Pass a borrowed [`rusqlite::Transaction`] anywhere a connection is accepted.
//! The application owns its reference column and enforces code word uniqueness.
//!
//! # Example
//!
//! ```
#![doc = include_str!("../examples/quickstart.rs")]
//! ```

pub use rusqlite;
use rusqlite::{params, Connection};
use senuelo::{Error, MasterKey, Sealed, CODE_LEN, RECORD_LEN, TOKEN_LEN};

/// Create the v1 relation if absent. Requires SQLite 3.37 or later for STRICT tables.
pub fn init(db: &Connection) -> Result<(), Error> {
    db.execute_batch(
        "CREATE TABLE IF NOT EXISTS senuelo_records (
             token  BLOB PRIMARY KEY NOT NULL CHECK (length(token) = 32),
             record BLOB NOT NULL CHECK (length(record) = 1188)
         ) STRICT, WITHOUT ROWID;",
    )
    .map_err(|_| Error)
}

/// Insert one protected record. A conflict must abort the caller's transaction.
pub fn insert(db: &Connection, sealed: &Sealed) -> Result<(), Error> {
    match db.execute(
        "INSERT INTO senuelo_records (token, record) VALUES (?1, ?2)",
        params![sealed.token.as_slice(), sealed.record.as_slice()],
    ) {
        Ok(1) => Ok(()),
        _ => Err(Error),
    }
}

/// Look up the entire record in one query and release only the verified value.
pub fn resolve(
    db: &Connection,
    key: &MasterKey,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<Vec<u8>, Error> {
    let token = key.lookup(context, code)?;
    let record: [u8; RECORD_LEN] = db
        .query_row(
            "SELECT record FROM senuelo_records WHERE token = ?1",
            [token.as_slice()],
            |row| row.get(0),
        )
        .map_err(|_| Error)?;
    key.open(context, code, &record)
}

/// Delete exactly one protected record. Missing tokens return the common error.
pub fn remove(db: &Connection, token: &[u8; TOKEN_LEN]) -> Result<(), Error> {
    match db.execute(
        "DELETE FROM senuelo_records WHERE token = ?1",
        [token.as_slice()],
    ) {
        Ok(1) => Ok(()),
        _ => Err(Error),
    }
}
