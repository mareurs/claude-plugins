//! Tax rates by region, in basis points.
use crate::money::Cents;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum Region {
    Eu,
    Us,
    Uk,
    Exempt,
}

pub fn rate_bp(region: Region) -> i64 {
    match region {
        Region::Eu => 1900,
        Region::Us => 825,
        Region::Uk => 2000,
        Region::Exempt => 0,
    }
}

pub fn tax_on(amount: Cents, region: Region) -> Cents {
    amount.scale_bp(rate_bp(region))
}

pub fn parse_region(code: &str) -> Option<Region> {
    match code.to_ascii_lowercase().as_str() {
        "eu" => Some(Region::Eu),
        "us" => Some(Region::Us),
        "uk" => Some(Region::Uk),
        "exempt" => Some(Region::Exempt),
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rates() {
        assert_eq!(rate_bp(Region::Us), 825);
        assert_eq!(rate_bp(Region::Exempt), 0);
    }

    #[test]
    fn tax_on_a_round_amount() {
        assert_eq!(tax_on(Cents(10_000), Region::Us), Cents(825));
    }

    #[test]
    fn region_codes() {
        assert_eq!(parse_region("US"), Some(Region::Us));
        assert_eq!(parse_region("xx"), None);
    }
}
