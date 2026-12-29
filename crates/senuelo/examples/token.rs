use senuelo::MasterKey;

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let key = MasterKey::generate()?;
    let field = b"demo/deploy/token";
    let decoys: [&[u8]; 3] = [b"demo_9583", b"demo_2751", b"demo_6308"];
    let sealed = key.seal(field, b"demo_8142", decoys)?;

    let value = key.open(field, &sealed.code, &sealed.record)?;
    println!("{}", String::from_utf8(value)?);
    Ok(())
}
