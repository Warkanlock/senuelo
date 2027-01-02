#![cfg(unix)]

use std::{
    fs,
    os::unix::fs::PermissionsExt,
    process::{Command, Output},
};
use tempfile::{tempdir, TempDir};

const SCOPE: &str = "north/epoch/7";
const MANIFEST: &str = "set/manifest";
const BACKUP: &[&str] = &["backup", "master", SCOPE, "2", "set", "a", "b", "c"];
const FIRST: &[&str] = &["release", "a", SCOPE, MANIFEST, "1", "set/holder-1", "one"];
const THIRD: &[&str] = &[
    "release",
    "c",
    SCOPE,
    MANIFEST,
    "3",
    "set/holder-3",
    "three",
];
const RESTORE: &[&str] = &["restore", SCOPE, MANIFEST, "three", "one", "recovered"];

fn run(dir: &TempDir, args: &[&str]) -> Output {
    let mut command = Command::new(env!("CARGO_BIN_EXE_senuelo"));
    if matches!(args[0], "seal" | "seal-v2") {
        command.stdin(fs::File::open(dir.path().join("value")).unwrap());
    }
    command.current_dir(dir).args(args).output().unwrap()
}

fn success(dir: &TempDir, args: &[&str]) {
    let output = run(dir, args);
    assert!(output.status.success(), "{args:?}");
    assert!(output.stdout.is_empty());
    assert!(output.stderr.is_empty());
}

fn failure(dir: &TempDir, args: &[&str]) {
    let output = run(dir, args);
    assert!(!output.status.success(), "{args:?}");
    assert!(output.stdout.is_empty());
    assert_eq!(output.stderr, b"senuelo: field operation failed\n");
}

fn setup() -> TempDir {
    let dir = tempdir().unwrap();
    for key in ["master", "a", "b", "c"] {
        success(&dir, &["keygen", key]);
    }
    success(&dir, BACKUP);
    dir
}

#[test]
fn two_holders_restore_access_to_both_field_versions() {
    let dir = setup();
    let path = |name: &str| dir.path().join(name);
    let value = b"billing@example.org";
    fs::write(path("value"), value).unwrap();
    for name in ["x", "y", "z"] {
        fs::write(path(name), name).unwrap();
    }
    success(&dir, &["seal", "master", "field", "v1", "x", "y", "z"]);
    success(&dir, &["seal-v2", "master", "field", "v2", "x"]);
    for name in ["master", "b", "set/holder-2", "value"] {
        fs::remove_file(path(name)).unwrap();
    }
    success(&dir, FIRST);
    success(&dir, THIRD);
    for name in ["a", "c"] {
        fs::remove_file(path(name)).unwrap();
    }
    success(&dir, RESTORE);
    for version in ["v1", "v2"] {
        let opened = run(&dir, &["open", "recovered", "field", version]);
        assert!(opened.status.success());
        assert_eq!(opened.stdout, value);
    }
    for name in [
        "set",
        MANIFEST,
        "set/holder-1",
        "set/holder-3",
        "one",
        "three",
        "recovered",
    ] {
        let metadata = fs::metadata(path(name)).unwrap();
        assert_eq!(metadata.permissions().mode() & 0o077, 0, "{name}");
    }
}

#[test]
fn recovery_refuses_overwrites_and_nonprivate_inputs() {
    let dir = setup();
    let path = |name: &str| dir.path().join(name);
    let expose = |name| fs::set_permissions(path(name), fs::Permissions::from_mode(0o644)).unwrap();
    failure(&dir, BACKUP);
    success(&dir, FIRST);
    failure(&dir, FIRST);
    expose("c");
    failure(&dir, THIRD);
    assert!(!path("three").exists());
    fs::set_permissions(path("c"), fs::Permissions::from_mode(0o600)).unwrap();
    success(&dir, THIRD);
    fs::write(path("recovered"), b"keep").unwrap();
    failure(&dir, RESTORE);
    assert_eq!(fs::read(path("recovered")).unwrap(), b"keep");
    fs::remove_file(path("recovered")).unwrap();
    expose("one");
    failure(&dir, RESTORE);
    assert!(!path("recovered").exists());
}

#[test]
fn malformed_and_duplicate_inputs_leave_no_secret_output() {
    let dir = setup();
    let path = |name: &str| dir.path().join(name);
    let package = path("set/holder-1");
    let bytes = fs::read(&package).unwrap();
    fs::write(&package, [&bytes[..], b"x"].concat()).unwrap();
    failure(&dir, FIRST);
    assert!(!path("one").exists());
    fs::write(&package, bytes).unwrap();
    success(&dir, FIRST);
    success(&dir, THIRD);
    let missing = run(&dir, &["restore", SCOPE, MANIFEST, "one", "recovered"]);
    assert_eq!(missing.status.code(), Some(2));
    assert!(missing.stdout.is_empty());
    failure(
        &dir,
        &["restore", SCOPE, MANIFEST, "one", "one", "recovered"],
    );
    failure(
        &dir,
        &[
            "restore",
            "north/epoch/8",
            MANIFEST,
            "one",
            "three",
            "recovered",
        ],
    );
    let mut share = fs::read(path("three")).unwrap();
    share.pop();
    fs::write(path("three"), share).unwrap();
    failure(&dir, RESTORE);
    assert!(!path("recovered").exists());
}
