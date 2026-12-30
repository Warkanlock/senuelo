//! Configurable records live in a dedicated table. Select the version from the
//! authorized application row before resolving a reference.

use super::change_exactly;
use postgres::{types::Type, GenericClient};
use senuelo::{
    v2::{decoy_count, record_len, Sealed, MAX_RECORD_LEN},
    Error, MasterKey, CODE_LEN, TOKEN_LEN,
};

/// Create the table for configurable records without touching existing tables or migrating fixed-count rows.
pub fn init(db: &mut impl GenericClient) -> Result<(), Error> {
    let min = record_len(1)?;
    db.batch_execute(&format!(
        "CREATE TABLE IF NOT EXISTS senuelo_records_v2 (
             token BYTEA PRIMARY KEY CHECK (octet_length(token) = {TOKEN_LEN}),
             record BYTEA NOT NULL CHECK (
                 octet_length(record) BETWEEN {min} AND {MAX_RECORD_LEN}
                 AND substring(record FROM 1 FOR 4) = decode('534e4c02', 'hex')
                 AND octet_length(record) = 5 + 296 * (1 + get_byte(record, 4))
             )
         )"
    ))
    .map_err(|_| Error)
}

/// Store one complete configurable record under an immediately unique token. Roll back on error.
pub fn insert(db: &mut impl GenericClient, sealed: &Sealed) -> Result<(), Error> {
    decoy_count(&sealed.record)?;
    change_exactly(
        db,
        1,
        insert_sql!("senuelo_records_v2"),
        &[
            (&sealed.token.as_slice(), Type::BYTEA),
            (&sealed.record.as_slice(), Type::BYTEA),
        ],
    )
}

/// Read one complete record and authenticate all slots before returning the field.
pub fn resolve(
    db: &mut impl GenericClient,
    key: &MasterKey,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<Vec<u8>, Error> {
    key.resolve_with_v2(context, code, |token| {
        // Bound the response even for an existing table without a size constraint.
        // Keep malformed rows in the result so duplicate tokens still fail.
        let row = db
            .query_typed_one(
                "SELECT CASE WHEN octet_length(record) <= $2 THEN record END
                 FROM senuelo_records_v2 WHERE token = $1 LIMIT 2",
                &[
                    (&token.as_slice(), Type::BYTEA),
                    (&(MAX_RECORD_LEN as i32), Type::INT4),
                ],
            )
            .map_err(|_| Error)?;
        row.try_get(0).map_err(|_| Error)
    })
}

/// Delete exactly one configurable record. Requires immediate uniqueness on the token.
pub fn remove(db: &mut impl GenericClient, token: &[u8; TOKEN_LEN]) -> Result<(), Error> {
    change_exactly(
        db,
        1,
        remove_sql!("senuelo_records_v2"),
        &[(&token.as_slice(), Type::BYTEA)],
    )
}
