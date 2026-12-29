use super::*;
use serde_json::Value;

fn bytes(value: &Value) -> Vec<u8> {
    hex::decode(value.as_str().unwrap()).unwrap()
}

#[test]
fn independent_v1_fixtures() {
    let fixture: Value = serde_json::from_str(include_str!("../tests/v1.json")).unwrap();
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
        assert_eq!(
            key.open_any(&context, &sealed.code, &expected).unwrap(),
            value
        );
        assert_eq!(key.open_v2(&context, &sealed.code, &expected), Err(Error));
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

#[test]
fn independent_v2_fixtures() {
    let fixture: Value = serde_json::from_str(include_str!("../tests/v2.json")).unwrap();
    assert_eq!(fixture["version"], 2);
    let cases = fixture["cases"].as_array().unwrap();
    assert_eq!(cases.len(), 4);
    for case in cases {
        let key = MasterKey::new(bytes(&case["key"]).try_into().unwrap());
        let context = bytes(&case["context"]);
        let value = bytes(&case["value"]);
        let code = bytes(&case["code"]).try_into().unwrap();
        let decoys: Vec<_> = case["decoys"]
            .as_array()
            .unwrap()
            .iter()
            .map(bytes)
            .collect();
        let inputs: Vec<_> = decoys.iter().map(Vec::as_slice).collect();
        let mut draws = bytes(&case["code"]);
        for nonce in case["nonces"].as_array().unwrap() {
            draws.extend(bytes(nonce));
        }
        for byte in case["position_bytes"].as_array().unwrap() {
            draws.push(u8::try_from(byte.as_u64().unwrap()).unwrap());
        }
        let mut cursor = draws.as_slice();
        let mut record = vec![0xa5; v2::record_len(inputs.len()).unwrap()];
        record[..value.len()].copy_from_slice(&value);
        let refs = key
            .write_v2(&context, &mut record, value.len(), &inputs, |dest| {
                std::io::Read::read_exact(&mut cursor, dest).map_err(|_| Error)
            })
            .unwrap();
        assert!(cursor.is_empty());
        assert_eq!(refs.code, code);
        assert_eq!(refs.token.as_slice(), bytes(&case["token"]));
        assert_eq!(refs.token, key.lookup_v2(&context, &code).unwrap());
        assert_eq!(record, bytes(&case["record"]), "{}", case["name"]);
        assert_eq!(key.open_any(&context, &code, &record).unwrap(), value);
        assert_eq!(key.open(&context, &code, &record), Err(Error));
        assert_eq!(key.open_v2(b"other", &code, &record), Err(Error));
        for index in 0..=inputs.len() {
            let tag = 5 + (index + 1) * SLOT_LEN - 1;
            record[tag] ^= 1;
            assert_eq!(key.open_any(&context, &code, &record), Err(Error));
            record[tag] ^= 1;
        }
    }
}
