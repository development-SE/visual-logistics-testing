import React, { useCallback, useEffect, useMemo, useState } from 'react';
import AssignmentMap from '../components/AssignmentMap';
import CandidateTable from '../components/CandidateTable';
import Legend from '../components/Legend';
import RouteStopTable from '../components/RouteStopTable';
import {
  getAssignmentMap,
  getSimulationStatus,
  previewAssignment,
  resetDebugData,
  seedScenario,
  startSimulation,
  stepSimulation,
  stopSimulation,
  triggerRealAssignment,
  type AssignmentMapQuery,
} from '../api/logisticsDebugApi';
import { executeRealCouriersSeed, executeRealOrdersSeed } from '../api/scenarioRunner';
import { useMovementSimulator } from '../hooks/useMovementSimulator';
import api, { API_BASE_URL, setAuthToken } from '../api/authApi';
import type {
  AssignmentMapDto,
  AssignmentMapSnapshotResponse,
  CandidatePreviewDto,
  CandidatePreviewResponse,
  CourierMapDto,
  OrderMapDto,
  RouteMapDto,
  RouteStopMapDto,
  SimulationStatusResponse,
} from '../types/assignment';

type TabKey = 'overview' | 'couriers' | 'orders' | 'assignments' | 'routes' | 'simulation';
type CityScope = 'ASTANA' | 'ALMATY' | 'CUSTOM';

interface SelectionState {
  orderId?: string;
  courierId?: string;
  assignmentId?: string;
  routeId?: string;
  stopId?: string;
}

interface SimulationFormState {
  courierIds: string;
  assignmentIds: string;
  routeIds: string;
  scenarioName: string;
  allowAllActiveRoutes: boolean;
}

interface SeedFormState {
  cityScope: CityScope;
  numberOfCouriers: number;
  numberOfOrders: number;
  courierType: 'EMPLOYEE' | 'CONTRACTOR' | 'MIXED';
  orderStatus: 'READY' | 'ASSIGNMENT_PENDING' | 'ASSIGNED';
  generateRoutes: boolean;
  generateAssignments: boolean;
  useBackendSeedWhenAvailable: boolean;
}

interface SeededOverlayState {
  mode: 'frontend-overlay';
  description: string;
  couriers: CourierMapDto[];
  orders: OrderMapDto[];
  routes: RouteMapDto[];
  assignments: AssignmentMapDto[];
}

interface UiLogEntry {
  id: string;
  level: 'info' | 'success' | 'error';
  message: string;
  timestamp: string;
}

const tabs: { key: TabKey; label: string }[] = [
  { key: 'overview', label: 'Overview' },
  { key: 'couriers', label: 'Couriers' },
  { key: 'orders', label: 'Orders' },
  { key: 'assignments', label: 'Assignments' },
  { key: 'routes', label: 'Routes' },
  { key: 'simulation', label: 'Simulation' },
];

const scenarioCatalog = [
  {
    id: '01_CUSTOM_BASIC',
    title: '01 Custom Basic',
    description: 'Creates one contractor courier, one real order, then triggers real auto-assignment.',
    ready: true,
  },
  {
    id: '02_COMPANY_EMPLOYEE_FIRST',
    title: '02 Company Employee First',
    description: 'Tests employee courier preference for company-linked orders. Requires SCENARIO_02_COMPANY_ID.',
    ready: true,
  },
  {
    id: '03_CONTRACTOR_FALLBACK',
    title: '03 Contractor Fallback',
    description: 'Verifies that when no employee is available, a contractor is selected as fallback.',
    ready: true,
  },
  {
    id: '04_REJECT_REASSIGN',
    title: '04 Reject Reassign',
    description: 'Tests courier rejection followed by automatic reassignment to next-best candidate.',
    ready: true,
  },
  {
    id: '05_TIMEOUT_REASSIGN',
    title: '05 Timeout Reassign',
    description: 'Tests offer timeout detection and availability of reassignment candidates.',
    ready: true,
  },
  {
    id: '06_CAPACITY_ROUTE_INSERTION',
    title: '06 Capacity Route Insertion',
    description: 'Tests route insertion under capacity constraints — validates load vs max capacity checks.',
    ready: true,
  },
  {
    id: '07_EXPRESS_NEAREST',
    title: '07 Express Nearest',
    description: 'Tests nearest-courier assignment priority for EXPRESS service type orders.',
    ready: true,
  },
  {
    id: '08_DUPLICATE_PROTECTION',
    title: '08 Duplicate Protection',
    description: 'Verifies duplicate assignment prevention — expects DUPLICATE_ASSIGNMENT error on re-assign.',
    ready: true,
  },
  {
    id: '09_MOTION_PICKUP_DELIVERY',
    title: '09 Movement + OTP',
    description: 'Creates real assignment data, runs simulation steps, and waits for real OTP confirmation.',
    ready: true,
  },
];

const defaultQuery = {
  cityScope: 'ASTANA' as CityScope,
  maxCouriers: 200,
  maxRoutes: 200,
  maxAssignments: 500,
  customMinLat: 51.0,
  customMinLng: 71.2,
  customMaxLat: 51.32,
  customMaxLng: 71.7,
  scenario: '',
};

const wideKazakhstanBounds = {
  cityScope: 'CUSTOM' as CityScope,
  customMinLat: 40.0,
  customMinLng: 46.0,
  customMaxLat: 56.5,
  customMaxLng: 88.5,
};

const initialSimulationForm: SimulationFormState = {
  courierIds: '',
  assignmentIds: '',
  routeIds: '',
  scenarioName: '',
  allowAllActiveRoutes: false,
};

const initialSeedForm: SeedFormState = {
  cityScope: 'ASTANA',
  numberOfCouriers: 3,
  numberOfOrders: 3,
  courierType: 'MIXED',
  orderStatus: 'READY',
  generateRoutes: true,
  generateAssignments: true,
  useBackendSeedWhenAvailable: true,
};

const formatId = (id?: string) => (id ? id.substring(0, 8) : '-');
const formatMeters = (value?: number) => (value == null ? '-' : `${Math.round(value)}m`);
const splitIds = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean);

const withOverlaySummary = (
  base: AssignmentMapSnapshotResponse | null,
  overlay: SeededOverlayState | null,
): AssignmentMapSnapshotResponse | null => {
  if (!base && !overlay) return null;
  const emptyBase: AssignmentMapSnapshotResponse = {
    generatedAt: new Date().toISOString(),
    couriers: [],
    orders: [],
    routes: [],
    assignments: [],
  };
  const merged = {
    ...(base || emptyBase),
    generatedAt: base?.generatedAt || new Date().toISOString(),
    couriers: [...(base?.couriers || []), ...(overlay?.couriers || [])],
    orders: [...(base?.orders || []), ...(overlay?.orders || [])],
    routes: [...(base?.routes || []), ...(overlay?.routes || [])],
    assignments: [...(base?.assignments || []), ...(overlay?.assignments || [])],
    dataSources: {
      ...(base?.dataSources || {}),
      ...(overlay ? { simulation: `${base?.dataSources?.simulation || 'Real backend'} + visualization overlay` } : {}),
    },
  };

  merged.summary = {
    totalCouriers: merged.couriers.length,
    onlineCouriers: merged.couriers.filter((courier) => courier.online).length,
    availableCouriers: merged.couriers.filter((courier) => courier.available).length,
    busyCouriers: merged.couriers.filter((courier) => !courier.available).length,
    totalOrders: merged.orders.length,
    unassignedReadyOrders: merged.orders.filter((order) => !order.assignedCourierId && order.status === 'READY').length,
    assignmentPendingOrders: merged.orders.filter((order) => order.status === 'ASSIGNMENT_PENDING').length,
    assignedOrders: merged.orders.filter((order) => !!order.assignedCourierId).length,
    pendingOffers: merged.assignments.filter((assignment) => assignment.status === 'PENDING').length,
    manualRequiredAssignments: merged.assignments.filter((assignment) => assignment.status === 'MANUAL_REQUIRED').length,
    timedOutAssignments: merged.assignments.filter((assignment) => assignment.status === 'TIMED_OUT').length,
    rejectedAssignments: merged.assignments.filter((assignment) => assignment.status === 'REJECTED').length,
    activeRoutes: merged.routes.filter((route) => route.status === 'ACTIVE').length,
    completedRoutes: merged.routes.filter((route) => route.status === 'COMPLETED').length,
  };

  return merged;
};



