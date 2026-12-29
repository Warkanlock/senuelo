//! Separate v2 value rows. Choose the policy before lookup and read the
//! application reference and all slots in one repeatable-read snapshot.
//! Change the reference in the same transaction as the rows. Roll back on error.

use super::change_exactly;
use postgres::{types::Type, GenericClient, Transaction};
use senuelo::{
    v2::rows::{Id, Policy, Row, Sealed, SLOT_LEN},
    Error, MasterKey, CODE_LEN,
};

/// Create the shared table if absent. The application validates existing schemas.
pub fn init(db: &mut impl GenericClient) -> Result<(), Error> {
    db.batch_execute(&format!(
        "CREATE TABLE IF NOT EXISTS field_values (
             id BYTEA PRIMARY KEY CHECK (octet_length(id) = 32),
             slot BYTEA NOT NULL CHECK (octet_length(slot) = {SLOT_LEN})
         )"
    ))
    .map_err(|_| Error)
}

/// Insert one complete set under immediately unique IDs. A collision aborts the transaction.
pub fn insert(tx: &mut Transaction<'_>, sealed: &Sealed) -> Result<(), Error> {
    let n = sealed.rows().len();
    let (ids, slots): (Vec<_>, Vec<_>) = sealed
        .rows()
        .iter()
        .map(|row| (row.id.as_slice(), row.slot.as_slice()))
        .unzip();
    change_exactly(
        tx,
        n as u64,
        with_unique_key!(
            "field_values",
            "id",
            "INSERT INTO field_values (id, slot) SELECT * FROM unnest($1, $2) WHERE"
        ),
        &[(&ids, Type::BYTEA_ARRAY), (&slots, Type::BYTEA_ARRAY)],
    )
}

// Keep malformed matches in the result but bound their size. The extra row
// exposes a duplicate even if the schema lacks the required unique index.
fn fetch(tx: &mut Transaction<'_>, ids: &[Id], lock: bool) -> Result<Vec<Row>, Error> {
    let ids: Vec<_> = ids.iter().map(Id::as_slice).collect();
    let locking = if lock { "FOR UPDATE" } else { "" };
    let matches = tx
        .query_typed(
            &format!(
                "SELECT id, CASE WHEN octet_length(slot) = {SLOT_LEN} THEN slot END
                 FROM field_values WHERE id = ANY($1) LIMIT $2 {locking}"
            ),
            &[
                (&ids, Type::BYTEA_ARRAY),
                (&(ids.len() as i32 + 1), Type::INT4),
            ],
        )
        .map_err(|_| Error)?;
    if matches.len() != ids.len() {
        return Err(Error);
    }
    matches
        .iter()
        .map(|row| {
            let id: &[u8] = row.try_get(0).map_err(|_| Error)?;
            let slot: &[u8] = row.try_get(1).map_err(|_| Error)?;
            Ok(Row {
                id: id.try_into().map_err(|_| Error)?,
                slot: slot.try_into().map_err(|_| Error)?,
            })
        })
        .collect()
}

/// Fetch all expected IDs in one query and authenticate the complete record.
pub fn resolve(
    tx: &mut Transaction<'_>,
    key: &MasterKey,
    policy: Policy,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<Vec<u8>, Error> {
    policy.resolve_with(key, context, code, |ids| fetch(tx, ids, false))
}

/// Lock and verify the entire field before deleting its rows. Guard the
/// application reference change with its previous reference and policy.
pub fn remove(
    tx: &mut Transaction<'_>,
    key: &MasterKey,
    policy: Policy,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<(), Error> {
    let mut ids = Vec::new();
    policy.resolve_with(key, context, code, |expected| {
        ids.extend_from_slice(expected);
        fetch(tx, expected, true)
    })?;
    let ids: Vec<_> = ids.iter().map(Id::as_slice).collect();
    change_exactly(
        tx,
        ids.len() as u64,
        with_unique_key!(
            "field_values",
            "id",
            "DELETE FROM field_values WHERE id = ANY($1) AND"
        ),
        &[(&ids, Type::BYTEA_ARRAY)],
    )
}
