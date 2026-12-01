//! Plain-text rendering of an order.
use crate::money::format_cents;
use crate::order::Order;

pub fn render(order: &Order) -> String {
    let mut buf = String::new();
    buf.push_str(&format!("Order #{}\n", order.id));
    for l in &order.lines {
        buf.push_str(&format!(
            "{:<8} {:>3} x {:>8} = {:>9}\n",
            l.sku,
            l.qty,
            format_cents(l.unit),
            format_cents(l.unit.times(l.qty))
        ));
    }
    buf.push_str(&format!("subtotal {:>9}\n", format_cents(order.subtotal())));
    if order.discount_pct > 0 {
        buf.push_str(&format!("discount {:>9}\n", format_cents(order.discount())));
    }
    buf.push_str(&format!("tax      {:>9}\n", format_cents(order.tax())));
    buf.push_str(&format!("total    {:>9}\n", format_cents(order.total())));
    buf
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::money::Cents;
    use crate::tax::Region;

    #[test]
    fn render_lists_lines_and_total() {
        let mut o = Order::new(7, Region::Us);
        o.add_line("pen", Cents(2500), 2);
        o.discount_pct = 10;
        let text = render(&o);
        assert!(text.starts_with("Order #7\n"));
        assert!(text.contains("50.00"));
        assert!(text.contains("48.71"));
    }
}
