import React, { useEffect, useState, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  PieChart, Search, AlertTriangle, Clock, MapPin, 
  CheckCircle, ChevronRight, Filter, AlertCircle, Calendar,
  Printer, FileText, Check
} from 'lucide-react';
import { getContainers, getAllCompletedServices, getAllDocuments, type ServiceDocument } from '../lib/serviceStore';
import { useAuthStore } from '../stores/authStore';

// --- HELPERS ---
const fmtDateShort = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
};

const fmtDateTime = (iso?: string | null) => {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};

const getDaysSince = (iso?: string | null) => {
  if (!iso) return 0;
  const ms = new Date().getTime() - new Date(iso).getTime();
  return Math.floor(ms / (1000 * 60 * 60 * 24));
};

const getRelativeTimeText = (iso?: string | null) => {
  if (!iso) return '—';
  const days = getDaysSince(iso);
  if (days === 0) return 'Hoy';
  if (days === 1) return 'Ayer';
  return `Hace ${days} días`;
};

const Dashboard = () => {
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const [isLoading, setIsLoading] = useState(true);
  const [containers, setContainers] = useState<any[]>([]);
  const [completedServices, setCompletedServices] = useState<any[]>([]);
  const [allDocs, setAllDocs] = useState<ServiceDocument[]>([]);

  const [filter, setFilter] = useState<'ALL' | 'DISPONIBLE' | 'ENTREGADO' | 'PENDIENTE_RECOGIDA' | 'INCIDENCIA' | 'EN_TRAIMED' | 'BASCULA'>('ALL');
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!isAdmin) {
      navigate('/');
      return;
    }
    const load = async () => {
      setIsLoading(true);
      const [data, completed, docs] = await Promise.all([
        getContainers(),
        getAllCompletedServices(),
        getAllDocuments()
      ]);
      setContainers(data);
      setCompletedServices(completed);
      setAllDocs(docs);
      setIsLoading(false);
    };
    load();
  }, [isAdmin, navigate]);

  // --- DERIVED DATA ---
  const kpis = useMemo(() => {
    return {
      total: containers.length,
      disponibles: containers.filter(c => c.status === 'DISPONIBLE').length,
      enObra: containers.filter(c => c.status === 'ENTREGADO').length,
      pendientes: containers.filter(c => c.status === 'PENDIENTE_RECOGIDA').length,
      incidencias: containers.filter(c => c.status === 'INCIDENCIA').length,
      enBascula: containers.filter(c => c.status === 'EN_BASE_BASCULA' || c.status === 'EN_TRANSITO_GESTOR').length,
      enTraimed: completedServices.length // Using closed services as Traimed deliveries
    };
  }, [containers, completedServices]);

  const attentionItems = useMemo(() => {
    const items: any[] = [];
    containers.forEach(c => {
      if (c.status === 'INCIDENCIA') {
        items.push({ id: c.public_code, type: 'INCIDENCIA', msg: `Incidencia activa en ${c.public_code}`, color: 'var(--color-error)', icon: <AlertTriangle size={16} /> });
      }
      const days = getDaysSince(c.last_update);
      if (c.status === 'ENTREGADO' && days > 30) {
        items.push({ id: c.public_code, type: 'TIME', msg: `${c.public_code} lleva ${days} días en ${c.customer || 'obra'}`, color: '#d97706', icon: <Clock size={16} /> });
      }
      if (c.status === 'PENDIENTE_RECOGIDA' && days > 3) {
        items.push({ id: c.public_code, type: 'DELAY', msg: `Recogida retrasada para ${c.public_code} (${days} días)`, color: '#d97706', icon: <Clock size={16} /> });
      }
    });
    return items.sort((a, b) => a.type === 'INCIDENCIA' ? -1 : 1);
  }, [containers]);

  const filteredContainers = useMemo(() => {
    return containers.filter(c => {
      if (filter === 'DISPONIBLE' && c.status !== 'DISPONIBLE') return false;
      if (filter === 'ENTREGADO' && c.status !== 'ENTREGADO') return false;
      if (filter === 'PENDIENTE_RECOGIDA' && c.status !== 'PENDIENTE_RECOGIDA') return false;
      if (filter === 'INCIDENCIA' && c.status !== 'INCIDENCIA') return false;
      if (filter === 'BASCULA' && c.status !== 'EN_BASE_BASCULA' && c.status !== 'EN_TRANSITO_GESTOR') return false;
      
      if (search) {
        const q = search.toLowerCase();
        const matchCode = c.public_code?.toLowerCase().includes(q);
        const matchCustomer = c.customer?.toLowerCase().includes(q);
        const matchAddress = c.address?.toLowerCase().includes(q);
        if (!matchCode && !matchCustomer && !matchAddress) return false;
      }
      return true;
    }).sort((a, b) => {
      const order: Record<string, number> = { 'INCIDENCIA': 0, 'PENDIENTE_RECOGIDA': 1, 'ENTREGADO': 2, 'EN_BASE_BASCULA': 3, 'EN_TRANSITO_GESTOR': 4, 'DISPONIBLE': 5 };
      return (order[a.status] ?? 9) - (order[b.status] ?? 9);
    });
  }, [containers, filter, search]);

  const filteredTraimed = useMemo(() => {
    return completedServices.filter(svc => {
      if (search) {
        const q = search.toLowerCase();
        const matchCode = svc.container_code?.toLowerCase().includes(q);
        const matchCustomer = svc.customer_name?.toLowerCase().includes(q);
        if (!matchCode && !matchCustomer) return false;
      }
      return true;
    });
  }, [completedServices, search]);

  if (!isAdmin) return null;

  // --- RENDER HELPERS ---
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'DISPONIBLE': return 'bg-green-100 text-green-800';
      case 'ENTREGADO': return 'bg-slate-100 text-slate-800';
      case 'PENDIENTE_RECOGIDA': return 'bg-orange-100 text-orange-800';
      case 'INCIDENCIA': return 'bg-red-100 text-red-800';
      case 'EN_BASE_BASCULA': return 'bg-blue-100 text-blue-800';
      case 'EN_TRANSITO_GESTOR': return 'bg-teal-100 text-teal-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const renderBadge = (status: string) => {
    switch (status) {
      case 'DISPONIBLE':
        return <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', backgroundColor: '#dcfce7', color: '#166534', fontSize: '0.75rem', fontWeight: 700 }}>🟢 DISPONIBLE</span>;
      case 'EN_BASE_BASCULA':
        return <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', backgroundColor: '#dbeafe', color: '#1e40af', fontSize: '0.75rem', fontWeight: 700 }}>🔵 EN BÁSCULA</span>;
      case 'EN_TRANSITO_GESTOR':
        return <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', backgroundColor: '#ccfbf1', color: '#115e59', fontSize: '0.75rem', fontWeight: 700 }}>💧 EN TRÁNSITO</span>;
      case 'ENTREGADO':
        return <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', backgroundColor: '#ffedd5', color: '#9a3412', fontSize: '0.75rem', fontWeight: 700 }}>🟠 EN OBRA</span>;
      case 'PENDIENTE_RECOGIDA':
        return <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', backgroundColor: '#fef08a', color: '#854d0e', fontSize: '0.75rem', fontWeight: 700 }}>🟡 RECOGIDA PDTE</span>;
      case 'INCIDENCIA':
        return <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', backgroundColor: '#fee2e2', color: '#991b1b', fontSize: '0.75rem', fontWeight: 700 }}>🔴 INCIDENCIA</span>;
      default:
        return <span style={{ padding: '0.2rem 0.6rem', borderRadius: '4px', backgroundColor: '#f1f5f9', color: '#475569', fontSize: '0.75rem', fontWeight: 700 }}>⚪ {status}</span>;
    }
  };

  const getDocStatus = (serviceId: string) => {
    const docs = allDocs.filter(d => d.service_id === serviceId);
    const hasAlb = docs.some(d => d.doc_type === 'ALBARAN');
    const hasDI = docs.some(d => d.doc_type === 'DI');
    const hasTicket = docs.some(d => d.doc_type === 'TICKET_BASCULA');
    const count = [hasAlb, hasDI, hasTicket].filter(Boolean).length;
    
    if (count === 3) return { icon: '🟢', text: 'Doc. completa', color: '#166534', bg: '#dcfce7' };
    if (count > 0) return { icon: '🟡', text: `${3 - count} doc. pdte`, color: '#854d0e', bg: '#fef08a' };
    return { icon: '🔴', text: 'Sin doc.', color: '#991b1b', bg: '#fee2e2' };
  };

  const printDashboard = () => {
    window.print();
  };

  return (
    <>
      <style>{`
        @media print {
          .no-print { display: none !important; }
          .print-only { display: block !important; }
          body { background: white; margin: 0; padding: 0; }
          .container { padding: 0 !important; max-width: 100% !important; margin: 0 !important; }
          .card { border: none !important; box-shadow: none !important; padding: 0 !important; margin-bottom: 2rem !important; }
          .print-header { border-bottom: 2px solid #166534; padding-bottom: 1rem; margin-bottom: 1.5rem; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #ccc; padding: 0.5rem; font-size: 10pt; }
          th { background-color: #f8fafc; font-weight: bold; }
        }
      `}</style>
      
      <div className="container animate-fade-in" style={{ paddingBottom: '6rem', paddingTop: '1.5rem', maxWidth: '1200px', margin: '0 auto' }}>
        
        {/* PRINT ONLY HEADER */}
        <div className="print-only" style={{ display: 'none' }}>
          <div className="print-header">
            <h1 style={{ color: '#166534', margin: '0 0 0.5rem 0' }}>BIOBLOC</h1>
            <h2 style={{ margin: '0 0 0.25rem 0' }}>Dashboard de Operaciones</h2>
            <p style={{ margin: 0, color: '#666' }}>
              Listado: {filter === 'EN_TRAIMED' ? 'Entregados a Traimed' : filter} | 
              Fecha: {fmtDateTime(new Date().toISOString())}
            </p>
          </div>
        </div>

        {/* 1. HEADER */}
        <header className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 style={{ color: 'var(--color-primary)', fontSize: '1.8rem', display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0 }}>
              <PieChart size={28} /> Dashboard de Operaciones
            </h2>
            <p style={{ color: 'var(--color-text-muted)', margin: '0.25rem 0 0 0' }}>Control global de contenedores</p>
          </div>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn-outline" onClick={printDashboard} style={{ fontSize: '0.9rem', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Printer size={16} /> Imprimir / Exportar
            </button>
            <button className="btn-primary" onClick={() => navigate('/containers')} style={{ fontSize: '0.9rem', padding: '0.5rem 1rem' }}>
              Gestionar Contenedores
            </button>
          </div>
        </header>

        {isLoading ? (
          <div style={{ textAlign: 'center', padding: '4rem 0', color: 'var(--color-text-muted)' }}>Cargando datos globales...</div>
        ) : (
          <>
            {/* 2. KPIs PRINCIPALES */}
            <div className="no-print" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '0.75rem', marginBottom: '2rem' }}>
              <div 
                className="card" 
                style={{ padding: '0.75rem', textAlign: 'center', cursor: 'pointer', border: filter === 'ALL' ? '2px solid var(--color-primary)' : '1px solid var(--color-border)' }}
                onClick={() => setFilter('ALL')}
              >
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--color-text-main)' }}>{kpis.total}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Total</div>
              </div>
              
              <div 
                className="card" 
                style={{ padding: '0.75rem', textAlign: 'center', cursor: 'pointer', border: filter === 'DISPONIBLE' ? '2px solid #16a34a' : '1px solid var(--color-border)' }}
                onClick={() => setFilter('DISPONIBLE')}
              >
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#16a34a' }}>{kpis.disponibles}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Disponibles</div>
              </div>

              <div 
                className="card" 
                style={{ padding: '0.75rem', textAlign: 'center', cursor: 'pointer', border: filter === 'ENTREGADO' ? '2px solid #d97706' : '1px solid var(--color-border)' }}
                onClick={() => setFilter('ENTREGADO')}
              >
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#d97706' }}>{kpis.enObra}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>En Obra</div>
              </div>

              <div 
                className="card" 
                style={{ padding: '0.75rem', textAlign: 'center', cursor: 'pointer', border: filter === 'PENDIENTE_RECOGIDA' ? '2px solid #ca8a04' : '1px solid var(--color-border)' }}
                onClick={() => setFilter('PENDIENTE_RECOGIDA')}
              >
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#ca8a04' }}>{kpis.pendientes}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Recogidas Pdte.</div>
              </div>

              <div 
                className="card" 
                style={{ padding: '0.75rem', textAlign: 'center', cursor: 'pointer', border: filter === 'EN_TRAIMED' ? '2px solid #059669' : '1px solid var(--color-border)' }}
                onClick={() => setFilter('EN_TRAIMED')}
              >
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#059669' }}>{kpis.enTraimed}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Entregados Traimed</div>
              </div>

              <div 
                className="card" 
                style={{ padding: '0.75rem', textAlign: 'center', cursor: 'pointer', border: filter === 'BASCULA' ? '2px solid #1e40af' : '1px solid var(--color-border)' }}
                onClick={() => setFilter('BASCULA')}
              >
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#1e40af' }}>{kpis.enBascula}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>En Báscula / Tránsito</div>
              </div>

              <div 
                className="card" 
                style={{ padding: '0.75rem', textAlign: 'center', cursor: 'pointer', border: filter === 'INCIDENCIA' ? '2px solid #dc2626' : '1px solid var(--color-border)' }}
                onClick={() => setFilter('INCIDENCIA')}
              >
                <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#dc2626' }}>{kpis.incidencias}</div>
                <div style={{ color: 'var(--color-text-muted)', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase' }}>Incidencias</div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 3fr) minmax(0, 1fr)', gap: '1.5rem', alignItems: 'start' }}>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                {/* 3. SECCIÓN "REQUIERE ATENCIÓN" */}
                <div className="card no-print" style={{ padding: '1.25rem', backgroundColor: attentionItems.length > 0 ? '#fff' : '#f8fafc' }}>
                  <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem', fontSize: '1.1rem', color: attentionItems.length > 0 ? 'var(--color-text-main)' : 'var(--color-success)' }}>
                    {attentionItems.length > 0 ? <AlertCircle size={20} color="#d97706" /> : <CheckCircle size={20} />} 
                    {attentionItems.length > 0 ? 'Requiere Atención' : 'Todo bajo control'}
                  </h3>
                  
                  {attentionItems.length === 0 ? (
                    <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem', margin: 0 }}>
                      No existen incidencias ni acciones urgentes en este momento.
                    </p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                      {attentionItems.slice(0, 5).map((item, i) => (
                        <div key={`${item.id}-${i}`} onClick={() => navigate(`/containers/${item.id}`)} style={{ 
                          display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.75rem 1rem', 
                          backgroundColor: `${item.color}10`, borderLeft: `3px solid ${item.color}`, 
                          borderRadius: '4px', cursor: 'pointer' 
                        }}>
                          <div style={{ color: item.color }}>{item.icon}</div>
                          <div style={{ fontSize: '0.9rem', fontWeight: 500, flex: 1, color: 'var(--color-text-main)' }}>{item.msg}</div>
                          <ChevronRight size={16} color="var(--color-text-muted)" />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. CONTROL DE CONTENEDORES (LISTADO MAESTRO) */}
                <div className="card" style={{ padding: '1.5rem' }}>
                  <div className="no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
                    <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--color-text-main)' }}>
                      {filter === 'EN_TRAIMED' ? 'Historial: Entregados a Traimed' : 'Control de Contenedores'}
                    </h3>
                    
                    <div style={{ position: 'relative', width: '300px', maxWidth: '100%' }}>
                      <Search size={18} color="var(--color-text-muted)" style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                      <input 
                        type="text" 
                        className="input-field" 
                        placeholder="Buscar..." 
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        style={{ margin: 0, paddingLeft: '35px', backgroundColor: '#f8fafc', border: '1px solid var(--color-border)' }}
                      />
                    </div>
                  </div>

                  {filter === 'EN_TRAIMED' ? (
                    /* ----- TABLA TRAIMED ----- */
                    filteredTraimed.length === 0 ? (
                      <div className="no-print" style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-text-muted)' }}>
                        <Filter size={32} style={{ opacity: 0.2, margin: '0 auto 1rem auto' }} />
                        <p>No encontramos contenedores entregados a Traimed con estos filtros.</p>
                      </div>
                    ) : (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '800px' }}>
                          <thead>
                            <tr style={{ borderBottom: '2px solid var(--color-border)', color: 'var(--color-text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Contenedor</th>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Procedencia (Cliente)</th>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Entregado Traimed</th>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Gestión</th>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Documentos</th>
                              <th className="no-print" style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}></th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredTraimed.map(svc => {
                              const docState = getDocStatus(svc.id);
                              return (
                                <tr 
                                  key={svc.id} 
                                  className="no-print-hover"
                                  onClick={() => navigate(`/services/${svc.id}`)}
                                  style={{ borderBottom: '1px solid var(--color-border)', cursor: 'pointer' }}
                                >
                                  <td style={{ padding: '1rem 0.5rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                                    {svc.container_code || svc.container_id}
                                  </td>
                                  <td style={{ padding: '1rem 0.5rem' }}>
                                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-main)' }}>{svc.customer_name || 'Desconocido'}</div>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>{svc.site_name || 'Base'}</div>
                                  </td>
                                  <td style={{ padding: '1rem 0.5rem' }}>
                                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-main)' }}>{fmtDateTime(svc.closed_at)}</div>
                                    <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)' }}>Recogido {fmtDateShort(svc.returned_at)}</div>
                                  </td>
                                  <td style={{ padding: '1rem 0.5rem' }}>
                                    <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)', fontFamily: 'monospace' }}>#{String(svc.service_number).padStart(6, '0')}</span>
                                  </td>
                                  <td style={{ padding: '1rem 0.5rem' }}>
                                    <span style={{ padding: '0.2rem 0.5rem', borderRadius: '4px', backgroundColor: docState.bg, color: docState.color, fontSize: '0.75rem', fontWeight: 600 }}>
                                      {docState.icon} {docState.text}
                                    </span>
                                  </td>
                                  <td className="no-print" style={{ padding: '1rem 0.5rem', textAlign: 'right' }}>
                                    <span style={{ fontSize: '0.8rem', color: 'var(--color-primary)', fontWeight: 600 }}>Ver</span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )
                  ) : (
                    /* ----- TABLA CONTENEDORES REGULAR ----- */
                    filteredContainers.length === 0 ? (
                      <div className="no-print" style={{ textAlign: 'center', padding: '3rem 1rem', color: 'var(--color-text-muted)' }}>
                        <Filter size={32} style={{ opacity: 0.2, margin: '0 auto 1rem auto' }} />
                        <p>No encontramos contenedores con estos filtros.</p>
                      </div>
                    ) : (
                      <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', minWidth: '700px' }}>
                          <thead>
                            <tr style={{ borderBottom: '2px solid var(--color-border)', color: 'var(--color-text-muted)', fontSize: '0.8rem', textTransform: 'uppercase' }}>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Contenedor</th>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Estado</th>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Cliente / Obra</th>
                              <th style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}>Tiempo</th>
                              <th className="no-print" style={{ padding: '0.75rem 0.5rem', fontWeight: 600 }}></th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredContainers.map(c => {
                              const days = getDaysSince(c.last_update);
                              const isOut = c.status === 'ENTREGADO' || c.status === 'PENDIENTE_RECOGIDA';
                              
                              let timeColor = 'var(--color-text-muted)';
                              if (isOut) {
                                if (days > 60) timeColor = '#dc2626';
                                else if (days > 21) timeColor = '#d97706';
                                else timeColor = '#16a34a';
                              }

                              return (
                                <tr 
                                  key={c.public_code} 
                                  onClick={() => navigate(`/containers/${c.public_code}`)}
                                  style={{ borderBottom: '1px solid var(--color-border)', cursor: 'pointer' }}
                                >
                                  <td style={{ padding: '1rem 0.5rem', fontWeight: 700, color: 'var(--color-primary)' }}>
                                    {c.public_code}
                                  </td>
                                  <td style={{ padding: '1rem 0.5rem' }}>
                                    {renderBadge(c.status)}
                                  </td>
                                  <td style={{ padding: '1rem 0.5rem' }}>
                                    <div style={{ fontWeight: 600, fontSize: '0.9rem', color: 'var(--color-text-main)' }}>{c.customer || 'Base BIOBLOC'}</div>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem', fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: '0.1rem' }}>
                                      <MapPin size={12} /> {c.address || 'Pol. Collet'}
                                    </div>
                                  </td>
                                  <td style={{ padding: '1rem 0.5rem' }}>
                                    {isOut ? (
                                      <>
                                        <div style={{ fontWeight: 700, fontSize: '0.9rem', color: timeColor }}>{days} días {days > 0 ? 'fuera' : ''}</div>
                                        <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>Desde {fmtDateShort(c.last_update)}</div>
                                      </>
                                    ) : (
                                      <span style={{ fontSize: '0.85rem', color: 'var(--color-text-muted)' }}>En Base</span>
                                    )}
                                  </td>
                                  <td className="no-print" style={{ padding: '1rem 0.5rem', textAlign: 'right' }}>
                                    <ChevronRight size={18} color="var(--color-text-muted)" />
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )
                  )}
                </div>
              </div>

              {/* 5. ACTIVIDAD RECIENTE */}
              <div className="no-print" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                <div className="card" style={{ padding: '1.25rem' }}>
                  <h3 style={{ fontSize: '1.1rem', color: 'var(--color-text-main)', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <Calendar size={18} /> Actividad Reciente
                  </h3>
                  
                  {completedServices.length === 0 ? (
                    <p style={{ color: 'var(--color-text-muted)', fontSize: '0.9rem' }}>No hay actividad registrada.</p>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                      {completedServices.slice(0, 8).map(svc => (
                        <div 
                          key={svc.id} 
                          style={{ borderBottom: '1px solid var(--color-border)', paddingBottom: '0.75rem' }}
                        >
                          <div style={{ fontSize: '0.9rem', color: 'var(--color-text-main)', lineHeight: '1.4' }}>
                            <strong style={{ color: 'var(--color-primary)' }}>{svc.container_code}</strong> 
                            &nbsp;<span style={{color: '#059669', fontWeight: 600}}>♻ entregado a Traimed</span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', margin: '0.2rem 0' }}>
                            Procedente de <strong>{svc.customer_name || 'Cliente'}</strong>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.4rem' }}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                              {getRelativeTimeText(svc.closed_at)} · {fmtDateTime(svc.closed_at)?.split(',')[1]}
                            </span>
                            <span 
                              onClick={() => navigate(`/services/${svc.id}`)}
                              style={{ fontSize: '0.75rem', color: 'var(--color-primary)', fontWeight: 600, cursor: 'pointer' }}
                            >
                              [Ver documentos]
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

            </div>
          </>
        )}
      </div>
    </>
  );
};

export default Dashboard;
