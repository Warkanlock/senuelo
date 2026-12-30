use senuelo_recovery::{backup, encode_package, release, restore, Manifest};
use serde_json::Value;

const KEY: [u8; 32] = [0x91; 32];
const WRAP: [[u8; 32]; 3] = [[0x0a; 32], [0x0b; 32], [0x0c; 32]];
const SCOPE: &[u8] = b"north/epoch/7";

fn bytes(value: &Value) -> Vec<u8> {
    hex::decode(value.as_str().unwrap()).unwrap()
}

#[test]
fn independent_packages_open_and_every_pair_restores_the_fixture_key() {
    let fixture: Value = serde_json::from_str(include_str!("recovery.json")).unwrap();
    let scope = bytes(&fixture["scope"]);
    let manifest = Manifest::parse(&bytes(&fixture["manifest"])).unwrap();
    let mut releases = Vec::new();
    for holder in fixture["holders"].as_array().unwrap() {
        let index = holder["holder"].as_u64().unwrap() as u8;
        let wrapping = bytes(&holder["wrapping_key"]).try_into().unwrap();
        let mut package = bytes(&holder["package"]);
        assert_eq!(package.len(), manifest.package_len());
        let opened = release(&manifest, &scope, index, &wrapping, &package).unwrap();
        assert_eq!(opened.as_slice(), bytes(&holder["release"]));
        let (first, rest) = package[32..].split_at_mut(328);
        first.swap_with_slice(&mut rest[..328]);
        assert_eq!(
            release(&manifest, &scope, index, &wrapping, &package).unwrap(),
            opened
        );
        releases.push(opened);
    }
    for [a, b] in [[0, 1], [1, 2], [2, 0]] {
        let key = restore(
            &manifest,
            &scope,
            [releases[a].as_slice(), releases[b].as_slice()],
        )
        .unwrap();
        assert_eq!(key.as_slice(), bytes(&fixture["key"]));
    }
}

#[test]
fn independent_keys_and_count_limits_are_enforced() {
    let keys = WRAP.each_ref();
    for invalid in [0, 256, usize::MAX] {
        assert!(backup(&KEY, SCOPE, invalid, keys).is_err());
    }
    for bad in [b"".as_slice(), &[1; 1025]] {
        assert!(backup(&KEY, bad, 1, keys).is_err());
    }
    for i in 0..3 {
        let mut reused = keys;
        reused[i] = &KEY;
        assert!(backup(&KEY, SCOPE, 1, reused).is_err());
        reused[i] = keys[(i + 1) % 3];
        assert!(backup(&KEY, SCOPE, 1, reused).is_err());
    }
    for count in [1, 3, 255] {
        let scope = &[9; 1024];
        let set = backup(&KEY, scope, count, keys).unwrap();
        let opened = [0, 2].map(|i| {
            let package = encode_package(&set.packages[i]);
            assert_eq!(package.len(), 32 + 328 * (count + 1));
            release(&set.manifest, scope, (i + 1) as u8, keys[i], &package).unwrap()
        });
        let result = restore(&set.manifest, scope, [&*opened[0], &*opened[1]]).unwrap();
        assert_eq!(*result, KEY);
    }
}

#[test]
fn release_requires_every_row_and_the_expected_holder() {
    let set = backup(&KEY, SCOPE, 2, WRAP.each_ref()).unwrap();
    let package = encode_package(&set.packages[0]);
    let open = |input: &[u8]| release(&set.manifest, SCOPE, 1, &WRAP[0], input);
    for i in [0, 32, 32 + 328, package.len() - 1] {
        assert!(open(&package[..i]).is_err());
    }
    let mut duplicate = package.clone();
    duplicate.copy_within(32..32 + 328, 32 + 328);
    assert!(open(&duplicate).is_err());
    for i in 0..3 {
        let mut corrupted = package.clone();
        corrupted[32 + (i + 1) * 328 - 1] ^= 1;
        assert!(open(&corrupted).is_err());
    }
    for holder in [0, 2, 4] {
        assert!(release(&set.manifest, SCOPE, holder, &WRAP[0], &package).is_err());
    }
    assert!(release(&set.manifest, SCOPE, 1, &WRAP[2], &package).is_err());
    assert!(release(&set.manifest, b"south/epoch/7", 1, &WRAP[0], &package).is_err());
    let mut appended = package;
    appended.push(0);
    assert!(open(&appended).is_err());
}

#[test]
fn pinned_manifest_binds_the_key_epoch_and_release_set() {
    let first = backup(&KEY, SCOPE, 2, WRAP.each_ref()).unwrap();
    let second = backup(&KEY, SCOPE, 2, WRAP.each_ref()).unwrap();
    let m = &first.manifest;
    let [a, b] = [0, 1].map(|i| {
        release(
            m,
            SCOPE,
            (i + 1) as u8,
            &WRAP[i],
            &encode_package(&first.packages[i]),
        )
        .unwrap()
    });
    let c = release(
        &second.manifest,
        SCOPE,
        3,
        &WRAP[2],
        &encode_package(&second.packages[2]),
    )
    .unwrap();
    let pair = [a.as_slice(), b.as_slice()];
    assert!(restore(m, b"north/epoch/8", pair).is_err());
    assert!(restore(m, SCOPE, [&*a, &*c]).is_err());
    assert!(restore(m, SCOPE, [&*b, &*b]).is_err());
    assert!(restore(m, SCOPE, [&a[..64], &*b]).is_err());
    for index in [0, 32, 64] {
        let mut changed = *a;
        changed[index] ^= 1;
        assert!(restore(m, SCOPE, [&changed, &*b]).is_err());
    }
    assert!(Manifest::parse(&m.as_bytes()[..164]).is_err());
    for index in [0, 3, 4] {
        let mut bytes = *m.as_bytes();
        bytes[index] = 0;
        assert!(Manifest::parse(&bytes).is_err());
    }
    for index in [4, 5, 37, 69, 101] {
        let mut bytes = *m.as_bytes();
        bytes[index] ^= 1;
        let changed = Manifest::parse(&bytes).unwrap();
        assert!(restore(&changed, SCOPE, pair).is_err());
    }
    let mut bytes = *m.as_bytes();
    bytes[69] ^= 1;
    assert!(release(
        &Manifest::parse(&bytes).unwrap(),
        SCOPE,
        1,
        &WRAP[0],
        &encode_package(&first.packages[0])
    )
    .is_err());
}
