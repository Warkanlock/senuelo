use senuelo::{Error, MasterKey, Sealed, CODE_LEN, RECORD_LEN};
use senuelo_sqlite::rusqlite::{params, Connection};
use senuelo_sqlite::{init, insert, remove, resolve};
use std::{fs, process::Command};

const CONTEXT: &[u8] = b"tenant/7/customer/42/email";
const VALUE: &[u8] = b"archive-fixture-billing@example.org";
const DECOYS: [&[u8]; 3] = [
    b"archive-fixture-orders@example.org",
    b"archive-fixture-support@example.org",
    b"archive-fixture-returns@example.org",
];

fn create_schema(db: &Connection) {
    init(db).unwrap();
    db.execute_batch(
        "CREATE TABLE customers (
             id INTEGER PRIMARY KEY,
             email_ref BLOB NOT NULL UNIQUE CHECK (length(email_ref) = 32),
             epoch INTEGER NOT NULL
         ) STRICT;",
    )
    .unwrap();
}

fn save(db: &mut Connection, id: i64, sealed: &Sealed) -> Result<(), Error> {
    let tx = db.transaction().map_err(|_| Error)?;
    insert(&tx, sealed)?;
    tx.execute(
        "INSERT INTO customers (id, email_ref, epoch) VALUES (?1, ?2, 1)",
        params![id, sealed.code.as_slice()],
    )
    .map_err(|_| Error)?;
    tx.commit().map_err(|_| Error)
}

fn reference(db: &Connection, id: i64) -> ([u8; CODE_LEN], i64) {
    db.query_row(
        "SELECT email_ref, epoch FROM customers WHERE id = ?1",
        [id],
        |row| Ok((row.get(0)?, row.get(1)?)),
    )
    .unwrap()
}

fn record_count(db: &Connection) -> i64 {
    db.query_row("SELECT count(*) FROM senuelo_records", [], |row| row.get(0))
        .unwrap()
}

#[test]
fn relation_enforces_binary_types_lengths_and_uniqueness() {
    let db = Connection::open_in_memory().unwrap();
    init(&db).unwrap();
    init(&db).unwrap();
    for values in [
        "NULL, zeroblob(1188)",
        "zeroblob(32), NULL",
        "zeroblob(31), zeroblob(1188)",
        "zeroblob(33), zeroblob(1188)",
        "zeroblob(32), zeroblob(1187)",
        "zeroblob(32), zeroblob(1189)",
        "hex(zeroblob(16)), zeroblob(1188)",
        "zeroblob(32), hex(zeroblob(594))",
    ] {
        let sql = format!("INSERT INTO senuelo_records VALUES ({values})");
        let error = db.execute(&sql, []).unwrap_err();
        assert_eq!(
            error.sqlite_error_code(),
            Some(senuelo_sqlite::rusqlite::ErrorCode::ConstraintViolation)
        );
    }
    let key = MasterKey::generate().unwrap();
    let first = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
    insert(&db, &first).unwrap();
    let mut conflict = key.seal(CONTEXT, b"second@example.org", DECOYS).unwrap();
    conflict.token = first.token;
    assert!(matches!(insert(&db, &conflict), Err(Error)));
    assert_eq!(record_count(&db), 1);
    assert_eq!(resolve(&db, &key, CONTEXT, &first.code).unwrap(), VALUE);
}

#[test]
fn every_failure_returns_the_common_error() {
    let db = Connection::open_in_memory().unwrap();
    let key = MasterKey::generate().unwrap();
    let other = MasterKey::generate().unwrap();
    let sealed = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
    let read = |key: &MasterKey, context: &[u8]| resolve(&db, key, context, &sealed.code);
    assert!(matches!(read(&key, CONTEXT), Err(Error)));
    init(&db).unwrap();
    assert!(matches!(read(&key, CONTEXT), Err(Error)));
    insert(&db, &sealed).unwrap();
    assert!(matches!(read(&other, CONTEXT), Err(Error)));
    assert!(matches!(read(&key, b"other"), Err(Error)));
    assert!(matches!(read(&key, b""), Err(Error)));

    let mut damaged = sealed.record;
    damaged[RECORD_LEN - 1] ^= 1;
    db.execute(
        "UPDATE senuelo_records SET record = ?1",
        [damaged.as_slice()],
    )
    .unwrap();
    assert!(matches!(read(&key, CONTEXT), Err(Error)));
    remove(&db, &sealed.token).unwrap();
    assert!(matches!(remove(&db, &sealed.token), Err(Error)));
}

#[test]
fn reference_collision_rolls_back_the_new_constellation() {
    let mut db = Connection::open_in_memory().unwrap();
    create_schema(&db);
    let key = MasterKey::generate().unwrap();
    let first = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
    save(&mut db, 42, &first).unwrap();
    let mut conflict = key
        .seal(b"tenant/7/customer/43/email", VALUE, DECOYS)
        .unwrap();
    conflict.code = first.code;
    assert!(matches!(save(&mut db, 43, &conflict), Err(Error)));
    assert_eq!(record_count(&db), 1);
    assert_eq!(resolve(&db, &key, CONTEXT, &first.code).unwrap(), VALUE);
}

