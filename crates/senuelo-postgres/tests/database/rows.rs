use super::{with_database, CONTEXT, DECOYS, VALUE};
use senuelo::{
    v2::rows::{Policy, Sealed, SLOT_LEN},
    Error, MasterKey,
};
use senuelo_postgres::{
    postgres::{error::SqlState, Client, GenericClient, IsolationLevel, NoTls},
    rows,
};

fn field(key: &MasterKey, policy: Policy) -> Sealed {
    policy
        .seal(key, CONTEXT, VALUE, &vec![DECOYS[0]; policy.count()])
        .unwrap()
}

fn count(db: &mut impl GenericClient) -> i64 {
    db.query_one("SELECT count(*) FROM field_values", &[])
        .unwrap()
        .get(0)
}

fn save(db: &mut Client, sealed: &Sealed) {
    rows::init(db).unwrap();
    let mut tx = db.transaction().unwrap();
    rows::insert(&mut tx, sealed).unwrap();
    tx.execute(
        "INSERT INTO customers VALUES (42, $1, 1)",
        &[&sealed.code.as_slice()],
    )
    .unwrap();
    tx.commit().unwrap();
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn the_shared_table_requires_two_fixed_width_binary_values() {
    with_database(|db, _| {
        rows::init(db).unwrap();
        let sql = "INSERT INTO field_values (id, slot) VALUES ($1, $2)";
        for (id, slot) in [
            (31, SLOT_LEN),
            (33, SLOT_LEN),
            (32, SLOT_LEN - 1),
            (32, SLOT_LEN + 1),
        ] {
            let error = db
                .execute(sql, &[&vec![0u8; id], &vec![0u8; slot]])
                .unwrap_err();
            assert_eq!(error.code(), Some(&SqlState::CHECK_VIOLATION));
        }
        for (id, slot) in [
            (None, Some(vec![0u8; SLOT_LEN])),
            (Some(vec![0u8; 32]), None),
        ] {
            let error = db.execute(sql, &[&id, &slot]).unwrap_err();
            assert_eq!(error.code(), Some(&SqlState::NOT_NULL_VIOLATION));
        }
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn separate_fields_share_one_table_and_retire_independently() {
    with_database(|db, _| {
        rows::init(db).unwrap();
        let key = MasterKey::generate().unwrap();
        let mut tx = db.transaction().unwrap();
        for n in [1, 3, 255] {
            let p = Policy::new(n).unwrap();
            let a = field(&key, p);
            let b = field(&key, p);
            rows::insert(&mut tx, &a).unwrap();
            rows::insert(&mut tx, &b).unwrap();
            assert_eq!(count(&mut tx), 2 * (n + 1) as i64);
            let wrong = Policy::new(2).unwrap();
            assert_eq!(
                rows::resolve(&mut tx, &key, wrong, CONTEXT, &a.code),
                Err(Error)
            );
            assert_eq!(
                rows::remove(&mut tx, &key, p, b"wrong", &a.code),
                Err(Error)
            );
            rows::remove(&mut tx, &key, p, CONTEXT, &a.code).unwrap();
            assert_eq!(
                rows::resolve(&mut tx, &key, p, CONTEXT, &a.code),
                Err(Error)
            );
            assert_eq!(
                rows::resolve(&mut tx, &key, p, CONTEXT, &b.code).unwrap(),
                VALUE
            );
            rows::remove(&mut tx, &key, p, CONTEXT, &b.code).unwrap();
            assert_eq!(count(&mut tx), 0);
        }
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn writes_require_an_immediate_unique_index_on_id_alone() {
    with_database(|db, _| {
        db.batch_execute(
            "CREATE TEMP TABLE field_values (
                 slot BYTEA UNIQUE, id BYTEA, UNIQUE(id, slot), UNIQUE(id) DEFERRABLE
             );
             CREATE UNIQUE INDEX partial_id ON field_values(id) WHERE slot IS NOT NULL;",
        )
        .unwrap();
        rows::init(db).unwrap();
        let key = MasterKey::generate().unwrap();
        let p = Policy::new(3).unwrap();
        let a = field(&key, p);
        let mut tx = db.transaction().unwrap();
        assert_eq!(rows::insert(&mut tx, &a), Err(Error));
        assert_eq!(count(&mut tx), 0);
        tx.batch_execute("CREATE UNIQUE INDEX complete_id ON field_values(id) INCLUDE (slot)")
            .unwrap();
        rows::insert(&mut tx, &a).unwrap();
        tx.batch_execute("DROP INDEX complete_id").unwrap();
        assert_eq!(rows::remove(&mut tx, &key, p, CONTEXT, &a.code), Err(Error));
        assert_eq!(
            rows::resolve(&mut tx, &key, p, CONTEXT, &a.code).unwrap(),
            VALUE
        );
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn missing_malformed_or_duplicate_rows_cannot_be_read_or_deleted() {
    with_database(|db, _| {
        db.batch_execute("CREATE TABLE field_values (id BYTEA, slot BYTEA)")
            .unwrap();
        rows::init(db).unwrap();
        let key = MasterKey::generate().unwrap();
        let p = Policy::new(3).unwrap();
        let a = field(&key, p);
        let mut tx = db.transaction().unwrap();
        assert_eq!(rows::insert(&mut tx, &a), Err(Error));
        assert_eq!(count(&mut tx), 0);
        let reject = |tx: &mut postgres::Transaction<'_>| {
            let before = count(tx);
            assert_eq!(rows::resolve(tx, &key, p, CONTEXT, &a.code), Err(Error));
            assert_eq!(rows::remove(tx, &key, p, CONTEXT, &a.code), Err(Error));
            assert_eq!(count(tx), before);
        };
        for row in a.rows().iter().rev() {
            reject(&mut tx);
            tx.execute(
                "INSERT INTO field_values VALUES ($1, $2)",
                &[&row.id.as_slice(), &row.slot.as_slice()],
            )
            .unwrap();
        }
        let first = &a.rows()[0];
        let id = first.id.as_slice();
        assert_eq!(
            rows::resolve(&mut tx, &key, p, CONTEXT, &a.code).unwrap(),
            VALUE
        );
        assert_eq!(rows::remove(&mut tx, &key, p, CONTEXT, &a.code), Err(Error));
        assert_eq!(count(&mut tx), 4);
        for slot in [first.slot.as_slice(), &vec![0u8; 1_000_000]] {
            let mut trial = tx.transaction().unwrap();
            trial
                .execute("INSERT INTO field_values VALUES ($1, $2)", &[&id, &slot])
                .unwrap();
            reject(&mut trial);
            // An extra copy of the first ID cannot replace a missing ID.
            trial
                .execute(
                    "DELETE FROM field_values WHERE id = $1",
                    &[&a.rows()[1].id.as_slice()],
                )
                .unwrap();
            reject(&mut trial);
            trial.rollback().unwrap();
        }
        tx.batch_execute("CREATE UNIQUE INDEX valid_id ON field_values(id)")
            .unwrap();
        let mut changed = first.slot;
        changed[SLOT_LEN - 1] ^= 1;
        for slot in [
            None,
            Some(vec![0u8; SLOT_LEN - 1]),
            Some(vec![0u8; SLOT_LEN + 1]),
            Some(changed.to_vec()),
        ] {
            tx.execute(
                "UPDATE field_values SET slot = $2 WHERE id = $1",
                &[&id, &slot],
            )
            .unwrap();
            reject(&mut tx);
        }
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn collision_aborts_the_transaction_and_partial_retirement_rolls_back() {
    with_database(|db, _| {
        let key = MasterKey::generate().unwrap();
        let p = Policy::new(3).unwrap();
        let old = field(&key, p);
        save(db, &old);
        let collision = field(&key, p);
        let mut tx = db.transaction().unwrap();
        let last = collision.rows().last().unwrap();
        tx.execute(
            "INSERT INTO field_values VALUES ($1, $2)",
            &[&last.id.as_slice(), &last.slot.as_slice()],
        )
        .unwrap();
        assert_eq!(rows::insert(&mut tx, &collision), Err(Error));
        let error = tx.query_one("SELECT 1", &[]).unwrap_err();
        assert_eq!(error.code(), Some(&SqlState::IN_FAILED_SQL_TRANSACTION));
        tx.rollback().unwrap();
        assert_eq!(count(db), 4);

        db.batch_execute(&format!(
            "CREATE FUNCTION skip_one() RETURNS trigger LANGUAGE plpgsql AS
                 $$ BEGIN RETURN NULL; END $$;
             CREATE TRIGGER skip_one BEFORE DELETE ON field_values
                 FOR EACH ROW WHEN (OLD.id = decode('{}','hex')) EXECUTE FUNCTION skip_one()",
            hex::encode(old.rows()[0].id)
        ))
        .unwrap();
        let new = field(&key, p);
        let mut tx = db.transaction().unwrap();
        rows::insert(&mut tx, &new).unwrap();
        assert_eq!(
            tx.execute(
                "UPDATE customers SET code = $1 WHERE code = $2 AND epoch = 1",
                &[&new.code.as_slice(), &old.code.as_slice()],
            )
            .unwrap(),
            1
        );
        assert_eq!(
            rows::remove(&mut tx, &key, p, CONTEXT, &old.code),
            Err(Error)
        );
        tx.rollback().unwrap();
        assert_eq!(count(db), 4);
        let mut read = db.transaction().unwrap();
        let row = read
            .query_one("SELECT code FROM customers WHERE id = 42", &[])
            .unwrap();
        assert_eq!(row.get::<_, &[u8]>(0), old.code);
        assert_eq!(
            rows::resolve(&mut read, &key, p, CONTEXT, &old.code).unwrap(),
            VALUE
        );
    });
}

#[test]
#[ignore = "requires a disposable PostgreSQL instance"]
fn a_repeatable_read_snapshot_survives_a_policy_change() {
    with_database(|db, config| {
        let key = MasterKey::generate().unwrap();
        let p = Policy::new(1).unwrap();
        let old = field(&key, p);
        save(db, &old);
        let mut reader = config.connect(NoTls).unwrap();
        let mut read = reader
            .build_transaction()
            .isolation_level(IsolationLevel::RepeatableRead)
            .read_only(true)
            .start()
            .unwrap();
        let sql = "SELECT code FROM customers WHERE id = 42";
        let row = read.query_one(sql, &[]).unwrap();
        assert_eq!(row.get::<_, &[u8]>(0), old.code);

        let current = MasterKey::generate().unwrap();
        let q = Policy::new(7).unwrap();
        let mut tx = db.transaction().unwrap();
        let value = rows::resolve(&mut tx, &key, p, CONTEXT, &old.code).unwrap();
        let new = q.seal(&current, CONTEXT, &value, &[DECOYS[0]; 7]).unwrap();
        rows::insert(&mut tx, &new).unwrap();
        let changed = tx
            .execute(
                "UPDATE customers SET code = $1, epoch = 2
                 WHERE id = 42 AND code = $2 AND epoch = 1",
                &[&new.code.as_slice(), &old.code.as_slice()],
            )
            .unwrap();
        assert_eq!(changed, 1);
        rows::remove(&mut tx, &key, p, CONTEXT, &old.code).unwrap();
        tx.commit().unwrap();

        assert_eq!(
            rows::resolve(&mut read, &key, p, CONTEXT, &old.code).unwrap(),
            VALUE
        );
        read.commit().unwrap();
        let mut fresh = reader.transaction().unwrap();
        let row = fresh.query_one(sql, &[]).unwrap();
        assert_eq!(row.get::<_, &[u8]>(0), new.code);
        assert_eq!(
            rows::resolve(&mut fresh, &current, q, CONTEXT, &new.code).unwrap(),
            VALUE
        );
        assert_eq!(
            rows::resolve(&mut fresh, &key, p, CONTEXT, &old.code),
            Err(Error)
        );
    });
}
