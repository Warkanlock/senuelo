//! Compare the complete in-memory seal and open calls in one release binary.
use senuelo::{v2, MasterKey};
use std::{hint::black_box, time::Instant};

const VALUE: &[u8] = b"billing@example.org";
const CONTEXT: &[u8] = b"tenant/8/customer/42/email";
const OPERATIONS: usize = 128;

fn measure<T>(
    seal: impl Fn() -> T,
    open: impl Fn(&T) -> Vec<u8>,
    checked_len: impl Fn(&T) -> usize,
) -> (usize, u128, u128) {
    let mut records = Vec::with_capacity(OPERATIONS);
    let mut values = Vec::with_capacity(OPERATIONS);
    let start = Instant::now();
    for _ in 0..OPERATIONS {
        records.push(black_box(seal()));
    }
    let write = start.elapsed();
    let start = Instant::now();
    for record in &records {
        values.push(black_box(open(record)));
    }
    let read = start.elapsed();

    assert!(values.iter().all(|value| value == VALUE));
    let mut lengths = records.iter().map(checked_len);
    let bytes = lengths.next().unwrap();
    assert!(lengths.all(|len| len == bytes));
    (bytes, write.as_nanos(), read.as_nanos())
}

fn main() {
    let addresses: Vec<_> = (0..255)
        .map(|i| format!("team{i:03}@example.org"))
        .collect();
    let decoys: Vec<_> = addresses.iter().map(String::as_bytes).collect();
    let mut profiles = [
        (1, 3),
        (2, 1),
        (2, 3),
        (2, 7),
        (2, 15),
        (2, 31),
        (2, 63),
        (2, 127),
        (2, 255),
    ];

    println!("run,batch,version,decoys,record_bytes,operations,seal_ns,open_ns");
    for run in 1..=9 {
        let key = MasterKey::generate().unwrap();
        // Batch zero warms each profile. Each then occupies each position once.
        for batch in 0..=profiles.len() {
            for (version, count) in profiles {
                let inputs = &decoys[..count];
                let (bytes, write, read) = if version == 1 {
                    let fixed = inputs.try_into().unwrap();
                    measure(
                        || key.seal(CONTEXT, VALUE, fixed).unwrap(),
                        |r| key.open(CONTEXT, &r.code, &r.record).unwrap(),
                        |r| {
                            assert_eq!(key.lookup(CONTEXT, &r.code).unwrap(), r.token);
                            r.record.len()
                        },
                    )
                } else {
                    let expected = v2::record_len(count).unwrap();
                    measure(
                        || key.seal_v2(CONTEXT, VALUE, inputs).unwrap(),
                        |r| key.open_v2(CONTEXT, &r.code, &r.record).unwrap(),
                        |r| {
                            assert_eq!(key.lookup_v2(CONTEXT, &r.code).unwrap(), r.token);
                            assert_eq!(r.record.len(), expected);
                            assert_eq!(usize::from(r.record[4]), count);
                            r.record.len()
                        },
                    )
                };
                if batch > 0 {
                    println!("{run},{batch},{version},{count},{bytes},{OPERATIONS},{write},{read}");
                }
            }
            profiles.rotate_left(1);
        }
    }
}