#[test]
fn dropping_the_transaction_after_a_token_collision_reverts_the_reference() {
    let mut db = Connection::open_in_memory().unwrap();
    create_schema(&db);
    let key = MasterKey::generate().unwrap();
    let first = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
    save(&mut db, 42, &first).unwrap();
    let mut replacement = key.seal(CONTEXT, b"new@example.org", DECOYS).unwrap();
    replacement.token = first.token;
    {
        let tx = db.transaction().unwrap();
        tx.execute(
            "UPDATE customers SET email_ref = ?1 WHERE id = 42",
            [replacement.code.as_slice()],
        )
        .unwrap();
        assert_eq!(insert(&tx, &replacement), Err(Error));
        // The failed statement leaves earlier changes pending until rollback.
        assert_eq!(reference(&tx, 42), (replacement.code, 1));
    }
    assert_eq!(reference(&db, 42), (first.code, 1));
    assert_eq!(record_count(&db), 1);
    assert_eq!(resolve(&db, &key, CONTEXT, &first.code).unwrap(), VALUE);
}

fn rotate(
    db: &mut Connection,
    old: &MasterKey,
    new: &MasterKey,
    original: &[u8; CODE_LEN],
    expected_epoch: i64,
) -> Result<(), Error> {
    let tx = db.transaction().map_err(|_| Error)?;
    let value = resolve(&tx, old, CONTEXT, original)?;
    let replacement = new.seal(
        CONTEXT,
        &value,
        [
            b"help@example.org",
            b"service@example.org",
            b"sales@example.org",
        ],
    )?;
    insert(&tx, &replacement)?;
    let updated = tx.execute(
        "UPDATE customers SET email_ref = ?1, epoch = 2
         WHERE id = 42 AND email_ref = ?2 AND epoch = ?3",
        params![
            replacement.code.as_slice(),
            original.as_slice(),
            expected_epoch
        ],
    );
    if !matches!(updated, Ok(1)) {
        return Err(Error);
    }
    remove(&tx, &old.lookup(CONTEXT, original)?)?;
    tx.commit().map_err(|_| Error)
}

#[test]
fn rotation_requires_the_current_reference_and_epoch() {
    let mut db = Connection::open_in_memory().unwrap();
    create_schema(&db);
    let old = MasterKey::generate().unwrap();
    let new = MasterKey::generate().unwrap();
    let original = old.seal(CONTEXT, VALUE, DECOYS).unwrap();
    save(&mut db, 42, &original).unwrap();

    assert!(rotate(&mut db, &old, &new, &original.code, 0).is_err());
    assert_eq!(reference(&db, 42), (original.code, 1));
    assert_eq!(record_count(&db), 1);
    assert_eq!(resolve(&db, &old, CONTEXT, &original.code).unwrap(), VALUE);

    rotate(&mut db, &old, &new, &original.code, 1).unwrap();
    let (code, epoch) = reference(&db, 42);
    assert_eq!(epoch, 2);
    assert_ne!(code, original.code);
    assert_eq!(record_count(&db), 1);
    assert_eq!(resolve(&db, &new, CONTEXT, &code).unwrap(), VALUE);
    assert!(resolve(&db, &old, CONTEXT, &original.code).is_err());
    assert!(resolve(&db, &old, CONTEXT, &code).is_err());
}

#[test]
fn wal_reader_keeps_one_snapshot_across_a_committed_rotation() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("rotation.db");
    let mut writer = Connection::open(&path).unwrap();
    writer.execute_batch("PRAGMA journal_mode=WAL").unwrap();
    create_schema(&writer);
    let old = MasterKey::generate().unwrap();
    let new = MasterKey::generate().unwrap();
    let original = old.seal(CONTEXT, VALUE, DECOYS).unwrap();
    save(&mut writer, 42, &original).unwrap();

    let mut reader = Connection::open(&path).unwrap();
    let read = reader.transaction().unwrap();
    let (code, epoch) = reference(&read, 42);
    assert_eq!((code, epoch), (original.code, 1));
    rotate(&mut writer, &old, &new, &code, epoch).unwrap();
    assert_eq!(resolve(&read, &old, CONTEXT, &code).unwrap(), VALUE);
    read.commit().unwrap();

    let fresh = reader.transaction().unwrap();
    let (current, epoch) = reference(&fresh, 42);
    assert_eq!(epoch, 2);
    assert_ne!(current, code);
    assert_eq!(resolve(&fresh, &new, CONTEXT, &current).unwrap(), VALUE);
    assert_eq!(resolve(&fresh, &old, CONTEXT, &code), Err(Error));
}

fn contains(bytes: &[u8], marker: &[u8]) -> bool {
    bytes.windows(marker.len()).any(|window| window == marker)
}

fn check_sentinels(bytes: &[u8], key: &[u8]) {
    for marker in [VALUE, DECOYS[0], DECOYS[1], DECOYS[2], key] {
        assert!(!contains(bytes, marker));
        // SQLite's SQL dump encodes BLOB literals as hexadecimal.
        let hex: String = marker.iter().map(|byte| format!("{byte:02X}")).collect();
        assert!(!contains(bytes, hex.as_bytes()));
        assert!(!contains(bytes, hex.to_ascii_lowercase().as_bytes()));
    }
}

