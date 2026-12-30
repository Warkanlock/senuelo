"""Run the wiki database examples and check the implementation guide SQL."""

import argparse
import json
import re
import shutil
import subprocess
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def example(page, heading, language="rust"):
    source = (ROOT / "docs" / "wiki" / page).read_text(encoding="utf-8")
    section = source.partition(f"\n## {heading}\n")[2].split("\n## ", 1)[0]
    blocks = re.findall(
        rf"^```{language}\n(.*?)^```$", section, re.MULTILINE | re.DOTALL
    )
    if len(blocks) != 1:
        raise SystemExit(f"Expected one {language} block under {heading} in {page}")
    return blocks[0]


# Exercise rotation on the actual in-memory database from the storage guide.
CHECK_ROTATION = """
    let next = MasterKey::generate()?;
    let current = |db: &Connection| db.query_one(
        "SELECT email_ref, epoch, (SELECT count(*) FROM senuelo_records_v2)
         FROM customers WHERE id = 42",
        [],
        |row| Ok((row.get::<_, [u8; CODE_LEN]>(0)?, row.get::<_, i64>(1)?, row.get::<_, i64>(2)?)),
    );

    // Fail the last write after the new record and reference have been stored.
    db.execute_batch(
        "CREATE TEMP TRIGGER fail_removal BEFORE DELETE ON senuelo_records_v2
         BEGIN SELECT RAISE(ABORT, 'simulated delete failure'); END;"
    )?;
    let decoys: [&[u8]; 3] = [b"a@example.org", b"b@example.org", b"c@example.org"];
    assert!(rotation::rotate_email(&mut db, &key, &next, decoys).is_err());
    assert_eq!(current(&db)?, (code, 1, 1));
    assert_eq!(v2::resolve(&db, &key, context, &code)?, email);

    db.execute_batch("DROP TRIGGER fail_removal")?;
    let fresh = [b"d@example.org".as_slice(), b"e@example.org", b"f@example.org"];
    rotation::rotate_email(&mut db, &key, &next, fresh)?;
    let (new_code, epoch, records) = current(&db)?;
    assert_eq!((epoch, records), (2, 1));
    assert_ne!(new_code, code);
    assert_eq!(v2::resolve(&db, &next, context, &new_code)?, email);
    assert!(v2::resolve(&db, &key, context, &code).is_err());
"""


def sqlite_examples(src):
    storage = example("Storage.md", "SQLite")
    rotation = example("Key-management.md", "Rotate one field")
    setup, success, tail = storage.rpartition("    Ok(())")
    if not success:
        raise SystemExit("Expected a final Ok(()) in the SQLite example")
    (src / "rotation.rs").write_text(rotation, encoding="utf-8")
    return storage, "mod rotation;\n" + setup + CHECK_ROTATION + success + tail


CHECK_POSTGRES = """
mod local;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let url = std::env::var("SENUELO_POSTGRES_URL")
        .map_err(|_| "Set SENUELO_POSTGRES_URL to a disposable local PostgreSQL database")?;
    let mut db = local::config(&url)?.connect(senuelo_postgres::postgres::NoTls)?;
    // Run both unqualified CREATE statements in this session's temporary schema.
    db.batch_execute("SET search_path = pg_temp")?;
    db.batch_execute(include_str!("customers.sql"))?;
    senuelo_postgres::v2::init(&mut db)?;

    let key = MasterKey::generate()?;
    let email = b"billing@example.org";
    let decoys: [&[u8]; 3] = [b"a@example.org", b"b@example.org", b"c@example.org"];
    assert_eq!(store_and_read(&mut db, &key, email, decoys)?, email);
    assert!(store_and_read(&mut db, &key, email, decoys).is_err());
    let row = db.query_one(
        "SELECT epoch, (SELECT count(*) FROM pg_temp.senuelo_records_v2)
         FROM pg_temp.customers WHERE id = 42",
        &[],
    )?;
    assert_eq!((row.get::<_, i32>(0), row.get::<_, i64>(1)), (1, 1));
    Ok(())
}
"""


