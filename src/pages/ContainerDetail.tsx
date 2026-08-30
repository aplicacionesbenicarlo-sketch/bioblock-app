import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, MapPin, Package, FileText, CheckCircle, Clock, AlertTriangle } from 'lucide-react';
import { getActiveService, getServiceHistory, getContainers, type Service } from '../lib/serviceStore';
import { CONTAINER_STATUS_LABELS, OPERATORS } from '../lib/masterData';
import { useAuthStore } from '../stores/authStore';
import './ContainerDetail.css';

const fmtDate = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const ContainerDetail = () => {
  const { id } = useParams<{ id: string }>(); // public_code like "CONT-0187"
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const actionParam = searchParams.get('action');

  const { profile } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const [isLoading, setIsLoading] = useState(true);
  const [container, setContainer] = useState<any>(null);
  const [allContainers, setAllContainers] = useState<any[]>([]);
  const [activeService, setActiveService] = useState<Service | null>(null);
  const [history, setHistory] = useState<Service[]>([]);
  
  // Incidence Modal State
  const [showIncidence, setShowIncidence] = useState(actionParam === 'incidencia');
  const [incidenceReason, setIncidenceReason] = useState('');
  const [incidenceCustom, setIncidenceCustom] = useState('');
  const [isSubmittingIncidence, setIsSubmittingIncidence] = useState(false);

  // Assignment Modal State
  const { users } = useAuthStore();
  const conductors = users.filter(u => u.role === 'conductor');
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [selectedAssignee, setSelectedAssignee] = useState<string>('ANY');

  // Swap Modal State
  const [showSwapModal, setShowSwapModal] = useState(false);
  const [selectedSwapContainer, setSelectedSwapContainer] = useState('');
  const [selectedDriverForSwap, setSelectedDriverForSwap] = useState('');

  useEffect(() => {
    const load = async () => {
      if (!id) return;
      setIsLoading(true);
      
      const containers = await getContainers();
      setAllContainers(containers);
      const cont = containers.find(c => c.public_code === id);
      
      if (cont) {
        setContainer(cont);
        const active = await getActiveService(id);
        setActiveService(active);
        const hist = await getServiceHistory(id);
        // Excluir el activo del historial
        setHistory(hist.filter(s => s.status === 'CERRADO' || s.status === 'CANCELADO'));
      }
      setIsLoading(false);
    };
    load();
  }, [id]);

  if (isLoading) return <div className="container" style={{ paddingTop: '2rem' }}>Cargando...</div>;
  if (!container) return <div className="container" style={{ paddingTop: '2rem' }}>Contenedor no encontrado.</div>;

  const statusLabel = CONTAINER_STATUS_LABELS[container.status] || { label: container.status, emoji: '📦', color: '#64748b' };

  return (
    <div className="cd-container container animate-fade-in" style={{ paddingBottom: '6rem' }}>
      
      {/* HEADER */}
      <div className="cd-header">
        <button className="cd-back" onClick={() => navigate(-1)}>
          <ChevronLeft size={20} /> Volver
        </button>
        <div className="cd-title-row">
          <h2>{container.public_code}</h2>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            {container.type && (
              <span 
                className="cd-status-badge" 
                style={{ backgroundColor: '#f3f4f6', color: '#374151', border: `1px solid #d1d5db` }}
              >
                {container.type}
              </span>
            )}
            <span 
              className="cd-status-badge" 
              style={{ backgroundColor: `${statusLabel.color}15`, color: statusLabel.color, border: `1px solid ${statusLabel.color}40` }}
            >
              {statusLabel.emoji} {statusLabel.label}
            </span>
          </div>
        </div>
      </div>

      {/* ACTIVE SERVICE ACTIONS */}
      <div className="cd-actions-section">
        {container.status === 'DISPONIBLE' && isAdmin && (
          <div className="card cd-action-card">
            <Package size={32} color="var(--color-primary)" />
            <div style={{ flex: 1 }}>
              <strong style={{ display: 'block', fontSize: '1.1rem', marginBottom: '0.2rem' }}>Planificar Entrega</strong>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>El contenedor está en BIOBLOC. Asignar orden a conductor.</p>
            </div>
            <button className="btn-primary cd-action-btn" onClick={() => navigate(`/admin/orders/new?container=${container.public_code}`)}>
              ASIGNAR ORDEN
            </button>
          </div>
        )}

        {container.status === 'DISPONIBLE' && !isAdmin && (
          <div className="card cd-action-card">
            <AlertTriangle size={32} color="var(--color-warning)" />
            <div style={{ flex: 1 }}>
              <strong style={{ display: 'block', fontSize: '1.1rem', marginBottom: '0.2rem' }}>No tienes tarea asignada</strong>
              <p style={{ color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>No puedes iniciar un movimiento libre. Solicita una orden de trabajo a administración.</p>
            </div>
          </div>
        )}

        {['ENTREGADO', 'PENDIENTE_RECOGIDA', 'PENDIENTE_ENTREGA'].includes(container.status) && activeService && (
          <div className="card cd-active-service">
            <div className="cd-active-header">
              <h3>Servicio Actual</h3>
              <span className="cd-service-number">#{String(activeService.service_number).padStart(6, '0')}</span>
            </div>
            
            <div className="cd-active-info">
              <p><strong>Cliente:</strong> {activeService.customer_name}</p>
              <p><strong>Obra:</strong> {activeService.site_name}</p>
              <p style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
                <MapPin size={14} /> {activeService.site_address}{activeService.site_city ? `, ${activeService.site_city}` : ''}{activeService.site_province ? ` (${activeService.site_province})` : ''}
              </p>
            </div>

            <div className="cd-active-actions">
              {container.status === 'ENTREGADO' && isAdmin && (
                <div style={{ display: 'flex', gap: '0.5rem', width: '100%', flexDirection: 'column' }}>
                  <button 
                    className="btn-warning cd-action-btn" 
                    onClick={() => navigate(`/admin/orders/new?container=${container.public_code}`)}
                  >
                    SOLICITAR RECOGIDA
                  </button>
                  <button 
                    className="btn-primary cd-action-btn" 
                    style={{ backgroundColor: '#3b82f6' }}
                    onClick={() => setShowSwapModal(true)}
                  >
                    CAMBIAR CONTENEDOR
                  </button>
                </div>
              )}

              {['PENDIENTE_RECOGIDA', 'PENDIENTE_ENTREGA'].includes(container.status) && (
                <div style={{ display: 'flex', gap: '0.5rem', width: '100%' }}>
                  {!isAdmin && (
                    <div style={{ padding: '0.75rem', backgroundColor: 'rgba(234, 179, 8, 0.1)', color: '#ca8a04', borderRadius: '8px', fontSize: '0.85rem' }}>
                      <AlertTriangle size={16} style={{ display: 'inline', marginRight: '0.4rem', verticalAlign: 'middle' }} />
                      Si tienes esta tarea asignada, iníciala desde <strong>Mis Tareas</strong>.
                    </div>
                  )}
                  {isAdmin && (
                    <button 
                      className="btn-outline cd-action-btn" 
                      onClick={() => {
                        import('../lib/serviceStore').then(({ updateService, updateContainerStatus }) => {
                          if (container.status === 'PENDIENTE_RECOGIDA') {
                            updateService(activeService.id, { pickup_requested_at: null });
                            updateContainerStatus(container.public_code, 'ENTREGADO');
                          } else {
                            updateService(activeService.id, { status: 'CANCELADO' });
                            updateContainerStatus(container.public_code, 'DISPONIBLE');
                          }
                          window.location.reload();
                        });
                      }}
                      style={{ flex: 1, fontSize: '0.75rem', padding: '0.5rem' }}
                    >
                      Anular Solicitud
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* HISTORY SECTION */}
      <h3 className="cd-section-title">Historial de Servicios</h3>
      
      {history.length === 0 ? (
        <div className="card cd-empty-history">
          <Clock size={32} color="var(--color-border)" />
          <p>No hay servicios previos registrados.</p>
        </div>
      ) : (
        <div className="cd-history-list">
          {history.map(svc => (
            <div key={svc.id} className="card cd-history-item" onClick={() => navigate(`/services/${svc.id}`)}>
              <div className="cd-history-header">
                <strong>#{String(svc.service_number).padStart(6, '0')}</strong>
                <span className="cd-history-date">{fmtDate(svc.closed_at)}</span>
              </div>
              <p className="cd-history-client">{svc.customer_name}</p>
              <p className="cd-history-site">{svc.site_name}</p>
              <div className="cd-history-docs">
                <FileText size={14} /> 3 Documentos
              </div>
            </div>
          ))}
        </div>
      )}

      {/* INCIDENCE MODAL */}
      {showIncidence && (
        <div className="modal-overlay" style={{ zIndex: 100 }}>
          <div className="modal-content animate-fade-in" style={{ padding: '2rem' }}>
            <h3 style={{ color: 'var(--color-error)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              ⚠️ Reportar Incidencia
            </h3>
            <p style={{ marginBottom: '1.5rem', color: 'var(--color-text-muted)' }}>
              Reporta cualquier problema con el contenedor <strong>{container.public_code}</strong>.
            </p>
            
            <div className="pf-form-group">
              <label>Motivo principal</label>
              <select className="input-field" value={incidenceReason} onChange={e => setIncidenceReason(e.target.value)}>
                <option value="">Selecciona un motivo...</option>
                <option value="Contenedor dañado o roto">Contenedor dañado o roto</option>
                <option value="Contenedor bloqueado / inaccesible">Contenedor bloqueado / inaccesible</option>
                <option value="Material no autorizado en el interior">Material no autorizado en el interior</option>
                <option value="Sobrepeso evidente">Sobrepeso evidente</option>
                <option value="Contenedor desaparecido">Contenedor desaparecido</option>
                <option value="Otro">Otro (Especificar)</option>
              </select>
            </div>

            <div className="pf-form-group full">
              <label>Descripción detallada</label>
              <textarea 
                className="input-field" 
                rows={3}
                placeholder="Escribe aquí los detalles..."
                value={incidenceCustom}
                onChange={e => setIncidenceCustom(e.target.value)}
              />
            </div>

            <div className="pf-form-group">
              <label>Reportado por (Operario)</label>
              <select className="input-field" id="incidence-operator">
                {conductors.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
              </select>
            </div>

            <div className="pf-form-group" style={{ marginTop: '1rem' }}>
              <label>Adjuntar Fotografía (Opcional)</label>
              <label style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem',
                padding: '1rem', border: '2px dashed var(--color-border)', borderRadius: '8px',
                cursor: 'pointer', backgroundColor: '#f8fafc', color: 'var(--color-text-main)'
              }}>
                <input 
                  type="file" 
                  accept="image/*" 
                  capture="environment" 
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      alert(`Foto "${e.target.files[0].name}" adjuntada correctamente.`);
                    }
                  }}
                />
                <span style={{ fontSize: '1.25rem' }}>📷</span> Tomar foto o subir imagen
              </label>
            </div>

            <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
              <button 
                className="btn-outline" 
                style={{ flex: 1 }} 
                onClick={() => {
                  setShowIncidence(false);
                  navigate(`/containers/${container.public_code}`);
                }}
              >
                Cancelar
              </button>
              <button 
                className="btn-primary" 
                style={{ flex: 1, backgroundColor: 'var(--color-error)' }}
                disabled={isSubmittingIncidence || (!incidenceReason && !incidenceCustom.trim())}
                onClick={async () => {
                  setIsSubmittingIncidence(true);
                  try {
                    const { updateContainerStatus } = await import('../lib/serviceStore');
                    await updateContainerStatus(container.public_code, 'INCIDENCIA');
                    
                    // Aquí se guardaría la incidencia real en una tabla (omitido para MVP local rápido)
                    alert('Incidencia registrada correctamente.');
                    window.location.href = `/containers/${container.public_code}`;
                  } catch(e) {
                    alert('Error al registrar incidencia');
                    setIsSubmittingIncidence(false);
                  }
                }}
              >
                {isSubmittingIncidence ? 'Reportando...' : 'Reportar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SOLICITAR RECOGIDA (ASIGNAR TRABAJADOR) */}
      {showAssignModal && (
        <div className="modal-overlay">
          <div className="modal-content animate-fade-in" style={{ maxWidth: '400px' }}>
            <h3 style={{ color: 'var(--color-primary)', marginBottom: '1rem' }}>Solicitar Recogida</h3>
            <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              Asigna a un trabajador para recoger el contenedor <strong>{container.public_code}</strong>.
            </p>
            
            <div className="pf-form-group">
              <label>Asignar a:</label>
              <select 
                className="input-field" 
                value={selectedAssignee}
                onChange={e => setSelectedAssignee(e.target.value)}
              >
                {conductors.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
                <option value="ANY" style={{ fontWeight: 'bold' }}>📍 Cualquier trabajador (El más cercano)</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
              <button 
                className="btn-outline" 
                style={{ flex: 1 }} 
                onClick={() => setShowAssignModal(false)}
              >
                Cancelar
              </button>
              <button 
                className="btn-primary" 
                style={{ flex: 1 }}
                onClick={async () => {
                  try {
                    const { updateService, updateContainerStatus } = await import('../lib/serviceStore');
                    await updateService(activeService!.id, { 
                      pickup_requested_at: new Date().toISOString(),
                      assigned_pickup_to: selectedAssignee
                    });
                    await updateContainerStatus(container.public_code, 'PENDIENTE_RECOGIDA');
                    window.location.reload();
                  } catch (e) {
                    alert('Error al solicitar recogida');
                  }
                }}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CAMBIO DE CONTENEDOR */}
      {showSwapModal && (
        <div className="modal-overlay">
          <div className="modal-content animate-fade-in" style={{ maxWidth: '400px' }}>
            <h3 style={{ color: 'var(--color-primary)', marginBottom: '1rem' }}>Cambio de Contenedor</h3>
            <p style={{ color: 'var(--color-text-muted)', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              Se solicitará la recogida del contenedor actual (<strong>{container.public_code}</strong>) y se asignará la entrega de uno nuevo a la misma obra.
            </p>
            
            <div className="pf-form-group">
              <label>Nuevo Contenedor (Disponible):</label>
              <select 
                className="input-field" 
                value={selectedSwapContainer}
                onChange={e => setSelectedSwapContainer(e.target.value)}
              >
                <option value="">Selecciona un contenedor...</option>
                {allContainers.filter(c => c.status === 'DISPONIBLE' && c.public_code !== container.public_code).map(c => (
                  <option key={c.public_code} value={c.public_code}>{c.public_code}</option>
                ))}
              </select>
            </div>

            <div className="pf-form-group">
              <label>Asignar Operación a:</label>
              <select 
                className="input-field" 
                value={selectedDriverForSwap}
                onChange={e => setSelectedDriverForSwap(e.target.value)}
              >
                <option value="">Selecciona un conductor...</option>
                {conductors.map(c => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>

            <div style={{ display: 'flex', gap: '1rem', marginTop: '2rem' }}>
              <button 
                className="btn-outline" 
                style={{ flex: 1 }} 
                onClick={() => setShowSwapModal(false)}
              >
                Cancelar
              </button>
              <button 
                className="btn-primary" 
                style={{ flex: 1 }}
                disabled={!selectedSwapContainer || !selectedDriverForSwap}
                onClick={async () => {
                  try {
                    const { updateService, updateContainerStatus, createService } = await import('../lib/serviceStore');
                    
                    // 1. Marcar actual para recogida
                    await updateService(activeService!.id, { 
                      pickup_requested_at: new Date().toISOString(),
                      assigned_pickup_to: selectedDriverForSwap,
                      pickup_destination: 'TRAIMED',
                      notes: `CAMBIO POR: ${selectedSwapContainer}`
                    });
                    await updateContainerStatus(container.public_code, 'PENDIENTE_RECOGIDA');

                    // 2. Crear nuevo servicio de entrega para el nuevo contenedor
                    await createService({
                      container_id: selectedSwapContainer,
                      container_code: selectedSwapContainer,
                      customer_name: activeService!.customer_name,
                      customer_cif: activeService!.customer_cif,
                      site_name: activeService!.site_name,
                      site_address: activeService!.site_address,
                      site_city: activeService!.site_city,
                      site_province: activeService!.site_province,
                      contact_name: activeService!.contact_name,
                      contact_phone: activeService!.contact_phone,
                      assigned_delivery_to: selectedDriverForSwap,
                      status: 'PENDIENTE_ENTREGA',
                      notes: `CAMBIO POR: ${container.public_code}`
                    } as any);
                    await updateContainerStatus(selectedSwapContainer, 'PENDIENTE_ENTREGA', undefined, undefined, activeService!.customer_name || undefined, activeService!.site_address || undefined);
                    
                    alert('Cambio de contenedor planificado correctamente.');
                    window.location.reload();
                  } catch (e) {
                    console.error(e);
                    alert('Error al planificar cambio de contenedor');
                  }
                }}
              >
                Confirmar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ContainerDetail;
