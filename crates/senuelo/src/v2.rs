//! A packed record takes 1 to 255 decoys. Their count and the record size are public.
//! Choose a common count across fields that should have the same size.
//!
#![doc = "```rust"]
#![doc = include_str!("../examples/configurable.rs")]
#![doc = "```"]

mod decoys;
pub mod rows;

pub use decoys::DecoyProfile;

use super::{
    frame, Error, MasterKey, RecordKeys, References, CODE_LEN, MAX_VALUE_LEN, PAYLOAD, SLOT_LEN,
    TOKEN_LEN,
};
use chacha20poly1305::aead::AeadInOut;
use subtle::Choice;
use zeroize::{Zeroize, Zeroizing};

const PREFIX: &[u8; 4] = b"SNL\x02";
const HEADER_LEN: usize = 5;
const SLOT_LABEL: &[u8] = b"senuelo/v2/slots";
const LOOKUP_LABEL: &[u8] = b"senuelo/v2/lookup";

/// Largest number of decoys encodable in one count byte.
pub const MAX_DECOYS: usize = u8::MAX as usize;
/// Largest complete configurable record, excluding the reference and lookup token.
pub const MAX_RECORD_LEN: usize = HEADER_LEN + SLOT_LEN * (MAX_DECOYS + 1);

/// Packed output of [MasterKey::seal_v2]. See [rows] for separate value rows.
pub struct Sealed {
    /// Public reference for the application row.
    pub code: [u8; CODE_LEN],
    /// Opaque storage index.
    pub token: [u8; TOKEN_LEN],
    /// Complete configurable record, including the public count.
    pub record: Vec<u8>,
}

/// Return the exact record length for a valid decoy count.
pub fn record_len(count: usize) -> Result<usize, Error> {
    if !(1..=MAX_DECOYS).contains(&count) {
        return Err(Error);
    }
    Ok(HEADER_LEN + (count + 1) * SLOT_LEN)
}

/// Inspect a complete record's framing. The count is untrusted until [MasterKey::open_v2] succeeds.
pub fn decoy_count(record: &[u8]) -> Result<usize, Error> {
    let count = usize::from(*record.get(4).ok_or(Error)?);
    if !record.starts_with(PREFIX) || record_len(count)? != record.len() {
        return Err(Error);
    }
    Ok(count)
}

fn aad(count: usize, token: &[u8; TOKEN_LEN], index: usize) -> [u8; 38] {
    let mut bytes = [0; 38];
    bytes[..4].copy_from_slice(PREFIX);
    bytes[4] = count as u8;
    bytes[5..37].copy_from_slice(token);
    bytes[37] = index as u8;
    bytes
}

// Nonces are public. Sort a copy so the writer retains the original slot order.
fn distinct(nonces: &mut [[u8; 24]]) -> bool {
    nonces.sort_unstable();
    !nonces.windows(2).any(|pair| pair[0] == pair[1])
}

fn position(
    slots: usize,
    mut fill: impl FnMut(&mut [u8]) -> Result<(), Error>,
) -> Result<u8, Error> {
    let limit = 256 - 256 % slots;
    loop {
        let mut draw = [0];
        fill(&mut draw)?;
        let byte = usize::from(draw[0]);
        if byte < limit {
            return Ok((byte % slots) as u8);
        }
    }
}

impl MasterKey {
    /// Seal with one real value and one to 255 application-supplied decoys.
    pub fn seal_v2(&self, context: &[u8], value: &[u8], decoys: &[&[u8]]) -> Result<Sealed, Error> {
        if value.len() > MAX_VALUE_LEN {
            return Err(Error);
        }
        let mut record = vec![0; record_len(decoys.len())?];
        record[..value.len()].copy_from_slice(value);
        let References { code, token } =
            self.seal_in_place_v2(context, &mut record, value.len(), decoys)?;
        Ok(Sealed {
            code,
            token,
            record,
        })
    }

    /// Replace the input prefix with a configurable record. Supply exactly [record_len] bytes.
    /// A failure clears the entire buffer, including the input.
    pub fn seal_in_place_v2(
        &self,
        context: &[u8],
        record: &mut [u8],
        value_len: usize,
        decoys: &[&[u8]],
    ) -> Result<References, Error> {
        self.write_v2(context, record, value_len, decoys, |out| {
            getrandom::fill(out).map_err(|_| Error)
        })
    }

    pub(super) fn write_v2(
        &self,
        context: &[u8],
        record: &mut [u8],
        value_len: usize,
        decoys: &[&[u8]],
        mut fill: impl FnMut(&mut [u8]) -> Result<(), Error>,
    ) -> Result<References, Error> {
        let result = (|| {
            let count = decoys.len();
            if record.len() != record_len(count)?
                || !(1..=65535).contains(&context.len())
                || value_len > MAX_VALUE_LEN
                || decoys.iter().any(|d| d.len() > MAX_VALUE_LEN)
            {
                return Err(Error);
            }
            let mut code = [0; CODE_LEN];
            fill(&mut code)?;
            let mut nonces = vec![[0; 24]; count + 1];
            fill(nonces.as_flattened_mut())?;
            if !distinct(&mut nonces.clone()) {
                return Err(Error);
            }
            let slot = position(count + 1, fill)?;
            let keys = self.record_keys(&code);
            let token = keys.token_for(context, PREFIX, LOOKUP_LABEL)?;
            let cipher = keys.cipher_for(SLOT_LABEL)?;
            record.copy_within(..value_len, HEADER_LEN + PAYLOAD.start + 3);
            record[..4].copy_from_slice(PREFIX);
            record[4] = count as u8;
            let parts = record[HEADER_LEN..].as_chunks_mut::<SLOT_LEN>().0;
            let mut frames: Vec<_> = parts.iter_mut().map(|part| &mut part[PAYLOAD]).collect();
            frame::pack_at(&mut frames, value_len, decoys, slot)?;
            for (i, part) in parts.iter_mut().enumerate() {
                let tag = cipher
                    .encrypt_inout_detached(
                        (&nonces[i]).into(),
                        &aad(count, &token, i),
                        (&mut part[PAYLOAD]).into(),
                    )
                    .map_err(|_| Error)?;
                part[..PAYLOAD.start].copy_from_slice(&nonces[i]);
                part[PAYLOAD.end..].copy_from_slice(&tag);
            }
            Ok(References { code, token })
        })();
        if result.is_err() {
            record.zeroize();
        }
        result
    }

