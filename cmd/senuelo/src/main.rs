#[cfg(unix)]
mod unix;

use std::process::ExitCode;

fn main() -> ExitCode {
    #[cfg(unix)]
    match unix::run() {
        Ok(()) => return ExitCode::SUCCESS,
        // Nothing ran, so the message can name the mistake.
        Err(error) if error.is::<unix::UsageError>() => {
            eprintln!("senuelo: {error}");
            return ExitCode::from(2);
        }
        Err(_) => eprintln!("senuelo: field operation failed"),
    }

    #[cfg(not(unix))]
    eprintln!("senuelo: the command requires Unix file permissions");
    ExitCode::FAILURE
}
