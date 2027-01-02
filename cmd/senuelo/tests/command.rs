#![cfg(unix)]

use senuelo::{v2, MasterKey, MAX_VALUE_LEN, RECORD_LEN};
use std::{
    fs,
    io::Write,
    os::unix::fs::{symlink, PermissionsExt},
    process::{Command, Output, Stdio},
};
use tempfile::{tempdir, TempDir};

const KEYGEN: &[&str] = &["keygen", "key"];
const SPAWN: &[&str] = &["spawn", "key", "booking/42/seat", "field"];
const SEAL: &[&str] = &[
    "seal",
    "key",
    "booking/42/seat",
    "field",
    "one",
    "two",
    "three",
];
const OPEN: &[&str] = &["open", "key", "booking/42/seat", "field"];

fn seal_v2(count: usize) -> Vec<&'static str> {
    let mut args = vec!["seal-v2", "key", "booking/42/seat", "field"];
    args.resize(args.len() + count, "one");
    args
}

fn run(dir: &TempDir, args: &[&str], input: &[u8]) -> Output {
    let mut child = Command::new(env!("CARGO_BIN_EXE_senuelo"))
        .args(args)
        .current_dir(dir)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .unwrap();
    let written = child.stdin.take().unwrap().write_all(input);
    let output = child.wait_with_output().unwrap();
    // Invalid arguments or files can close stdin early. The caller checks the exit code.
    if let Err(error) = written {
        assert_eq!(error.kind(), std::io::ErrorKind::BrokenPipe);
        assert!(!output.status.success());
    }
    output
}

fn accepted(output: Output) -> Vec<u8> {
    assert!(output.status.success(), "{output:?}");
    assert!(output.stderr.is_empty());
    output.stdout
}

fn rejected(output: Output) {
    assert_eq!(output.status.code(), Some(1));
    assert!(output.stdout.is_empty());
    assert_eq!(output.stderr, b"senuelo: field operation failed\n");
}

fn misused(output: Output, message: &str) {
    assert_eq!(output.status.code(), Some(2));
    assert!(output.stdout.is_empty());
    assert_eq!(String::from_utf8(output.stderr).unwrap(), message);
}

fn setup() -> TempDir {
    let dir = tempdir().unwrap();
    for (name, decoy) in [("one", "C4"), ("two", "A2"), ("three", "D5")] {
        fs::write(dir.path().join(name), decoy).unwrap();
    }
    assert!(accepted(run(&dir, KEYGEN, b"")).is_empty());
    dir
}

#[test]
fn version_and_help_describe_the_installed_command() {
    let dir = tempdir().unwrap();
    let version = concat!("senuelo ", env!("CARGO_PKG_VERSION"), "\n");
    for flag in ["--version", "-V"] {
        assert_eq!(accepted(run(&dir, &[flag], b"")), version.as_bytes());
    }
    let help = String::from_utf8(accepted(run(&dir, &["--help"], b""))).unwrap();
    assert!(help.contains("senuelo demo"));
    assert!(help.contains("senuelo spawn KEYFILE CONTEXT DIR [COUNT [PROFILE]] < VALUE"));
    assert!(help.contains("seal-v2"));
    assert!(help.contains("--version"));
}

#[test]
fn spawn_writes_only_a_v2_field_and_open_returns_the_original_bytes() {
    for (options, count) in [
        (&[][..], 3),
        (&["1"], 1),
        (&["2", "opaque"], 2),
        (&["4", "email"], 4),
        (&["255", "phone"], v2::MAX_DECOYS),
    ] {
        let dir = tempdir().unwrap();
        accepted(run(&dir, KEYGEN, b""));
        let value = [0, 255, b'\n'];
        assert!(accepted(run(&dir, &[SPAWN, options].concat(), &value)).is_empty());
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 2);
        let field = dir.path().join("field");
        assert_eq!(fs::read_dir(&field).unwrap().count(), 3);
        let record = fs::read(field.join("record")).unwrap();
        assert_eq!(v2::decoy_count(&record).unwrap(), count);
        assert_eq!(accepted(run(&dir, OPEN, b"")), value);
    }
}

