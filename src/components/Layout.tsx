import React from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { Home, Map as MapIcon, Camera, Box, Menu, Package, Truck, LogOut, LayoutDashboard, Users, ClipboardList, Tag } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';
import './Layout.css';

const Layout = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuthStore();

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  const isAdmin = user?.role === 'admin' || user?.role === 'gerente';

  const adminNavItems = [
    { to: '/', icon: Home, label: 'Inicio', end: true },
    { to: '/workers', icon: Users, label: 'Personal', end: false },
    { to: '/ler-codes', icon: Tag, label: 'Códigos LER', end: false },
    { to: '/containers', icon: Box, label: 'Contenedores', end: false },
    { to: '/pickups', icon: ClipboardList, label: 'Órdenes', end: false },
  ];

  // Navigation for Drivers
  const driverNavItems = [
    { to: '/', icon: Home, label: 'Inicio', end: true },
    { to: '/pickups', icon: Truck, label: 'Recogidas', end: false },
    { to: '/map', icon: MapIcon, label: 'Mapa', end: false },
    { to: '/more', icon: Menu, label: 'Más', end: false },
  ];

  const currentNav = isAdmin ? adminNavItems : driverNavItems;

  return (
    <div className="layout-root">
      {/* ── SIDEBAR (Desktop only) ── */}
      <aside className="sidebar">
        <div className="sidebar-brand" onClick={() => navigate('/')}>
          <img src="/logo.png" alt="BIOBLOC" style={{ height: '32px', width: 'auto', borderRadius: '4px', marginRight: '8px' }} />
          <span className="sidebar-brand-name">BIOBLOC</span>
        </div>

        <nav className="sidebar-nav">
          {currentNav.map(({ to, icon: Icon, label, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `sidebar-nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={20} />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        {/* Big Scan Button in sidebar - Only for drivers */}
        {!isAdmin && (
          <div className="sidebar-scan">
            <button className="sidebar-scan-btn" onClick={() => navigate('/scan')}>
              <Camera size={22} color="white" />
              <span>ESCANEAR QR</span>
            </button>
          </div>
        )}

        <div className="sidebar-footer">
          <button 
            onClick={handleLogout}
            style={{ background: 'none', border: 'none', color: 'var(--color-text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginBottom: '1rem', width: '100%' }}
          >
            <LogOut size={16} /> Cerrar Sesión
          </button>
          <p className="sidebar-footer-text">{user?.name} ({user?.role})</p>
          <p className="sidebar-footer-version">v1.0 MVP</p>
        </div>
      </aside>

      {/* ── MAIN CONTENT ── */}
      <main className="main-content">
        <Outlet />
      </main>

      {/* ── BOTTOM NAV (Mobile only) ── */}
      <nav className="bottom-nav">
        {isAdmin ? (
          // Admin mobile nav (simple row)
          [
            { to: '/', icon: Home, label: 'Inicio', end: true },
            { to: '/workers', icon: Users, label: 'Personal', end: false },
            { to: '/containers', icon: Box, label: 'Contenedores', end: false },
            { to: '/pickups', icon: ClipboardList, label: 'Órdenes', end: false },
            { to: '/more', icon: Menu, label: 'Más', end: false },
          ].map(({ to, icon: Icon, label, end }) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
              <Icon size={22} />
              <span>{label}</span>
            </NavLink>
          ))
        ) : (
          // Driver mobile nav (with center FAB)
          <>
            {driverNavItems.slice(0, 2).map(({ to, icon: Icon, label, end }) => (
              <NavLink key={to} to={to} end={end} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <Icon size={22} />
                <span>{label}</span>
              </NavLink>
            ))}

            <div className="nav-item-scan-container">
              <NavLink to="/scan" className="nav-item-scan">
                <Camera size={28} color="white" />
              </NavLink>
            </div>

            {driverNavItems.slice(2, 4).map(({ to, icon: Icon, label }) => (
              <NavLink key={to} to={to} className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}>
                <Icon size={22} />
                <span>{label}</span>
              </NavLink>
            ))}
          </>
        )}
      </nav>
    </div>
  );
};

export default Layout;
