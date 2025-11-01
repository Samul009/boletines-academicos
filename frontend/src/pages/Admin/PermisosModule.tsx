import React, { useState } from 'react';
import RolesPanel from './components/RolesPanel';
import UsuarioRolPanel from './components/UsuarioRolPanel';
import PermisosPanel from './components/PermisosPanel';
import './PermisosModule.css';

interface PermisosModuleProps {}

const PermisosModule: React.FC<PermisosModuleProps> = () => {
  const [activeTab, setActiveTab] = useState<'roles' | 'usuario-rol' | 'permisos'>('roles');

  return (
    <div className="permisos-module">
      {/* Header con navegación de vuelta */}
      <div className="permisos-header">
        <div className="permisos-header-left">
          <button className="back-button" onClick={() => window.history.back()}>
            <span className="material-icons">arrow_back</span>
            Volver
          </button>
          <div className="permisos-title">
            <h1>
              <span className="material-icons">security</span>
              Permisos
            </h1>
            <p>Gestiona roles del sistema y asignaciones de usuario</p>
          </div>
        </div>
      </div>

      {/* Navegación por pestañas */}
      <div className="permisos-tabs">
        <button
          className={`tab-button ${activeTab === 'roles' ? 'active' : ''}`}
          onClick={() => setActiveTab('roles')}
        >
          <span className="material-icons">badge</span>
          Roles
        </button>
        <button
          className={`tab-button ${activeTab === 'usuario-rol' ? 'active' : ''}`}
          onClick={() => setActiveTab('usuario-rol')}
        >
          <span className="material-icons">admin_panel_settings</span>
          Usuario-Rol
        </button>
        <button
          className={`tab-button ${activeTab === 'permisos' ? 'active' : ''}`}
          onClick={() => setActiveTab('permisos')}
        >
          <span className="material-icons">security</span>
          Permisos
        </button>
      </div>

      {/* Contenido de las pestañas */}
      <div className="permisos-content">
        {activeTab === 'roles' && <RolesPanel />}
        {activeTab === 'usuario-rol' && <UsuarioRolPanel />}
        {activeTab === 'permisos' && <PermisosPanel />}
      </div>
    </div>
  );
};

export default PermisosModule;