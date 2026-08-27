import React, { useState, useRef } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Download, Printer, Plus } from 'lucide-react';
import './GenerateQR.css';

const GenerateQR = () => {
  const [containerNumber, setContainerNumber] = useState('');
  const qrRef = useRef<HTMLDivElement>(null);

  // Normalizamos el número (ej: si escribe 187 -> CONT-0187)
  const getFullCode = (num: string) => {
    const clean = num.replace(/\D/g, ''); // Solo números
    if (!clean) return '';
    return `CONT-${clean.padStart(4, '0')}`;
  };

  const fullCode = getFullCode(containerNumber);

  // La URL final que contendrá el QR (apuntando a la app de Bioblock)
  // Reemplazar window.location.origin por el dominio de producción cuando se publique.
  const qrUrl = fullCode ? `${window.location.origin}/c/${fullCode}` : '';

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="generate-qr-container container">
      <h2 className="title" style={{color: 'var(--color-primary)', textAlign: 'center', marginBottom: '1rem'}}>
        Generar Códigos QR
      </h2>
      <p style={{textAlign: 'center', color: 'var(--color-text-muted)', marginBottom: '2rem'}}>
        Introduce el número del contenedor para generar su etiqueta QR y poder imprimirla.
      </p>

      <div className="card input-card">
        <label>Número del Contenedor (Ej: 187)</label>
        <div className="flex gap-2">
          <input 
            type="number" 
            className="input-field" 
            placeholder="187"
            value={containerNumber}
            onChange={(e) => setContainerNumber(e.target.value)}
          />
        </div>
      </div>

      {fullCode && (
        <div className="card result-card print-section">
          <h3 className="text-center" style={{fontSize: '1.5rem', marginBottom: '1rem'}}>{fullCode}</h3>
          
          <div className="qr-wrapper" ref={qrRef}>
            <QRCodeSVG 
              value={qrUrl} 
              size={256} 
              level="H"
              includeMargin={true}
              bgColor={"#ffffff"}
              fgColor={"#000000"}
            />
            {/* Opcional: Nombre de empresa dentro del diseño para impresión */}
            <div className="qr-brand-text">BIOBLOCK</div>
          </div>
          
          <p className="text-sm text-center" style={{marginTop: '1rem', wordBreak: 'break-all'}}>
            Enlaza a:<br/>
            <span style={{color: 'var(--color-primary)'}}>{qrUrl}</span>
          </p>

          <div className="action-buttons hide-on-print" style={{marginTop: '2rem', display: 'flex', gap: '1rem'}}>
            <button className="btn-primary" onClick={handlePrint} style={{flex: 1}}>
              <Printer size={20} />
              Imprimir Etiqueta
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default GenerateQR;
