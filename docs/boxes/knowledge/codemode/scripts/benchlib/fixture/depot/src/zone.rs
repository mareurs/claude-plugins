//! Delivery zones and their price factor.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Zone {
    Local,
    National,
    Europe,
    World,
}

impl Zone {
    /// Price factor in percent of the local price.
    pub fn factor_pct(self) -> i64 {
        match self {
            Zone::Local => 100,
            Zone::National => 130,
            Zone::Europe => 180,
            Zone::World => 260,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn world_is_dearest() {
        assert!(Zone::World.factor_pct() > Zone::Europe.factor_pct());
    }
}
