#[path = "../support/local.rs"]
mod local;

use senuelo::MasterKey;
use senuelo_postgres::postgres::NoTls;
use senuelo_postgres::{init, insert, remove, resolve};
use std::{
    env::{self, consts},
    time::Instant,
};

fn main() {
    let Ok(url) = env::var("SENUELO_POSTGRES_URL") else {
        eprintln!("Skipping PostgreSQL benchmark. Set SENUELO_POSTGRES_URL to a disposable local database.");
        return;
    };
    let config = local::config(&url).unwrap();
    let mut db = config.connect(NoTls).unwrap();
    let version: String = db.query_one("SHOW server_version", &[]).unwrap().get(0);
    db.batch_execute("SET search_path = pg_temp").unwrap();
    init(&mut db).unwrap();
    let temporary: bool = db.query_one(
        "SELECT relpersistence = 't' FROM pg_class WHERE oid = 'pg_temp.senuelo_records'::regclass",
        &[]).unwrap().get(0);
    assert!(temporary);

    let key = MasterKey::generate().unwrap();
    let mut rows = Vec::with_capacity(1000);
    for id in 0..1000 {
        let context = format!("tenant/8/customer/{id:04}/email");
        let value = format!("{id:07}@example.org");
        let sealed = key
            .seal(
                context.as_bytes(),
                value.as_bytes(),
                [
                    b"orders@example.org",
                    b"sales@example.org",
                    b"returns@example.org",
                ],
            )
            .unwrap();
        rows.push((context, value, sealed));
    }
    let start = Instant::now();
    for (_, _, sealed) in &rows {
        insert(&mut db, sealed).unwrap();
    }
    let insert_ns = start.elapsed().as_nanos() as f64 / rows.len() as f64;
    db.batch_execute("ANALYZE pg_temp.senuelo_records").unwrap();
    // Check distinct values after timing so a stale result fails the run.
    let mut results = Vec::with_capacity(rows.len());
    let mut read_pass = || {
        results.clear();
        let start = Instant::now();
        for (context, _, sealed) in &rows {
            results.push(resolve(&mut db, &key, context.as_bytes(), &sealed.code).unwrap());
        }
        let elapsed = start.elapsed().as_nanos();
        for (actual, (_, expected, _)) in results.iter().zip(&rows) {
            assert_eq!(actual, expected.as_bytes());
        }
        elapsed
    };
    read_pass();
    let mut passes = [0u128; 20];
    passes.fill_with(read_pass);
    passes.sort_unstable();
    let median_ns = (passes[9] + passes[10]) as f64 / (2 * rows.len()) as f64;
    let start = Instant::now();
    for (_, _, sealed) in &rows {
        remove(&mut db, &sealed.token).unwrap();
    }
    let remove_ns = start.elapsed().as_nanos() as f64 / rows.len() as f64;
    println!("PostgreSQL {version} loopback TEMP on {} {} | 1000 rows, 1 warm-up, 20 passes | median {median_ns:.1} ns/resolve | {insert_ns:.1} ns/insert | {remove_ns:.1} ns/remove",
        consts::OS, consts::ARCH);
}
