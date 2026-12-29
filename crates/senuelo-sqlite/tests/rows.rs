#[path = "../examples/separate_rows.rs"]
mod example;

use senuelo::{
    v2::rows::{Policy, Sealed},
    Error, MasterKey,
};
use senuelo_sqlite::{rows, rusqlite::Connection};

const CONTEXT: &[u8] = b"tenant/7/customer/42/billing-email";
const EMAIL: &[u8] = b"billing@example.org";

fn field(key: &MasterKey, policy: Policy) -> Sealed {
    policy
        .seal(
            key,
            CONTEXT,
            EMAIL,
            &vec![b"sales@example.org".as_slice(); policy.count()],
        )
        .unwrap()
}

fn count(db: &Connection) -> i64 {
    db.query_one("SELECT count(*) FROM field_values", [], |r| r.get(0))
        .unwrap()
}

#[test]
fn two_customers_share_the_value_table() {
    example::main().unwrap();
}

#[test]
fn verify_before_removing_all_and_only_the_expected_rows() {
    let mut db = Connection::open_in_memory().unwrap();
    rows::init(&db).unwrap();
    db.execute_batch("PRAGMA reverse_unordered_selects = ON")
        .unwrap();
    let key = MasterKey::generate().unwrap();
    let tx = db.transaction().unwrap();
    for d in [1, 3, 255] {
        let p = Policy::new(d).unwrap();
        let a = field(&key, p);
        let b = field(&key, p);
        rows::insert(&tx, &a).unwrap();
        rows::insert(&tx, &b).unwrap();
        assert_eq!(count(&tx), 2 * (d + 1) as i64);
        assert_eq!(
            rows::resolve(&tx, &key, p, CONTEXT, &a.code).unwrap(),
            EMAIL
        );
        let wrong = Policy::new(2).unwrap();
        assert_eq!(
            rows::resolve(&tx, &key, wrong, CONTEXT, &a.code),
            Err(Error)
        );
        assert_eq!(rows::remove(&tx, &key, p, b"wrong", &a.code), Err(Error));
        rows::remove(&tx, &key, p, CONTEXT, &a.code).unwrap();
        assert_eq!(rows::resolve(&tx, &key, p, CONTEXT, &a.code), Err(Error));
        assert_eq!(
            rows::resolve(&tx, &key, p, CONTEXT, &b.code).unwrap(),
            EMAIL
        );
        rows::remove(&tx, &key, p, CONTEXT, &b.code).unwrap();
        assert_eq!(count(&tx), 0);
    }
}

#[test]
fn malformed_duplicates_and_incomplete_sets_never_release_or_delete_a_value() {
    let mut db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE field_values(id, slot)")
        .unwrap();
    rows::init(&db).unwrap();
    let key = MasterKey::generate().unwrap();
    let p = Policy::new(3).unwrap();
    let a = field(&key, p);
    let tx = db.transaction().unwrap();
    assert_eq!(rows::insert(&tx, &a), Err(Error));
    assert_eq!(count(&tx), 0);
    let reject = || {
        let before = count(&tx);
        assert_eq!(rows::resolve(&tx, &key, p, CONTEXT, &a.code), Err(Error));
        assert_eq!(rows::remove(&tx, &key, p, CONTEXT, &a.code), Err(Error));
        assert_eq!(count(&tx), before);
    };
    for row in a.rows() {
        reject();
        tx.execute(
            "INSERT INTO field_values VALUES (?1, ?2)",
            (row.id, row.slot),
        )
        .unwrap();
    }
    assert_eq!(
        rows::resolve(&tx, &key, p, CONTEXT, &a.code).unwrap(),
        EMAIL
    );
    let row = &a.rows()[0];
    tx.execute(
        "INSERT INTO field_values VALUES (?1, zeroblob(1000000))",
        [row.id],
    )
    .unwrap();
    reject();
    tx.execute("DELETE FROM field_values WHERE length(slot) > 296", [])
        .unwrap();
    for sql in [
        "UPDATE field_values SET slot = zeroblob(295) WHERE id = ?1",
        "UPDATE field_values SET slot = zeroblob(297) WHERE id = ?1",
        "UPDATE field_values SET slot = CAST(zeroblob(296) AS TEXT) WHERE id = ?1",
    ] {
        tx.execute(sql, [row.id]).unwrap();
        reject();
    }
    let mut modified = row.slot;
    *modified.last_mut().unwrap() ^= 1;
    tx.execute(
        "UPDATE field_values SET slot = ?2 WHERE id = ?1",
        (row.id, modified),
    )
    .unwrap();
    reject();
}

#[test]
fn a_collision_or_partial_retirement_rolls_back_the_replacement() {
    let mut db = Connection::open_in_memory().unwrap();
    rows::init(&db).unwrap();
    db.execute_batch("CREATE TABLE customers(ref BLOB UNIQUE)")
        .unwrap();
    let key = MasterKey::generate().unwrap();
    let p = Policy::new(3).unwrap();
    let old = field(&key, p);
    let tx = db.transaction().unwrap();
    rows::insert(&tx, &old).unwrap();
    tx.execute("INSERT INTO customers VALUES (?1)", [old.code])
        .unwrap();
    tx.commit().unwrap();
    let collision = field(&key, p);
    let tx = db.transaction().unwrap();
    let last = collision.rows().last().unwrap();
    tx.execute(
        "INSERT INTO field_values VALUES (?1, ?2)",
        (last.id, last.slot),
    )
    .unwrap();
    assert_eq!(rows::insert(&tx, &collision), Err(Error));
    tx.rollback().unwrap();
    assert_eq!(count(&db), 4);

    db.execute_batch(
        "CREATE TRIGGER skip_one BEFORE DELETE ON field_values
         WHEN (SELECT count(*) FROM field_values) = 5 BEGIN SELECT RAISE(IGNORE); END;",
    )
    .unwrap();
    let new = field(&key, p);
    let tx = db.transaction().unwrap();
    rows::insert(&tx, &new).unwrap();
    assert_eq!(
        tx.execute(
            "UPDATE customers SET ref=?2 WHERE ref=?1",
            (old.code, new.code)
        )
        .unwrap(),
        1
    );
    assert_eq!(rows::remove(&tx, &key, p, CONTEXT, &old.code), Err(Error));
    tx.rollback().unwrap();
    let read = db.transaction().unwrap();
    assert_eq!(count(&read), 4);
    let code = read
        .query_one("SELECT ref FROM customers", [], |r| r.get(0))
        .unwrap();
    assert_eq!(code, old.code);
    assert_eq!(
        rows::resolve(&read, &key, p, CONTEXT, &code).unwrap(),
        EMAIL
    );
}

