fn main() {
    println!("cargo:rerun-if-changed=build.rs");
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        // Keep the build directory out of the library ID and consumers' load commands.
        println!("cargo:rustc-cdylib-link-arg=-Wl,-install_name,@rpath/libsenuelo_ffi.dylib");
    }
}
