//! Optional storage for separate value rows (SPEC §10.8).
//!
//! Keep one public count per field policy. Store the reference on the
//! application row and the individual ID/slot pairs in a shared relation.
//! A query observer can still associate the IDs. Never store a second
//! packed copy or depend on the secrecy of the count or table name.

use super::{record_len, Error, MasterKey, RecordKeys, CODE_LEN, HEADER_LEN, LOOKUP_LABEL, PREFIX};
use crate::TOKEN_LEN;
use hmac::{Hmac, KeyInit, Mac};
use sha2::Sha256;
use std::collections::BTreeMap;

/// Full binary primary key in the shared value table.
pub type Id = [u8; 32];
/// A complete nonce, ciphertext and tag.
pub const SLOT_LEN: usize = crate::SLOT_LEN;

/// Persist exactly these two columns. The order of query results is immaterial.
#[derive(Clone)]
pub struct Row {
    /// Unique, derived row identifier.
    pub id: Id,
    /// The encrypted slot, including nonce and tag.
    pub slot: [u8; SLOT_LEN],
}

/// Commit the application reference and all value rows atomically.
pub struct Sealed {
    /// Fresh code word for the application row.
    pub code: [u8; CODE_LEN],
    rows: Vec<Row>,
}

impl Sealed {
    /// Supply the complete set to storage. A caller cannot truncate the seal
    /// or substitute a row from another field before passing it to an adapter.
    pub fn rows(&self) -> &[Row] {
        &self.rows
    }
}

/// The public decoy count for a class of fields. Retain old policies for old reads.
#[derive(Clone, Copy)]
pub struct Policy(u8);

impl Policy {
    /// Reject counts outside 1 through 255.
    pub fn new(count: usize) -> Result<Self, Error> {
        record_len(count)?;
        Ok(Self(count as u8))
    }

    /// Number of decoys. The field uses one additional row for the real value.
    pub fn count(self) -> usize {
        usize::from(self.0)
    }

    /// Seal a fresh record and store each complete slot under a separate ID.
    pub fn seal(
        self,
        key: &MasterKey,
        context: &[u8],
        value: &[u8],
        decoys: &[&[u8]],
    ) -> Result<Sealed, Error> {
        if decoys.len() != self.count() {
            return Err(Error);
        }
        self.split(key, key.seal_v2(context, value, decoys)?)
    }

    /// Generate the policy's decoys and seal one value into separate rows.
    pub fn seal_auto(
        self,
        key: &MasterKey,
        context: &[u8],
        value: &[u8],
        profile: super::DecoyProfile,
    ) -> Result<Sealed, Error> {
        self.split(
            key,
            key.seal_auto_v2(context, value, profile, self.count())?,
        )
    }

    fn split(self, key: &MasterKey, sealed: super::Sealed) -> Result<Sealed, Error> {
        let ids = self.addresses(&key.record_keys(&sealed.code), &sealed.token)?;
        let slots = sealed.record[HEADER_LEN..].as_chunks::<SLOT_LEN>().0;
        let rows = ids
            .into_iter()
            .zip(slots)
            .map(|(id, slot)| Row { id, slot: *slot })
            .collect();
        Ok(Sealed {
            code: sealed.code,
            rows,
        })
    }

    /// Compute every expected ID in slot order, for example to retire a verified field.
    /// Treat the list as transient metadata. Persisting it groups the slots.
    pub fn ids(
        self,
        key: &MasterKey,
        context: &[u8],
        code: &[u8; CODE_LEN],
    ) -> Result<Vec<Id>, Error> {
        let keys = key.record_keys(code);
        self.addresses(&keys, &keys.token_for(context, PREFIX, LOOKUP_LABEL)?)
    }

