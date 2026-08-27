import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Html5QrcodeScanner } from 'html5-qrcode';
import { AlertCircle } from 'lucide-react';
import { mockContainers } from '../lib/mockData';
import { useAuthStore } from '../stores/authStore';
import './Scanner.css';

const Scanner = () => {
  const [searchParams] = useSearchParams();
  const action = searchParams.get('action') || 'scan'; // 'entregar', 'recoger', etc.
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const [manualCode, setManualCode] = useState('');
  
  // Element ID for the scanner
  const qrcodeRegionId = "html5qr-code-full-region";

  useEffect(() => {
    // Prevent multiple initializations in React 18 strict mode
    const scanner = new Html5QrcodeScanner(
      qrcodeRegionId,
      { fps: 10, qrbox: { width: 250, height: 250 }, aspectRatio: 1.0 },
      false
    );

    const onScanSuccess = (decodedText: string) => {
      scanner.clear();
      handleCodeDetected(decodedText);
    };

    const onScanFailure = (errorMessage: string) => {
      // Ignorar errores de lectura continua (ocurre cuando no hay QR visible)
      // console.warn(errorMessage);
    };

    scanner.render(onScanSuccess, onScanFailure);

    return () => {
      scanner.clear().catch(console.error);
    };
  }, []);

  const { profile } = useAuthStore();
  const isAdmin = profile?.role === 'admin' || profile?.role === 'gerente';

  const handleCodeDetected = async (code: string) => {
    let finalCode = code;
    if (code.includes('/c/')) {
      finalCode = code.split('/c/').pop() || code;
    }
    
    if (isAdmin || action === 'scan' || action === 'incidencia' || action === 'trasladar') {
      navigate(`/containers/${finalCode}?action=${action}`);
      return;
    }

    // Driver logic
    if (profile) {
      const { getMyTasks } = await import('../lib/serviceStore');
      const tasks = await getMyTasks(profile.id);
      const matchingTask = tasks.find(t => t.container_code === finalCode || t.container_id === finalCode);
      
      if (!matchingTask) {
        setError(`No tienes ninguna operación asignada para el contenedor ${finalCode}.`);
        return;
      }
      
      if (matchingTask.status === 'PENDIENTE_ENTREGA') {
        navigate(`/deliver/${matchingTask.container_id}?taskId=${matchingTask.id}`);
      } else {
        navigate(`/pickup-flow/${matchingTask.id}`);
      }
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualCode.trim()) {
      setError('Por favor, introduce un código válido');
      return;
    }
    
    // Auto-completar prefijo si el usuario solo pone "187"
    let finalCode = manualCode.toUpperCase().trim();
    if (!finalCode.startsWith('CONT-') && !isNaN(Number(finalCode))) {
      finalCode = `CONT-${finalCode.padStart(4, '0')}`;
    }
    
    handleCodeDetected(finalCode);
  };

  return (
    <div className="scanner-container container">
      <h2 className="scanner-title">
        {action === 'entregar' && '📦 Entregar Contenedor'}
        {action === 'recoger' && '🚛 Recoger Contenedor'}
        {action === 'trasladar' && '🔄 Trasladar Contenedor'}
        {action === 'incidencia' && '⚠️ Registrar Incidencia'}
        {action === 'scan' && '📷 Escanear QR'}
      </h2>
      <p className="scanner-subtitle">Apunta con la cámara al código QR del contenedor</p>

      <div className="scanner-wrapper">
        <div id={qrcodeRegionId} className="scanner-reader"></div>
      </div>

      <div className="manual-entry-card card">
        <h3 className="text-center" style={{marginBottom: '1rem'}}>¿El QR está dañado?</h3>
        {error && (
          <div className="error-message" style={{color: 'var(--color-error)', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1rem'}}>
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
        <form onSubmit={handleManualSubmit} className="flex gap-2">
          <select 
            className="input-field" 
            style={{marginBottom: 0}}
            value={manualCode}
            onChange={(e) => setManualCode(e.target.value)}
          >
            <option value="">Selecciona un contenedor...</option>
            {mockContainers.map(c => (
              <option key={c.public_code} value={c.public_code}>
                {c.public_code} {c.customer ? `- ${c.customer}` : ''}
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary" style={{width: 'auto'}}>Buscar</button>
        </form>
      </div>
    </div>
  );
};

export default Scanner;
