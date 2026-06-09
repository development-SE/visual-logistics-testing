import api from './authApi';
import type {
  AssignmentMapSnapshotResponse,
  CandidatePreviewResponse,
  SimulationStartRequest,
  SimulationStatusResponse
} from '../types/assignment';

const BASE_URL = '/api/v1/logistics/debug';

export interface AssignmentMapQuery {
  orderId?: string;
  scenario?: string;
  cityScope?: 'ASTANA' | 'ALMATY' | 'CUSTOM' | string;
  customMinLat?: number;
  customMinLng?: number;
  customMaxLat?: number;
  customMaxLng?: number;
  maxCouriers?: number;
  maxRoutes?: number;
  maxAssignments?: number;
}

export const getAssignmentMap = async (params: AssignmentMapQuery): Promise<AssignmentMapSnapshotResponse> => {
  const response = await api.get<AssignmentMapSnapshotResponse>(`${BASE_URL}/assignment-map`, { params });
  return response.data;
};

export const previewAssignment = async (orderId: string): Promise<CandidatePreviewResponse> => {
  const response = await api.post<CandidatePreviewResponse>(`${BASE_URL}/assignment-preview/${orderId}`);
  return response.data;
};

export const triggerRealAssignment = async (orderId: string): Promise<void> => {
  await api.post(`/api/v1/logistics/assignments/auto/${orderId}`);
};

export const seedScenario = async (scenarioName: string): Promise<void> => {
  await api.post(`${BASE_URL}/scenarios/${scenarioName}`);
};

export const resetDebugData = async (): Promise<void> => {
  await api.delete(`${BASE_URL}/scenarios/current`);
};

export const startSimulation = async (request: SimulationStartRequest): Promise<SimulationStatusResponse> => {
  const response = await api.post<SimulationStatusResponse>(`${BASE_URL}/simulation/start`, request);
  return response.data;
};

export const stepSimulation = async (): Promise<SimulationStatusResponse> => {
  const response = await api.post<SimulationStatusResponse>(`${BASE_URL}/simulation/step`);
  return response.data;
};

export const stopSimulation = async (): Promise<SimulationStatusResponse> => {
  const response = await api.post<SimulationStatusResponse>(`${BASE_URL}/simulation/stop`);
  return response.data;
};

export const getSimulationStatus = async (): Promise<SimulationStatusResponse> => {
  const response = await api.get<SimulationStatusResponse>(`${BASE_URL}/simulation/status`);
  return response.data;
};
