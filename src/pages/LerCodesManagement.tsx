import React, { useState } from 'react';
import { useLerStore } from '../stores/lerStore';
import { Plus, Trash2, Tag, Search } from 'lucide-react';
import type { LerCodeInfo } from '../lib/masterData';
import './LerCodesManagement.css';

const LerCodesManagement = () => {
  const { lerCodes, addLerCode, removeLerCode } = useLerStore();
  
  const [isAdding, setIsAdding] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newOdoo, setNewOdoo] = useState('');
  const [newClient, setNewClient] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCode || !newDesc) return;
    
    addLerCode({
      code: newCode,
      description: newDesc,
      odooCode: newOdoo || undefined,
      client: newClient || undefined
    });
    
    setNewCode('');
    setNewDesc('');
    setNewOdoo('');
    setNewClient('');
    setIsAdding(false);
  };

  const filteredCodes = lerCodes.filter(l => 
    l.code.toLowerCase().includes(searchTerm.toLowerCase()) || 
    l.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (l.client && l.client.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  return (
    <div className="container ler-page animate-fade-in">
      <div className="ler-header">
        <div className="title-section">
          <Tag size={28} className="page-icon" />
          <div>
            <h1>Códigos LER</h1>
            <p>Gestión de códigos LER y clientes</p>
          </div>
        </div>
        <button className="btn-primary" onClick={() => setIsAdding(!isAdding)}>
          <Plus size={20} /> Añadir Código
        </button>
      </div>

      {isAdding && (
        <div className="card add-ler-form">
          <form onSubmit={handleAdd}>
          <h3>Nuevo Código LER</h3>
          <div className="form-grid">
            <div className="form-group">
              <label>Código LER *</label>
              <input type="text" value={newCode} onChange={e => setNewCode(e.target.value)} required placeholder="Ej: 17 04 05" className="input-field" />
            </div>
            <div className="form-group">
              <label>Descripción *</label>
              <input type="text" value={newDesc} onChange={e => setNewDesc(e.target.value)} required placeholder="Ej: HIERRO" className="input-field" />
            </div>
            <div className="form-group">
              <label>Cliente (Opcional)</label>
              <input type="text" value={newClient} onChange={e => setNewClient(e.target.value)} placeholder="Ej: BENIMAR" className="input-field" />
            </div>
            <div className="form-group">
              <label>Código ODOO (Opcional)</label>
              <input type="text" value={newOdoo} onChange={e => setNewOdoo(e.target.value)} placeholder="Ej: BH1" className="input-field" />
            </div>
          </div>
          <div className="form-actions">
            <button type="button" className="btn-secondary" onClick={() => setIsAdding(false)}>Cancelar</button>
            <button type="submit" className="btn-primary">Guardar</button>
          </div>
          </form>
        </div>
      )}

      <div className="filters-section">
        <div className="search-box">
          <Search size={20} />
          <input 
            type="text" 
            placeholder="Buscar por código, descripción o cliente..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="ler-list">
        {filteredCodes.map((ler) => {
          const uniqueId = `${ler.code}-${ler.client || ''}-${ler.description}`;
          return (
            <div key={uniqueId} className="card ler-card">
              <div className="ler-info">
                <div className="ler-avatar">
                  <Tag size={20} />
                </div>
                <div className="ler-details">
                  <h4>{ler.code} {ler.client ? `- ${ler.client}` : ''}</h4>
                  <p>{ler.description}</p>
                </div>
              </div>
              <div className="ler-actions">
                {ler.odooCode && <span className="role-badge" style={{marginRight: 10}}>ODOO: {ler.odooCode}</span>}
                <button 
                  className="icon-btn delete" 
                  onClick={() => removeLerCode(uniqueId)}
                  title="Eliminar"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default LerCodesManagement;
