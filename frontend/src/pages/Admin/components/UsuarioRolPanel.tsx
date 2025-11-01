import React, { useState, useEffect } from 'react';
import { useApi } from '../../../hooks/useApi';
import { Modal, ConfirmDialog } from '../../../components/UI';

interface UsuarioRol {
  id_usuario_rol: number;
  id_usuario: number;
  id_rol: number;
  usuario_obj?: {
    id_usuario: number;
    username: string;
    persona?: {
      nombre: string;
      apellido: string;
    };
  };
  rol_obj?: {
    id_rol: number;
    nombre_rol: string;
    descripcion?: string;
  };
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

interface Usuario {
  id_usuario: number;
  username: string;
  persona?: {
    nombre: string;
    apellido: string;
  };
  fecha_eliminacion?: string;
}

interface Rol {
  id_rol: number;
  nombre_rol: string;
  descripcion?: string;
  fecha_eliminacion?: string;
}

const UsuarioRolPanel: React.FC = () => {
  const { get, post, delete: del } = useApi();
  const [items, setItems] = useState<UsuarioRol[]>([]);
  const [filteredItems, setFilteredItems] = useState<UsuarioRol[]>([]);
  const [loading, setLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<UsuarioRol | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formData, setFormData] = useState<any>({});
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  useEffect(() => {
    loadData();
    loadDropdowns();
  }, []);

  useEffect(() => {
    let filtered = items;

    if (searchTerm) {
      filtered = filtered.filter((item) => {
        const username = item.usuario_obj?.username || '';
        const nombreCompleto = item.usuario_obj?.persona 
          ? `${item.usuario_obj.persona.nombre} ${item.usuario_obj.persona.apellido}`
          : '';
        const rolNombre = item.rol_obj?.nombre_rol || '';
        
        return username.toLowerCase().includes(searchTerm.toLowerCase()) ||
               nombreCompleto.toLowerCase().includes(searchTerm.toLowerCase()) ||
               rolNombre.toLowerCase().includes(searchTerm.toLowerCase());
      });
    }

    setFilteredItems(filtered);
    setCurrentPage(1);
  }, [searchTerm, items]);

  const loadData = async () => {
    setIsLoadingData(true);
    try {
      const data = await get('/usuario-rol');
      setItems(data || []);
      if (!searchTerm) {
        setFilteredItems(data || []);
      }
    } catch (error) {
      console.error('Error cargando datos:', error);
      setItems([]);
      setFilteredItems([]);
    } finally {
      setIsLoadingData(false);
    }
  };

  const loadDropdowns = async () => {
    try {
      const [usrs, rols] = await Promise.all([
        get('/usuarios'),
        get('/roles')
      ]);
      
      // Filtrar usuarios y roles activos
      const usuariosActivos = (usrs || []).filter((u: Usuario) => !u.fecha_eliminacion);
      const rolesActivos = (rols || []).filter((r: Rol) => {
        const esEliminado = r.fecha_eliminacion;
        const esDesarrollador = ['desarrollador', 'developer', 'dev'].includes(r.nombre_rol?.toLowerCase());
        return !esEliminado && !esDesarrollador;
      });
      
      setUsuarios(usuariosActivos);
      setRoles(rolesActivos);
    } catch (error) {
      console.error('Error cargando dropdowns:', error);
    }
  };

  const handleCreate = () => {
    setFormData({});
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formData.id_usuario || !formData.id_rol) {
      alert('Por favor seleccione usuario y rol');
      return;
    }

    setLoading(true);
    try {
      await post('/usuario-rol', formData);
      setShowModal(false);
      setFormData({});
      await loadData();
    } catch (error: any) {
      console.error('Error guardando:', error);
      const msg = error?.response?.data?.detail || error?.message || 'Error al guardar';
      alert(`Error: ${msg}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;

    setIsDeleting(true);
    try {
      await del(`/usuario-rol?id_usuario=${itemToDelete.id_usuario}&id_rol=${itemToDelete.id_rol}`);
      await loadData();
      setShowDeleteConfirm(false);
      setItemToDelete(null);
    } catch (error: any) {
      console.error('Error eliminando:', error);
      const msg = error?.response?.data?.detail || error?.message || 'Error al eliminar';
      alert(`Error eliminando asignación: ${msg}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const openDeleteConfirm = (item: UsuarioRol) => {
    setItemToDelete(item);
    setShowDeleteConfirm(true);
  };

  const clearSearch = () => {
    setSearchTerm('');
  };

  const getUserDisplayName = (item: UsuarioRol) => {
    if (item.usuario_obj?.persona) {
      return `${item.usuario_obj.persona.nombre} ${item.usuario_obj.persona.apellido}`;
    }
    return item.usuario_obj?.username || `ID: ${item.id_usuario}`;
  };

  const getUserSubtitle = (item: UsuarioRol) => {
    if (item.usuario_obj?.persona && item.usuario_obj?.username) {
      return `@${item.usuario_obj.username}`;
    }
    return '';
  };

  // Paginación
  const totalPages = Math.ceil(filteredItems.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentItems = filteredItems.slice(startIndex, endIndex);

  return (
    <div className="permisos-panel">
      {/* Header del panel */}
      <div className="panel-header">
        <div>
          <div className="panel-title">
            <span className="material-icons">admin_panel_settings</span>
            <h2>Asignaciones Usuario-Rol</h2>
          </div>
          <p className="panel-subtitle">
            Gestiona qué roles tienen asignados los usuarios del sistema
          </p>
        </div>
        <button 
          className="primary-action-btn"
          onClick={handleCreate}
          disabled={loading}
        >
          <span className="material-icons">person_add</span>
          Asignar Rol a Usuario
        </button>
      </div>

      {/* Barra de búsqueda */}
      <div className="search-section">
        <div className="search-bar">
          <span className="material-icons search-icon">search</span>
          <input
            type="text"
            placeholder="Buscar por usuario o rol..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <span className="material-icons clear-icon" onClick={clearSearch}>
              clear
            </span>
          )}
        </div>
      </div>

      {/* Contenido principal */}
      {isLoadingData ? (
        <div className="loading-container">
          <div className="loading">Cargando asignaciones...</div>
        </div>
      ) : (
        <>
          {currentItems.length > 0 ? (
            <div className="permisos-table-container">
              <table className="permisos-table">
                <thead>
                  <tr>
                    <th>Usuario</th>
                    <th>Rol</th>
                    <th>Fecha Creación</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {currentItems.map((item) => (
                    <tr key={item.id_usuario_rol}>
                      <td>
                        <div className="item-info">
                          <span className="material-icons">person</span>
                          <div className="item-details">
                            <strong>{getUserDisplayName(item)}</strong>
                            {getUserSubtitle(item) && (
                              <small>{getUserSubtitle(item)}</small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="item-info">
                          <span className="material-icons">badge</span>
                          <div className="item-details">
                            <strong>{item.rol_obj?.nombre_rol || `ID: ${item.id_rol}`}</strong>
                            {item.rol_obj?.descripcion && (
                              <small>{item.rol_obj.descripcion}</small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        {item.fecha_creacion 
                          ? new Date(item.fecha_creacion).toLocaleDateString()
                          : '-'
                        }
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="action-btn delete"
                            onClick={() => openDeleteConfirm(item)}
                            title="Remover asignación"
                          >
                            <span className="material-icons">person_remove</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <span className="material-icons">admin_panel_settings</span>
              <h3>
                {searchTerm ? 'No se encontraron asignaciones' : 'No hay asignaciones registradas'}
              </h3>
              <p>
                {searchTerm 
                  ? 'Intenta con otros términos de búsqueda'
                  : 'Comienza asignando roles a los usuarios'
                }
              </p>
            </div>
          )}

          {/* Paginación */}
          {totalPages > 1 && (
            <div className="pagination">
              <button
                className="pagination-btn"
                onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
              >
                <span className="material-icons">chevron_left</span>
                Anterior
              </button>
              
              <span className="pagination-info">
                Página {currentPage} de {totalPages}
              </span>
              
              <button
                className="pagination-btn"
                onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                disabled={currentPage === totalPages}
              >
                Siguiente
                <span className="material-icons">chevron_right</span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Modal de Asignar Rol */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title="Asignar Rol a Usuario"
      >
        <div className="form">
          <div className="form-group">
            <label>Usuario *</label>
            <select
              value={formData.id_usuario || ''}
              onChange={(e) => setFormData({ ...formData, id_usuario: parseInt(e.target.value) })}
              className="form-control"
            >
              <option value="">Seleccione un usuario...</option>
              {usuarios.map((usr) => (
                <option key={usr.id_usuario} value={usr.id_usuario}>
                  {usr.persona 
                    ? `${usr.persona.nombre} ${usr.persona.apellido} (@${usr.username})`
                    : usr.username
                  }
                </option>
              ))}
            </select>
          </div>
          
          <div className="form-group">
            <label>Rol *</label>
            <select
              value={formData.id_rol || ''}
              onChange={(e) => setFormData({ ...formData, id_rol: parseInt(e.target.value) })}
              className="form-control"
            >
              <option value="">Seleccione un rol...</option>
              {roles.map((rol) => (
                <option key={rol.id_rol} value={rol.id_rol}>
                  {rol.nombre_rol}
                  {rol.descripcion && ` - ${rol.descripcion}`}
                </option>
              ))}
            </select>
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowModal(false)}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={loading}
            >
              {loading ? 'Asignando...' : 'Asignar Rol'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirmación de Eliminación */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Remover Asignación"
        message={
          itemToDelete
            ? `¿Estás seguro de que deseas remover el rol "${itemToDelete.rol_obj?.nombre_rol}" del usuario "${getUserDisplayName(itemToDelete)}"?`
            : ''
        }
        confirmText="Remover"
        cancelText="Cancelar"
        isLoading={isDeleting}
        type="danger"
      />
    </div>
  );
};

export default UsuarioRolPanel;