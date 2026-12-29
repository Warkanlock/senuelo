//! Fixed-width slot encoding. The role travels inside the authenticated plaintext.

use crate::{Error, MAX_VALUE_LEN};
use subtle::{Choice, ConditionallySelectable, ConstantTimeEq, ConstantTimeLess};
use zeroize::Zeroizing;

pub(crate) type Slots = [[u8; 256]; 4];

pub(crate) fn pack(
    value: &[u8],
    decoys: [&[u8]; 3],
    position: u8,
) -> Result<Zeroizing<Slots>, Error> {
    let mut slots = Zeroizing::new([[0_u8; 256]; 4]);
    for (slot, input) in slots.iter_mut().zip(std::iter::once(value).chain(decoys)) {
        if input.len() > MAX_VALUE_LEN {
            return Err(Error);
        }
        slot[1..3].copy_from_slice(&(input.len() as u16).to_be_bytes());
        slot[3..3 + input.len()].copy_from_slice(input);
    }
    slots[0][0] = 1;
    // Move the first slot into place without indexing by the secret position.
    for i in 0..3 {
        let swap = (i as u8).ct_lt(&(position & 3));
        let (left, right) = slots.split_at_mut(i + 1);
        for (a, b) in left[i].iter_mut().zip(&mut right[0]) {
            u8::conditional_swap(a, b, swap);
        }
    }
    Ok(slots)
}

pub(crate) fn unpack(slots: &Slots, mut valid: Choice) -> Result<Vec<u8>, Error> {
    let mut selected = Zeroizing::new([0_u8; 256]);
    let mut found = Choice::from(0);
    for slot in slots {
        let real = slot[0].ct_eq(&1);
        valid &= slot[0].ct_eq(&0) | real;
        valid &= !(found & real);
        found |= real;

        let length = u16::from_be_bytes([slot[1], slot[2]]);
        valid &= length.ct_lt(&254);
        for (i, byte) in slot[3..].iter().enumerate() {
            valid &= (i as u16).ct_lt(&length) | byte.ct_eq(&0);
        }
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

    #[test]
    fn reject_invalid_role_length_padding_and_count() {
        let input = pack(b"real", [b"other"; 3], 0).unwrap();
        for (index, offset, byte) in [
            (0, 0, 0),
            (1, 0, 1),
            (2, 0, 2),
            (2, 1, 1),
            (3, 2, 254),
            (1, 255, 1),
        ] {
            let mut changed = *input;
            changed[index][offset] = byte;
            assert_eq!(unpack(&changed, Choice::from(1)), Err(Error));
        }
        assert_eq!(unpack(&input, Choice::from(0)), Err(Error));
    }
}
