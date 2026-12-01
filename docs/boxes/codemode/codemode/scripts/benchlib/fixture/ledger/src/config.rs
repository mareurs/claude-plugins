//! Retry settings: defaults, and an override from the environment.

pub const DEFAULT_BASE_MS: u64 = 250;
pub const DEFAULT_CAP_MS: u64 = 1_500;
pub const DEFAULT_RETRIES: u32 = 5;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct Config {
    pub base_ms: u64,
    pub cap_ms: u64,
    pub retries: u32,
}

impl Default for Config {
    fn default() -> Config {
        Config { base_ms: DEFAULT_BASE_MS, cap_ms: DEFAULT_CAP_MS, retries: DEFAULT_RETRIES }
    }
}

impl Config {
    /// Override from LEDGER_BASE_MS, LEDGER_CAP_MS and LEDGER_RETRIES; a value that does not parse is ignored.
    pub fn from_env() -> Config {
        let mut c = Config::default();
        if let Some(v) = std::env::var("LEDGER_BASE_MS").ok().and_then(|s| s.parse().ok()) {
            c.base_ms = v;
        }
        if let Some(v) = std::env::var("LEDGER_CAP_MS").ok().and_then(|s| s.parse().ok()) {
            c.cap_ms = v;
        }
        if let Some(v) = std::env::var("LEDGER_RETRIES").ok().and_then(|s| s.parse().ok()) {
            c.retries = v;
        }
        c
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults() {
        let c = Config::default();
        assert_eq!((c.base_ms, c.cap_ms, c.retries), (250, 1_500, 5));
    }
}
