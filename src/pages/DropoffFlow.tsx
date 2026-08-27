import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, CheckCircle, MapPin, Truck, Box } from 'lucide-react';
import { getService, updateService, updateContainerStatus, type Service } from '../lib/serviceStore';
import { useAuthStore } from '../stores/authStore';

const DropoffFlow = () => {
  const { serviceId } = useParams<{ serviceId: string }>();
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const [service, setService] = useState<Service | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!serviceId) return;
    getService(serviceId).then(s => {
      setService(s);
      setIsLoading(false);
    });
  }, [serviceId]);

  const handleConfirm = async () => {
    if (!service) return;
    setIsSaving(true);
    try {
      await updateService(service.id, {
        status: 'CERRADO',
        closed_at: new Date().toISOString(),
        closed_by: profile?.name || 'Conductor',
      });
      // Vuelve a estar vacío y en la base
      await updateContainerStatus(
        service.container_id, 
        'DISPONIBLE', 
        undefined, 
        undefined, 
        '', 
        'Base Bioblock (Pol. Collet)'
      );
      navigate('/');
    } catch (e) {
      console.error(e);
      alert('Error confirmando descarga');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return <div className="container" style={{ padding: '2rem', textAlign: 'center' }}>Cargando...</div>;
  }

  if (!service) return null;

  return (
    <div className="container animate-fade-in" style={{ paddingBottom: '6rem' }}>
      <header style={{ padding: '1rem 0', display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', color: 'var(--color-primary)' }}>
          <ChevronLeft size={24} />
        </button>
        <h2 style={{ margin: 0, fontSize: '1.25rem' }}>Descarga en Gestor</h2>
      </header>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', color: '#059669', fontWeight: 700 }}>
          <Truck size={24} />
          EN TRÁNSITO
        </div>
        <p style={{ color: 'var(--color-text-muted)', marginBottom: '1rem' }}>
          Este contenedor ya ha sido pesado en la base y debes llevarlo al destino final para vaciarlo.
        </p>

        <div style={{ display: 'grid', gap: '1rem', background: '#f8fafc', padding: '1rem', borderRadius: '8px' }}>
          <div>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>CONTENEDOR</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
              <Box size={16} /> {service.container_code || service.container_id}
            </div>
          </div>
          <div>
            <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>DESTINO FINAL (GESTOR)</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 600 }}>
              <MapPin size={16} color="var(--color-primary)" /> {service.pickup_destination || 'TRAIMED 21 S.L.'}
            </div>
          </div>
          {service.final_weight && (
            <div>
              <span style={{ display: 'block', fontSize: '0.75rem', color: '#64748b', fontWeight: 700 }}>PESO REAL (BÁSCULA)</span>
              <div style={{ fontWeight: 600 }}>{service.final_weight} kg</div>
            </div>
          )}
        </div>
      </div>

      <button 
        className="btn-primary" 
        style={{ width: '100%', padding: '1.25rem', fontSize: '1.1rem', marginTop: '2rem' }}
        onClick={handleConfirm}
        disabled={isSaving}
      >
        <CheckCircle size={24} />
        {isSaving ? 'GUARDANDO...' : 'CONFIRMAR VACIADO'}
      </button>
    </div>
  );
};

export default DropoffFlow;
