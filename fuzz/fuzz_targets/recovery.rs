#![no_main]

use libfuzzer_sys::fuzz_target;
use senuelo_recovery::{release, restore, Manifest, MANIFEST_LEN, RELEASE_LEN};

fuzz_target!(|input: &[u8]| {
    let _ = Manifest::parse(input);
    // Reach the row and release decoders even when a mutation damages the header.
    let mut header = [0; MANIFEST_LEN];
    let len = input.len().min(header.len());
    header[..len].copy_from_slice(&input[..len]);
    header[..4].copy_from_slice(b"SNR\x01");
    header[4] = header[4].max(1);
    let manifest = Manifest::parse(&header).unwrap();
    let _ = release(&manifest, b"test", 1, &[7; 32], input);
    let mut package = vec![0; manifest.package_len()];
    let len = package.len().min(input.len());
    package[..len].copy_from_slice(&input[..len]);
    let _ = release(&manifest, b"test", 1, &[7; 32], &package);

    let mut candidate = [0; RELEASE_LEN];
    candidate[..32].copy_from_slice(&header[5..37]);
    candidate[32] = input.first().copied().unwrap_or(1);
    let len = input.len().min(32);
    candidate[33..33 + len].copy_from_slice(&input[..len]);
    let _ = restore(&manifest, b"test", [&candidate, input]);
});
