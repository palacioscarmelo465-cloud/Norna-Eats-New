export interface LatLngLiteral {
  lat: number;
  lng: number;
}

export type CuisineCategory =
  | 'All'
  | 'Burgers'
  | 'BBQ'
  | 'Pizza'
  | 'Tacos'
  | 'Chicken'
  | 'Bowls';

export interface MenuChoice {
  name: string;
  priceDelta: number;
}

export interface MenuOptionGroup {
  label: string;
  required?: boolean;
  choices: MenuChoice[];
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  popular?: boolean;
  calories?: number;
  options?: MenuOptionGroup[];
}

export interface Restaurant {
  id: string;
  name: string;
  cuisine: Exclude<CuisineCategory, 'All'>;
  city: string;
  neighborhood: string;
  address: string;
  rating: number;
  reviewCount: number;
  etaMinutes: [number, number];
  deliveryFee: number;
  imageUrl: string;
  coordinates: LatLngLiteral;
  defaultDropoff: {
    label: string;
    address: string;
    coordinates: LatLngLiteral;
  };
  routeWaypoints: LatLngLiteral[];
  menu: MenuItem[];
}

export interface CartItem {
  cartItemId: string;
  restaurantId: string;
  restaurantName: string;
  item: MenuItem;
  quantity: number;
  selectedChoices: Record<string, string>;
  extraPrice: number;
  specialNote: string;
}

export interface CourierProfile {
  id: string;
  name: string;
  rating: number;
  totalDeliveries: number;
  vehicle: string;
  licensePlate: string;
  phone: string;
  avatarInitials: string;
}

export type OrderStatus =
  | 'confirmed'
  | 'preparing'
  | 'picked_up'
  | 'en_route'
  | 'nearby'
  | 'delivered';

export interface ChatMessage {
  id: string;
  sender: 'customer' | 'courier';
  text: string;
  timestamp: string;
}

export type PackageSizeId = 'small_envelope' | 'medium_box' | 'large_parcel';

export type PackageCategory =
  | 'Documents & Keys'
  | 'Electronics'
  | 'Gifts & Parcels'
  | 'Retail & Groceries';

export interface PackageDeliveryDetails {
  packageSize: PackageSizeId;
  packageSizeLabel: string;
  maxWeightLbs: number;
  category: PackageCategory;
  fragile: boolean;
  cityLabel: string;
  pickupContactName: string;
  pickupContactPhone: string;
  dropoffContactName: string;
  dropoffContactPhone: string;
  instructions: string;
}

export interface OrderRecord {
  id: string;
  orderType: 'food' | 'package';
  pickupTitle: string;
  pickupAddress: string;
  pickupCoords: LatLngLiteral;
  dropoffCoords: LatLngLiteral;
  imageUrl?: string;
  restaurant?: Restaurant;
  packageDetails?: PackageDeliveryDetails;
  items: CartItem[];
  subtotal: number;
  deliveryFee: number;
  serviceFee: number;
  tipAmount: number;
  total: number;
  dropoffAddress: string;
  dropoffNote: string;
  dropoffOption: 'Leave at door' | 'Meet at door' | 'Meet at lobby';
  status: OrderStatus;
  courier: CourierProfile;
  progress: number; // 0 to 1 along route
  routePath: LatLngLiteral[];
  placedAt: string;
  messages: ChatMessage[];
  customerRating?: number;
}

export interface PromoOffer {
  code: string;
  title: string;
  subtitle: string;
  sponsorLabel: string;
  restaurantId?: string;
  discountType: 'free_delivery' | 'flat_off' | 'percent_off';
  amount: number;
  minSubtotal: number;
  imageUrl?: string;
}

export interface AppUserAccount {
  uid: string;
  displayName: string;
  email: string;
  photoUrl?: string;
  phone: string;
  defaultAddress: string;
  savedCity: string;
  authMode: 'google' | 'local';
}

export type AppView = 'storefront' | 'packages' | 'tracker' | 'orders' | 'login';
