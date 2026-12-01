//! Carriers: each quotes a price for a parcel. `cheapest` and `quote_all` ask them through the trait.
use crate::money::Cents;
use crate::parcel::Parcel;
use crate::rate::cost;
use crate::zone::Zone;

pub trait Carrier {
    fn name(&self) -> &'static str;
    fn quote(&self, p: &Parcel) -> Cents;
    /// The heaviest parcel the carrier takes, in grams.
    fn mass_limit(&self) -> i64 {
        30_000
    }
}

pub struct Ground;
pub struct Air;
pub struct Sea;
pub struct Courier {
    pub rush: bool,
}

impl Carrier for Ground {
    fn name(&self) -> &'static str {
        "ground"
    }
    fn quote(&self, p: &Parcel) -> Cents {
        cost(p)
    }
}

impl Carrier for Air {
    fn name(&self) -> &'static str {
        "air"
    }
    fn quote(&self, p: &Parcel) -> Cents {
        cost(p).pct(140)
    }
    fn mass_limit(&self) -> i64 {
        20_000
    }
}

impl Carrier for Sea {
    fn name(&self) -> &'static str {
        "sea"
    }
    fn quote(&self, p: &Parcel) -> Cents {
        let c = cost(p);
        if p.zone == Zone::World {
            c.pct(60)
        } else {
            c.pct(70)
        }
    }
    fn mass_limit(&self) -> i64 {
        1_000_000
    }
}

impl Carrier for Courier {
    fn name(&self) -> &'static str {
        "courier"
    }
    fn quote(&self, p: &Parcel) -> Cents {
        let c = cost(p);
        if self.rush {
            c.pct(200)
        } else {
            c.pct(120)
        }
    }
}

pub fn all_carriers() -> Vec<Box<dyn Carrier>> {
    vec![Box::new(Ground), Box::new(Air), Box::new(Sea), Box::new(Courier { rush: false })]
}

/// The cheapest carrier that can take the parcel, with its price.
pub fn cheapest(p: &Parcel, cs: &[Box<dyn Carrier>]) -> Option<(&'static str, Cents)> {
    cs.iter().filter(|c| c.mass_limit() >= p.mass()).map(|c| (c.name(), c.quote(p))).min_by_key(|(_, q)| *q)
}

/// Every carrier's name with its price for the parcel.
pub fn quote_all(p: &Parcel, cs: &[Box<dyn Carrier>]) -> Vec<(&'static str, Cents)> {
    cs.iter().map(|c| (c.name(), c.quote(p))).collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn parcel() -> Parcel {
        Parcel::new(1, Zone::Local, 3000)
    }

    #[test]
    fn ground_matches_cost() {
        assert_eq!(Ground.quote(&parcel()), cost(&parcel()));
    }

    #[test]
    fn air_costs_more_than_ground() {
        assert!(Air.quote(&parcel()) > Ground.quote(&parcel()));
    }

    #[test]
    fn cheapest_is_sea_for_a_mid_parcel() {
        assert_eq!(cheapest(&parcel(), &all_carriers()), Some(("sea", Cents(980))));
    }

    #[test]
    fn air_refuses_a_heavy_parcel() {
        let heavy = Parcel::new(2, Zone::Local, 25_000);
        let names: Vec<&str> = quote_all(&heavy, &all_carriers()).iter().map(|(n, _)| *n).collect();
        assert!(names.contains(&"air"));
        assert_eq!(cheapest(&heavy, &all_carriers()).map(|(n, _)| n), Some("sea"));
    }
}
