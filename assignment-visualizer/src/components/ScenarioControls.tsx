import React, { useState } from 'react';
import type { AssignmentMapQuery } from '../api/logisticsDebugApi';

interface ScenarioControlsProps {
  query: Required<Pick<AssignmentMapQuery, 'maxCouriers' | 'maxRoutes' | 'maxAssignments'>>;
  autoRefresh: boolean;
  onQueryChange: (query: Required<Pick<AssignmentMapQuery, 'maxCouriers' | 'maxRoutes' | 'maxAssignments'>>) => void;
  onAutoRefreshChange: (enabled: boolean) => void;
  onSeedScenario: (scenario: string, query: AssignmentMapQuery) => Promise<void>;
  onResetData: () => Promise<void>;
  onRefresh: (query?: AssignmentMapQuery) => Promise<void>;
  loading: boolean;
}

const scenarios = [
  {
    id: 'custom-basic',
    label: 'Basic assignment',
    description: 'Small, predictable data set for first-pass routing checks.',
  },
  {
    id: 'company-employee-first',
    label: 'Employee priority',
    description: 'Confirms company employees beat contractors when policy requires it.',
  },
  {
    id: 'contractor-fallback',
    label: 'Contractor fallback',
    description: 'Exercises fallback when no eligible company employee is available.',
  },
  {
    id: 'reject-reassign',
    label: 'Reject and reassign',
    description: 'Shows reassignment behavior after courier rejection.',
  },
  {
    id: 'timeout-reassign',
    label: 'Timeout reassign',
    description: 'Tests assignment recovery when a courier does not respond.',
  },
  {
    id: 'capacity-route-insertion',
    label: 'Capacity insertion',
    description: 'Stresses route insertion with active loads and capacity limits.',
  },
  {
    id: 'express-nearest',
    label: 'Express nearest',
    description: 'Checks nearest-courier scoring for express service.',
  },
  {
    id: 'duplicate-protection',
    label: 'Duplicate protection',
    description: 'Validates duplicate assignment prevention for the same order.',
  },
];

const presets = [
  { label: 'Focused', maxCouriers: 20, maxRoutes: 20, maxAssignments: 50 },
  { label: 'Busy shift', maxCouriers: 75, maxRoutes: 75, maxAssignments: 150 },
  { label: 'Load test', maxCouriers: 200, maxRoutes: 200, maxAssignments: 500 },
];

const clampLimit = (value: number, fallback: number) => {
  if (!Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.round(value), 1), 1000);
};

const ScenarioControls: React.FC<ScenarioControlsProps> = ({
  query,
  autoRefresh,
  onQueryChange,
  onAutoRefreshChange,
  onSeedScenario,
  onResetData,
  onRefresh,
  loading,
}) => {
  const [selectedScenario, setSelectedScenario] = useState(scenarios[0].id);
  const activeScenario = scenarios.find(s => s.id === selectedScenario) || scenarios[0];

  const updateLimit = (key: keyof typeof query, value: string) => {
    onQueryChange({
      ...query,
      [key]: clampLimit(Number(value), query[key]),
    });
  };

  const applyPreset = (preset: typeof presets[number]) => {
    onQueryChange({
      maxCouriers: preset.maxCouriers,
      maxRoutes: preset.maxRoutes,
      maxAssignments: preset.maxAssignments,
    });
  };

  return (
    <div className="panel">
      <h3 className="panel-title">Scenario Controls</h3>
      
      <select 
        className="select-input"
        value={selectedScenario} 
        onChange={(e) => setSelectedScenario(e.target.value)}
        disabled={loading}
      >
        {scenarios.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
      </select>

      <div className="scenario-summary">
        <strong>{activeScenario.id}</strong>
        <span>{activeScenario.description}</span>
      </div>

      <div className="preset-row" aria-label="Load presets">
        {presets.map(preset => (
          <button
            key={preset.label}
            type="button"
            className="chip-button"
            onClick={() => applyPreset(preset)}
            disabled={loading}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="limit-grid">
        <label>
          Couriers
          <input
            className="number-input"
            type="number"
            min="1"
            max="1000"
            value={query.maxCouriers}
            onChange={(e) => updateLimit('maxCouriers', e.target.value)}
            disabled={loading}
          />
        </label>
        <label>
          Routes
          <input
            className="number-input"
            type="number"
            min="1"
            max="1000"
            value={query.maxRoutes}
            onChange={(e) => updateLimit('maxRoutes', e.target.value)}
            disabled={loading}
          />
        </label>
        <label>
          Assignments
          <input
            className="number-input"
            type="number"
            min="1"
            max="1000"
            value={query.maxAssignments}
            onChange={(e) => updateLimit('maxAssignments', e.target.value)}
            disabled={loading}
          />
        </label>
      </div>

      <label className="toggle-row">
        <input
          type="checkbox"
          checked={autoRefresh}
          onChange={(e) => onAutoRefreshChange(e.target.checked)}
        />
        Auto-refresh every 5 seconds
      </label>
      
      <div style={{ display: 'flex', gap: '10px' }}>
        <button 
          className="btn" 
          onClick={() => onSeedScenario(selectedScenario, query)}
          disabled={loading}
        >
          Seed Scenario
        </button>
        
        <button 
          className="btn" 
          onClick={() => onRefresh(query)}
          disabled={loading}
        >
          Refresh Map
        </button>
      </div>
      
      <button 
        className="btn danger" 
        onClick={() => onResetData()}
        disabled={loading}
        style={{ marginTop: '10px' }}
      >
        Reset Debug Data
      </button>
    </div>
  );
};

export default ScenarioControls;
