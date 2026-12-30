//! R1 backup and recovery for an existing 32-byte Señuelo master key.
//! Pin the manifest independently of the three custodian stores.
//! The combiner receives the full key. The quorum only governs recovery.

use rand::{rngs::StdRng, SeedableRng};
use senuelo::{
    v2::rows::{self, Id, Policy, Row},
    Error, MasterKey, CODE_LEN,
};
use sha2::{Digest, Sha256};
use std::ops::Range;
use subtle::{Choice, ConstantTimeEq};
use vsss_rs::Gf256;
use zeroize::Zeroizing;

/// Length in bytes of a public R1 manifest.
pub const MANIFEST_LEN: usize = 165;
/// Length in bytes of one confidential release.
pub const RELEASE_LEN: usize = 65;
const MAGIC: &[u8; 4] = b"SNR\x01";
const SET: Range<usize> = 5..37;
const CHECK: Range<usize> = 37..69;
const ROW_LEN: usize = size_of::<Id>() + rows::SLOT_LEN;
type Share = [u8; 33];

fn digest_range(holder: u8) -> Result<Range<usize>, Error> {
    match holder {
        1 => Ok(69..101),
        2 => Ok(101..133),
        3 => Ok(133..165),
        _ => Err(Error),
    }
}

/// The public backup policy and verification data for a single sharing.
pub struct Manifest([u8; MANIFEST_LEN]);

/// Provisioning output. Store each package separately from its wrapping key.
pub struct Backup {
    /// Pin these bytes in trusted storage with rollback protection.
    pub manifest: Manifest,
    /// Complete encrypted records for holders 1, 2 and 3, in order.
    pub packages: [rows::Sealed; 3],
}

impl Manifest {
    /// Parse framing only. The caller must establish provenance and freshness.
    pub fn parse(bytes: &[u8]) -> Result<Self, Error> {
        let bytes: [u8; MANIFEST_LEN] = bytes.try_into().map_err(|_| Error)?;
        if !bytes.starts_with(MAGIC) || bytes[4] == 0 {
            return Err(Error);
        }
        Ok(Self(bytes))
    }

    /// The exact bytes to pin at provisioning.
    pub fn as_bytes(&self) -> &[u8; MANIFEST_LEN] {
        &self.0
    }

    /// Exact size of one encoded package. Bound file reads before decoding.
    pub fn package_len(&self) -> usize {
        CODE_LEN + (usize::from(self.0[4]) + 1) * ROW_LEN
    }

    fn key_check(&self, key: &[u8; 32], scope: &[u8]) -> Result<[u8; 32], Error> {
        let context = [b"senuelo/recovery/1/check".as_slice(), &self.0[4..5], scope].concat();
        MasterKey::new(*key).lookup_v2(&context, self.0[SET].try_into().map_err(|_| Error)?)
    }

    fn share_context(&self, holder: u8, scope: &[u8]) -> Vec<u8> {
        [
            b"senuelo/recovery/1/share".as_slice(),
            &[self.0[4]],
            &self.0[SET],
            &[holder],
            scope,
        ]
        .concat()
    }

    fn envelope(&self, share: &Share) -> Zeroizing<[u8; RELEASE_LEN]> {
        let mut bytes = Zeroizing::new([0; RELEASE_LEN]);
        bytes[..32].copy_from_slice(&self.0[SET]);
        bytes[32..].copy_from_slice(share);
        bytes
    }

    fn verify<'a>(&self, bytes: &'a [u8]) -> Result<&'a Share, Error> {
        let (set, share) = bytes.split_first_chunk::<32>().ok_or(Error)?;
        let share: &Share = share.try_into().map_err(|_| Error)?;
        if set != &self.0[SET] {
            return Err(Error);
        }
        let expected = &self.0[digest_range(share[0])?];
        if !bool::from(expected.ct_eq(&Sha256::digest(bytes))) {
            return Err(Error);
        }
        Ok(share)
    }
}

fn check_scope(scope: &[u8]) -> Result<(), Error> {
    (1..=1024).contains(&scope.len()).then_some(()).ok_or(Error)
}

