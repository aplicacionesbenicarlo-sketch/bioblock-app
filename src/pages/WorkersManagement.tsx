import React, { useState } from 'react';
import { UserPlus, Trash2, Mail, Shield, User, Edit, Check, X } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import type { UserProfile } from '../stores/authStore';

const WorkersManagement = () => {
  const { profile, users, addUser, removeUser, updateUser } = useAuthStore();
  const [showForm, setShowForm] = useState(false);
  
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<'conductor' | 'admin'>('conductor');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState<'conductor' | 'admin'>('conductor');

  // Verify role
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  if (!isAdmin) {
    return <div style={{ padding: '2rem', textAlign: 'center' }}>No tienes permisos para ver esta página.</div>;
  }

  const handleAddWorker = (e: React.FormEvent) => {
    e.preventDefault();
    const newUser: UserProfile = {
      id: crypto.randomUUID(),
      email: newEmail,
      name: newName,
      role: newRole
    };
    
    addUser(newUser);
    setNewEmail('');
    setNewName('');
    setNewRole('conductor');
    setShowForm(false);
    alert(`Trabajador creado.\n\nUsuario: ${newEmail}\nContraseña por defecto: 123456\n\n(Esta es una simulación)`);
  };

  const handleDelete = (id: string, name: string) => {
    if (window.confirm(`¿Seguro que deseas eliminar al trabajador ${name}?`)) {
      removeUser(id);
    }
  };

  const startEdit = (worker: UserProfile) => {
    setEditingId(worker.id);
    setEditName(worker.name);
    setEditEmail(worker.email);
    setEditRole(worker.role as 'conductor' | 'admin');
  };

  const handleSaveEdit = (id: string) => {
    updateUser(id, { name: editName, email: editEmail, role: editRole });
    setEditingId(null);
  };

  return (
    <div className="container animate-fade-in" style={{ paddingTop: '2rem', paddingBottom: '6rem' }}>
      <header style={{ marginBottom: '2rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ color: 'var(--color-primary)', fontSize: '2rem', marginBottom: '0.5rem' }}>Gestión de Trabajadores</h2>
          <p style={{ color: 'var(--color-text-muted)' }}>{users.length} usuarios registrados.</p>
        </div>
        <button 
          className="btn-primary" 
          style={{ fontSize: '0.9rem', padding: '0.5rem 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}
          onClick={() => setShowForm(!showForm)}
        >
          <UserPlus size={18} /> {showForm ? 'CANCELAR' : 'NUEVO TRABAJADOR'}
        </button>
      </header>

      {showForm && (
        <div className="card animate-fade-in" style={{ padding: '1.5rem', marginBottom: '2rem', border: '1px solid var(--color-primary)' }}>
          <h3 style={{ marginBottom: '1rem', color: 'var(--color-primary)' }}>Crear nuevo usuario</h3>
          <form onSubmit={handleAddWorker} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', fontWeight: 600 }}>Nombre Completo</label>
                <input required type="text" className="input-field" value={newName} onChange={e => setNewName(e.target.value)} placeholder="Ej: Carlos López" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', fontWeight: 600 }}>Usuario / Email</label>
                <input required type="email" className="input-field" value={newEmail} onChange={e => setNewEmail(e.target.value)} placeholder="ej: carlos@bioblock.com" />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '0.25rem', fontWeight: 600 }}>Rol</label>
                <select className="input-field" value={newRole} onChange={e => setNewRole(e.target.value as any)}>
                  <option value="conductor">Conductor</option>
                  <option value="admin">Administrador (Gerencia)</option>
                </select>
              </div>
            </div>
            <button type="submit" className="btn-primary" style={{ alignSelf: 'flex-start', padding: '0.5rem 1.5rem' }}>
              GUARDAR TRABAJADOR
            </button>
          </form>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {users.map(worker => (
          <div key={worker.id} className="card" style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            {editingId === worker.id ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem', width: '100%' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem' }}>
                  <input type="text" className="input-field" value={editName} onChange={e => setEditName(e.target.value)} placeholder="Nombre" />
                  <input type="email" className="input-field" value={editEmail} onChange={e => setEditEmail(e.target.value)} placeholder="Email" />
                  <select className="input-field" value={editRole} onChange={e => setEditRole(e.target.value as any)}>
                    <option value="conductor">Conductor</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
                  <button onClick={() => setEditingId(null)} className="btn-outline" style={{ padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <X size={16} /> Cancelar
                  </button>
                  <button onClick={() => handleSaveEdit(worker.id)} className="btn-success" style={{ padding: '0.4rem 0.8rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <Check size={16} /> Guardar
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <div style={{ 
                    width: '45px', height: '45px', borderRadius: '50%', 
                    backgroundColor: worker.role === 'admin' ? 'var(--color-primary)' : 'var(--color-surface)',
                    color: worker.role === 'admin' ? 'white' : 'var(--color-primary)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center'
                  }}>
                    {worker.role === 'admin' ? <Shield size={24} /> : <User size={24} />}
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', marginBottom: '0.25rem' }}>{worker.name}</h3>
                    <div style={{ display: 'flex', gap: '1rem', color: 'var(--color-text-muted)', fontSize: '0.85rem' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}><Mail size={14} /> {worker.email}</span>
                    </div>
                  </div>
                </div>
                
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span style={{ 
                    fontSize: '0.75rem', fontWeight: 600, padding: '0.25rem 0.5rem', borderRadius: '99px',
                    backgroundColor: worker.role === 'admin' ? 'rgba(0, 166, 81, 0.1)' : 'rgba(100, 116, 139, 0.1)',
                    color: worker.role === 'admin' ? 'var(--color-primary)' : 'var(--color-text-muted)',
                    textTransform: 'uppercase'
                  }}>
                    {worker.role}
                  </span>
                  
                  {worker.id !== profile?.id && (
                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <button 
                        onClick={() => startEdit(worker)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-primary)', padding: '0.5rem' }}
                        title="Editar usuario"
                      >
                        <Edit size={18} />
                      </button>
                      <button 
                        onClick={() => handleDelete(worker.id, worker.name)}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--color-error)', padding: '0.5rem' }}
                        title="Eliminar usuario"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

export default WorkersManagement;
