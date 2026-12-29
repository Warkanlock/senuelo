"""Run the published SQLite and key rotation examples after cargo fetch --locked."""

import json
from pathlib import Path
import re
import shutil
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]


def example(page, heading):
    source = (ROOT / "docs" / "wiki" / page).read_text(encoding="utf-8")
    section = source.partition(f"\n## {heading}\n")[2].split("\n## ", 1)[0]
    blocks = re.findall(r"^```rust\n(.*?)^```$", section, re.M | re.S)
    if len(blocks) != 1:
        raise SystemExit(f"Expected one Rust example under {heading} in {page}")
    return blocks[0]


# Exercise rotation on the actual in-memory database from the storage guide.
CHECK_ROTATION = """
    let next = MasterKey::generate()?;
    let current = |db: &Connection| db.query_one(
        "SELECT email_ref, epoch, (SELECT count(*) FROM senuelo_records)
         FROM customers WHERE id = 42",
        [],
        |row| Ok((row.get::<_, [u8; CODE_LEN]>(0)?, row.get::<_, i64>(1)?, row.get::<_, i64>(2)?)),
    );

    // Fail the last write after the new record and reference have been stored.
    db.execute_batch(
        "CREATE TEMP TRIGGER fail_removal BEFORE DELETE ON senuelo_records
         BEGIN SELECT RAISE(ABORT, 'simulated delete failure'); END;"
    )?;
    let decoys: [&[u8]; 3] = [b"a@example.org", b"b@example.org", b"c@example.org"];
    assert!(rotation::rotate_email(&mut db, &key, &next, decoys).is_err());
    assert_eq!(current(&db)?, (code, 1, 1));
    assert_eq!(resolve(&db, &key, context, &code)?, email);

    db.execute_batch("DROP TRIGGER fail_removal")?;
    let fresh = [b"d@example.org".as_slice(), b"e@example.org", b"f@example.org"];
    rotation::rotate_email(&mut db, &key, &next, fresh)?;
    let (new_code, epoch, records) = current(&db)?;
    assert_eq!((epoch, records), (2, 1));
    assert_ne!(new_code, code);
    assert_eq!(resolve(&db, &next, context, &new_code)?, email);
    assert!(resolve(&db, &key, context, &code).is_err());
"""


def main():
    storage = example("Storage.md", "SQLite")
    rotation = example("Key-management.md", "Rotate one field")
    setup, success, tail = storage.rpartition("    Ok(())")
    if not success:
        raise SystemExit("Expected a final Ok(()) in the SQLite example")
    with tempfile.TemporaryDirectory() as directory:
        project = Path(directory)
        manifest = project / "Cargo.toml"
        manifest.write_text(
            '[package]\nname = "wiki-examples"\nversion = "0.0.0"\nedition = "2021"\n'
            '[dependencies]\nzeroize = "1"\n'
            + "".join(
                f'{name} = {{ path = {json.dumps(str(ROOT / "crates" / name))} }}\n'
                for name in ("senuelo", "senuelo-sqlite")
            ),
            encoding="utf-8",
        )
        shutil.copyfile(ROOT / "Cargo.lock", project / "Cargo.lock")
        src = project / "src"
        src.mkdir()
        (src / "rotation.rs").write_text(rotation, encoding="utf-8")
        command = ["cargo", "run", "--offline", "--quiet", "--manifest-path", manifest]
        for program in (storage, "mod rotation;\n" + setup + CHECK_ROTATION + success + tail):
            (src / "main.rs").write_text(program, encoding="utf-8")
            subprocess.run(command, cwd=ROOT, check=True)
    print("Verified SQLite storage, rotation rollback and retry from the wiki")


if __name__ == "__main__":
    main()
