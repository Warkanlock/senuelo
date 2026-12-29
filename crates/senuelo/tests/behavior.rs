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
