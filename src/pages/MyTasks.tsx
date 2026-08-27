import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, Truck, AlertCircle, MapPin, ChevronRight, Loader2 } from 'lucide-react';
import { getMyTasks, type Service } from '../lib/serviceStore';
import { useAuthStore } from '../stores/authStore';

const MyTasks = () => {
  const { profile } = useAuthStore();
  const navigate = useNavigate();
  const [tasks, setTasks] = useState<Service[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    getMyTasks(profile.id).then(t => {
      setTasks(t);
      setIsLoading(false);
    });
  }, [profile]);

  if (isLoading) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '4rem 2rem' }}>
        <Loader2 className="animate-spin" size={32} color="var(--color-primary)" />
        <p style={{ marginTop: '1rem', color: 'var(--color-text-muted)' }}>Cargando tareas...</p>
      </div>
    );
  }

  if (tasks.length === 0) {
    return (
      <div style={{ padding: '2rem 1rem', textAlign: 'center' }}>
        <div style={{ backgroundColor: 'var(--color-surface)', width: '64px', height: '64px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem auto' }}>
          <Package size={32} color="var(--color-text-muted)" />
        </div>
        <h3 style={{ fontSize: '1.25rem', marginBottom: '0.5rem' }}>No tienes tareas asignadas</h3>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
          La central no te ha asignado ninguna operación para hoy. 
          Si crees que es un error, contacta con administración.
        </p>
      </div>
    );
  }

  const getTaskIcon = (task: Service) => {
    if (task.status === 'PENDIENTE_ENTREGA') return <Truck size={24} color="var(--color-primary)" />;
    if (task.status === 'ACTIVO' && task.pickup_requested_at && !task.pickup_started_at) return <Package size={24} color="var(--color-warning)" />;
    if (task.status === 'ACTIVO' && task.pickup_started_at && !task.final_weight) return <Box size={24} color="#3b82f6" />;
    if (task.status === 'EN_TRANSITO') return <Truck size={24} color="#059669" />;
    return <Truck size={24} />;
  };

  const getTaskTitle = (task: Service) => {
    if (task.status === 'PENDIENTE_ENTREGA') return `ENTREGAR ${task.container_code || task.container_id}`;
    if (task.status === 'ACTIVO' && task.pickup_requested_at && !task.pickup_started_at) return `RECOGER ${task.container_code || task.container_id}`;
    if (task.status === 'ACTIVO' && task.pickup_started_at && !task.final_weight) return `PESAR EN BÁSCULA (${task.container_code || task.container_id})`;
    if (task.status === 'EN_TRANSITO') return `VACIAR EN GESTOR (${task.container_code || task.container_id})`;
    return `OPERACIÓN ${task.container_code || task.container_id}`;
  };

  const getOrigin = (task: Service) => {
    if (task.status === 'PENDIENTE_ENTREGA') return 'Base BIOBLOCK';
    if (task.status === 'ACTIVO' && !task.pickup_started_at) return task.site_name || task.customer_name || 'Ubicación del cliente';
    if (task.status === 'ACTIVO' && task.pickup_started_at && !task.final_weight) return task.site_name || task.customer_name || 'Ubicación del cliente';
    if (task.status === 'EN_TRANSITO') return 'Base BIOBLOCK (Pesado)';
    return '-';
  };

  const getDestination = (task: Service) => {
    if (task.status === 'PENDIENTE_ENTREGA') return task.site_name || task.customer_name || 'Ubicación del cliente';
    if (task.status === 'ACTIVO' && !task.pickup_started_at) return 'Base BIOBLOCK';
    if (task.status === 'ACTIVO' && task.pickup_started_at && !task.final_weight) return 'Base BIOBLOCK (Báscula)';
    if (task.status === 'EN_TRANSITO') return task.pickup_destination || 'Gestor (Ej. Traimed)';
    return '-';
  };

  const handleStartTask = (task: Service) => {
    if (task.status === 'PENDIENTE_ENTREGA') {
      navigate(`/deliver/${task.container_id}?taskId=${task.id}`);
    } else if (task.status === 'ACTIVO' && task.pickup_started_at && !task.final_weight) {
      navigate(`/weigh/${task.id}`);
    } else if (task.status === 'EN_TRANSITO') {
      navigate(`/dropoff/${task.id}`);
    } else {
      navigate(`/pickup-flow/${task.id}`);
    }
  };

  return (
    <div className="container animate-fade-in" style={{ paddingBottom: '6rem' }}>
      <header style={{ padding: '1.5rem 0 1rem 0' }}>
        <h2 style={{ fontSize: '1.5rem', color: 'var(--color-text-main)', marginBottom: '0.25rem' }}>Mis Tareas</h2>
        <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>
          Tienes {tasks.length} {tasks.length === 1 ? 'operación pendiente' : 'operaciones pendientes'} hoy. Puedes iniciarlas en el orden que prefieras.
        </p>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {tasks.map((task, idx) => (
          <div 
            key={task.id} 
            className="card" 
            style={{ padding: '0', overflow: 'hidden', cursor: 'pointer', border: '2px solid transparent', transition: 'border 0.2s, transform 0.2s' }}
            onClick={() => handleStartTask(task)}
            onMouseEnter={(e) => e.currentTarget.style.border = '2px solid var(--color-primary)'}
            onMouseLeave={(e) => e.currentTarget.style.border = '2px solid transparent'}
          >
            {/* Cabecera de la tarjeta */}
            <div style={{ 
              backgroundColor: task.status === 'PENDIENTE_ENTREGA' ? 'var(--color-primary)' : 'var(--color-warning)', 
              padding: '1rem', 
              color: task.status === 'PENDIENTE_ENTREGA' ? 'white' : '#78350f', // dark amber text for warning bg
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                <div style={{ backgroundColor: 'rgba(255,255,255,0.3)', padding: '0.5rem', borderRadius: '8px' }}>
                  {task.status === 'PENDIENTE_ENTREGA' ? <Truck size={20} /> : <Package size={20} />}
                </div>
                <h4 style={{ fontSize: '1.1rem', fontWeight: 700, margin: 0 }}>
                  {getTaskTitle(task)}
                </h4>
              </div>
              <div style={{ fontSize: '0.85rem', fontWeight: 700, backgroundColor: 'rgba(255,255,255,0.3)', padding: '0.2rem 0.6rem', borderRadius: '12px' }}>
                #{idx + 1}
              </div>
            </div>
            
            {/* Cuerpo de la tarjeta */}
            <div style={{ padding: '1.25rem' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <div style={{ color: 'var(--color-text-muted)', marginTop: '2px' }}><MapPin size={18} /></div>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', marginBottom: '2px' }}>Recoger en</div>
                    <div style={{ fontWeight: 600 }}>{getOrigin(task)}</div>
                    {task.status === 'ACTIVO' && task.site_address && <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>{task.site_address}{task.site_city ? `, ${task.site_city}` : ''}{task.site_province ? ` (${task.site_province})` : ''}</div>}
                  </div>
                </div>
                
                <div style={{ width: '2px', height: '24px', backgroundColor: '#e2e8f0', marginLeft: '11px', marginTop: '-12px', marginBottom: '-12px' }} />

                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'flex-start' }}>
                  <div style={{ color: 'var(--color-primary)', marginTop: '2px' }}><MapPin size={18} /></div>
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', marginBottom: '2px' }}>Entregar a</div>
                    <div style={{ fontWeight: 600 }}>{getDestination(task)}</div>
                    {task.status === 'PENDIENTE_ENTREGA' && task.site_address && <div style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>{task.site_address}{task.site_city ? `, ${task.site_city}` : ''}{task.site_province ? ` (${task.site_province})` : ''}</div>}
                  </div>
                </div>
              </div>
              
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', color: 'var(--color-primary)', fontWeight: 700, fontSize: '0.9rem' }}>
                  INICIAR TAREA <ChevronRight size={18} />
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default MyTasks;
