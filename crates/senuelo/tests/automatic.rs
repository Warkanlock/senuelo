use senuelo::{
    v2::{decoy_count, rows::Policy, DecoyProfile},
    MasterKey, MAX_VALUE_LEN,
};

#[test]
fn automatic_writes_use_the_existing_readers() {
    let key = MasterKey::generate().unwrap();
    let field = b"shop/15/field";
    for (profile, value) in [
        (DecoyProfile::Opaque, &[0xff; MAX_VALUE_LEN][..]),
        (DecoyProfile::Email, b"billing@example.org"),
        (DecoyProfile::Phone, b"+12025550142"),
    ] {
        for n in [1, 3, 255] {
            let packed = key.seal_auto_v2(field, value, profile, n).unwrap();
            assert_eq!(decoy_count(&packed.record), Ok(n));
            assert_eq!(key.lookup_v2(field, &packed.code).unwrap(), packed.token);
            assert_eq!(
                key.open_any(field, &packed.code, &packed.record).unwrap(),
                value
            );
            assert!(key
                .open_v2(b"elsewhere", &packed.code, &packed.record)
                .is_err());

            let policy = Policy::new(n).unwrap();
            let separate = policy.seal_auto(&key, field, value, profile).unwrap();
            assert_eq!(separate.rows().len(), n + 1);
            let read = policy.resolve_with(&key, field, &separate.code, |ids| {
                assert_eq!(ids.len(), n + 1);
                Ok(separate.rows().iter().rev().cloned().collect())
            });
            assert_eq!(read.unwrap(), value);
            assert!(policy
                .resolve_with(&key, field, &separate.code, |_| {
                    Ok(separate.rows()[1..].to_vec())
                })
                .is_err());
        }
    }
}

#[test]
fn automatic_input_bounds_match_explicit_writes() {
    let key = MasterKey::generate().unwrap();
    let profile = DecoyProfile::Opaque;
    let empty = key.seal_auto_v2(b"field", b"", profile, 3).unwrap();
    assert!(key
        .open_v2(b"field", &empty.code, &empty.record)
        .unwrap()
        .is_empty());
    for n in [0, 256, usize::MAX] {
        assert!(key.seal_auto_v2(b"field", b"value", profile, n).is_err());
    }
    assert!(key.seal_auto_v2(b"", b"value", profile, 3).is_err());
    assert!(key
        .seal_auto_v2(b"field", &[0; MAX_VALUE_LEN + 1], profile, 3)
        .is_err());
}