#[test]
fn full_dump_main_file_and_live_wal_contain_only_protected_fields() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("example.db");
    let mut db = Connection::open(&path).unwrap();
    db.execute_batch("PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0;")
        .unwrap();
    create_schema(&db);
    let marker = [0xb7; 32];
    let key = MasterKey::new(marker);
    let first = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
    save(&mut db, 42, &first).unwrap();
    db.execute_batch("PRAGMA wal_checkpoint(TRUNCATE);")
        .unwrap();
    let other = b"tenant/7/customer/43/email";
    let second = key.seal(other, VALUE, DECOYS).unwrap();
    save(&mut db, 43, &second).unwrap();
    assert_ne!(first.code, second.code);
    assert_ne!(first.token, second.token);

    // Check that both files actually contain data from the writes under test.
    let main = fs::read(&path).unwrap();
    let wal = fs::read(dir.path().join("example.db-wal")).unwrap();
    assert!(contains(&main, &first.code));
    assert!(contains(&wal, &second.code));
    check_sentinels(&main, &marker);
    check_sentinels(&wal, &marker);

    let init_file = dir.path().join("empty.sql");
    fs::write(&init_file, "").unwrap();
    let dump = Command::new("sqlite3")
        .args(["-batch", "-readonly", "-init"])
        .arg(init_file)
        .arg(&path)
        .arg(".dump")
        .output()
        .expect("the SQLite dump test needs the sqlite3 CLI on PATH");
    assert!(
        dump.status.success(),
        "{}",
        String::from_utf8_lossy(&dump.stderr)
    );
    check_sentinels(&dump.stdout, &marker);
    let restored = Connection::open_in_memory().unwrap();
    restored
        .execute_batch(std::str::from_utf8(&dump.stdout).unwrap())
        .unwrap();
    assert_eq!(record_count(&restored), 2);
    for (id, expected) in [(42, &first), (43, &second)] {
        assert_eq!(reference(&restored, id), (expected.code, 1));
        let bytes: [u8; RECORD_LEN] = restored
            .query_row(
                "SELECT record FROM senuelo_records
             WHERE token = ?1 AND typeof(token) = 'blob' AND length(token) = 32
             AND typeof(record) = 'blob' AND length(record) = 1188",
                [expected.token.as_slice()],
                |row| row.get(0),
            )
            .unwrap();
        assert_eq!(bytes, expected.record);
    }
}

#[test]
fn ambiguous_rows_survive_failed_resolution_and_removal() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE senuelo_records(token BLOB, record BLOB)")
        .unwrap();
    init(&db).unwrap();
    let key = MasterKey::generate().unwrap();
    let field = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
    let seed = || {
        db.execute(
            "INSERT INTO senuelo_records VALUES (?1, ?2)",
            params![field.token.as_slice(), field.record.as_slice()],
        )
        .unwrap();
    };
    seed();
    assert_eq!(resolve(&db, &key, CONTEXT, &field.code).unwrap(), VALUE);
    seed();
    assert_eq!(resolve(&db, &key, CONTEXT, &field.code), Err(Error));
    assert_eq!(remove(&db, &field.token), Err(Error));
    assert_eq!(record_count(&db), 2);
}

#[test]
fn insert_requires_a_unique_token_even_on_an_existing_table() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch(
        "CREATE TABLE senuelo_records(token BLOB, record BLOB, UNIQUE(token, record));
         CREATE UNIQUE INDEX partial_token ON senuelo_records(token) WHERE record IS NOT NULL;",
    )
    .unwrap();
    init(&db).unwrap();
    let key = MasterKey::generate().unwrap();
    let field = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
    assert_eq!(insert(&db, &field), Err(Error));
    assert_eq!(record_count(&db), 0);
    db.execute_batch("CREATE UNIQUE INDEX all_tokens ON senuelo_records(token)")
        .unwrap();
    insert(&db, &field).unwrap();
    assert_eq!(record_count(&db), 1);
}

#[test]
fn repeated_operations_work_with_or_without_a_statement_cache() {
    for capacity in [0, 1, 3] {
        let db = Connection::open_in_memory().unwrap();
        db.set_prepared_statement_cache_capacity(capacity);
        init(&db).unwrap();
        let key = MasterKey::generate().unwrap();
        let a = key.seal(CONTEXT, b"first", DECOYS).unwrap();
        let b = key.seal(CONTEXT, b"second", DECOYS).unwrap();
        insert(&db, &a).unwrap();
        assert!(insert(&db, &a).is_err());
        insert(&db, &b).unwrap();
        assert_eq!(resolve(&db, &key, CONTEXT, &b.code).unwrap(), b"second");
        assert_eq!(resolve(&db, &key, CONTEXT, &a.code).unwrap(), b"first");
        remove(&db, &a.token).unwrap();
        assert_eq!(resolve(&db, &key, CONTEXT, &a.code), Err(Error));
        assert_eq!(resolve(&db, &key, CONTEXT, &b.code).unwrap(), b"second");
    }
}
