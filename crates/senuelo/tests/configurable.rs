use senuelo::{v2, Error, MasterKey, MAX_VALUE_LEN};

#[test]
fn sizes_and_limits() {
    for count in 1..=255 {
        let size = v2::record_len(count).unwrap();
        assert_eq!(size, 5 + (1 + count) * 296);
        let mut skeleton = vec![0; size];
        skeleton[..4].copy_from_slice(b"SNL\x02");
        skeleton[4] = count as u8;
        assert_eq!(v2::decoy_count(&skeleton), Ok(count));
        assert_eq!(v2::decoy_count(&skeleton[1..]), Err(Error));
    }
    assert_eq!(v2::MAX_RECORD_LEN, 75781);
    for invalid in [0, 256, usize::MAX] {
        assert_eq!(v2::record_len(invalid), Err(Error));
    }
    let key = MasterKey::new([7; 32]);
    for count in [0, 256] {
        assert!(key
            .seal_v2(b"ctx", b"val", &vec![b"".as_slice(); count])
            .is_err());
    }
    let too_long = [0; MAX_VALUE_LEN + 1];
    assert!(key.seal_v2(b"ctx", &too_long, &[b"x"]).is_err());
    assert!(key.seal_v2(b"ctx", b"x", &[&too_long]).is_err());
    assert!(key.seal_v2(b"", b"x", &[b"y"]).is_err());
    assert!(key.seal_v2(&[0; 65536], b"x", &[b"y"]).is_err());
    let mut exact = [0x7f; 597];
    let references = key
        .seal_in_place_v2(b"ctx", &mut exact, 1, &[b"x"])
        .unwrap();
    assert_eq!(
        key.open_v2(b"ctx", &references.code, &exact).unwrap(),
        [0x7f]
    );
    for (size, len) in [(0, 0), (1, 1), (596, 1), (597, 254), (598, 1)] {
        let mut record = vec![0x7f; size];
        assert!(key
            .seal_in_place_v2(b"ctx", &mut record, len, &[b"x"])
            .is_err());
        assert!(record.iter().all(|&b| b == 0));
    }
}

#[test]
fn authenticated_count_and_strict_dispatch() {
    let key = MasterKey::new([3; 32]);
    let ctx = b"booking/21/seat";
    let sealed = key.seal_v2(ctx, b"A1", &[b"B2", b"C3"]).unwrap();
    assert_ne!(key.lookup(ctx, &sealed.code).unwrap(), sealed.token);
    let reject = |bytes: &[u8]| assert_eq!(key.open_any(ctx, &sealed.code, bytes), Err(Error));
    let mut record = sealed.record;
    for n in [0, 1, 2, 3, 4, 5, record.len() - 1] {
        reject(&record[..n]);
    }
    record.push(0);
    reject(&record);
    record.pop();
    for version in [0, 1, 3, 255] {
        record[3] = version;
        reject(&record);
    }
    record[3] = 2;
    record[4] = 1;
    record.truncate(v2::record_len(1).unwrap());
    assert_eq!(v2::decoy_count(&record), Ok(1));
    reject(&record);
}

#[test]
fn bounded_full_record_read() {
    let key = MasterKey::generate().unwrap();
    let ctx = vec![0xff; 65535];
    let value = [42; MAX_VALUE_LEN];
    for count in [1, 2, 3, 4, 127, 128, 254, 255] {
        let decoys: Vec<&[u8]> = vec![&value; count];
        let sealed = key.seal_v2(&ctx, &value, &decoys).unwrap();
        assert_eq!(v2::decoy_count(&sealed.record), Ok(count));
        assert_eq!(
            key.open_v2(&ctx, &sealed.code, &sealed.record).unwrap(),
            value
        );
        let received = key
            .resolve_with_v2(&ctx, &sealed.code, |token| {
                assert_eq!(token, &sealed.token);
                Ok(sealed.record)
            })
            .unwrap();
        assert_eq!(received, value);
    }
    assert_eq!(
        key.resolve_with_v2(b"", &[1; 32], |_| panic!("unexpected fetch")),
        Err(Error)
    );
}
