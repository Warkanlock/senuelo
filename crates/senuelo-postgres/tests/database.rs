//! These tests create and drop one disposable PostgreSQL database per test.
//! Use a dedicated loopback server, a role with CREATEDB and a compatible pg_dump.

#[path = "../support/local.rs"]
mod local;
#[path = "database/rows.rs"]
mod rows;

use senuelo::{Error, MasterKey, Sealed, CODE_LEN, RECORD_LEN, TOKEN_LEN};
use senuelo_postgres::postgres::{
    config::Host, error::SqlState, Client, Config, IsolationLevel, NoTls,
};
use senuelo_postgres::{init, insert, remove, resolve, v2};
use std::{env, process::Command};

const CONTEXT: &[u8] = b"tenant-1/customer-42/email";
const VALUE: &[u8] = b"billing-42@example.test";
const DECOYS: [&[u8]; 3] = [
    b"accounts-34@example.test",
    b"purchasing-18@example.test",
    b"orders-58@example.test",
];

struct Fixture {
    admin: Client,
    name: String,
}

impl Drop for Fixture {
    fn drop(&mut self) {
        if let Err(error) = self
            .admin
            .batch_execute(&format!("DROP DATABASE {} WITH (FORCE)", self.name))
        {
            eprintln!("Could not drop test database {} ({error})", self.name);
            assert!(std::thread::panicking());
        }
    }
}

fn with_database(test: impl FnOnce(&mut Client, &Config)) {
    let url = env::var("SENUELO_POSTGRES_URL")
        .expect("set SENUELO_POSTGRES_URL to a disposable local PostgreSQL instance");
    let mut config = local::config(&url).unwrap();

    let mut admin = config.connect(NoTls).unwrap();
    let pid: i32 = admin
        .query_one("SELECT pg_backend_pid()", &[])
        .unwrap()
        .get(0);
    let name = format!("senuelo_fixture_{pid}");
    admin
        .batch_execute(&format!("CREATE DATABASE {name} TEMPLATE template0"))
        .unwrap();
    let fixture = Fixture { admin, name };
    config.dbname(&fixture.name);
    let mut db = config.connect(NoTls).unwrap();
    init(&mut db).unwrap();
    db.batch_execute(
        "CREATE TABLE customers (
             id INTEGER PRIMARY KEY,
             code BYTEA NOT NULL UNIQUE CHECK (octet_length(code) = 32),
             epoch INTEGER NOT NULL
         )",
    )
    .unwrap();
    test(&mut db, &config);
}