    /// Fetch all IDs once, in one snapshot with the application row. Return
    /// only the original value after every slot passes the record verifier.
    /// The fetch must bound its result and preserve duplicates for rejection.
    pub fn resolve_with(
        self,
        key: &MasterKey,
        context: &[u8],
        code: &[u8; CODE_LEN],
        fetch: impl FnOnce(&[Id]) -> Result<Vec<Row>, Error>,
    ) -> Result<Vec<u8>, Error> {
        let keys = key.record_keys(code);
        let token = keys.token_for(context, PREFIX, LOOKUP_LABEL)?;
        let ids = self.addresses(&keys, &token)?;
        let rows = fetch(&ids)?;
        let record = self.assemble(&ids, &rows)?;
        keys.open_record_v2(&token, &record)
    }

    fn addresses(self, keys: &RecordKeys<'_>, token: &[u8; TOKEN_LEN]) -> Result<Vec<Id>, Error> {
        let address_key = keys.expand(b"senuelo/v2/rows/1")?;
        let mut prefix = Hmac::<Sha256>::new_from_slice(address_key.as_ref()).map_err(|_| Error)?;
        prefix.update(token);
        prefix.update(&[self.0]);
        let ids: Vec<Id> = (0..=self.0)
            .map(|index| {
                let mut mac = prefix.clone();
                mac.update(&[index]);
                mac.finalize().into_bytes().into()
            })
            .collect();
        let mut sorted = ids.clone();
        sorted.sort_unstable();
        if sorted.windows(2).any(|pair| pair[0] == pair[1]) {
            return Err(Error);
        }
        Ok(ids)
    }

    fn assemble(self, ids: &[Id], rows: &[Row]) -> Result<Vec<u8>, Error> {
        if rows.len() != ids.len() {
            return Err(Error);
        }
        let slots: BTreeMap<_, _> = rows.iter().map(|row| (&row.id, &row.slot)).collect();
        if slots.len() != ids.len() {
            return Err(Error);
        }
        let mut record = Vec::with_capacity(record_len(self.count())?);
        record.extend_from_slice(PREFIX);
        record.push(self.0);
        for id in ids {
            record.extend_from_slice(*slots.get(id).ok_or(Error)?);
        }
        Ok(record)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::Value;

    #[test]
    fn reverse_scan_matches_the_packed_v2_fixtures_exactly() {
        let vectors: Value = serde_json::from_str(include_str!("../../tests/v2.json")).unwrap();
        let addresses: Value =
            serde_json::from_str(include_str!("../../tests/rows-v2.json")).unwrap();
        let cases = vectors["cases"].as_array().unwrap();
        let expected = addresses["cases"].as_array().unwrap();
        assert_eq!(cases.len(), expected.len());
        for (v, row_case) in cases.iter().zip(expected) {
            let bytes = |x: &Value| hex::decode(x.as_str().unwrap()).unwrap();
            assert_eq!(v["name"], row_case["name"]);
            let key = MasterKey::new(bytes(&v["key"]).try_into().unwrap());
            let code = bytes(&v["code"]).try_into().unwrap();
            let context = bytes(&v["context"]);
            let packed = bytes(&v["record"]);
            let policy = Policy::new(super::super::decoy_count(&packed).unwrap()).unwrap();
            let ids = policy.ids(&key, &context, &code).unwrap();
            assert_eq!(
                serde_json::json!(ids.iter().map(hex::encode).collect::<Vec<_>>()),
                row_case["ids"]
            );
            let rows: Vec<_> = ids
                .iter()
                .zip(packed[HEADER_LEN..].as_chunks::<SLOT_LEN>().0)
                .rev()
                .map(|(id, slot)| Row {
                    id: *id,
                    slot: *slot,
                })
                .collect();
            assert_eq!(policy.assemble(&ids, &rows).unwrap(), packed);
            let opened = policy.resolve_with(&key, &context, &code, |requested| {
                assert_eq!(requested, ids);
                Ok(rows)
            });
            assert_eq!(opened, Ok(bytes(&v["value"])));
        }
    }
}
