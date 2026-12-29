#[path = "../examples/migrate_v2.rs"]
mod migration;

use senuelo::{v2::MAX_DECOYS, Error, MasterKey};
use senuelo_sqlite::{init, insert, resolve, rusqlite::Connection, v2};

const CONTEXT: &[u8] = b"tenant/7/order/84/pickup-phone";
const PHONE: &[u8] = b"+12025550142";
const DECOY: &[u8] = b"+12025550173";

#[test]
fn migrate_a_legacy_row_and_read_both_versions() {
    migration::main().unwrap();
}

#[test]
fn a_failed_reference_swap_or_retirement_rolls_back_the_migration() {
    let mut db = Connection::open_in_memory().unwrap();
    init(&db).unwrap();
    v2::init(&db).unwrap();
    db.execute_batch(
        "CREATE TABLE orders (id INTEGER PRIMARY KEY, pickup_phone_ref BLOB UNIQUE,
                             wire_version INTEGER NOT NULL);
         CREATE TRIGGER skip_update BEFORE UPDATE ON orders
             BEGIN SELECT RAISE(IGNORE); END;",
    )
    .unwrap();
    let key = MasterKey::generate().unwrap();
    let old = key.seal(CONTEXT, PHONE, [DECOY; 3]).unwrap();
    insert(&db, &old).unwrap();
    db.execute(
        "INSERT INTO orders VALUES (84, ?1, 1)",
        [old.code.as_slice()],
    )
    .unwrap();
    let check_rollback = |db: &mut Connection| {
        assert!(migration::migrate(db, &key, &[DECOY]).is_err());
        assert_eq!(migration::read(db, &key).unwrap(), PHONE);
        let rows: i64 = db
            .query_one("SELECT count(*) FROM senuelo_records_v2", [], |row| {
                row.get(0)
            })
            .unwrap();
        assert_eq!(rows, 0);
    };
    check_rollback(&mut db);
    db.execute_batch(
        "DROP TRIGGER skip_update;
         CREATE TRIGGER skip_retirement BEFORE DELETE ON senuelo_records
             BEGIN SELECT RAISE(IGNORE); END;",
    )
    .unwrap();
    check_rollback(&mut db);
    db.execute("UPDATE orders SET wire_version = 99", [])
        .unwrap();
    assert!(migration::read(&mut db, &key).is_err());
}

#[test]
fn v2_round_trips_minimum_and_maximum_counts_alongside_v1() {
    let db = Connection::open_in_memory().unwrap();
    init(&db).unwrap();
    let key = MasterKey::generate().unwrap();
    let old = key.seal(CONTEXT, PHONE, [DECOY; 3]).unwrap();
    insert(&db, &old).unwrap();
    v2::init(&db).unwrap();
    assert_eq!(v2::resolve(&db, &key, CONTEXT, &old.code), Err(Error));
    for count in [1, 3, 7, MAX_DECOYS] {
        let mut field = key.seal_v2(CONTEXT, PHONE, &vec![DECOY; count]).unwrap();
        v2::insert(&db, &field).unwrap();
        assert_eq!(v2::insert(&db, &field), Err(Error));
        assert_eq!(v2::resolve(&db, &key, CONTEXT, &field.code).unwrap(), PHONE);
        assert_eq!(resolve(&db, &key, CONTEXT, &field.code), Err(Error));
        v2::remove(&db, &field.token).unwrap();
        assert_eq!(v2::remove(&db, &field.token), Err(Error));
        field.record[4] ^= 1;
        assert_eq!(v2::insert(&db, &field), Err(Error));
        assert!(db
            .execute(
                "INSERT INTO senuelo_records_v2 VALUES (?1, ?2)",
                (field.token.as_slice(), field.record.as_slice()),
            )
            .is_err());
    }
    assert_eq!(resolve(&db, &key, CONTEXT, &old.code).unwrap(), PHONE);
}

#[test]
fn v2_guards_an_existing_table_with_missing_constraints() {
    let db = Connection::open_in_memory().unwrap();
    db.execute_batch("CREATE TABLE senuelo_records_v2 (token BLOB, record BLOB)")
        .unwrap();
    v2::init(&db).unwrap();
    let key = MasterKey::generate().unwrap();
    let field = key.seal_v2(CONTEXT, PHONE, &[DECOY]).unwrap();
    assert_eq!(v2::insert(&db, &field), Err(Error));
    db.execute(
        "INSERT INTO senuelo_records_v2 VALUES (?1, ?2), (?1, zeroblob(75782))",
        (field.token.as_slice(), field.record.as_slice()),
    )
    .unwrap();
    assert_eq!(v2::resolve(&db, &key, CONTEXT, &field.code), Err(Error));
    assert_eq!(v2::remove(&db, &field.token), Err(Error));
    let rows: i64 = db
        .query_one("SELECT count(*) FROM senuelo_records_v2", [], |row| {
            row.get(0)
        })
        .unwrap();
    assert_eq!(rows, 2);
}