#[test]
fn value_rows_require_exact_binary_lengths() {
    let db = Connection::open_in_memory().unwrap();
    rows::init(&db).unwrap();
    for values in [
        "zeroblob(31), zeroblob(296)",
        "zeroblob(33), zeroblob(296)",
        "zeroblob(32), zeroblob(295)",
        "zeroblob(32), zeroblob(297)",
        "zeroblob(32), printf('%0296d', 0)",
        "NULL, zeroblob(296)",
    ] {
        assert!(db
            .execute(&format!("INSERT INTO field_values VALUES ({values})"), [])
            .is_err());
    }
    assert_eq!(count(&db), 0);
}

#[test]
fn old_snapshot_and_restored_dump_each_have_complete_versions(
) -> Result<(), Box<dyn std::error::Error>> {
    let dir = tempfile::tempdir()?;
    let path = dir.path().join("rotation.db");
    let mut db = Connection::open(&path)?;
    db.execute_batch("PRAGMA journal_mode=WAL;
        CREATE TABLE customers(id INTEGER PRIMARY KEY, ref BLOB NOT NULL UNIQUE, epoch INTEGER NOT NULL) STRICT")?;
    rows::init(&db)?;
    let first = MasterKey::new([0xab; 32]);
    let next = MasterKey::new([0xcd; 32]);
    let p = Policy::new(3)?;
    let old = field(&first, p);
    let new = field(&next, p);
    let other = b"tenant/7/customer/43/billing-email";
    let second = p.seal(
        &first,
        other,
        b"accounts@example.org",
        &[b"sales@example.org".as_slice(); 3],
    )?;
    let tx = db.transaction()?;
    rows::insert(&tx, &old)?;
    rows::insert(&tx, &second)?;
    tx.execute(
        "INSERT INTO customers VALUES (42,?1,1), (43,?2,1)",
        (old.code, second.code),
    )?;
    tx.commit()?;

    let mut reader = Connection::open(&path)?;
    let read = reader.transaction()?;
    let reference = "SELECT ref FROM customers WHERE id=?1 AND epoch=?2";
    let code = read.query_one(reference, (42, 1), |r| r.get(0))?;
    let tx = db.transaction()?;
    rows::insert(&tx, &new)?;
    rows::remove(&tx, &first, p, CONTEXT, &old.code)?;
    let changed = tx.execute(
        "UPDATE customers SET ref=?2,epoch=2 WHERE id=42 AND ref=?1 AND epoch=1",
        (old.code, new.code),
    )?;
    assert_eq!(changed, 1);
    tx.commit()?;
    assert_eq!(rows::resolve(&read, &first, p, CONTEXT, &code)?, EMAIL);
    read.commit()?;

    let init_file = dir.path().join("empty.sql");
    std::fs::write(&init_file, "")?;
    let dump = std::process::Command::new("sqlite3")
        .args(["-batch", "-readonly", "-init"])
        .arg(init_file)
        .arg(&path)
        .arg(".dump")
        .output()?;
    assert!(dump.status.success());
    let sql = std::str::from_utf8(&dump.stdout)?;
    let lower = sql.to_ascii_lowercase();
    for marker in [
        EMAIL,
        b"accounts@example.org",
        b"sales@example.org",
        &[0xab; 32],
        &[0xcd; 32],
    ] {
        let hex: String = marker.iter().map(|b| format!("{b:02x}")).collect();
        assert!(!lower.contains(&hex));
        assert!(!dump
            .stdout
            .windows(marker.len())
            .any(|window| window == marker));
    }
    let mut restored = Connection::open_in_memory()?;
    restored.execute_batch(sql)?;
    let read = restored.transaction()?;
    let tables: i64 = read.query_one(
        "SELECT count(*) FROM sqlite_schema WHERE type='table'",
        [],
        |r| r.get(0),
    )?;
    assert_eq!(tables, 2);
    assert_eq!(
        read.prepare("SELECT * FROM field_values")?
            .column_names()
            .collect::<Vec<_>>(),
        ["id", "slot"]
    );
    assert_eq!(count(&read), 8);
    let current = read.query_one(reference, (42, 2), |r| r.get(0))?;
    let unchanged = read.query_one(reference, (43, 1), |r| r.get(0))?;
    assert_eq!(rows::resolve(&read, &first, p, CONTEXT, &code), Err(Error));
    assert_eq!(rows::resolve(&read, &next, p, CONTEXT, &current)?, EMAIL);
    assert_eq!(
        rows::resolve(&read, &first, p, other, &unchanged)?,
        b"accounts@example.org"
    );
    Ok(())
}
