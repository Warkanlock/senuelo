use senuelo::{v2::rows::Policy, Error, MasterKey};

#[test]
fn one_lookup_returns_one_value_at_both_limits() {
    assert!(Policy::new(0).is_err());
    assert!(Policy::new(256).is_err());
    let key = MasterKey::generate().unwrap();
    for count in [1, 3, 255] {
        let policy = Policy::new(count).unwrap();
        assert!(policy.seal(&key, b"locker", b"C01", &[]).is_err());
        let sealed = policy
            .seal(&key, b"locker", b"C01", &vec![b"B23".as_slice(); count])
            .unwrap();
        let mut rows = sealed.rows().to_vec();
        rows.reverse();
        let result = policy.resolve_with(&key, b"locker", &sealed.code, |ids| {
            assert_eq!(ids.len(), count + 1);
            assert!(ids.iter().rev().eq(rows.iter().map(|r| &r.id)));
            Ok(rows)
        });
        assert_eq!(result, Ok(b"C01".to_vec()));
        assert_eq!(
            policy.resolve_with(&key, b"", &sealed.code, |_| panic!(
                "invalid context reached storage"
            )),
            Err(Error)
        );
    }
}

#[test]
fn reject_incomplete_ambiguous_or_substituted_rows() {
    let key = MasterKey::generate().unwrap();
    let policy = Policy::new(3).unwrap();
    let sealed = policy
        .seal(&key, b"locker", b"C01", &[b"B23", b"C01", b"D09"])
        .unwrap();
    let original = sealed.rows().to_vec();
    let reject = |rows| {
        assert_eq!(
            policy.resolve_with(&key, b"locker", &sealed.code, |_| Ok(rows)),
            Err(Error)
        )
    };
    reject(original[1..].to_vec());
    let mut rows = original.clone();
    rows.push(rows[0].clone());
    reject(rows);
    let mut rows = original.clone();
    rows[1] = rows[0].clone();
    reject(rows);
    let mut rows = original.clone();
    rows[1].id[0] ^= 1;
    reject(rows);
    let mut rows = original.clone();
    (rows[0].slot, rows[1].slot) = (rows[1].slot, rows[0].slot);
    reject(rows);
    for i in 0..original.len() {
        let mut rows = original.clone();
        *rows[i].slot.last_mut().unwrap() ^= 1;
        reject(rows);
    }
    assert_eq!(
        policy.resolve_with(&key, b"other", &sealed.code, |_| Ok(original.clone())),
        Err(Error)
    );
    assert_eq!(
        policy.resolve_with(&key, b"locker", &sealed.code, |_| Err(Error)),
        Err(Error)
    );
    assert_eq!(
        Policy::new(2)
            .unwrap()
            .resolve_with(&key, b"locker", &sealed.code, |_| Ok(original)),
        Err(Error)
    );
}
