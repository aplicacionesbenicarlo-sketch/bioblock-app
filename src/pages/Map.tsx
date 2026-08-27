import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getContainers } from '../lib/serviceStore';
import { containerTypeColors } from '../lib/mockData';
import type { MockContainer, ContainerType } from '../lib/mockData';
import { Package } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Fix for default Leaflet markers in React
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// Custom Icons based on status and type
const createIcon = (statusColor: string, typeColor: string) => {
  return new L.DivIcon({
    className: 'custom-leaflet-icon',
    html: `<div style="background-color: ${typeColor}; width: 28px; height: 28px; border-radius: 50%; border: 5px solid ${statusColor}; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
  });
};

const statusColors: Record<MockContainer['status'], string> = {
  'DISPONIBLE': '#16a34a',
  'ENTREGADO': '#0f172a',
  'PENDIENTE_RECOGIDA': '#ea580c',
  'INCIDENCIA': '#dc2626',
  'PENDIENTE_ENTREGA': '#0284c7',
  'EN_BASE_BASCULA': '#0891b2',
  'EN_TRANSITO_GESTOR': '#059669',
  'EN_BIOBLOCK_PENDIENTE_TICKET': '#0891b2'
};

const MapUpdater = ({ containers }: { containers: MockContainer[] }) => {
  const map = useMap();
  useEffect(() => {
    if (containers.length > 0) {
      const bounds = L.latLngBounds(containers.map(c => [c.latitude, c.longitude]));
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [containers, map]);
  return null;
};

const Map = () => {
  const navigate = useNavigate();
  // Center roughly on Benicarló (fallback)
  const center: [number, number] = [40.416, 0.427];
  
  const [containers, setContainers] = useState<MockContainer[]>([]);

  useEffect(() => {
    getContainers().then(data => setContainers(data));
  }, []);

  return (
    <div style={{ height: 'calc(100vh - 80px)', width: '100%', position: 'relative' }}>
      <div style={{
        position: 'absolute',
        top: '1rem',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 1000,
        background: 'rgba(255,255,255,0.9)',
        padding: '0.5rem 1rem',
        borderRadius: '99px',
        boxShadow: '0 4px 6px rgba(0,0,0,0.1)',
        fontWeight: 600,
        color: 'var(--color-primary)'
      }}>
        📍 Mapa de Contenedores ({containers.length})
      </div>

      <MapContainer 
        center={center} 
        zoom={13} 
        style={{ height: '100%', width: '100%', zIndex: 0 }}
      >
        <MapUpdater containers={containers} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {containers.map(container => {
          const typeColor = (container.type && containerTypeColors[container.type as ContainerType]) || '#ffffff';
          const sColor = statusColors[container.status] || '#999999';
          
          return (
          <Marker 
            key={container.id} 
            position={[container.latitude, container.longitude]}
            icon={createIcon(sColor, typeColor)}
          >
            <Popup>
              <div style={{ minWidth: '150px' }}>
                <h3 style={{ margin: '0 0 0.25rem 0', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                  <Package size={16} /> {container.public_code}
                </h3>
                {container.type && (
                  <span style={{ display: 'inline-block', backgroundColor: typeColor, color: '#333', fontSize: '0.75rem', fontWeight: 600, padding: '0.1rem 0.4rem', borderRadius: '4px', marginBottom: '0.5rem' }}>
                    {container.type}
                  </span>
                )}
                <p style={{ margin: '0 0 0.25rem 0', fontWeight: 600 }}>{container.status.replace(/_/g, ' ')}</p>
                {container.customer && <p style={{ margin: '0 0 0.25rem 0' }}>{container.customer}</p>}
                <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.8rem', color: '#666' }}>{container.address}</p>
                <button 
                  onClick={() => navigate(`/containers/${container.public_code}`)}
                  style={{
                    width: '100%',
                    padding: '0.5rem',
                    background: 'var(--color-primary)',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer'
                  }}
                >
                  Ver Ficha
                </button>
              </div>
            </Popup>
          </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
};

export default Map;
