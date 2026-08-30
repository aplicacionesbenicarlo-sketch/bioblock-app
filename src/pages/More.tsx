import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings, User, Bell, HelpCircle, LogOut, Database, Tag, Camera, Map as MapIcon } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import localforage from 'localforage';

const More = () => {
  const navigate = useNavigate();
  const { profile, signOut } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const handleResetData = async () => {
    if (window.confirm("⚠️ ADVERTENCIA ⚠️\n\n¿Estás seguro de que deseas BORRAR TODOS los datos locales (servicios, documentos, etc.)? Esto dejará la aplicación a 0 para empezar a operar. Esta acción no se puede deshacer.")) {
      await localforage.clear();
      alert("Base de datos borrada con éxito. La página se recargará.");
      window.location.href = '/';
    }
  };

  const menuItems = [
    { icon: User, label: 'Mi Perfil' },
    { icon: Bell, label: 'Notificaciones', badge: '3' },
    { icon: Settings, label: 'Configuración' },
    { icon: HelpCircle, label: 'Ayuda y Soporte' },
  ];

  return (
    <div className="container animate-fade-in" style={{ paddingTop: '2rem', paddingBottom: '6rem' }}>
      <header style={{ marginBottom: '2rem' }}>
        <h2 style={{ color: 'var(--color-primary)', fontSize: '2rem', marginBottom: '0.5rem' }}>Más</h2>
        <p style={{ color: 'var(--color-text-muted)' }}>Sesión iniciada como: {profile?.email}</p>
      </header>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
        {menuItems.map((item, i) => (
          <button 
            key={i} 
            className="card" 
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              justifyContent: 'space-between',
              padding: '1.25rem',
              border: 'none',
              background: 'white',
              width: '100%',
              cursor: 'pointer',
              textAlign: 'left'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', color: 'var(--color-text-main)', fontWeight: 500 }}>
              <item.icon size={20} color="var(--color-primary)" />
              {item.label}
            </div>
            {item.badge && (
              <span style={{ backgroundColor: 'var(--color-error)', color: 'white', fontSize: '0.75rem', padding: '0.125rem 0.5rem', borderRadius: '99px', fontWeight: 600 }}>
                {item.badge}
              </span>
            )}
          </button>
        ))}

        {isAdmin && (
          <>
            <button 
              onClick={() => navigate('/scan')}
              className="card" 
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem', border: 'none', background: 'white', width: '100%', cursor: 'pointer', textAlign: 'left', marginTop: '1rem', color: 'var(--color-primary)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontWeight: 500 }}>
                <Camera size={20} /> Escanear QR (Modo Conductor)
              </div>
            </button>
            <button 
              onClick={() => navigate('/map')}
              className="card" 
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '1.25rem', border: 'none', background: 'white', width: '100%', cursor: 'pointer', textAlign: 'left', marginTop: '0.5rem', color: 'var(--color-primary)' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontWeight: 500 }}>
                <MapIcon size={20} /> Mapa de Ubicaciones
              </div>
            </button>
            <button 
              onClick={() => navigate('/ler-codes')}
              className="card" 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between',
                padding: '1.25rem',
                border: 'none',
                background: 'white',
                width: '100%',
                cursor: 'pointer',
                textAlign: 'left',
                marginTop: '1rem',
                color: 'var(--color-primary)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontWeight: 500 }}>
                <Tag size={20} />
                Gestionar Códigos LER
              </div>
            </button>
            <button 
              onClick={handleResetData}
              className="card" 
              style={{ 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'space-between',
                padding: '1.25rem',
                border: 'none',
                background: 'white',
                width: '100%',
                cursor: 'pointer',
                textAlign: 'left',
                marginTop: '1rem',
                color: 'var(--color-error)'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontWeight: 500 }}>
                <Database size={20} />
                Borrar base de datos local (App a 0)
              </div>
            </button>
          </>
        )}

        <button 
          onClick={handleLogout}
          className="card" 
          style={{ 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'space-between',
            padding: '1.25rem',
            border: 'none',
            background: 'white',
            width: '100%',
            cursor: 'pointer',
            textAlign: 'left',
            marginTop: '1rem',
            color: 'var(--color-error)'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', fontWeight: 500 }}>
            <LogOut size={20} />
            Cerrar Sesión
          </div>
        </button>
      </div>

      <div style={{ textAlign: 'center', marginTop: '3rem', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
        <p>BIOBLOC App v1.0.0 (MVP)</p>
      </div>
    </div>
  );
};

export default More;
