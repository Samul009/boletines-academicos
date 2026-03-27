import React, { useState, useEffect } from 'react';
import { useApi } from '../../../hooks/useApi';
import { Modal, ConfirmDialog } from '../../../components/UI';

interface Permiso {
  id_permiso: number;
  id_rol: number;
  id_pagina: number;
  puede_ver: boolean;
  puede_crear: boolean;
  puede_editar: boolean;
  puede_eliminar: boolean;
  rol?: {
    id_rol: number;
    nombre_rol: string;
    descripcion?: string;
  };
  pagina?: {
    id_pagina: number;
    nombre: string;
    ruta?: string;
    descripcion?: string;
  };
  // Mantener compatibilidad con nombres antiguos
  rol_obj?: {
    id_rol: number;
    nombre_rol: string;
    descripcion?: string;
  };
  pagina_obj?: {
    id_pagina: number;
    nombre: string;
    ruta: string;
    descripcion?: string;
  };
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

interface Rol {
  id_rol: number;
  nombre_rol: string;
  descripcion?: string;
  fecha_eliminacion?: string;
}

interface Pagina {
  id_pagina: number;
  nombre: string;
  ruta: string;
  descripcion?: string;
  fecha_eliminacion?: string;
}

const PermisosPanel: React.FC = () => {
  const { get, post, put, delete: del } = useApi();
  const [items, setItems] = useState<Permiso[]>([]);
  const [filteredItems, setFilteredItems] = useState<Permiso[]>([]);
  const [loading, setLoading] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<Permiso | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [formData, setFormData] = useState<any>({});
  const [roles, setRoles] = useState<Rol[]>([]);
  const [paginas, setPaginas] = useState<Pagina[]>([]);
  const [selectedPaginas, setSelectedPaginas] = useState<number[]>([]);
  const [permisosPorPagina, setPermisosPorPagina] = useState<{[key: number]: {puede_ver: boolean, puede_crear: boolean, puede_editar: boolean, puede_eliminar: boolean}}>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [itemToEdit, setItemToEdit] = useState<Permiso | null>(null);
  const [isEditMode, setIsEditMode] = useState(false);
  const itemsPerPage = 10;

  useEffect(() => {
    loadData();
    loadDropdowns();
  }, []);

  useEffect(() => {
    let filtered = items;

    if (searchTerm) {
      filtered = filtered.filter((item) => {
        const rolNombre = item.rol?.nombre_rol || item.rol_obj?.nombre_rol || '';
        const paginaNombre = item.pagina?.nombre || item.pagina_obj?.nombre || '';
        const paginaRuta = item.pagina?.ruta || item.pagina_obj?.ruta || '';
        
        return rolNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
               paginaNombre.toLowerCase().includes(searchTerm.toLowerCase()) ||
               paginaRuta.toLowerCase().includes(searchTerm.toLowerCase());
      });
    }

    setFilteredItems(filtered);
    setCurrentPage(1);
  }, [searchTerm, items]);

  const loadData = async () => {
    setIsLoadingData(true);
    try {
      const data = await get('/permisos');
      setItems(data || []);
      if (!searchTerm) {
        setFilteredItems(data || []);
      }
    } catch (error) {
      console.error('Error cargando permisos:', error);
      setItems([]);
      setFilteredItems([]);
    } finally {
      setIsLoadingData(false);
    }
  };

  const loadDropdowns = async () => {
    try {
      const [rolesData, paginasData] = await Promise.all([
        get('/roles'),
        get('/paginas')
      ]);
      
      // Filtrar roles y páginas activos
      const rolesActivos = (rolesData || []).filter((r: Rol) => {
        const esEliminado = r.fecha_eliminacion;
        const esDesarrollador = ['desarrollador', 'developer', 'dev'].includes(r.nombre_rol?.toLowerCase());
        return !esEliminado && !esDesarrollador;
      });
      
      const paginasActivas = (paginasData || []).filter((p: Pagina) => !p.fecha_eliminacion);
      
      setRoles(rolesActivos);
      setPaginas(paginasActivas);
    } catch (error) {
      console.error('Error cargando dropdowns:', error);
    }
  };

  const handleCreate = () => {
    setFormData({});
    setSelectedPaginas([]);
    setPermisosPorPagina({});
    setItemToEdit(null);
    setIsEditMode(false);
    setShowModal(true);
  };

  const handleEdit = (item: Permiso) => {
    setItemToEdit(item);
    setIsEditMode(true);
    setFormData({
      id_rol: item.id_rol
    });
    setSelectedPaginas([item.id_pagina]);
    setPermisosPorPagina({
      [item.id_pagina]: {
        puede_ver: item.puede_ver,
        puede_crear: item.puede_crear,
        puede_editar: item.puede_editar,
        puede_eliminar: item.puede_eliminar
      }
    });
    setShowModal(true);
  };

  const handleSave = async () => {
    if (!formData.id_rol || selectedPaginas.length === 0) {
      alert('Por favor seleccione rol y al menos una página');
      return;
    }

    setLoading(true);
    try {
      if (isEditMode && itemToEdit) {
        // Modo edición: actualizar el permiso existente
        const permisos = permisosPorPagina[itemToEdit.id_pagina] || {
          puede_ver: itemToEdit.puede_ver,
          puede_crear: itemToEdit.puede_crear,
          puede_editar: itemToEdit.puede_editar,
          puede_eliminar: itemToEdit.puede_eliminar
        };
        
        await put(`/permisos/${itemToEdit.id_permiso}`, permisos);
      } else {
        // Modo creación: crear permisos para cada página seleccionada
        const promises = selectedPaginas.map(id_pagina => {
          const permisos = permisosPorPagina[id_pagina] || {
            puede_ver: true,
            puede_crear: false,
            puede_editar: false,
            puede_eliminar: false
          };
          
          return post('/permisos', { 
            id_rol: formData.id_rol, 
            id_pagina,
            ...permisos
          });
        });
        
        await Promise.all(promises);
      }
      
      setShowModal(false);
      setFormData({});
      setSelectedPaginas([]);
      setPermisosPorPagina({});
      setItemToEdit(null);
      setIsEditMode(false);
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
      await del(`/permisos/${itemToDelete.id_permiso}`);
      await loadData();
      setShowDeleteConfirm(false);
      setItemToDelete(null);
    } catch (error: any) {
      console.error('Error eliminando:', error);
      const msg = error?.response?.data?.detail || error?.message || 'Error al eliminar';
      alert(`Error eliminando permiso: ${msg}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const openDeleteConfirm = (item: Permiso) => {
    setItemToDelete(item);
    setShowDeleteConfirm(true);
  };

  const clearSearch = () => {
    setSearchTerm('');
  };

  const handlePaginaToggle = (paginaId: number) => {
    setSelectedPaginas(prev => {
      if (prev.includes(paginaId)) {
        // Si se deselecciona, remover también sus permisos
        setPermisosPorPagina(prevPermisos => {
          const newPermisos = { ...prevPermisos };
          delete newPermisos[paginaId];
          return newPermisos;
        });
        return prev.filter(id => id !== paginaId);
      } else {
        // Si se selecciona, agregar permisos por defecto
        setPermisosPorPagina(prevPermisos => ({
          ...prevPermisos,
          [paginaId]: {
            puede_ver: true,
            puede_crear: false,
            puede_editar: false,
            puede_eliminar: false
          }
        }));
        return [...prev, paginaId];
      }
    });
  };

  const isPaginaSelected = (paginaId: number) => {
    return selectedPaginas.includes(paginaId);
  };

  const handlePermisoChange = (paginaId: number, permiso: string, value: boolean) => {
    setPermisosPorPagina(prev => ({
      ...prev,
      [paginaId]: {
        ...prev[paginaId],
        [permiso]: value
      }
    }));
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
            <span className="material-icons">security</span>
            <h2>Permisos del Sistema</h2>
          </div>
          <p className="panel-subtitle">
            Gestiona qué páginas pueden acceder los roles del sistema
          </p>
        </div>
        <button 
          className="primary-action-btn"
          onClick={handleCreate}
          disabled={loading}
        >
          <span className="material-icons">add_circle</span>
          Asignar Permiso
        </button>
      </div>

      {/* Barra de búsqueda */}
      <div className="search-section">
        <div className="search-bar">
          <span className="material-icons search-icon">search</span>
          <input
            type="text"
            placeholder="Buscar por rol, página o ruta..."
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
          <div className="loading">Cargando permisos...</div>
        </div>
      ) : (
        <>
          {currentItems.length > 0 ? (
            <div className="permisos-table-container">
              <table className="permisos-table">
                <thead>
                  <tr>
                    <th>Rol</th>
                    <th>Página</th>
                    <th>Permisos</th>
                    <th>Fecha Creación</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {currentItems.map((item) => (
                    <tr key={item.id_permiso}>
                      <td>
                        <div className="item-info">
                          <span className="material-icons">badge</span>
                          <div className="item-details">
                            <strong>{(item.rol || item.rol_obj)?.nombre_rol || `ID: ${item.id_rol}`}</strong>
                            {(item.rol || item.rol_obj)?.descripcion && (
                              <small>{(item.rol || item.rol_obj)?.descripcion}</small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="item-info">
                          <span className="material-icons">web</span>
                          <div className="item-details">
                            <strong>{(item.pagina || item.pagina_obj)?.nombre || `ID: ${item.id_pagina}`}</strong>
                            {(item.pagina || item.pagina_obj)?.descripcion && (
                              <small>{(item.pagina || item.pagina_obj)?.descripcion}</small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="permisos-badges">
                          {item.puede_ver && <span className="permiso-badge ver">Ver</span>}
                          {item.puede_crear && <span className="permiso-badge crear">Crear</span>}
                          {item.puede_editar && <span className="permiso-badge editar">Editar</span>}
                          {item.puede_eliminar && <span className="permiso-badge eliminar">Eliminar</span>}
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
                            className="action-btn edit"
                            onClick={() => handleEdit(item)}
                            title="Editar permiso"
                          >
                            <span className="material-icons">edit</span>
                          </button>
                          <button
                            className="action-btn delete"
                            onClick={() => openDeleteConfirm(item)}
                            title="Remover permiso"
                          >
                            <span className="material-icons">remove_circle</span>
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
              <span className="material-icons">security</span>
              <h3>
                {searchTerm ? 'No se encontraron permisos' : 'No hay permisos registrados'}
              </h3>
              <p>
                {searchTerm 
                  ? 'Intenta con otros términos de búsqueda'
                  : 'Comienza asignando permisos a los roles'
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

      {/* Modal de Asignar/Editar Permiso */}
      <Modal
        isOpen={showModal}
        onClose={() => {
          setShowModal(false);
          setSelectedPaginas([]);
          setFormData({});
          setPermisosPorPagina({});
          setItemToEdit(null);
          setIsEditMode(false);
        }}
        title={isEditMode ? "Editar Permiso" : "Asignar Permisos"}
      >
        <div className="form">
          <div className="form-group">
            <label>Rol *</label>
            <select
              value={formData.id_rol || ''}
              onChange={(e) => setFormData({ ...formData, id_rol: parseInt(e.target.value) })}
              className="form-control"
              disabled={isEditMode}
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
          
          <div className="form-group">
            <label>Páginas * {isEditMode ? '(Edición de un permiso individual)' : '(Seleccione una o más)'}</label>
            <div className="paginas-selector">
              {paginas.map((pagina) => (
                <div key={pagina.id_pagina} className="pagina-item">
                  <div className="pagina-checkbox">
                    <label className="checkbox-label">
                      <input
                        type="checkbox"
                        checked={isPaginaSelected(pagina.id_pagina)}
                        onChange={() => handlePaginaToggle(pagina.id_pagina)}
                        disabled={isEditMode}
                      />
                      <span className="checkmark"></span>
                      <div className="pagina-info">
                        <strong>{pagina.nombre}</strong>
                        {pagina.descripcion && (
                          <small>{pagina.descripcion}</small>
                        )}
                      </div>
                    </label>
                  </div>
                  
                  {isPaginaSelected(pagina.id_pagina) && (
                    <div className="permisos-config">
                      <div className="permisos-grid">
                        <label className="permiso-checkbox">
                          <input
                            type="checkbox"
                            checked={permisosPorPagina[pagina.id_pagina]?.puede_ver || false}
                            onChange={(e) => handlePermisoChange(pagina.id_pagina, 'puede_ver', e.target.checked)}
                          />
                          <span>Ver</span>
                        </label>
                        <label className="permiso-checkbox">
                          <input
                            type="checkbox"
                            checked={permisosPorPagina[pagina.id_pagina]?.puede_crear || false}
                            onChange={(e) => handlePermisoChange(pagina.id_pagina, 'puede_crear', e.target.checked)}
                          />
                          <span>Crear</span>
                        </label>
                        <label className="permiso-checkbox">
                          <input
                            type="checkbox"
                            checked={permisosPorPagina[pagina.id_pagina]?.puede_editar || false}
                            onChange={(e) => handlePermisoChange(pagina.id_pagina, 'puede_editar', e.target.checked)}
                          />
                          <span>Editar</span>
                        </label>
                        <label className="permiso-checkbox">
                          <input
                            type="checkbox"
                            checked={permisosPorPagina[pagina.id_pagina]?.puede_eliminar || false}
                            onChange={(e) => handlePermisoChange(pagina.id_pagina, 'puede_eliminar', e.target.checked)}
                          />
                          <span>Eliminar</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              ))}
              {paginas.length === 0 && (
                <p className="no-paginas">No hay páginas disponibles</p>
              )}
            </div>
            {selectedPaginas.length > 0 && (
              <div className="selected-count">
                {selectedPaginas.length} página{selectedPaginas.length !== 1 ? 's' : ''} seleccionada{selectedPaginas.length !== 1 ? 's' : ''}
              </div>
            )}
          </div>

          <div className="form-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setShowModal(false);
                setSelectedPaginas([]);
                setFormData({});
                setPermisosPorPagina({});
              }}
            >
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleSave}
              disabled={loading}
            >
              {loading 
                ? (isEditMode ? 'Actualizando...' : 'Asignando...') 
                : (isEditMode ? 'Actualizar Permiso' : `Asignar ${selectedPaginas.length > 0 ? selectedPaginas.length : ''} Permiso${selectedPaginas.length !== 1 ? 's' : ''}`)
              }
            </button>
          </div>
        </div>
      </Modal>

      {/* Confirmación de Eliminación */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Remover Permiso"
        message={
          itemToDelete
            ? `¿Estás seguro de que deseas remover el permiso "${(itemToDelete.pagina || itemToDelete.pagina_obj)?.nombre}" del rol "${(itemToDelete.rol || itemToDelete.rol_obj)?.nombre_rol}"?`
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

export default PermisosPanel;