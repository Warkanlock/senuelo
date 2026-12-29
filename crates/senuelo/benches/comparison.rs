//! Single-process, in-memory comparison. See docs/benchmarks.md for scope.
use chacha20poly1305::{aead::AeadInOut, KeyInit, Tag, XChaCha20Poly1305};
use ring::aead::{Aad, LessSafeKey, Nonce, UnboundKey, AES_256_GCM};
use senuelo::MasterKey;
use std::{hint::black_box, time::Instant};

const VALUE: &[u8] = b"billing@example.org";
const CONTEXT: &[u8] = b"tenant/8/customer/42/email";
const DECOYS: [&[u8]; 3] = [
    b"sales@example.org",
    b"orders@example.org",
    b"returns@example.org",
];
const COUNT: usize = 1_000;
// Distinct buffers make the verification sensitive to reordered slots.
const BLOCKS: [[u8; 256]; 4] = [[0; 256], [1; 256], [2; 256], [3; 256]];

fn random<const N: usize>() -> [u8; N] {
    let mut bytes = [0; N];
    getrandom::fill(&mut bytes).unwrap();
    bytes
}

fn buffer() -> Vec<u8> {
    let mut buf = Vec::with_capacity(VALUE.len() + 16);
    buf.extend_from_slice(VALUE);
    buf
}

fn measure<T, U: PartialEq<V>, V>(
    run: usize,
    batch: usize,
    profile: &str,
    expected: V,
    mut seal: impl FnMut() -> T,
    mut open: impl FnMut(&T) -> U,
) {
    let mut records = Vec::with_capacity(COUNT);
    let mut values = Vec::with_capacity(COUNT);
    let start = Instant::now();
    for _ in 0..COUNT {
        records.push(black_box(seal()));
    }
    let write = start.elapsed();
    let start = Instant::now();
    for record in &records {
        values.push(black_box(open(record)));
    }
    let read = start.elapsed();

    assert!(values.iter().all(|value| *value == expected));
    if batch != 0 {
        for (operation, time) in [("seal", write), ("open", read)] {
            let mean = time.as_nanos() as f64 / COUNT as f64;
            println!("{run},{batch},{profile},{operation},{mean:.3}");
        }
    }
}

fn main() {
    println!("run,batch,profile,operation,ns_per_op");
    for run in 1..=25 {
        compare(run);
    }
}

fn compare(run: usize) {
    let key = MasterKey::generate().unwrap();
    let xchacha = XChaCha20Poly1305::new(&random::<32>().into());
    let slots = XChaCha20Poly1305::new(&random::<32>().into());
    // Match the v1 associated data length and slot index without deriving a token.
    let aad: [[u8; 37]; 4] = std::array::from_fn(|i| {
        let mut bytes = [0; 37];
        bytes[36] = i as u8;
        bytes
    });
    let aes = LessSafeKey::new(UnboundKey::new(&AES_256_GCM, &random::<32>()).unwrap());
    // A fresh AES key lives for one run. Each nonce has a unique counter suffix.
    let mut sequence = 0_u32;
    let mut profiles = ["senuelo", "rustcrypto", "rustcrypto4", "ring"];
    let offset = run % profiles.len();
    profiles.rotate_left(offset);
    for batch in 0..=20 {
        for profile in profiles {
            match profile {
                "senuelo" => measure(
                    run,
                    batch,
                    profile,
                    VALUE,
                    || key.seal(CONTEXT, VALUE, DECOYS).unwrap(),
                    |field| key.open(CONTEXT, &field.code, &field.record).unwrap(),
                ),
                "rustcrypto" => measure(
                    run,
                    batch,
                    profile,
                    VALUE,
                    || {
                        let nonce = random::<24>();
                        let mut buf = buffer();
                        xchacha
                            .encrypt_in_place((&nonce).into(), CONTEXT, &mut buf)
                            .unwrap();
                        (nonce, buf)
                    },
                    |(nonce, encrypted)| {
                        let mut buf = encrypted.clone();
                        xchacha
                            .decrypt_in_place(nonce.into(), CONTEXT, &mut buf)
                            .unwrap();
                        buf
                    },
                ),
                "rustcrypto4" => measure(
                    run,
                    batch,
                    profile,
                    BLOCKS,
                    || {
                        let mut nonces = [[0; 24]; 4];
                        getrandom::fill(nonces.as_flattened_mut()).unwrap();
                        let mut blocks = BLOCKS;
                        let tags: [Tag; 4] = std::array::from_fn(|i| {
                            slots
                                .encrypt_inout_detached(
                                    (&nonces[i]).into(),
                                    &aad[i],
                                    blocks[i].as_mut_slice().into(),
                                )
                                .unwrap()
                        });
                        (nonces, blocks, tags)
                    },
                    |(nonces, encrypted, tags)| {
                        let mut blocks = *encrypted;
                        for i in 0..4 {
                            slots
                                .decrypt_inout_detached(
                                    (&nonces[i]).into(),
                                    &aad[i],
                                    blocks[i].as_mut_slice().into(),
                                    &tags[i],
                                )
                                .unwrap();
                        }
                        blocks
                    },
                ),
                "ring" => measure(
                    run,
                    batch,
                    profile,
                    VALUE,
                    || {
                        let mut nonce = random::<12>();
                        nonce[8..].copy_from_slice(&sequence.to_be_bytes());
                        sequence = sequence.checked_add(1).unwrap();
                        let mut buf = buffer();
                        aes.seal_in_place_append_tag(
                            Nonce::assume_unique_for_key(nonce),
                            Aad::from(CONTEXT),
                            &mut buf,
                        )
                        .unwrap();
                        (nonce, buf)
                    },
                    |(nonce, encrypted)| {
                        let mut buf = encrypted.clone();
                        let plain = aes
                            .open_in_place(
                                Nonce::assume_unique_for_key(*nonce),
                                Aad::from(CONTEXT),
                                &mut buf,
                            )
                            .unwrap();
                        let len = plain.len();
                        buf.truncate(len);
                        buf
                    },
                ),
                _ => unreachable!(),
            }
        }
        profiles.rotate_left(1);
    }
}
