import { useEffect, useRef, useState } from 'react';
import api from '../api/authApi';
import type { AssignmentMapDto, CourierMapDto, RouteMapDto } from '../types/assignment';

interface SimulatorProps {
  isActive: boolean;
  assignments: AssignmentMapDto[];
  couriers: CourierMapDto[];
  routes: RouteMapDto[];
  tickMs?: number;
  speedMultiplier?: number;
  setMapData?: React.Dispatch<React.SetStateAction<any>>;
}

// Helper: Calculate distance between two lat/lng coordinates (Pythagorean)
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number) => {
  return Math.sqrt(Math.pow(lat2 - lat1, 2) + Math.pow(lon2 - lon1, 2));
};

// Dead states that must never keep ghost routes/markers alive on the map or in
// the simulation loop.
const TERMINAL_STATUSES = new Set(['CANCELLED', 'COMPLETED', 'REJECTED', 'DELIVERED', 'FAILED', 'TIMED_OUT']);
const isTerminal = (status?: string) => !!status && TERMINAL_STATUSES.has(status);

// How long a PENDING offer "sits" with a human courier before they decide.
const PENDING_OFFER_TIMEOUT_MS = 15000;
// Probability a human courier rejects a PENDING offer instead of accepting it.
const PENDING_REJECTION_CHANCE = 0.1;

