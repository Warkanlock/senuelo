//! Offline checks for the representations used by the verification fixtures.
//! This package is internal to the workspace.

/// Read a list of quoted, printable ASCII characters or empty strings.
///
/// Only the literal form found in the text fixtures is accepted.
///
/// ```
/// use senuelo_verification::entries;
///
/// assert_eq!(entries("['a', '', 'b']").unwrap(), ["a", "", "b"]);
/// assert!(entries("[call()]").is_none());
/// ```
pub fn entries(line: &str) -> Option<Vec<&str>> {
    let body = line.strip_prefix('[')?.strip_suffix(']')?;
    body.split(", ")
        .map(|token| {
            let text = token.strip_prefix('\'')?.strip_suffix('\'')?;
            match text.as_bytes() {
                [] => Some(text),
                [b'\'' | b'\\'] => None,
                [b' '..=b'~'] => Some(text),
                _ => None,
            }
        })
        .collect()
}

/// Check whether the observed bytes occur in order in the longer source.
pub fn is_subsequence(observed: &[u8], source: &[u8]) -> bool {
    let mut remaining = source.iter();
    observed
        .iter()
        .all(|byte| remaining.any(|item| item == byte))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parser_rejects_nonliteral_items() {
        for invalid in [
            "",
            "[]",
            "['xy']",
            "[f()]",
            "['a', 1]",
            "['a'] trailing",
            "['é']",
        ] {
            assert!(entries(invalid).is_none());
        }
        assert_eq!(entries("['', ',', ' ']").unwrap(), ["", ",", " "]);
    }

    #[test]
    fn comparison_preserves_order_and_multiplicity() {
        assert!(is_subsequence(b"ace", b"abcde"));
        assert!(is_subsequence(b"", b"abc"));
        assert!(!is_subsequence(b"ca", b"abc"));
        assert!(!is_subsequence(b"aa", b"abc"));
    }
}