/// Split a uniformly random key and seal each share with its own fresh wrapping key.
/// Use a different scope for each store and key epoch. Retire the dealer's copies.
pub fn backup(
    key: &[u8; 32],
    scope: &[u8],
    count: usize,
    wrapping: [&[u8; 32]; 3],
) -> Result<Backup, Error> {
    check_scope(scope)?;
    let policy = Policy::new(count)?;
    let keys = [key, wrapping[0], wrapping[1], wrapping[2]];
    let mut repeated = Choice::from(0);
    for (i, current) in keys.iter().enumerate() {
        for prior in &keys[..i] {
            repeated |= current.ct_eq(*prior);
        }
    }
    if bool::from(repeated) {
        return Err(Error);
    }

    let mut manifest = Manifest([0; MANIFEST_LEN]);
    manifest.0[..4].copy_from_slice(MAGIC);
    manifest.0[4] = count as u8;
    getrandom::fill(&mut manifest.0[SET]).map_err(|_| Error)?;
    let check = manifest.key_check(key, scope)?;
    manifest.0[CHECK].copy_from_slice(&check);

    let mut seed = Zeroizing::new([0; 32]);
    getrandom::fill(seed.as_mut()).map_err(|_| Error)?;
    let shares =
        Zeroizing::new(Gf256::split_bytes(2, 3, key, StdRng::from_seed(*seed)).map_err(|_| Error)?);
    let mut packages = Vec::with_capacity(3);
    for (i, wrapping_key) in wrapping.into_iter().enumerate() {
        let holder = (i + 1) as u8;
        let share: &Share = shares
            .get(i)
            .ok_or(Error)?
            .as_slice()
            .try_into()
            .map_err(|_| Error)?;
        if share[0] != holder {
            return Err(Error);
        }
        let digest = Sha256::digest(manifest.envelope(share).as_slice());
        manifest.0[digest_range(holder)?].copy_from_slice(&digest);

        let mut decoys = Zeroizing::new(vec![[0u8; 33]; count]);
        getrandom::fill(decoys.as_flattened_mut()).map_err(|_| Error)?;
        for decoy in decoys.iter_mut() {
            decoy[0] = holder;
        }
        let alternatives: Vec<_> = decoys.iter().map(|d| d.as_slice()).collect();
        packages.push(policy.seal(
            &MasterKey::new(*wrapping_key),
            &manifest.share_context(holder, scope),
            share,
            &alternatives,
        )?);
    }
    Ok(Backup {
        manifest,
        packages: packages.try_into().map_err(|_| Error)?,
    })
}

/// Encode one holder's code word and all encrypted rows together for transport.
pub fn encode_package(package: &rows::Sealed) -> Vec<u8> {
    let mut bytes = Vec::with_capacity(CODE_LEN + ROW_LEN * package.rows().len());
    bytes.extend_from_slice(&package.code);
    for row in package.rows() {
        bytes.extend_from_slice(&row.id);
        bytes.extend_from_slice(&row.slot);
    }
    bytes
}

/// Authorize the holder first. Send the release only over a protected channel.
pub fn release(
    manifest: &Manifest,
    scope: &[u8],
    holder: u8,
    wrapping: &[u8; 32],
    package: &[u8],
) -> Result<Zeroizing<[u8; RELEASE_LEN]>, Error> {
    if package.len() != manifest.package_len() {
        return Err(Error);
    }
    let (code, rows) = package.split_first_chunk::<CODE_LEN>().ok_or(Error)?;
    release_with(manifest, scope, holder, wrapping, code, |_| {
        rows.chunks_exact(ROW_LEN)
            .map(|bytes| {
                let (id, slot) = bytes.split_first_chunk::<32>().ok_or(Error)?;
                Ok(Row {
                    id: *id,
                    slot: slot.try_into().map_err(|_| Error)?,
                })
            })
            .collect()
    })
}

/// Open one authorized custodian's record. Fetch every requested row in the
/// same snapshot as the code word and preserve duplicates for rejection.
pub fn release_with(
    manifest: &Manifest,
    scope: &[u8],
    holder: u8,
    wrapping: &[u8; 32],
    code: &[u8; 32],
    fetch: impl FnOnce(&[Id]) -> Result<Vec<Row>, Error>,
) -> Result<Zeroizing<[u8; RELEASE_LEN]>, Error> {
    check_scope(scope)?;
    digest_range(holder)?;
    let policy = Policy::new(usize::from(manifest.0[4]))?;
    let share = Zeroizing::new(policy.resolve_with(
        &MasterKey::new(*wrapping),
        &manifest.share_context(holder, scope),
        code,
        fetch,
    )?);
    let share: &Share = share.as_slice().try_into().map_err(|_| Error)?;
    if share[0] != holder {
        return Err(Error);
    }
    let bytes = manifest.envelope(share);
    manifest.verify(bytes.as_slice())?;
    Ok(bytes)
}

/// Recover the original master key after verifying both releases against
/// the trusted manifest and checking the result in the expected scope.
pub fn restore(
    manifest: &Manifest,
    scope: &[u8],
    releases: [&[u8]; 2],
) -> Result<Zeroizing<[u8; 32]>, Error> {
    check_scope(scope)?;
    let a = manifest.verify(releases[0])?;
    let b = manifest.verify(releases[1])?;
    if a[0] == b[0] {
        return Err(Error);
    }
    let shares = Zeroizing::new([a.to_vec(), b.to_vec()]);
    let combined = Zeroizing::new(Gf256::combine_bytes(&*shares).map_err(|_| Error)?);
    let key: &[u8; 32] = combined.as_slice().try_into().map_err(|_| Error)?;
    if !bool::from(manifest.0[CHECK].ct_eq(&manifest.key_check(key, scope)?)) {
        return Err(Error);
    }
    Ok(Zeroizing::new(*key))
}
