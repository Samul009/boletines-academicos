import React, { useState, useEffect } from 'react';
// import { useNavigate } from 'react-router-dom'; // No se usa por ahora
import { FormField, Modal, ConfirmDialog } from '../../components/UI';
import { useFormValidation, ValidationRules } from '../../hooks/useFormValidation';
import { useApi } from '../../hooks/useApi';
import '../basicacademico/AsignaturasCRUD.css';

interface Persona {
  id_persona: number;
  nombre: string;
  apellido: string;
  email?: string;
  telefono?: string;
}

interface Usuario {
  id_usuario: number;
  username: string;
  password: string;
  es_docente: boolean;
  id_persona?: number;
  persona?: Persona;
  roles: string[];
  fecha_creacion?: string;
  fecha_actualizacion?: string;
  fecha_eliminacion?: string;
}

const initialFormValues = {
  username: '',
  password: '',
  es_docente: false,
  id_persona: '',
};

const validationRules: ValidationRules = {
  username: {
    required: 'El nombre de usuario es requerido',
    minLength: { value: 3, message: 'El username debe tener al menos 3 caracteres' },
    pattern: {
      value: /^[a-zA-Z0-9_]+$/,
      message: 'Solo se permiten letras, números y guiones bajos'
    }
  },
  password: {
    required: 'La contraseña es requerida',
    minLength: { value: 6, message: 'La contraseña debe tener al menos 6 caracteres' },
  },
};

