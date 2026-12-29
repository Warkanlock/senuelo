//! Field protection for fixed-width constellations.
//!
//! Use a fresh code word on every write and store the returned token and record
//! together. Keep the master key outside the database.
//!
#![doc = "```rust"]
#![doc = include_str!("../examples/field.rs")]
#![doc = "```"]

use chacha20poly1305::{
    aead::{AeadInOut, KeyInit},
    XChaCha20Poly1305,
};
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use sha2::Sha256;
use subtle::Choice;
use zeroize::Zeroizing;

mod frame;
#[cfg(test)]
mod vectors;

/// Size in bytes of an opaque application reference.
pub const CODE_LEN: usize = 32;
/// Size in bytes of a storage lookup key.
pub const TOKEN_LEN: usize = 32;
/// Length of the complete v1 record including the header.
pub const RECORD_LEN: usize = 1188;
/// Maximum length in bytes of any candidate.
pub const MAX_VALUE_LEN: usize = 253;

const HEADER: &[u8; 4] = b"SNL\x01";
const SLOT_LEN: usize = 296;

/// One public error for all rejected operations.
#[derive(Clone, Copy, Debug, Eq, PartialEq)]
pub struct Error;

impl std::fmt::Display for Error {
    fn fmt(&self, output: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        output.write_str("field operation failed")
    }
}
impl std::error::Error for Error {}

/// The single application-held secret. The stored bytes are cleared on drop.
pub struct MasterKey(Zeroizing<[u8; 32]>);

/// Persist the code word in the application row. Store the token and record
/// as one pair in the protected relation in the same transaction.
pub struct Sealed {
    /// Public reference for the application.
    pub code: [u8; CODE_LEN],
    /// Opaque index used by the storage adapter.
    pub token: [u8; TOKEN_LEN],
    /// Binary v1 constellation.
    pub record: [u8; RECORD_LEN],
}

struct Coins {
    code: [u8; CODE_LEN],
    position: u8,
    nonces: [[u8; 24]; 4],
}

impl Coins {
    fn generate() -> Result<Self, Error> {
        // Disjoint slices of a single OS draw supply the v1 random inputs.
        let mut bytes = [0; CODE_LEN + 1 + 4 * 24];
        getrandom::fill(&mut bytes).map_err(|_| Error)?;
        let mut nonces = [[0; 24]; 4];
        nonces
            .as_flattened_mut()
            .copy_from_slice(&bytes[CODE_LEN + 1..]);
        Ok(Self {
            code: bytes[..CODE_LEN].try_into().map_err(|_| Error)?,
            position: bytes[CODE_LEN],
            nonces,
        })
    }
}

fn distinct(nonces: &[[u8; 24]; 4]) -> bool {
    nonces
        .iter()
        .enumerate()
        .all(|(i, n)| !nonces[..i].contains(n))
}

fn aad(token: &[u8; TOKEN_LEN], i: usize) -> [u8; 37] {
    let mut data = [0; 37];
    data[..4].copy_from_slice(HEADER);
    data[4..36].copy_from_slice(token);
    data[36] = i as u8;
    data
}

impl MasterKey {
    /// Create a key from the OS random source. Use for ephemeral storage.
    pub fn generate() -> Result<Self, Error> {
        let mut key = Self::new([0; 32]);
        getrandom::fill(key.0.as_mut()).map_err(|_| Error)?;
        Ok(key)
    }

    /// Import uniformly random bytes provisioned by the application's key manager.
    pub fn new(bytes: [u8; 32]) -> Self {
        Self(Zeroizing::new(bytes))
    }

