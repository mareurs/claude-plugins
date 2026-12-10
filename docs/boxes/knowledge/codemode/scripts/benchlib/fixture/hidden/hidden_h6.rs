use depot::carrier::{all_carriers, Carrier, Rail};
use depot::money::Cents;
use depot::parcel::Parcel;
use depot::zone::Zone;

#[test]
fn rail_quotes_eighty_percent_with_a_floor() {
    assert_eq!(Rail.quote(&Parcel::new(1, Zone::Local, 500)), Cents(500));
    assert_eq!(Rail.quote(&Parcel::new(2, Zone::World, 6000)), Cents(5200));
}

#[test]
fn rail_limit_and_name() {
    assert_eq!(Rail.mass_limit(), 50_000);
    assert_eq!(Rail.name(), "rail");
}

#[test]
fn rail_is_registered_last() {
    let cs = all_carriers();
    let names: Vec<&str> = cs.iter().map(|c| c.name()).collect();
    assert_eq!(names, vec!["ground", "air", "sea", "courier", "rail"]);
}
