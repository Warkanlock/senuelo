//! Optional automatic decoys for ordinary configurable writes (SPEC §2.5).
use super::{record_len, Error, MasterKey, Sealed, MAX_VALUE_LEN};
use zeroize::Zeroizing;

/// Select a public generator compatible with the application's field rules.
/// These synthetic strings can be recognizable if exposed in plaintext.
#[derive(Clone, Copy, Debug, Default, Eq, PartialEq)]
pub enum DecoyProfile {
    /// 16 random bytes encoded as 32 lowercase hexadecimal characters.
    #[default]
    Opaque,
    /// A fresh opaque string followed by `@example.invalid`.
    Email,
    /// One of the 100 fictional numbers +1 202 555 0100 through 0199.
    Phone,
}

impl DecoyProfile {
    /// Draw 1 to 255 decoys with replacement, independently of the real value.
    /// Use [MasterKey::seal_auto_v2] to generate and seal in one operation.
    pub fn spawn(self, count: usize) -> Result<Vec<String>, Error> {
        self.draw(count, |out| getrandom::fill(out).map_err(|_| Error))
    }

    fn draw(
        self,
        count: usize,
        mut fill: impl FnMut(&mut [u8]) -> Result<(), Error>,
    ) -> Result<Vec<String>, Error> {
        record_len(count)?;
        match self {
            Self::Opaque | Self::Email => {
                let suffix = if self == Self::Email {
                    "@example.invalid"
                } else {
                    ""
                };
                let mut bytes = Zeroizing::new(vec![[0u8; 16]; count]);
                fill(bytes.as_flattened_mut())?;
                Ok(bytes
                    .iter()
                    .map(|&raw| format!("{:032x}{suffix}", u128::from_be_bytes(raw)))
                    .collect())
            }
            Self::Phone => {
                let mut results = Vec::with_capacity(count);
                let mut bytes = [0; super::MAX_DECOYS];
                while results.len() < count {
                    let batch = &mut bytes[..count - results.len()];
                    fill(batch)?;
                    // Each suffix has two preimages in the accepted range.
                    for &byte in batch.iter().filter(|&&n| n < 200) {
                        results.push(format!("+120255501{:02}", byte % 100));
                    }
                }
                Ok(results)
            }
        }
    }
}

impl MasterKey {
    /// Seal one value with fresh automatic decoys. The output is an ordinary
    /// configurable record, readable with [MasterKey::open_v2].
    pub fn seal_auto_v2(
        &self,
        context: &[u8],
        value: &[u8],
        profile: DecoyProfile,
        count: usize,
    ) -> Result<Sealed, Error> {
        if !(1..=65535).contains(&context.len()) || value.len() > MAX_VALUE_LEN {
            return Err(Error);
        }
        let values = Zeroizing::new(profile.spawn(count)?);
        let decoys: Vec<_> = values.iter().map(String::as_bytes).collect();
        self.seal_v2(context, value, &decoys)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn published_draws() {
        for (profile, suffix) in [
            (DecoyProfile::Opaque, ""),
            (DecoyProfile::Email, "@example.invalid"),
        ] {
            let values = profile
                .draw(1, |out| {
                    out.copy_from_slice(&std::array::from_fn::<_, 16, _>(|i| i as u8));
                    Ok(())
                })
                .unwrap();
            assert_eq!(
                values,
                [format!("000102030405060708090a0b0c0d0e0f{suffix}")]
            );
        }
        let mut draws = [200, 255, 0, 99, 199].into_iter();
        let phones = DecoyProfile::Phone
            .draw(3, |out| {
                for b in out {
                    *b = draws.next().unwrap();
                }
                Ok(())
            })
            .unwrap();
        assert_eq!(phones, ["+12025550100", "+12025550199", "+12025550199"]);
        assert_eq!(draws.next(), None);
    }

    #[test]
    fn failures_return_no_partial_list() {
        for profile in [
            DecoyProfile::Opaque,
            DecoyProfile::Email,
            DecoyProfile::Phone,
        ] {
            for count in [0, 256, usize::MAX] {
                assert!(profile
                    .draw(count, |_| panic!("invalid count consumed randomness"))
                    .is_err());
            }
            assert_eq!(profile.draw(1, |_| Err(Error)), Err(Error));
        }
        let mut calls = 0;
        let result = DecoyProfile::Phone.draw(2, |out| {
            calls += 1;
            if calls == 1 {
                out.copy_from_slice(&[0, 200]);
                Ok(())
            } else {
                Err(Error)
            }
        });
        assert_eq!(result, Err(Error));
        assert_eq!(calls, 2);
    }
}
