//! Verify the landing page records. The synthetic test keys must never be reused.
use chacha20poly1305::{
    XChaCha20Poly1305,
    aead::{Aead, KeyInit, Payload},
};
use hkdf::Hkdf;
use hmac::{Hmac, Mac};
use serde_json::Value;
use sha2::Sha256;

#[test]
fn landing_page_samples() {
    let samples: [Value; 2] = serde_json::from_str(include_str!("../../samples.json")).unwrap();
    let expected = [
        (
            "deploy/service/token",
            "demo_f6T9qP8rN4m2",
            [
                "demo_h3Z7vL5sD2k8",
                "demo_b1J4wC6dR9p3",
                "demo_n5K2cX7jH8v6",
            ],
        ),
        (
            "member/profile/id",
            "MBR-2784-6103",
            ["MBR-5410-9038", "MBR-7132-8650", "MBR-3347-5261"],
        ),
    ];
    for (sample, (context, value, decoys)) in samples.iter().zip(expected) {
        let bytes = |name: &str| hex::decode(sample[name].as_str().unwrap()).unwrap();
        let key = bytes("key");
        let code = bytes("code");
        let record = bytes("record");
        assert_eq!(bytes("context"), context.as_bytes());
        assert_eq!(bytes("value"), value.as_bytes());
        assert_eq!((key.len(), code.len(), record.len()), (32, 32, 1188));
        let (header, slots) = record.split_at(4);
        assert_eq!(header, b"SNL\x01");

        let hkdf = Hkdf::<Sha256>::new(Some(&code), &key);
        let mut lookup_key = [0; 32];
        let mut slot_key = [0; 32];
        hkdf.expand(b"senuelo/v1/lookup", &mut lookup_key).unwrap();
        hkdf.expand(b"senuelo/v1/slots", &mut slot_key).unwrap();
        let mut mac = Hmac::<Sha256>::new_from_slice(&lookup_key).unwrap();
        mac.update(header);
        mac.update(&code);
        mac.update(&(context.len() as u16).to_be_bytes());
        mac.update(context.as_bytes());
        let token = bytes("token");
        mac.verify_slice(&token).unwrap();

        let cipher = XChaCha20Poly1305::new(&slot_key.into());
        let mut decoys = decoys.into_iter();
        let mut real = Some(value);
        for (i, slot) in slots.chunks_exact(296).enumerate() {
            let (nonce, msg) = slot.split_at(24);
            let aad = [header, &token, &[i as u8]].concat();
            let frame = cipher
                .decrypt(nonce.try_into().unwrap(), Payload { msg, aad: &aad })
                .unwrap();
            let candidate = match frame[0] {
                0 => decoys.next().unwrap(),
                1 => real.take().unwrap(),
                role => panic!("Unexpected role {role}"),
            };
            assert_eq!(
                u16::from_be_bytes([frame[1], frame[2]]) as usize,
                candidate.len()
            );
            assert_eq!(&frame[3..3 + candidate.len()], candidate.as_bytes());
            assert!(frame[3 + candidate.len()..].iter().all(|&b| b == 0));
        }
        assert!(real.is_none() && decoys.next().is_none());
    }
}