fn save(db: &mut Client, id: i32, sealed: &Sealed) {
    let mut tx = db.transaction().unwrap();
    insert(&mut tx, sealed).unwrap();
    tx.execute(
        "INSERT INTO customers (id, code, epoch) VALUES ($1, $2, 1)",
        &[&id, &sealed.code.as_slice()],
    )
    .unwrap();
    tx.commit().unwrap();
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn v2_preserves_v1_rows_and_aborts_duplicate_inserts() {
    with_database(|db, _| {
        let key = MasterKey::generate().unwrap();
        let old = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        save(db, 42, &old);
        v2::init(db).unwrap();
        assert_eq!(v2::resolve(db, &key, CONTEXT, &old.code), Err(Error));
        for count in [1, 3, 7, senuelo::v2::MAX_DECOYS] {
            let mut field = key
                .seal_v2(CONTEXT, VALUE, &vec![DECOYS[0]; count])
                .unwrap();
            v2::insert(db, &field).unwrap();
            let mut tx = db.transaction().unwrap();
            assert_eq!(v2::insert(&mut tx, &field), Err(Error));
            let error = tx.query_one("SELECT 1", &[]).unwrap_err();
            assert_eq!(error.code(), Some(&SqlState::IN_FAILED_SQL_TRANSACTION));
            tx.rollback().unwrap();
            assert_eq!(v2::resolve(db, &key, CONTEXT, &field.code).unwrap(), VALUE);
            assert_eq!(resolve(db, &key, CONTEXT, &field.code), Err(Error));
            v2::remove(db, &field.token).unwrap();
            assert_eq!(v2::remove(db, &field.token), Err(Error));
            field.record[4] ^= 1;
            assert_eq!(v2::insert(db, &field), Err(Error));
            let error = db
                .execute(
                    "INSERT INTO senuelo_records_v2 VALUES ($1, $2)",
                    &[&field.token.as_slice(), &field.record.as_slice()],
                )
                .unwrap_err();
            assert_eq!(error.code(), Some(&SqlState::CHECK_VIOLATION));
        }
        assert_eq!(resolve(db, &key, CONTEXT, &old.code).unwrap(), VALUE);
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn v2_requires_its_own_immediate_token_index() {
    with_database(|db, _| {
        db.batch_execute("CREATE TABLE senuelo_records_v2(token BYTEA, record BYTEA)")
            .unwrap();
        v2::init(db).unwrap();
        let key = MasterKey::generate().unwrap();
        let field = key.seal_v2(CONTEXT, VALUE, &DECOYS).unwrap();
        assert_eq!(v2::insert(db, &field), Err(Error));
        db.execute(
            "INSERT INTO senuelo_records_v2 VALUES ($1, $2), ($1, $3)",
            &[
                &field.token.as_slice(),
                &field.record.as_slice(),
                &vec![0u8; senuelo::v2::MAX_RECORD_LEN + 1],
            ],
        )
        .unwrap();
        assert_eq!(v2::resolve(db, &key, CONTEXT, &field.code), Err(Error));
        assert_eq!(v2::remove(db, &field.token), Err(Error));
        assert_eq!(
            db.query("SELECT token FROM senuelo_records_v2", &[])
                .unwrap()
                .len(),
            2
        );
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn rollback_and_conflict_leave_no_partial_write() {
    with_database(|db, _| {
        let key = MasterKey::generate().unwrap();
        let sealed = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        let mut tx = db.transaction().unwrap();
        init(&mut tx).unwrap();
        insert(&mut tx, &sealed).unwrap();
        tx.execute(
            "INSERT INTO customers VALUES (42, $1, 1)",
            &[&sealed.code.as_slice()],
        )
        .unwrap();
        assert_eq!(
            resolve(&mut tx, &key, CONTEXT, &sealed.code).unwrap(),
            VALUE
        );
        tx.rollback().unwrap();
        assert!(db.query("SELECT * FROM customers", &[]).unwrap().is_empty());
        assert_eq!(resolve(db, &key, CONTEXT, &sealed.code), Err(Error));

        save(db, 42, &sealed);
        let mut tx = db.transaction().unwrap();
        assert_eq!(insert(&mut tx, &sealed), Err(Error));
        let error = tx.query_one("SELECT 1", &[]).unwrap_err();
        assert_eq!(error.code(), Some(&SqlState::IN_FAILED_SQL_TRANSACTION));
        tx.rollback().unwrap();
        assert_eq!(resolve(db, &key, CONTEXT, &sealed.code).unwrap(), VALUE);
        assert_eq!(resolve(db, &key, b"other", &sealed.code), Err(Error));
        assert_eq!(resolve(db, &key, b"", &sealed.code), Err(Error));
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn rotate_reference_and_record_in_one_transaction() {
    with_database(|db, config| {
        let original = MasterKey::generate().unwrap();
        let current = MasterKey::generate().unwrap();
        let old = original.seal(CONTEXT, VALUE, DECOYS).unwrap();
        save(db, 42, &old);

        // Commit the rotation between the reader's two queries.
        let mut reader = config.connect(NoTls).unwrap();
        let mut read = reader
            .build_transaction()
            .isolation_level(IsolationLevel::RepeatableRead)
            .read_only(true)
            .start()
            .unwrap();
        let reference = "SELECT code, epoch FROM customers WHERE id = 42";
        let row = read.query_one(reference, &[]).unwrap();
        let previous: &[u8] = row.get(0);
        let previous: &[u8; CODE_LEN] = previous.try_into().unwrap();
        assert_eq!(previous, &old.code);
        assert_eq!(row.get::<_, i32>(1), 1);

        let mut tx = db.transaction().unwrap();
        let value = resolve(&mut tx, &original, CONTEXT, &old.code).unwrap();
        let new = current
            .seal(
                CONTEXT,
                &value,
                [
                    b"office-87@example.test",
                    b"staff-32@example.test",
                    b"desk-21@example.test",
                ],
            )
            .unwrap();
        insert(&mut tx, &new).unwrap();
        assert_eq!(
            tx.execute(
                "UPDATE customers SET code = $1, epoch = 2
                 WHERE id = 42 AND code = $2 AND epoch = 1",
                &[&new.code.as_slice(), &old.code.as_slice()],
            )
            .unwrap(),
            1
        );
        remove(&mut tx, &old.token).unwrap();
        tx.commit().unwrap();

        assert_eq!(
            resolve(&mut read, &original, CONTEXT, previous).unwrap(),
            VALUE
        );
        read.commit().unwrap();

        let row = reader.query_one(reference, &[]).unwrap();
        let code: &[u8] = row.get(0);
        let code: &[u8; CODE_LEN] = code.try_into().unwrap();
        assert_eq!(row.get::<_, i32>(1), 2);
        assert_eq!(code, &new.code);
        assert_eq!(
            resolve(&mut reader, &current, CONTEXT, code).unwrap(),
            VALUE
        );
        assert_eq!(resolve(&mut reader, &original, CONTEXT, code), Err(Error));
        assert_eq!(
            resolve(&mut reader, &original, CONTEXT, previous),
            Err(Error)
        );
        assert_eq!(remove(db, &old.token), Err(Error));
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn reject_invalid_binary_lengths_and_nulls() {
    with_database(|db, _| {
        for (token, record) in [
            (TOKEN_LEN - 1, RECORD_LEN),
            (TOKEN_LEN + 1, RECORD_LEN),
            (TOKEN_LEN, RECORD_LEN - 1),
            (TOKEN_LEN, RECORD_LEN + 1),
        ] {
            let error = db
                .execute(
                    "INSERT INTO senuelo_records VALUES ($1, $2)",
                    &[&vec![0u8; token], &vec![0u8; record]],
                )
                .unwrap_err();
            assert_eq!(error.code(), Some(&SqlState::CHECK_VIOLATION));
        }
        for (token, record) in [
            (None, Some(vec![0u8; RECORD_LEN])),
            (Some(vec![0u8; TOKEN_LEN]), None),
        ] {
            let error = db
                .execute(
                    "INSERT INTO senuelo_records VALUES ($1, $2)",
                    &[&token, &record],
                )
                .unwrap_err();
            assert_eq!(error.code(), Some(&SqlState::NOT_NULL_VIOLATION));
        }
    });
}

fn full_dump(config: &Config) -> String {
    let Host::Tcp(host) = &config.get_hosts()[0] else {
        unreachable!()
    };
    let mut dump = Command::new("pg_dump");
    dump.env_remove("PGHOSTADDR")
        .env_remove("PGSERVICE")
        .env("PGOPTIONS", "-c bytea_output=hex")
        .arg("--no-password")
        .arg("--format=plain")
        .arg("--host")
        .arg(host)
        .arg("--port")
        .arg(config.get_ports().first().unwrap_or(&5432).to_string())
        .arg("--username")
        .arg(config.get_user().unwrap())
        .arg("--dbname")
        .arg(config.get_dbname().unwrap());
    if let Some(password) = config.get_password() {
        dump.env("PGPASSWORD", std::str::from_utf8(password).unwrap());
    }
    let result = dump.output().expect("install pg_dump for the dump test");
    assert!(
        result.status.success(),
        "pg_dump failed with {}",
        result.status
    );
    String::from_utf8(result.stdout).unwrap()
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance and pg_dump"]
fn full_dump_contains_only_references_and_fixed_size_protected_records() {
    with_database(|db, config| {
        let key = MasterKey::generate().unwrap();
        let first = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        let second = key
            .seal(b"tenant-1/customer-87/email", VALUE, DECOYS)
            .unwrap();
        save(db, 42, &first);
        save(db, 87, &second);
        let dump = full_dump(config);
        for sealed in [first, second] {
            for bytes in [sealed.code.as_slice(), &sealed.token, &sealed.record] {
                assert!(dump.contains(&hex::encode(bytes)));
                for marker in [VALUE, DECOYS[0], DECOYS[1], DECOYS[2]] {
                    assert!(!bytes.windows(marker.len()).any(|p| p == marker));
                }
            }
        }
        for marker in [VALUE, DECOYS[0], DECOYS[1], DECOYS[2]] {
            assert!(!dump.contains(std::str::from_utf8(marker).unwrap()));
            assert!(!dump.contains(&hex::encode(marker)));
        }
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn a_reference_conflict_rolls_back_the_new_record() {
    with_database(|db, _| {
        let key = MasterKey::generate().unwrap();
        let original = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        save(db, 42, &original);
        let other = key.seal(b"customer/43", b"other", DECOYS).unwrap();
        let mut tx = db.transaction().unwrap();
        insert(&mut tx, &other).unwrap();
        let error = tx
            .execute(
                "INSERT INTO customers VALUES (43, $1, 1)",
                &[&original.code.as_slice()],
            )
            .unwrap_err();
        assert_eq!(error.code(), Some(&SqlState::UNIQUE_VIOLATION));
        tx.rollback().unwrap();
        assert_eq!(resolve(db, &key, b"customer/43", &other.code), Err(Error));
        assert_eq!(resolve(db, &key, CONTEXT, &original.code).unwrap(), VALUE);
        assert_eq!(
            db.query_one("SELECT count(*) FROM senuelo_records", &[])
                .unwrap()
                .get::<_, i64>(0),
            1
        );
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn stale_writer_rolls_back_without_orphaning_a_record() {
    with_database(|first, config| {
        let key = MasterKey::generate().unwrap();
        let old = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        save(first, 42, &old);
        let mut second = config.connect(NoTls).unwrap();
        let mut pending = second.transaction().unwrap();
        let reference = pending
            .query_one("SELECT code FROM customers WHERE id = 42", &[])
            .unwrap();
        let stale: &[u8] = reference.get(0);
        assert_eq!(stale, old.code);
        let proposed = key.seal(CONTEXT, b"later@example.org", DECOYS).unwrap();
        insert(&mut pending, &proposed).unwrap();

        // Interleave commits explicitly so the test never depends on thread timing.
        let winner = key.seal(CONTEXT, b"first@example.org", DECOYS).unwrap();
        let update = "UPDATE customers SET code = $1 WHERE id = 42 AND code = $2 AND epoch = 1";
        let mut tx = first.transaction().unwrap();
        insert(&mut tx, &winner).unwrap();
        assert_eq!(
            tx.execute(update, &[&winner.code.as_slice(), &old.code.as_slice()])
                .unwrap(),
            1
        );
        remove(&mut tx, &old.token).unwrap();
        tx.commit().unwrap();

        assert_eq!(
            pending
                .execute(update, &[&proposed.code.as_slice(), &stale])
                .unwrap(),
            0
        );
        pending.rollback().unwrap();
        assert_eq!(
            resolve(first, &key, CONTEXT, &winner.code).unwrap(),
            b"first@example.org"
        );
        assert_eq!(resolve(first, &key, CONTEXT, &proposed.code), Err(Error));
        assert_eq!(resolve(first, &key, CONTEXT, &old.code), Err(Error));
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn ambiguous_rows_survive_failed_resolution_and_removal() {
    with_database(|db, _| {
        db.batch_execute("ALTER TABLE senuelo_records DROP CONSTRAINT senuelo_records_pkey")
            .unwrap();
        init(db).unwrap();
        let key = MasterKey::generate().unwrap();
        let field = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        db.execute(
            "INSERT INTO senuelo_records VALUES ($1, $2), ($1, $2)",
            &[&field.token.as_slice(), &field.record.as_slice()],
        )
        .unwrap();
        assert_eq!(resolve(db, &key, CONTEXT, &field.code), Err(Error));
        assert_eq!(remove(db, &field.token), Err(Error));
        let rows = db.query("SELECT token FROM senuelo_records", &[]).unwrap();
        assert_eq!(rows.len(), 2);
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn mutations_require_immediate_uniqueness_on_the_token_alone() {
    with_database(|db, _| {
        db.batch_execute(
            "CREATE TEMP TABLE senuelo_records (
                record BYTEA, token BYTEA,
                UNIQUE (token, record), UNIQUE (token) DEFERRABLE
             );
             CREATE UNIQUE INDEX partial_token ON senuelo_records(token) WHERE record IS NOT NULL;",
        )
        .unwrap();
        init(db).unwrap();
        let key = MasterKey::generate().unwrap();
        let field = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        assert_eq!(insert(db, &field), Err(Error));
        assert!(db
            .query("SELECT token FROM senuelo_records", &[])
            .unwrap()
            .is_empty());
        db.batch_execute(
            "CREATE UNIQUE INDEX all_tokens ON senuelo_records(token) INCLUDE (record)",
        )
        .unwrap();
        insert(db, &field).unwrap();
        db.batch_execute("DROP INDEX all_tokens").unwrap();
        assert_eq!(remove(db, &field.token), Err(Error));
        assert_eq!(resolve(db, &key, CONTEXT, &field.code).unwrap(), VALUE);
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn parent_index_cannot_enforce_uniqueness_across_inherited_rows() {
    with_database(|db, _| {
        let key = MasterKey::generate().unwrap();
        let field = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        insert(db, &field).unwrap();
        db.batch_execute(
            "CREATE TABLE child () INHERITS (senuelo_records);
             INSERT INTO child SELECT * FROM ONLY senuelo_records;",
        )
        .unwrap();
        assert_eq!(resolve(db, &key, CONTEXT, &field.code), Err(Error));
        assert_eq!(remove(db, &field.token), Err(Error));
        let rows = db.query("SELECT token FROM senuelo_records", &[]).unwrap();
        assert_eq!(rows.len(), 2);
        let other = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        assert_eq!(insert(db, &other), Err(Error));
        db.batch_execute("DROP TABLE child").unwrap();
        remove(db, &field.token).unwrap();
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn unique_token_on_a_partitioned_table_covers_its_partitions() {
    with_database(|db, _| {
        db.batch_execute(
            "CREATE TEMP TABLE senuelo_records (token BYTEA PRIMARY KEY, record BYTEA)
                 PARTITION BY HASH (token);
             CREATE TEMP TABLE shard PARTITION OF senuelo_records
                 FOR VALUES WITH (MODULUS 1, REMAINDER 0);",
        )
        .unwrap();
        let key = MasterKey::generate().unwrap();
        let field = key.seal(CONTEXT, VALUE, DECOYS).unwrap();
        insert(db, &field).unwrap();
        assert_eq!(insert(db, &field), Err(Error));
        assert_eq!(resolve(db, &key, CONTEXT, &field.code).unwrap(), VALUE);
        remove(db, &field.token).unwrap();
    });
}

#[test]
fn local_tools_require_one_loopback_address() {
    for url in ["host=127.0.0.1", "host=::1"] {
        assert!(local::config(url).is_ok());
    }
    for url in [
        "host=localhost",
        "host=192.0.2.1",
        "host=127.0.0.1,127.0.0.2",
        "host=127.0.0.1 hostaddr=192.0.2.1",
        "host=/tmp",
    ] {
        assert!(local::config(url).is_err());
    }
}
