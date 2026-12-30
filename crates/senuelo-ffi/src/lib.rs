//! C ABI for Señuelo. The public contract is in `include/senuelo.h`.

use senuelo::{v2, Error, MasterKey, CODE_LEN, MAX_VALUE_LEN, TOKEN_LEN};
use std::ffi::c_int;
use std::ops::RangeInclusive;
use std::panic::{catch_unwind, UnwindSafe};
use std::{ptr, slice};
use zeroize::Zeroizing;

const KEY_LEN: usize = 32;
const CONTEXT: RangeInclusive<usize> = 1..=u16::MAX as usize;
const FIELD: RangeInclusive<usize> = 0..=MAX_VALUE_LEN;

/// A borrowed byte range, possibly empty.
#[repr(C)]
pub struct Input {
    data: *const u8,
    len: usize,
}

/// A caller-owned destination. It need not be initialized.
#[repr(C)]
pub struct Output {
    data: *mut u8,
    capacity: usize,
}

/// The value and three application-supplied decoys in caller order.
#[repr(C)]
pub struct Fields {
    value: Input,
    decoys: [Input; 3],
}

/// A value and a borrowed array of decoy descriptors.
#[repr(C)]
pub struct FieldsV2 {
    value: Input,
    decoys: *const Input,
    decoy_count: usize,
}

/// A value and the public policy for automatic decoys.
#[repr(C)]
pub struct AutoFieldsV2 {
    value: Input,
    profile: c_int,
    decoy_count: usize,
}

impl Input {
    // The caller must keep nonempty input readable and immutable for the borrow.
    unsafe fn read(&self, lengths: RangeInclusive<usize>) -> Result<&[u8], Error> {
        if !lengths.contains(&self.len) || self.len > isize::MAX as usize {
            return Err(Error);
        }
        if self.len == 0 {
            return Ok(&[]);
        }
        if self.data.is_null() {
            return Err(Error);
        }
        // SAFETY: The caller guarantees a single readable allocation. The
        // length is bounded above, the pointer non-null and byte-aligned.
        Ok(unsafe { slice::from_raw_parts(self.data, self.len) })
    }

    unsafe fn fixed<const N: usize>(&self) -> Result<&[u8; N], Error> {
        // SAFETY: The caller provides the same guarantees as for read.
        unsafe { self.read(N..=N) }?.try_into().map_err(|_| Error)
    }
}

impl Output {
    fn require(&self, bytes: usize) -> Result<(), Error> {
        if self.data.is_null() || self.capacity < bytes {
            return Err(Error);
        }
        Ok(())
    }
}

// Validate the entire batch before the first write. The caller guarantees
// disjoint writable destinations, including when a buffer is uninitialized.
unsafe fn publish<const N: usize>(batch: [(Output, &[u8]); N]) -> Result<(), Error> {
    for (out, bytes) in &batch {
        out.require(bytes.len())?;
    }
    for (out, bytes) in batch {
        // SAFETY: Capacity was checked above. Sources live in Rust-owned
        // storage, disjoint from the caller's destinations.
        unsafe { ptr::copy_nonoverlapping(bytes.as_ptr(), out.data, bytes.len()) };
    }
    Ok(())
}

fn boundary(operation: impl FnOnce() -> Result<(), Error> + UnwindSafe) -> c_int {
    match catch_unwind(operation) {
        Ok(Ok(())) => 0,
        _ => 1,
    }
}

/// Generate a master key into caller-owned storage.
///
/// # Safety
/// The output must be writable for its stated capacity.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v1_generate_key(key: Output) -> c_int {
    boundary(|| {
        let mut bytes = Zeroizing::new([0u8; KEY_LEN]);
        getrandom::fill(&mut bytes[..]).map_err(|_| Error)?;
        // SAFETY: The caller owns the output. publish checks its size.
        unsafe { publish([(key, &bytes[..])]) }
    })
}

/// Seal a field and publish the code word, token and record together.
///
/// # Safety
/// Inputs must remain readable and unchanged for the call. Outputs must be
/// writable for their capacities and disjoint from all other buffers.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v1_seal(
    key: Input,
    context: Input,
    fields: Fields,
    code: Output,
    token: Output,
    record: Output,
) -> c_int {
    boundary(|| {
        let [a, b, c] = fields.decoys;
        // SAFETY: The caller keeps the input ranges valid for this call.
        let (key, context, value, decoys) = unsafe {
            (
                MasterKey::new(*key.fixed::<KEY_LEN>()?),
                context.read(CONTEXT)?,
                fields.value.read(FIELD)?,
                [a.read(FIELD)?, b.read(FIELD)?, c.read(FIELD)?],
            )
        };
        let sealed = key.seal(context, value, decoys)?;
        // SAFETY: Destinations are disjoint and writable by contract.
        unsafe {
            publish([
                (code, &sealed.code),
                (token, &sealed.token),
                (record, &sealed.record),
            ])
        }
    })
}

