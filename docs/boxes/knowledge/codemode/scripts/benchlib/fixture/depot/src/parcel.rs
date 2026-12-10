//! A parcel and a pallet of parcels. The mass of a parcel is its net mass plus its packaging.
use crate::zone::Zone;

#[derive(Debug, Clone)]
pub struct Parcel {
    pub id: u32,
    pub zone: Zone,
    pub net_g: i64,
    pub pack_g: i64,
    pub express: bool,
}

impl Parcel {
    pub fn new(id: u32, zone: Zone, net_g: i64) -> Parcel {
        Parcel { id, zone, net_g, pack_g: 0, express: false }
    }

    /// Total mass in grams: net plus packaging.
    pub fn mass(&self) -> i64 {
        self.net_g + self.pack_g
    }
}

#[derive(Debug, Clone, Default)]
pub struct Pallet {
    pub parcels: Vec<Parcel>,
    pub tare_g: i64,
}

impl Pallet {
    /// Mass of the pallet: its tare plus the mass of each parcel.
    pub fn mass(&self) -> i64 {
        self.tare_g + self.parcels.iter().map(|p| p.mass()).sum::<i64>()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parcel_mass_adds_packaging() {
        let mut p = Parcel::new(1, Zone::Local, 900);
        p.pack_g = 150;
        assert_eq!(p.mass(), 1050);
    }

    #[test]
    fn pallet_mass_adds_tare() {
        let pal = Pallet { parcels: vec![Parcel::new(1, Zone::Local, 100), Parcel::new(2, Zone::Local, 200)], tare_g: 25_000 };
        assert_eq!(pal.mass(), 25_300);
    }
}