#[test]
fn spawn_rejects_invalid_options_and_inputs_before_creating_files() {
    let dir = setup();
    for options in [
        &[""][..],
        &["0"],
        &["256"],
        &["-1"],
        &["+3"],
        &["3.0"],
        &[" 3"],
        &["email"],
        &["3", ""],
        &["3", "Email"],
        &["3", "unknown"],
        &["3", "phone", "extra"],
    ] {
        let output = run(&dir, &[SPAWN, options].concat(), b"B3");
        assert_eq!(output.status.code(), Some(2), "{options:?}");
        assert!(output.stdout.is_empty());
    }
    rejected(run(&dir, &["spawn", "key", "", "field"], b"B3"));
    rejected(run(&dir, SPAWN, &[0; MAX_VALUE_LEN + 1]));
    assert!(!dir.path().join("field").exists());
}

#[test]
fn v2_is_opt_in_even_with_three_decoys_and_interoperates_with_rust() {
    for count in [1, 3, v2::MAX_DECOYS] {
        let dir = setup();
        let read = |path: &str| fs::read(dir.path().join(path)).unwrap();
        let value = [0, 255, b'\n'];
        assert!(accepted(run(&dir, &seal_v2(count), &value)).is_empty());
        let key = MasterKey::new(read("key").try_into().unwrap());
        let code = read("field/code").try_into().unwrap();
        let context = OPEN[2].as_bytes();
        let record = read("field/record");
        assert_eq!(v2::decoy_count(&record).unwrap(), count);
        assert_eq!(
            key.lookup_v2(context, &code).unwrap().as_slice(),
            read("field/token")
        );
        assert_eq!(key.open_v2(context, &code, &record).unwrap(), value);
        assert_eq!(accepted(run(&dir, OPEN, b"")), value);
        if count == v2::MAX_DECOYS {
            fs::write(
                dir.path().join("field/record"),
                [&record[..], b"x"].concat(),
            )
            .unwrap();
            rejected(run(&dir, OPEN, b""));
            fs::write(dir.path().join("field/record"), &record).unwrap();
        }
        fs::write(
            dir.path().join("field/token"),
            key.lookup(context, &code).unwrap(),
        )
        .unwrap();
        rejected(run(&dir, OPEN, b""));
    }
}

#[test]
fn v2_validates_all_inputs_before_creating_the_directory() {
    let dir = setup();
    for count in [0, v2::MAX_DECOYS + 1] {
        misused(
            run(&dir, &seal_v2(count), b""),
            "senuelo: supply 1 to 255 decoy files\n\
             Usage: senuelo seal-v2 KEYFILE CONTEXT DIR DECOY [DECOY ...] < VALUE\n",
        );
    }
    let too_long = [0; MAX_VALUE_LEN + 1];
    rejected(run(&dir, &seal_v2(1), &too_long));
    fs::write(dir.path().join("two"), too_long).unwrap();
    let mut args = seal_v2(4);
    args.push("two");
    rejected(run(&dir, &args, b"B3"));
    assert!(!dir.path().join("field").exists());
}

#[test]
fn v2_open_rejects_unknown_prefix_trailing_bytes_and_mismatched_count() {
    let dir = setup();
    accepted(run(&dir, &seal_v2(2), b"B3"));
    let path = dir.path().join("field/record");
    let record = fs::read(&path).unwrap();
    for (offset, byte) in [(3, 1), (3, 3), (4, 0), (4, 1)] {
        let mut invalid = record.clone();
        invalid[offset] = byte;
        fs::write(&path, invalid).unwrap();
        rejected(run(&dir, OPEN, b""));
    }
    for invalid in [
        &record[..3],
        &record[..record.len() - 1],
        &[&record[..], b"x"].concat(),
    ] {
        fs::write(&path, invalid).unwrap();
        rejected(run(&dir, OPEN, b""));
    }
}

#[test]
fn demo_round_trips_a_fixed_sample_without_files() {
    let dir = tempdir().unwrap();
    assert_eq!(accepted(run(&dir, &["demo"], b"")), b"demo_8142\n");
    let invalid = run(&dir, &["demo", "unexpected-value"], b"");
    assert!(!invalid.status.success());
    assert!(invalid.stdout.is_empty());
    assert!(!String::from_utf8_lossy(&invalid.stderr).contains("unexpected-value"));
    assert!(fs::read_dir(dir.path()).unwrap().next().is_none());
}

