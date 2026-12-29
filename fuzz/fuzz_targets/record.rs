#![no_main]

use libfuzzer_sys::fuzz_target;
use senuelo::{MasterKey, RECORD_LEN};

fuzz_target!(|input: &[u8]| {
    let key = MasterKey::new([7; 32]);
    let context = b"fixture/42/field";
    let _ = key.open_any(context, &[1; 32], input);
    let _ = key.open_v2(context, &[1; 32], input);
    let count = input.first().copied().unwrap_or(1).max(1);
    let mut v2 = vec![0; senuelo::v2::record_len(count.into()).unwrap()];
    v2[..4].copy_from_slice(b"SNL\x02");
    v2[4] = count;
    let len = input.len().min(v2.len() - 5);
    v2[5..5 + len].copy_from_slice(&input[..len]);
    let _ = key.open_any(context, &[1; 32], &v2);
    // Also exercise the complete framing path on short inputs.
    let mut record = [0; RECORD_LEN];
    record[..4].copy_from_slice(b"SNL\x01");
    let size = input.len().min(RECORD_LEN - 4);
    record[4..4 + size].copy_from_slice(&input[..size]);
    let _ = key.open(context, &[1; 32], &record);
});
