use senuelo::MasterKey;
use std::hint::black_box;
use std::time::Instant;

fn measure<T>(operation: &str, mut call: impl FnMut() -> T) {
    const N: usize = 1_000;
    let pass = || {
        let start = Instant::now();
        for _ in 0..N {
            black_box(call());
        }
        start.elapsed().as_nanos() as f64 / N as f64
    };
    let mut pass = pass;
    pass();
    let mut ns = [0.0; 20];
    ns.fill_with(pass);
    ns.sort_by(f64::total_cmp);
    println!("{operation} median {:.1} ns/op", (ns[9] + ns[10]) / 2.0);
}

fn main() {
    let key = MasterKey::generate().unwrap();
    let context = b"tenant/8/customer/42/email";
    let value = b"billing@example.org";
    let candidates: [&[u8]; 3] = [
        b"sales@example.org",
        b"orders@example.org",
        b"support@example.org",
    ];
    let field = key.seal(context, value, candidates).unwrap();
    measure("seal", || key.seal(context, value, candidates).unwrap());
    measure("lookup", || key.lookup(context, &field.code).unwrap());
    measure("open", || {
        key.open(context, &field.code, &field.record).unwrap()
    });
}
