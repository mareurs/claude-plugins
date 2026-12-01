//! Prices: the base price by mass bracket, the zone factor and the express surcharge.
use crate::money::Cents;
use crate::parcel::Parcel;

pub const EXPRESS_PCT: i64 = 10;

/// Base price in the local zone. The brackets are: up to and including 1000 g, 2000 g, 5000 g, and above.
pub fn base(grams: i64) -> Cents {
    if grams <= 1000 {
        Cents(500)
    } else if grams <= 2000 {
        Cents(800)
    } else if grams <= 5000 {
        Cents(1400)
    } else {
        Cents(2500)
    }
}

/// Price of a parcel: base price by mass, times the zone factor, plus the express surcharge when it applies.
pub fn cost(p: &Parcel) -> Cents {
    let c = base(p.mass()).pct(p.zone.factor_pct());
    if p.express {
        c.plus(c.pct(EXPRESS_PCT))
    } else {
        c
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::zone::Zone;

    #[test]
    fn light_parcel() {
        assert_eq!(base(500), Cents(500));
    }

    #[test]
    fn mid_parcel() {
        assert_eq!(base(1500), Cents(800));
    }

    #[test]
    fn heavy_parcel() {
        assert_eq!(base(8000), Cents(2500));
    }

    #[test]
    fn bracket_edge_1000() {
        let mut p = Parcel::new(1, Zone::Local, 900);
        p.pack_g = 100;
        assert_eq!(cost(&p), Cents(500));
    }

    #[test]
    fn zone_factor_applies() {
        let p = Parcel::new(2, Zone::National, 500);
        assert_eq!(cost(&p), Cents(650));
    }
}
