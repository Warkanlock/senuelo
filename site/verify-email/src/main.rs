//! Known-answer check for the public email fixture. Never reuse its key or nonces.
use chacha20poly1305::{
    XChaCha20Poly1305,
    aead::{Aead, AeadInOut, KeyInit, Payload},
};
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use serde_json::Value;
use sha2::Sha256;

fn bytes(field: &Value) -> Vec<u8> {
    hex::decode(field.as_str().unwrap()).unwrap()
}

fn main() {
    let case: Value = serde_json::from_str(include_str!("email.json")).unwrap();
    let code = bytes(&case["code"]);
    let context = bytes(&case["context"]);
    let record = bytes(&case["record"]);
    assert_eq!(record.len(), 1188);
    let (header, slots) = record.split_at(4);
    assert_eq!(header, b"SNL\x01");

    let hkdf = Hkdf::<Sha256>::new(Some(&code), &bytes(&case["key"]));
    let mut lookup_key = [0; 32];
    let mut slot_key = [0; 32];
    hkdf.expand(b"senuelo/v1/lookup", &mut lookup_key).unwrap();
    hkdf.expand(b"senuelo/v1/slots", &mut slot_key).unwrap();
    let mut mac = Hmac::<Sha256>::new_from_slice(&lookup_key).unwrap();
    mac.update(header);
    mac.update(&code);
    mac.update(&(context.len() as u16).to_be_bytes());
    mac.update(&context);
    let token = mac.finalize().into_bytes();
    assert_eq!(token.as_slice(), bytes(&case["token"]));

    // The low two bits of 170 put the email in slot 2, counting from zero.
    assert_eq!(case["position_byte"], 170);
    let decoys = &case["decoys"];
    let candidates = [&decoys[0], &decoys[1], &case["value"], &decoys[2]];
    let cipher = XChaCha20Poly1305::new(&slot_key.into());
    for (i, slot) in slots.chunks_exact(296).enumerate() {
        let (nonce, msg) = slot.split_at(24);
        assert_eq!(nonce, bytes(&case["nonces"][i]));
        let nonce = nonce.try_into().unwrap();
        let aad = [header, token.as_slice(), &[i as u8]].concat();

        let value = bytes(candidates[i]);
        let mut frame = [0; 256];
        frame[0] = u8::from(i == 2);
        frame[1..3].copy_from_slice(&(value.len() as u16).to_be_bytes());
        frame[3..3 + value.len()].copy_from_slice(&value);

        // Read the original fixture, including its authentication tag.
        let payload = Payload { msg, aad: &aad };
        assert_eq!(cipher.decrypt(nonce, payload).unwrap(), frame);

        // Reproduce this public test vector only. Encryption overwrites the frame.
        let tag = cipher
            .encrypt_inout_detached(nonce, &aad, (&mut frame[..]).into())
            .unwrap();
        let (expected_ciphertext, expected_tag) = msg.split_at(frame.len());
        assert_eq!(frame, expected_ciphertext);
        assert_eq!(tag.as_slice(), expected_tag);
    }
    println!("Verified the v1 email token and all four slots.");
}
