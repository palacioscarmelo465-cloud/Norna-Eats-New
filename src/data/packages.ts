import {LatLngLiteral, PackageCategory, PackageSizeId} from '../types/delivery';

export interface PackageSizeTier {
  id: PackageSizeId;
  label: string;
  dimensions: string;
  maxWeightLbs: number;
  baseFare: number;
}

export const PACKAGE_SIZE_TIERS: PackageSizeTier[] = [
  {
    id: 'small_envelope',
    label: 'Small Envelope',
    dimensions: 'Up to 12" × 9" · Keys, docs, mailers',
    maxWeightLbs: 2,
    baseFare: 6.99,
  },
  {
    id: 'medium_box',
    label: 'Medium Box',
    dimensions: 'Up to 16" × 12" × 10" · Shoeboxes, gifts',
    maxWeightLbs: 15,
    baseFare: 10.99,
  },
  {
    id: 'large_parcel',
    label: 'Large Parcel',
    dimensions: 'Up to 24" × 18" × 16" · Luggage, gear',
    maxWeightLbs: 40,
    baseFare: 16.99,
  },
];

export const PACKAGE_CATEGORIES: PackageCategory[] = [
  'Documents & Keys',
  'Electronics',
  'Gifts & Parcels',
  'Retail & Groceries',
];

export interface PackageHubPreset {
  city: string;
  pickupLabel: string;
  pickupAddress: string;
  pickupCoords: LatLngLiteral;
  dropoffLabel: string;
  dropoffAddress: string;
  dropoffCoords: LatLngLiteral;
  routeWaypoints: LatLngLiteral[];
}

export const PACKAGE_CITY_PRESETS: PackageHubPreset[] = [
  {
    city: 'Austin, TX',
    pickupLabel: 'South Congress Depot',
    pickupAddress: '1408 S Congress Ave, Austin, TX 78704',
    pickupCoords: {lat: 30.2492, lng: -97.7498},
    dropoffLabel: 'Downtown Austin Loft',
    dropoffAddress: '401 Congress Ave, Apt 6B, Austin, TX 78701',
    dropoffCoords: {lat: 30.2665, lng: -97.7435},
    routeWaypoints: [
      {lat: 30.2492, lng: -97.7498},
      {lat: 30.2528, lng: -97.7488},
      {lat: 30.2571, lng: -97.7475},
      {lat: 30.2618, lng: -97.7456},
      {lat: 30.2665, lng: -97.7435},
    ],
  },
  {
    city: 'New York, NY',
    pickupLabel: 'West Village Studio',
    pickupAddress: '284 Bleecker St, New York, NY 10014',
    pickupCoords: {lat: 40.7324, lng: -74.0033},
    dropoffLabel: 'SoHo Office',
    dropoffAddress: '118 Mercer St, Floor 4, New York, NY 10012',
    dropoffCoords: {lat: 40.7243, lng: -73.9985},
    routeWaypoints: [
      {lat: 40.7324, lng: -74.0033},
      {lat: 40.7302, lng: -74.0018},
      {lat: 40.7278, lng: -74.0004},
      {lat: 40.7259, lng: -73.9993},
      {lat: 40.7243, lng: -73.9985},
    ],
  },
  {
    city: 'Los Angeles, CA',
    pickupLabel: 'Silver Lake Storefront',
    pickupAddress: '3512 Sunset Blvd, Los Angeles, CA 90026',
    pickupCoords: {lat: 34.0886, lng: -118.2768},
    dropoffLabel: 'Echo Park Residence',
    dropoffAddress: '1620 Echo Park Ave, Los Angeles, CA 90026',
    dropoffCoords: {lat: 34.0781, lng: -118.2586},
    routeWaypoints: [
      {lat: 34.0886, lng: -118.2768},
      {lat: 34.0859, lng: -118.2721},
      {lat: 34.0831, lng: -118.2674},
      {lat: 34.0804, lng: -118.2627},
      {lat: 34.0781, lng: -118.2586},
    ],
  },
  {
    city: 'Chicago, IL',
    pickupLabel: 'Fulton Market Loft',
    pickupAddress: '842 W Fulton Market, Chicago, IL 60607',
    pickupCoords: {lat: 41.8867, lng: -87.6494},
    dropoffLabel: 'River North Lobby',
    dropoffAddress: '350 N Orleans St, Suite 410, Chicago, IL 60654',
    dropoffCoords: {lat: 41.8886, lng: -87.6368},
    routeWaypoints: [
      {lat: 41.8867, lng: -87.6494},
      {lat: 41.8872, lng: -87.6461},
      {lat: 41.8877, lng: -87.6429},
      {lat: 41.8882, lng: -87.6396},
      {lat: 41.8886, lng: -87.6368},
    ],
  },
  {
    city: 'Boston, MA',
    pickupLabel: 'Back Bay Reception',
    pickupAddress: '219 Newbury St, Boston, MA 02116',
    pickupCoords: {lat: 42.3497, lng: -71.0806},
    dropoffLabel: 'Beacon Hill Brownstone',
    dropoffAddress: '74 Chestnut St, Boston, MA 02108',
    dropoffCoords: {lat: 42.3571, lng: -71.0691},
    routeWaypoints: [
      {lat: 42.3497, lng: -71.0806},
      {lat: 42.3516, lng: -71.0778},
      {lat: 42.3536, lng: -71.0748},
      {lat: 42.3555, lng: -71.0718},
      {lat: 42.3571, lng: -71.0691},
    ],
  },
];
