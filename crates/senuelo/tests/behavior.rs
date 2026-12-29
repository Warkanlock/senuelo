use proptest::prelude::*;
use senuelo::{Error, MasterKey, MAX_VALUE_LEN, RECORD_LEN};

proptest! {
    #![proptest_config(ProptestConfig::with_cases(64))]
    #[test]
    fn binary_round_trip(
        context in prop::collection::vec(any::<u8>(),1..100),
        value in prop::collection::vec(any::<u8>(),0..=MAX_VALUE_LEN),
        decoys in prop::array::uniform3(prop::collection::vec(any::<u8>(),0..=MAX_VALUE_LEN)),
        byte in 0..RECORD_LEN,
    ) {
        let key = MasterKey::generate().unwrap();
        let candidates = decoys.each_ref().map(Vec::as_slice);
        let mut item = key.seal(&context,&value,candidates).unwrap();
        prop_assert_eq!(key.lookup(&context,&item.code).unwrap(), item.token);
        prop_assert_eq!(key.open(&context,&item.code,&item.record).unwrap(), value.as_slice());
        let fresh = key.seal(&context,&value,candidates).unwrap();
        prop_assert_ne!(fresh.code,item.code);
        prop_assert_ne!(fresh.token,item.token);
        item.record[byte] ^= 1;
        prop_assert_eq!(key.open(&context,&item.code,&item.record),Err(Error));
    }
}

#[test]
fn input_boundaries() {
    let key = MasterKey::generate().unwrap();
    let max_context = vec![0; 65535];
    let max = [0; MAX_VALUE_LEN];
    let item = key.seal(&max_context, &max, [&max; 3]).unwrap();
    assert_eq!(
        key.open(&max_context, &item.code, &item.record).unwrap(),
        max
    );
    for context in [&[][..], &vec![0; 65536][..]] {
        assert!(key.seal(context, b"x", [b"y"; 3]).is_err());
        assert!(key.lookup(context, &item.code).is_err());
        assert!(key.open(context, &item.code, &item.record).is_err());
    }
    assert!(key.seal(b"a", &[0; 254], [b"y"; 3]).is_err());
    assert!(key.seal(b"a", b"x", [b"y", &[0; 254], b"z"]).is_err());
}

#[test]
fn resolve_reads_once_and_binds_the_record_to_the_requested_field() {
    let key = MasterKey::generate().unwrap();
    let field = key.seal(b"email", b"abc", [b"xyz"; 3]).unwrap();
    let mut calls = 0;
    let value = key.resolve_with(b"email", &field.code, |token| {
        calls += 1;
        assert_eq!(token, &field.token);
        Ok(field.record)
    });
    assert_eq!(calls, 1);
    assert_eq!(value.unwrap(), b"abc");
    assert_eq!(
        key.resolve_with(b"", &field.code, |_| panic!("unexpected read")),
        Err(Error)
    );
    assert_eq!(
        key.resolve_with(b"email", &field.code, |_| Err(Error)),
        Err(Error)
    );
    assert_eq!(
        key.resolve_with(b"other", &field.code, |_| Ok(field.record)),
        Err(Error)
    );
}