    fn record_keys<'a>(&self, code: &'a [u8; CODE_LEN]) -> RecordKeys<'a> {
        RecordKeys {
            code,
            hkdf: Hkdf::new(Some(code), self.0.as_ref()),
        }
    }

    /// Compute the storage index for this context and code word.
    pub fn lookup(&self, context: &[u8], code: &[u8; CODE_LEN]) -> Result<[u8; TOKEN_LEN], Error> {
        self.record_keys(code).token(context)
    }

    /// Seal one real field and three application-supplied plausible alternatives.
    /// Context must identify the logical field and contain 1 to 65,535 bytes.
    pub fn seal(&self, context: &[u8], value: &[u8], decoys: [&[u8]; 3]) -> Result<Sealed, Error> {
        self.seal_with(context, value, decoys, Coins::generate()?)
    }

    fn seal_with(
        &self,
        context: &[u8],
        value: &[u8],
        decoys: [&[u8]; 3],
        coins: Coins,
    ) -> Result<Sealed, Error> {
        let Coins {
            code,
            position,
            nonces,
        } = coins;
        if !distinct(&nonces) {
            return Err(Error);
        }
        let keys = self.record_keys(&code);
        let token = keys.token(context)?;
        let cipher = keys.cipher()?;
        let mut slots = frame::pack(value, decoys, position)?;
        let mut record = [0; RECORD_LEN];
        record[..4].copy_from_slice(HEADER);
        for (i, part) in record[4..].chunks_exact_mut(SLOT_LEN).enumerate() {
            let tag = cipher
                .encrypt_inout_detached(
                    (&nonces[i]).into(),
                    &aad(&token, i),
                    slots[i].as_mut_slice().into(),
                )
                .map_err(|_| Error)?;
            part[..24].copy_from_slice(&nonces[i]);
            part[24..280].copy_from_slice(&slots[i]);
            part[280..].copy_from_slice(&tag);
        }
        Ok(Sealed {
            code,
            token,
            record,
        })
    }

    /// Fetch one full record from a synchronous store and verify it locally.
    ///
    /// The store gets only the derived token. An invalid context fails before
    /// the read. Map a missing or malformed record to [`Error`].
    ///
    /// ```
    /// use senuelo::{Error, MasterKey};
    /// use std::collections::HashMap;
    ///
    /// # fn main() -> Result<(), Error> {
    /// let key = MasterKey::generate()?;
    /// let field = key.seal(b"booking/42/seat", b"B3", [b"C4", b"A2", b"D5"])?;
    /// let store = HashMap::from([(field.token, field.record)]);
    /// let value = key.resolve_with(b"booking/42/seat", &field.code, |token| {
    ///     store.get(token).copied().ok_or(Error)
    /// })?;
    /// assert_eq!(value, b"B3");
    /// # Ok(())
    /// # }
    /// ```
    pub fn resolve_with(
        &self,
        context: &[u8],
        code: &[u8; CODE_LEN],
        fetch: impl FnOnce(&[u8; TOKEN_LEN]) -> Result<[u8; RECORD_LEN], Error>,
    ) -> Result<Vec<u8>, Error> {
        let keys = self.record_keys(code);
        let token = keys.token(context)?;
        let record = fetch(&token)?;
        keys.open_record(&token, &record)
    }

    /// Verify every slot before returning the real field. Clear the returned
    /// buffer after use if your application requires that memory discipline.
    pub fn open(&self, context: &[u8], code: &[u8; 32], record: &[u8]) -> Result<Vec<u8>, Error> {
        let record = record.try_into().map_err(|_| Error)?;
        let keys = self.record_keys(code);
        let token = keys.token(context)?;
        keys.open_record(&token, record)
    }
}

// One HKDF extract per operation. Each purpose keeps its own v1 expansion label.
struct RecordKeys<'a> {
    code: &'a [u8; CODE_LEN],
    hkdf: Hkdf<Sha256>,
}

impl RecordKeys<'_> {
    fn expand(&self, label: &[u8]) -> Result<Zeroizing<[u8; 32]>, Error> {
        let mut out = Zeroizing::new([0; 32]);
        self.hkdf.expand(label, out.as_mut()).map_err(|_| Error)?;
        Ok(out)
    }

    fn token(&self, context: &[u8]) -> Result<[u8; TOKEN_LEN], Error> {
        let length = u16::try_from(context.len()).map_err(|_| Error)?;
        if length == 0 {
            return Err(Error);
        }
        let key = self.expand(b"senuelo/v1/lookup")?;
        let mut mac = Hmac::<Sha256>::new_from_slice(key.as_ref()).map_err(|_| Error)?;
        mac.update(HEADER);
        mac.update(self.code);
        mac.update(&length.to_be_bytes());
        mac.update(context);
        Ok(mac.finalize().into_bytes().into())
    }

    fn cipher(&self) -> Result<XChaCha20Poly1305, Error> {
        let key = self.expand(b"senuelo/v1/slots")?;
        XChaCha20Poly1305::new_from_slice(key.as_ref()).map_err(|_| Error)
    }

    fn open_record(
        &self,
        token: &[u8; TOKEN_LEN],
        record: &[u8; RECORD_LEN],
    ) -> Result<Vec<u8>, Error> {
        if !record.starts_with(HEADER) {
            return Err(Error);
        }
        let cipher = self.cipher()?;
        let mut slots = Zeroizing::new([[0_u8; 256]; 4]);
        let mut nonces = [[0_u8; 24]; 4];
        let mut valid = Choice::from(1);
        for (i, part) in record[4..].chunks_exact(SLOT_LEN).enumerate() {
            nonces[i].copy_from_slice(&part[..24]);
            slots[i].copy_from_slice(&part[24..280]);
            let status = cipher.decrypt_inout_detached(
                (&nonces[i]).into(),
                &aad(token, i),
                slots[i].as_mut_slice().into(),
                part[280..].try_into().map_err(|_| Error)?,
            );
            valid &= Choice::from(u8::from(status.is_ok()));
        }
        valid &= Choice::from(u8::from(distinct(&nonces)));
        frame::unpack(&slots, valid)
    }
}
