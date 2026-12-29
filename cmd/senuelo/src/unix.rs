use senuelo::{v2, Error, MasterKey, MAX_VALUE_LEN, TOKEN_LEN};
use std::{
    env,
    ffi::OsStr,
    fs::{DirBuilder, File, OpenOptions},
    io::{self, Read, Write},
    os::unix::fs::{DirBuilderExt, OpenOptionsExt, PermissionsExt},
    path::Path,
};
use subtle::ConstantTimeEq;
use zeroize::Zeroizing;

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

const USAGE: &str = "Usage:
  senuelo demo
  senuelo keygen KEYFILE
  senuelo seal KEYFILE CONTEXT DIR DECOY1 DECOY2 DECOY3 < VALUE
  senuelo seal-v2 KEYFILE CONTEXT DIR DECOY [DECOY ...] < VALUE
  senuelo open KEYFILE CONTEXT DIR

Options:
  -V, --version  Print the CLI version
  -h, --help     Show this help

Run 'senuelo demo' to seal and open a sample token in memory without writing files.
Use 'seal' for v1 (three decoy files) or 'seal-v2' for v2 (1 to 255 files).
'open' reads either format. The v2 decoy count is public.
Use synthetic fields only. DIR links the code word to the encrypted record.";

pub fn run() -> Result<()> {
    let args: Vec<_> = env::args_os().skip(1).collect();
    match args.as_slice() {
        [cmd] if cmd == "--help" || cmd == "-h" => writeln!(io::stdout().lock(), "{USAGE}")?,
        [cmd] if cmd == "--version" || cmd == "-V" => {
            writeln!(io::stdout().lock(), "senuelo {}", env!("CARGO_PKG_VERSION"))?;
        }
        [cmd] if cmd == "demo" => demo()?,
        [cmd, key] if cmd == "keygen" => {
            let mut bytes = Zeroizing::new([0; 32]);
            getrandom::fill(bytes.as_mut()).map_err(|_| Error)?;
            create(key, bytes.as_ref())?;
        }
        [cmd, key, context, dir, a, b, c] if cmd == "seal" => {
            let key = load_key(key)?;
            let context = context.to_str().ok_or(Error)?;
            let (a, b, c) = (
                candidate(File::open(a)?)?,
                candidate(File::open(b)?)?,
                candidate(File::open(c)?)?,
            );
            let value = candidate(io::stdin().lock())?;
            let field = key.seal(context.as_bytes(), &value, [&a, &b, &c])?;
            store(dir, &field.code, &field.token, &field.record)?;
        }
        [cmd, key, context, dir, paths @ ..] if cmd == "seal-v2" => {
            v2::record_len(paths.len())?;
            let key = load_key(key)?;
            let context = context.to_str().ok_or(Error)?;
            let files = paths
                .iter()
                .map(|path| candidate(File::open(path)?))
                .collect::<Result<Vec<_>>>()?;
            let decoys: Vec<&[u8]> = files.iter().map(|bytes| bytes.as_slice()).collect();
            let value = candidate(io::stdin().lock())?;
            let field = key.seal_v2(context.as_bytes(), &value, &decoys)?;
            store(dir, &field.code, &field.token, &field.record)?;
        }
        [cmd, key, context, dir] if cmd == "open" => {
            let key = load_key(key)?;
            let dir = Path::new(dir);
            let code = fixed(File::open(dir.join("code"))?)?;
            let token = fixed::<TOKEN_LEN>(File::open(dir.join("token"))?)?;
            let context = context.to_str().ok_or(Error)?.as_bytes();
            let mut record = Vec::new();
            File::open(dir.join("record"))?
                .take((v2::MAX_RECORD_LEN + 1) as u64)
                .read_to_end(&mut record)?;
            let check = |expected: &[u8; TOKEN_LEN]| {
                bool::from(expected.ct_eq(token.as_ref()))
                    .then_some(())
                    .ok_or(Error)
            };
            let value = Zeroizing::new(match record.get(..4) {
                Some(b"SNL\x01") => key.resolve_with(context, &code, |expected| {
                    check(expected)?;
                    record.try_into().map_err(|_| Error)
                })?,
                Some(b"SNL\x02") => key.resolve_with_v2(context, &code, |expected| {
                    check(expected)?;
                    Ok(record)
                })?,
                _ => return Err(Error.into()),
            });
            let mut out = io::stdout().lock();
            out.write_all(&value)?;
            out.flush()?;
        }
        _ => {
            eprintln!("{USAGE}");
            return Err(Error.into());
        }
    }
    Ok(())
}

fn store(dir: &OsStr, code: &[u8], token: &[u8], record: &[u8]) -> io::Result<()> {
    let dir = Path::new(dir);
    DirBuilder::new().mode(0o700).create(dir)?;
    create(dir.join("code"), code)?;
    create(dir.join("token"), token)?;
    create(dir.join("record"), record)
}

fn demo() -> Result<()> {
    let key = MasterKey::generate()?;
    let context = b"demo/deploy/token";
    let token = b"demo_8142";
    let sealed = key.seal(context, token, [b"demo_9583", b"demo_2751", b"demo_6308"])?;
    let value = key.open(context, &sealed.code, &sealed.record)?;
    if value != token {
        return Err(Error.into());
    }
    let mut out = io::stdout().lock();
    out.write_all(&value)?;
    out.write_all(b"\n")?;
    out.flush()?;
    Ok(())
}

fn create(path: impl AsRef<Path>, data: &[u8]) -> io::Result<()> {
    let mut file = OpenOptions::new()
        .create_new(true)
        .write(true)
        .mode(0o600)
        .open(path)?;
    file.write_all(data)?;
    file.sync_all()
}

fn load_key(path: &OsStr) -> Result<MasterKey> {
    let file = File::open(path)?;
    let meta = file.metadata()?;
    if !meta.is_file() || meta.permissions().mode() & 0o077 != 0 {
        return Err(Error.into());
    }
    Ok(MasterKey::new(*fixed(file)?))
}

fn fixed<const N: usize>(mut file: File) -> Result<Zeroizing<[u8; N]>> {
    let mut bytes = Zeroizing::new([0; N]);
    file.read_exact(bytes.as_mut())?;
    if file.read(&mut [0])? != 0 {
        return Err(Error.into());
    }
    Ok(bytes)
}

fn candidate(input: impl Read) -> Result<Zeroizing<Vec<u8>>> {
    let mut bytes = Zeroizing::new(Vec::with_capacity(MAX_VALUE_LEN + 1));
    input
        .take((MAX_VALUE_LEN + 1) as u64)
        .read_to_end(&mut bytes)?;
    if bytes.len() > MAX_VALUE_LEN {
        return Err(Error.into());
    }
    Ok(bytes)
}
