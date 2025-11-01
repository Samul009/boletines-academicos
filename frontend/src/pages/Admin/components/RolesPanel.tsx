import React, { useState, useEffect } from 'react';
import { useApi } from '../../../hooks/useApi';
import { FormField, Modal, ConfirmDialog } from '../../../components/UI';
import { useFormValidation, ValidationRules } from '../../../hooks/useFormValidation';

interface Rol {
  id_rol: number;
  nombre_rol: string;
  descripcion?: string;
  visible: boolean;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
  fecha_eliminacion?: string;
}

const initialFormValues = {
  nombre_rol: '',
  descripcion: '',
  visible: true,
};

const validationRules: ValidationRules = {
  nombre_rol: {
    required: 'El nombre del rol es requerido',
    minLength: { value: 2, message: 'El nombre debe tener al menos 2 caracteres' },
    pattern: {
      value: /^[a-zA-Z0-9_\s]+$/,
      message: 'Solo se permiten letras, números, espacios y guiones bajos'
    }
  },
  descripcion: {
    maxLength: { value: 255, message: 'La descripción no puede exceder 255 caracteres' }
  }
};

const RolesPanel: React.FC = () => {
  const { get, post, put, delete: deleteApi, loading } = useApi();
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [roles, setRoles] = useState<Rol[]>([]);
  const [filteredRoles, setFilteredRoles] = useState<Rol[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingRol, setEditingRol] = useState<Rol | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [rolToDelete, setRolToDelete] = useState<Rol | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const form = useFormValidation(initialFormValues, validationRules);

  useEffect(() => {
    loadRoles();
  }, []);

  useEffect(() => {
    let filtered = roles;

    if (searchTerm) {
      filtered = filtered.filter((r) =>
        r.nombre_rol.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (r.descripcion && r.descripcion.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredRoles(filtered);
    setCurrentPage(1);
  }, [searchTerm, roles]);

  const loadRoles = async () => {
    setIsLoadingData(true);
    try {
      const data = await get<Rol[]>('/roles');
      const rolesArray = Array.isArray(data) ? data : [];
      
      // Filtrar roles no eliminados y ocultar rol desarrollador
      const rolesActivos = rolesArray.filter(r => {
        const esEliminado = r.fecha_eliminacion;
        const esDesarrollador = ['desarrollador', 'developer', 'dev'].includes(r.nombre_rol?.toLowerCase());
        return !esEliminado && !esDesarrollador;
      });
      
      setRoles(rolesActivos);
      if (!searchTerm) {
        setFilteredRoles(rolesActivos);
      }
    } catch (error) {
      console.error('Error cargando roles:', error);
      setRoles([]);
      setFilteredRoles([]);
    } finally {
      setIsLoadingData(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.validateAll()) {
      return;
    }

    try {
      const formData = {
        nombre: form.values.nombre_rol.trim(),
        descripcion: form.values.descripcion.trim() || null,
      };

      if (editingRol) {
        await put(`/roles/${editingRol.id_rol}`, formData);
      } else {
        await post('/roles', formData);
      }

      await loadRoles();
      handleCloseModal();
    } catch (error: any) {
      console.error('Error guardando rol:', error);
      const errorMessage = error?.response?.data?.detail || error?.message || 'Error desconocido';
      alert(`Error: ${errorMessage}`);
    }
  };

  const handleEdit = (rol: Rol) => {
    setEditingRol(rol);
    form.setValues({
      nombre_rol: rol.nombre_rol,
      descripcion: rol.descripcion || '',
      visible: rol.visible,
    });
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!rolToDelete) return;

    setIsDeleting(true);
    try {
      await deleteApi(`/roles/${rolToDelete.id_rol}`);
      await loadRoles();
      setShowDeleteConfirm(false);
      setRolToDelete(null);
    } catch (error: any) {
      console.error('Error eliminando rol:', error);
      const errorMessage = error?.response?.data?.detail || error?.message || 'Error desconocido';
      alert(`Error eliminando rol: ${errorMessage}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingRol(null);
    form.resetForm();
  };

  const openDeleteConfirm = (rol: Rol) => {
    setRolToDelete(rol);
    setShowDeleteConfirm(true);
  };

  const clearSearch = () => {
    setSearchTerm('');
  };

  // Paginación
  const totalPages = Math.ceil(filteredRoles.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentRoles = filteredRoles.slice(startIndex, endIndex);

  return (
    <div className="permisos-panel">
      {/* Header del panel */}
      <div className="panel-header">
        <div>
          <div className="panel-title">
            <span className="material-icons">badge</span>
            <h2>Roles del Sistema</h2>
          </div>
          <p className="panel-subtitle">
            Gestiona los roles disponibles para asignar a usuarios
          </p>
        </div>
        <button 
          className="primary-action-btn"
          onClick={() => setShowModal(true)}
          disabled={loading}
        >
          <span className="material-icons">add</span>
          Nuevo Rol
        </button>
      </div>

      {/* Barra de búsqueda */}
      <div className="search-section">
        <div className="search-bar">
          <span className="material-icons search-icon">search</span>
          <input
            type="text"
            placeholder="Buscar roles por nombre o descripción..."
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
          <div className="loading">Cargando roles...</div>
        </div>
      ) : (
        <>
          {currentRoles.length > 0 ? (
            <div className="permisos-table-container">
              <table className="permisos-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Nombre</th>
                    <th>Descripción</th>
                    <th>Fecha Creación</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {currentRoles.map((rol) => (
                    <tr key={rol.id_rol}>
                      <td>{rol.id_rol}</td>
                      <td>
                        <div className="item-info">
                          <span className="material-icons">badge</span>
                          <div className="item-details">
                            <strong>{rol.nombre_rol}</strong>
                          </div>
                        </div>
                      </td>
                      <td>{rol.descripcion || '-'}</td>
                      <td>
                        {rol.fecha_creacion 
                          ? new Date(rol.fecha_creacion).toLocaleDateString()
                          : '-'
                        }
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="action-btn edit"
                            onClick={() => handleEdit(rol)}
                            title="Editar rol"
                          >
                            <span className="material-icons">edit</span>
                          </button>
                          <button
                            className="action-btn delete"
                            onClick={() => openDeleteConfirm(rol)}
                            title="Eliminar rol"
                          >
                            <span className="material-icons">delete</span>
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
              <span className="material-icons">badge</span>
              <h3>
                {searchTerm ? 'No se encontraron roles' : 'No hay roles registrados'}
              </h3>
              <p>
                {searchTerm 
                  ? 'Intenta con otros términos de búsqueda'
                  : 'Comienza creando tu primer rol del sistema'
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

      {/* Modal de Crear/Editar */}
      <Modal
        isOpen={showModal}
        onClose={handleCloseModal}
        title={editingRol ? 'Editar Rol' : 'Nuevo Rol'}
      >
        <form onSubmit={handleSubmit} className="form">
          <FormField
            label="Nombre del Rol"
            name="nombre_rol"
            value={form.values.nombre_rol}
            onChange={form.handleChange}
            error={form.errors.nombre_rol}
            required
            placeholder="Ej: coordinador, secretaria, director"
          />

          <FormField
            label="Descripción"
            name="descripcion"
            type="textarea"
            value={form.values.descripcion}
            onChange={form.handleChange}
            error={form.errors.descripcion}
            placeholder="Descripción opcional del rol y sus responsabilidades"
          />

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleCloseModal}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? 'Guardando...' : (editingRol ? 'Actualizar' : 'Crear')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmación de Eliminación */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Eliminar Rol"
        message={
          rolToDelete
            ? `¿Estás seguro de que deseas eliminar el rol "${rolToDelete.nombre_rol}"? Esta acción no se puede deshacer.`
            : ''
        }
        confirmText="Eliminar"
        cancelText="Cancelar"
        isLoading={isDeleting}
        type="danger"
      />
    </div>
  );
};

export default RolesPanel;