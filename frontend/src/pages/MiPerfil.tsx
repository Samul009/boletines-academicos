import React, { useState, useEffect } from 'react';
import { useApi } from '../hooks/useApi';
import { useAppContext } from '../context/AppContext';
import './MiPerfil.css';

interface UserProfile {
  id_usuario: number;
  username: string;
  persona: {
    nombre: string;
    apellido: string;
    telefono?: string;
    direccion?: string;
    email: string;
  };
  es_docente: boolean;
  es_director_grupo: boolean;
}

interface UpdateProfileData {
  nombre: string;
  apellido: string;
  telefono?: string;
  direccion?: string;
}

interface PasswordChangeData {
  contrasena_actual: string;
  nueva_contrasena: string;
  confirmar_contrasena: string;
}

const MiPerfil: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'datos' | 'contrasena'>('datos');
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  
  const { state } = useAppContext();
  const { get, put, post } = useApi();

  useEffect(() => {
    loadUserProfile();
  }, []);

  const loadUserProfile = async () => {
    try {
      setLoading(true);
      const response = await get('/auth/perfil-completo');
      setUserProfile(response);
    } catch (error) {
      console.error('Error loading profile:', error);
      setMessage({ type: 'error', text: 'Error al cargar el perfil' });
    } finally {
      setLoading(false);
    }
  };

  const updateProfile = async (data: UpdateProfileData) => {
    try {
      setLoading(true);
      await put('/auth/actualizar-perfil', data);
      setMessage({ type: 'success', text: 'Perfil actualizado correctamente' });
      await loadUserProfile();
    } catch (error) {
      console.error('Error updating profile:', error);
      setMessage({ type: 'error', text: 'Error al actualizar el perfil' });
    } finally {
      setLoading(false);
    }
  };

  const changePassword = async (data: PasswordChangeData) => {
    try {
      setLoading(true);
      await post('/auth/cambiar-contrasena', {
        contrasena_actual: data.contrasena_actual,
        nueva_contrasena: data.nueva_contrasena
      });
      setMessage({ type: 'success', text: 'Contraseña cambiada correctamente' });
    } catch (error: any) {
      console.error('Error changing password:', error);
      setMessage({ 
        type: 'error', 
        text: error.response?.data?.detail || 'Error al cambiar la contraseña' 
      });
    } finally {
      setLoading(false);
    }
  };

  if (loading && !userProfile) {
    return (
      <div className="mi-perfil-container">
        <div className="loading">Cargando perfil...</div>
      </div>
    );
  }

  return (
    <div className="mi-perfil-container">
      <div className="mi-perfil-header">
        <h1>Mi Perfil</h1>
        <p>Gestiona tu información personal y configuración de cuenta</p>
      </div>

      {message && (
        <div className={`message ${message.type}`}>
          {message.text}
          <button onClick={() => setMessage(null)}>×</button>
        </div>
      )}

      <div className="mi-perfil-tabs">
        <button 
          className={`tab ${activeTab === 'datos' ? 'active' : ''}`}
          onClick={() => setActiveTab('datos')}
        >
          Datos Personales
        </button>
        <button 
          className={`tab ${activeTab === 'contrasena' ? 'active' : ''}`}
          onClick={() => setActiveTab('contrasena')}
        >
          Cambiar Contraseña
        </button>
      </div>

      <div className="mi-perfil-content">
        {activeTab === 'datos' && userProfile && (
          <DatosPersonales 
            user={userProfile} 
            onUpdate={updateProfile}
            loading={loading}
          />
        )}
        {activeTab === 'contrasena' && (
          <CambiarContrasena 
            onPasswordChange={changePassword}
            loading={loading}
          />
        )}
      </div>
    </div>
  );
};

