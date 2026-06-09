import React from 'react';
import { CircleMarker, MapContainer, Marker, Polyline, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import type { AssignmentMapDto, CourierMapDto, OrderMapDto, RouteMapDto, CandidatePreviewDto, ScopeInfoDto } from '../types/assignment';
import L from 'leaflet';

// Fix for default markers
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// Custom colored icons
const createIcon = (color: string) => {
  return new L.Icon({
    iconUrl: `https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-${color}.png`,
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41],
    popupAnchor: [1, -34],
    shadowSize: [41, 41]
  });
};

// Dead states whose routes/assignments must be filtered out so ghost routes
// and orphaned markers do not stay on the map forever.
const TERMINAL_STATUSES = new Set(['CANCELLED', 'COMPLETED', 'REJECTED', 'DELIVERED', 'FAILED', 'TIMED_OUT']);
const isTerminal = (status?: string) => !!status && TERMINAL_STATUSES.has(status);

const greenIcon = createIcon('green');
const blueIcon = createIcon('blue');
const redIcon = createIcon('red');
const orangeIcon = createIcon('orange');
const yellowIcon = createIcon('yellow');
const greyRouteColor = '#64748b';
const selectedRouteColor = '#2563eb';
const previewRouteColor = '#7c3aed';
const assignmentLinkColor = '#a855f7';

interface MapBoundsProps {
  scope?: ScopeInfoDto;
}

const MapBounds: React.FC<MapBoundsProps> = ({ scope }) => {
  const map = useMap();
  React.useEffect(() => {
    if (!scope) return;
    map.fitBounds(
      [
        [scope.minLat, scope.minLng],
        [scope.maxLat, scope.maxLng],
      ],
      { padding: [24, 24] }
    );
  }, [map, scope]);
  return null;
};

interface AssignmentMapProps {
  couriers: CourierMapDto[];
  orders: OrderMapDto[];
  routes: RouteMapDto[];
  assignments?: AssignmentMapDto[];
  preview?: CandidatePreviewDto;
  scope?: ScopeInfoDto;
  selectedOrderId?: string;
  selectedCourierId?: string;
  selectedRouteId?: string;
  selectedStopId?: string;
  showAssignmentLinks?: boolean;
  onOrderSelect: (orderId: string) => void;
  onCourierSelect?: (courierId: string) => void;
  onRouteSelect?: (routeId: string) => void;
  onAssignmentSelect?: (assignmentId: string) => void;
}

