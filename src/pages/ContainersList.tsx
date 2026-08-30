import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, FileText, Search, Filter, MapPin, Package, Plus, Trash2, AlertCircle, Edit2 } from 'lucide-react';
import { CONTAINER_TYPES, containerTypeColors } from '../lib/mockData';
import type { MockContainer, ContainerType } from '../lib/mockData';
import { exportContainersToPDF, exportContainersToExcel } from '../lib/exportUtils';
import { useAuthStore } from '../stores/authStore';
import { getContainers, saveContainer, deleteContainer } from '../lib/serviceStore';

const statusColors: Record<MockContainer['status'], string> = {
  'DISPONIBLE': 'var(--color-success)',
  'ENTREGADO': 'var(--color-text-main)',
  'PENDIENTE_RECOGIDA': 'var(--color-warning)',
  'INCIDENCIA': 'var(--color-error)',
  'PENDIENTE_ENTREGA': '#0284c7', // blue
  'EN_BIOBLOC_PENDIENTE_TICKET': '#8b5cf6', // purple
  'EN_BASE_BASCULA': '#a855f7', // purple
  'EN_TRANSITO_GESTOR': '#f97316' // orange
};

const ContainersList = () => {
  const navigate = useNavigate();
  const { profile } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const [containers, setContainers] = useState<MockContainer[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<MockContainer['status'] | 'TODOS'>('TODOS');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newContainerType, setNewContainerType] = useState<ContainerType>('5M³');

  const [editingContainer, setEditingContainer] = useState<MockContainer | null>(null);
  const [editContainerType, setEditContainerType] = useState<ContainerType>('5M³');

  const load = async () => {
    setIsLoading(true);
    const data = await getContainers();
    // sort by code logically
    data.sort((a, b) => a.public_code.localeCompare(b.public_code));
    setContainers(data);
    setIsLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = containers.filter(c => {
    const matchesSearch = c.public_code.toLowerCase().includes(searchTerm.toLowerCase()) || 
                          c.customer?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'TODOS' || c.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (window.confirm('¿Estás seguro de que deseas eliminar este contenedor?')) {
      await deleteContainer(id);
      await load();
    }
  };

  const handleEditOpen = (container: MockContainer, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingContainer(container);
    setEditContainerType((container.type || '5M³') as ContainerType);
  };

  const handleEditSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingContainer) return;
    await saveContainer(editingContainer);
    setEditingContainer(null);
    await load();
  };

  const [newContainerCode, setNewContainerCode] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newContainerCode.trim()) {
      alert('Debes introducir al menos un número/código de contenedor');
      return;
    }

    // Split by commas, dashes, or spaces
    const codes = newContainerCode
      .split(/[\s,\-]+/)
      .map(c => c.trim())
      .filter(c => c.length > 0);

    if (codes.length === 0) return;

    const uniqueCodes = Array.from(new Set(codes));

    // Check if any code already exists
    const existingCodes = uniqueCodes.filter(code => 
      containers.some(c => c.public_code.toLowerCase() === code.toLowerCase())
    );

    if (existingCodes.length > 0) {
      alert(`Los siguientes contenedores ya existen: ${existingCodes.join(', ')}`);
      return;
    }
    
    for (const code of uniqueCodes) {
      const newContainer: MockContainer = {
        id: crypto.randomUUID(),
        public_code: code,
        status: 'DISPONIBLE',
        type: newContainerType,
        latitude: 40.416,
        longitude: 0.427,
        address: 'Base Biobloc',
        last_update: new Date().toISOString()
      };
      await saveContainer(newContainer);
    }
    
    setShowAddModal(false);
    setNewContainerCode('');
    await load();
  };

  const toggleSelection = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleBulkDelete = async () => {
    if (window.confirm(`¿Estás seguro de que deseas eliminar los ${selectedIds.length} contenedores seleccionados?`)) {
      for (const id of selectedIds) {
        await deleteContainer(id);
      }
      setSelectedIds([]);
      await load();
    }
  };


  const handleWipeAll = async () => {
    const pwd = window.prompt('Peligro: Se borrarán TODOS los datos de prueba (contenedores, órdenes, albaranes, actividad reciente).\nEscribe "ADMINISTRADOR" para confirmar:');
    if (pwd === 'ADMINISTRADOR') {
      const { wipeAllData } = await import('../lib/serviceStore');
      await wipeAllData();
      await load();
      alert('Se han borrado los contenedores y el historial de actividad. La aplicación ha quedado a 0.');
    } else if (pwd !== null) {
      alert('Contraseña incorrecta. Operación cancelada.');
    }
  };

  return (
    <div className="container animate-fade-in" style={{ paddingTop: '2rem', paddingBottom: '6rem' }}>
      <header style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ color: 'var(--color-primary)', fontSize: '2rem', marginBottom: '0.5rem' }}>Contenedores</h2>
          <p style={{ color: 'var(--color-text-muted)' }}>{filtered.length} resultados.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center' }}>

          {isAdmin && (
            <select 
              className="input-field"
              style={{ marginBottom: 0, padding: '0.5rem 1rem', width: 'auto', fontWeight: 600, backgroundColor: 'white' }}
              value=""
              onChange={(e) => {
                const action = e.target.value;
                if (action === 'select_all') {
                  setSelectedIds(filtered.map(c => c.id));
                } else if (action === 'deselect_all') {
                  setSelectedIds([]);
                } else if (action === 'delete') {
                  if (selectedIds.length > 0) {
                    handleBulkDelete();
                  }
                }
                e.target.value = ""; // reset after action
              }}
            >
              <option value="" disabled>⚙️ Acciones ({selectedIds.length})</option>
              <option value="select_all">☑️ Seleccionar todos</option>
              <option value="deselect_all">☐ Desmarcar todos</option>
              {selectedIds.length > 0 && (
                <option value="delete">🗑️ Borrar marcados</option>
              )}
            </select>
          )}

          {isAdmin && (
            <button 
              className="btn-outline" 
              style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--color-error)', borderColor: 'var(--color-error)' }}
              onClick={handleWipeAll}
              title="Borrar todos los contenedores (Pruebas)"
            >
              <Trash2 size={16} /> BORRAR TODOS
            </button>
          )}

          {isAdmin && (
            <button 
              className="btn-primary" 
              style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
              onClick={() => setShowAddModal(true)}
            >
              <Plus size={16} /> NUEVO
            </button>
          )}
          <button 
            className="btn-outline" 
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            onClick={() => exportContainersToExcel(filtered)}
          >
            <Download size={16} /> EXCEL
          </button>
          <button 
            className="btn-outline" 
            style={{ fontSize: '0.85rem', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
            onClick={() => exportContainersToPDF(filtered)}
          >
            <FileText size={16} /> PDF
          </button>
        </div>
      </header>

      {showAddModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div className="card" style={{ padding: '2rem', width: '90%', maxWidth: '400px' }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--color-primary)' }}>Crear Nuevo Contenedor</h3>
            <form onSubmit={handleAdd}>
              <div style={{ marginBottom: '1rem' }}>
                <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Número(s) del Contenedor</label>
                <input
                  type="text"
                  className="input-field"
                  placeholder="Ej: 001, 005, 010 (separados por comas o espacios)"
                  value={newContainerCode}
                  onChange={e => setNewContainerCode(e.target.value)}
                  autoFocus
                  required
                />
                <small style={{ color: 'var(--color-text-muted)', display: 'block', marginTop: '0.25rem' }}>
                  Puedes escribir varios separados por comas o espacios para crearlos todos a la vez.
                </small>
              </div>
              <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Tipo de Contenedor</label>
              <select 
                className="input-field" 
                value={newContainerType} 
                onChange={e => setNewContainerType(e.target.value as ContainerType)}
              >
                {CONTAINER_TYPES.map(type => (
                  <option key={type} value={type}>{type}</option>
                ))}
              </select>
              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-outline" onClick={() => setShowAddModal(false)}>Cancelar</button>
                <button type="submit" className="btn-primary">Crear</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {editingContainer && (
        <div style={{
          position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1000,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
          <div className="card" style={{ padding: '2rem', width: '90%', maxWidth: '500px', maxHeight: '90vh', overflowY: 'auto' }}>
            <h3 style={{ marginBottom: '1rem', color: 'var(--color-primary)' }}>Editar Contenedor {editingContainer.public_code}</h3>
            <form onSubmit={handleEditSave}>
              
              {/* Bloque: Datos del Contenedor */}
              <div style={{ marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ marginBottom: '0.75rem', fontSize: '0.9rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Datos del Contenedor</h4>
                <div style={{ marginBottom: '0.5rem' }}>
                  <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Tipo de Contenedor (Tamaño)</label>
                  <select 
                    className="input-field" 
                    value={editingContainer.type} 
                    onChange={e => setEditingContainer({...editingContainer, type: e.target.value as ContainerType})}
                  >
                    {CONTAINER_TYPES.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Bloque: Datos del Cliente */}
              <div style={{ marginBottom: '1.5rem', padding: '1rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                <h4 style={{ marginBottom: '0.75rem', fontSize: '0.9rem', color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Datos del Cliente / Obra</h4>
                
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                  <div style={{ marginBottom: '0.5rem', gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Nombre del Cliente / Razón Social</label>
                    <input 
                      type="text"
                      className="input-field" 
                      value={editingContainer.customer || ''} 
                      onChange={e => setEditingContainer({...editingContainer, customer: e.target.value})}
                      placeholder="Empresa o particular"
                    />
                  </div>

                  <div style={{ marginBottom: '0.5rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>CIF / NIF</label>
                    <input 
                      type="text"
                      className="input-field" 
                      value={editingContainer.customer_cif || ''} 
                      onChange={e => setEditingContainer({...editingContainer, customer_cif: e.target.value})}
                      placeholder="B12345678"
                    />
                  </div>

                  <div style={{ marginBottom: '0.5rem', gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Dirección (Obra)</label>
                    <input 
                      type="text"
                      className="input-field" 
                      value={editingContainer.address || ''} 
                      onChange={e => setEditingContainer({...editingContainer, address: e.target.value})}
                      placeholder="Dirección completa"
                    />
                  </div>

                  <div style={{ marginBottom: '0.5rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Persona de Contacto</label>
                    <input 
                      type="text"
                      className="input-field" 
                      value={editingContainer.contact_name || ''} 
                      onChange={e => setEditingContainer({...editingContainer, contact_name: e.target.value})}
                      placeholder="Ej. Juan Gómez"
                    />
                  </div>

                  <div style={{ marginBottom: '0.5rem' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Teléfono</label>
                    <input 
                      type="text"
                      className="input-field" 
                      value={editingContainer.customer_phone || ''} 
                      onChange={e => setEditingContainer({...editingContainer, customer_phone: e.target.value})}
                      placeholder="Teléfono"
                    />
                  </div>

                  <div style={{ marginBottom: '0.5rem', gridColumn: '1 / -1' }}>
                    <label style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 600 }}>Email</label>
                    <input 
                      type="email"
                      className="input-field" 
                      value={editingContainer.customer_email || ''} 
                      onChange={e => setEditingContainer({...editingContainer, customer_email: e.target.value})}
                      placeholder="correo@empresa.com"
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1rem', marginTop: '1.5rem', justifyContent: 'flex-end' }}>
                <button type="button" className="btn-outline" onClick={() => setEditingContainer(null)}>Cancelar</button>
                <button type="submit" className="btn-primary">Guardar</button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="card" style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', marginBottom: '2rem', padding: '1rem', alignItems: 'center' }}>
        <div style={{ flex: '1 1 200px', position: 'relative' }}>
          <Search size={20} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
          <input 
            type="text" 
            placeholder="Buscar por código o nombre de cliente..." 
            className="input-field" 
            style={{ marginBottom: 0, paddingLeft: '3rem' }}
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flex: '0 0 auto' }}>
          <Filter size={18} color="var(--color-text-muted)" />
          <strong style={{ fontSize: '0.9rem', color: 'var(--color-text-main)' }}>Estado:</strong>
          <select 
            className="input-field" 
            style={{ width: 'auto', marginBottom: 0, padding: '0.5rem 2rem 0.5rem 1rem', minWidth: '150px' }}
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value as any)}
          >
            <option value="TODOS">Todos los estados</option>
            <option value="DISPONIBLE">📦 Disponibles</option>
            <option value="ENTREGADO">📍 Entregados</option>
            <option value="PENDIENTE_ENTREGA">🚚 Pendientes de entrega</option>
            <option value="PENDIENTE_RECOGIDA">🚛 Pendientes de recogida</option>
            <option value="INCIDENCIA">⚠️ Con Incidencia</option>
          </select>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {filtered.map(container => (
          <div 
            key={container.id} 
            className="card" 
            style={{ 
              cursor: 'pointer', 
              borderLeft: `4px solid ${statusColors[container.status]}`,
              padding: '1.25rem'
            }}
            onClick={() => navigate(`/containers/${container.public_code}`)}
          >
            <div className="flex justify-between items-center" style={{ marginBottom: '0.5rem' }}>
              <h3 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                {isAdmin && (
                  <input 
                    type="checkbox" 
                    checked={selectedIds.includes(container.id)}
                    onChange={(e) => {
                      e.stopPropagation();
                      toggleSelection(container.id, e as any);
                    }}
                    onClick={(e) => e.stopPropagation()}
                    style={{ width: '1.2rem', height: '1.2rem', cursor: 'pointer' }}
                  />
                )}
                <Package size={20} color={statusColors[container.status]} />
                {container.public_code}
              </h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {container.type && (
                  <span style={{ 
                    fontSize: '0.75rem', 
                    fontWeight: 700, 
                    padding: '0.25rem 0.5rem', 
                    borderRadius: '4px', 
                    backgroundColor: (containerTypeColors as any)[container.type] || '#f3f4f6',
                    color: '#374151'
                  }}>
                    {container.type}
                  </span>
                )}
                <span style={{ 
                  fontSize: '0.75rem', 
                  fontWeight: 700, 
                  padding: '0.25rem 0.5rem', 
                  borderRadius: '99px', 
                  backgroundColor: `${statusColors[container.status]}20`,
                  color: statusColors[container.status]
                }}>
                  {container.status.replace(/_/g, ' ')}
                </span>
                {isAdmin && (
                  <>
                    <button
                      onClick={(e) => handleEditOpen(container, e)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '0.25rem',
                        color: 'var(--color-primary)',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      title="Editar contenedor"
                    >
                      <Edit2 size={18} />
                    </button>
                    <button
                      onClick={(e) => handleDelete(container.id, e)}
                      style={{
                        background: 'none',
                        border: 'none',
                        cursor: 'pointer',
                        padding: '0.25rem',
                        color: 'var(--color-error)',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      title="Eliminar contenedor"
                    >
                      <Trash2 size={18} />
                    </button>
                  </>
                )}
              </div>
            </div>
            
            {container.customer && (
              <p style={{ fontWeight: 600, color: 'var(--color-text-main)', marginBottom: '0.25rem' }}>
                {container.customer}
              </p>
            )}
            
            <p style={{ fontSize: '0.875rem', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
              <MapPin size={14} />
              {container.address || 'Ubicación base'}
            </p>
            
            {container.status === 'INCIDENCIA' && (
              <p style={{ fontSize: '0.875rem', color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '0.25rem', marginTop: '0.5rem', fontWeight: 500 }}>
                <AlertCircle size={14} />
                Requiere atención
              </p>
            )}
          </div>
        ))}
        {filtered.length === 0 && (
          <div className="text-center" style={{ padding: '3rem', color: 'var(--color-text-muted)' }}>
            No se encontraron contenedores con esos filtros.
          </div>
        )}
      </div>
    </div>
  );
};

export default ContainersList;
