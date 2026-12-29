use senuelo::MasterKey;
use senuelo_sqlite::{init, insert, resolve, rusqlite};
use std::{env::consts, hint::black_box, time::Instant};

fn main() {
    let db = rusqlite::Connection::open_in_memory().unwrap();
    init(&db).unwrap();
    let key = MasterKey::generate().unwrap();
    let value = b"billing@example.org";
    let mut rows = Vec::with_capacity(1000);
    for id in 0..1000 {
        let context = format!("tenant/8/customer/{id:04}/email");
        let sealed = key
            .seal(
                context.as_bytes(),
                value,
                [
                    b"orders@example.org",
                    b"sales@example.org",
                    b"returns@example.org",
                ],
            )
            .unwrap();
        insert(&db, &sealed).unwrap();
        rows.push((context, sealed.code));
    }
    for (context, code) in &rows {
        assert_eq!(resolve(&db, &key, context.as_bytes(), code).unwrap(), value);
    }

    let mut passes = [0u128; 20];
    for elapsed in &mut passes {
        let start = Instant::now();
        for (context, code) in &rows {
            black_box(resolve(&db, &key, context.as_bytes(), code).unwrap());
        }
        *elapsed = start.elapsed().as_nanos();
    }
    passes.sort_unstable();
    let median_ns = (passes[9] + passes[10]) as f64 / (2 * rows.len()) as f64;
    println!("SQLite {} in memory on {} {} | 1000 rows, 1 warm-up, 20 passes | median {median_ns:.1} ns/resolve",
        rusqlite::version(), consts::OS, consts::ARCH);
}
