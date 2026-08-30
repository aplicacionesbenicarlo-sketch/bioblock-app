import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Truck, MapPin, Clock, ChevronRight, RefreshCw, Navigation } from 'lucide-react';
import { getPendingPickups, type Service } from '../lib/serviceStore';
import { useAuthStore } from '../stores/authStore';
import { updateContainerStatus } from '../lib/serviceStore'; // to handle cancel
import './Pickups.css';

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  const d = new Date(iso);
  const now = new Date();
  const diffH = (now.getTime() - d.getTime()) / 3600000;
  if (diffH < 1)   return 'Hace unos minutos';
  if (diffH < 24)  return `Hace ${Math.round(diffH)} h`;
  const diffD = Math.round(diffH / 24);
  if (diffD === 1) return 'Ayer';
  return `Hace ${diffD} días`;
};

const Pickups = () => {
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const [services, setServices] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const load = async () => {
    setIsLoading(true);
    let data = await getPendingPickups();
    if (profile?.role === 'conductor') {
      // Conductors only see it IF it was requested (PENDIENTE_RECOGIDA) AND assigned to them
      data = data.filter(s => 
        s.pickup_requested_at && 
        (s.assigned_pickup_to === profile.id || s.assigned_pickup_to === 'ANY' || !s.assigned_pickup_to)
      );
    }
    setServices(data);
    setSelectedIds([]);
    setIsLoading(false);
  };

  useEffect(() => { load(); }, []);

  const handleBulkCancel = async () => {
    if (!window.confirm(`¿Estás seguro de que deseas cancelar las ${selectedIds.length} recogidas seleccionadas?`)) return;
    
    // In mock: we just revert their container status to ENTREGADO
    for (const svcId of selectedIds) {
      const svc = services.find(s => s.id === svcId);
      if (svc) {
        await updateContainerStatus(svc.container_id, 'ENTREGADO');
      }
    }
    
    // In real app, we would also update the service `pickup_requested_at` to null or status to CERRADO
    
    await load();
  };

  const handleOptimizeRoute = () => {
    if (services.length === 0) {
      alert("No hay recogidas pendientes para optimizar.");
      return;
    }
    
    const waypoints = services
      .filter(s => s.pickup_requested_at) // Only optimize for actually requested pickups
      .map(s => s.site_address || s.site_name)
      .filter(Boolean)
      .map(address => encodeURIComponent(address as string))
      .join('|');
      
    // Origin and Destination default to Biobloc Base (Benicarló)
    const baseUrl = `https://www.google.com/maps/dir/?api=1&origin=Benicarlo,+Castellon&destination=Benicarlo,+Castellon`;
    const fullUrl = waypoints ? `${baseUrl}&waypoints=${waypoints}` : baseUrl;
    
    window.open(fullUrl, '_blank');
  };

  return (
    <div className="pickups-container container animate-fade-in" style={{ paddingBottom: '6rem' }}>
      <header className="pickups-header" style={{ alignItems: 'flex-start', flexDirection: 'column', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'flex-start' }}>
          <div>
            <h2>Recogidas Pendientes</h2>
            <p style={{ color: 'var(--color-text-muted)', marginTop: '0.25rem' }}>
              {isLoading ? 'Cargando...' : `${services.length} contenedor${services.length !== 1 ? 'es' : ''} en lista`}
            </p>
          </div>
          <button className="pickups-refresh" onClick={load} title="Actualizar" style={{ height: '38px', padding: '0 0.75rem', borderRadius: '8px' }}>
            <RefreshCw size={20} />
          </button>
        </div>
        
        <div style={{ display: 'flex', gap: '0.5rem', width: '100%', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' }}>
          <button 
            className="btn-outline" 
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: 'white' }}
            onClick={handleOptimizeRoute}
          >
            <Navigation size={16} /> OPTIMIZAR RUTA
          </button>

          {isAdmin && (
            <select 
              className="input-field" 
              style={{ width: 'auto', padding: '0.4rem 2rem 0.4rem 0.75rem', height: '36px', fontSize: '0.85rem' }}
              value=""
              onChange={(e) => {
                if (e.target.value === 'cancel') handleBulkCancel();
              }}
            >
              <option value="" disabled>⚙️ Acciones ({selectedIds.length})</option>
              {selectedIds.length > 0 && (
                <option value="cancel">❌ Cancelar recogidas</option>
              )}
            </select>
          )}
        </div>
      </header>

      {isLoading && (
        <div className="pickups-loading">
          <div className="loading-spinner" />
          <p>Cargando recogidas...</p>
        </div>
      )}

      {!isLoading && services.length === 0 && (
        <div className="pickups-empty card">
          <Truck size={48} color="var(--color-text-muted)" />
          <h3>Sin recogidas pendientes</h3>
          <p>No hay ningún contenedor en lista.</p>
        </div>
      )}

      <div className="pickups-list">
        {services.map(svc => {
          const isRequested = !!svc.pickup_requested_at;

          return (
            <div 
              key={svc.id} 
              className="pickup-card card"
              style={{ cursor: isAdmin ? 'pointer' : 'default', transition: 'box-shadow 0.2s' }}
              onClick={() => {
                if (isAdmin) {
                  navigate(`/containers/${svc.container_code || svc.container_id}`);
                }
              }}
            >
              <div className="pickup-card__header">
                <div className="pickup-card__code">
                  {isAdmin && (
                    <input 
                      type="checkbox" 
                      checked={selectedIds.includes(svc.id)}
                      onChange={(e) => {
                        e.stopPropagation();
                        setSelectedIds(prev => prev.includes(svc.id) ? prev.filter(id => id !== svc.id) : [...prev, svc.id]);
                      }}
                      onClick={e => e.stopPropagation()}
                      style={{ width: '1.2rem', height: '1.2rem', cursor: 'pointer', marginRight: '0.5rem' }}
                    />
                  )}
                  <span className="pickup-badge">🚛</span>
                  <strong>{svc.container_code || svc.container_id}</strong>
                  {svc.notes?.startsWith('CAMBIO POR: ') && (
                    <span style={{ marginLeft: '0.5rem', backgroundColor: '#3b82f6', color: 'white', padding: '0.1rem 0.4rem', borderRadius: '4px', fontSize: '0.7rem', fontWeight: 'bold' }}>
                      CAMBIO
                    </span>
                  )}
                </div>
                <span className="pickup-status-badge" style={{ backgroundColor: isRequested ? 'var(--color-warning)' : 'var(--color-primary-light)' }}>
                  {isRequested ? 'Recogida solicitada' : 'En cliente (Entregado)'}
                </span>
              </div>

              <div className="pickup-card__body">
                <div className="pickup-info-row">
                  <span className="pickup-info-label">Cliente</span>
                  <span className="pickup-info-value">{svc.customer_name || '—'}</span>
                </div>
                <div className="pickup-info-row">
                  <MapPin size={14} color="var(--color-warning)" />
                  <span className="pickup-info-value">{svc.site_address || svc.site_name || '—'}</span>
                </div>
                {isRequested ? (
                  <div className="pickup-info-row">
                    <Clock size={14} color="var(--color-text-muted)" />
                    <span className="pickup-info-value" style={{ color: 'var(--color-text-muted)' }}>
                      Solicitada: {fmtDate(svc.pickup_requested_at)}
                    </span>
                  </div>
                ) : (
                  <div className="pickup-info-row">
                    <Clock size={14} color="var(--color-text-muted)" />
                    <span className="pickup-info-value" style={{ color: 'var(--color-text-muted)' }}>
                      Entregado: Esperando asignación
                    </span>
                  </div>
                )}
                {isAdmin && svc.assigned_pickup_to && (
                  <div className="pickup-info-row" style={{ marginTop: '0.25rem' }}>
                    <span className="pickup-info-label">Asignado a</span>
                    <span className="pickup-info-value" style={{ fontWeight: 600, color: 'var(--color-primary)' }}>
                      {svc.assigned_pickup_to === 'ANY' ? 'Cualquier trabajador (📍 más cercano)' : (() => {
                        const { users } = useAuthStore.getState();
                        const u = users.find(x => x.id === svc.assigned_pickup_to);
                        return u ? u.name : '—';
                      })()}
                    </span>
                  </div>
                )}
                {svc.contact_name && (
                  <div className="pickup-info-row">
                    <span className="pickup-info-label">Contacto</span>
                    <span className="pickup-info-value">
                      {svc.contact_name} {svc.contact_phone ? `· ${svc.contact_phone}` : ''}
                    </span>
                  </div>
                )}
              </div>

              {!isAdmin && (
                <button
                  className="btn-primary pickup-action-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/pickup-flow/${svc.id}`);
                  }}
                >
                  <Truck size={20} />
                  INICIAR RECOGIDA
                  <ChevronRight size={20} />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default Pickups;
