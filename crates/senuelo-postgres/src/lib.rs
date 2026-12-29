//! Synchronous PostgreSQL storage for Señuelo.
//!
//! Set the connection's search path to a trusted schema. Use a single
//! [transaction](postgres::Transaction) for the application reference and its
//! protected record. For reads across two queries, use a repeatable-read
//! transaction so both see one snapshot during rotation.
//! The application owns the unique code word constraint
//! and supplies the authoritative context on every read.
//! Top-level functions operate on v1. Use [`v2`] for configurable decoy counts.
//! The optional [`rows`] layout stores each v2 slot in a shared value table.

pub use postgres;

use postgres::{types::Type, GenericClient};
use senuelo::{Error, MasterKey, Sealed, CODE_LEN, RECORD_LEN, TOKEN_LEN};

// Resolve the table through the same search path as the mutation. The ID or token
// must be the only key column, though an index can include other data.
// A parent index covers declarative partitions but skips ordinary children.
// Leave collisions to PostgreSQL so a duplicate still aborts the transaction.
macro_rules! with_unique_key {
    ($table:literal, $column:literal, $statement:expr) => {
        concat!(
            $statement,
            " EXISTS (
                SELECT 1 FROM pg_catalog.pg_index i
                WHERE i.indrelid = '",
            $table,
            "'::regclass
                  AND i.indisunique AND i.indisvalid AND i.indimmediate
                  AND i.indnkeyatts = 1 AND i.indpred IS NULL
                  AND i.indkey[0] = (
                      SELECT attnum FROM pg_catalog.pg_attribute
                      WHERE attrelid = '",
            $table,
            "'::regclass AND attname = '",
            $column,
            "'
                  )
             ) AND NOT EXISTS (
                SELECT 1 FROM pg_catalog.pg_inherits
                WHERE inhparent = '",
            $table,
            "'::regclass
                  AND pg_catalog.pg_partition_root(inhrelid) IS NULL
             )"
        )
    };
}

macro_rules! insert_sql {
    ($table:literal) => {
        with_unique_key!(
            $table,
            "token",
            concat!(
                "INSERT INTO ",
                $table,
                " (token, record) SELECT $1, $2 WHERE"
            )
        )
    };
}

macro_rules! remove_sql {
    ($table:literal) => {
        with_unique_key!(
            $table,
            "token",
            concat!("DELETE FROM ", $table, " WHERE token = $1 AND")
        )
    };
}

fn change_exactly(
    db: &mut impl GenericClient,
    expected: u64,
    sql: &str,
    values: &[(&(dyn postgres::types::ToSql + Sync), Type)],
) -> Result<(), Error> {
    match db.execute_typed(sql, values) {
        Ok(changes) if changes == expected => Ok(()),
        _ => Err(Error),
    }
}

pub mod rows;
pub mod v2;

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
    change_exactly(
        db,
        1,
        insert_sql!("senuelo_records"),
        &[
            (&sealed.token.as_slice(), Type::BYTEA),
            (&sealed.record.as_slice(), Type::BYTEA),
        ],
    )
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
    change_exactly(
        db,
        1,
        remove_sql!("senuelo_records"),
        &[(&token.as_slice(), Type::BYTEA)],
    )
}
