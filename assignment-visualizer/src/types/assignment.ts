export interface CourierMapDto {
  courierId: string;
  name?: string;
  courierType: string;
  companyId?: string;
  lat: number;
  lng: number;
  online: boolean;
  available: boolean;
  employmentStatus?: string;
  currentLoad: number;
  maxCapacity: number;
  activeOrders: number;
  transportType?: string;
  activeAssignmentIds?: string[];
  assignedOrderIds?: string[];
  availabilityStatus?: string;
  locationAgeSeconds?: number;
  currentRouteId?: string;
  nextStopId?: string;
  nextStopType?: string;
  distanceToNextStopMeters?: number;
  progressState?: string;
}

export interface OrderMapDto {
  orderId: string;
  status: string;
  serviceType: string;
  companyId?: string;
  parcelSize?: string;
  pickupLat: number;
  pickupLng: number;
  deliveryLat: number;
  deliveryLng: number;
  assignedCourierId?: string;
  assignmentState?: string;
  activeAssignmentId?: string;
  assignmentPolicy?: string;
  assignmentStatus?: string;
  unassignedReason?: string;
  otpRequired?: boolean;
  waitingForOtp?: boolean;
  canConfirmDelivery?: boolean;
  progressState?: string;
}

export interface RouteStopMapDto {
  stopId: string;
  sequence: number;
  orderId: string;
  type: string;
  status: string;
  lat: number;
  lng: number;
  demandChange: number;
}

export interface RouteMapDto {
  routeId: string;
  courierId: string;
  status: string;
  currentLoad: number;
  maxCapacity: number;
  activeOrders?: number;
  stops: RouteStopMapDto[];
}

export interface AssignmentMapDto {
  assignmentId: string;
  orderId: string;
  courierId: string;
  status: string;
  policy: string;
  score?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AssignmentMapSnapshotResponse {
  generatedAt: string;
  summary?: AssignmentMapSummaryDto;
  scope?: ScopeInfoDto;
  dataSources?: DataSourcesDto;
  couriers: CourierMapDto[];
  orders: OrderMapDto[];
  routes: RouteMapDto[];
  assignments: AssignmentMapDto[];
  selectedOrderId?: string;
  selectedAssignmentId?: string;
}

export interface AssignmentMapSummaryDto {
  totalCouriers: number;
  onlineCouriers: number;
  availableCouriers: number;
  busyCouriers: number;
  totalOrders: number;
  unassignedReadyOrders: number;
  assignmentPendingOrders: number;
  assignedOrders: number;
  pendingOffers: number;
  manualRequiredAssignments: number;
  timedOutAssignments: number;
  rejectedAssignments: number;
  activeRoutes: number;
  completedRoutes: number;
}

export interface ScopeInfoDto {
  cityScope: 'ASTANA' | 'ALMATY' | 'CUSTOM' | string;
  minLat: number;
  minLng: number;
  maxLat: number;
  maxLng: number;
  centerLat: number;
  centerLng: number;
  zoom: number;
}

export interface DataSourcesDto {
  couriers?: string;
  orders?: string;
  routes?: string;
  assignments?: string;
  simulation?: string;
}

export interface CandidatePreviewDto {
  courierId: string;
  courierType: string;
  companyId?: string;
  eligible: boolean;
  score?: number;
  distanceMeters?: number;
  addedDistanceMeters?: number;
  etaSeconds?: number;
  capacityOk: boolean;
  employeePriorityApplied: boolean;
  policy?: string;
  reasons: string[];
  previewStops: RouteStopMapDto[];
}

export interface CandidatePreviewResponse {
  orderId: string;
  winnerCourierId?: string;
  candidates: CandidatePreviewDto[];
}

export interface SimulationStartRequest {
  courierIds: string[];
  assignmentIds: string[];
  routeIds: string[];
  scenarioName?: string;
  allowAllActiveRoutes: boolean;
}

export interface SimulationStatusResponse {
  running: boolean;
  progressState?: string;
  blockedReason?: string;
  startedAt?: string;
  lastStepAt?: string;
  courierIds?: string[];
  assignmentIds?: string[];
  routeIds?: string[];
  scenarioName?: string;
  allowAllActiveRoutes?: boolean;
  currentRouteId?: string;
  currentStopId?: string;
  currentStopType?: string;
  currentAssignmentId?: string;
  currentOrderId?: string;
  otpRequired?: boolean;
  waitingForOtp?: boolean;
  canConfirmDelivery?: boolean;
  distanceToNextStopMeters?: number;
}
