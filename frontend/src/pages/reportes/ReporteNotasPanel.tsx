import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useAppContext } from '../../context';
import { useApi } from '../../hooks/useApi';
import { usePermissions } from '../../hooks/usePermissions';
import './ReporteNotasPanel.css';

type Nullable<T> = T | null;

type AnioLectivoActivoInfo = {
  id_anio_lectivo: number;
  anio: number;
  estado?: string;
};

interface DocenteInfo {
  id_persona: number;
  nombre: string;
  apellido: string;
  numero_identificacion: string;
  id_usuario?: Nullable<number>;
}

interface AsignacionDocente {
  id_docente_asignatura: number;
  id_persona_docente: Nullable<number>;
  id_asignatura: number;
  id_grado: Nullable<number>;
  id_grupo: Nullable<number>;
  id_anio_lectivo: Nullable<number>;
  asignatura_nombre: string;
  grado_nombre?: string;
  grupo_nombre?: string;
  anio_lectivo?: number;
}

interface DocenteSuggestion {
  id_persona_docente: number;
  docente_nombre: string;
  docente_identificacion?: string | null;
  asignaciones: AsignacionDocente[];
}

interface PeriodoAcademicoItem {
  id_periodo: number;
  id_anio_lectivo: number;
  nombre_periodo: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado: string;
}

interface EstudianteNotaRow {
  id_persona: number;
  nombre: string;
  apellido: string;
  foto?: string;
  numeroIdentificacion?: string | null;
  id_calificacion?: Nullable<number>;
  calificacion_actual?: Nullable<number>;
  total_fallas?: number;
  total_fallas_justificadas?: number;
  total_fallas_injustificadas?: number;

  notaEditable: string;
  error?: string;
  estaGuardando?: boolean;
  ultimaActualizacion?: Date;
  tieneCambios: boolean;
}

interface ClasePeriodoResponse {
  id_docente_asignatura: number;
  asignatura_nombre: string;
  grupo_codigo?: string;
  grado_nombre: string;
  anio_lectivo: number;
  periodo_nombre: string;
  periodo_estado: string;
  estudiantes: Array<{
    id_persona: number;
    nombre: string;
    apellido: string;
    numero_identificacion?: string | null;
    foto?: string;
    id_calificacion?: Nullable<number>;
    calificacion_actual?: Nullable<number>;
    total_fallas?: number;
    total_fallas_justificadas?: number;
    total_fallas_injustificadas?: number;
  }>;
}

interface FallaDetalle {
  id_falla: number;
  fecha_falla: string;
  es_justificada: boolean;
}

interface ResumenNotas {
  totalEstudiantes: number;
  notasIngresadas: number;
  pendientes: number;
  promedio?: Nullable<number>;
}

const NOTE_REGEX = /^\d(\.\d)?$/;

const parseFecha = (value: string): Date => {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return new Date(value.replace(' ', 'T'));
  }
  return parsed;
};

