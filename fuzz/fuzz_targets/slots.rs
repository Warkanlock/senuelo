#![no_main]

use libfuzzer_sys::fuzz_target;
use senuelo::{Error, MAX_VALUE_LEN};
use subtle::Choice;

// Exercise the private plaintext codec without adding a public decode API.
#[path = "../../crates/senuelo/src/frame.rs"]
mod frame;

fuzz_target!(|bytes: &[u8]| {
    let mut slots = [[0u8; 256]; 4];
    for (slot, input) in slots.iter_mut().zip(bytes.chunks(256)) {
        slot[..input.len()].copy_from_slice(input);
    }
    if let Ok(value) = frame::unpack(&slots, Choice::from(1)) {
        assert!(value.len() <= MAX_VALUE_LEN);
        assert_eq!(slots.iter().filter(|s| s[0] == 1).count(), 1);
    }
    let value = &bytes[..bytes.len().min(MAX_VALUE_LEN)];
    let position = bytes.last().copied().unwrap_or_default();
    let packed = frame::pack(value, [b"a", b"", b"b"], position).unwrap();
    assert_eq!(frame::unpack(&packed, Choice::from(1)).unwrap(), value);
});