// Componente para editar datos personales
const DatosPersonales: React.FC<{
  user: UserProfile;
  onUpdate: (data: UpdateProfileData) => Promise<void>;
  loading: boolean;
}> = ({ user, onUpdate, loading }) => {
  const [formData, setFormData] = useState({
    nombre: user.persona.nombre || '',
    apellido: user.persona.apellido || '',
    telefono: user.persona.telefono || '',
    direccion: user.persona.direccion || ''
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onUpdate(formData);
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  return (
    <div className="datos-personales">
      <h2>Datos Personales</h2>
      
      <div className="info-readonly">
        <div className="field-group">
          <label>Usuario:</label>
          <span>{user.username}</span>
        </div>
        <div className="field-group">
          <label>Email:</label>
          <span>{user.persona.email}</span>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="profile-form">
        <div className="form-row">
          <div className="form-group">
            <label htmlFor="nombre">Nombre *</label>
            <input
              type="text"
              id="nombre"
              name="nombre"
              value={formData.nombre}
              onChange={handleChange}
              required
              disabled={loading}
            />
          </div>
          <div className="form-group">
            <label htmlFor="apellido">Apellido *</label>
            <input
              type="text"
              id="apellido"
              name="apellido"
              value={formData.apellido}
              onChange={handleChange}
              required
              disabled={loading}
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label htmlFor="telefono">Teléfono</label>
            <input
              type="tel"
              id="telefono"
              name="telefono"
              value={formData.telefono}
              onChange={handleChange}
              disabled={loading}
            />
          </div>
          <div className="form-group">
            <label htmlFor="direccion">Dirección</label>
            <input
              type="text"
              id="direccion"
              name="direccion"
              value={formData.direccion}
              onChange={handleChange}
              disabled={loading}
            />
          </div>
        </div>

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Guardando...' : 'Guardar Cambios'}
          </button>
        </div>
      </form>
    </div>
  );
};

// Componente para cambiar contraseña
const CambiarContrasena: React.FC<{
  onPasswordChange: (data: PasswordChangeData) => Promise<void>;
  loading: boolean;
}> = ({ onPasswordChange, loading }) => {
  const [formData, setFormData] = useState({
    contrasena_actual: '',
    nueva_contrasena: '',
    confirmar_contrasena: ''
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validaciones
    const newErrors: Record<string, string> = {};
    
    if (!formData.contrasena_actual) {
      newErrors.contrasena_actual = 'La contraseña actual es requerida';
    }
    
    if (!formData.nueva_contrasena) {
      newErrors.nueva_contrasena = 'La nueva contraseña es requerida';
    } else if (formData.nueva_contrasena.length < 6) {
      newErrors.nueva_contrasena = 'La contraseña debe tener al menos 6 caracteres';
    }
    
    if (formData.nueva_contrasena !== formData.confirmar_contrasena) {
      newErrors.confirmar_contrasena = 'Las contraseñas no coinciden';
    }

    setErrors(newErrors);

    if (Object.keys(newErrors).length === 0) {
      await onPasswordChange(formData);
      // Limpiar formulario si fue exitoso
      setFormData({
        contrasena_actual: '',
        nueva_contrasena: '',
        confirmar_contrasena: ''
      });
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
    // Limpiar error del campo cuando el usuario empiece a escribir
    if (errors[e.target.name]) {
      setErrors({
        ...errors,
        [e.target.name]: ''
      });
    }
  };

  return (
    <div className="cambiar-contrasena">
      <h2>Cambiar Contraseña</h2>
      <p className="security-note">
        Por seguridad, necesitas ingresar tu contraseña actual para confirmar los cambios.
      </p>

      <form onSubmit={handleSubmit} className="password-form">
        <div className="form-group">
          <label htmlFor="contrasena_actual">Contraseña Actual *</label>
          <input
            type="password"
            id="contrasena_actual"
            name="contrasena_actual"
            value={formData.contrasena_actual}
            onChange={handleChange}
            disabled={loading}
            className={errors.contrasena_actual ? 'error' : ''}
          />
          {errors.contrasena_actual && (
            <span className="error-text">{errors.contrasena_actual}</span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="nueva_contrasena">Nueva Contraseña *</label>
          <input
            type="password"
            id="nueva_contrasena"
            name="nueva_contrasena"
            value={formData.nueva_contrasena}
            onChange={handleChange}
            disabled={loading}
            className={errors.nueva_contrasena ? 'error' : ''}
          />
          {errors.nueva_contrasena && (
            <span className="error-text">{errors.nueva_contrasena}</span>
          )}
          <small className="help-text">Mínimo 6 caracteres</small>
        </div>

        <div className="form-group">
          <label htmlFor="confirmar_contrasena">Confirmar Nueva Contraseña *</label>
          <input
            type="password"
            id="confirmar_contrasena"
            name="confirmar_contrasena"
            value={formData.confirmar_contrasena}
            onChange={handleChange}
            disabled={loading}
            className={errors.confirmar_contrasena ? 'error' : ''}
          />
          {errors.confirmar_contrasena && (
            <span className="error-text">{errors.confirmar_contrasena}</span>
          )}
        </div>

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Cambiando...' : 'Cambiar Contraseña'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default MiPerfil;