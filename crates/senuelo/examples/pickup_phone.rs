use senuelo::MasterKey;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let key = MasterKey::generate()?;
    let field = b"tenant/7/order/84/pickup-phone";
    let decoys: [&[u8]; 3] = [b"+12025550173", b"+12025550126", b"+12025550191"];
    let sealed = key.seal_v2(field, b"+12025550142", &decoys)?;

    let value = key.open_v2(field, &sealed.code, &sealed.record)?;
    println!("{}", String::from_utf8(value)?);
    Ok(())
}
