use depot::money::Cents;
use depot::rate::base;

#[test]
fn brackets_include_their_upper_limit() {
    assert_eq!(base(999), Cents(500));
    assert_eq!(base(1000), Cents(500));
    assert_eq!(base(1001), Cents(800));
    assert_eq!(base(2000), Cents(800));
    assert_eq!(base(2001), Cents(1400));
    assert_eq!(base(5000), Cents(1400));
    assert_eq!(base(5001), Cents(2500));
}
