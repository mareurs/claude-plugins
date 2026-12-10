use ledger::{money::Cents, order::Order, tax::Region};

#[test]
fn discount_rounds_half_away_from_zero() {
    let mut o = Order::new(1, Region::Eu);
    o.add_line("x", Cents(1999), 1);
    o.discount_pct = 15;
    assert_eq!(o.discount(), Cents(300));
    let mut p = Order::new(2, Region::Eu);
    p.add_line("y", Cents(1005), 1);
    p.discount_pct = 10;
    assert_eq!(p.discount(), Cents(101));
}