const ReporteNotasPanel: React.FC = () => {
  const { state } = useAppContext();
  const { get: apiGet, post: apiPost, put: apiPut, delete: apiDelete } = useApi();
  const permissions = usePermissions();

  const [anioLectivoActivo, setAnioLectivoActivo] = useState<Nullable<AnioLectivoActivoInfo>>(null);
  const [loadingAnio, setLoadingAnio] = useState<boolean>(false);

  const [cedulaBusqueda, setCedulaBusqueda] = useState<string>('');
  const [docente, setDocente] = useState<Nullable<DocenteInfo>>(null);
  const [buscandoDocente, setBuscandoDocente] = useState<boolean>(false);
  const [errorDocente, setErrorDocente] = useState<string>('');

  const [sugerenciasDocentes, setSugerenciasDocentes] = useState<DocenteSuggestion[]>([]);
  const [cargandoSugerencias, setCargandoSugerencias] = useState<boolean>(false);
  const [mostrarSugerencias, setMostrarSugerencias] = useState<boolean>(false);

  const [asignaciones, setAsignaciones] = useState<AsignacionDocente[]>([]);
  const [cargandoAsignaciones, setCargandoAsignaciones] = useState<boolean>(false);
  const [selectedAsignacionId, setSelectedAsignacionId] = useState<Nullable<number>>(null);

  const [periodos, setPeriodos] = useState<PeriodoAcademicoItem[]>([]);
  const [cargandoPeriodos, setCargandoPeriodos] = useState<boolean>(false);
  const [selectedPeriodoId, setSelectedPeriodoId] = useState<Nullable<number>>(null);
  const [periodoActivoId, setPeriodoActivoId] = useState<Nullable<number>>(null);
  const [advertenciaPeriodo, setAdvertenciaPeriodo] = useState<string>('');

  const [estudiantes, setEstudiantes] = useState<EstudianteNotaRow[]>([]);
  const [cargandoEstudiantes, setCargandoEstudiantes] = useState<boolean>(false);
  const [guardandoTodo, setGuardandoTodo] = useState<boolean>(false);
  const [grupoDetectado, setGrupoDetectado] = useState<string>('');

  const [filtroBusqueda, setFiltroBusqueda] = useState<string>('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | 'con-nota' | 'sin-nota'>('todos');

  const [fallasModal, setFallasModal] = useState<{
    visible: boolean;
    estudiante: Nullable<EstudianteNotaRow>;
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
    error: '',
  });

  const [fallasForm, setFallasForm] = useState<{ fecha: string; esJustificada: boolean }>({
    fecha: '',
    esJustificada: false,
  });

  const loadAnioLectivoActivo = useCallback(async (): Promise<Nullable<AnioLectivoActivoInfo>> => {
    setLoadingAnio(true);
    try {
      const data = await apiGet<any[]>('/aniolectivo');
      const activo = (data || []).find((item) => item.estado?.nombre === 'activo' || item.estado === 'activo');
      setAnioLectivoActivo(activo || null);
      return activo || null;
    } catch (error) {
      console.error('Error cargando año lectivo activo', error);
      setAnioLectivoActivo(null);
      return null;
    } finally {
      setLoadingAnio(false);
    }
  }, [apiGet]);

  useEffect(() => {
    loadAnioLectivoActivo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const resetAsignaciones = useCallback(() => {
    setAsignaciones([]);
    setSelectedAsignacionId(null);
    setPeriodos([]);
    setSelectedPeriodoId(null);
    setPeriodoActivoId(null);
    setEstudiantes([]);
    setGrupoDetectado('');
  }, [setAsignaciones]);

  const ordenarAsignaciones = useCallback((items: AsignacionDocente[]): AsignacionDocente[] => {
    return [...items].sort((a, b) => {
      const gradoA = a.grado_nombre || '';
      const gradoB = b.grado_nombre || '';
      if (gradoA.toLocaleLowerCase() < gradoB.toLocaleLowerCase()) return -1;
      if (gradoA.toLocaleLowerCase() > gradoB.toLocaleLowerCase()) return 1;

      const grupoA = (a.grupo_nombre || '').toLocaleLowerCase();
      const grupoB = (b.grupo_nombre || '').toLocaleLowerCase();
      if (grupoA < grupoB) return -1;
      if (grupoA > grupoB) return 1;

      return (a.asignatura_nombre || '').localeCompare(b.asignatura_nombre || '');
    });
  }, []);

  const normalizarAsignaciones = useCallback((items: AsignacionDocente[]): AsignacionDocente[] => {
    if (!items.length) return [];

    const agrupado = new Map<string, { tieneGrupo: boolean; asignaciones: AsignacionDocente[] }>();

    items.forEach((item) => {
      const clave = `${item.id_anio_lectivo ?? 0}-${item.id_grado ?? 0}-${item.id_asignatura}`;
      if (!agrupado.has(clave)) {
        agrupado.set(clave, { tieneGrupo: false, asignaciones: [] });
      }
      const entry = agrupado.get(clave)!;
      entry.asignaciones.push(item);
      if (item.id_grupo) {
        entry.tieneGrupo = true;
      }
    });

    const resultado: AsignacionDocente[] = [];
    agrupado.forEach(({ tieneGrupo, asignaciones }) => {
      if (tieneGrupo) {
        resultado.push(...asignaciones.filter((asig) => asig.id_grupo));
      } else {
        resultado.push(...asignaciones);
      }
    });

    return ordenarAsignaciones(resultado);
  }, [ordenarAsignaciones]);

  const agruparAsignacionesPorDocente = useCallback((items: any[]): DocenteSuggestion[] => {
    const agrupado = new Map<number, DocenteSuggestion>();
    (items || []).forEach((item: any) => {
      if (!item.id_persona_docente) return;
      if (!agrupado.has(item.id_persona_docente)) {
        agrupado.set(item.id_persona_docente, {
          id_persona_docente: item.id_persona_docente,
          docente_nombre: item.docente_nombre || '',
          docente_identificacion: item.docente_identificacion,
          asignaciones: [],
        });
      }
      const asignaciones = agrupado.get(item.id_persona_docente)!.asignaciones;
      asignaciones.push({
        id_docente_asignatura: item.id_docente_asignatura,
        id_persona_docente: item.id_persona_docente,
        id_asignatura: item.id_asignatura,
        id_grado: item.id_grado,
        id_grupo: item.id_grupo,
        id_anio_lectivo: item.id_anio_lectivo,
        asignatura_nombre: item.asignatura_nombre,
        grado_nombre: item.grado_nombre,
        grupo_nombre: item.grupo_nombre,
        anio_lectivo: item.anio_lectivo,
      });
    });
    return Array.from(agrupado.values()).map((suggestion) => ({
      ...suggestion,
      asignaciones: normalizarAsignaciones(suggestion.asignaciones),
    }));
  }, [normalizarAsignaciones]);

  const seleccionarDocente = useCallback(async (sugerencia: DocenteSuggestion) => {
    if (!sugerencia.id_persona_docente) return;

    setMostrarSugerencias(false);
    setSugerenciasDocentes([]);
    setBuscandoDocente(true);
    setErrorDocente('');
    resetAsignaciones();

    try {
      const anioActivo = anioLectivoActivo || (await loadAnioLectivoActivo());
      if (!anioActivo) {
        setErrorDocente('No se encontró un año lectivo activo.');
        return;
      }

      const usuarios = await apiGet<any[]>(`/usuarios?id_persona=${sugerencia.id_persona_docente}`);
      const usuario = (usuarios || []).find((u: any) => !u.fecha_eliminacion);

      const partesNombre = (sugerencia.docente_nombre || '').trim().split(/\s+/);
      const nombre = partesNombre.shift() || '';
      const apellido = partesNombre.join(' ');
      const documento = sugerencia.docente_identificacion || cedulaBusqueda.trim();

      const docenteInfo: DocenteInfo = {
        id_persona: sugerencia.id_persona_docente,
        nombre,
        apellido,
        numero_identificacion: documento,
        id_usuario: usuario?.id_usuario ?? null,
      };

      setDocente(docenteInfo);
      setCedulaBusqueda(documento);

      const asignacionesOrdenadas = normalizarAsignaciones(sugerencia.asignaciones || []);
      setAsignaciones(asignacionesOrdenadas);

      if (!asignacionesOrdenadas.length) {
        setErrorDocente('No hay asignaciones para el año lectivo activo.');
      }
    } catch (error) {
      console.error('Error al seleccionar docente', error);
      setDocente(null);
      setAsignaciones([]);
      setErrorDocente('No se pudo cargar la información del docente.');
    } finally {
      setBuscandoDocente(false);
      setCargandoAsignaciones(false);
    }
  }, [anioLectivoActivo, apiGet, cedulaBusqueda, loadAnioLectivoActivo, normalizarAsignaciones, resetAsignaciones]);

  const buscarDocente = useCallback(async () => {
    const termino = cedulaBusqueda.trim();
    if (!termino) {
      setErrorDocente('Ingrese un número de identificación válido.');
      setMostrarSugerencias(false);
      return;
    }

    const anioActivo = anioLectivoActivo || (await loadAnioLectivoActivo());
    if (!anioActivo) {
      setErrorDocente('No se encontró un año lectivo activo.');
      setMostrarSugerencias(false);
      return;
    }

    setMostrarSugerencias(false);
    setSugerenciasDocentes([]);
    setErrorDocente('');
    setBuscandoDocente(true);
    resetAsignaciones();

    try {
      // Primero buscar en las asignaciones del año lectivo actual
      const resultados = await apiGet<any[]>(
        `/docente-asignatura?anio_lectivo_id=${anioActivo.id_anio_lectivo}&buscar=${encodeURIComponent(termino)}`
      );

      const agrupados = agruparAsignacionesPorDocente(resultados || []);
      
      // Buscar coincidencia exacta por identificación primero
      const coincidencia = agrupados.find((suger) =>
        suger.docente_identificacion && suger.docente_identificacion.toString().trim() === termino
      );

      if (coincidencia) {
        await seleccionarDocente(coincidencia);
        return;
      }

      // Si hay exactamente un resultado, seleccionarlo automáticamente
      if (agrupados.length === 1) {
        await seleccionarDocente(agrupados[0]);
        return;
      }

      // Si hay múltiples coincidencias parciales, mostrar sugerencias para elección manual
      if (agrupados.length > 1) {
        setSugerenciasDocentes(agrupados);
        setMostrarSugerencias(true);
        setErrorDocente('Se encontraron múltiples coincidencias. Selecciona el docente correcto de la lista.');
        setDocente(null);
        resetAsignaciones();
        return;
      }

      // Si no hay resultados, verificar si el docente existe pero no tiene asignaciones
      // Buscar la persona por número de identificación exacto
      try {
        const personas = await apiGet<any[]>(`/personas?buscar=${encodeURIComponent(termino)}`);
        const personaEncontrada = (personas || []).find(
          (p: any) => 
            !p.fecha_eliminacion && 
            p.numero_identificacion && 
            p.numero_identificacion.toString().trim() === termino
        );

        if (personaEncontrada) {
          // El docente existe pero no tiene asignaciones para este año lectivo
          setDocente(null);
          setErrorDocente(
            `El docente ${personaEncontrada.nombre} ${personaEncontrada.apellido} existe en el sistema, pero no tiene asignaciones activas para el año lectivo ${anioActivo.anio}.`
          );
        } else {
          // El docente no existe en el sistema
          setDocente(null);
          setErrorDocente('Docente no encontrado en el sistema. Verifica el número de identificación e intenta nuevamente.');
        }
      } catch (personaError) {
        // Si falla la búsqueda de personas, mostrar el mensaje genérico
        console.error('Error buscando persona:', personaError);
        setDocente(null);
        setErrorDocente('Docente no encontrado o sin asignaciones activas para el año lectivo actual.');
      }
    } catch (error: any) {
      console.error('Error al buscar docente', error);
      setErrorDocente(error?.message || 'Error al buscar docente. Intente nuevamente.');
      setDocente(null);
      resetAsignaciones();
      setMostrarSugerencias(false);
    } finally {
      setBuscandoDocente(false);
      setCargandoAsignaciones(false);
    }
  }, [cedulaBusqueda, anioLectivoActivo, apiGet, loadAnioLectivoActivo, resetAsignaciones, seleccionarDocente, agruparAsignacionesPorDocente]);

  useEffect(() => {
    if (buscandoDocente) {
      return;
    }

    const termino = cedulaBusqueda.trim();
    if (termino.length < 2) {
      setCargandoSugerencias(false);
      setSugerenciasDocentes([]);
      setMostrarSugerencias(false);
      return;
    }

    let cancelado = false;
    const handler = setTimeout(async () => {
      if (cancelado) return;
      try {
        const anioActivo = anioLectivoActivo || (await loadAnioLectivoActivo());
        if (!anioActivo?.id_anio_lectivo) {
          if (!cancelado) {
            setCargandoSugerencias(false);
            setSugerenciasDocentes([]);
            setMostrarSugerencias(false);
          }
          return;
        }

        setCargandoSugerencias(true);
        const data = await apiGet<any[]>(`/docente-asignatura?anio_lectivo_id=${anioActivo.id_anio_lectivo}&buscar=${encodeURIComponent(termino)}`);

        if (cancelado) {
          return;
        }

        const agrupados = agruparAsignacionesPorDocente(data || []);
        setSugerenciasDocentes(agrupados);
        // Solo mostrar sugerencias si hay resultados
        setMostrarSugerencias(agrupados.length > 0);
      } catch (error) {
        if (!cancelado) {
          console.error('Error cargando sugerencias de docentes', error);
          setSugerenciasDocentes([]);
          setMostrarSugerencias(false);
        }
      } finally {
        if (!cancelado) {
          setCargandoSugerencias(false);
        }
      }
    }, 250);

    return () => {
      cancelado = true;
      clearTimeout(handler);
    };
  }, [cedulaBusqueda, anioLectivoActivo, apiGet, loadAnioLectivoActivo, buscandoDocente, agruparAsignacionesPorDocente]);

  const detectarPeriodoActivo = (periodosDisponibles: PeriodoAcademicoItem[]): Nullable<PeriodoAcademicoItem> => {
    if (!periodosDisponibles.length) return null;

    const hoy = new Date();

    const encontradoPorFecha = periodosDisponibles.find((periodo) => {
      const inicio = parseFecha(periodo.fecha_inicio);
      const fin = parseFecha(periodo.fecha_fin);
      const esActivo = inicio <= hoy && hoy <= fin;
      return esActivo;
    });

    if (encontradoPorFecha) {
      return encontradoPorFecha;
    }

    const estadoActivo = periodosDisponibles.find((p) => p.estado === 'activo');
    if (estadoActivo) return estadoActivo;

    return periodosDisponibles[0];
  };

  const loadPeriodos = useCallback(async (anioId: number) => {
    setCargandoPeriodos(true);
    setAdvertenciaPeriodo('');
    try {
      const data = await apiGet<PeriodoAcademicoItem[]>(`/periodos?anio_lectivo_id=${anioId}`);
      const periodosOrdenados = (data || []).sort((a, b) => parseFecha(a.fecha_inicio).getTime() - parseFecha(b.fecha_inicio).getTime());
      setPeriodos(periodosOrdenados);

      const activo = detectarPeriodoActivo(periodosOrdenados);
      setPeriodoActivoId(activo?.id_periodo ?? null);
      setSelectedPeriodoId(activo?.id_periodo ?? null);

      if (!activo) {
        setAdvertenciaPeriodo('No hay período activo configurado.');
      } else if (activo.estado !== 'activo') {
        setAdvertenciaPeriodo(`El período identificado (${activo.nombre_periodo}) no está marcado como activo.`);
      }
    } catch (error) {
      console.error('Error cargando períodos', error);
      setPeriodos([]);
      setAdvertenciaPeriodo('No fue posible cargar los períodos académicos.');
    } finally {
      setCargandoPeriodos(false);
    }
  }, [apiGet]);

  const loadEstudiantes = useCallback(async (idAsignacion: number, idPeriodo: number) => {
    setCargandoEstudiantes(true);
    try {
      const data = await apiGet<ClasePeriodoResponse>(`/docente-asignatura/clase/${idAsignacion}/periodo/${idPeriodo}`);
      const estudiantesData: EstudianteNotaRow[] = (data?.estudiantes || []).map((est) => {
        const notaFuente =
          est.calificacion_actual ??
          (est as { nota_existente?: number | null }).nota_existente ??
          null;

        return {
        id_persona: est.id_persona,
        nombre: est.nombre,
        apellido: est.apellido,
        foto: est.foto,
        numeroIdentificacion: est.numero_identificacion ?? null,
        id_calificacion: est.id_calificacion,
          calificacion_actual: notaFuente,
        total_fallas: est.total_fallas ?? 0,
        total_fallas_justificadas: est.total_fallas_justificadas ?? 0,
        total_fallas_injustificadas: est.total_fallas_injustificadas ?? Math.max((est.total_fallas ?? 0) - (est.total_fallas_justificadas ?? 0), 0),
          notaEditable:
            notaFuente !== null && notaFuente !== undefined
              ? Number(notaFuente).toFixed(1)
              : '',
          tieneCambios: false,
        };
      });
      setEstudiantes(estudiantesData);

      if (data?.grupo_codigo) {
        setGrupoDetectado(data.grupo_codigo);
        setAsignaciones((prev) =>
          prev.map((asignacion) =>
            asignacion.id_docente_asignatura === idAsignacion
              ? { ...asignacion, grupo_nombre: data.grupo_codigo }
              : asignacion
          )
        );
      } else {
        setGrupoDetectado('');
      }
    } catch (error) {
      console.error('Error cargando estudiantes', error);
      setEstudiantes([]);
      setGrupoDetectado('');
    } finally {
      setCargandoEstudiantes(false);
    }
  }, [apiGet, setAsignaciones]);

  useEffect(() => {
    if (selectedAsignacionId && selectedPeriodoId) {
      loadEstudiantes(selectedAsignacionId, selectedPeriodoId);
    } else {
      setEstudiantes([]);
    }
  }, [selectedAsignacionId, selectedPeriodoId, loadEstudiantes]);

  const asignacionSeleccionada = useMemo(
    () => asignaciones.find((a) => a.id_docente_asignatura === selectedAsignacionId) || null,
    [asignaciones, selectedAsignacionId]
  );

  const periodoSeleccionado = useMemo(
    () => periodos.find((p) => p.id_periodo === selectedPeriodoId) || null,
    [periodos, selectedPeriodoId]
  );

  const obtenerEstadoValor = (estado: any): string => {
    if (!estado) return '';
    if (typeof estado === 'string') return estado;
    if (typeof estado === 'object') {
      if (typeof estado.nombre === 'string') return estado.nombre;
      if (typeof estado.estado === 'string') return estado.estado;
    }
    return '';
  };

  const anioEstadoValor = obtenerEstadoValor(anioLectivoActivo?.estado);
  const periodoEstadoValor = obtenerEstadoValor(periodoSeleccionado?.estado);
  const puedeCambiarPeriodo = permissions.canOverridePeriodo();
  const puedeEditarNotas = useMemo(
    () => permissions.canEditNotas(anioEstadoValor, periodoEstadoValor),
    [permissions, anioEstadoValor, periodoEstadoValor]
  );
  const tienePermisoBase = permissions.hasAnyPermission(['editar_notas', 'gestionar_notas', 'docente']);
  const anioEstadoNormalizado = anioEstadoValor.toLowerCase();
  const periodoEstadoNormalizado = periodoEstadoValor.toLowerCase();
  const mensajeBloqueo = useMemo(() => {
    if (puedeEditarNotas) return '';
    if (!tienePermisoBase) {
      return 'Tu perfil no tiene permisos para registrar calificaciones.';
    }
    if (periodoEstadoNormalizado && periodoEstadoNormalizado !== 'activo') {
      return 'Solo el período activo permite registrar notas con tu rol actual.';
    }
    if (['finalizado', 'cerrado'].includes(anioEstadoNormalizado)) {
      return 'El año lectivo actual está cerrado para edición de notas.';
    }
    return 'El ingreso de notas está bloqueado para su perfil o el período seleccionado.';
  }, [puedeEditarNotas, tienePermisoBase, periodoEstadoNormalizado, anioEstadoNormalizado]);

  const handleSelectAsignacion = async (id: number) => {
    setSelectedAsignacionId(id);
    setSelectedPeriodoId(null);
    setPeriodoActivoId(null);
    setEstudiantes([]);
    setGrupoDetectado('');

    if (anioLectivoActivo?.id_anio_lectivo) {
      await loadPeriodos(anioLectivoActivo.id_anio_lectivo);
    }
  };

  const handlePeriodoChange = (periodoId: number) => {
    setSelectedPeriodoId(periodoId);
    const periodoSeleccionado = periodos.find((p) => p.id_periodo === periodoId);
    if (periodoSeleccionado && periodoSeleccionado.estado !== 'activo') {
      setAdvertenciaPeriodo('El período seleccionado no está activo. Las notas se guardarán bajo su responsabilidad.');
    } else {
      setAdvertenciaPeriodo('');
    }
  };

  const validarNota = (valor: string): { esValida: boolean; valorNumerico?: number; mensaje?: string } => {
    if (valor.trim() === '') {
      return { esValida: true, valorNumerico: undefined };
    }

    if (!NOTE_REGEX.test(valor.trim())) {
      return { esValida: false, mensaje: 'Formato inválido. Use un número con máximo un decimal.' };
    }

    const numero = parseFloat(valor);
    if (Number.isNaN(numero) || numero < 0 || numero > 5) {
      return { esValida: false, mensaje: 'La nota debe estar entre 0.0 y 5.0.' };
    }

    const redondeado = Math.round(numero * 10) / 10;
    return { esValida: true, valorNumerico: redondeado };
  };

  const actualizarEstudiante = (idPersona: number, updater: (est: EstudianteNotaRow) => EstudianteNotaRow) => {
    setEstudiantes((prev) => prev.map((est) => (est.id_persona === idPersona ? updater(est) : est)));
  };

  const toISODate = (valor?: string | Date | null): string => {
    if (!valor) return '';
    const fecha = valor instanceof Date ? valor : new Date(valor);
    if (Number.isNaN(fecha.getTime())) return '';
    return fecha.toISOString().split('T')[0];
  };

  const clampFechaPeriodo = (valor: string, periodo?: PeriodoAcademicoItem | null): string => {
    if (!periodo) return valor;
    const inicio = toISODate(periodo.fecha_inicio);
    const fin = toISODate(periodo.fecha_fin);
    let fecha = valor;
    if (inicio && (!fecha || fecha < inicio)) {
      fecha = inicio;
    }
    if (fin && fecha > fin) {
      fecha = fin;
    }
    return fecha;
  };

  const formatearFechaCorta = (valor: string): string => {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleDateString('es-CO', {
      day: '2-digit',
      month: 'short',
    });
  };

  const actualizarContadoresFallas = (idPersona: number, fallasLista: FallaDetalle[]) => {
    const justificadas = fallasLista.filter((f) => f.es_justificada).length;
    actualizarEstudiante(idPersona, (est) => ({
      ...est,
      total_fallas: fallasLista.length,
      total_fallas_justificadas: justificadas,
      total_fallas_injustificadas: fallasLista.length - justificadas,
    }));
  };

  const cargarFallasEstudiante = async (
    estudianteObjetivo: EstudianteNotaRow,
    periodo: PeriodoAcademicoItem,
    asignacion: AsignacionDocente
  ) => {
    setFallasModal((prev) => ({ ...prev, loading: true, error: '' }));
    try {
      const params = new URLSearchParams();
      params.set('persona_id', String(estudianteObjetivo.id_persona));
      params.set('asignatura_id', String(asignacion.id_asignatura));

      const fechaDesde = toISODate(periodo.fecha_inicio);
      const fechaHasta = toISODate(periodo.fecha_fin);
      if (fechaDesde) params.set('fecha_desde', fechaDesde);
      if (fechaHasta) params.set('fecha_hasta', fechaHasta);

      const respuesta = await apiGet<any[]>(`/fallas?${params.toString()}`);
      const fallasListado: FallaDetalle[] = (respuesta || [])
        .map((falla: any) => ({
          id_falla: falla.id_falla,
          fecha_falla: toISODate(falla.fecha_falla) || toISODate(periodo.fecha_inicio),
          es_justificada: Boolean(falla.es_justificada),
        }))
        .sort((a, b) => (a.fecha_falla > b.fecha_falla ? 1 : a.fecha_falla < b.fecha_falla ? -1 : 0));

      setFallasModal((prev) => ({
        ...prev,
        fallas: fallasListado,
        loading: false,
        error: '',
      }));

      actualizarContadoresFallas(estudianteObjetivo.id_persona, fallasListado);
    } catch (error: any) {
      console.error('Error cargando fallas', error);
      setFallasModal((prev) => ({
        ...prev,
        loading: false,
        error: error?.message || 'No se pudieron cargar las fallas.',
      }));
    }
  };

  const handleOpenFallasModal = (estudiante: EstudianteNotaRow) => {
    if (!asignacionSeleccionada) {
      alert('Selecciona una asignación antes de gestionar fallas.');
      return;
    }
    if (!periodoSeleccionado) {
      alert('Selecciona un período académico antes de gestionar fallas.');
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

    cargarFallasEstudiante(estudiante, periodoSeleccionado, asignacionSeleccionada);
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
    if (!fallasModal.estudiante || !asignacionSeleccionada || !periodoSeleccionado) {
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
      id_asignatura: asignacionSeleccionada.id_asignatura,
      fecha_falla: fechaNormalizada,
      es_justificada: fallasForm.esJustificada,
    };

    setFallasModal((prev) => ({ ...prev, submitting: true, error: '' }));
    try {
      await apiPost('/fallas', payload);
      setFallasForm((prev) => ({ ...prev, fecha: fechaNormalizada }));
      await cargarFallasEstudiante(fallasModal.estudiante, periodoSeleccionado, asignacionSeleccionada);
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
    if (!fallasModal.estudiante || !asignacionSeleccionada || !periodoSeleccionado) {
      return;
    }

    if (!window.confirm('¿Eliminar esta falla?')) {
      return;
    }

    setFallasModal((prev) => ({ ...prev, submitting: true, error: '' }));
    try {
      await apiDelete(`/fallas/${idFalla}`);
      await cargarFallasEstudiante(fallasModal.estudiante, periodoSeleccionado, asignacionSeleccionada);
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

  const periodoFechaInicio = toISODate(periodoSeleccionado?.fecha_inicio);
  const periodoFechaFin = toISODate(periodoSeleccionado?.fecha_fin);

  const handleNotaInputChange = (idPersona: number, valor: string) => {
    actualizarEstudiante(idPersona, (est) => ({
      ...est,
      notaEditable: valor,
      tieneCambios: true,
      error: undefined,
    }));
  };

  const guardarNota = async (estudiante: EstudianteNotaRow): Promise<boolean> => {
    if (!selectedAsignacionId || !selectedPeriodoId || !anioLectivoActivo?.id_anio_lectivo || !docente) {
      return false;
    }

    if (!puedeEditarNotas) {
      return false;
    }

    const { esValida, valorNumerico, mensaje } = validarNota(estudiante.notaEditable);
    if (!esValida) {
      actualizarEstudiante(estudiante.id_persona, (est) => ({ ...est, error: mensaje }));
      return false;
    }

    const datos = {
      id_persona: estudiante.id_persona,
      id_asignatura: asignaciones.find((a) => a.id_docente_asignatura === selectedAsignacionId)?.id_asignatura,
      id_periodo: selectedPeriodoId,
      id_anio_lectivo: anioLectivoActivo.id_anio_lectivo,
      id_usuario: state.user.id,
      calificacion_numerica: valorNumerico ?? 0,
    };

    if (!datos.id_asignatura) {
      actualizarEstudiante(estudiante.id_persona, (est) => ({ ...est, error: 'No se encontró la asignatura asociada.' }));
      return false;
    }

    actualizarEstudiante(estudiante.id_persona, (est) => ({ ...est, estaGuardando: true }));

    try {
      if (valorNumerico === undefined || valorNumerico === null) {
        throw new Error('Debe ingresar una nota para guardar.');
      }

      let idCalificacion = estudiante.id_calificacion;
      if (idCalificacion) {
        await apiPut(`/calificaciones/${idCalificacion}`, {
          calificacion_numerica: valorNumerico,
          id_usuario: state.user.id,
        });
      } else {
        const response = await apiPost('/calificaciones', datos);
        idCalificacion = response?.id_calificacion || response?.id || response?.data?.id_calificacion;
      }

      actualizarEstudiante(estudiante.id_persona, (est) => ({
        ...est,
        id_calificacion: idCalificacion ?? est.id_calificacion,
        calificacion_actual: valorNumerico,
        notaEditable: valorNumerico.toFixed(1),
        tieneCambios: false,
        error: undefined,
        estaGuardando: false,
        ultimaActualizacion: new Date(),
      }));

      return true;
    } catch (error) {
      console.error('Error guardando nota', error);
      actualizarEstudiante(estudiante.id_persona, (est) => ({
        ...est,
        error: 'No fue posible guardar la nota. Intente nuevamente.',
        estaGuardando: false,
      }));
      return false;
    }
  };

  const guardarNotasSeleccionadas = async () => {
    if (!puedeEditarNotas) {
      alert(mensajeBloqueo || 'No puedes registrar notas en este período.');
      return;
    }

    const estudiantesConCambios = estudiantes.filter((est) => est.tieneCambios);
    if (!estudiantesConCambios.length) {
      alert('No hay cambios por guardar.');
      return;
    }

    setGuardandoTodo(true);
    try {
      const resultados = await Promise.all(estudiantesConCambios.map((est) => guardarNota(est)));
      const exitos = resultados.filter(Boolean).length;
      alert(`Notas guardadas correctamente (${exitos}/${estudiantesConCambios.length}).`);
    } finally {
      setGuardandoTodo(false);
    }
  };

  const resumen: ResumenNotas = useMemo(() => {
    const total = estudiantes.length;
    if (!total) {
      return { totalEstudiantes: 0, notasIngresadas: 0, pendientes: 0 };
    }

    const notasIngresadas = estudiantes.filter((est) => est.calificacion_actual !== null && est.calificacion_actual !== undefined).length;
    const pendientes = total - notasIngresadas;
    const suma = estudiantes.reduce((acc, est) => acc + (est.calificacion_actual ?? 0), 0);
    const promedio = notasIngresadas ? Math.round((suma / notasIngresadas) * 10) / 10 : undefined;

    return { totalEstudiantes: total, notasIngresadas, pendientes, promedio };
  }, [estudiantes]);

  const estudiantesFiltrados = useMemo(() => {
    return estudiantes.filter((est) => {
      const termino = filtroBusqueda.toLocaleLowerCase().trim();
      const coincideBusqueda = termino === ''
        || `${est.nombre} ${est.apellido}`.toLocaleLowerCase().includes(termino)
        || est.id_persona.toString().includes(termino);

      if (!coincideBusqueda) return false;

      if (filtroEstado === 'con-nota') {
        return est.calificacion_actual !== null && est.calificacion_actual !== undefined;
      }
      if (filtroEstado === 'sin-nota') {
        return est.calificacion_actual === null || est.calificacion_actual === undefined;
      }

      return true;
    });
  }, [estudiantes, filtroBusqueda, filtroEstado]);

  const handleBuscarKeyDown: React.KeyboardEventHandler<HTMLInputElement> = (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      buscarDocente();
    }
  };

  // Funciones para exportar e importar planillas
  const exportarPlanillaCalificaciones = async () => {
    if (!selectedAsignacionId || !selectedPeriodoId || !asignacionSeleccionada || !periodoSeleccionado) {
      alert('Selecciona una asignación y período antes de exportar.');
      return;
    }

    try {
      const params = new URLSearchParams({
        docente_asignatura_id: selectedAsignacionId.toString(),
        periodo_id: selectedPeriodoId.toString(),
        tipo: 'calificaciones'
      });

      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/reportes/exportar-planilla?${params}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al exportar planilla de calificaciones');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Planilla_Calificaciones_${asignacionSeleccionada.asignatura_nombre}_${periodoSeleccionado.nombre_periodo}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error exportando planilla de calificaciones:', error);
      alert('Error al exportar la planilla de calificaciones. Intenta nuevamente.');
    }
  };

  const exportarPlanillaFallas = async () => {
    if (!selectedAsignacionId || !selectedPeriodoId || !asignacionSeleccionada || !periodoSeleccionado) {
      alert('Selecciona una asignación y período antes de exportar.');
      return;
    }

    try {
      const params = new URLSearchParams({
        docente_asignatura_id: selectedAsignacionId.toString(),
        periodo_id: selectedPeriodoId.toString(),
        tipo: 'fallas'
      });

      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/reportes/exportar-planilla?${params}`, {
        method: 'GET',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
      });

      if (!response.ok) {
        throw new Error('Error al exportar planilla de fallas');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Planilla_Fallas_${asignacionSeleccionada.asignatura_nombre}_${periodoSeleccionado.nombre_periodo}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Error exportando planilla de fallas:', error);
      alert('Error al exportar la planilla de fallas. Intenta nuevamente.');
    }
  };

  const handleImportarCalificaciones = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!selectedAsignacionId || !selectedPeriodoId) {
      alert('Selecciona una asignación y período antes de importar.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('docente_asignatura_id', selectedAsignacionId.toString());
    formData.append('periodo_id', selectedPeriodoId.toString());
    formData.append('tipo', 'calificaciones');

    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/reportes/importar-planilla`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Error al importar planilla de calificaciones');
      }

      const result = await response.json();
      alert(`Planilla importada exitosamente. ${result.procesados || 0} registros procesados.`);
      
      // Recargar estudiantes para mostrar los cambios
      if (selectedAsignacionId && selectedPeriodoId) {
        await loadEstudiantes(selectedAsignacionId, selectedPeriodoId);
      }
    } catch (error: any) {
      console.error('Error importando planilla de calificaciones:', error);
      alert(`Error al importar la planilla: ${error.message}`);
    } finally {
      // Limpiar el input file
      event.target.value = '';
    }
  };

  const handleImportarFallas = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!selectedAsignacionId || !selectedPeriodoId) {
      alert('Selecciona una asignación y período antes de importar.');
      return;
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('docente_asignatura_id', selectedAsignacionId.toString());
    formData.append('periodo_id', selectedPeriodoId.toString());
    formData.append('tipo', 'fallas');

    try {
      const response = await fetch(`${process.env.REACT_APP_API_URL || 'http://localhost:8000'}/reportes/importar-planilla`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('access_token')}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.detail || 'Error al importar planilla de fallas');
      }

      const result = await response.json();
      alert(`Planilla importada exitosamente. ${result.procesados || 0} registros procesados.`);
      
      // Recargar estudiantes para mostrar los cambios
      if (selectedAsignacionId && selectedPeriodoId) {
        await loadEstudiantes(selectedAsignacionId, selectedPeriodoId);
      }
    } catch (error: any) {
      console.error('Error importando planilla de fallas:', error);
      alert(`Error al importar la planilla: ${error.message}`);
    } finally {
      // Limpiar el input file
      event.target.value = '';
    }
  };

  return (
    <div className="reporte-notas-panel">
      <header className="panel-header">
        <div className="panel-header__title">
          <span className="material-icons">fact_check</span>
          <div>
            <h2>Panel de Reporte de Notas</h2>
            <p>Ingreso y control de calificaciones para personal administrativo.</p>
          </div>
        </div>
        {anioLectivoActivo && (
          <div className="panel-header__context">
            <strong>Año lectivo activo:</strong> {anioLectivoActivo.anio}
          </div>
        )}
      </header>

      <section className="panel-card">
        <div className="panel-card__title">
          <span className="material-icons">person_search</span>
          <h3>Búsqueda y selección de docente</h3>
        </div>

        <div className="docente-search">
          <input
            type="text"
            value={cedulaBusqueda}
            onChange={(e) => setCedulaBusqueda(e.target.value)}
            onKeyDown={handleBuscarKeyDown}
            placeholder="Número de identificación del docente"
            disabled={buscandoDocente || loadingAnio}
            onFocus={() => {
              if (sugerenciasDocentes.length) {
                setMostrarSugerencias(true);
              }
            }}
          />
          <button className="btn btn-primary" onClick={buscarDocente} disabled={buscandoDocente || loadingAnio}>
            {buscandoDocente ? 'Buscando…' : 'Buscar'}
          </button>
        </div>

        {mostrarSugerencias && (
          <div className="docente-search-results">
            {cargandoSugerencias ? (
              <div className="docente-search-results__item">Buscando docentes…</div>
            ) : sugerenciasDocentes.length > 0 ? (
              sugerenciasDocentes.map((sugerencia) => (
                <button
                  type="button"
                  key={sugerencia.id_persona_docente}
                  className="docente-search-results__item"
                  onClick={() => seleccionarDocente(sugerencia)}
                >
                  <div>
                    <strong>{sugerencia.docente_nombre}</strong>
                    <p>
                      Cédula: {sugerencia.docente_identificacion || 'Sin identificación'}
                    </p>
                    <small>{sugerencia.asignaciones.length} asignación(es)</small>
                  </div>
                </button>
              ))
            ) : null}
          </div>
        )}

        {errorDocente && <div className="alert alert-error">{errorDocente}</div>}

        {docente && (
          <div className="docente-summary">
            <div>
              <strong>{docente.nombre} {docente.apellido}</strong>
              <p>Cédula: {docente.numero_identificacion}</p>
            </div>
            {docente.id_usuario ? (
              <span className="status-pill status-pill--success">Usuario asignado #{docente.id_usuario}</span>
            ) : (
              <span className="status-pill status-pill--warning">Sin usuario asociado</span>
            )}
          </div>
        )}
      </section>

      {docente && (
        <section className="panel-card">
          <div className="panel-card__title">
            <span className="material-icons">class</span>
            <h3>Asignaciones activas</h3>
          </div>

          {cargandoAsignaciones ? (
            <div className="loading">Cargando asignaciones…</div>
          ) : asignaciones.length ? (
            <div className="asignaciones-list">
              {asignaciones.map((asignacion) => {
                const esSeleccionada = asignacion.id_docente_asignatura === selectedAsignacionId;
                return (
                  <button
                    key={asignacion.id_docente_asignatura}
                    className={`asignacion-item ${esSeleccionada ? 'asignacion-item--active' : ''}`}
                    onClick={() => handleSelectAsignacion(asignacion.id_docente_asignatura)}
                  >
                    <div>
                      <strong>{asignacion.asignatura_nombre}</strong>
                      <p>{asignacion.grado_nombre} · {asignacion.grupo_nombre || 'Sin grupo asignado'}</p>
                    </div>
                    <span className="asignacion-item__anio">{asignacion.anio_lectivo || anioLectivoActivo?.anio}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="alert alert-info">
              No hay asignaciones activas para el año lectivo seleccionado.
            </div>
          )}
        </section>
      )}

      {selectedAsignacionId && (
        <section className="panel-card">
          <div className="panel-card__title">
            <span className="material-icons">calendar_month</span>
            <h3>Período académico</h3>
          </div>

          {cargandoPeriodos ? (
            <div className="loading">Determinando período activo…</div>
          ) : periodos.length ? (
            <div className="periodo-selector">
              <div className="periodo-selector__primary">
                <label htmlFor="periodo-select">Período activo</label>
                <select
                  id="periodo-select"
                  value={selectedPeriodoId ?? ''}
                  onChange={(event) => handlePeriodoChange(Number(event.target.value))}
                  disabled={!puedeCambiarPeriodo}
                >
                  <option value="">Seleccione un período</option>
                  {periodos.map((periodo) => (
                    <option
                      key={periodo.id_periodo}
                      value={periodo.id_periodo}
                      disabled={!puedeCambiarPeriodo && periodo.estado !== 'activo'}
                    >
                      {periodo.nombre_periodo} ({periodo.estado})
                    </option>
                  ))}
                </select>
              </div>

              {!puedeCambiarPeriodo && (
                <small className="text-muted" style={{ display: 'block', marginTop: '6px' }}>
                  Tu rol solo permite ingresar notas en el período activo.
                </small>
              )}

              {periodoActivoId && periodoActivoId === selectedPeriodoId && (
                <span className="status-pill status-pill--success">Período detectado automáticamente</span>
              )}
            </div>
          ) : (
            <div className="alert alert-error">No se encontraron períodos académicos configurados.</div>
          )}

          {advertenciaPeriodo && <div className="alert alert-warning">{advertenciaPeriodo}</div>}
        </section>
      )}

      {selectedAsignacionId && selectedPeriodoId && (
        <section className="panel-card">
          <div className="panel-card__title">
            <span className="material-icons">grading</span>
            <h3>Gestión de calificaciones</h3>
          </div>

          <div className="gestion-header">
            <div>
              <p><strong>Asignatura:</strong> {asignacionSeleccionada?.asignatura_nombre}</p>
              <p><strong>Grupo:</strong> {grupoDetectado || asignacionSeleccionada?.grupo_nombre || 'Sin grupo'}</p>
            </div>
            <div>
              <p><strong>Período:</strong> {periodoSeleccionado?.nombre_periodo}</p>
              <p><strong>Estado:</strong> {periodoSeleccionado?.estado}</p>
            </div>
            <div className="resumen-card">
              <div>
                <strong>{resumen.notasIngresadas}</strong>
                <span>Notas ingresadas</span>
              </div>
              <div>
                <strong>{resumen.pendientes}</strong>
                <span>Pendientes</span>
              </div>
              <div>
                <strong>{resumen.promedio ?? '–'}</strong>
                <span>Promedio</span>
              </div>
            </div>
          </div>

          <div className="gestion-toolbar">
            <input
              type="search"
              placeholder="Buscar estudiante por nombre o ID"
              value={filtroBusqueda}
              onChange={(event) => setFiltroBusqueda(event.target.value)}
            />

            <div className="gestion-toolbar__filters">
              <label>
                <input
                  type="radio"
                  name="filtroEstado"
                  value="todos"
                  checked={filtroEstado === 'todos'}
                  onChange={() => setFiltroEstado('todos')}
                />
                Todos
              </label>
              <label>
                <input
                  type="radio"
                  name="filtroEstado"
                  value="con-nota"
                  checked={filtroEstado === 'con-nota'}
                  onChange={() => setFiltroEstado('con-nota')}
                />
                Solo con nota
              </label>
              <label>
                <input
                  type="radio"
                  name="filtroEstado"
                  value="sin-nota"
                  checked={filtroEstado === 'sin-nota'}
                  onChange={() => setFiltroEstado('sin-nota')}
                />
                Solo sin nota
              </label>
            </div>

            <div className="gestion-toolbar__actions">
              <button
                className="btn btn-success"
                onClick={exportarPlanillaCalificaciones}
                disabled={!selectedAsignacionId || !selectedPeriodoId || estudiantes.length === 0}
                title="Exportar planilla de calificaciones a Excel"
              >
                <span className="material-icons">download</span>
                Exportar Notas
              </button>
              
              <button
                className="btn btn-success"
                onClick={exportarPlanillaFallas}
                disabled={!selectedAsignacionId || !selectedPeriodoId || estudiantes.length === 0}
                title="Exportar planilla de fallas a Excel"
              >
                <span className="material-icons">download</span>
                Exportar Fallas
              </button>

              <label className="btn btn-outline file-input-label">
                <span className="material-icons">upload</span>
                Importar Notas
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImportarCalificaciones}
                  style={{ display: 'none' }}
                  disabled={!puedeEditarNotas || !selectedAsignacionId || !selectedPeriodoId}
                />
              </label>

              <label className="btn btn-outline file-input-label">
                <span className="material-icons">upload</span>
                Importar Fallas
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleImportarFallas}
                  style={{ display: 'none' }}
                  disabled={!puedeEditarNotas || !selectedAsignacionId || !selectedPeriodoId}
                />
              </label>

              <button
                className="btn btn-primary"
                onClick={guardarNotasSeleccionadas}
                disabled={!puedeEditarNotas || guardandoTodo}
              >
                {guardandoTodo ? 'Guardando…' : 'Guardar todo'}
              </button>
            </div>
          </div>

          {!!mensajeBloqueo && (
            <div className="alert alert-info">
              {mensajeBloqueo}
            </div>
          )}

          {cargandoEstudiantes ? (
            <div className="loading">Cargando estudiantes…</div>
          ) : estudiantesFiltrados.length ? (
            <div className="tabla-notas">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Estudiante</th>
                    <th>Nota (0.0 – 5.0)</th>
                    <th>Fallas</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {estudiantesFiltrados.map((estudiante, index) => {
                    const notaBaja = estudiante.calificacion_actual !== undefined && estudiante.calificacion_actual !== null && estudiante.calificacion_actual < 3;
                    const notaAlta = estudiante.calificacion_actual !== undefined && estudiante.calificacion_actual !== null && estudiante.calificacion_actual >= 4.5;
                    const totalFallas = estudiante.total_fallas ?? 0;
                    const fallasJustificadas = estudiante.total_fallas_justificadas ?? 0;
                    const fallasInjustificadas = estudiante.total_fallas_injustificadas ?? Math.max(totalFallas - fallasJustificadas, 0);

                    return (
                      <tr key={estudiante.id_persona}>
                        <td>{index + 1}</td>
                        <td>
                          <div className="estudiante-info">
                            {estudiante.foto && <img src={estudiante.foto} alt={estudiante.nombre} />}
                            <div>
                              <strong>{estudiante.nombre} {estudiante.apellido}</strong>
                                <span>ID interno: {estudiante.id_persona}</span>
                                <span>Documento: {estudiante.numeroIdentificacion || 'No registrado'}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <input
                            type="text"
                            value={estudiante.notaEditable}
                            onChange={(event) => handleNotaInputChange(estudiante.id_persona, event.target.value)}
                            disabled={!puedeEditarNotas}
                            className={[
                              notaBaja ? 'nota-baja' : '',
                              notaAlta ? 'nota-alta' : '',
                              estudiante.error ? 'input-error' : '',
                            ].join(' ').trim()}
                            placeholder="–"
                          />
                          {estudiante.error && <small className="input-error-message">{estudiante.error}</small>}
                        </td>
                        <td>
                          <div className="fallas-info">
                            <span className="fallas-pill fallas-pill__total">Total: {totalFallas}</span>
                            <span className="fallas-pill fallas-pill__justificadas">Justificadas: {fallasJustificadas}</span>
                            <span className="fallas-pill fallas-pill__injustificadas">Injustificadas: {fallasInjustificadas}</span>
                          </div>
                        </td>
                        <td>
                          <div className="acciones-buttons">
                            <button
                              className="btn btn-outline"
                              type="button"
                              onClick={() => handleOpenFallasModal(estudiante)}
                              disabled={!asignacionSeleccionada || !periodoSeleccionado || fallasModal.submitting}
                            >
                              Fallas
                            </button>
                            <button
                              className="btn btn-secondary"
                              onClick={() => guardarNota(estudiante)}
                              disabled={!puedeEditarNotas || estudiante.estaGuardando}
                            >
                              {estudiante.estaGuardando ? 'Guardando…' : 'Guardar'}
                            </button>
                          </div>
                          {estudiante.ultimaActualizacion && (
                            <small className="ultima-actualizacion">
                              Actualizado {estudiante.ultimaActualizacion.toLocaleTimeString()}
                            </small>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="alert alert-info">No hay estudiantes que coincidan con los filtros actuales.</div>
          )}
        </section>
      )}

      {fallasModal.visible && fallasModal.estudiante && (
        <div className="fallas-modal-overlay" role="dialog" aria-modal="true">
          <div className="fallas-modal">
            <button
              type="button"
              className="fallas-modal__close"
              onClick={handleCloseFallasModal}
              aria-label="Cerrar"
            >
              ×
            </button>
            <h3>Fallas de {fallasModal.estudiante.nombre} {fallasModal.estudiante.apellido}</h3>
            {periodoSeleccionado && (
              <p className="fallas-modal__subtitle">
                Período: {periodoSeleccionado.nombre_periodo}
                {periodoFechaInicio && periodoFechaFin && (
                  <span> • {periodoFechaInicio} — {periodoFechaFin}</span>
                )}
              </p>
            )}

            {fallasModal.error && <div className="alert alert-error">{fallasModal.error}</div>}
            {!fallasModal.estudiante.id_calificacion && (
              <div className="alert alert-warning">
                Guarda una nota para este estudiante antes de registrar fallas.
              </div>
            )}

            <div className="fallas-form">
              <label htmlFor="fallas-fecha">Fecha de la falla</label>
              <input
                id="fallas-fecha"
                type="date"
                value={fallasForm.fecha}
                min={periodoFechaInicio || undefined}
                max={periodoFechaFin || undefined}
                onChange={(event) => setFallasForm((prev) => ({ ...prev, fecha: event.target.value }))}
                disabled={fallasModal.submitting || !fallasModal.estudiante.id_calificacion}
              />

              <label htmlFor="fallas-tipo">Tipo de falla</label>
              <select
                id="fallas-tipo"
                value={fallasForm.esJustificada ? 'justificada' : 'injustificada'}
                onChange={(event) =>
                  setFallasForm((prev) => ({
                    ...prev,
                    esJustificada: event.target.value === 'justificada',
                  }))
                }
                disabled={fallasModal.submitting || !fallasModal.estudiante.id_calificacion}
              >
                <option value="injustificada">Injustificada</option>
                <option value="justificada">Justificada</option>
              </select>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleRegistrarFalla}
                disabled={fallasModal.submitting || !fallasModal.estudiante.id_calificacion}
              >
                {fallasModal.submitting ? 'Procesando…' : 'Registrar falla'}
              </button>
            </div>

            <div className="fallas-list">
              {fallasModal.loading ? (
                <div className="loading">Cargando fallas…</div>
              ) : fallasModal.fallas.length ? (
                fallasModal.fallas.map((falla) => (
                  <div
                    key={falla.id_falla}
                    className={`falla-item ${falla.es_justificada ? 'falla-item--justificada' : 'falla-item--injustificada'}`}
                  >
                    <div>
                      <strong>{formatearFechaCorta(falla.fecha_falla)}</strong>
                      <span>{falla.es_justificada ? 'Justificada' : 'Injustificada'}</span>
                    </div>
                    <button
                      type="button"
                      className="btn btn-link"
                      onClick={() => handleEliminarFalla(falla.id_falla)}
                      disabled={fallasModal.submitting}
                    >
                      Eliminar
                    </button>
                  </div>
                ))
              ) : (
                <div className="fallas-empty">No hay fallas registradas en este período.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReporteNotasPanel;


