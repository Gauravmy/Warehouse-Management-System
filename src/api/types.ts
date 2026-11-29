export type Role = "ADMIN" | "AUDITOR" | "TECHNICIAN";

export interface Permissions {
  view_warehouse: boolean;
  inspect_pallets: boolean;
  operate_stock: boolean;
  view_shuttle: boolean;
  manage_shuttle: boolean;
  view_auditor_dashboard: boolean;
  manage_users: boolean;
}

export interface User {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  role: Role;
  is_active: boolean;
  date_joined: string;
  last_login: string | null;
  permissions: Permissions;
}

export interface Pallet {
  id: number;
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  status: "STORED" | "UNLOADED";
  location: string | null;
  last_location_code: string;
  loaded_at: string;
  loaded_by: string | null;
  unloaded_at: string | null;
  unloaded_by: string | null;
}

export interface Movement {
  id: number;
  movement_type: "LOAD" | "UNLOAD";
  pallet_number: string;
  product_name: string;
  quantity: number;
  from_location: string;
  to_location: string;
  performed_by_username: string;
  created_at: string;
  note: string;
}

export interface PalletDetail extends Pallet {
  movements: Movement[];
}

export type LocationState = "FREE" | "OCCUPIED" | "TRANSFER";

export interface Location {
  code: string;
  column: string;
  row: number;
  is_transfer_point: boolean;
  state: LocationState;
  pallet: Pallet | null;
}

export interface Summary {
  capacity: number;
  occupied: number;
  free: number;
  occupancy_percent: number;
  free_percent: number;
}

export interface WarehouseState {
  columns: string[];
  rows: number[];
  locations: Location[];
  summary: Summary;
  server_time: string;
}

export type ShuttleStatus = "IDLE" | "MOVING" | "CHARGING" | "MAINTENANCE" | "ERROR";

export interface Shuttle {
  id: number;
  identifier: string;
  status: ShuttleStatus;
  battery_percent: number;
  current_location: string;
  last_task: string;
  total_moves: number;
  updated_at: string;
}

export interface DashboardData {
  summary: Summary;
  recent_movements: Movement[];
  shuttle: Shuttle | null;
  server_time: string;
}

export interface HistoryPoint {
  date: string;
  capacity: number;
  occupied: number | null;
  free: number | null;
  occupancy_percent: number | null;
  free_percent: number | null;
  source: "live" | "recorded" | "synthetic" | "carried_forward" | "no_data";
}

export interface AuditorData {
  summary: Summary;
  pallets: Pallet[];
  history: HistoryPoint[];
  history_definition: string;
  server_time: string;
}

export interface LoadPalletInput {
  pallet_number: string;
  barcode: string;
  product_name: string;
  quantity: number;
  location: string;
}
