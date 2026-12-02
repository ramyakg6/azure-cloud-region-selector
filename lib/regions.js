// Region catalogue: ARM region name, location, country and EU flag.
// Coordinates are approximate (nearest city) and only used for latency estimates.
const REGIONS = [
  { id: 'centralindia',       name: 'Central India',       place: 'Pune',           country: 'India',          eu: false, lat: 18.52,  lon: 73.86 },
  { id: 'southindia',         name: 'South India',         place: 'Chennai',        country: 'India',          eu: false, lat: 13.08,  lon: 80.27 },
  { id: 'westindia',          name: 'West India',          place: 'Mumbai',         country: 'India',          eu: false, lat: 19.07,  lon: 72.88 },
  { id: 'eastus',             name: 'East US',             place: 'Virginia',       country: 'United States',  eu: false, lat: 37.37,  lon: -79.82 },
  { id: 'eastus2',            name: 'East US 2',           place: 'Virginia',       country: 'United States',  eu: false, lat: 36.67,  lon: -78.39 },
  { id: 'centralus',          name: 'Central US',          place: 'Iowa',           country: 'United States',  eu: false, lat: 41.59,  lon: -93.62 },
  { id: 'southcentralus',     name: 'South Central US',    place: 'Texas',          country: 'United States',  eu: false, lat: 29.42,  lon: -98.49 },
  { id: 'westus2',            name: 'West US 2',           place: 'Washington',     country: 'United States',  eu: false, lat: 47.23,  lon: -119.85 },
  { id: 'westus3',            name: 'West US 3',           place: 'Arizona',        country: 'United States',  eu: false, lat: 33.45,  lon: -112.07 },
  { id: 'canadacentral',      name: 'Canada Central',      place: 'Toronto',        country: 'Canada',         eu: false, lat: 43.65,  lon: -79.38 },
  { id: 'northeurope',        name: 'North Europe',        place: 'Ireland',        country: 'Ireland',        eu: true,  lat: 53.35,  lon: -6.26 },
  { id: 'westeurope',         name: 'West Europe',         place: 'Netherlands',    country: 'Netherlands',    eu: true,  lat: 52.37,  lon: 4.90 },
  { id: 'francecentral',      name: 'France Central',      place: 'Paris',          country: 'France',         eu: true,  lat: 48.86,  lon: 2.35 },
  { id: 'germanywestcentral', name: 'Germany West Central', place: 'Frankfurt',     country: 'Germany',        eu: true,  lat: 50.11,  lon: 8.68 },
  { id: 'swedencentral',      name: 'Sweden Central',      place: 'Gävle',          country: 'Sweden',         eu: true,  lat: 60.67,  lon: 17.14 },
  { id: 'italynorth',         name: 'Italy North',         place: 'Milan',          country: 'Italy',          eu: true,  lat: 45.46,  lon: 9.19 },
  { id: 'uksouth',            name: 'UK South',            place: 'London',         country: 'United Kingdom', eu: false, lat: 51.51,  lon: -0.13 },
  { id: 'southeastasia',      name: 'Southeast Asia',      place: 'Singapore',      country: 'Singapore',      eu: false, lat: 1.35,   lon: 103.82 },
  { id: 'eastasia',           name: 'East Asia',           place: 'Hong Kong',      country: 'Hong Kong',      eu: false, lat: 22.32,  lon: 114.17 },
  { id: 'japaneast',          name: 'Japan East',          place: 'Tokyo',          country: 'Japan',          eu: false, lat: 35.68,  lon: 139.69 },
  { id: 'koreacentral',       name: 'Korea Central',       place: 'Seoul',          country: 'South Korea',    eu: false, lat: 37.57,  lon: 126.98 },
  { id: 'australiaeast',      name: 'Australia East',      place: 'Sydney',         country: 'Australia',      eu: false, lat: -33.87, lon: 151.21 },
  { id: 'uaenorth',           name: 'UAE North',           place: 'Dubai',          country: 'UAE',            eu: false, lat: 25.27,  lon: 55.30 },
  { id: 'southafricanorth',   name: 'South Africa North',  place: 'Johannesburg',   country: 'South Africa',   eu: false, lat: -26.20, lon: 28.05 },
  { id: 'brazilsouth',        name: 'Brazil South',        place: 'São Paulo',      country: 'Brazil',         eu: false, lat: -23.55, lon: -46.63 },
];

// Data-residency requirements the user can pick. A region "complies" if the predicate is true.
const RESIDENCY = {
  any:    { label: 'No restriction',                      test: () => true },
  india:  { label: 'India only (in-country data)',        test: r => r.country === 'India' },
  eu:     { label: 'European Union (GDPR / EU boundary)', test: r => r.eu },
  uk:     { label: 'United Kingdom',                      test: r => r.country === 'United Kingdom' },
  us:     { label: 'United States',                       test: r => r.country === 'United States' },
  canada: { label: 'Canada',                              test: r => r.country === 'Canada' },
  apac:   { label: 'Asia-Pacific (excl. India)',          test: r => ['Singapore', 'Hong Kong', 'Japan', 'South Korea', 'Australia'].includes(r.country) },
};

// Where the user is calling from (used for latency estimates).
const CITIES = {
  bengaluru:    { label: 'Bengaluru',     lat: 12.97, lon: 77.59 },
  delhi:        { label: 'Delhi',         lat: 28.61, lon: 77.21 },
  mumbai:       { label: 'Mumbai',        lat: 19.08, lon: 72.88 },
  chennai:      { label: 'Chennai',       lat: 13.08, lon: 80.27 },
  hyderabad:    { label: 'Hyderabad',     lat: 17.39, lon: 78.49 },
  london:       { label: 'London',        lat: 51.51, lon: -0.13 },
  paris:        { label: 'Paris',         lat: 48.86, lon: 2.35 },
  newyork:      { label: 'New York',      lat: 40.71, lon: -74.01 },
  sanfrancisco: { label: 'San Francisco', lat: 37.77, lon: -122.42 },
  toronto:      { label: 'Toronto',       lat: 43.65, lon: -79.38 },
  singapore:    { label: 'Singapore',     lat: 1.35,  lon: 103.82 },
  tokyo:        { label: 'Tokyo',         lat: 35.68, lon: 139.69 },
  sydney:       { label: 'Sydney',        lat: -33.87, lon: 151.21 },
  dubai:        { label: 'Dubai',         lat: 25.27, lon: 55.30 },
  saopaulo:     { label: 'São Paulo',     lat: -23.55, lon: -46.63 },
  johannesburg: { label: 'Johannesburg',  lat: -26.20, lon: 28.05 },
};

module.exports = { REGIONS, RESIDENCY, CITIES };