const AssignmentMap: React.FC<AssignmentMapProps> = ({
  couriers,
  orders,
  routes,
  assignments = [],
  preview,
  scope,
  selectedOrderId,
  selectedCourierId,
  selectedRouteId,
  selectedStopId,
  showAssignmentLinks = true,
  onOrderSelect,
  onCourierSelect,
  onRouteSelect,
  onAssignmentSelect,
}) => {
  const centerLat = scope?.centerLat || Number(import.meta.env.VITE_DEFAULT_CENTER_LAT) || 51.1694;
  const centerLng = scope?.centerLng || Number(import.meta.env.VITE_DEFAULT_CENTER_LNG) || 71.4491;
  const zoom = scope?.zoom || Number(import.meta.env.VITE_DEFAULT_ZOOM) || 12;
  const selectedRoute = routes.find(route => route.routeId === selectedRouteId);

  return (
    <MapContainer center={[centerLat, centerLng]} zoom={zoom} style={{ height: '100%', width: '100%' }}>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* Render Orders (Pickups and Deliveries) */}
      {orders.filter(order => !isTerminal(order.status)).map(order => (
        <React.Fragment key={order.orderId}>
          <Marker 
            position={[order.pickupLat, order.pickupLng]} 
            icon={selectedOrderId === order.orderId ? yellowIcon : redIcon}
            eventHandlers={{ click: () => onOrderSelect(order.orderId) }}
          >
            <Popup>
              <strong>Pickup: {order.orderId}</strong><br/>
              Status: {order.status}<br/>
              Type: {order.serviceType}<br/>
              Assignment: {order.assignmentStatus || order.assignmentState || '-'}<br/>
              Courier: {order.assignedCourierId?.substring(0, 8) || '-'}
            </Popup>
          </Marker>
          <Marker 
            position={[order.deliveryLat, order.deliveryLng]} 
            icon={selectedOrderId === order.orderId ? yellowIcon : orangeIcon}
            eventHandlers={{ click: () => onOrderSelect(order.orderId) }}
          >
            <Popup>
              <strong>Delivery: {order.orderId}</strong><br/>
              Status: {order.status}<br/>
              OTP: {order.waitingForOtp ? 'Waiting' : order.otpRequired ? 'Required' : 'No'}<br/>
              Progress: {order.progressState || '-'}
            </Popup>
          </Marker>
          
          {/* Line connecting pickup to delivery for visual clarity */}
          {selectedOrderId === order.orderId && (
            <Polyline 
              positions={[[order.pickupLat, order.pickupLng], [order.deliveryLat, order.deliveryLng]]} 
              color="#d97706" 
              weight={5}
              dashArray="5, 10" 
            />
          )}
        </React.Fragment>
      ))}

      {/* Render Couriers */}
      {couriers.map(courier => {
        const icon = selectedCourierId === courier.courierId
          ? yellowIcon
          : courier.courierType === 'EMPLOYEE' ? greenIcon : blueIcon;
        return (
          <Marker
            key={courier.courierId}
            position={[courier.lat, courier.lng]}
            icon={icon}
            eventHandlers={{ click: () => onCourierSelect?.(courier.courierId) }}
          >
            <Popup>
              <strong>{courier.name || courier.courierId.substring(0, 8)}</strong><br/>
              Type: {courier.courierType}<br/>
              Load: {courier.currentLoad} / {courier.maxCapacity}<br/>
              Online: {courier.online ? 'Yes' : 'No'}<br/>
              Availability: {courier.availabilityStatus || '-'}<br/>
              Route: {courier.currentRouteId?.substring(0, 8) || '-'}<br/>
              Next stop: {courier.nextStopType || '-'}<br/>
              Distance to next: {courier.distanceToNextStopMeters != null ? `${Math.round(courier.distanceToNextStopMeters)}m` : '-'}
            </Popup>
          </Marker>
        );
      })}

      {/* Render Existing Routes */}
      {routes.filter(route => !isTerminal(route.status)).map(route => {
        const courier = couriers.find(c => c.courierId === route.courierId);
        if (route.stops.length === 0) return null;
        
        const positions: [number, number][] = courier ? [[courier.lat, courier.lng]] : [];
        // Sort stops by sequence
        const sortedStops = [...route.stops].sort((a, b) => a.sequence - b.sequence);
        sortedStops.forEach(stop => {
          positions.push([stop.lat, stop.lng]);
        });

        return (
          <Polyline 
            key={route.routeId} 
            positions={positions} 
            color={route.routeId === selectedRouteId ? selectedRouteColor : greyRouteColor} 
            weight={route.routeId === selectedRouteId ? 6 : 3}
            eventHandlers={{ click: () => onRouteSelect?.(route.routeId) }}
          />
        );
      })}

      {!isTerminal(selectedRoute?.status) && selectedRoute?.stops.map(stop => {
        const isFocused = stop.stopId === selectedStopId || stop.orderId === selectedOrderId;
        const stopColor = stop.type === 'PICKUP' ? '#dc2626' : '#d97706';
        return (
          <CircleMarker
            key={`selected-stop-${stop.stopId}`}
            center={[stop.lat, stop.lng]}
            radius={isFocused ? 10 : 7}
            pathOptions={{
              color: isFocused ? '#facc15' : stopColor,
              fillColor: isFocused ? '#facc15' : stopColor,
              fillOpacity: 0.9,
              weight: isFocused ? 4 : 2,
            }}
          >
            <Tooltip direction="top" offset={[0, -8]} opacity={1} permanent={isFocused}>
              {`${stop.sequence}. ${stop.type}`}
            </Tooltip>
            <Popup>
              <strong>{stop.type} stop</strong><br/>
              Stop: {stop.stopId}<br/>
              Sequence: {stop.sequence}<br/>
              Order: {stop.orderId}<br/>
              Status: {stop.status}
            </Popup>
          </CircleMarker>
        );
      })}

      {/* Render Assignment Linkage Markers */}
      {showAssignmentLinks && assignments.filter(a => a.status === 'PENDING' || a.status === 'ACCEPTED').map(assignment => {
        const courier = couriers.find(c => c.courierId === assignment.courierId);
        const order = orders.find(o => o.orderId === assignment.orderId);
        if (!courier || !order) return null;

        const midLat = (courier.lat + order.pickupLat) / 2;
        const midLng = (courier.lng + order.pickupLng) / 2;

        return (
          <React.Fragment key={`assign-link-${assignment.assignmentId}`}>
            <Polyline
              positions={[[courier.lat, courier.lng], [order.pickupLat, order.pickupLng]]}
              color="blue"
              weight={2}
              dashArray="5, 10"
              opacity={0.6}
              eventHandlers={{ click: () => onAssignmentSelect?.(assignment.assignmentId) }}
            />
            <CircleMarker
              center={[midLat, midLng]}
              radius={5}
              pathOptions={{ color: assignmentLinkColor, fillColor: assignmentLinkColor, fillOpacity: 0.8, weight: 1 }}
            >
              <Tooltip direction="top" offset={[0, -6]} opacity={0.95}>
                {`Assignment ${assignment.assignmentId.substring(0, 8)}`}<br />
                {`${assignment.status} · ${assignment.policy}`}
              </Tooltip>
              <Popup>
                <strong>Assignment</strong><br/>
                ID: {assignment.assignmentId.substring(0, 8)}<br/>
                Order: {assignment.orderId.substring(0, 8)}<br/>
                Courier: {assignment.courierId.substring(0, 8)}<br/>
                Status: {assignment.status}<br/>
                Policy: {assignment.policy}<br/>
                Score: {assignment.score?.toFixed(2) || '-'}
              </Popup>
            </CircleMarker>
          </React.Fragment>
        );
      })}

      {/* Render Preview Route */}
      {preview && preview.previewStops.length > 0 && (
        (() => {
          const courier = couriers.find(c => c.courierId === preview.courierId);
          if (!courier) return null;

          const positions: [number, number][] = [[courier.lat, courier.lng]];
          const sortedStops = [...preview.previewStops].sort((a, b) => a.sequence - b.sequence);
          sortedStops.forEach(stop => {
            positions.push([stop.lat, stop.lng]);
          });

          return (
            <Polyline 
              positions={positions} 
              color={previewRouteColor} 
              weight={5}
              dashArray="10, 10"
            />
          );
        })()
      )}
    </MapContainer>
  );
};

export default AssignmentMap;
