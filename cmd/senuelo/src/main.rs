#[cfg(unix)]
mod unix;

use std::process::ExitCode;

fn main() -> ExitCode {
    #[cfg(unix)]
    if unix::run().is_ok() {
        return ExitCode::SUCCESS;
    } else {
        eprintln!("senuelo: field operation failed");
    }

    #[cfg(not(unix))]
    eprintln!("senuelo: the command requires Unix file permissions");
    ExitCode::FAILURE
}