const UsuariosCRUD: React.FC = () => {
  // const navigate = useNavigate(); // No se usa por ahora
  const { get, post, put, delete: deleteApi, loading } = useApi();
  const [isLoadingData, setIsLoadingData] = useState(true);

  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [filteredUsuarios, setFilteredUsuarios] = useState<Usuario[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUsuario, setEditingUsuario] = useState<Usuario | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [usuarioToDelete, setUsuarioToDelete] = useState<Usuario | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  const form = useFormValidation(initialFormValues, validationRules);

  useEffect(() => {
    loadUsuarios();
    loadPersonas();
  }, []);

  useEffect(() => {
    let filtered = usuarios;

    if (searchTerm) {
      filtered = filtered.filter((u) =>
        u.username.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (u.persona?.nombre && u.persona.nombre.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (u.persona?.apellido && u.persona.apellido.toLowerCase().includes(searchTerm.toLowerCase())) ||
        (u.persona?.email && u.persona.email.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    setFilteredUsuarios(filtered);
    setCurrentPage(1);
  }, [searchTerm, usuarios]);

  const loadUsuarios = async () => {
    setIsLoadingData(true);
    try {
      const data = await get<Usuario[]>('/usuarios');
      const usuariosArray = Array.isArray(data) ? data : [];
      // Filtrar usuarios no eliminados y ocultar usuarios con rol desarrollador
      const usuariosActivos = usuariosArray.filter(u => 
        !u.fecha_eliminacion && 
        !u.roles?.includes('desarrollador') &&
        !u.roles?.includes('developer') &&
        !u.roles?.includes('dev')
      );
      setUsuarios(usuariosActivos);
      if (!searchTerm) {
        setFilteredUsuarios(usuariosActivos);
      }
    } catch (error) {
      console.error('Error cargando usuarios:', error);
      setUsuarios([]);
      setFilteredUsuarios([]);
    } finally {
      setIsLoadingData(false);
    }
  };

  const loadPersonas = async () => {
    try {
      const data = await get<Persona[]>('/personas');
      const personasArray = Array.isArray(data) ? data : [];
      // Filtrar personas no eliminadas
      const personasActivas = personasArray.filter((p: any) => !p.fecha_eliminacion);
      setPersonas(personasActivas);
    } catch (error) {
      console.error('Error cargando personas:', error);
      setPersonas([]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!form.validateAll()) {
      return;
    }

    try {
      const formData = {
        username: form.values.username,
        password: form.values.password,
        es_docente: form.values.es_docente,
        id_persona: form.values.id_persona ? parseInt(form.values.id_persona) : null,
      };

      if (editingUsuario) {
        // Si estamos editando y no se cambió la contraseña, no la enviamos
        const updateData: any = {
          username: formData.username,
          es_docente: formData.es_docente,
          id_persona: formData.id_persona,
        };
        
        // Solo incluir password si se cambió
        if (form.values.password && form.values.password !== editingUsuario.password) {
          updateData.password = formData.password;
        }

        await put(`/usuarios/${editingUsuario.id_usuario}`, updateData);
      } else {
        await post('/usuarios', formData);
      }

      await loadUsuarios();
      handleCloseModal();
    } catch (error: any) {
      console.error('Error guardando usuario:', error);
      const errorMessage = error?.response?.data?.detail || error?.message || 'Error desconocido';
      alert(`Error: ${errorMessage}`);
    }
  };

  const handleEdit = (usuario: Usuario) => {
    setEditingUsuario(usuario);
    form.setValues({
      username: usuario.username,
      password: '', // No mostrar la contraseña actual
      es_docente: usuario.es_docente,
      id_persona: usuario.id_persona?.toString() || '',
    });
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!usuarioToDelete) return;

    setIsDeleting(true);
    try {
      await deleteApi(`/usuarios/${usuarioToDelete.id_usuario}`);
      await loadUsuarios();
      setShowDeleteConfirm(false);
      setUsuarioToDelete(null);
    } catch (error: any) {
      console.error('Error eliminando usuario:', error);
      const errorMessage = error?.response?.data?.detail || error?.message || 'Error desconocido';
      alert(`Error eliminando usuario: ${errorMessage}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingUsuario(null);
    form.resetForm();
  };

  const openDeleteConfirm = (usuario: Usuario) => {
    setUsuarioToDelete(usuario);
    setShowDeleteConfirm(true);
  };

  // Paginación
  const totalPages = Math.ceil(filteredUsuarios.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const currentUsuarios = filteredUsuarios.slice(startIndex, endIndex);

  const getPersonaNombre = (usuario: Usuario) => {
    if (usuario.persona) {
      return `${usuario.persona.nombre} ${usuario.persona.apellido}`;
    }
    return 'Sin persona asignada';
  };

  return (
    <div className="crud-container">
      <div className="crud-header">
        <div className="crud-title">
          <h2>
            <span className="material-icons">people</span>
            Gestión de Usuarios
          </h2>
          <p>Administra los usuarios del sistema</p>
        </div>
        <button 
          className="btn btn-primary"
          onClick={() => setShowModal(true)}
          disabled={loading}
        >
          <span className="material-icons">add</span>
          Nuevo Usuario
        </button>
      </div>

      <div className="crud-controls">
        <div className="search-box">
          <span className="material-icons">search</span>
          <input
            type="text"
            placeholder="Buscar por username, nombre o email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="crud-stats">
          <span>Total: {filteredUsuarios.length} usuarios</span>
        </div>
      </div>

      {isLoadingData ? (
        <div className="loading-container">
          <div className="loading">Cargando usuarios...</div>
        </div>
      ) : (
        <>
          <div className="crud-table-container">
            <table className="crud-table">
              <thead>
                <tr>
                  <th>Username</th>
                  <th>Persona</th>
                  <th>Email</th>
                  <th>Tipo</th>
                  <th>Roles</th>
                  <th>Fecha Creación</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {currentUsuarios.length > 0 ? (
                  currentUsuarios.map((usuario) => (
                    <tr key={usuario.id_usuario}>
                      <td>
                        <div className="user-info">
                          <span className="material-icons">
                            {usuario.es_docente ? 'school' : 'person'}
                          </span>
                          <strong>{usuario.username}</strong>
                        </div>
                      </td>
                      <td>{getPersonaNombre(usuario)}</td>
                      <td>{usuario.persona?.email || '-'}</td>
                      <td>
                        <span className={`badge ${usuario.es_docente ? 'badge-success' : 'badge-info'}`}>
                          {usuario.es_docente ? 'Docente' : 'Administrativo'}
                        </span>
                      </td>
                      <td>
                        <div className="roles-list">
                          {usuario.roles && usuario.roles.length > 0 ? (
                            usuario.roles.map((rol, index) => (
                              <span key={index} className="badge badge-secondary">
                                {rol}
                              </span>
                            ))
                          ) : (
                            <span className="text-muted">Sin roles</span>
                          )}
                        </div>
                      </td>
                      <td>
                        {usuario.fecha_creacion 
                          ? new Date(usuario.fecha_creacion).toLocaleDateString()
                          : '-'
                        }
                      </td>
                      <td>
                        <div className="action-buttons">
                          <button
                            className="btn btn-sm btn-outline-primary"
                            onClick={() => handleEdit(usuario)}
                            title="Editar usuario"
                          >
                            <span className="material-icons">edit</span>
                          </button>
                          <button
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => openDeleteConfirm(usuario)}
                            title="Eliminar usuario"
                          >
                            <span className="material-icons">delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="text-center text-muted">
                      {searchTerm ? 'No se encontraron usuarios que coincidan con la búsqueda' : 'No hay usuarios registrados'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div className="pagination">
              <button
                className="btn btn-outline-primary"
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
                className="btn btn-outline-primary"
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
        title={editingUsuario ? 'Editar Usuario' : 'Nuevo Usuario'}
      >
        <form onSubmit={handleSubmit} className="form">
          <FormField
            label="Nombre de Usuario"
            name="username"
            value={form.values.username}
            onChange={form.handleChange}
            error={form.errors.username}
            required
            placeholder="Ej: juan.perez"
          />

          <FormField
            label={editingUsuario ? 'Nueva Contraseña (dejar vacío para mantener)' : 'Contraseña'}
            name="password"
            type="password"
            value={form.values.password}
            onChange={form.handleChange}
            error={form.errors.password}
            required={!editingUsuario}
            placeholder="Mínimo 6 caracteres"
          />

          <FormField
            label="Persona Asociada"
            name="id_persona"
            type="select"
            value={form.values.id_persona}
            onChange={form.handleChange}
            error={form.errors.id_persona}
            options={[
              { value: '', label: 'Seleccionar persona (opcional)' },
              ...personas.map(persona => ({
                value: persona.id_persona.toString(),
                label: `${persona.nombre} ${persona.apellido} ${persona.email ? `(${persona.email})` : ''}`
              }))
            ]}
          />

          <div className="form-group">
            <label className="checkbox-label">
              <input
                type="checkbox"
                name="es_docente"
                checked={form.values.es_docente}
                onChange={(e) => form.handleChange({
                  target: { name: 'es_docente', value: e.target.checked }
                } as any)}
              />
              <span className="checkmark"></span>
              Es Docente
            </label>
            <small className="form-help">
              Marcar si este usuario es un docente del sistema
            </small>
          </div>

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
              {loading ? 'Guardando...' : (editingUsuario ? 'Actualizar' : 'Crear')}
            </button>
          </div>
        </form>
      </Modal>

      {/* Confirmación de Eliminación */}
      <ConfirmDialog
        isOpen={showDeleteConfirm}
        onCancel={() => setShowDeleteConfirm(false)}
        onConfirm={handleDelete}
        title="Eliminar Usuario"
        message={
          usuarioToDelete
            ? `¿Estás seguro de que deseas eliminar el usuario "${usuarioToDelete.username}"? Esta acción no se puede deshacer.`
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

export default UsuariosCRUD;