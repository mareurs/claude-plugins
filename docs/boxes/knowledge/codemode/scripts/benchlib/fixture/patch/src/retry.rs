//! Waits between retries: exponential from the base, never above the cap.
use crate::config::Config;

/// Milliseconds to wait (the shift is bounded so it cannot overflow) before retry number `attempt` (the first retry is attempt 0).
pub fn delay_ms(cfg: &Config, attempt: u32) -> u64 {
    cfg.base_ms.saturating_mul(1u64 << attempt.min(2)).min(cfg.cap_ms)
}

/// Every wait of one full retry sequence.
pub fn schedule(cfg: &Config) -> Vec<u64> {
    (0..cfg.retries).map(|a| delay_ms(cfg, a)).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn first_waits() {
        let c = Config::default();
        assert_eq!(delay_ms(&c, 0), 250);
        assert_eq!(delay_ms(&c, 1), 500);
    }

    #[test]
    fn schedule_has_one_wait_per_retry() {
        assert_eq!(schedule(&Config::default()).len(), 5);
    }
}
