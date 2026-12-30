//! North's billing service loses its key while one custodian is unavailable.
//! Each custodian keeps one [recovery point in a separate store](https://arxiv.org/abs/2409.07490).
//! Here each point is a Shamir share. One process simulates all roles.
use rusqlite::{params_from_iter, Connection};
use senuelo::{
    v2::rows::{Row, Sealed},
    Error, MasterKey,
};
use senuelo_recovery::{backup, release_with, restore, Manifest, RELEASE_LEN};
use zeroize::Zeroizing;

const SCOPE: &[u8] = b"tenant/7/store/north/epoch/1";
const FIELD: &[u8] = b"branch/north/customer/42/billing-email";

fn store(package: &Sealed) -> rusqlite::Result<Connection> {
    let mut db = Connection::open_in_memory()?;
    let tx = db.transaction()?;
    tx.execute_batch(
        "CREATE TABLE custody (reference BLOB PRIMARY KEY CHECK(length(reference) = 32))
             STRICT, WITHOUT ROWID;
         CREATE TABLE field_values (
             id BLOB PRIMARY KEY CHECK(length(id) = 32),
             slot BLOB NOT NULL CHECK(length(slot) = 296)
         ) STRICT, WITHOUT ROWID;",
    )?;
    tx.execute("INSERT INTO custody VALUES (?)", [package.code])?;
    for row in package.rows() {
        tx.execute("INSERT INTO field_values VALUES (?, ?)", (row.id, row.slot))?;
    }
    tx.commit()?;
    Ok(db)
}

fn release_from(
    db: &mut Connection,
    manifest: &Manifest,
    holder: u8,
    key: &[u8; 32],
) -> Result<Zeroizing<[u8; RELEASE_LEN]>, Error> {
    let tx = db.transaction().map_err(|_| Error)?;
    let code = tx
        .query_one("SELECT reference FROM custody", [], |row| row.get(0))
        .map_err(|_| Error)?;
    let release = release_with(manifest, SCOPE, holder, key, &code, |ids| {
        let keys = vec!["?"; ids.len()].join(",");
        let mut query = tx
            .prepare(&format!(
                "SELECT id, slot FROM field_values WHERE id IN ({keys})"
            ))
            .map_err(|_| Error)?;
        let rows = query
            .query_map(params_from_iter(ids), |row| {
                Ok(Row {
                    id: row.get(0)?,
                    slot: row.get(1)?,
                })
            })
            .map_err(|_| Error)?;
        rows.collect::<rusqlite::Result<_>>().map_err(|_| Error)
    })?;
    tx.commit().map_err(|_| Error)?;
    Ok(release)
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let key = || -> Result<_, Error> {
        let mut bytes = Zeroizing::new([0; 32]);
        getrandom::fill(bytes.as_mut()).map_err(|_| Error)?;
        Ok(bytes)
    };
    let (master, a, b, c) = (key()?, key()?, key()?, key()?);
    // Keep the original billing record intact throughout the outage.
    let field = MasterKey::new(*master).seal_v2(
        FIELD,
        b"billing@example.org",
        &[
            b"sales@example.org",
            b"orders@example.org",
            b"help@example.org",
        ],
    )?;
    let backup = backup(&master, SCOPE, 3, [&a, &b, &c])?;
    drop(master);

    // Pin the manifest outside the three databases. Each custodian keeps its own key.
    let manifest = backup.manifest;
    let [first, second, third] = backup.packages.each_ref().map(store);
    let (mut first, mut second, mut third) = (first?, second?, third?);
    drop(backup.packages);

    // A missing row makes holder 1 unavailable, even if it held a decoy.
    drop(release_from(&mut first, &manifest, 1, &a)?);
    first.execute(
        "DELETE FROM field_values WHERE id = (SELECT min(id) FROM field_values)",
        [],
    )?;
    assert!(release_from(&mut first, &manifest, 1, &a).is_err());

    let two = release_from(&mut second, &manifest, 2, &b)?;
    // Two copies from one custodian still represent a single point.
    assert!(restore(&manifest, SCOPE, [&two[..], &two[..]]).is_err());

    let three = release_from(&mut third, &manifest, 3, &c)?;
    let recovered = restore(&manifest, SCOPE, [&two[..], &three[..]])?;
    let email = MasterKey::new(*recovered).open_v2(FIELD, &field.code, &field.record)?;
    assert!(email == b"billing@example.org");
    println!("Custodians 2 and 3 restored the key and verified the original field.");
    Ok(())
}
