//! Configurable records live in a dedicated table. Select the version from the
//! authorized application row before resolving a reference.

use super::change_one;
use rusqlite::{params, Connection};
use senuelo::{
    v2::{decoy_count, record_len, Sealed, MAX_RECORD_LEN},
    Error, MasterKey, CODE_LEN, TOKEN_LEN,
};

/// Create the table for configurable records without touching existing tables or migrating fixed-count rows.
pub fn init(db: &Connection) -> Result<(), Error> {
    let min = record_len(1)?;
    db.execute_batch(&format!(
        "CREATE TABLE IF NOT EXISTS senuelo_records_v2 (
             token BLOB PRIMARY KEY NOT NULL CHECK (length(token) = {TOKEN_LEN}),
             record BLOB NOT NULL CHECK (
                 length(record) BETWEEN {min} AND {MAX_RECORD_LEN}
                 AND substr(record, 1, 4) = X'534E4C02'
                 AND (length(record) - 5) % 296 = 0
                 AND hex(substr(record, 5, 1)) = printf('%02X', (length(record) - 5) / 296 - 1)
             )
         ) STRICT, WITHOUT ROWID;"
    ))
    .map_err(|_| Error)
}

/// Store a complete configurable record under its unique token. Roll back on any error.
pub fn insert(db: &Connection, sealed: &Sealed) -> Result<(), Error> {
    decoy_count(&sealed.record)?;
    change_one(
        db,
        insert_sql!("senuelo_records_v2"),
        params![sealed.token.as_slice(), sealed.record.as_slice()],
    )
}

/// Read one complete record and authenticate all slots before returning the field.
pub fn resolve(
    db: &Connection,
    key: &MasterKey,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<Vec<u8>, Error> {
    key.resolve_with_v2(context, code, |token| {
        // Bound the result even for an existing table without a size constraint.
        // Keep malformed rows in the result so duplicates still fail query_one.
        db.prepare_cached(
            "SELECT CASE WHEN typeof(record) = 'blob' AND length(record) <= ?2 THEN record END
             FROM senuelo_records_v2 WHERE token = ?1 LIMIT 2",
        )
        .map_err(|_| Error)?
        .query_one(params![token.as_slice(), MAX_RECORD_LEN as i32], |row| {
            row.get(0)
        })
        .map_err(|_| Error)
    })
}

/// Delete exactly one configurable record. Missing or ambiguous tokens leave the table intact.
pub fn remove(db: &Connection, token: &[u8; TOKEN_LEN]) -> Result<(), Error> {
    change_one(db, remove_sql!("senuelo_records_v2"), [token.as_slice()])
}
