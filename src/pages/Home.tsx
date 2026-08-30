import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../stores/authStore';
import { Package, Truck, ArrowRightLeft, AlertTriangle, Search, MapPin, QrCode, Box, Users, PieChart } from 'lucide-react';
import { getContainers } from '../lib/serviceStore';
import { CONTAINER_TYPES } from '../lib/mockData';
import type { MockContainer } from '../lib/mockData';
import MyTasks from './MyTasks';
import './Home.css';

const Home = () => {
  const { profile } = useAuthStore();
  const navigate = useNavigate();

  const [containers, setContainers] = useState<MockContainer[]>([]);

  useEffect(() => {
    getContainers().then(setContainers);
  }, []);

  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';
  const name = profile?.name?.split(' ')[0] || 'Conductor';

  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 20 ? 'Buenas tardes' : 'Buenas noches';
  const dayName = now.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  // Stats dynamic from DB
  const stats = {
    entregados: containers.filter(c => c.status === 'ENTREGADO').length,
    pendientes: containers.filter(c => c.status === 'PENDIENTE_RECOGIDA').length,
    incidencias: containers.filter(c => c.status === 'INCIDENCIA').length,
    disponibles: containers.filter(c => c.status === 'DISPONIBLE').length,
  };

  if (!isAdmin) {
    return <MyTasks />;
  }

  return (
    <div className="home-container container">
      {/* Header */}
      <header className="home-header animate-fade-in">
        <div className="brand-logo">
          <img src="/logo.jpg" alt="BIOBLOC" style={{ height: '40px', width: 'auto', borderRadius: '4px', marginRight: '8px' }} />
          <span className="brand-name">BIOBLOC</span>
        </div>
        <div className="greeting-block">
          <h2 className="greeting-text">{greeting}, {name} 👑</h2>
          <p className="greeting-date">{dayName.charAt(0).toUpperCase() + dayName.slice(1)}</p>
        </div>
      </header>

      {/* Stats Strip */}
      <div className="stats-strip animate-fade-in" style={{ animationDelay: '0.1s' }}>
        <div className="stat-pill">
          <span className="stat-number">{stats.entregados}</span>
          <span className="stat-label">Entregados</span>
        </div>
        <div className="stat-divider" />
        <div className="stat-pill">
          <span className="stat-number" style={{ color: 'var(--color-warning)' }}>{stats.pendientes}</span>
          <span className="stat-label">Pendientes</span>
        </div>
        <div className="stat-divider" />
        <div className="stat-pill">
          <span className="stat-number" style={{ color: 'var(--color-error)' }}>{stats.incidencias}</span>
          <span className="stat-label">Incidencias</span>
        </div>
      </div>

      {/* Inventario Rápido */}
      <div className="section-label animate-fade-in" style={{ animationDelay: '0.12s', marginTop: '1.5rem' }}>
        INVENTARIO POR TAMAÑO
      </div>
      <div className="inventory-breakdown animate-fade-in" style={{ animationDelay: '0.15s', display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
        <div className="card" style={{ flex: '1 1 300px', padding: '1.25rem' }}>
           <h3 style={{ marginBottom: '1rem', color: '#0f172a', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
             <span style={{ fontSize: '1rem' }}>Entregados (En cliente)</span>
             <span style={{ fontSize: '1.25rem', fontWeight: 'bold', backgroundColor: '#f1f5f9', padding: '0.2rem 0.6rem', borderRadius: '99px' }}>{stats.entregados}</span>
           </h3>
           <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '0.5rem' }}>
             {CONTAINER_TYPES.map(type => {
               const count = containers.filter(c => c.status === 'ENTREGADO' && c.type === type).length;
               return (
                 <div key={type} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0.5rem', backgroundColor: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                   <span style={{ fontWeight: 'bold', fontSize: '1.25rem', color: count > 0 ? '#0f172a' : '#cbd5e1' }}>{count}</span>
                   <span style={{ fontWeight: 600, color: '#64748b', fontSize: '0.75rem' }}>{type}</span>
                 </div>
               );
             })}
           </div>
        </div>

        <div className="card" style={{ flex: '1 1 300px', padding: '1.25rem', border: '1px solid var(--color-success)' }}>
           <h3 style={{ marginBottom: '1rem', color: 'var(--color-success)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
             <span style={{ fontSize: '1rem' }}>Disponibles (En base)</span>
             <span style={{ fontSize: '1.25rem', fontWeight: 'bold', backgroundColor: 'rgba(22, 163, 74, 0.1)', padding: '0.2rem 0.6rem', borderRadius: '99px' }}>{stats.disponibles}</span>
           </h3>
           <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: '0.5rem' }}>
             {CONTAINER_TYPES.map(type => {
               const count = containers.filter(c => c.status === 'DISPONIBLE' && c.type === type).length;
               return (
                 <div key={type} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0.5rem', backgroundColor: 'rgba(22, 163, 74, 0.05)', borderRadius: '8px', border: '1px solid rgba(22, 163, 74, 0.2)' }}>
                   <span style={{ fontWeight: 'bold', fontSize: '1.25rem', color: count > 0 ? 'var(--color-success)' : '#a7f3d0' }}>{count}</span>
                   <span style={{ fontWeight: 600, color: 'var(--color-success)', fontSize: '0.75rem', opacity: 0.8 }}>{type}</span>
                 </div>
               );
             })}
           </div>
        </div>
      </div>

      {/* Admin / Management Actions */}
      <div className="section-label animate-fade-in" style={{ animationDelay: '0.15s' }}>
        PANEL DE GERENCIA
      </div>
      <div className="action-grid animate-fade-in" style={{ animationDelay: '0.2s', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <button className="action-card action-card--blue" onClick={() => navigate('/workers')}>
          <div className="action-card__icon"><Users size={30} /></div>
          <span className="action-card__label">TRABAJADORES</span>
          <span className="action-card__sub">Gestión de usuarios y accesos</span>
        </button>
        <button className="action-card action-card--green" onClick={() => navigate('/containers')}>
          <div className="action-card__icon"><Box size={30} /></div>
          <span className="action-card__label">CONTENEDORES</span>
          <span className="action-card__sub">Control total del inventario ({stats.disponibles} disp.)</span>
        </button>
        <button className="action-card action-card--slate" onClick={() => navigate('/map')}>
          <div className="action-card__icon"><MapPin size={30} /></div>
          <span className="action-card__label">MAPA GLOBAL</span>
          <span className="action-card__sub">Ver ubicaciones en tiempo real</span>
        </button>
        <button className="action-card" style={{ backgroundColor: 'var(--color-primary-light)', color: 'white' }} onClick={() => navigate('/dashboard')}>
          <div className="action-card__icon"><PieChart size={30} /></div>
          <span className="action-card__label">DASHBOARD</span>
          <span className="action-card__sub">Informes y métricas globales</span>
        </button>
      </div>

      {/* Quick Links */}
      <div className="section-label animate-fade-in" style={{ animationDelay: '0.3s' }}>
        ACCESO RÁPIDO
      </div>
      <section className="home-quick-links">
        <button className="quick-link-btn" onClick={() => navigate('/containers')}>
          <Box size={20} />
          <span>Buscar Contenedor</span>
        </button>
        <button className="quick-link-btn" onClick={() => navigate('/generate-qr')}>
          <QrCode size={20} />
          <span>Generar QR</span>
        </button>
      </section>
    </div>
  );
};

export default Home;
