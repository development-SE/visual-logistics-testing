import React from 'react';

const Legend: React.FC = () => {
  return (
    <div className="panel" style={{ fontSize: '0.85rem' }}>
      <h3 className="panel-title" style={{ fontSize: '1rem' }}>Legend</h3>
      
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'green' }}></div>
          <span>Employee</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'blue' }}></div>
          <span>Contractor</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'red' }}></div>
          <span>Pickup</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'orange' }}></div>
          <span>Delivery</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '20px', height: '3px', background: 'gray' }}></div>
          <span>Active Route</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '20px', height: '3px', background: 'purple', borderBottom: '2px dashed #fff' }}></div>
          <span>Preview Route</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#dc2626' }}></div>
          <span>Route Stop Pickup</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: '#d97706' }}></div>
          <span>Route Stop Dropoff</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '20px', height: '3px', background: '#a855f7', borderStyle: 'dashed' }}></div>
          <span>Assignment Link</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <div style={{ width: '20px', height: '3px', background: '#2563eb' }}></div>
          <span>Selected Route</span>
        </div>
      </div>
    </div>
  );
};

export default Legend;
