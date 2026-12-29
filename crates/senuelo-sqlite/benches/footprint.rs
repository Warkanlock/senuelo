//! Compare fresh, dedicated databases. No application tables or migrations.
use senuelo::{MasterKey, Sealed};
use senuelo_sqlite::{init, insert, rusqlite::Connection};

fn measure(rows: &[Sealed], page_size: u32) -> u64 {
    let directory = tempfile::tempdir().unwrap();
    let path = directory.path().join("records.db");
    let mut db = Connection::open(&path).unwrap();
    db.pragma_update(None, "page_size", page_size).unwrap();
    init(&db).unwrap();
    let tx = db.transaction().unwrap();
    for field in rows {
        insert(&tx, field).unwrap();
    }
    tx.commit().unwrap();
    let actual: u32 = db
        .pragma_query_value(None, "page_size", |row| row.get(0))
        .unwrap();
    assert_eq!(actual, page_size);
    let count: u32 = db
        .query_row("SELECT count(*) FROM senuelo_records", [], |row| row.get(0))
        .unwrap();
    assert_eq!(count as usize, rows.len());
    let pages: u32 = db
        .pragma_query_value(None, "page_count", |row| row.get(0))
        .unwrap();
    drop(db);
    let size = path.metadata().unwrap().len();
    assert_eq!(size, u64::from(pages) * u64::from(page_size));
    size
}

fn main() {
    println!("run,rows,page_size,db_bytes");
    for run in 1..=5 {
        let key = MasterKey::generate().unwrap();
        let rows: Vec<_> = (0..4000)
            .map(|id| {
                key.seal(
                    format!("sample/{id}/seat").as_bytes(),
                    b"A2",
                    [b"B3", b"C4", b"D5"],
                )
                .unwrap()
            })
            .collect();
        for count in [1000, 4000] {
            for page_size in [4096, 8192] {
                let bytes = measure(&rows[..count], page_size);
                println!("{run},{count},{page_size},{bytes}");
            }
        }
    }
}
