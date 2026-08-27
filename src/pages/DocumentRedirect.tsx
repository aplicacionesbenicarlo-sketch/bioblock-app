import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getTransportDocumentByToken, resolveFileUrl } from '../lib/serviceStore';

const DocumentRedirect = () => {
  const { token } = useParams<{ token: string }>();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDoc = async () => {
      try {
        if (!token) throw new Error('Token no proporcionado');
        const doc = await getTransportDocumentByToken(token);
        if (!doc || !doc.pdf_url) throw new Error('Documento no encontrado o no disponible');
        
        const finalUrl = await resolveFileUrl(doc.pdf_url);
        window.location.href = finalUrl;
      } catch (err: any) {
        setError(err.message || 'Error al cargar el documento');
      }
    };
    fetchDoc();
  }, [token]);

  if (error) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
        <h2 style={{ color: '#dc2626' }}>Error</h2>
        <p>{error}</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '4rem 2rem', textAlign: 'center', fontFamily: 'sans-serif' }}>
      <div className="loading-spinner" style={{ margin: '0 auto' }}></div>
      <p style={{ marginTop: '1rem' }}>Cargando documento seguro...</p>
    </div>
  );
};

export default DocumentRedirect;
