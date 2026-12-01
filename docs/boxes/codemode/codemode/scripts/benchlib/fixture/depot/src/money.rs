//! Money in whole cents.
#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord, Default)]
pub struct Cents(pub i64);

impl Cents {
    pub const ZERO: Cents = Cents(0);

    pub fn plus(self, other: Cents) -> Cents {
        Cents(self.0 + other.0)
    }

    /// This amount times `p` percent, rounded half up (amounts are never negative here).
    pub fn pct(self, p: i64) -> Cents {
        Cents((self.0 * p + 50) / 100)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pct_rounds_half_up() {
        assert_eq!(Cents(5).pct(10), Cents(1));
        assert_eq!(Cents(4).pct(10), Cents(0));
    }

    #[test]
    fn plus_adds() {
        assert_eq!(Cents(2).plus(Cents(3)), Cents(5));
    }
}
