use senuelo::{v2::record_len, Error, MasterKey};

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"tenant/8/customer/42/email";
    let decoys: [&[u8]; 3] = [
        b"sales@example.org",
        b"orders@example.org",
        b"support@example.org",
    ];

    let mut record = vec![0xa5; record_len(decoys.len())?];

    // An empty context is invalid. Even the bytes after the input must clear.
    let billing = b"billing@example.org";
    record[..billing.len()].copy_from_slice(billing);
    assert!(key
        .seal_in_place_v2(b"", &mut record, billing.len(), &decoys)
        .is_err());
    assert!(record.iter().all(|&byte| byte == 0));
    println!(
        "Rejected empty context. Cleared all {} bytes.",
        record.len()
    );

    // Reload the original input before retrying. Read each record before reuse.
    for value in [billing.as_slice(), b"mail@example.org"] {
        record[..value.len()].copy_from_slice(value);
        let refs = key.seal_in_place_v2(context, &mut record, value.len(), &decoys)?;
        assert_eq!(key.lookup_v2(context, &refs.code)?, refs.token);
        assert_eq!(key.open_v2(context, &refs.code, &record)?, value);
    }
    println!("Verified two writes using one record buffer.");
    Ok(())
}
