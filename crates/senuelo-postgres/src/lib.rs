//! Synchronous PostgreSQL storage for Señuelo.
//!
//! Set the connection's search path to a trusted schema. Use a single
//! [transaction](postgres::Transaction) for the application reference and its
//! protected record. For reads across two queries, use a repeatable-read
//! transaction so both see one snapshot during rotation.
//! The application owns the unique code word constraint
//! and supplies the authoritative context on every read.

pub use postgres;

use postgres::{types::Type, GenericClient};
use senuelo::{Error, MasterKey, Sealed, CODE_LEN, RECORD_LEN, TOKEN_LEN};

// Resolve the table through the same search path as the mutation. The token
// must be the only key column, though an index can include other data.
// A parent index covers declarative partitions but skips ordinary children.
// Leave collisions to PostgreSQL so a duplicate still aborts the transaction.
macro_rules! with_unique_token {
    ($statement:literal) => {
        concat!(
            $statement,
            " EXISTS (
                SELECT 1 FROM pg_catalog.pg_index i
                WHERE i.indrelid = 'senuelo_records'::regclass
                  AND i.indisunique AND i.indisvalid AND i.indimmediate
                  AND i.indnkeyatts = 1 AND i.indpred IS NULL
                  AND i.indkey[0] = (
                      SELECT attnum FROM pg_catalog.pg_attribute
                      WHERE attrelid = 'senuelo_records'::regclass AND attname = 'token'
                  )
             ) AND NOT EXISTS (
                SELECT 1 FROM pg_catalog.pg_inherits
                WHERE inhparent = 'senuelo_records'::regclass
                  AND pg_catalog.pg_partition_root(inhrelid) IS NULL
             )"
        )
    };
}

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

/// Insert one protected record. Requires immediate uniqueness on the token.
/// Roll back on any error, including duplicate tokens.
pub fn insert(db: &mut impl GenericClient, sealed: &Sealed) -> Result<(), Error> {
    match db.execute_typed(
        with_unique_token!("INSERT INTO senuelo_records (token, record) SELECT $1, $2 WHERE"),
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

/// Remove exactly one protected record. Requires immediate uniqueness on the token.
/// A missing token is an error.
pub fn remove(db: &mut impl GenericClient, token: &[u8; TOKEN_LEN]) -> Result<(), Error> {
    match db.execute_typed(
        with_unique_token!("DELETE FROM senuelo_records WHERE token = $1 AND"),
        &[(&token.as_slice(), Type::BYTEA)],
    ) {
        Ok(1) => Ok(()),
        _ => Err(Error),
    }
}
