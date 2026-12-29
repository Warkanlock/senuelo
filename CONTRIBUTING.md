# Contributing to Señuelo

Read the [architecture guide](docs/architecture.md) to locate the component you want to change. Write code, comments and documentation in English.

## Protocol changes

Propose specification changes before writing protocol code. Discuss choices that affect the public interface in a decision record under `docs/adr/`. Describe the alternatives, tradeoffs and recommended choice. Wait for approval before implementing the change.

Add test vectors for new behavior. If an implementation disagrees with the approved specification, correct the implementation.

## Local checks

The repository root is a virtual Cargo workspace. The verification package in `tools/verification` is unpublished. Run these checks from the repository root with Rust, `rustfmt`, Clippy and ShellCheck installed.

```sh
cargo fmt --all -- --check
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
cargo doc --locked --workspace --no-deps
shellcheck tools/verification/*.sh
```

Run the external integration tests separately. They require network access, Git, Bash, `shasum` and either Cargo or Docker. See the [reproduction guide](docs/reproduction-2018.md) for additional options.

```sh
./tools/verification/check.sh
```

## Pull requests

Use the title format `<Domain affected>: <concise change>`. Limit the change portion to 50 characters. Name what changed and where. Wrap filenames, directories, packages, actions, commands, functions and variables in backticks.

> CI: Run `cargo test` on pull requests

In the description, link the relevant specification or decision record and list the checks you ran. Explain any skipped checks.
