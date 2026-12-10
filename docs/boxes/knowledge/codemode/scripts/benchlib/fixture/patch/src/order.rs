//! An order: lines, a percentage discount, and the amounts derived from them.
use crate::money::Cents;
use crate::tax::{tax_on, Region};

#[derive(Debug, Clone)]
pub struct Line {
    pub sku: String,
    pub unit: Cents,
    pub qty: i64,
}

#[derive(Debug, Clone)]
pub struct Order {
    pub id: u32,
    pub region: Region,
    pub lines: Vec<Line>,
    pub discount_pct: i64,
}

impl Order {
    pub fn new(id: u32, region: Region) -> Order {
        Order { id, region, lines: Vec::new(), discount_pct: 0 }
    }

    pub fn add_line(&mut self, sku: &str, unit: Cents, qty: i64) {
        self.lines.push(Line { sku: sku.to_string(), unit, qty });
    }

    pub fn subtotal(&self) -> Cents {
        self.lines.iter().fold(Cents::ZERO, |acc, l| acc.plus(l.unit.times(l.qty)))
    }

    pub fn discount(&self) -> Cents {
        Cents(self.subtotal().0 * self.discount_pct / 100)
    }

    pub fn taxable(&self) -> Cents {
        let sub = self.subtotal();
        sub.minus(self.discount())
    }

    pub fn tax(&self) -> Cents {
        tax_on(self.taxable(), self.region)
    }

    pub fn total(&self) -> Cents {
        self.taxable().plus(self.tax())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn sample() -> Order {
        let mut o = Order::new(7, Region::Us);
        o.add_line("pen", Cents(2500), 2);
        o.discount_pct = 10;
        o
    }

    #[test]
    fn subtotal_sums_lines() {
        assert_eq!(sample().subtotal(), Cents(5000));
    }

    #[test]
    fn exact_discount() {
        assert_eq!(sample().discount(), Cents(500));
    }

    #[test]
    fn total_with_tax() {
        assert_eq!(sample().total(), Cents(4871));
    }

    #[test]
    fn empty_order_is_zero() {
        assert_eq!(Order::new(1, Region::Eu).total(), Cents::ZERO);
    }
}