export const useMovementSimulator = ({ isActive, assignments, couriers, routes, tickMs = 1000, speedMultiplier = 1, setMapData }: SimulatorProps) => {
  const [isSimulating, setIsSimulating] = useState(isActive);
  
  // Use a ref to access the latest state inside the setInterval closure
  const dataRef = useRef({ assignments, couriers, routes });
  
  // Track continuous position between backend syncs
  const positionsRef = useRef<Record<string, {lat: number, lng: number}>>({});

  // Track API calls to prevent spamming during React's 8-second polling lag
  const acceptedSetRef = useRef<Set<string>>(new Set());
  const processedStopsRef = useRef<Set<string>>(new Set());

  // Track PENDING offers a courier is still "evaluating": when the offer was
  // first seen and whether the simulated human will reject it.
  const pendingOffersRef = useRef<Record<string, { firstSeen: number; willReject: boolean }>>({});
  
  useEffect(() => {
    dataRef.current = { assignments, couriers, routes };
  }, [assignments, couriers, routes]);

  useEffect(() => {
    setIsSimulating(isActive);
  }, [isActive]);

  useEffect(() => {
    if (!isSimulating) return undefined;

    const intervalId = window.setInterval(async () => {
      const { couriers } = dataRef.current;
      // Terminal filter: drop dead assignments/routes so ghost routes and
      // orphaned markers never linger in the simulation loop.
      const assignments = dataRef.current.assignments.filter(a => !isTerminal(a.status));
      const routes = dataRef.current.routes.filter(r => !isTerminal(r.status));
      const positionUpdates: { id: string, lat: number, lng: number }[] = [];

      // 1a. Forced dispatch (ASSIGNED): 100% auto-accept immediately, no timeout.
      const forcedAssignments = assignments.filter(a => a.status === 'ASSIGNED');
      for (const assignment of forcedAssignments) {
        if (acceptedSetRef.current.has(assignment.assignmentId)) continue;

        try {
          acceptedSetRef.current.add(assignment.assignmentId);
          console.log(`[Simulator] Courier ${assignment.courierId} force-accepting ASSIGNED ${assignment.assignmentId}`);
          await api.post(`/api/v1/logistics/assignments/${assignment.assignmentId}/accept`);
          console.log(`[Simulator] Courier ${assignment.courierId} ACCEPTED (forced) ${assignment.assignmentId}`);

          // Mutate the local reference so the next phase starts moving immediately
          // instead of waiting 8 seconds for the next React poll
          assignment.status = 'ACCEPTED';
        } catch (error: any) {
          acceptedSetRef.current.delete(assignment.assignmentId); // Allow retry on failure
          console.error('[Simulator] Failed to accept assignment:', error.response?.data || error.message || error);
        }
      }

      // 1b. PENDING offers: simulate a human courier evaluating the offer with a
      // 15s timeout and a 10% chance of rejection.
      const pendingAssignments = assignments.filter(a => a.status === 'PENDING');
      for (const assignment of pendingAssignments) {
        if (acceptedSetRef.current.has(assignment.assignmentId)) continue;

        // First sighting: start the evaluation timer and roll for rejection.
        let offer = pendingOffersRef.current[assignment.assignmentId];
        if (!offer) {
          offer = { firstSeen: Date.now(), willReject: Math.random() < PENDING_REJECTION_CHANCE };
          pendingOffersRef.current[assignment.assignmentId] = offer;
          console.log(`[Simulator] Courier ${assignment.courierId} evaluating PENDING ${assignment.assignmentId} (willReject=${offer.willReject})`);
          continue;
        }

        // Still within the 15s evaluation window — keep waiting.
        if (Date.now() - offer.firstSeen < PENDING_OFFER_TIMEOUT_MS) continue;

        // Decision time. Mark processed so we don't re-fire on the next tick.
        acceptedSetRef.current.add(assignment.assignmentId);

        if (offer.willReject) {
          try {
            console.log(`[Simulator] Courier ${assignment.courierId} REJECTING PENDING ${assignment.assignmentId}`);
            await api.post(`/api/v1/logistics/assignments/${assignment.assignmentId}/reject`, {
              reason: 'Courier declined the offer',
            });
            assignment.status = 'REJECTED';
          } catch (error: any) {
            acceptedSetRef.current.delete(assignment.assignmentId); // Allow retry on failure
            console.error('[Simulator] Failed to reject assignment:', error.response?.data || error.message || error);
          }
        } else {
          try {
            console.log(`[Simulator] Courier ${assignment.courierId} accepting PENDING ${assignment.assignmentId}`);
            await api.post(`/api/v1/logistics/assignments/${assignment.assignmentId}/accept`);
            assignment.status = 'ACCEPTED';
          } catch (error: any) {
            acceptedSetRef.current.delete(assignment.assignmentId); // Allow retry on failure
            console.error('[Simulator] Failed to accept assignment:', error.response?.data || error.message || error);
          }
        }
      }

      // 2. Move Couriers based on their ACTIVE route
      for (const courier of couriers) {
        if (!courier.lat || !courier.lng) continue;

        // Find the active route for this courier
        const route = routes.find(r => r.courierId === courier.courierId && r.status === 'ACTIVE');
        if (!route || route.stops.length === 0) {
          delete positionsRef.current[courier.courierId];
          continue;
        }

        // Find the active stop for this courier's route
        const activeStop = route.stops.find(s => s.status === 'PENDING' || s.status === 'ARRIVED');
        if (!activeStop) {
          delete positionsRef.current[courier.courierId];
          continue; 
        }

        // Find the assignment associated with this stop
        const assignment = assignments.find(a => a.orderId === activeStop.orderId && a.courierId === courier.courierId);
        if (!assignment) continue;

        // STRICT MOVEMENT GATE
        if (assignment.status === 'PENDING' || assignment.status === 'ASSIGNED') {
          continue;
        }

        const targetLat = activeStop.lat;
        const targetLng = activeStop.lng;
        
        const localPos = positionsRef.current[courier.courierId];
        const currentLat = localPos ? localPos.lat : courier.lat;
        const currentLng = localPos ? localPos.lng : courier.lng;

        console.log(`[Sim] Target evaluated:`, targetLat, targetLng);

        // Calculate distance and this tick's step length.
        const dist = calculateDistance(currentLat, currentLng, targetLat, targetLng);
        const moveDist = 0.0001 * speedMultiplier;

        // Arrival: either we're within the ~20m threshold, OR the next step would
        // reach/overshoot the target. Without the second check, a large
        // speedMultiplier makes the courier overshoot every tick and oscillate
        // back and forth around the stop, never landing inside the threshold.
        if (dist < 0.0002 || dist <= moveDist) {
          positionsRef.current[courier.courierId] = { lat: targetLat, lng: targetLng };
          positionUpdates.push({ id: courier.courierId, lat: targetLat, lng: targetLng });
          
          const stopKey = `${assignment.assignmentId}-${activeStop.type}`;
          if (processedStopsRef.current.has(stopKey)) {
             // CRITICAL RETURN: Visually freeze the courier at the destination
             continue; 
          }

          console.log(`[Sim] Courier arrived at stop. Firing API and waiting.`);
          processedStopsRef.current.add(stopKey);

          try {
            await api.put(`/api/v1/logistics/couriers/${courier.courierId}/location`, {
              latitude: targetLat,
              longitude: targetLng,
              isOnline: true
            });

            if (activeStop.type === 'PICKUP' && assignment.status === 'ACCEPTED') {
              console.log(`[Simulator] Courier ${courier.courierId} arrived at PICKUP for ${assignment.orderId}`);
              await api.patch(`/api/v1/logistics/assignments/${assignment.assignmentId}/status`, { newStatus: 'PICKED_UP' });
              
              // Mutate locally to immediately unlock next stop without 8-second poll delay
              assignment.status = 'PICKED_UP';
              activeStop.status = 'COMPLETED';
              
              setTimeout(async () => {
                try {
                  await api.patch(`/api/v1/logistics/assignments/${assignment.assignmentId}/status`, { newStatus: 'IN_TRANSIT' });
                  assignment.status = 'IN_TRANSIT'; // Mutate locally
                } catch (e: any) {
                  console.error('[Simulator] Failed IN_TRANSIT transition', e.response?.data || e.message || e);
                }
              }, 1000);

            } else if (activeStop.type === 'DROPOFF' && (assignment.status === 'IN_TRANSIT' || assignment.status === 'PICKED_UP')) {
              console.log(`[Simulator] Courier ${courier.courierId} arrived at DROPOFF for ${assignment.orderId}`);
              await api.patch(`/api/v1/logistics/assignments/${assignment.assignmentId}/status`, { newStatus: 'ARRIVED' });
              assignment.status = 'ARRIVED';
              
              let code = null;
              for (let i = 0; i < 10; i++) {
                try {
                  const { data: otpData } = await api.get(`/api/v1/orders/${assignment.orderId}/delivery-confirmation-code`);
                  code = otpData.data?.confirmationCode || otpData.confirmationCode;
                  if (code) break;
                } catch (e: any) {
                  if (e.response?.data?.code === 'INVALID_STATUS') {
                    // Wait 1 second for the async event to propagate and the order to transition to DELIVERY_CONFIRMATION_PENDING
                    await new Promise(res => setTimeout(res, 1000));
                  } else {
                    throw e;
                  }
                }
              }

              if (code) {
                console.log(`[Simulator] Courier ${courier.courierId} verifying OTP ${code} for ${assignment.orderId}`);
                await api.post(`/api/v1/logistics/assignments/${assignment.assignmentId}/verify-delivery-code`, {
                  confirmationCode: code
                });
                
                // Mutate locally to mark the route and assignment visually done
                activeStop.status = 'COMPLETED';
                assignment.status = 'DELIVERED';
                
                delete positionsRef.current[courier.courierId];
              } else {
                throw new Error("Timed out waiting for delivery confirmation code.");
              }
            }
          } catch (error: any) {
            processedStopsRef.current.delete(stopKey); // Allow retry if failed
            console.error('[Simulator] Failed to update assignment status:', error.response?.data || error.message || error);
          }
          
          // CRITICAL RETURN: Ensure we don't do further math
          continue;
        } else {
          // Trigonometry Math (Anti-Teleportation)
          const dx = targetLng - currentLng;
          const dy = targetLat - currentLat;
          const angle = Math.atan2(dy, dx);

          const newLat = currentLat + Math.sin(angle) * moveDist;
          const newLng = currentLng + Math.cos(angle) * moveDist;
          
          console.log(`[Sim] Math calculated: Moving from [${currentLat}, ${currentLng}] to [${newLat}, ${newLng}]`);
          
          positionsRef.current[courier.courierId] = { lat: newLat, lng: newLng };
          positionUpdates.push({ id: courier.courierId, lat: newLat, lng: newLng });

          try {
            await api.put(`/api/v1/logistics/couriers/${courier.courierId}/location`, {
              latitude: newLat,
              longitude: newLng,
              isOnline: true
            });

            const liveStr = localStorage.getItem('seeded_couriers_live');
            if (liveStr) {
               const live = JSON.parse(liveStr);
               const idx = live.findIndex((c: any) => c.id === courier.courierId);
               if (idx >= 0) {
                 live[idx].lat = newLat;
                 live[idx].lng = newLng;
                 localStorage.setItem('seeded_couriers_live', JSON.stringify(live));
               }
            }
          } catch (error: any) {
            console.error('[Simulator] Failed to move courier:', error.response?.data || error.message || error);
          }
        }
      }

      // Functional state update to resolve React Closure Trap
      if (positionUpdates.length > 0 && setMapData) {
        setMapData((prev: any) => {
          if (!prev) return prev;
          const newCouriers = [...prev.couriers];
          let changed = false;
          positionUpdates.forEach(update => {
            const idx = newCouriers.findIndex(c => c.courierId === update.id);
            if (idx >= 0) {
              newCouriers[idx] = { ...newCouriers[idx], lat: update.lat, lng: update.lng };
              changed = true;
            }
          });
          if (!changed) return prev;
          return { ...prev, couriers: newCouriers };
        });
      }

    }, tickMs);
    return () => clearInterval(intervalId);
  }, [isSimulating, tickMs, speedMultiplier, setMapData]);

  return { isSimulating, setIsSimulating };
};
