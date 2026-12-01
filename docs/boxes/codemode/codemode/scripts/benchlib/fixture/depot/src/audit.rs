//! An audit log of prices.
use crate::carrier::Carrier;
use crate::money::Cents;
use crate::parcel::Parcel;
use crate::rate::cost;

#[derive(Default)]
pub struct Audit {
    pub log: Vec<String>,
}

impl Audit {
    /// Record the price of a parcel under a label.
    pub fn quote(&mut self, p: &Parcel, label: &str) -> Cents {
        let c = cost(p);
        self.log.push(format!("{} id={} mass={} cost={}", label, p.id, p.mass(), c.0));
        c
    }
}

/// Record every parcel and return the sum of their prices.
pub fn log_all(a: &mut Audit, ps: &[Parcel]) -> Cents {
    ps.iter().fold(Cents::ZERO, |acc, p| acc.plus(a.quote(p, "base")))
}

/// One line for a report: the carrier name and its price.
pub fn report_line(p: &Parcel, c: &dyn Carrier) -> String {
    format!("{}: {}", c.name(), c.quote(p).0)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::zone::Zone;

    #[test]
    fn log_all_sums() {
        let mut a = Audit::default();
        let ps = vec![Parcel::new(1, Zone::Local, 100), Parcel::new(2, Zone::Local, 200)];
        assert_eq!(log_all(&mut a, &ps), Cents(1000));
        assert_eq!(a.log.len(), 2);
    }
}
