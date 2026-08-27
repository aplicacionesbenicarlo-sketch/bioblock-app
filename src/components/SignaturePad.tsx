import React, { useRef, useEffect, useCallback } from 'react';
import SignaturePadLib from 'signature_pad';
import './SignaturePad.css';

interface SignaturePadProps {
  onConfirm: (dataUrl: string) => void;
  onCancel?: () => void;
  label?: string;
}

const SignaturePad: React.FC<SignaturePadProps> = ({ onConfirm, onCancel, label = 'Firma del cliente' }) => {
  const canvasRef  = useRef<HTMLCanvasElement>(null);
  const padRef     = useRef<SignaturePadLib | null>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Ajustar canvas al tamaño real del contenedor (DPI correcto)
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !wrapperRef.current) return;
    const ratio = Math.max(window.devicePixelRatio || 1, 1);
    const w = wrapperRef.current.offsetWidth;
    const h = wrapperRef.current.offsetHeight;
    canvas.width  = w * ratio;
    canvas.height = h * ratio;
    canvas.style.width  = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (ctx) ctx.scale(ratio, ratio);
    padRef.current?.clear();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    padRef.current = new SignaturePadLib(canvas, {
      backgroundColor: 'rgba(255,255,255,0)',
      penColor: '#0f172a',
      minWidth: 1.5,
      maxWidth: 3,
    });

    resizeCanvas();

    const ro = new ResizeObserver(resizeCanvas);
    if (wrapperRef.current) ro.observe(wrapperRef.current);

    return () => {
      ro.disconnect();
      padRef.current?.off();
    };
  }, [resizeCanvas]);

  const handleClear = () => padRef.current?.clear();

  const handleConfirm = () => {
    if (!padRef.current || padRef.current.isEmpty()) {
      alert('Por favor, firma antes de continuar.');
      return;
    }
    const dataUrl = padRef.current.toDataURL('image/png');
    onConfirm(dataUrl);
  };

  return (
    <div className="sigpad-container">
      <p className="sigpad-label">{label}</p>
      <div className="sigpad-wrapper" ref={wrapperRef}>
        <canvas ref={canvasRef} className="sigpad-canvas" />
        <span className="sigpad-hint">Firme aquí con el dedo</span>
      </div>
      <div className="sigpad-actions">
        <button type="button" className="btn-outline sigpad-btn-clear" onClick={handleClear}>
          🗑 Borrar
        </button>
        {onCancel && (
          <button type="button" className="btn-outline" onClick={onCancel} style={{ flex: 1 }}>
            Cancelar
          </button>
        )}
        <button type="button" className="btn-primary sigpad-btn-confirm" onClick={handleConfirm}>
          ✅ Confirmar Firma
        </button>
      </div>
    </div>
  );
};

export default SignaturePad;
