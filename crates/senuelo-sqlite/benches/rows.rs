//! In-memory SQLite, default statement cache, one transaction per field.
//! Includes the application reference and all crypto. No durable I/O.
use senuelo::{v2::rows::Policy, MasterKey, CODE_LEN};
use senuelo_sqlite::{
    rows,
    rusqlite::{Connection, Transaction},
    v2,
};
use std::time::Instant;

struct Field {
    id: i64,
    context: String,
    email: String,
}

fn reference(tx: &Transaction<'_>, id: i64) -> [u8; CODE_LEN] {
    tx.prepare_cached("SELECT email_ref FROM customers WHERE id = ?1")
        .unwrap()
        .query_one([id], |row| row.get(0))
        .unwrap()
}

fn measure(run: usize, key: &MasterKey, fields: &[Field], count: usize, separate: bool) {
    let policy = Policy::new(count).unwrap();
    let decoys = vec![b"orders@example.org".as_slice(); count];
    let mut db = Connection::open_in_memory().unwrap();
    db.execute_batch(
        "PRAGMA page_size = 4096;
         CREATE TABLE customers (id INTEGER PRIMARY KEY, email_ref BLOB NOT NULL UNIQUE
             CHECK (length(email_ref) = 32)) STRICT;",
    )
    .unwrap();
    let layout = if separate {
        rows::init(&db).unwrap();
        "rows"
    } else {
        v2::init(&db).unwrap();
        "packed"
    };
    let n = fields.len();
    let mean = |start: Instant| start.elapsed().as_nanos() / n as u128;
    let start = Instant::now();
    for field in fields {
        let tx = db.transaction().unwrap();
        let ctx = field.context.as_bytes();
        let value = field.email.as_bytes();
        let code = if separate {
            let sealed = policy.seal(key, ctx, value, &decoys).unwrap();
            rows::insert(&tx, &sealed).unwrap();
            sealed.code
        } else {
            let sealed = key.seal_v2(ctx, value, &decoys).unwrap();
            v2::insert(&tx, &sealed).unwrap();
            sealed.code
        };
        tx.prepare_cached("INSERT INTO customers VALUES (?1, ?2)")
            .unwrap()
            .execute((field.id, code))
            .unwrap();
        tx.commit().unwrap();
    }
    let write = mean(start);
    let bytes: i64 = db
        .query_one(
            "SELECT page_count * page_size FROM pragma_page_count, pragma_page_size",
            [],
            |r| r.get(0),
        )
        .unwrap();

    let mut results = Vec::with_capacity(n);
    let mut read_pass = || {
        results.clear();
        let start = Instant::now();
        for field in fields {
            let tx = db.transaction().unwrap();
            let code = reference(&tx, field.id);
            let ctx = field.context.as_bytes();
            let result = if separate {
                rows::resolve(&tx, key, policy, ctx, &code)
            } else {
                v2::resolve(&tx, key, ctx, &code)
            };
            results.push(result.unwrap());
            tx.commit().unwrap();
        }
        let elapsed = mean(start);
        for (actual, field) in results.iter().zip(fields) {
            assert_eq!(actual, field.email.as_bytes());
        }
        elapsed
    };
    read_pass();
    let mut passes = [0; 7];
    passes.fill_with(read_pass);
    passes.sort_unstable();
    let read = passes[3];

    let start = Instant::now();
    for field in fields {
        let tx = db.transaction().unwrap();
        let code = reference(&tx, field.id);
        let ctx = field.context.as_bytes();
        if separate {
            rows::remove(&tx, key, policy, ctx, &code).unwrap();
        } else {
            v2::resolve(&tx, key, ctx, &code).unwrap();
            v2::remove(&tx, &key.lookup_v2(ctx, &code).unwrap()).unwrap();
        }
        let changed = tx
            .prepare_cached("DELETE FROM customers WHERE id=?1 AND email_ref=?2")
            .unwrap()
            .execute((field.id, code))
            .unwrap();
        assert_eq!(changed, 1);
        tx.commit().unwrap();
    }
    let remove = mean(start);
    println!("{run},{count},{n},{layout},{write},{read},{remove},{bytes}");
}

fn main() {
    println!("run,decoys,fields,layout,write_ns,read_ns,remove_ns,db_bytes");
    let fields: Vec<_> = (0..512)
        .map(|id| Field {
            id,
            context: format!("tenant/8/customer/{id:04}/email"),
            email: format!("{id:07}@example.org"),
        })
        .collect();
    for run in 1..=5 {
        for d in [1, 3, 7, 31, 255] {
            let key = MasterKey::generate().unwrap();
            let n = fields.len().min(8192 / (d + 1));
            for separate in [run % 2 == 0, run % 2 != 0] {
                measure(run, &key, &fields[..n], d, separate);
            }
        }
    }
}