    /// Derive the lookup token before fetching a record. The count is unnecessary.
    pub fn lookup_v2(
        &self,
        context: &[u8],
        code: &[u8; CODE_LEN],
    ) -> Result<[u8; TOKEN_LEN], Error> {
        self.record_keys(code)
            .token_for(context, PREFIX, LOOKUP_LABEL)
    }

    /// Fetch one bounded configurable record and authenticate all slots before returning the field.
    pub fn resolve_with_v2(
        &self,
        context: &[u8],
        code: &[u8; CODE_LEN],
        fetch: impl FnOnce(&[u8; TOKEN_LEN]) -> Result<Vec<u8>, Error>,
    ) -> Result<Vec<u8>, Error> {
        let keys = self.record_keys(code);
        let token = keys.token_for(context, PREFIX, LOOKUP_LABEL)?;
        keys.open_record_v2(&token, &fetch(&token)?)
    }

    /// Verify a configurable record. Reject all other versions.
    pub fn open_v2(
        &self,
        context: &[u8],
        code: &[u8; CODE_LEN],
        record: &[u8],
    ) -> Result<Vec<u8>, Error> {
        let keys = self.record_keys(code);
        let token = keys.token_for(context, PREFIX, LOOKUP_LABEL)?;
        keys.open_record_v2(&token, record)
    }

    /// Open a complete fixed-count or configurable record. Never retry a different format on failure.
    pub fn open_any(
        &self,
        context: &[u8],
        code: &[u8; CODE_LEN],
        record: &[u8],
    ) -> Result<Vec<u8>, Error> {
        match record.first_chunk::<4>() {
            Some(super::HEADER) => self.open(context, code, record),
            Some(PREFIX) => self.open_v2(context, code, record),
            _ => Err(Error),
        }
    }
}

impl RecordKeys<'_> {
    fn open_record_v2(&self, token: &[u8; TOKEN_LEN], record: &[u8]) -> Result<Vec<u8>, Error> {
        let count = decoy_count(record)?;
        let cipher = self.cipher_for(SLOT_LABEL)?;
        let mut slots = Zeroizing::new(vec![[0_u8; 256]; count + 1]);
        let mut nonces = vec![[0; 24]; count + 1];
        let mut valid = Choice::from(1);
        for (i, part) in record[HEADER_LEN..].chunks_exact(SLOT_LEN).enumerate() {
            nonces[i].copy_from_slice(&part[..PAYLOAD.start]);
            slots[i].copy_from_slice(&part[PAYLOAD]);
            let status = cipher.decrypt_inout_detached(
                (&nonces[i]).into(),
                &aad(count, token, i),
                slots[i].as_mut_slice().into(),
                part[PAYLOAD.end..].try_into().map_err(|_| Error)?,
            );
            valid &= Choice::from(u8::from(status.is_ok()));
        }
        valid &= Choice::from(u8::from(distinct(&mut nonces)));
        frame::unpack(&slots, valid)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_count_has_balanced_accepted_draws() {
        for n in 2..=256 {
            let mut hits = vec![0usize; n];
            let mut retries = 0;
            for b in 0..=u8::MAX {
                let mut byte = Some(b);
                match position(n, |out| {
                    out[0] = byte.take().ok_or(Error)?;
                    Ok(())
                }) {
                    Ok(slot) => hits[usize::from(slot)] += 1,
                    Err(Error) => retries += 1,
                }
            }
            assert_eq!(hits, vec![256 / n; n]);
            assert_eq!(retries, 256 % n);
        }
    }

    #[test]
    fn draw_failures_and_duplicate_nonces_wipe_input() {
        let key = MasterKey::new([1; 32]);
        for fail_at in [0, 1, 2, 3] {
            let mut record = vec![0xa5; record_len(2).unwrap()];
            let mut call = 0;
            let result = key.write_v2(b"ctx", &mut record, 3, &[b"1", b"2"], |out| {
                if fail_at == call {
                    return Err(Error);
                }
                call += 1;
                out.fill(255);
                if out.len() == 72 {
                    out[0] = 0;
                    out[24] = 1;
                }
                Ok(())
            });
            assert!(result.is_err());
            assert_eq!(fail_at, call);
            assert!(record.iter().all(|b| *b == 0));
        }
        let mut record = vec![0xa5; record_len(1).unwrap()];
        assert!(key
            .write_v2(b"ctx", &mut record, 3, &[b""], |out| {
                out.fill(1);
                Ok(())
            })
            .is_err());
        assert!(record.iter().all(|b| *b == 0));
    }
}
