use senuelo::{Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let field = b"orders/84/pickup";
    let sealed = key.seal_v2(field, b"503176", &[b"941086", b"172506"])?;
    let value = key.open_any(field, &sealed.code, &sealed.record)?;
    assert_eq!(value, b"503176");
    Ok(())
}
