//! Independent seat assignments with replacement. See docs/decoys.md.

use senuelo::{Error, MasterKey};

fn draw_seat() -> Result<[u8; 2], Error> {
    let mut byte = [0u8];
    getrandom::fill(&mut byte).map_err(|_| Error)?;
    let index = byte[0] % 64;
    Ok([b'A' + index / 8, b'1' + index % 8])
}

fn main() -> Result<(), Error> {
    let key = MasterKey::generate()?;
    let context = b"simulation/7/draw/42/seat";
    let assigned = draw_seat()?;
    let decoys = [draw_seat()?, draw_seat()?, draw_seat()?];
    let sealed = key.seal_v2(
        context,
        &assigned,
        &decoys.each_ref().map(|seat| seat.as_slice()),
    )?;
    let recovered = key.open_v2(context, &sealed.code, &sealed.record)?;
    assert_eq!(recovered, assigned);
    println!("Verified one synthetic seat assignment.");
    Ok(())
}
