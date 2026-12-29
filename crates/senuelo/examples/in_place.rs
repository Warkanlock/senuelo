use senuelo::{Error, MasterKey, RECORD_LEN};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"tenant/8/customer/42/email";
    let mut record = [0; RECORD_LEN];
    let decoys: [&[u8]; 3] = [
        b"sales@example.org",
        b"orders@example.org",
        b"support@example.org",
    ];

    for value in [b"billing@example.org".as_slice(), b"mail@example.org"] {
        record[..value.len()].copy_from_slice(value);
        let refs = key.seal_in_place(context, &mut record, value.len(), decoys)?;
        assert_eq!(key.lookup(context, &refs.code)?, refs.token);
        assert_eq!(key.open(context, &refs.code, &record)?, value);
    }
    println!("Verified two writes using one record buffer.");
    Ok(())
}
