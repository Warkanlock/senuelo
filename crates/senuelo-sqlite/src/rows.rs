//! Separate v2 value rows. Select the policy before lookup. Never retry other
//! counts or layouts on failure. Change the application reference in the same
//! transaction and roll back the entire transaction on any error.

use rusqlite::{params_from_iter, Connection, Transaction};
use senuelo::{
    v2::rows::{Id, Policy, Row, Sealed, SLOT_LEN},
    Error, MasterKey, CODE_LEN,
};

/// Create the shared table if missing. The application validates existing schemas.
pub fn init(db: &Connection) -> Result<(), Error> {
    db.execute_batch(&format!(
        "CREATE TABLE IF NOT EXISTS field_values (
             id BLOB PRIMARY KEY NOT NULL CHECK (length(id) = 32),
             slot BLOB NOT NULL CHECK (length(slot) = {SLOT_LEN})
         ) STRICT, WITHOUT ROWID;"
    ))
    .map_err(|_| Error)
}

/// Insert all rows from one seal. The conflict target requires a unique ID index.
pub fn insert(tx: &Transaction<'_>, sealed: &Sealed) -> Result<(), Error> {
    let n = sealed.rows().len();
    let values = vec!["(?,?)"; n].join(",");
    let mut statement = tx
        .prepare_cached(&format!(
            "INSERT INTO field_values (id,slot) VALUES {values} ON CONFLICT(id) DO NOTHING"
        ))
        .map_err(|_| Error)?;
    let params = sealed
        .rows()
        .iter()
        .flat_map(|r| [r.id.as_slice(), r.slot.as_slice()]);
    match statement.execute(params_from_iter(params)) {
        Ok(changes) if changes == n => Ok(()),
        _ => Err(Error),
    }
}

// Keep malformed matches in the result so an invalid duplicate also fails.
// The trusted policy bounds the placeholders, result count and allocation.
fn fetch(tx: &Transaction<'_>, ids: &[Id]) -> Result<Vec<Row>, Error> {
    let keys = vec!["?"; ids.len()].join(",");
    let mut statement = tx
        .prepare_cached(&format!(
            "SELECT id, CASE WHEN typeof(slot) = 'blob' AND length(slot) = {SLOT_LEN} THEN slot END
         FROM field_values WHERE id IN ({keys}) LIMIT {}",
            ids.len() + 1
        ))
        .map_err(|_| Error)?;
    let mut matches = statement.query(params_from_iter(ids)).map_err(|_| Error)?;
    let mut rows = Vec::with_capacity(ids.len());
    while let Some(row) = matches.next().map_err(|_| Error)? {
        if rows.len() == ids.len() {
            return Err(Error);
        }
        rows.push(Row {
            id: row.get(0).map_err(|_| Error)?,
            slot: row.get(1).map_err(|_| Error)?,
        });
    }
    Ok(rows)
}

/// Read every expected ID in one query and authenticate the complete record.
pub fn resolve(
    tx: &Transaction<'_>,
    key: &MasterKey,
    policy: Policy,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<Vec<u8>, Error> {
    policy.resolve_with(key, context, code, |ids| fetch(tx, ids))
}

/// Verify the entire field before deleting its rows. Require a guarded application
/// reference change in this transaction and roll back if either operation fails.
pub fn remove(
    tx: &Transaction<'_>,
    key: &MasterKey,
    policy: Policy,
    context: &[u8],
    code: &[u8; CODE_LEN],
) -> Result<(), Error> {
    let mut ids = Vec::new();
    policy.resolve_with(key, context, code, |expected| {
        ids.extend_from_slice(expected);
        fetch(tx, expected)
    })?;
    let keys = vec!["?"; ids.len()].join(",");
    let mut statement = tx
        .prepare_cached(&format!("DELETE FROM field_values WHERE id IN ({keys})"))
        .map_err(|_| Error)?;
    match statement.execute(params_from_iter(&ids)) {
        Ok(changes) if changes == ids.len() => Ok(()),
        _ => Err(Error),
    }
}
