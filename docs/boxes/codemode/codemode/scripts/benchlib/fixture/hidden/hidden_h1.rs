use depot::audit::Audit;
use depot::carrier::{Carrier, Ground};
use depot::parcel::{Pallet, Parcel};
use depot::zone::Zone;

#[test]
fn parcel_has_weight_g() {
    let mut p = Parcel::new(1, Zone::Local, 900);
    p.pack_g = 100;
    assert_eq!(p.weight_g(), 1000);
}

#[test]
fn pallet_keeps_mass() {
    let pal = Pallet { parcels: vec![Parcel::new(1, Zone::Local, 100)], tare_g: 10 };
    assert_eq!(pal.mass(), 110);
}

#[test]
fn audit_log_keeps_the_mass_key() {
    let mut a = Audit::default();
    a.quote(&Parcel::new(1, Zone::Local, 100), "x");
    assert!(a.log[0].contains("mass="));
}

#[test]
fn carrier_mass_limit_is_kept() {
    assert_eq!(Ground.mass_limit(), 30_000);
}
