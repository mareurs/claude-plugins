use ledger::{money::Cents, order::Order, tax::Region};

#[test]
fn remove_line_drops_every_line_of_the_sku() {
    let mut o = Order::new(1, Region::Us);
    o.add_line("a", Cents(100), 1);
    o.add_line("b", Cents(200), 2);
    o.add_line("a", Cents(100), 3);
    assert!(o.remove_line("a"));
    assert_eq!(o.lines.len(), 1);
    assert_eq!(o.subtotal(), Cents(400));
    assert!(!o.remove_line("zzz"));
    assert_eq!(o.lines.len(), 1);
}