/// Calculate a configurable record's exact size from its public decoy count.
///
/// # Safety
/// The aligned length pointer must be writable.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v2_record_len(decoy_count: usize, len: *mut usize) -> c_int {
    boundary(|| {
        if len.is_null() || !len.is_aligned() {
            return Err(Error);
        }
        let bytes = v2::record_len(decoy_count)?;
        // SAFETY: The pointer is non-null, aligned and writable by contract.
        unsafe { len.write(bytes) };
        Ok(())
    })
}

/// Seal one field with 1 through 255 decoys.
///
/// # Safety
/// Keep all inputs, including the aligned descriptor array, readable and
/// unchanged for the call. Outputs must be writable for their capacities
/// and disjoint from each other and all inputs.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v2_seal(
    key: Input,
    context: Input,
    fields: FieldsV2,
    code: Output,
    token: Output,
    record: Output,
) -> c_int {
    // SAFETY: The caller satisfies the input, descriptor and output contracts.
    unsafe {
        seal_v2(
            key,
            context,
            fields.value,
            Decoys::Explicit(fields.decoys),
            fields.decoy_count,
            [code, token, record],
        )
    }
}

/// Seal one field with 1 through 255 automatically generated decoys.
///
/// # Safety
/// Inputs must remain readable and unchanged for the call. Outputs must be
/// writable for their capacities and disjoint from all other buffers.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v2_seal_auto(
    key: Input,
    context: Input,
    fields: AutoFieldsV2,
    code: Output,
    token: Output,
    record: Output,
) -> c_int {
    // SAFETY: The caller satisfies the input and output contracts.
    unsafe {
        seal_v2(
            key,
            context,
            fields.value,
            Decoys::Automatic(fields.profile),
            fields.decoy_count,
            [code, token, record],
        )
    }
}

enum Decoys {
    Explicit(*const Input),
    Automatic(c_int),
}

unsafe fn seal_v2(
    key: Input,
    context: Input,
    value: Input,
    decoys: Decoys,
    count: usize,
    [code, token, record]: [Output; 3],
) -> c_int {
    boundary(|| {
        record.require(v2::record_len(count)?)?;
        code.require(CODE_LEN)?;
        token.require(TOKEN_LEN)?;
        // SAFETY: The caller keeps the input ranges valid for this call.
        let (key, context, value) = unsafe {
            (
                MasterKey::new(*key.fixed::<KEY_LEN>()?),
                context.read(CONTEXT)?,
                value.read(FIELD)?,
            )
        };
        let sealed = match decoys {
            Decoys::Explicit(inputs) => {
                if inputs.is_null() || !inputs.is_aligned() {
                    return Err(Error);
                }
                // SAFETY: record_len bounds the count to 1..=255. The caller owns
                // the aligned, readable descriptor array and all pointed-to inputs.
                let bytes = unsafe {
                    slice::from_raw_parts(inputs, count)
                        .iter()
                        .map(|item| item.read(FIELD))
                        .collect::<Result<Vec<_>, _>>()?
                };
                key.seal_v2(context, value, &bytes)?
            }
            Decoys::Automatic(profile) => {
                let profile = match profile {
                    1 => v2::DecoyProfile::Opaque,
                    2 => v2::DecoyProfile::Email,
                    3 => v2::DecoyProfile::Phone,
                    _ => return Err(Error),
                };
                key.seal_auto_v2(context, value, profile, count)?
            }
        };
        // SAFETY: Destinations are disjoint and writable by contract.
        unsafe {
            publish([
                (code, &sealed.code),
                (token, &sealed.token),
                (record, &sealed.record),
            ])
        }
    })
}

/// Derive the lookup token for a fixed-count code word and its application context.
///
/// # Safety
/// Inputs must remain readable and unchanged for the call. The output
/// must be writable for its capacity and disjoint from all inputs.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v1_lookup(
    key: Input,
    context: Input,
    code: Input,
    token: Output,
) -> c_int {
    // SAFETY: The caller satisfies the input and output contracts.
    unsafe { lookup(key, context, code, token, MasterKey::lookup) }
}

