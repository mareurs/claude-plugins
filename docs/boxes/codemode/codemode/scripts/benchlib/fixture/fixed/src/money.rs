//! Money in whole cents.

#[derive(Debug, Clone, Copy, PartialEq, Eq, PartialOrd, Ord)]
pub struct Cents(pub i64);

impl Cents {
    pub const ZERO: Cents = Cents(0);

    pub fn from_dollars(d: f64) -> Cents {
        Cents((d * 100.0).round() as i64)
    }

    pub fn plus(self, other: Cents) -> Cents {
        Cents(self.0 + other.0)
    }

    pub fn minus(self, other: Cents) -> Cents {
        Cents(self.0 - other.0)
    }

    pub fn times(self, qty: i64) -> Cents {
        Cents(self.0 * qty)
    }

    /// Scale by a rate in basis points (1 bp = 0.01 %), rounding half away from zero.
    pub fn scale_bp(self, bp: i64) -> Cents {
        let n = self.0 * bp;
        let half = 5_000;
        Cents(if n >= 0 { (n + half) / 10_000 } else { (n - half) / 10_000 })
    }
}

/// Render as `12.34`, with a leading `-` for a negative amount.
pub fn format_cents(c: Cents) -> String {
    let sign = if c.0 < 0 { "-" } else { "" };
    let a = c.0.abs();
    format!("{}{}.{:02}", sign, a / 100, a % 100)
}

/// Parse `12.34`, `12` or `-0.05`.
pub fn parse_cents(s: &str) -> Option<Cents> {
    let s = s.trim();
    let (neg, body) = match s.strip_prefix('-') {
        Some(rest) => (true, rest),
        None => (false, s),
    };
    let (whole, frac) = match body.split_once('.') {
        Some((w, f)) => (w, f),
        None => (body, "0"),
    };
    if whole.is_empty() || frac.is_empty() || frac.len() > 2 {
        return None;
    }
    let w: i64 = whole.parse().ok()?;
    let mut f: i64 = frac.parse().ok()?;
    if frac.len() == 1 {
        f *= 10;
    }
    let v = w * 100 + f;
    Some(Cents(if neg { -v } else { v }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn format_whole_and_fraction() {
        assert_eq!(format_cents(Cents(1234)), "12.34");
        assert_eq!(format_cents(Cents(5)), "0.05");
    }

    #[test]
    fn format_negative_over_a_dollar() {
        assert_eq!(format_cents(Cents(-150)), "-1.50");
    }

    #[test]
    fn negative_under_a_dollar() {
        assert_eq!(format_cents(Cents(-5)), "-0.05");
    }

    #[test]
    fn parse_forms() {
        assert_eq!(parse_cents("12.34"), Some(Cents(1234)));
        assert_eq!(parse_cents("12"), Some(Cents(1200)));
        assert_eq!(parse_cents("-0.05"), Some(Cents(-5)));
        assert_eq!(parse_cents("1.234"), None);
    }

    #[test]
    fn scale_rounds_half_away_from_zero() {
        assert_eq!(Cents(1999).scale_bp(1500), Cents(300));
        assert_eq!(Cents(-1999).scale_bp(1500), Cents(-300));
    }
}
