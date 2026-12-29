//! Synchronous PostgreSQL storage for Señuelo.
//!
//! Set the connection's search path to a trusted schema. Use a single
//! [transaction](postgres::Transaction) for the application reference and its
//! protected record. The application owns the unique code word constraint
//! and supplies the authoritative context on every read.

pub use postgres;

use postgres::{types::Type, GenericClient};
use senuelo::{Error, MasterKey, Sealed, CODE_LEN, RECORD_LEN, TOKEN_LEN};

/// Create the protected relation if absent. This does not migrate existing tables.
pub fn init(db: &mut impl GenericClient) -> Result<(), Error> {
    db.batch_execute(&format!(
        "CREATE TABLE IF NOT EXISTS senuelo_records (
            token BYTEA PRIMARY KEY CHECK (octet_length(token) = {TOKEN_LEN}),
            record BYTEA NOT NULL CHECK (octet_length(record) = {RECORD_LEN})
        )"
    ))
    .map_err(|_| Error)
}

/// Insert one protected record. Roll back on any error, including duplicate tokens.
pub fn insert(db: &mut impl GenericClient, sealed: &Sealed) -> Result<(), Error> {
    match db.execute_typed(
        "INSERT INTO senuelo_records (token, record) VALUES ($1, $2)",
        &[
            (&sealed.token.as_slice(), Type::BYTEA),
            (&sealed.record.as_slice(), Type::BYTEA),
        ],
    ) {
        Ok(1) => Ok(()),
        _ => Err(Error),
    }
}

/// Resolve a code word with one whole-record read and authenticate it locally.
pub fn resolve(
    db: &mut impl GenericClient,
    key: &MasterKey,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<Vec<u8>, Error> {
    key.resolve_with(context, code, |token| {
        let row = db
            .query_typed_one(
                "SELECT record FROM senuelo_records WHERE token = $1",
                &[(&token.as_slice(), Type::BYTEA)],
            )
            .map_err(|_| Error)?;
        let record: &[u8] = row.try_get(0).map_err(|_| Error)?;
        record.try_into().map_err(|_| Error)
    })
}

/// Remove exactly one protected record. A missing token is an error.
pub fn remove(db: &mut impl GenericClient, token: &[u8; TOKEN_LEN]) -> Result<(), Error> {
    match db.execute_typed(
        "DELETE FROM senuelo_records WHERE token = $1",
        &[(&token.as_slice(), Type::BYTEA)],
    ) {
        Ok(1) => Ok(()),
        _ => Err(Error),
    }
}