/// Derive the lookup token to fetch a configurable record.
///
/// # Safety
/// Inputs must remain readable and unchanged for the call. The output
/// must be writable for its capacity and disjoint from all inputs.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v2_lookup(
    key: Input,
    context: Input,
    code: Input,
    token: Output,
) -> c_int {
    // SAFETY: The caller satisfies the input and output contracts.
    unsafe { lookup(key, context, code, token, MasterKey::lookup_v2) }
}

type Lookup = fn(&MasterKey, &[u8], &[u8; CODE_LEN]) -> Result<[u8; TOKEN_LEN], Error>;

unsafe fn lookup(key: Input, context: Input, code: Input, token: Output, derive: Lookup) -> c_int {
    boundary(|| {
        // SAFETY: The caller keeps the input ranges valid for this call.
        let (key, context, code) = unsafe {
            (
                MasterKey::new(*key.fixed::<KEY_LEN>()?),
                context.read(CONTEXT)?,
                code.fixed::<CODE_LEN>()?,
            )
        };
        let bytes = derive(&key, context, code)?;
        // SAFETY: The output is writable and disjoint from the inputs.
        unsafe { publish([(token, &bytes)]) }
    })
}

/// Authenticate a fixed-count record before returning the original field.
///
/// # Safety
/// Inputs must remain readable and unchanged for the call. The output
/// and aligned length pointer must be writable and disjoint from each
/// other and the inputs.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v1_open(
    key: Input,
    context: Input,
    code: Input,
    record: Input,
    value: Output,
    value_len: *mut usize,
) -> c_int {
    // SAFETY: The caller satisfies the input and output contracts.
    unsafe {
        open(
            key,
            context,
            code,
            record,
            value,
            value_len,
            MasterKey::open,
        )
    }
}

/// Authenticate a configurable record before returning the original field.
///
/// # Safety
/// Inputs must remain readable and unchanged for the call. The output
/// and aligned length pointer must be writable and disjoint from each
/// other and the inputs.
#[no_mangle]
pub unsafe extern "C" fn senuelo_v2_open(
    key: Input,
    context: Input,
    code: Input,
    record: Input,
    value: Output,
    value_len: *mut usize,
) -> c_int {
    // SAFETY: The caller satisfies the input and output contracts.
    unsafe {
        open(
            key,
            context,
            code,
            record,
            value,
            value_len,
            MasterKey::open_v2,
        )
    }
}

/// Open an already fetched record by its version prefix, without fallback.
///
/// # Safety
/// Inputs must remain readable and unchanged for the call. The output
/// and aligned length pointer must be writable and disjoint from each
/// other and the inputs.
#[no_mangle]
pub unsafe extern "C" fn senuelo_open_any(
    key: Input,
    context: Input,
    code: Input,
    record: Input,
    value: Output,
    value_len: *mut usize,
) -> c_int {
    // SAFETY: The caller satisfies the input and output contracts.
    unsafe {
        open(
            key,
            context,
            code,
            record,
            value,
            value_len,
            MasterKey::open_any,
        )
    }
}

type Open = fn(&MasterKey, &[u8], &[u8; CODE_LEN], &[u8]) -> Result<Vec<u8>, Error>;

unsafe fn open(
    key: Input,
    context: Input,
    code: Input,
    record: Input,
    value: Output,
    value_len: *mut usize,
    authenticate: Open,
) -> c_int {
    boundary(|| {
        value.require(MAX_VALUE_LEN)?;
        if value_len.is_null() || !value_len.is_aligned() {
            return Err(Error);
        }
        // SAFETY: The caller keeps the input ranges valid for this call.
        let (key, context, code, record) = unsafe {
            (
                MasterKey::new(*key.fixed::<KEY_LEN>()?),
                context.read(CONTEXT)?,
                code.fixed::<CODE_LEN>()?,
                record.read(1..=v2::MAX_RECORD_LEN)?,
            )
        };
        let bytes = Zeroizing::new(authenticate(&key, context, code, record)?);
        // SAFETY: Both destinations are writable and disjoint by contract.
        // The size pointer is non-null and aligned. No fallible step follows.
        unsafe {
            publish([(value, &bytes)])?;
            value_len.write(bytes.len());
        }
        Ok(())
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn panic_and_error_have_one_status() {
        assert_eq!(boundary(|| panic!("test panic")), 1);
        assert_eq!(boundary(|| Err(Error)), 1);
    }
}
