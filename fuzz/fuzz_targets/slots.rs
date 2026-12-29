#![no_main]

use libfuzzer_sys::fuzz_target;
use senuelo::{Error, MAX_VALUE_LEN};
use subtle::Choice;

// Exercise the private plaintext codec without adding a public decode API.
#[path = "../../crates/senuelo/src/frame.rs"]
mod frame;

// Direct translation of the v1 plaintext layout for synthetic inputs only.
fn reference(slots: &frame::Slots) -> Option<&[u8]> {
    let mut real = None;
    for slot in slots {
        let length = usize::from(u16::from_be_bytes([slot[1], slot[2]]));
        let (value, padding) = slot[3..].split_at_checked(length)?;
        if padding.iter().any(|&byte| byte != 0) {
            return None;
        }
        match slot[0] {
            0 => {}
            1 if real.is_none() => real = Some(value),
            _ => return None,
        }
    }
    real
}

fuzz_target!(|bytes: &[u8]| {
    let mut slots = [[0u8; 256]; 4];
    for (slot, input) in slots.iter_mut().zip(bytes.chunks(256)) {
        slot[..input.len()].copy_from_slice(input);
    }
    let decoded = frame::unpack(&slots, Choice::from(1));
    assert_eq!(decoded.ok().as_deref(), reference(&slots));

    let value = &bytes[..bytes.len().min(MAX_VALUE_LEN)];
    let position = bytes.last().copied().unwrap_or_default();
    slots[0][3..3 + value.len()].copy_from_slice(value);
    frame::pack(
        slots.each_mut().map(|s| s.as_mut_slice()),
        value.len(),
        [b"a", b"", b"b"],
        position,
    )
    .unwrap();
    assert_eq!(reference(&slots), Some(value));
    assert_eq!(frame::unpack(&slots, Choice::from(1)).unwrap(), value);
});