#[test]
fn usage_errors_name_the_problem_without_repeating_the_input() {
    let dir = tempdir().unwrap();
    let spawn = "Usage: senuelo spawn KEYFILE CONTEXT DIR [COUNT [PROFILE]] < VALUE\n";
    for (args, problem, form) in [
        (
            &["--secret-9421"][..],
            "unknown command or option",
            "Run 'senuelo --help' to list the commands.\n",
        ),
        (
            &["open", "secret-9421"],
            "wrong number of arguments",
            "Usage: senuelo open KEYFILE CONTEXT DIR\n",
        ),
        (
            &["restore", "secret-9421"],
            "wrong number of arguments",
            "Usage: senuelo restore SCOPE MANIFEST RELEASE1 RELEASE2 KEYFILE\n",
        ),
        (&SPAWN[..3], "wrong number of arguments", spawn),
        (
            &["spawn", "key", "field", "out", "secret-9421"],
            "COUNT must be a number from 1 to 255",
            spawn,
        ),
        (
            &["spawn", "key", "field", "out", "3", "secret-9421"],
            "PROFILE must be opaque, email or phone",
            spawn,
        ),
    ] {
        misused(run(&dir, args, b""), &format!("senuelo: {problem}\n{form}"));
    }
    let output = run(&dir, &[], b"");
    assert_eq!(output.status.code(), Some(2));
    assert!(output.stderr.ends_with(b"\nsenuelo: choose a command\n"));
    assert!(fs::read_dir(dir.path()).unwrap().next().is_none());
}

#[test]
fn raw_files_interoperate_with_the_rust_api() {
    let dir = setup();
    let read = |path: &str| fs::read(dir.path().join(path)).unwrap();
    let value = [0, 255, b'\n'];
    assert!(accepted(run(&dir, SEAL, &value)).is_empty());
    for path in ["key", "field", "field/code", "field/token", "field/record"] {
        let permissions = fs::metadata(dir.path().join(path)).unwrap().permissions();
        assert_eq!(permissions.mode() & 0o077, 0);
    }
    let key = MasterKey::new(read("key").try_into().unwrap());
    let code = read("field/code").try_into().unwrap();
    let context = OPEN[2].as_bytes();
    assert_eq!(
        key.lookup(context, &code).unwrap().as_slice(),
        read("field/token")
    );
    let record = read("field/record");
    assert_eq!(record.len(), RECORD_LEN);
    assert_eq!(key.open(context, &code, &record).unwrap(), value);
    assert_eq!(accepted(run(&dir, OPEN, b"")), value);
}

#[test]
fn existing_paths_and_links_are_never_replaced() {
    let dir = setup();
    accepted(run(&dir, SEAL, b"B3"));
    rejected(run(&dir, KEYGEN, b""));
    rejected(run(&dir, SEAL, b"A4"));
    symlink("key", dir.path().join("other")).unwrap();
    rejected(run(&dir, &["keygen", "other"], b""));
    assert_eq!(accepted(run(&dir, OPEN, b"")), b"B3");
}

#[test]
fn field_boundaries_are_inclusive() {
    for value in [vec![], vec![0x80; MAX_VALUE_LEN]] {
        let dir = setup();
        accepted(run(&dir, SEAL, &value));
        assert_eq!(accepted(run(&dir, OPEN, b"")), value);
    }
    let dir = setup();
    let too_long = [0; MAX_VALUE_LEN + 1];
    rejected(run(&dir, SEAL, &too_long));
    fs::write(dir.path().join("three"), too_long).unwrap();
    rejected(run(&dir, SEAL, b"B3"));
    assert!(!dir.path().join("field").exists());
}

#[test]
fn invalid_inputs_release_nothing() {
    let dir = setup();
    accepted(run(&dir, SEAL, b"B3"));
    rejected(run(&dir, &["open", "key", "booking/7/seat", "field"], b""));
    for name in ["field/record", "field/token", "field/code", "key"] {
        let path = dir.path().join(name);
        let original = fs::read(&path).unwrap();
        let mut changed = original.clone();
        *changed.last_mut().unwrap() ^= 1;
        for invalid in [
            &changed[..],
            &original[1..],
            &[&original[..], b"x"].concat(),
        ] {
            fs::write(&path, invalid).unwrap();
            rejected(run(&dir, OPEN, b""));
        }
        fs::write(&path, original).unwrap();
    }
    fs::set_permissions(dir.path().join("key"), fs::Permissions::from_mode(0o644)).unwrap();
    rejected(run(&dir, OPEN, b""));
}