const AssignmentSimulatorPage: React.FC = () => {
  const [token, setToken] = useState(localStorage.getItem('debug_token') || '');
  const [isAuthenticated, setIsAuthenticated] = useState(!!token);
  const [mapData, setMapData] = useState<AssignmentMapSnapshotResponse | null>(null);
  const [simulationStatus, setSimulationStatus] = useState<SimulationStatusResponse | null>(null);
  const [previewData, setPreviewData] = useState<CandidatePreviewResponse | null>(null);
  const [hoveredPreview, setHoveredPreview] = useState<CandidatePreviewDto | null>(null);
  const [selection, setSelection] = useState<SelectionState>({});
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState('Waiting for connection');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [query, setQuery] = useState(defaultQuery);
  const [simulationForm, setSimulationForm] = useState<SimulationFormState>(initialSimulationForm);
  const [seedForm, setSeedForm] = useState<SeedFormState>(initialSeedForm);
  const [seedOverlay, setSeedOverlay] = useState<SeededOverlayState | null>(null);
  const [simulationLogs, setSimulationLogs] = useState<UiLogEntry[]>([]);
  const [eventLogs, setEventLogs] = useState<string[]>([]);
  const prevAssignmentsRef = React.useRef<Record<string, string>>({});

  const appendLog = useCallback((level: UiLogEntry['level'], message: string) => {
    const entry: UiLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      level,
      message,
      timestamp: new Date().toLocaleTimeString(),
    };
    setSimulationLogs((prev) => [entry, ...prev].slice(0, 20));
  }, []);

  const describeError = (error: unknown) => {
    const response = (error as any)?.response;
    if (response?.data?.message) return response.data.message;
    if (response?.data?.errorCode) return response.data.errorCode;
    if (response?.status) return `${response.status} ${response.statusText || 'API error'}`;
    return (error as Error)?.message || 'Unexpected error';
  };

  const buildQuery = useCallback(
    (overrides: Partial<AssignmentMapQuery> = {}): AssignmentMapQuery => {
      const base: AssignmentMapQuery = {
        cityScope: query.cityScope,
        maxCouriers: query.maxCouriers,
        maxRoutes: query.maxRoutes,
        maxAssignments: query.maxAssignments,
        scenario: query.scenario || undefined,
        ...overrides,
      };
      if (base.cityScope === 'CUSTOM') {
        base.customMinLat = query.customMinLat;
        base.customMinLng = query.customMinLng;
        base.customMaxLat = query.customMaxLat;
        base.customMaxLng = query.customMaxLng;
      }
      return base;
    },
    [query],
  );

  const fetchMapData = useCallback(
    async (overrides: Partial<AssignmentMapQuery> = {}) => {
      setLoading(true);
      setErrorMessage(null);
      try {
        const data = await getAssignmentMap(buildQuery(overrides));
        setMapData(data);
        setLastAction('Snapshot refreshed');
      } catch (error) {
        setErrorMessage(`Snapshot failed: ${describeError(error)}`);
        if ((error as any)?.response?.status === 401 || (error as any)?.response?.status === 403) {
          setIsAuthenticated(false);
          setAuthToken('');
        }
      } finally {
        setLoading(false);
      }
    },
    [buildQuery],
  );

  const fetchSimulationStatus = useCallback(async () => {
    try {
      const status = await getSimulationStatus();
      setSimulationStatus(status);
    } catch (error) {
      setErrorMessage(`Simulation status failed: ${describeError(error)}`);
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    void fetchMapData();
    void fetchSimulationStatus();
  }, [isAuthenticated, fetchMapData, fetchSimulationStatus]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const intervalMs = simulationStatus?.running ? 5000 : 10000;
    if (!autoRefresh && !simulationStatus?.running) return undefined;
    const timer = window.setInterval(() => {
      void fetchMapData();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [autoRefresh, fetchMapData, isAuthenticated, simulationStatus?.running]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const timer = window.setInterval(() => {
      void fetchSimulationStatus();
    }, simulationStatus?.running ? 5000 : 10000);
    return () => window.clearInterval(timer);
  }, [fetchSimulationStatus, isAuthenticated, simulationStatus?.running]);

  // Keep real seeded couriers alive so they don't get marked STALE
  useEffect(() => {
    const keepAliveTimer = window.setInterval(() => {
      const liveCouriersStr = localStorage.getItem('seeded_couriers_live');
      if (liveCouriersStr) {
        try {
          const liveCouriers = JSON.parse(liveCouriersStr);
          liveCouriers.forEach((c: any) => {
            // Add tiny jitter to simulate active wait/movement
            const jitterLat = c.lat + (Math.random() - 0.5) * 0.0002;
            const jitterLng = c.lng + (Math.random() - 0.5) * 0.0002;
            api.put(`/api/v1/logistics/debug/couriers/${c.id}/location`, {
              latitude: parseFloat(jitterLat.toFixed(6)),
              longitude: parseFloat(jitterLng.toFixed(6)),
              isOnline: true
            }).catch(e => {
              if (e.response && e.response.status >= 400) {
                console.warn(`Courier ${c.id} heartbeat failed (${e.response.status}). Removing from live pool.`);
                const currentStr = localStorage.getItem('seeded_couriers_live');
                if (currentStr) {
                  let currentList = JSON.parse(currentStr);
                  currentList = currentList.filter((lc: any) => lc.id !== c.id);
                  localStorage.setItem('seeded_couriers_live', JSON.stringify(currentList));
                }
              } else {
                console.error('Courier heartbeat network error', e);
              }
            });
          });
        } catch (err) {
          console.error('Failed to parse live couriers', err);
        }
      }
    }, 15000); // Heartbeat every 15 seconds
    return () => window.clearInterval(keepAliveTimer);
  }, []);

  // Constraint 1, 3, 5: Short Polling for operational endpoints and deriving Live Event Log
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const pollOperationalData = async () => {
      try {
        const [, assignmentsRes] = await Promise.all([
          api.get('/api/v1/logistics/couriers/nearby', {
            params: { lat: 51.169392, lng: 71.449074, radius: 50000, limit: 200 }
          }),
          api.get('/api/v1/logistics/assignments', {
            params: { size: 500 } // Get recent active assignments
          })
        ]);

        const newAssignments = assignmentsRes.data?.data?.items || [];
        const prev = prevAssignmentsRef.current;
        const nextPrev: Record<string, string> = {};

        newAssignments.forEach((assignment: any) => {
          nextPrev[assignment.id] = assignment.status;
          const oldStatus = prev[assignment.id];

          if (oldStatus && oldStatus !== assignment.status) {
            setEventLogs((logs) => [
              `[${new Date().toLocaleTimeString()}] Courier ${assignment.courierId?.substring(0, 8) || 'Unknown'} assigned to Order ${assignment.orderId?.substring(0, 8) || 'Unknown'} - Status changed to ${assignment.status}`,
              ...logs
            ].slice(0, 50));
          } else if (!oldStatus && (assignment.status === 'PENDING' || assignment.status === 'ACCEPTED')) {
            setEventLogs((logs) => [
              `[${new Date().toLocaleTimeString()}] New assignment created for Order ${assignment.orderId?.substring(0, 8)} with status ${assignment.status}`,
              ...logs
            ].slice(0, 50));
          }
        });
        prevAssignmentsRef.current = nextPrev;

        // Optionally, we could update mapData couriers here, but getAssignmentMap already does a full snapshot.
      } catch (err) {
        console.error('Operational polling failed', err);
      }
    };

    const intervalId = window.setInterval(pollOperationalData, 8000); // Changed to 8 seconds to prevent excessive refreshing
    return () => window.clearInterval(intervalId);
  }, [isAuthenticated]);

  const displayData = useMemo(() => withOverlaySummary(mapData, seedOverlay), [mapData, seedOverlay]);

  const [enableMovementSim, setEnableMovementSim] = useState(false);
  const [simSpeed, setSimSpeed] = useState(1);
  useMovementSimulator({
    isActive: enableMovementSim,
    assignments: mapData?.assignments || [],
    couriers: displayData?.couriers || [],
    routes: displayData?.routes || [],
    speedMultiplier: simSpeed,
    setMapData
  });

  const selectedOrder = useMemo(
    () => displayData?.orders.find((order) => order.orderId === selection.orderId),
    [displayData, selection.orderId],
  );

  const visibleCounts = useMemo(
    () => ({
      couriers: displayData?.couriers.length || 0,
      orders: displayData?.orders.length || 0,
      routes: displayData?.routes.length || 0,
      assignments: displayData?.assignments.length || 0,
    }),
    [displayData],
  );

  const unassignedOrders = useMemo(
    () => displayData?.orders.filter((order) => !order.assignedCourierId) || [],
    [displayData],
  );
  const assignedOrders = useMemo(
    () => displayData?.orders.filter((order) => order.assignedCourierId) || [],
    [displayData],
  );

  const selectOrder = (order: OrderMapDto) => {
    setSelection({
      orderId: order.orderId,
      courierId: order.assignedCourierId,
      assignmentId: order.activeAssignmentId,
    });
    setActiveTab('orders');
    setPreviewData(null);
    setHoveredPreview(null);
  };

  const selectCourier = (courier: CourierMapDto) => {
    setSelection({
      courierId: courier.courierId,
      routeId: courier.currentRouteId,
      stopId: courier.nextStopId,
      assignmentId: courier.activeAssignmentIds?.[0],
      orderId: courier.assignedOrderIds?.[0],
    });
    setActiveTab('couriers');
    setSimulationForm((prev) => ({
      ...prev,
      courierIds: courier.courierId,
      routeIds: courier.currentRouteId || prev.routeIds,
      assignmentIds: courier.activeAssignmentIds?.[0] || prev.assignmentIds,
    }));
  };

  const selectAssignment = (assignment: AssignmentMapDto) => {
    const route = displayData?.routes.find((item) => item.courierId === assignment.courierId);
    setSelection({
      assignmentId: assignment.assignmentId,
      orderId: assignment.orderId,
      courierId: assignment.courierId,
      routeId: route?.routeId,
    });
    setActiveTab('assignments');
    setSimulationForm((prev) => ({
      ...prev,
      assignmentIds: assignment.assignmentId,
      courierIds: assignment.courierId || prev.courierIds,
      routeIds: route?.routeId || prev.routeIds,
    }));
  };

  const selectRoute = (route: RouteMapDto, stop?: RouteStopMapDto) => {
    setSelection({
      routeId: route.routeId,
      courierId: route.courierId,
      stopId: stop?.stopId,
      orderId: stop?.orderId,
    });
    setActiveTab('routes');
    setSimulationForm((prev) => ({
      ...prev,
      routeIds: route.routeId,
      courierIds: route.courierId,
    }));
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setAuthToken(token.trim());
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    setAuthToken('');
    setIsAuthenticated(false);
  };

  const handlePreviewAssignment = async (orderId?: string) => {
    const targetOrderId = orderId || selection.orderId;
    if (!targetOrderId) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      const data = await previewAssignment(targetOrderId);
      setPreviewData(data);
      setSelection((prev) => ({ ...prev, orderId: targetOrderId }));
      const winner = data.candidates.find((candidate) => candidate.courierId === data.winnerCourierId);
      setHoveredPreview(winner || null);
      setLastAction(`Previewed ${formatId(targetOrderId)}`);
    } catch (error) {
      setErrorMessage(`Preview failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAssign = async (orderId?: string) => {
    const targetOrderId = orderId || selection.orderId;
    if (!targetOrderId) return;
    setLoading(true);
    setErrorMessage(null);
    try {
      await triggerRealAssignment(targetOrderId);
      await fetchMapData();
      setPreviewData(null);
      setLastAction(`Assigned ${formatId(targetOrderId)}`);
    } catch (error) {
      setErrorMessage(`Assignment failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulationStart = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const status = await startSimulation({
        courierIds: splitIds(simulationForm.courierIds),
        assignmentIds: splitIds(simulationForm.assignmentIds),
        routeIds: splitIds(simulationForm.routeIds),
        scenarioName: simulationForm.scenarioName.trim() || undefined,
        allowAllActiveRoutes: simulationForm.allowAllActiveRoutes,
      });
      setSimulationStatus(status);
      setLastAction('Simulation started');
      appendLog('success', `Simulation started: ${status.progressState || 'RUNNING'}`);
    } catch (error) {
      setErrorMessage(`Simulation start failed: ${describeError(error)}`);
      appendLog('error', `Simulation start failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulateAllActiveRoutes = async () => {
    setSimulationForm((prev) => ({
      ...prev,
      courierIds: '',
      assignmentIds: '',
      routeIds: '',
      allowAllActiveRoutes: true,
    }));
    setLoading(true);
    setErrorMessage(null);
    try {
      const status = await startSimulation({
        courierIds: [],
        assignmentIds: [],
        routeIds: [],
        scenarioName: simulationForm.scenarioName.trim() || undefined,
        allowAllActiveRoutes: true,
      });
      setSimulationStatus(status);
      setLastAction('Simulation started for all active routes');
      setActiveTab('simulation');
      appendLog('success', 'Simulation started for all active routes');
    } catch (error) {
      setErrorMessage(`Simulation start failed: ${describeError(error)}`);
      appendLog('error', `Simulation start failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulationStep = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      const status = await stepSimulation();
      setSimulationStatus(status);
      await fetchMapData();
      setLastAction('Simulation stepped');
      appendLog('info', `Simulation step completed: ${status.progressState || 'UPDATED'}`);
    } catch (error) {
      setErrorMessage(`Simulation step failed: ${describeError(error)}`);
      appendLog('error', `Simulation step failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSimulationStop = async () => {
    try {
      const status = await stopSimulation();
      setSimulationStatus(status);
      setLastAction('Simulation stopped');
      appendLog('info', 'Simulation stopped');
    } catch (error) {
      setErrorMessage(`Simulation stop failed: ${describeError(error)}`);
      appendLog('error', `Simulation stop failed: ${describeError(error)}`);
    }
  };

  const handleReset = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      await resetDebugData();
      setPreviewData(null);
      setHoveredPreview(null);
      setSelection({});
      setSeedOverlay(null);
      await fetchMapData();
      await fetchSimulationStatus();
      setLastAction('Debug reset requested');
      appendLog('info', 'Cleared local seeded overlay and requested backend debug reset');
    } catch (error) {
      setErrorMessage(`Reset failed: ${describeError(error)}`);
      appendLog('error', `Reset failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const applyScopePreset = (scope: CityScope) => {
    setQuery((prev) => ({ ...prev, cityScope: scope }));
  };

  const showWiderArea = () => {
    setQuery((prev) => ({
      ...prev,
      ...wideKazakhstanBounds,
    }));
  };

  const selectScenarioPreset = (scenarioId: string) => {
    setQuery((prev) => ({ ...prev, scenario: scenarioId }));
    setSimulationForm((prev) => ({ ...prev, scenarioName: scenarioId }));
  };

  const handleSeedOverlay = async (mode: 'couriers' | 'orders' | 'full') => {
    setLoading(true);
    setErrorMessage(null);
    try {
      if (mode === 'full') {
        if (seedForm.useBackendSeedWhenAvailable && (simulationForm.scenarioName || query.scenario)) {
          const scenarioId = simulationForm.scenarioName || query.scenario;
          await seedScenario(scenarioId);
          await fetchMapData({ scenario: scenarioId });
          setLastAction(`Backend scenario seed requested: ${scenarioId}`);
          appendLog('success', `Requested backend scenario seed: ${scenarioId}`);
        } else {
          // Full random real seed (orders + couriers)
          await executeRealCouriersSeed(seedForm, query, (msg) => appendLog('info', msg));
          await executeRealOrdersSeed(seedForm, query, (msg) => appendLog('info', msg));
          await fetchMapData();
          setLastAction(`Seeded real couriers and orders`);
          appendLog('success', `Successfully created real DB records for couriers and orders`);
        }
      } else if (mode === 'couriers') {
        await executeRealCouriersSeed(seedForm, query, (msg) => appendLog('info', msg));
        await fetchMapData();
        setLastAction(`Seeded real couriers`);
        appendLog('success', `Successfully created ${seedForm.numberOfCouriers} real couriers in DB`);
      } else if (mode === 'orders') {
        await executeRealOrdersSeed(seedForm, query, (msg) => appendLog('info', msg));
        await fetchMapData();
        setLastAction(`Seeded real orders`);
        appendLog('success', `Successfully created ${seedForm.numberOfOrders} real orders in DB`);
      }
    } catch (error) {
      setErrorMessage(`Seeding failed: ${describeError(error)}`);
      appendLog('error', `Seeding failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  const handleClearSeededData = async () => {
    setLoading(true);
    setErrorMessage(null);
    try {
      localStorage.removeItem('seeded_couriers_live');
      setSeedOverlay(null);
      await resetDebugData();
      await fetchMapData();
      await fetchSimulationStatus();
      setLastAction('Seeded data cleared and backend reset requested');
      appendLog('info', 'Cleared visualization-only seeded data and requested backend debug reset');
    } catch (error) {
      setErrorMessage(`Clear seeded data failed: ${describeError(error)}`);
      appendLog('error', `Clear seeded data failed: ${describeError(error)}`);
    } finally {
      setLoading(false);
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="token-form">
        <h2>Visualizer Login</h2>
        <form onSubmit={handleLogin}>
          <input
            className="text-input"
            type="text"
            placeholder="Admin JWT Token"
            value={token}
            onChange={(e) => setToken(e.target.value)}
          />
          <button className="btn" type="submit">
            Connect
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="dashboard-layout">
      <header className="top-nav" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {tabs.map((tab) => (
            <button
              key={tab.key}
              className={activeTab === tab.key ? 'active' : ''}
              onClick={() => setActiveTab(tab.key)}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <button className="btn danger" style={{ padding: '6px 12px', fontSize: '0.85rem' }} onClick={handleLogout}>
          Logout
        </button>
      </header>

      <div className="workspace">
        <aside className="data-panel">
          <section className="dashboard-header">
            <div>
              <div className="eyebrow">REAL BACKEND STATE</div>
              <h1>Operations Dashboard</h1>
            </div>

            <div className="status-row">
              <span className={`status-dot ${errorMessage ? 'error' : loading ? 'busy' : 'ok'}`} />
              <span>{loading ? 'Working...' : errorMessage ? 'Backend issue' : lastAction}</span>
            </div>

            {errorMessage && <div className="error-banner">{errorMessage}</div>}

            {seedOverlay && (
              <div className="overlay-banner">
                <span className="overlay-banner-icon">⚠️</span>
                <div>
                  <strong>Seeded Overlay Active</strong>
                  <span>{seedOverlay.description} — {seedOverlay.couriers.length} couriers, {seedOverlay.orders.length} orders (visualization-only, not real backend state)</span>
                </div>
                <button className="chip-button" onClick={() => setSeedOverlay(null)}>Dismiss</button>
              </div>
            )}

            <div className="meta-grid">
              <span>
                Snapshot
                <strong>{displayData?.generatedAt ? new Date(displayData.generatedAt).toLocaleTimeString() : '-'}</strong>
              </span>

              <span>
                API
                <strong>{API_BASE_URL}</strong>
              </span>

              <span>
                City
                <strong>{displayData?.scope?.cityScope || query.cityScope}</strong>
              </span>

              <span>
                Polling
                <strong>{simulationStatus?.running ? '1s simulation' : autoRefresh ? '4s auto' : 'manual'}</strong>
              </span>

              <span>
                Visual Sim
                <button
                  className={`btn ${enableMovementSim ? 'success' : ''}`}
                  style={{ padding: '0 4px', fontSize: '0.7rem', marginLeft: '6px' }}
                  onClick={() => setEnableMovementSim(!enableMovementSim)}
                >
                  {enableMovementSim ? 'ON' : 'OFF'}
                </button>
                <select
                  value={simSpeed}
                  onChange={(e) => setSimSpeed(Number(e.target.value))}
                  style={{ marginLeft: '6px', fontSize: '0.7rem', padding: '0 2px' }}
                >
                  <option value={1}>1x Speed</option>
                  <option value={5}>5x Speed</option>
                  <option value={10}>10x Speed</option>
                  <option value={20}>20x Speed</option>
                </select>
              </span>

              <span>
                Visible
                <strong>
                  {visibleCounts.couriers}C / {visibleCounts.orders}O / {visibleCounts.routes}R
                </strong>
              </span>
            </div>
          </section>

          <section className="panel controls-panel">
            <div className="scenario-summary">
              <span>
                Showing {visibleCounts.couriers} couriers, {visibleCounts.orders} orders, {visibleCounts.routes}{' '}
                routes, {visibleCounts.assignments} assignments.
              </span>
              <span>Use real admin auth and real backend state. No local demo data is injected in this UI.</span>
            </div>
            {/*  
            <div className="scenario-picker">
              <div className="scenario-picker-header">
                <strong>Scenario presets</strong>
                <button className="chip-button" type="button" onClick={() => setActiveTab('routes')}>
                  Open Routes
                </button>
              </div>
              <div className="scenario-list">
                {scenarioCatalog.map((scenario) => (
                  <button
                    key={scenario.id}
                    type="button"
                    className={`scenario-card ${query.scenario === scenario.id || simulationForm.scenarioName === scenario.id ? 'active' : ''}`}
                    onClick={() => selectScenarioPreset(scenario.id)}
                  >
                    <div className="scenario-card-top">
                      <strong>{scenario.title}</strong>
                      <span className={`badge ${scenario.ready ? 'success' : 'warning'}`}>
                        {scenario.ready ? 'Ready' : 'Placeholder'}
                      </span>
                    </div>
                    <span>{scenario.description}</span>
                  </button>
                ))}
              </div>
            </div>
            */}
            <div className="preset-row">
              <button className="chip-button" onClick={() => applyScopePreset('ASTANA')}>
                ASTANA
              </button>
              <button className="chip-button" onClick={() => applyScopePreset('ALMATY')}>
                ALMATY
              </button>
              <button className="chip-button" onClick={() => setQuery((prev) => ({ ...prev, cityScope: 'CUSTOM' }))}>
                CUSTOM
              </button>
            </div>

            <div className="control-grid">
              <label>
                City Scope
                <select
                  className="select-input"
                  value={query.cityScope}
                  onChange={(e) => setQuery((prev) => ({ ...prev, cityScope: e.target.value as CityScope }))}
                >
                  <option value="ASTANA">ASTANA</option>
                  <option value="ALMATY">ALMATY</option>
                  <option value="CUSTOM">CUSTOM</option>
                </select>
              </label>

              <label>
                Scenario
                <input
                  className="text-input"
                  value={query.scenario}
                  placeholder="Optional"
                  onChange={(e) => setQuery((prev) => ({ ...prev, scenario: e.target.value }))}
                />
              </label>

              <label>
                Auto Refresh
                <select
                  className="select-input"
                  value={autoRefresh ? 'on' : 'off'}
                  onChange={(e) => setAutoRefresh(e.target.value === 'on')}
                >
                  <option value="on">On</option>
                  <option value="off">Off</option>
                </select>
              </label>

              <label>
                Fit Preset
                <button className="chip-button" type="button" onClick={showWiderArea}>
                  Show Wider Area
                </button>
              </label>
            </div>

            {query.cityScope === 'CUSTOM' && (
              <div className="custom-bounds-grid">
                <label>
                  Min Lat
                  <input
                    className="number-input"
                    type="number"
                    value={query.customMinLat}
                    onChange={(e) => setQuery((prev) => ({ ...prev, customMinLat: Number(e.target.value) }))}
                  />
                </label>
                <label>
                  Min Lng
                  <input
                    className="number-input"
                    type="number"
                    value={query.customMinLng}
                    onChange={(e) => setQuery((prev) => ({ ...prev, customMinLng: Number(e.target.value) }))}
                  />
                </label>
                <label>
                  Max Lat
                  <input
                    className="number-input"
                    type="number"
                    value={query.customMaxLat}
                    onChange={(e) => setQuery((prev) => ({ ...prev, customMaxLat: Number(e.target.value) }))}
                  />
                </label>
                <label>
                  Max Lng
                  <input
                    className="number-input"
                    type="number"
                    value={query.customMaxLng}
                    onChange={(e) => setQuery((prev) => ({ ...prev, customMaxLng: Number(e.target.value) }))}
                  />
                </label>
              </div>
            )}

            <div className="limit-grid">
              <label>
                Couriers
                <input
                  className="number-input"
                  type="number"
                  value={query.maxCouriers}
                  onChange={(e) => setQuery((prev) => ({ ...prev, maxCouriers: Number(e.target.value) }))}
                />
              </label>
              <label>
                Routes
                <input
                  className="number-input"
                  type="number"
                  value={query.maxRoutes}
                  onChange={(e) => setQuery((prev) => ({ ...prev, maxRoutes: Number(e.target.value) }))}
                />
              </label>
              <label>
                Assignments
                <input
                  className="number-input"
                  type="number"
                  value={query.maxAssignments}
                  onChange={(e) => setQuery((prev) => ({ ...prev, maxAssignments: Number(e.target.value) }))}
                />
              </label>
            </div>

            <div className="button-row">
              <button className="btn" onClick={() => void fetchMapData()}>
                Refresh
              </button>
              <button className="btn" onClick={() => void fetchSimulationStatus()}>
                Sync Status
              </button>
              <button className="btn danger" onClick={() => void handleReset()}>
                Reset Debug
              </button>
            </div>

            <Legend />
          </section>
        </aside>

        <section className="main-panel">
          <div className="map-panel">
            {displayData && (
              <AssignmentMap
                couriers={displayData.couriers}
                orders={displayData.orders}
                routes={displayData.routes}
                assignments={displayData.assignments}
                scope={displayData.scope}
                preview={hoveredPreview || undefined}
                selectedOrderId={selection.orderId}
                selectedCourierId={selection.courierId}
                selectedRouteId={selection.routeId}
                selectedStopId={selection.stopId}
                onOrderSelect={(orderId) => {
                  const order = displayData.orders.find((item) => item.orderId === orderId);
                  if (order) selectOrder(order);
                }}
                onCourierSelect={(courierId) => {
                  const courier = displayData.couriers.find((item) => item.courierId === courierId);
                  if (courier) selectCourier(courier);
                }}
                onRouteSelect={(routeId) => {
                  const route = displayData.routes.find((item) => item.routeId === routeId);
                  if (route) selectRoute(route);
                }}
                onAssignmentSelect={(assignmentId) => {
                  const assignment = displayData.assignments.find((item) => item.assignmentId === assignmentId);
                  if (assignment) selectAssignment(assignment);
                }}
              />
            )}
          </div>

          <section className="tab-content bottom-panel">
            {activeTab === 'overview' && <OverviewTab data={displayData} />}

            {activeTab === 'couriers' && <CouriersTab couriers={displayData?.couriers || []} onSelect={selectCourier} />}

            {activeTab === 'orders' && (
              <OrdersTab
                couriers={displayData?.couriers || []}
                assignedOrders={assignedOrders}
                unassignedOrders={unassignedOrders}
                selectedOrder={selectedOrder}
                previewData={previewData}
                hoveredPreview={hoveredPreview}
                onSelect={selectOrder}
                onPreviewHover={setHoveredPreview}
                onPreview={handlePreviewAssignment}
                onAssign={handleAssign}
              />
            )}

            {activeTab === 'assignments' && (
              <AssignmentsTab assignments={displayData?.assignments || []} onSelect={selectAssignment} />
            )}

            {activeTab === 'routes' && <RoutesTab routes={displayData?.routes || []} onSelect={selectRoute} />}

            {activeTab === 'simulation' && (
              <SimulationTab
                form={simulationForm}
                status={simulationStatus}
                selected={selection}
                routes={displayData?.routes || []}
                couriers={displayData?.couriers || []}
                assignments={displayData?.assignments || []}
                query={query}
                autoRefresh={autoRefresh}
                seedForm={seedForm}
                seedOverlay={seedOverlay}
                logs={simulationLogs}
                onFormChange={setSimulationForm}
                onQueryChange={setQuery}
                onAutoRefreshChange={setAutoRefresh}
                onSeedFormChange={setSeedForm}
                onStart={handleSimulationStart}
                onStartAllActive={handleSimulateAllActiveRoutes}
                onStep={handleSimulationStep}
                onStop={handleSimulationStop}
                enableMovementSim={enableMovementSim}
                setEnableMovementSim={setEnableMovementSim}
                simSpeed={simSpeed}
                setSimSpeed={setSimSpeed}
                onSeedCouriers={() => void handleSeedOverlay('couriers')}
                onSeedOrders={() => void handleSeedOverlay('orders')}
                onSeedFullScenario={() => void handleSeedOverlay('full')}
                onClearSeededData={handleClearSeededData}
                loading={loading}
                eventLogs={eventLogs}
              />
            )}
          </section>
        </section>
      </div>
    </div>
  );
};

const OverviewTab: React.FC<{ data: AssignmentMapSnapshotResponse | null }> = ({ data }) => {
  const summary = data?.summary;
  const cards = [
    ['Couriers', summary?.totalCouriers, `${summary?.onlineCouriers ?? 0} online, ${summary?.availableCouriers ?? 0} available`],
    ['Busy couriers', summary?.busyCouriers, 'Active assignments/routes'],
    ['Orders', summary?.totalOrders, `${summary?.unassignedReadyOrders ?? 0} ready, ${summary?.assignedOrders ?? 0} assigned`],
    ['Pending offers', summary?.pendingOffers, 'Courier decisions waiting'],
    ['Manual required', summary?.manualRequiredAssignments, 'Dispatcher intervention'],
    ['Routes', summary?.activeRoutes, `${summary?.completedRoutes ?? 0} completed`],
  ];

  return (
    <>
      <div className="summary-grid">
        {cards.map(([label, value, detail]) => (
          <div className="summary-card" key={label}>
            <span>{label}</span>
            <strong>{value ?? 0}</strong>
            <small>{detail}</small>
          </div>
        ))}
      </div>
      <div className="data-sources">
        {Object.entries(data?.dataSources || {}).map(([key, value]) => (
          <div key={key}>
            <strong>{key}</strong>
            <span>{value}</span>
          </div>
        ))}
      </div>
    </>
  );
};

const CouriersTab: React.FC<{ couriers: CourierMapDto[]; onSelect: (courier: CourierMapDto) => void }> = ({
  couriers,
  onSelect,
}) => (
  <div className="table-wrap">
    {couriers.length === 0 && (
      <EmptyState message="No couriers are visible in this city scope. Use Show Wider Area or make courier locations online inside the selected bounds." />
    )}
    <table className="data-table">
      <thead>
        <tr>
          <th>Courier</th>
          <th>Transport</th>
          <th>Availability</th>
          <th>Orders</th>
          <th>Route</th>
          <th>Next</th>
          <th>Age</th>
        </tr>
      </thead>
      <tbody>
        {couriers.map((courier) => (
          <tr key={courier.courierId} onClick={() => onSelect(courier)}>
            <td>
              {courier.name || formatId(courier.courierId)}
              <br />
              <small>{courier.courierType}</small>
            </td>
            <td>{courier.transportType || '-'}</td>
            <td>
              <span className={`badge ${courier.available ? 'success' : courier.online ? 'warning' : 'danger'}`}>
                {courier.availabilityStatus || '-'}
              </span>
            </td>
            <td>{courier.assignedOrderIds?.map(formatId).join(', ') || '-'}</td>
            <td>{formatId(courier.currentRouteId)}</td>
            <td>
              {courier.nextStopType || '-'} {formatMeters(courier.distanceToNextStopMeters)}
            </td>
            <td>{courier.locationAgeSeconds == null ? '-' : `${courier.locationAgeSeconds}s`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const OrdersTab: React.FC<{
  couriers: CourierMapDto[];
  assignedOrders: OrderMapDto[];
  unassignedOrders: OrderMapDto[];
  selectedOrder?: OrderMapDto;
  previewData: CandidatePreviewResponse | null;
  hoveredPreview: CandidatePreviewDto | null;
  onSelect: (order: OrderMapDto) => void;
  onPreviewHover: (candidate: CandidatePreviewDto | null) => void;
  onPreview: (orderId?: string) => void;
  onAssign: (orderId?: string) => void;
}> = ({ couriers, assignedOrders, unassignedOrders, selectedOrder, previewData, hoveredPreview, onSelect, onPreviewHover, onPreview, onAssign }) => {
  const stopsToShow =
    hoveredPreview?.previewStops ||
    previewData?.candidates.find((candidate) => candidate.courierId === previewData.winnerCourierId)?.previewStops ||
    [];

  return (
    <>
      <OrderSection title="Unassigned Orders" orders={unassignedOrders} onSelect={onSelect} />
      <OrderSection title="Assigned Orders" orders={assignedOrders} onSelect={onSelect} />
      {selectedOrder && (
        <div className="detail-panel">
          <h3>Selected Order {formatId(selectedOrder.orderId)}</h3>
          <p>
            {selectedOrder.assignmentState || '-'}{' '}
            {selectedOrder.unassignedReason ? `- ${selectedOrder.unassignedReason}` : ''}
          </p>
          <p>
            <strong>Size:</strong> {selectedOrder.parcelSize || '-'}
          </p>
          <p>
            OTP:{' '}
            {selectedOrder.waitingForOtp
              ? 'Waiting for confirmation'
              : selectedOrder.otpRequired
                ? 'Required'
                : 'Not required'}
          </p>
          <div className="button-row">
            <button className="btn" onClick={() => onPreview(selectedOrder.orderId)}>
              Preview
            </button>
            <button className="btn" onClick={() => onAssign(selectedOrder.orderId)}>
              Run Auto-Assign
            </button>
          </div>
          {previewData && (
            <>
              <CandidateTable
                candidates={previewData.candidates}
                couriers={couriers}
                winnerCourierId={previewData.winnerCourierId}
                onPreviewHover={onPreviewHover}
              />
              <RouteStopTable stops={stopsToShow} />
            </>
          )}
        </div>
      )}
    </>
  );
};

const OrderSection: React.FC<{ title: string; orders: OrderMapDto[]; onSelect: (order: OrderMapDto) => void }> = ({
  title,
  orders,
  onSelect,
}) => (
  <div className="table-section">
    <h3>{title}</h3>
    {orders.length === 0 && (
      <EmptyState message="No real orders in this section. Create real orders through the API, then refresh the snapshot." />
    )}
    <table className="data-table">
      <thead>
        <tr>
          <th>Order</th>
          <th>Size</th>
          <th>Status</th>
          <th>Assign</th>
          <th>Courier</th>
          <th>OTP</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <tr key={order.orderId} onClick={() => onSelect(order)}>
            <td>
              {formatId(order.orderId)}
              <br />
              <small>{order.serviceType}</small>
            </td>
            <td>{order.parcelSize || '-'}</td>
            <td>{order.status}</td>
            <td>{order.assignmentStatus || order.assignmentState || '-'}</td>
            <td>{formatId(order.assignedCourierId)}</td>
            <td>{order.waitingForOtp ? 'Waiting' : order.otpRequired ? 'Required' : '-'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const AssignmentsTab: React.FC<{ assignments: AssignmentMapDto[]; onSelect: (assignment: AssignmentMapDto) => void }> = ({
  assignments,
  onSelect,
}) => {
  const groups = ['PENDING', 'ASSIGNED', 'ACCEPTED', 'PICKED_UP', 'IN_TRANSIT', 'ARRIVED', 'REJECTED', 'TIMED_OUT', 'MANUAL_REQUIRED'];
  return (
    <>
      {assignments.length === 0 && (
        <EmptyState message="No assignments exist in the real logistics DB for the current scope. Select a READY order and run Preview or Auto-Assign." />
      )}
      {groups.map((status) => {
        const rows = assignments.filter((assignment) => assignment.status === status);
        if (!rows.length) return null;
        return (
          <div className="table-section" key={status}>
            <h3>{status}</h3>
            <table className="data-table">
              <thead>
                <tr>
                  <th>Assignment</th>
                  <th>Order</th>
                  <th>Courier</th>
                  <th>Policy</th>
                  <th>Score</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((assignment) => (
                  <tr key={assignment.assignmentId} onClick={() => onSelect(assignment)}>
                    <td>{formatId(assignment.assignmentId)}</td>
                    <td>{formatId(assignment.orderId)}</td>
                    <td>{formatId(assignment.courierId)}</td>
                    <td>{assignment.policy}</td>
                    <td>{assignment.score?.toFixed(2) || '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
    </>
  );
};

const RoutesTab: React.FC<{ routes: RouteMapDto[]; onSelect: (route: RouteMapDto, stop?: RouteStopMapDto) => void }> = ({
  routes,
  onSelect,
}) => (
  <>
    {routes.length === 0 && (
      <EmptyState message="No routes are visible. Routes appear after real assignment creates or updates courier routes." />
    )}
    {routes.map((route) => (
      <div className="route-block" key={route.routeId}>
        <button className="route-heading" onClick={() => onSelect(route)}>
          <span>
            {formatId(route.routeId)} - {route.status}
          </span>
          <span>
            {route.currentLoad}/{route.maxCapacity}
          </span>
        </button>
        <RouteStopTable stops={route.stops} />
        <div className="stop-button-row">
          {route.stops.map((stop) => (
            <button key={stop.stopId} className="chip-button" onClick={() => onSelect(route, stop)}>
              {stop.sequence}. {stop.type} {formatId(stop.orderId)}
            </button>
          ))}
        </div>
      </div>
    ))}
  </>
);

const SimulationTab: React.FC<{
  form: SimulationFormState;
  status: SimulationStatusResponse | null;
  selected: SelectionState;
  routes: RouteMapDto[];
  couriers: CourierMapDto[];
  assignments: AssignmentMapDto[];
  query: typeof defaultQuery;
  autoRefresh: boolean;
  seedForm: SeedFormState;
  seedOverlay: SeededOverlayState | null;
  logs: UiLogEntry[];
  eventLogs: string[];
  loading: boolean;
  enableMovementSim: boolean;
  setEnableMovementSim: (val: boolean) => void;
  simSpeed: number;
  setSimSpeed: (val: number) => void;
  onFormChange: React.Dispatch<React.SetStateAction<SimulationFormState>>;
  onQueryChange: React.Dispatch<React.SetStateAction<typeof defaultQuery>>;
  onAutoRefreshChange: React.Dispatch<React.SetStateAction<boolean>>;
  onSeedFormChange: React.Dispatch<React.SetStateAction<SeedFormState>>;
  onStart: () => void;
  onStartAllActive: () => void;
  onStep: () => void;
  onStop: () => void;
  onSeedCouriers: () => void;
  onSeedOrders: () => void;
  onSeedFullScenario: () => void;
  onClearSeededData: () => void;
}> = ({
  form,
  status,
  selected,
  routes,
  couriers,
  assignments,
  query,
  autoRefresh,
  seedForm,
  seedOverlay,
  logs,
  eventLogs,
  loading,
  enableMovementSim,
  setEnableMovementSim,
  simSpeed,
  setSimSpeed,
  onFormChange,
  onQueryChange,
  onAutoRefreshChange,
  onSeedFormChange,
  onStart,
  onStartAllActive,
  onStep,
  onStop,
  onSeedCouriers,
  onSeedOrders,
  onSeedFullScenario,
  onClearSeededData,
}) => (
  <div className="simulation-layout">
    <SimulationSection title="Backend status" description="Live runtime state from the real backend and the current simulation session.">
      <div className="simulation-status-grid">
        <div className="summary-card">
          <span>Status</span>
          <strong>{status?.progressState || 'STOPPED'}</strong>
          <small>{status?.blockedReason || 'Ready'}</small>
        </div>
        <div className="summary-card">
          <span>OTP</span>
          <strong>{status?.waitingForOtp ? 'Waiting' : status?.otpRequired ? 'Required' : '-'}</strong>
          <small>{status?.canConfirmDelivery ? 'Can confirm delivery' : 'No confirmation action'}</small>
        </div>
        <div className="summary-card">
          <span>Next stop</span>
          <strong>{status?.currentStopType || '-'}</strong>
          <small>{formatMeters(status?.distanceToNextStopMeters)}</small>
        </div>
        <div className="summary-card">
          <span>Polling</span>
          <strong>{status?.running ? '1s' : autoRefresh ? '4s' : 'Manual'}</strong>
          <small>{status?.scenarioName || 'No active simulation scenario'}</small>
        </div>
      </div>
    </SimulationSection>

    <SimulationSection title="Scenario selection" description="Pick the scenario name used by simulation and optional backend scenario seeding.">
      <div className="form-grid">
        <label>
          Scenario Name
          <input
            className="text-input"
            value={form.scenarioName}
            onChange={(e) => onFormChange((prev) => ({ ...prev, scenarioName: e.target.value }))}
          />
        </label>
        <label>
          Snapshot Scenario Filter
          <input
            className="text-input"
            value={query.scenario}
            onChange={(e) => onQueryChange((prev) => ({ ...prev, scenario: e.target.value }))}
          />
        </label>
      </div>
      <div className="selection-row">
        <button
          className="chip-button"
          onClick={() => onFormChange((prev) => ({ ...prev, scenarioName: query.scenario || prev.scenarioName }))}
          disabled={!query.scenario}
        >
          Use selected scenario filter
        </button>
        {seedOverlay && <span className="overlay-indicator">Visualization-only seeded overlay active</span>}
      </div>
    </SimulationSection>

    <SimulationSection title="City and scope controls" description="Keep snapshot scope and seeded test data aligned.">
      <div className="form-grid three">
        <label>
          City Scope
          <select
            className="select-input"
            value={query.cityScope}
            onChange={(e) => onQueryChange((prev) => ({ ...prev, cityScope: e.target.value as CityScope }))}
          >
            <option value="ASTANA">ASTANA</option>
            <option value="ALMATY">ALMATY</option>
            <option value="CUSTOM">CUSTOM</option>
          </select>
        </label>
        <label>
          Seed City
          <select
            className="select-input"
            value={seedForm.cityScope}
            onChange={(e) => onSeedFormChange((prev) => ({ ...prev, cityScope: e.target.value as CityScope }))}
          >
            <option value="ASTANA">ASTANA</option>
            <option value="ALMATY">ALMATY</option>
            <option value="CUSTOM">CUSTOM</option>
          </select>
        </label>
        <label className="toggle-row inline">
          <input type="checkbox" checked={autoRefresh} onChange={(e) => onAutoRefreshChange(e.target.checked)} />
          Auto refresh snapshot
        </label>
      </div>
      {query.cityScope === 'CUSTOM' && (
        <div className="custom-bounds-grid">
          <label>
            Min Lat
            <input
              className="number-input"
              type="number"
              value={query.customMinLat}
              onChange={(e) => onQueryChange((prev) => ({ ...prev, customMinLat: Number(e.target.value) }))}
            />
          </label>
          <label>
            Min Lng
            <input
              className="number-input"
              type="number"
              value={query.customMinLng}
              onChange={(e) => onQueryChange((prev) => ({ ...prev, customMinLng: Number(e.target.value) }))}
            />
          </label>
          <label>
            Max Lat
            <input
              className="number-input"
              type="number"
              value={query.customMaxLat}
              onChange={(e) => onQueryChange((prev) => ({ ...prev, customMaxLat: Number(e.target.value) }))}
            />
          </label>
          <label>
            Max Lng
            <input
              className="number-input"
              type="number"
              value={query.customMaxLng}
              onChange={(e) => onQueryChange((prev) => ({ ...prev, customMaxLng: Number(e.target.value) }))}
            />
          </label>
        </div>
      )}
    </SimulationSection>

    <SimulationSection title="Entity counts" description="Visible entities from the current snapshot plus any visualization-only overlay.">
      <div className="entity-count-row">
        <span>{couriers.length} visible couriers</span>
        <span>{routes.filter((route) => route.status === 'ACTIVE').length} active routes</span>
        <span>{assignments.length} assignments</span>
      </div>
    </SimulationSection>

    <SimulationSection title="Route and assignment settings" description="Drive real simulation with selected entities or active-route presets.">
      <div className="quick-actions">
        <button
          className="chip-button"
          onClick={() => onFormChange((prev) => ({ ...prev, routeIds: selected.routeId || prev.routeIds }))}
          disabled={!selected.routeId}
        >
          Use Selected Route
        </button>
        <button
          className="chip-button"
          onClick={() => onFormChange((prev) => ({ ...prev, courierIds: selected.courierId || prev.courierIds }))}
          disabled={!selected.courierId}
        >
          Use Selected Courier
        </button>
        <button
          className="chip-button"
          onClick={() => onFormChange((prev) => ({ ...prev, assignmentIds: selected.assignmentId || prev.assignmentIds }))}
          disabled={!selected.assignmentId}
        >
          Use Selected Assignment
        </button>
        <button
          className="chip-button"
          onClick={() =>
            onFormChange((prev) => ({
              ...prev,
              routeIds: routes.filter((route) => route.status === 'ACTIVE').map((route) => route.routeId).join(','),
            }))
          }
          disabled={!routes.some((route) => route.status === 'ACTIVE')}
        >
          Fill Active Routes
        </button>
      </div>
      <div className="form-grid">
        <label>
          Courier IDs
          <input
            className="text-input"
            value={form.courierIds}
            onChange={(e) => onFormChange((prev) => ({ ...prev, courierIds: e.target.value }))}
          />
        </label>
        <label>
          Assignment IDs
          <input
            className="text-input"
            value={form.assignmentIds}
            onChange={(e) => onFormChange((prev) => ({ ...prev, assignmentIds: e.target.value }))}
          />
        </label>
        <label>
          Route IDs
          <input
            className="text-input"
            value={form.routeIds}
            onChange={(e) => onFormChange((prev) => ({ ...prev, routeIds: e.target.value }))}
          />
        </label>
      </div>
      <label className="toggle-row">
        <input
          type="checkbox"
          checked={form.allowAllActiveRoutes}
          onChange={(e) => onFormChange((prev) => ({ ...prev, allowAllActiveRoutes: e.target.checked }))}
        />
        Allow all active routes
      </label>
    </SimulationSection>

    <SimulationSection title="Seed test data" description="Generate backend scenario data when available, or create visualization-only overlay data for layout and route testing.">
      <div className="seed-note">
        Frontend seeding stays separate from real backend state. Visualization-only seeded data is merged into the UI and marked clearly.
      </div>
      <div className="form-grid three">
        <label>
          Couriers
          <input
            className="number-input"
            type="number"
            min={1}
            max={50}
            value={seedForm.numberOfCouriers}
            onChange={(e) => onSeedFormChange((prev) => ({ ...prev, numberOfCouriers: Number(e.target.value) }))}
          />
        </label>
        <label>
          Orders
          <input
            className="number-input"
            type="number"
            min={1}
            max={50}
            value={seedForm.numberOfOrders}
            onChange={(e) => onSeedFormChange((prev) => ({ ...prev, numberOfOrders: Number(e.target.value) }))}
          />
        </label>
        <label>
          Courier Type
          <select
            className="select-input"
            value={seedForm.courierType}
            onChange={(e) => onSeedFormChange((prev) => ({ ...prev, courierType: e.target.value as SeedFormState['courierType'] }))}
          >
            <option value="EMPLOYEE">Employee</option>
            <option value="CONTRACTOR">Contractor</option>
            <option value="MIXED">Mixed</option>
          </select>
        </label>
        <label>
          Order Status
          <select
            className="select-input"
            value={seedForm.orderStatus}
            onChange={(e) => onSeedFormChange((prev) => ({ ...prev, orderStatus: e.target.value as SeedFormState['orderStatus'] }))}
          >
            <option value="READY">READY</option>
            <option value="ASSIGNMENT_PENDING">ASSIGNMENT_PENDING</option>
            <option value="ASSIGNED">ASSIGNED</option>
          </select>
        </label>
        <label className="toggle-row inline">
          <input
            type="checkbox"
            checked={seedForm.generateRoutes}
            onChange={(e) => onSeedFormChange((prev) => ({ ...prev, generateRoutes: e.target.checked }))}
          />
          Generate routes if supported
        </label>
        <label className="toggle-row inline">
          <input
            type="checkbox"
            checked={seedForm.generateAssignments}
            onChange={(e) => onSeedFormChange((prev) => ({ ...prev, generateAssignments: e.target.checked }))}
          />
          Generate assignments if supported
        </label>
      </div>
      <label className="toggle-row inline">
        <input
          type="checkbox"
          checked={seedForm.useBackendSeedWhenAvailable}
          onChange={(e) => onSeedFormChange((prev) => ({ ...prev, useBackendSeedWhenAvailable: e.target.checked }))}
        />
        Try backend scenario seed first when a scenario name is present
      </label>
      <div className="simulation-actions-grid">
        <button className="btn" onClick={onSeedCouriers} disabled={loading}>
          Seed couriers
        </button>
        <button className="btn" onClick={onSeedOrders} disabled={loading}>
          Seed orders
        </button>
        <button className="btn" onClick={onSeedFullScenario} disabled={loading}>
          Seed full scenario
        </button>
        <button className="btn danger" onClick={onClearSeededData} disabled={loading}>
          Clear seeded data / reset scenario
        </button>
      </div>
    </SimulationSection>

    <SimulationSection title="Actions" description="Primary controls for starting, stepping, and stopping the real simulation.">
      <div className="simulation-actions-grid">
        <button className="btn" onClick={onStart} disabled={loading}>
          Start
        </button>
        <button className="btn" onClick={onStartAllActive} disabled={loading}>
          Start All Active
        </button>
        <button className="btn" onClick={onStep} disabled={loading}>
          Step
        </button>
        <button className="btn danger" onClick={onStop} disabled={loading}>
          Stop
        </button>
      </div>
      
      <div className="simulation-actions-grid" style={{ marginTop: '1rem', borderTop: '1px solid #333', paddingTop: '1rem' }}>
        <label className="toggle-row inline">
          <input
            type="checkbox"
            checked={enableMovementSim}
            onChange={(e) => setEnableMovementSim(e.target.checked)}
          />
          Enable Frontend Auto-Simulator (Fast / Smooth)
        </label>
        {enableMovementSim && (
          <label>
            Speed Multiplier: {simSpeed}x
            <input
              type="range"
              min="1"
              max="10"
              step="1"
              value={simSpeed}
              onChange={(e) => setSimSpeed(parseInt(e.target.value))}
              style={{ marginLeft: '1rem' }}
            />
          </label>
        )}
      </div>
    </SimulationSection>

    <SimulationSection title="Live Event Log" description="Derived events from polling operational endpoints.">
      <div className="logs-panel">
        {eventLogs.length === 0 && <div className="empty-state">No live events yet.</div>}
        {eventLogs.map((logStr, i) => (
          <div key={`event-${i}`} className="log-entry info">
            <span>{logStr}</span>
          </div>
        ))}
      </div>
    </SimulationSection>

    <SimulationSection title="Logs and results" description="Recent frontend-side actions and seeding outcomes.">
      <div className="logs-panel">
        {logs.length === 0 && <div className="empty-state">No simulation logs yet.</div>}
        {logs.map((log) => (
          <div key={log.id} className={`log-entry ${log.level}`}>
            <strong>{log.timestamp}</strong>
            <span>{log.message}</span>
          </div>
        ))}
      </div>
    </SimulationSection>
  </div>
);

const SimulationSection: React.FC<{ title: string; description?: string; children: React.ReactNode }> = ({
  title,
  description,
  children,
}) => (
  <section className="simulation-section">
    <div className="simulation-section-header">
      <h3>{title}</h3>
      {description && <p>{description}</p>}
    </div>
    {children}
  </section>
);

const EmptyState: React.FC<{ message: string }> = ({ message }) => <div className="empty-state">{message}</div>;

export default AssignmentSimulatorPage;