def postgres_examples(src):
    migration = example("Storage.md", "PostgreSQL", "sql")
    (src / "customers.sql").write_text(migration, encoding="utf-8")
    shutil.copyfile(ROOT / "crates/senuelo-postgres/support/local.rs", src / "local.rs")
    return (example("Storage.md", "PostgreSQL") + CHECK_POSTGRES,)


def guide_sql(src, postgres):
    """Prepare the published statements against a fresh, isolated schema."""
    guide = (ROOT / "docs/implementation-guide.md").read_text(encoding="utf-8")
    sqlite, pg, write, contact, record, rotate, delete, separate = re.findall(
        r"^```sql\n(.*?)^```$", guide, re.MULTILINE | re.DOTALL
    )
    queries = f"{write}\n{contact}\n{record}\n{rotate}\n{delete}"
    if postgres:
        connection = """
        let url = std::env::var("SENUELO_POSTGRES_URL")?;
        let mut db = local::config(&url)?.connect(senuelo_postgres::postgres::NoTls)?;
        db.batch_execute("SET search_path = pg_temp")?;
        db.batch_execute(include_str!("schema.sql"))?;
        """
        count = "params().len()"
    else:
        connection = """
        let db = senuelo_sqlite::rusqlite::Connection::open_in_memory()?;
        db.execute_batch(include_str!("schema.sql"))?;
        """
        count = "parameter_count()"
        queries = re.sub(r"\$(\d+)", r"?\1", queries)
    (src / "schema.sql").write_text(pg if postgres else sqlite + "\n" + separate, encoding="utf-8")
    (src / "queries.sql").write_text(queries, encoding="utf-8")
    return ("mod local;\n" if postgres else "") + f"""
    fn main() -> Result<(), Box<dyn std::error::Error>> {{
        {connection}
        let mut counts = Vec::new();
        for sql in include_str!("queries.sql").split(';').map(str::trim) {{
            if !matches!(sql, "" | "BEGIN" | "COMMIT") {{
                counts.push(db.prepare(sql)?.{count});
            }}
        }}
        assert_eq!(counts, [2, 4, 2, 1, 2, 6, 1, 4, 1]);
        Ok(())
    }}
    """


def main():
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument(
        "--postgres",
        action="store_true",
        help="Use SENUELO_POSTGRES_URL instead of SQLite",
    )
    postgres = parser.parse_args().postgres
    adapter = "senuelo-postgres" if postgres else "senuelo-sqlite"
    with tempfile.TemporaryDirectory() as directory:
        project = Path(directory)
        manifest = project / "Cargo.toml"
        manifest.write_text(
            '[package]\nname = "wiki-examples"\nversion = "0.0.0"\nedition = "2021"\n'
            "[dependencies]\n"
            + ("" if postgres else 'zeroize = "1"\n')
            + "".join(
                f"{name} = {{ path = {json.dumps(str(ROOT / 'crates' / name))} }}\n"
                for name in ("senuelo", adapter)
            ),
            encoding="utf-8",
        )
        shutil.copyfile(ROOT / "Cargo.lock", project / "Cargo.lock")
        src = project / "src"
        src.mkdir()
        programs = postgres_examples(src) if postgres else sqlite_examples(src)
        command = ["cargo", "run", "--offline", "--quiet", "--manifest-path", manifest]
        for program in (*programs, guide_sql(src, postgres)):
            (src / "main.rs").write_text(program, encoding="utf-8")
            subprocess.run(command, cwd=ROOT, check=True)
    print("Prepared nine implementation guide queries and checked their parameter counts")
    if postgres:
        print("Verified PostgreSQL migration, read before commit and conflict rollback")
    else:
        print("Verified SQLite storage, rotation rollback and retry from the wiki")


if __name__ == "__main__":
    main()
