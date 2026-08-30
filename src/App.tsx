import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { useAuthStore } from './stores/authStore';
import { useLerStore } from './stores/lerStore';
import Layout from './components/Layout';
import Home from './pages/Home';
import Scanner from './pages/Scanner';
import ContainerDetail from './pages/ContainerDetail';
import GenerateQR from './pages/GenerateQR';
import More from './pages/More';
import ContainersList from './pages/ContainersList';
import Map from './pages/Map';
import DeliverContainer from './pages/DeliverContainer';
import Pickups from './pages/Pickups';
import PickupFlow from './pages/PickupFlow';
import ServiceDetail from './pages/ServiceDetail';
import DocumentRedirect from './pages/DocumentRedirect';
import Login from './pages/Login';
import WorkersManagement from './pages/WorkersManagement';
import LerCodesManagement from './pages/LerCodesManagement';
import Dashboard from './pages/Dashboard';
import AdminOrdersNew from './pages/AdminOrdersNew';
import DropoffFlow from './pages/DropoffFlow';
import WeighFlow from './pages/WeighFlow';
import { initEmailJS } from './lib/emailService';

initEmailJS();

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, isLoading } = useAuthStore();
  
  if (isLoading) {
    return <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>Cargando...</div>;
  }
  
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  
  return <>{children}</>;
};

const App = () => {
  const { initialize, isLoading, user } = useAuthStore();
  const initLerStore = useLerStore(state => state.initialize);

  useEffect(() => {
    initialize();
    initLerStore();
  }, [initialize, initLerStore]);

  useEffect(() => {
    if (user?.email === 'josune_movil@bioblock.com') {
      document.body.classList.add('force-mobile-view');
    } else {
      document.body.classList.remove('force-mobile-view');
    }
  }, [user]);

  if (isLoading) {
    return <div style={{ display: 'flex', height: '100vh', alignItems: 'center', justifyContent: 'center' }}>Cargando...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/d/:token" element={<DocumentRedirect />} />
        
        {/* Rutas protegidas */}
        <Route path="/" element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }>
          <Route index element={<Home />} />
          <Route path="dashboard" element={<Dashboard />} />
          <Route path="workers" element={<WorkersManagement />} />
          <Route path="ler-codes" element={<LerCodesManagement />} />
          <Route path="map" element={<Map />} />
          <Route path="scan" element={<Scanner />} />
          <Route path="containers" element={<ContainersList />} />
          <Route path="containers/:id" element={<ContainerDetail />} />
          <Route path="deliver/:id" element={<DeliverContainer />} />
          <Route path="pickups" element={<Pickups />} />
          <Route path="pickup-flow/:serviceId" element={<PickupFlow />} />
          <Route path="weigh/:serviceId" element={<WeighFlow />} />
          <Route path="dropoff/:serviceId" element={<DropoffFlow />} />
          <Route path="services/:serviceId" element={<ServiceDetail />} />
          <Route path="admin/orders/new" element={<AdminOrdersNew />} />
          <Route path="generate-qr" element={<GenerateQR />} />
          <Route path="more" element={<More />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
};

export default App;
