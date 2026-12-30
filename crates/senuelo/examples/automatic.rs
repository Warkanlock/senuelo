use senuelo::{v2::DecoyProfile, Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let field = b"shop/15/phone";
    let phone = b"+12025550142";
    let sealed = key.seal_auto_v2(field, phone, DecoyProfile::Phone, 3)?;
    assert_eq!(key.open_v2(field, &sealed.code, &sealed.record)?, phone);
    println!("Recovered one phone number with three generated decoys.");
    Ok(())
}
