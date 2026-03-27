import React, { useState, useEffect } from 'react';
import { useAppContext } from '../../context';
import { useApi } from '../../hooks/useApi';

interface Asignatura {
  id_docente_asignatura: number;
  id_asignatura: number;
  nombre_asignatura: string;
  id_grupo: number;
  codigo_grupo: string;
  nombre_grado: string;
  id_anio_lectivo: number;
  anio: number;
}

interface Periodo {
  id_periodo: number;
  nombre_periodo: string;
  estado: string;
  fecha_inicio: string;
  fecha_fin: string;
}

interface Estudiante {
  id_persona: number;
  nombre: string;
  apellido: string;
  foto?: string;
  calificacion_actual?: number;
  id_calificacion?: number;
  total_fallas?: number;
  total_fallas_justificadas?: number;
  disciplina?: number;
  conducta?: number;
}

interface FallaDetalle {
  id_falla: number;
  fecha_falla: string;
  es_justificada: boolean;
}

const NotasPanel: React.FC = () => {
  const { state } = useAppContext();
  const { get, post, put, delete: del } = useApi();
  const [asignaturas, setAsignaturas] = useState<Asignatura[]>([]);
  const [selectedAsignatura, setSelectedAsignatura] = useState<number | null>(null);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [selectedPeriodo, setSelectedPeriodo] = useState<number | null>(null);
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [loading, setLoading] = useState(false);
  const [notasLoading, setNotasLoading] = useState(false);
  const [selectedPeriodoEstado, setSelectedPeriodoEstado] = useState<string>('');
  const [anioLectivoActual, setAnioLectivoActual] = useState<any>(null);
  const [docenteCedula, setDocenteCedula] = useState('');
  const [searchingDocente, setSearchingDocente] = useState(false);
  const [docenteEncontrado, setDocenteEncontrado] = useState<any>(null);
  const [uploadingNotas, setUploadingNotas] = useState(false);
  const [uploadingFallas, setUploadingFallas] = useState(false);
  const [fallasModal, setFallasModal] = useState<{
    visible: boolean;
    estudiante: Estudiante | null;
    fallas: FallaDetalle[];
    loading: boolean;
    submitting: boolean;
    error: string;
  }>({
    visible: false,
    estudiante: null,
    fallas: [],
    loading: false,
    submitting: false,
    error: ''
  });
  const [fallasForm, setFallasForm] = useState<{
    fecha: string;
    esJustificada: boolean;
  }>({
    fecha: '',
    esJustificada: false
  });
  const adminMode = !state.user.es_docente;

  useEffect(() => {
    const inicializar = async () => {
      if (state.user.id && !adminMode) {
        await loadAsignaturasDelDocente();
      }
    };
    inicializar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.user.id, adminMode]);

  useEffect(() => {
    if (selectedAsignatura && anioLectivoActual) {
      loadPeriodos();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAsignatura, anioLectivoActual]);

  useEffect(() => {
    if (selectedAsignatura && selectedPeriodo) {
      loadEstudiantes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAsignatura, selectedPeriodo]);

  const loadAsignaturasDelDocente = async () => {
    setLoading(true);
    try {
      // Usar el endpoint /notas/dashboard que el docente SÍ puede acceder (requiere permiso /nota ver)
      const data = await get(`/notas/dashboard?id_usuario=${state.user.id}`);
      
      // El endpoint retorna asignaturas en el formato DocenteClaseSchema
      const asignaturasData = data?.asignaturas || [];
      
      if (asignaturasData.length === 0) {
        setAsignaturas([]);
        return;
      }

      // Convertir a formato compatible
      const asignaturasFormateadas = asignaturasData.map((asig: any) => ({
        id_docente_asignatura: asig.id_docente_asignatura,
        id_asignatura: asig.id_asignatura,
        nombre_asignatura: asig.nombre_asignatura || 'Sin nombre',
        id_grupo: asig.id_grupo,
        codigo_grupo: asig.codigo_grupo || 'Sin grupo',
        nombre_grado: asig.nombre_grado || 'Sin grado',
        id_anio_lectivo: asig.id_anio_lectivo,
        anio: asig.anio
      }));

      setAsignaturas(asignaturasFormateadas);
      
      // Detectar el año lectivo desde las asignaturas (tomar el más común o el primero)
      if (asignaturasFormateadas.length > 0) {
        const anioDeAsignaturas = asignaturasFormateadas[0];
        if (anioDeAsignaturas.id_anio_lectivo) {
          setAnioLectivoActual({
            id_anio_lectivo: anioDeAsignaturas.id_anio_lectivo,
            anio: anioDeAsignaturas.anio,
            estado: 'activo' // Asumimos activo si tiene asignaciones
          });
        }
      }
      
      // Si hay solo una asignación, seleccionarla automáticamente
      if (asignaturasFormateadas.length === 1) {
        setSelectedAsignatura(asignaturasFormateadas[0].id_docente_asignatura);
      }
    } catch (error) {
      console.error('Error cargando asignaturas del docente:', error);
      setAsignaturas([]);
    } finally {
      setLoading(false);
    }
  };

  const loadAsignaturas = async (idUsuario: number) => {
    // Mantener compatibilidad con el modo admin
    setLoading(true);
    try {
      const data = await get(`/notas/dashboard?id_usuario=${idUsuario}`);
      setAsignaturas(data?.asignaturas || []);
    } catch (error) {
      console.error('Error cargando asignaturas:', error);
      // Si falla el endpoint antiguo, intentar con el nuevo método
      await loadAsignaturasDelDocente();
    } finally {
      setLoading(false);
    }
  };

  const loadAsignaturasSinUsuario = async () => {
    setLoading(true);
    try {
      // Buscar todas las asignaturas del año lectivo actual
      if (!anioLectivoActual) {
        await loadAnioLectivoActual();
        return;
      }

      // Buscar asignaturas por persona (necesita crear relación persona-docente-asignatura)
      // Por ahora, buscamos todas las asignaturas del año y el admin las asigna manualmente
      const todasAsignaturas = await get(`/docente-asignatura?anio_lectivo_id=${anioLectivoActual.id_anio_lectivo}`);

      // Convertir a formato compatible
      const asignaturasFormateadas = (todasAsignaturas || []).map((asig: any) => ({
        id_docente_asignatura: asig.id_docente_asignatura,
        id_asignatura: asig.id_asignatura,
        nombre_asignatura: asig.asignatura_nombre,
        id_grupo: asig.id_grupo,
        codigo_grupo: asig.grupo_nombre,
        nombre_grado: asig.grado_nombre,
        id_anio_lectivo: asig.id_anio_lectivo,
        anio: asig.anio_lectivo
      }));

      setAsignaturas(asignaturasFormateadas);
      alert(`Se encontraron ${asignaturasFormateadas.length} asignaturas del año lectivo actual. El administrador debe asignar las asignaturas al docente.`);
    } catch (error) {
      console.error('Error cargando asignaturas sin usuario:', error);
    } finally {
      setLoading(false);
    }
  };

  const buscarDocentePorCedula = async () => {
    if (!docenteCedula.trim()) {
      alert('Por favor ingrese la cédula del docente');
      return;
    }

    setSearchingDocente(true);
    try {
      const personas = await get(`/persona?numero_identificacion=${docenteCedula}`);
      const docente = (personas || []).find((p: any) => !p.fecha_eliminacion);

      if (!docente) {
        alert('Docente no encontrado');
        setDocenteEncontrado(null);
        return;
      }

      const usuarios = await get(`/usuarios?id_persona=${docente.id_persona}`);
      const usuario = (usuarios || []).find((u: any) => !u.fecha_eliminacion);

      if (!usuario) {
        // Si no tiene usuario, buscar asignaturas por persona en el año lectivo actual
        setDocenteEncontrado({ ...docente, id_usuario: null });
        await loadAsignaturasSinUsuario();
      } else {
        setDocenteEncontrado({ ...docente, id_usuario: usuario.id_usuario });
        await loadAsignaturas(usuario.id_usuario);
      }
    } catch (error) {
      console.error('Error buscando docente:', error);
      alert('Error al buscar docente');
    } finally {
      setSearchingDocente(false);
    }
  };

  const loadPeriodos = async () => {
    if (!selectedAsignatura || !anioLectivoActual) return;

    try {
      // Usar el endpoint /notas/periodos que el docente SÍ puede acceder (requiere permiso /nota ver)
      const periodosData = await get(`/notas/periodos?anio_lectivo_id=${anioLectivoActual.id_anio_lectivo}`);
      
      // Convertir a formato compatible
      const periodosFormateados = (Array.isArray(periodosData) ? periodosData : []).map((p: any) => ({
        id_periodo: p.id_periodo,
        id_anio_lectivo: p.id_anio_lectivo,
        nombre_periodo: p.nombre_periodo,
        fecha_inicio: p.fecha_inicio,
        fecha_fin: p.fecha_fin,
        estado: p.estado
      }));
      
      setPeriodos(periodosFormateados);
    } catch (error) {
      console.error('Error cargando períodos:', error);
      // Fallback: intentar con el endpoint estándar (por si acaso)
      try {
        const allPeriodos = await get(`/periodos?anio_lectivo_id=${anioLectivoActual.id_anio_lectivo}`);
        const periodosFiltrados = (Array.isArray(allPeriodos) ? allPeriodos : []).filter(
          (p: any) => !p.fecha_eliminacion
        );
        setPeriodos(periodosFiltrados);
      } catch (error2) {
        console.error('Error con endpoint de respaldo:', error2);
        setPeriodos([]);
      }
    }
  };

  const loadEstudiantes = async () => {
    if (!selectedAsignatura || !selectedPeriodo) return;

    setNotasLoading(true);
    try {
      // Usar el mismo endpoint que ReporteNotasPanel para mantener consistencia
      const data = await get(`/docente-asignatura/clase/${selectedAsignatura}/periodo/${selectedPeriodo}`);
      const estudiantesData = data?.estudiantes || data || [];
      setEstudiantes(estudiantesData);
    } catch (error) {
      console.error('Error cargando estudiantes:', error);
      // Fallback al endpoint anterior si el nuevo falla
      try {
        const data = await get(`/notas/clase/${selectedAsignatura}/periodo/${selectedPeriodo}`);
        const estudiantesData = data?.estudiantes || data || [];
        setEstudiantes(estudiantesData);
      } catch (fallbackError) {
        console.error('Error con endpoint de respaldo:', fallbackError);
        setEstudiantes([]);
      }
    } finally {
      setNotasLoading(false);
    }
  };

  const toISODate = (date: Date | string): string => {
    const d = typeof date === 'string' ? new Date(date) : date;
    if (Number.isNaN(d.getTime())) return '';
    return d.toISOString().split('T')[0];
  };

  const clampFechaPeriodo = (fecha: string, periodo: Periodo | undefined): string | null => {
    if (!fecha || !periodo) return null;
    const fechaObj = new Date(fecha);
    const inicio = new Date(periodo.fecha_inicio);
    const fin = new Date(periodo.fecha_fin);
    if (fechaObj < inicio) return toISODate(inicio);
    if (fechaObj > fin) return toISODate(fin);
    return fecha;
  };

  const handleNotaChange = async (estudianteId: number, nota: number) => {
    if (!selectedAsignatura || !selectedPeriodo || !anioLectivoActual) return;
    if (nota < 0 || nota > 5) {
      alert('La nota debe estar entre 0 y 5');
      return;
    }

    const estudiante = estudiantes.find((e) => e.id_persona === estudianteId);
    if (!estudiante) return;

    try {
      const notaData = {
        id_persona: estudianteId,
        id_asignatura: asignaturas.find((a) => a.id_docente_asignatura === selectedAsignatura)?.id_asignatura,
        id_periodo: selectedPeriodo,
        id_anio_lectivo: anioLectivoActual.id_anio_lectivo,
        id_usuario: state.user.id,
        calificacion_numerica: nota
      };

      if (estudiante.id_calificacion) {
        await put(`/notas/calificacion/${estudiante.id_calificacion}`, { 
          calificacion_numerica: nota,
          disciplina: estudiante.disciplina,
          conducta: estudiante.conducta
        });
      } else {
        await post('/notas/calificacion', {
          ...notaData,
          disciplina: estudiante.disciplina,
          conducta: estudiante.conducta
        });
      }

      loadEstudiantes();
    } catch (error) {
      console.error('Error guardando nota:', error);
      alert('Error al guardar nota');
    }
  };

  const handleDisciplinaChange = async (estudianteId: number, disciplina: number) => {
    if (!selectedAsignatura || !selectedPeriodo || !anioLectivoActual) return;
    if (disciplina < 0 || disciplina > 5) {
      alert('La nota de disciplina debe estar entre 0 y 5');
      return;
    }

    const estudiante = estudiantes.find((e) => e.id_persona === estudianteId);
    if (!estudiante) return;

    try {
      // Actualizar estado local primero
      setEstudiantes(prev => prev.map(e => 
        e.id_persona === estudianteId ? { ...e, disciplina } : e
      ));

      // Si existe calificación, actualizar en el backend
      if (estudiante.id_calificacion) {
        await put(`/notas/calificacion/${estudiante.id_calificacion}`, { 
          disciplina: disciplina || null 
        });
      }
    } catch (error) {
      console.error('Error guardando disciplina:', error);
      // Revertir cambio en caso de error
      setEstudiantes(prev => prev.map(e => 
        e.id_persona === estudianteId ? { ...e, disciplina: estudiante.disciplina } : e
      ));
      alert('Error al guardar disciplina. Nota: Si los campos aún no están en la base de datos, esto es normal.');
    }
  };

  const handleConductaChange = async (estudianteId: number, conducta: number) => {
    if (!selectedAsignatura || !selectedPeriodo || !anioLectivoActual) return;
    if (conducta < 0 || conducta > 5) {
      alert('La nota de conducta debe estar entre 0 y 5');
      return;
    }

    const estudiante = estudiantes.find((e) => e.id_persona === estudianteId);
    if (!estudiante) return;

    try {
      // Actualizar estado local primero
      setEstudiantes(prev => prev.map(e => 
        e.id_persona === estudianteId ? { ...e, conducta } : e
      ));

      // Si existe calificación, actualizar en el backend
      if (estudiante.id_calificacion) {
        await put(`/notas/calificacion/${estudiante.id_calificacion}`, { 
          conducta: conducta || null 
        });
      }
    } catch (error) {
      console.error('Error guardando conducta:', error);
      // Revertir cambio en caso de error
      setEstudiantes(prev => prev.map(e => 
        e.id_persona === estudianteId ? { ...e, conducta: estudiante.conducta } : e
      ));
      alert('Error al guardar conducta. Nota: Si los campos aún no están en la base de datos, esto es normal.');
    }
  };

  const cargarFallasEstudiante = async (estudiante: Estudiante) => {
    if (!selectedAsignatura || !periodoSeleccionado) return;

    setFallasModal(prev => ({ ...prev, loading: true, error: '' }));
    try {
      const params = new URLSearchParams();
      params.set('persona_id', String(estudiante.id_persona));
      params.set('asignatura_id', String(asignaturaSeleccionada?.id_asignatura || ''));
      
      const fechaDesde = toISODate(new Date(periodoSeleccionado.fecha_inicio));
      const fechaHasta = toISODate(new Date(periodoSeleccionado.fecha_fin));
      if (fechaDesde) params.set('fecha_desde', fechaDesde);
      if (fechaHasta) params.set('fecha_hasta', fechaHasta);

      const respuesta = await get(`/fallas?${params.toString()}`);
      const fallasListado: FallaDetalle[] = (respuesta || [])
        .map((falla: any) => ({
          id_falla: falla.id_falla,
          fecha_falla: toISODate(falla.fecha_falla) || fechaDesde || '',
          es_justificada: Boolean(falla.es_justificada),
        }))
        .sort((a, b) => (a.fecha_falla > b.fecha_falla ? 1 : a.fecha_falla < b.fecha_falla ? -1 : 0));

      setFallasModal(prev => ({
        ...prev,
        fallas: fallasListado,
        loading: false,
        error: '',
      }));

      // Actualizar contadores en el estudiante
      const justificadas = fallasListado.filter(f => f.es_justificada).length;
      setEstudiantes(prev => prev.map(e => 
        e.id_persona === estudiante.id_persona 
          ? { ...e, total_fallas: fallasListado.length, total_fallas_justificadas: justificadas }
          : e
      ));
    } catch (error: any) {
      console.error('Error cargando fallas', error);
      setFallasModal(prev => ({
        ...prev,
        loading: false,
        error: error?.message || 'No se pudieron cargar las fallas.',
      }));
    }
  };

  const handleOpenFallasModal = (estudiante: Estudiante) => {
    if (!asignaturaSeleccionada || !periodoSeleccionado) {
      alert('Selecciona una asignatura y período antes de gestionar fallas.');
      return;
    }

    const fechaBase = clampFechaPeriodo(toISODate(new Date()), periodoSeleccionado)
      || clampFechaPeriodo(toISODate(periodoSeleccionado.fecha_inicio), periodoSeleccionado)
      || '';

    setFallasForm({
      fecha: fechaBase,
      esJustificada: false,
    });

    setFallasModal({
      visible: true,
      estudiante,
      fallas: [],
      loading: true,
      submitting: false,
      error: '',
    });

    cargarFallasEstudiante(estudiante);
  };

  const handleCloseFallasModal = () => {
    setFallasModal({
      visible: false,
      estudiante: null,
      fallas: [],
      loading: false,
      submitting: false,
      error: '',
    });
  };

  const handleRegistrarFalla = async () => {
    if (!fallasModal.estudiante || !asignaturaSeleccionada || !periodoSeleccionado) {
      return;
    }

    if (!fallasModal.estudiante.id_calificacion) {
      setFallasModal((prev) => ({
        ...prev,
        error: 'Guarda una nota para este estudiante antes de registrar fallas.',
      }));
      return;
    }

    const fechaNormalizada = clampFechaPeriodo(
      fallasForm.fecha || toISODate(new Date()),
      periodoSeleccionado
    );

    if (!fechaNormalizada) {
      setFallasModal((prev) => ({ ...prev, error: 'Selecciona una fecha válida dentro del período.' }));
      return;
    }

    const payload = {
      id_calificacion: fallasModal.estudiante.id_calificacion,
      id_persona: fallasModal.estudiante.id_persona,
      id_asignatura: asignaturaSeleccionada.id_asignatura,
      fecha_falla: fechaNormalizada,
      es_justificada: fallasForm.esJustificada,
    };

    setFallasModal((prev) => ({ ...prev, submitting: true, error: '' }));
    try {
      await post('/fallas', payload);
      setFallasForm((prev) => ({ ...prev, fecha: fechaNormalizada }));
      await cargarFallasEstudiante(fallasModal.estudiante!);
    } catch (error: any) {
      console.error('Error registrando falla', error);
      setFallasModal((prev) => ({
        ...prev,
        error: error?.message || 'No se pudo registrar la falla.',
      }));
    } finally {
      setFallasModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleEliminarFalla = async (idFalla: number) => {
    if (!fallasModal.estudiante || !asignaturaSeleccionada || !periodoSeleccionado) {
      return;
    }

    if (!window.confirm('¿Eliminar esta falla?')) {
      return;
    }

    setFallasModal((prev) => ({ ...prev, submitting: true, error: '' }));
    try {
      await del(`/fallas/${idFalla}`);
      await cargarFallasEstudiante(fallasModal.estudiante!);
    } catch (error: any) {
      console.error('Error eliminando falla', error);
      setFallasModal((prev) => ({
        ...prev,
        error: error?.message || 'No se pudo eliminar la falla.',
      }));
    } finally {
      setFallasModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const exportarNotas = async () => {
    if (!selectedAsignatura || !selectedPeriodo) {
      alert('Seleccione una asignatura y un período');
      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/notas/exportar-plantilla/${selectedAsignatura}/periodo/${selectedPeriodo}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          }
        }
      );

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Notas_${selectedAsignatura}_${selectedPeriodo}.xlsx`;
      a.click();
    } catch (error) {
      console.error('Error exportando notas:', error);
      alert('Error al exportar notas');
    }
  };

  const exportarFallas = async () => {
    if (!selectedAsignatura) {
      alert('Seleccione una asignatura');
      return;
    }

    const asignaturaData = asignaturas.find((a) => a.id_docente_asignatura === selectedAsignatura);
    if (!asignaturaData) return;

    const mes = new Date().getMonth() + 1;
    const anio = new Date().getFullYear();

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/notas/exportar-asistencia/${selectedAsignatura}/mes/${mes}/anio/${anio}`,
        {
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          }
        }
      );

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Asistencia_${asignaturaData.nombre_asignatura}_${mes}_${anio}.xlsx`;
      a.click();
    } catch (error) {
      console.error('Error exportando fallas:', error);
      alert('Error al exportar fallas');
    }
  };

  const importarNotas = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedAsignatura || !selectedPeriodo) {
      alert('Seleccione archivo, asignatura y período');
      return;
    }

    setUploadingNotas(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('id_docente_asignatura', selectedAsignatura.toString());
    formData.append('id_periodo', selectedPeriodo.toString());

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/notas/importar-notas?id_docente_asignatura=${selectedAsignatura}&id_periodo=${selectedPeriodo}`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          },
          body: formData
        }
      );

      if (response.ok) {
        alert('Notas importadas correctamente');
        loadEstudiantes();
      } else {
        alert('Error al importar notas');
      }
    } catch (error) {
      console.error('Error importando notas:', error);
      alert('Error al importar notas');
    } finally {
      setUploadingNotas(false);
      if (event.target) event.target.value = '';
    }
  };

  const importarFallas = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file || !selectedAsignatura) {
      alert('Seleccione archivo y asignatura');
      return;
    }

    setUploadingFallas(true);
    const formData = new FormData();
    formData.append('file', file);

    const mes = new Date().getMonth() + 1;
    const anio = new Date().getFullYear();

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/notas/importar-asistencia?id_docente_asignatura=${selectedAsignatura}&mes=${mes}&anio=${anio}`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${localStorage.getItem('access_token')}`
          },
          body: formData
        }
      );

      if (response.ok) {
        alert('Fallas importadas correctamente');
        loadEstudiantes();
      } else {
        alert('Error al importar fallas');
      }
    } catch (error) {
      console.error('Error importando fallas:', error);
      alert('Error al importar fallas');
    } finally {
      setUploadingFallas(false);
      if (event.target) event.target.value = '';
    }
  };

  const asignaturaSeleccionada = asignaturas.find((a) => a.id_docente_asignatura === selectedAsignatura);
  const periodoSeleccionado = periodos.find((p) => p.id_periodo === selectedPeriodo);

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '30px' }}>
        <h2 style={{ marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <span className="material-icons">grade</span>
          Gestión de Notas y Fallas
        </h2>

        {/* Información del contexto actual */}
        {anioLectivoActual && (
          <div style={{
            background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
            color: 'white',
            padding: '15px',
            borderRadius: '10px',
            marginBottom: '20px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '15px', flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <span className="material-icons">calendar_today</span>
                <strong>Año Lectivo:</strong> {anioLectivoActual.anio}
              </div>
              {asignaturaSeleccionada && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span className="material-icons">book</span>
                    <strong>Asignatura:</strong> {asignaturaSeleccionada.nombre_asignatura}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span className="material-icons">school</span>
                    <strong>Grado:</strong> {asignaturaSeleccionada.nombre_grado}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <span className="material-icons">groups</span>
                    <strong>Grupo:</strong> {asignaturaSeleccionada.codigo_grupo}
                  </div>
                </>
              )}
              {periodoSeleccionado && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <span className="material-icons">event</span>
                  <strong>Período:</strong> {periodoSeleccionado.nombre_periodo}
                  <span style={{
                    background: periodoSeleccionado.estado === 'activo' ? '#4caf50' : '#ff9800',
                    padding: '2px 8px',
                    borderRadius: '12px',
                    fontSize: '12px',
                    marginLeft: '5px'
                  }}>
                    {periodoSeleccionado.estado}
                  </span>
                </div>
              )}
            </div>

            {periodoSeleccionado && (
              <div style={{ marginTop: '10px', fontSize: '14px', opacity: '0.9' }}>
                <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>date_range</span>
                {' '}Período: {new Date(periodoSeleccionado.fecha_inicio).toLocaleDateString()} - {new Date(periodoSeleccionado.fecha_fin).toLocaleDateString()}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modo Admin - Buscar docente por cédula */}
      {(!state.user.es_docente || adminMode) && (
        <div style={{ marginBottom: '20px', padding: '15px', background: '#f5f5f5', borderRadius: '8px' }}>
          <h3 style={{ marginBottom: '10px' }}>Modo Administrador - Buscar Docente</h3>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <input
              type="text"
              placeholder="Cédula del docente"
              value={docenteCedula}
              onChange={(e) => setDocenteCedula(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && buscarDocentePorCedula()}
              style={{ padding: '8px', flex: 1, maxWidth: '300px' }}
            />
            <button
              className="btn btn-primary"
              onClick={buscarDocentePorCedula}
              disabled={searchingDocente || !docenteCedula.trim()}
            >
              {searchingDocente ? 'Buscando...' : 'Buscar Docente'}
            </button>
          </div>
          {docenteEncontrado && (
            <div style={{ marginTop: '10px', padding: '10px', background: '#e3f2fd', borderRadius: '4px' }}>
              <strong>Docente encontrado:</strong> {docenteEncontrado.nombre} {docenteEncontrado.apellido}
              {docenteEncontrado.id_usuario ? (
                <p>Usuario: {docenteEncontrado.id_usuario}</p>
              ) : (
                <p style={{ color: '#ff9800' }}>⚠️ No tiene usuario. Mostrando asignaturas del año lectivo actual.</p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Panel de Selección */}
      <div style={{
        background: '#f8f9fa',
        padding: '20px',
        borderRadius: '10px',
        marginBottom: '20px',
        border: '1px solid #e9ecef'
      }}>
        <h3 style={{ marginBottom: '15px', color: '#495057' }}>
          <span className="material-icons" style={{ verticalAlign: 'middle', marginRight: '8px' }}>tune</span>
          Configuración de Clase
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px' }}>
          {/* Selector de Asignatura */}
          <div>
            <label style={{
              display: 'block',
              marginBottom: '8px',
              fontWeight: 'bold',
              color: '#495057',
              fontSize: '14px'
            }}>
              <span className="material-icons" style={{ fontSize: '18px', verticalAlign: 'middle', marginRight: '5px' }}>book</span>
              Asignatura *
            </label>
            <select
              value={selectedAsignatura || ''}
              onChange={(e) => {
                setSelectedAsignatura(parseInt(e.target.value) || null);
                setSelectedPeriodo(null);
                setEstudiantes([]);
              }}
              style={{
                padding: '12px',
                width: '100%',
                border: '2px solid #dee2e6',
                borderRadius: '8px',
                fontSize: '14px',
                background: 'white'
              }}
            >
              <option value="">Seleccione una asignatura</option>
              {asignaturas.map((asig) => (
                <option key={asig.id_docente_asignatura} value={asig.id_docente_asignatura}>
                  {asig.nombre_asignatura} {asig.codigo_grupo ? `- ${asig.codigo_grupo}` : ''} {asig.nombre_grado ? `(${asig.nombre_grado})` : ''}
                </option>
              ))}
            </select>
            {loading && (
              <div style={{ marginTop: '8px', color: '#6c757d', fontSize: '13px' }}>
                <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>hourglass_empty</span>
                {' '}Cargando asignaturas...
              </div>
            )}
            {asignaturas.length === 0 && !loading && !adminMode && (
              <div style={{ marginTop: '8px', color: '#856404', fontSize: '13px', padding: '10px', background: '#fff3cd', borderRadius: '6px' }}>
                <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>info</span>
                {' '}No tienes asignaturas asignadas para el año lectivo actual. Contacta al administrador.
              </div>
            )}
            {asignaturas.length === 0 && !loading && adminMode && (
              <div style={{ marginTop: '8px', color: '#6c757d', fontSize: '13px' }}>
                <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>info</span>
                {' '}No hay asignaturas asignadas para este año lectivo
              </div>
            )}
          </div>

          {/* Selector de Período */}
          {selectedAsignatura && (
            <div>
              <label style={{
                display: 'block',
                marginBottom: '8px',
                fontWeight: 'bold',
                color: '#495057',
                fontSize: '14px'
              }}>
                <span className="material-icons" style={{ fontSize: '18px', verticalAlign: 'middle', marginRight: '5px' }}>event</span>
                Período Académico *
              </label>
              <select
                value={selectedPeriodo || ''}
                onChange={(e) => {
                  const periodoId = parseInt(e.target.value) || null;
                  setSelectedPeriodo(periodoId);
                  const periodo = periodos.find((p) => p.id_periodo === periodoId);
                  setSelectedPeriodoEstado(periodo?.estado || '');
                  setEstudiantes([]);
                }}
                style={{
                  padding: '12px',
                  width: '100%',
                  border: '2px solid #dee2e6',
                  borderRadius: '8px',
                  fontSize: '14px',
                  background: 'white'
                }}
              >
                <option value="">Seleccione un período</option>
                {periodos.map((per) => (
                  <option key={per.id_periodo} value={per.id_periodo}>
                    {per.nombre_periodo} - {per.estado.toUpperCase()}
                    {per.fecha_inicio && per.fecha_fin && (
                      ` (${new Date(per.fecha_inicio).toLocaleDateString()} - ${new Date(per.fecha_fin).toLocaleDateString()})`
                    )}
                  </option>
                ))}
              </select>
              {selectedPeriodo && selectedPeriodoEstado !== 'activo' && (
                <div style={{
                  marginTop: '8px',
                  padding: '10px',
                  background: '#fff3cd',
                  color: '#856404',
                  borderRadius: '6px',
                  border: '1px solid #ffeaa7',
                  fontSize: '13px'
                }}>
                  <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>warning</span>
                  {' '}El período no está activo. Solo se permite consulta, no edición de notas.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Resumen de selección */}
        {selectedAsignatura && selectedPeriodo && (
          <div style={{
            marginTop: '15px',
            padding: '12px',
            background: '#d1ecf1',
            borderRadius: '6px',
            border: '1px solid #bee5eb'
          }}>
            <div style={{ fontSize: '14px', color: '#0c5460' }}>
              <strong>Clase seleccionada:</strong> {asignaturaSeleccionada?.nombre_asignatura} |
              <strong> Grado:</strong> {asignaturaSeleccionada?.nombre_grado} |
              <strong> Grupo:</strong> {asignaturaSeleccionada?.codigo_grupo} |
              <strong> Período:</strong> {periodoSeleccionado?.nombre_periodo}
            </div>
          </div>
        )}
      </div>

      {/* Panel de Herramientas */}
      {selectedAsignatura && (
        <div style={{
          background: '#ffffff',
          padding: '20px',
          borderRadius: '10px',
          marginBottom: '20px',
          border: '1px solid #e9ecef',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }}>
          <h3 style={{ marginBottom: '15px', color: '#495057' }}>
            <span className="material-icons" style={{ verticalAlign: 'middle', marginRight: '8px' }}>build</span>
            Herramientas de Gestión
          </h3>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
            {/* Sección Notas */}
            <div style={{ padding: '15px', background: '#f8f9fa', borderRadius: '8px' }}>
              <h4 style={{ marginBottom: '10px', color: '#495057', fontSize: '16px' }}>
                <span className="material-icons" style={{ fontSize: '18px', verticalAlign: 'middle', marginRight: '5px' }}>grade</span>
                Calificaciones
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  className="btn btn-success"
                  onClick={exportarNotas}
                  disabled={!selectedPeriodo}
                  style={{ fontSize: '14px', padding: '8px 12px' }}
                >
                  <span className="material-icons" style={{ fontSize: '16px' }}>download</span> Exportar Plantilla
                </button>
                <label className="btn btn-primary" style={{ cursor: 'pointer', fontSize: '14px', padding: '8px 12px' }}>
                  <span className="material-icons" style={{ fontSize: '16px' }}>upload</span>
                  {uploadingNotas ? 'Subiendo...' : 'Importar Notas'}
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={importarNotas}
                    disabled={uploadingNotas || !selectedPeriodo || selectedPeriodoEstado !== 'activo'}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>

            {/* Sección Fallas */}
            <div style={{ padding: '15px', background: '#f8f9fa', borderRadius: '8px' }}>
              <h4 style={{ marginBottom: '10px', color: '#495057', fontSize: '16px' }}>
                <span className="material-icons" style={{ fontSize: '18px', verticalAlign: 'middle', marginRight: '5px' }}>how_to_reg</span>
                Asistencia
              </h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  className="btn btn-success"
                  onClick={exportarFallas}
                  style={{ fontSize: '14px', padding: '8px 12px' }}
                >
                  <span className="material-icons" style={{ fontSize: '16px' }}>download</span> Exportar Plantilla
                </button>
                <label className="btn btn-primary" style={{ cursor: 'pointer', fontSize: '14px', padding: '8px 12px' }}>
                  <span className="material-icons" style={{ fontSize: '16px' }}>upload</span>
                  {uploadingFallas ? 'Subiendo...' : 'Importar Fallas'}
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={importarFallas}
                    disabled={uploadingFallas || selectedPeriodoEstado !== 'activo'}
                    style={{ display: 'none' }}
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Información de ayuda */}
          <div style={{
            marginTop: '15px',
            padding: '10px',
            background: '#e7f3ff',
            borderRadius: '6px',
            fontSize: '13px',
            color: '#004085'
          }}>
            <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>info</span>
            {' '}<strong>Instrucciones:</strong> Primero exporta la plantilla, complétala con los datos y luego impórtala.
            Solo se pueden importar datos en períodos activos.
          </div>
        </div>
      )}

      {/* Tabla de Estudiantes con Notas y Fallas */}
      {selectedAsignatura && selectedPeriodo && (
        <div style={{ marginTop: '20px' }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '10px',
            border: '1px solid #e9ecef',
            overflow: 'hidden',
            boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
          }}>
            <div style={{
              background: 'linear-gradient(135deg, #28a745 0%, #20c997 100%)',
              color: 'white',
              padding: '15px'
            }}>
              <h3 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="material-icons">people</span>
                Lista de Estudiantes
              </h3>
              <div style={{ fontSize: '14px', marginTop: '5px', opacity: '0.9' }}>
                {asignaturaSeleccionada?.nombre_asignatura} • {asignaturaSeleccionada?.nombre_grado} •
                Grupo {asignaturaSeleccionada?.codigo_grupo} • {periodoSeleccionado?.nombre_periodo}
                {estudiantes.length > 0 && ` • ${estudiantes.length} estudiantes`}
              </div>
            </div>

            {notasLoading ? (
              <div style={{ padding: '40px', textAlign: 'center' }}>
                <span className="material-icons" style={{ fontSize: '48px', color: '#6c757d' }}>hourglass_empty</span>
                <p>Cargando estudiantes...</p>
              </div>
            ) : estudiantes.length === 0 ? (
              <div style={{ padding: '40px', textAlign: 'center' }}>
                <span className="material-icons" style={{ fontSize: '48px', color: '#6c757d' }}>school</span>
                <p>No hay estudiantes matriculados en este grupo para el período seleccionado.</p>
              </div>
            ) : (
              <div style={{ padding: '20px' }}>
                {selectedPeriodoEstado !== 'activo' && (
                  <div style={{
                    marginBottom: '15px',
                    padding: '12px',
                    background: '#fff3cd',
                    borderRadius: '6px',
                    border: '1px solid #ffeaa7',
                    color: '#856404'
                  }}>
                    <span className="material-icons" style={{ verticalAlign: 'middle' }}>visibility</span>
                    {' '}Modo solo lectura - El período no está activo
                  </div>
                )}

                <div className="crud-table-container">
                  <table className="crud-table">
                    <thead>
                      <tr>
                        <th style={{ width: '50px' }}>#</th>
                        <th style={{ minWidth: '200px' }}>Estudiante</th>
                        <th style={{ width: '120px' }}>
                          <div style={{ textAlign: 'center' }}>
                            <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>grade</span>
                            <br />Calificación
                            <small style={{ display: 'block', fontSize: '11px', opacity: '0.7' }}>(0.0 - 5.0)</small>
                          </div>
                        </th>
                        <th style={{ width: '100px' }}>
                          <div style={{ textAlign: 'center' }}>
                            <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>event_busy</span>
                            <br />Total Fallas
                          </div>
                        </th>
                        <th style={{ width: '100px' }}>
                          <div style={{ textAlign: 'center' }}>
                            <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>check_circle</span>
                            <br />Justificadas
                          </div>
                        </th>
                        <th style={{ width: '100px' }}>
                          <div style={{ textAlign: 'center' }}>
                            <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>cancel</span>
                            <br />Injustificadas
                          </div>
                        </th>
                        <th style={{ width: '120px' }}>
                          <div style={{ textAlign: 'center' }}>
                            <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>security</span>
                            <br />Disciplina
                            <small style={{ display: 'block', fontSize: '11px', opacity: '0.7' }}>(0.0 - 5.0)</small>
                          </div>
                        </th>
                        <th style={{ width: '120px' }}>
                          <div style={{ textAlign: 'center' }}>
                            <span className="material-icons" style={{ fontSize: '16px', verticalAlign: 'middle' }}>emoji_events</span>
                            <br />Conducta
                            <small style={{ display: 'block', fontSize: '11px', opacity: '0.7' }}>(0.0 - 5.0)</small>
                          </div>
                        </th>
                        <th style={{ width: '120px' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {estudiantes.map((est, index) => {
                        const injustificadas = (est.total_fallas || 0) - (est.total_fallas_justificadas || 0);
                        const nota = est.calificacion_actual || 0;

                        return (
                          <tr key={est.id_persona}>
                            <td style={{ textAlign: 'center', fontWeight: 'bold' }}>{index + 1}</td>
                            <td>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                {est.foto ? (
                                  <img
                                    src={est.foto}
                                    alt={`${est.nombre} ${est.apellido}`}
                                    style={{
                                      width: '35px',
                                      height: '35px',
                                      borderRadius: '50%',
                                      objectFit: 'cover',
                                      border: '2px solid #e9ecef'
                                    }}
                                  />
                                ) : (
                                  <div style={{
                                    width: '35px',
                                    height: '35px',
                                    borderRadius: '50%',
                                    background: '#6c757d',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'white',
                                    fontSize: '14px'
                                  }}>
                                    {est.nombre.charAt(0)}{est.apellido.charAt(0)}
                                  </div>
                                )}
                                <div>
                                  <div style={{ fontWeight: '500' }}>{est.nombre} {est.apellido}</div>
                                  <small style={{ color: '#6c757d' }}>ID: {est.id_persona}</small>
                                </div>
                              </div>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="5"
                                value={nota || ''}
                                onChange={(e) => {
                                  const nuevaNota = parseFloat(e.target.value) || 0;
                                  handleNotaChange(est.id_persona, nuevaNota);
                                }}
                                disabled={selectedPeriodoEstado !== 'activo'}
                                style={{
                                  width: '80px',
                                  padding: '8px',
                                  textAlign: 'center',
                                  border: '2px solid #dee2e6',
                                  borderRadius: '6px',
                                  background: nota >= 3 ? '#d4edda' : nota > 0 ? '#f8d7da' : 'white',
                                  color: nota >= 3 ? '#155724' : nota > 0 ? '#721c24' : '#495057'
                                }}
                              />
                              {nota > 0 && (
                                <div style={{
                                  fontSize: '11px',
                                  marginTop: '2px',
                                  color: nota >= 3 ? '#28a745' : '#dc3545'
                                }}>
                                  {nota >= 3 ? 'Aprobado' : 'Reprobado'}
                                </div>
                              )}
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{
                                background: (est.total_fallas || 0) > 0 ? '#fff3cd' : '#d4edda',
                                color: (est.total_fallas || 0) > 0 ? '#856404' : '#155724',
                                padding: '4px 8px',
                                borderRadius: '12px',
                                fontSize: '13px',
                                fontWeight: 'bold'
                              }}>
                                {est.total_fallas || 0}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{
                                background: '#d1ecf1',
                                color: '#0c5460',
                                padding: '4px 8px',
                                borderRadius: '12px',
                                fontSize: '13px'
                              }}>
                                {est.total_fallas_justificadas || 0}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <span style={{
                                background: injustificadas > 0 ? '#f8d7da' : '#d4edda',
                                color: injustificadas > 0 ? '#721c24' : '#155724',
                                padding: '4px 8px',
                                borderRadius: '12px',
                                fontSize: '13px',
                                fontWeight: injustificadas > 0 ? 'bold' : 'normal'
                              }}>
                                {injustificadas}
                              </span>
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="5"
                                value={est.disciplina || ''}
                                onChange={(e) => {
                                  const nuevaDisciplina = parseFloat(e.target.value) || 0;
                                  handleDisciplinaChange(est.id_persona, nuevaDisciplina);
                                }}
                                disabled={selectedPeriodoEstado !== 'activo'}
                                style={{
                                  width: '80px',
                                  padding: '8px',
                                  textAlign: 'center',
                                  border: '2px solid #dee2e6',
                                  borderRadius: '6px',
                                  background: 'white'
                                }}
                                placeholder="0.0"
                              />
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <input
                                type="number"
                                step="0.1"
                                min="0"
                                max="5"
                                value={est.conducta || ''}
                                onChange={(e) => {
                                  const nuevaConducta = parseFloat(e.target.value) || 0;
                                  handleConductaChange(est.id_persona, nuevaConducta);
                                }}
                                disabled={selectedPeriodoEstado !== 'activo'}
                                style={{
                                  width: '80px',
                                  padding: '8px',
                                  textAlign: 'center',
                                  border: '2px solid #dee2e6',
                                  borderRadius: '6px',
                                  background: 'white'
                                }}
                                placeholder="0.0"
                              />
                            </td>
                            <td style={{ textAlign: 'center' }}>
                              <button
                                className="btn btn-outline"
                                onClick={() => handleOpenFallasModal(est)}
                                disabled={!est.id_calificacion || selectedPeriodoEstado !== 'activo'}
                                style={{
                                  fontSize: '12px',
                                  padding: '6px 12px',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '5px'
                                }}
                                title={!est.id_calificacion ? 'Primero guarda una nota' : 'Gestionar fallas'}
                              >
                                <span className="material-icons" style={{ fontSize: '16px' }}>event_busy</span>
                                Fallas
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Estadísticas rápidas */}
                <div style={{
                  marginTop: '15px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: '10px'
                }}>
                  <div style={{
                    background: '#e7f3ff',
                    padding: '10px',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#004085' }}>
                      {estudiantes.length}
                    </div>
                    <div style={{ fontSize: '12px', color: '#004085' }}>Total Estudiantes</div>
                  </div>
                  <div style={{
                    background: '#d4edda',
                    padding: '10px',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#155724' }}>
                      {estudiantes.filter(e => (e.calificacion_actual || 0) >= 3).length}
                    </div>
                    <div style={{ fontSize: '12px', color: '#155724' }}>Aprobados</div>
                  </div>
                  <div style={{
                    background: '#f8d7da',
                    padding: '10px',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#721c24' }}>
                      {estudiantes.filter(e => (e.calificacion_actual || 0) > 0 && (e.calificacion_actual || 0) < 3).length}
                    </div>
                    <div style={{ fontSize: '12px', color: '#721c24' }}>Reprobados</div>
                  </div>
                  <div style={{
                    background: '#fff3cd',
                    padding: '10px',
                    borderRadius: '6px',
                    textAlign: 'center'
                  }}>
                    <div style={{ fontSize: '20px', fontWeight: 'bold', color: '#856404' }}>
                      {estudiantes.filter(e => !e.calificacion_actual || e.calificacion_actual === 0).length}
                    </div>
                    <div style={{ fontSize: '12px', color: '#856404' }}>Sin Calificar</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {selectedAsignatura && selectedPeriodo && selectedPeriodoEstado !== 'activo' && (
        <div style={{ padding: '20px', background: '#fff3cd', borderRadius: '8px', textAlign: 'center' }}>
          <span className="material-icons" style={{ fontSize: '48px', color: '#ff9800' }}>warning</span>
          <p>El período seleccionado no está activo. Solo se pueden ingresar notas en períodos activos.</p>
        </div>
      )}

      {/* Modal de Fallas */}
      {fallasModal.visible && fallasModal.estudiante && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.5)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 1000
        }}>
          <div style={{
            background: 'white',
            borderRadius: '10px',
            padding: '25px',
            maxWidth: '600px',
            width: '90%',
            maxHeight: '80vh',
            overflow: 'auto',
            boxShadow: '0 4px 20px rgba(0,0,0,0.3)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px' }}>
              <h3 style={{ margin: 0 }}>
                Fallas de {fallasModal.estudiante.nombre} {fallasModal.estudiante.apellido}
              </h3>
              <button
                onClick={handleCloseFallasModal}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '24px',
                  cursor: 'pointer',
                  color: '#6c757d'
                }}
              >
                ×
              </button>
            </div>

            {periodoSeleccionado && (
              <p style={{ color: '#6c757d', marginBottom: '15px' }}>
                Período: {periodoSeleccionado.nombre_periodo} ({new Date(periodoSeleccionado.fecha_inicio).toLocaleDateString()} - {new Date(periodoSeleccionado.fecha_fin).toLocaleDateString()})
              </p>
            )}

            {fallasModal.error && (
              <div style={{
                padding: '10px',
                background: '#f8d7da',
                color: '#721c24',
                borderRadius: '6px',
                marginBottom: '15px'
              }}>
                {fallasModal.error}
              </div>
            )}

            {/* Formulario para agregar falla */}
            <div style={{
              padding: '15px',
              background: '#f8f9fa',
              borderRadius: '8px',
              marginBottom: '20px'
            }}>
              <h4 style={{ marginTop: 0, marginBottom: '15px' }}>Registrar Nueva Falla</h4>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                <div>
                  <label style={{ display: 'block', marginBottom: '5px', fontWeight: 'bold' }}>Fecha</label>
                  <input
                    type="date"
                    value={fallasForm.fecha}
                    onChange={(e) => setFallasForm(prev => ({ ...prev, fecha: e.target.value }))}
                    min={periodoSeleccionado?.fecha_inicio}
                    max={periodoSeleccionado?.fecha_fin}
                    style={{
                      width: '100%',
                      padding: '8px',
                      border: '1px solid #dee2e6',
                      borderRadius: '6px'
                    }}
                  />
                </div>
                <div>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={fallasForm.esJustificada}
                      onChange={(e) => setFallasForm(prev => ({ ...prev, esJustificada: e.target.checked }))}
                    />
                    <span>Falla Justificada</span>
                  </label>
                </div>
                <button
                  className="btn btn-primary"
                  onClick={handleRegistrarFalla}
                  disabled={fallasModal.submitting || !fallasForm.fecha}
                  style={{ width: '100%' }}
                >
                  {fallasModal.submitting ? 'Registrando...' : 'Registrar Falla'}
                </button>
              </div>
            </div>

            {/* Lista de fallas */}
            <div>
              <h4 style={{ marginBottom: '15px' }}>Fallas Registradas</h4>
              {fallasModal.loading ? (
                <div style={{ textAlign: 'center', padding: '20px' }}>
                  <span className="material-icons" style={{ fontSize: '32px', color: '#6c757d' }}>hourglass_empty</span>
                  <p>Cargando fallas...</p>
                </div>
              ) : fallasModal.fallas.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '20px', color: '#6c757d' }}>
                  <span className="material-icons" style={{ fontSize: '32px' }}>check_circle</span>
                  <p>No hay fallas registradas</p>
                </div>
              ) : (
                <div style={{ maxHeight: '300px', overflow: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ background: '#f8f9fa' }}>
                        <th style={{ padding: '10px', textAlign: 'left', borderBottom: '1px solid #dee2e6' }}>Fecha</th>
                        <th style={{ padding: '10px', textAlign: 'center', borderBottom: '1px solid #dee2e6' }}>Tipo</th>
                        <th style={{ padding: '10px', textAlign: 'center', borderBottom: '1px solid #dee2e6' }}>Acción</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fallasModal.fallas.map((falla) => (
                        <tr key={falla.id_falla}>
                          <td style={{ padding: '10px', borderBottom: '1px solid #dee2e6' }}>
                            {new Date(falla.fecha_falla).toLocaleDateString()}
                          </td>
                          <td style={{ padding: '10px', textAlign: 'center', borderBottom: '1px solid #dee2e6' }}>
                            <span style={{
                              background: falla.es_justificada ? '#d1ecf1' : '#f8d7da',
                              color: falla.es_justificada ? '#0c5460' : '#721c24',
                              padding: '4px 8px',
                              borderRadius: '12px',
                              fontSize: '12px'
                            }}>
                              {falla.es_justificada ? 'Justificada' : 'Injustificada'}
                            </span>
                          </td>
                          <td style={{ padding: '10px', textAlign: 'center', borderBottom: '1px solid #dee2e6' }}>
                            <button
                              className="btn btn-danger"
                              onClick={() => handleEliminarFalla(falla.id_falla)}
                              disabled={fallasModal.submitting}
                              style={{ fontSize: '12px', padding: '4px 8px' }}
                            >
                              Eliminar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                className="btn btn-secondary"
                onClick={handleCloseFallasModal}
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotasPanel;

