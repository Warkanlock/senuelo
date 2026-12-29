use senuelo::MasterKey;
use senuelo_postgres::postgres::{config::Host, Config, NoTls};
use senuelo_postgres::{init, insert, resolve};
use std::{
    env::{self, consts},
    hint::black_box,
    net::IpAddr,
    time::Instant,
};

fn main() {
    let Ok(url) = env::var("SENUELO_POSTGRES_URL") else {
        eprintln!("Skipping PostgreSQL benchmark. Set SENUELO_POSTGRES_URL to a disposable local database.");
        return;
    };
    let config: Config = url.parse().unwrap();
    let [Host::Tcp(host)] = config.get_hosts() else {
        panic!("specify one loopback IP address");
    };
    assert!(host.parse::<IpAddr>().unwrap().is_loopback());
    assert!(config.get_hostaddrs().is_empty());
    let mut db = config.connect(NoTls).unwrap();
    let version: String = db.query_one("SHOW server_version", &[]).unwrap().get(0);
    db.batch_execute("SET search_path = pg_temp").unwrap();
    init(&mut db).unwrap();
    let temporary: bool = db.query_one(
        "SELECT relpersistence = 't' FROM pg_class WHERE oid = 'pg_temp.senuelo_records'::regclass",
        &[]).unwrap().get(0);
    assert!(temporary);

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
        insert(&mut db, &sealed).unwrap();
        rows.push((context, sealed.code));
    }
    db.batch_execute("ANALYZE pg_temp.senuelo_records").unwrap();
    for (context, code) in &rows {
        assert_eq!(
            resolve(&mut db, &key, context.as_bytes(), code).unwrap(),
            value
        );
    }

    let mut passes = [0u128; 20];
    for elapsed in &mut passes {
        let start = Instant::now();
        for (context, code) in &rows {
            black_box(resolve(&mut db, &key, context.as_bytes(), code).unwrap());
        }
        *elapsed = start.elapsed().as_nanos();
    }
    passes.sort_unstable();
    let median_ns = (passes[9] + passes[10]) as f64 / (2 * rows.len()) as f64;
    println!("PostgreSQL {version} loopback TEMP on {} {} | 1000 rows, 1 warm-up, 20 passes | median {median_ns:.1} ns/resolve",
        consts::OS, consts::ARCH);
}
