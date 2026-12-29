#![no_main]

use libfuzzer_sys::fuzz_target;
use senuelo::{MasterKey, RECORD_LEN};

fuzz_target!(|input: &[u8]| {
    let key = MasterKey::new([7; 32]);
    let context = b"fixture/42/field";
    let _ = key.open(context, &[1; 32], input);
    // Also exercise the complete framing path on short inputs.
    let mut record = [0; RECORD_LEN];
    record[..4].copy_from_slice(b"SNL\x01");
    let size = input.len().min(RECORD_LEN - 4);
    record[4..4 + size].copy_from_slice(&input[..size]);
    let _ = key.open(context, &[1; 32], &record);
});
