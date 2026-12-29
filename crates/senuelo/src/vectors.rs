use super::*;
use serde_json::Value;

fn bytes(value: &Value) -> Vec<u8> {
    hex::decode(value.as_str().unwrap()).unwrap()
}

#[test]
fn independent_v1_fixtures() {
    let fixture: Value = serde_json::from_str(include_str!("../../../vectors/v1.json")).unwrap();
    assert_eq!(fixture["version"], 1);
    // The Rust and C suites apply these mutations independently.
    assert_eq!(
        fixture["reject"],
        serde_json::json!([
            "flip header byte 3",
            "truncate final byte",
            "append zero byte",
            "swap slots 0 and 1",
            "flip final byte of each slot independently",
            "change context",
            "change key",
            "change code word"
        ]),
        "Update both v1 rejection suites when the fixture changes"
    );
    let cases = fixture["cases"].as_array().unwrap();
    let mut positions = [false; 4];
    for case in cases {
        let key = MasterKey::new(bytes(&case["key"]).try_into().unwrap());
        let context = bytes(&case["context"]);
        let value = bytes(&case["value"]);
        let decoys: [Vec<u8>; 3] = std::array::from_fn(|i| bytes(&case["decoys"][i]));
        let position = u8::try_from(case["position_byte"].as_u64().unwrap()).unwrap();
        positions[usize::from(position & 3)] = true;
        let coins = || Coins {
            code: bytes(&case["code"]).try_into().unwrap(),
            position,
            nonces: std::array::from_fn(|i| bytes(&case["nonces"][i]).try_into().unwrap()),
        };
        let candidates = decoys.each_ref().map(Vec::as_slice);
        let sealed = key
            .seal_with(&context, &value, candidates, coins())
            .unwrap();
        assert_eq!(sealed.token.as_slice(), bytes(&case["token"]));
        let expected = bytes(&case["record"]);
        assert_eq!(sealed.record.as_slice(), expected, "{}", case["name"]);
        let mut dirty = [0xa5; RECORD_LEN];
        dirty[..value.len()].copy_from_slice(&value);
        let refs = key
            .seal_in_place_with(&context, &mut dirty, value.len(), candidates, Ok(coins()))
            .unwrap();
        assert_eq!(refs.code.as_slice(), bytes(&case["code"]));
        assert_eq!(refs.token.as_slice(), bytes(&case["token"]));
        assert_eq!(dirty.as_slice(), expected, "{}", case["name"]);
        assert_eq!(key.open(&context, &sealed.code, &expected).unwrap(), value);
        let rejected = |r: &[u8]| assert_eq!(key.open(&context, &sealed.code, r), Err(Error));
        for at in [3, 299, 595, 891, 1187] {
            let mut bad = expected.clone();
            bad[at] ^= 1;
            rejected(&bad);
        }
        rejected(&expected[..RECORD_LEN - 1]);
        let mut extended = expected.clone();
        extended.push(0);
        rejected(&extended);
        let mut reordered = expected.clone();
        reordered[4..596].rotate_left(296);
        rejected(&reordered);
        assert_eq!(key.open(b"other", &sealed.code, &expected), Err(Error));
        assert_eq!(
            MasterKey::new([99; 32]).open(&context, &sealed.code, &expected),
            Err(Error)
        );
        let mut other = sealed.code;
        other[0] ^= 1;
        assert_eq!(key.open(&context, &other, &expected), Err(Error));
    }
    assert!(positions.into_iter().all(|p| p));
}

#[test]
fn failed_random_draw_and_repeated_nonce_clear_the_record() {
    let coins = || Coins {
        code: [0; 32],
        position: 2,
        nonces: [[1; 24]; 4],
    };
    let key = MasterKey::new([0; 32]);
    assert!(key
        .seal_with(b"ctx", b"value", [b"other"; 3], coins())
        .is_err());
    for draw in [Err(Error), Ok(coins())] {
        let mut record = [0xa5; RECORD_LEN];
        assert!(key
            .seal_in_place_with(b"ctx", &mut record, 5, [b"other"; 3], draw)
            .is_err());
        assert_eq!(record, [0; RECORD_LEN]);
    }
}
