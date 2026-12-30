use super::{create, fixed, private_bytes, Result};
use senuelo::Error;
use senuelo_recovery::{encode_package, Manifest, MANIFEST_LEN, RELEASE_LEN};
use std::{
    ffi::OsStr,
    fs::{self, DirBuilder, File},
    io::Read,
    os::unix::fs::DirBuilderExt,
    path::Path,
};

pub(super) fn backup(
    key: &OsStr,
    scope: &OsStr,
    count: &OsStr,
    dir: &OsStr,
    keys: [&OsStr; 3],
) -> Result<()> {
    let key = private_bytes(key)?;
    let a = private_bytes(keys[0])?;
    let b = private_bytes(keys[1])?;
    let c = private_bytes(keys[2])?;
    let backup = senuelo_recovery::backup(
        &key,
        text(scope)?.as_bytes(),
        text(count)?.parse()?,
        [&a, &b, &c],
    )?;
    let dir = Path::new(dir);
    DirBuilder::new().mode(0o700).create(dir)?;
    for (holder, package) in (1..).zip(&backup.packages) {
        create(
            dir.join(format!("holder-{holder}")),
            &encode_package(package),
        )?;
    }
    publish(&dir.join("manifest"), backup.manifest.as_bytes())
}

pub(super) fn release(
    key: &OsStr,
    scope: &OsStr,
    manifest: &OsStr,
    holder: &OsStr,
    package: &OsStr,
    out: &OsStr,
) -> Result<()> {
    let manifest = read_manifest(manifest)?;
    let key = private_bytes(key)?;
    let mut bytes = Vec::new();
    File::open(package)?
        .take((manifest.package_len() + 1) as u64)
        .read_to_end(&mut bytes)?;
    let share = senuelo_recovery::release(
        &manifest,
        text(scope)?.as_bytes(),
        text(holder)?.parse()?,
        &key,
        &bytes,
    )?;
    publish(Path::new(out), share.as_ref())
}

pub(super) fn restore(
    scope: &OsStr,
    manifest: &OsStr,
    a: &OsStr,
    b: &OsStr,
    out: &OsStr,
) -> Result<()> {
    let first = private_bytes::<RELEASE_LEN>(a)?;
    let second = private_bytes::<RELEASE_LEN>(b)?;
    let key = senuelo_recovery::restore(
        &read_manifest(manifest)?,
        text(scope)?.as_bytes(),
        [first.as_ref(), second.as_ref()],
    )?;
    publish(Path::new(out), key.as_ref())
}

fn read_manifest(path: &OsStr) -> Result<Manifest> {
    let bytes = fixed::<MANIFEST_LEN>(File::open(path)?)?;
    Ok(Manifest::parse(bytes.as_ref())?)
}

fn text(arg: &OsStr) -> Result<&str> {
    arg.to_str().ok_or_else(|| Error.into())
}

// Link only a fully written file. Unlike rename, link refuses an existing target.
fn publish(path: &Path, bytes: &[u8]) -> Result<()> {
    let nonce = getrandom::u64().map_err(|_| Error)?;
    let staged = path.with_file_name(format!(".senuelo-{nonce:016x}"));
    create(&staged, bytes)?;
    let linked = fs::hard_link(&staged, path);
    if fs::remove_file(staged).is_err() && linked.is_ok() {
        eprintln!("senuelo: remove the private staging file from the output directory");
    }
    Ok(linked?)
}
