//! A fake program for a test.

use std::path::Path;

/// Make `path` a program that runs `script`, whose first line names `sh` or `python3`. `path` is a
/// symlink to a committed fixture and never a freshly written executable: while another test thread
/// forks, the child holds a file that is open for writing, and to run that file fails with ETXTBSY.
pub fn fake_exe(path: &Path, script: &str) {
    let mut beside = path.as_os_str().to_owned();
    beside.push(".script");
    std::fs::write(beside, script).unwrap();
    let fixture = Path::new(env!("CARGO_MANIFEST_DIR")).join("tests/fixtures/run-beside.sh");
    // A second script for the same name keeps the symlink.
    if path.symlink_metadata().is_err() {
        std::os::unix::fs::symlink(fixture, path).unwrap();
    }
}
