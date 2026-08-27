import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Package, User, LogIn } from 'lucide-react';
import { useAuthStore } from '../stores/authStore';

const Login = () => {
  const [selectedEmail, setSelectedEmail] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { users, signIn } = useAuthStore();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    
    if (!selectedEmail) {
      setError('Por favor, selecciona un usuario');
      return;
    }

    setLoading(true);
    try {
      // In this mode, we pass a dummy password
      const success = await signIn(selectedEmail, '123456');
      if (success) {
        navigate('/');
      } else {
        setError('Ocurrió un error al iniciar sesión');
      }
    } catch (err) {
      setError('Ocurrió un error al iniciar sesión');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ display: 'flex', minHeight: '100vh', backgroundColor: 'var(--color-bg)', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div className="card" style={{ width: '100%', maxWidth: '400px', padding: '2rem' }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ backgroundColor: 'var(--color-primary)', width: '60px', height: '60px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
            <Package size={32} color="white" />
          </div>
          <h1 style={{ color: 'var(--color-primary)', fontSize: '1.5rem', marginBottom: '0.5rem' }}>BIOBLOCK</h1>
          <p style={{ color: 'var(--color-text-muted)' }}>Selecciona tu usuario para entrar</p>
        </div>

        {error && (
          <div style={{ backgroundColor: 'var(--color-error)', color: 'white', padding: '0.75rem', borderRadius: '8px', marginBottom: '1rem', fontSize: '0.875rem', textAlign: 'center' }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.875rem', fontWeight: 600, marginBottom: '0.5rem', color: 'var(--color-text-main)' }}>
              Trabajador
            </label>
            <div style={{ position: 'relative' }}>
              <User size={18} style={{ position: 'absolute', left: '1rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted)' }} />
              <select
                value={selectedEmail}
                onChange={e => setSelectedEmail(e.target.value)}
                className="input-field"
                style={{ paddingLeft: '2.5rem', marginBottom: 0, appearance: 'auto' }}
                required
              >
                <option value="">-- Selecciona tu nombre --</option>
                {users.map(u => (
                  <option key={u.id} value={u.email}>
                    {u.name} ({u.role})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button 
            type="submit" 
            className="btn-primary" 
            style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.5rem', marginTop: '1rem', padding: '0.875rem' }}
            disabled={loading || !selectedEmail}
          >
            {loading ? 'Entrando...' : (
              <>
                <LogIn size={20} />
                Entrar
              </>
            )}
          </button>
        </form>

      </div>
    </div>
  );
};

export default Login;
