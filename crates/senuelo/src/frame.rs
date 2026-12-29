//! Fixed-width slot encoding. The role travels inside the authenticated plaintext.

use crate::{Error, MAX_VALUE_LEN};
use subtle::{
    Choice, ConditionallySelectable, ConstantTimeEq, ConstantTimeGreater, ConstantTimeLess,
};
use zeroize::Zeroizing;

// The writer placed the bounded input at offset 3 of the first payload.
pub(crate) fn pack(
    mut slots: [&mut [u8]; 4],
    value_len: usize,
    decoys: [&[u8]; 3],
    position: u8,
) -> Result<(), Error> {
    pack_at(&mut slots, value_len, &decoys, position & 3)
}

pub(crate) fn pack_at(
    slots: &mut [&mut [u8]],
    value_len: usize,
    decoys: &[&[u8]],
    position: u8,
) -> Result<(), Error> {
    debug_assert_eq!(slots.len(), decoys.len() + 1);
    slots[0][0] = 1;
    slots[0][1..3].copy_from_slice(&(value_len as u16).to_be_bytes());
    slots[0][3 + value_len..].fill(0);
    for (slot, input) in slots[1..].iter_mut().zip(decoys) {
        if input.len() > MAX_VALUE_LEN {
            return Err(Error);
        }
        slot[0] = 0;
        slot[1..3].copy_from_slice(&(input.len() as u16).to_be_bytes());
        slot[3..3 + input.len()].copy_from_slice(input);
        slot[3 + input.len()..].fill(0);
    }
    // Move the first slot into place without indexing by the secret position.
    for i in 0..decoys.len() {
        let swap = (i as u8).ct_lt(&position);
        let (left, right) = slots.split_at_mut(i + 1);
        for (a, b) in left[i].iter_mut().zip(right[0].iter_mut()) {
            u8::conditional_swap(a, b, swap);
        }
    }
    Ok(())
}

// Valid padding has no nonzero byte at or after the declared end.
// Select the last nonzero word during a fixed scan, then inspect its eight
// bytes. For an all-zero slot the sentinel offset 0 is inside the header.
fn zero_padding(slot: &[u8; 256], length: u16) -> Choice {
    let mut last_word = 0_u64;
    let mut base = 0_u32;
    for (i, bytes) in slot.as_chunks::<8>().0.iter().enumerate() {
        let word = u64::from_ne_bytes(*bytes);
        let nonzero = !word.ct_eq(&0);
        last_word.conditional_assign(&word, nonzero);
        base.conditional_assign(&(i as u32 * 8), nonzero);
    }

    let mut last = base;
    for (i, byte) in last_word.to_ne_bytes().iter().enumerate() {
        last.conditional_assign(&(base + i as u32), !byte.ct_eq(&0));
    }
    (3 + u32::from(length)).ct_gt(&last)
}

pub(crate) fn unpack(slots: &[[u8; 256]], mut valid: Choice) -> Result<Vec<u8>, Error> {
    let mut selected = Zeroizing::new([0_u8; 256]);
    let mut found = Choice::from(0);
    for slot in slots {
        let real = slot[0].ct_eq(&1);
        valid &= slot[0].ct_eq(&0) | real;
        valid &= !(found & real);
        found |= real;

        let length = u16::from_be_bytes([slot[1], slot[2]]);
        valid &= length.ct_lt(&254);
        valid &= zero_padding(slot, length);
        for (out, input) in selected.iter_mut().zip(slot) {
            out.conditional_assign(input, real);
        }
    }
    if !bool::from(valid & found) {
        return Err(Error);
    }
    let length = u16::from_be_bytes([selected[1], selected[2]]);
    Ok(selected[3..3 + usize::from(length)].to_vec())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn packed(value: &[u8], decoys: [&[u8]; 3], position: u8) -> [[u8; 256]; 4] {
        let mut slots = [[0xa5; 256]; 4];
        slots[0][3..3 + value.len()].copy_from_slice(value);
        pack(
            slots.each_mut().map(|s| s.as_mut_slice()),
            value.len(),
            decoys,
            position,
        )
        .unwrap();
        slots
    }

    #[test]
    fn padding_matches_the_layout_at_every_length_and_offset() {
        let mut slot = [0; 256];
        for offset in 0..slot.len() {
            slot[offset] = 0x80;
            for length in 0..=MAX_VALUE_LEN {
                assert_eq!(
                    bool::from(zero_padding(&slot, length as u16)),
                    offset < 3 + length,
                    "offset {offset}, length {length}"
                );
            }
            slot[offset] = 0;
        }
    }

    #[test]
    fn every_length_and_slot_checks_the_first_and_last_padding_bytes() {
        let data = [0xff; MAX_VALUE_LEN];
        for len in 0..=MAX_VALUE_LEN {
            let value = &data[..len];
            for position in 0..4 {
                let slots = packed(value, [value; 3], position);
                assert_eq!(unpack(&slots, Choice::from(1)).unwrap(), value);
                if len == MAX_VALUE_LEN {
                    continue;
                }
                for offset in [3 + len, 255] {
                    for index in [position, (position + 1) % 4] {
                        let mut changed = slots;
                        changed[usize::from(index)][offset] = 1;
                        assert_eq!(unpack(&changed, Choice::from(1)), Err(Error));
                    }
                }
            }
        }
    }

    #[test]
    fn oversized_lengths_are_rejected_without_overflow() {
        let mut slots = packed(b"", [b""; 3], 3);
        for length in [254_u16, 255, 256, u16::MAX] {
            slots[1][1..3].copy_from_slice(&length.to_be_bytes());
            assert_eq!(unpack(&slots, Choice::from(1)), Err(Error));
        }
    }

    #[test]
    fn reject_invalid_role_length_padding_and_count() {
        let input = packed(b"real", [b"other"; 3], 0);
        for (index, offset, byte) in [
            (0, 0, 0),
            (1, 0, 1),
            (2, 0, 2),
            (2, 1, 1),
            (3, 2, 254),
            (1, 255, 1),
        ] {
            let mut changed = input;
            changed[index][offset] = byte;
            assert_eq!(unpack(&changed, Choice::from(1)), Err(Error));
        }
        assert_eq!(unpack(&input, Choice::from(0)), Err(Error));
    }
}
