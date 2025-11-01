import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useApi } from '../../hooks/useApi';
import { usePermissions } from '../../hooks/usePermissions';
import { useAppContext } from '../../context';
import './GenerarBoletines.css';

type OpcionBasica = {
  id: number;
  nombre: string;
};

interface PeriodoItem {
  id_periodo: number;
  nombre_periodo: string;
  estado: string;
  fecha_inicio: string;
  fecha_fin: string;
}

interface GrupoItem {
  id_grupo: number;
  codigo_grupo: string;
  id_grado: number;
  id_jornada?: number | null;
  id_anio_lectivo: number;
  id_usuario_director?: number | null;
}

interface MensajeEstado {
  tipo: 'error' | 'info' | 'success';
  texto: string;
}

const normalizarEstado = (valor: any): string => {
  if (!valor) return '';
  if (typeof valor === 'string') return valor.toLowerCase();
  if (typeof valor === 'object') {
    if (typeof valor.estado === 'string') return valor.estado.toLowerCase();
    if (typeof valor.nombre === 'string') return valor.nombre.toLowerCase();
  }
  return '';
};

const GenerarBoletines: React.FC = () => {
  const { get } = useApi();
  const permissions = usePermissions();
  const { state } = useAppContext();
  const location = useLocation();
  const navigate = useNavigate();

  const apiBaseUrl = useMemo(() => {
    const base = state.systemInfo?.apiUrl || import.meta.env.VITE_API_URL || 'http://localhost:8000';
    return base.replace(/\/$/, '');
  }, [state.systemInfo?.apiUrl]);

  const canOverridePeriodo = permissions.canOverridePeriodo();
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const urlGradoId = searchParams.get('grado');
  const urlAnioId = searchParams.get('anio');
  const urlJornadaId = searchParams.get('jornada');
  const urlGrupoId = searchParams.get('grupo');
  const urlPeriodoId = searchParams.get('periodo');

  const [grados, setGrados] = useState<OpcionBasica[]>([]);
  const [jornadas, setJornadas] = useState<OpcionBasica[]>([]);
  const [aniosLectivos, setAniosLectivos] = useState<OpcionBasica[]>([]);
  const [grupos, setGrupos] = useState<GrupoItem[]>([]);
  const [periodos, setPeriodos] = useState<PeriodoItem[]>([]);

  const [selectedGrado, setSelectedGrado] = useState<number | null>(null);
  const [selectedJornada, setSelectedJornada] = useState<number | null>(null);
  const [selectedAnioLectivo, setSelectedAnioLectivo] = useState<number | null>(null);
  const [selectedGrupo, setSelectedGrupo] = useState<number | null>(null);
  const [selectedPeriodo, setSelectedPeriodo] = useState<number | null>(null);

  const [loadingFiltros, setLoadingFiltros] = useState<boolean>(false);
  const [descargando, setDescargando] = useState<boolean>(false);
  const [previsualizando, setPrevisualizando] = useState<boolean>(false);
  const [mensaje, setMensaje] = useState<MensajeEstado | null>(null);
  const [busquedaEstudiante, setBusquedaEstudiante] = useState<string>('');
  const [estudiantesPrevia, setEstudiantesPrevia] = useState<string[]>([]);
  const [busquedaEstudiante, setBusquedaEstudiante] = useState<string>('');
  const [estudiantesPrevia, setEstudiantesPrevia] = useState<string[]>([]);

  const prefillAppliedRef = useRef({
    anio: false,
    grado: false,
    jornada: false,
    grupo: false,
    periodo: false,
  });

  useEffect(() => {
    const cargarDatosIniciales = async () => {
      setLoadingFiltros(true);
      try {
        const [gradosData, jornadasData, aniosData] = await Promise.all([
          get('/grados'),
          get('/jornadas'),
          get('/aniolectivo'),
        ]);

        setGrados((gradosData || []).filter((g: any) => !g.fecha_eliminacion).map((g: any) => ({
          id: g.id_grado,
          nombre: g.nombre_grado,
        })));

        setJornadas((jornadasData || []).filter((j: any) => !j.fecha_eliminacion).map((j: any) => ({
          id: j.id_jornada,
          nombre: j.nombre_jornada || j.nombre,
        })));

        setAniosLectivos((aniosData || []).filter((a: any) => !a.fecha_eliminacion).map((a: any) => ({
          id: a.id_anio_lectivo,
          nombre: String(a.anio || a.nombre || a.id_anio_lectivo),
        })));
      } catch (error) {
        console.error('Error cargando filtros iniciales', error);
        setMensaje({ tipo: 'error', texto: 'No fue posible cargar la información inicial.' });
      } finally {
        setLoadingFiltros(false);
      }
    };

    cargarDatosIniciales();
  }, [get]);

  useEffect(() => {
    if (!prefillAppliedRef.current.anio && urlAnioId && aniosLectivos.length) {
      const match = aniosLectivos.find((a) => a.id === Number(urlAnioId));
      if (match) {
        setSelectedAnioLectivo(match.id);
        prefillAppliedRef.current.anio = true;
      }
    }
  }, [aniosLectivos, urlAnioId]);

  useEffect(() => {
    if (!prefillAppliedRef.current.grado && urlGradoId && grados.length) {
      const match = grados.find((g) => g.id === Number(urlGradoId));
      if (match) {
        setSelectedGrado(match.id);
        prefillAppliedRef.current.grado = true;
      }
    }
  }, [grados, urlGradoId]);

  useEffect(() => {
    if (!prefillAppliedRef.current.jornada && urlJornadaId && jornadas.length) {
      const match = jornadas.find((j) => j.id === Number(urlJornadaId));
      if (match) {
        setSelectedJornada(match.id);
        prefillAppliedRef.current.jornada = true;
      }
    }
  }, [jornadas, urlJornadaId]);

  useEffect(() => {
    if (!prefillAppliedRef.current.grupo && urlGrupoId && grupos.length) {
      const match = grupos.find((g) => g.id_grupo === Number(urlGrupoId));
      if (match) {
        setSelectedGrupo(match.id_grupo);
        prefillAppliedRef.current.grupo = true;
      }
    }
  }, [grupos, urlGrupoId]);

  useEffect(() => {
    if (!selectedAnioLectivo) {
      setPeriodos([]);
      setSelectedPeriodo(null);
      return;
    }

    const loadPeriodos = async () => {
      try {
        const data = await get('/periodos');
        const filtrados = (data || []).filter(
          (p: any) => p.id_anio_lectivo === selectedAnioLectivo && !p.fecha_eliminacion
        );
        setPeriodos(filtrados);

        if (filtrados.length === 0) {
          setSelectedPeriodo(null);
          return;
        }

        setSelectedPeriodo((prev) => {
          if (prev && filtrados.some((p: any) => p.id_periodo === prev)) {
            const estadoPrevio = normalizarEstado(
              filtrados.find((p: any) => p.id_periodo === prev)?.estado
            );
            if (canOverridePeriodo || estadoPrevio === 'activo') {
              return prev;
            }
          }

          if (!prefillAppliedRef.current.periodo && urlPeriodoId) {
            const match = filtrados.find((p: any) => p.id_periodo === Number(urlPeriodoId));
            if (match) {
              const estado = normalizarEstado(match.estado);
              prefillAppliedRef.current.periodo = true;
              if (canOverridePeriodo || estado === 'activo') {
                return match.id_periodo;
              }
            }
          }

          const activo = filtrados.find((p: any) => normalizarEstado(p.estado) === 'activo');
          if (activo) {
            return activo.id_periodo;
          }

          return canOverridePeriodo ? filtrados[0].id_periodo : null;
        });
      } catch (error) {
        console.error('Error cargando períodos', error);
        setPeriodos([]);
        setSelectedPeriodo(null);
      }
    };

    loadPeriodos();
  }, [canOverridePeriodo, get, selectedAnioLectivo, urlPeriodoId]);

  useEffect(() => {
    if (!selectedGrado || !selectedJornada || !selectedAnioLectivo) {
      setGrupos([]);
      setSelectedGrupo(null);
      return;
    }

    const loadGrupos = async () => {
      try {
        const data = await get(
          `/grupos?grado_id=${selectedGrado}&jornada_id=${selectedJornada}&anio_lectivo_id=${selectedAnioLectivo}`
        );
        setGrupos(data || []);

        if (data && data.length) {
          setSelectedGrupo((prev) => {
            if (prev && data.some((g: any) => g.id_grupo === prev)) {
              return prev;
            }
            return null;
          });
        } else {
          setSelectedGrupo(null);
        }
      } catch (error) {
        console.error('Error cargando grupos', error);
        setGrupos([]);
        setSelectedGrupo(null);
      }
    };

    loadGrupos();
  }, [get, selectedAnioLectivo, selectedGrado, selectedJornada]);

  useEffect(() => {
    const cargarEstudiantesBusqueda = async () => {
      if (!selectedAnioLectivo || grupos.length === 0) {
        setEstudiantesPrevia([]);
        return;
      }

      try {
        const resultados = await Promise.all(
          grupos.map(async (grupo) => {
            const data = await get(`/matriculas?grupo_id=${grupo.id_grupo}&anio_lectivo_id=${selectedAnioLectivo}&activo=true`);
            const registros = Array.isArray(data) ? data : [];
            return registros.map((entrada: any) => `${grupo.codigo_grupo}::${(entrada.estudiante_nombre || '').trim()}`);
          })
        );
        setEstudiantesPrevia(resultados.flat());
      } catch (error) {
        console.error('Error cargando estudiantes para búsqueda', error);
        setEstudiantesPrevia([]);
      }
    };

    setBusquedaEstudiante('');
    cargarEstudiantesBusqueda();
  }, [get, grupos, selectedAnioLectivo]);

  const periodoActivo = useMemo(() => {
    return periodos.find((p) => normalizarEstado(p.estado) === 'activo') || null;
  }, [periodos]);

  const periodoSeleccionado = useMemo(() => {
    return periodos.find((p) => p.id_periodo === selectedPeriodo) || null;
  }, [periodos, selectedPeriodo]);

  const grupoSeleccionado = useMemo(() => {
    return grupos.find((g) => g.id_grupo === selectedGrupo) || null;
  }, [grupos, selectedGrupo]);

  const gruposFiltrados = useMemo(() => {
    if (!busquedaEstudiante.trim()) {
      return grupos;
    }
    const termino = busquedaEstudiante.trim().toLowerCase();
    return grupos.filter((grupo) => {
      return estudiantesPrevia.some((entrada) => {
        const [codigoGrupo, nombreEstudiante] = entrada.split('::');
        if (codigoGrupo !== grupo.codigo_grupo) {
          return false;
        }
        return nombreEstudiante.toLowerCase().includes(termino);
      });
    });
  }, [grupos, estudiantesPrevia, busquedaEstudiante]);

  const puedeGenerar = useMemo(() => {
    if (!selectedGrado || !selectedJornada || !selectedAnioLectivo || !selectedGrupo || !selectedPeriodo) {
      return false;
    }

    if (canOverridePeriodo) {
      return true;
    }

    const estado = periodoSeleccionado ? normalizarEstado(periodoSeleccionado.estado) : '';
    return estado === 'activo';
  }, [canOverridePeriodo, periodoSeleccionado, selectedAnioLectivo, selectedGrado, selectedGrupo, selectedJornada, selectedPeriodo]);

  const periodoRangoTexto = useMemo(() => {
    if (!periodoSeleccionado) return '';
    const inicio = periodoSeleccionado.fecha_inicio ? new Date(periodoSeleccionado.fecha_inicio).toLocaleDateString('es-CO') : '';
    const fin = periodoSeleccionado.fecha_fin ? new Date(periodoSeleccionado.fecha_fin).toLocaleDateString('es-CO') : '';
    if (!inicio && !fin) return '';
    return `${inicio}${fin ? ` – ${fin}` : ''}`;
  }, [periodoSeleccionado]);

  const resetMensaje = () => setMensaje(null);

  const manejarCambioAnio = (valor: string) => {
    resetMensaje();
    const parsed = valor ? Number(valor) : null;
    setSelectedAnioLectivo(parsed);
    setSelectedPeriodo(null);
  };

  const manejarCambioGrado = (valor: string) => {
    resetMensaje();
    const parsed = valor ? Number(valor) : null;
    setSelectedGrado(parsed);
    setSelectedGrupo(null);
  };

  const manejarCambioJornada = (valor: string) => {
    resetMensaje();
    const parsed = valor ? Number(valor) : null;
    setSelectedJornada(parsed);
    setSelectedGrupo(null);
  };

  const manejarCambioGrupo = (valor: string) => {
    resetMensaje();
    const parsed = valor ? Number(valor) : null;
    setSelectedGrupo(parsed);
  };

  const manejarCambioPeriodo = (valor: string) => {
    resetMensaje();
    const parsed = valor ? Number(valor) : null;
    setSelectedPeriodo(parsed);
  };

  const ejecutarGeneracionDocx = async (modo: 'descarga' | 'vista-previa') => {
    if (!puedeGenerar || !selectedGrupo || !selectedPeriodo) {
      setMensaje({ tipo: 'error', texto: 'Selecciona todos los filtros requeridos.' });
      return;
    }

    setMensaje(null);
    if (modo === 'descarga') {
      setDescargando(true);
    } else {
      setPrevisualizando(true);
    }

    const token = localStorage.getItem('access_token');
    const periodoNombre = periodoSeleccionado?.nombre_periodo || 'Periodo';
    const grupoCodigo = grupoSeleccionado?.codigo_grupo || `Grupo-${selectedGrupo}`;
    const filename = `Boletines_${grupoCodigo}_${periodoNombre}.docx`;

    try {
      const response = await fetch(
        `${apiBaseUrl}/boletines/grupos/${selectedGrupo}/periodo/${selectedPeriodo}/docx`,
        {
          method: 'GET',
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            Accept: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          },
        }
      );

      if (!response.ok) {
        let errorMessage = 'No fue posible generar el boletín.';
        try {
          const payload = await response.json();
          errorMessage = payload?.detail || payload?.message || errorMessage;
        } catch {
          const text = await response.text();
          if (text) {
            errorMessage = text;
          }
        }
        throw new Error(errorMessage);
      }

      const blob = await response.blob();
      const objectUrl = window.URL.createObjectURL(blob);

      if (modo === 'descarga') {
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = filename.replace(/\s+/g, '_');
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        window.URL.revokeObjectURL(objectUrl);
        setMensaje({ tipo: 'success', texto: 'Boletines descargados exitosamente.' });
      } else {
        const nuevaVentana = window.open(objectUrl, '_blank');
        if (!nuevaVentana) {
          setMensaje({
            tipo: 'warning',
            texto: 'No se pudo abrir la vista previa. Verifica que el navegador permita ventanas emergentes. El archivo se descargará automáticamente.',
          });
          window.URL.revokeObjectURL(objectUrl);
          const link = document.createElement('a');
          link.href = objectUrl;
          link.download = filename.replace(/\s+/g, '_');
          document.body.appendChild(link);
          link.click();
          document.body.removeChild(link);
        } else {
          // Revocar el objeto después de un tiempo prudente para no interrumpir la carga.
          setTimeout(() => {
            window.URL.revokeObjectURL(objectUrl);
          }, 60_000);
          setMensaje({ tipo: 'info', texto: 'La plantilla se abrió en una nueva pestaña (se descargará automáticamente si el navegador no la puede mostrar).' });
        }
      }
    } catch (error: any) {
      console.error('Error descargando boletines', error);
      setMensaje({ tipo: 'error', texto: error?.message || 'Error generando el boletín.' });
    } finally {
      if (modo === 'descarga') {
        setDescargando(false);
      } else {
        setPrevisualizando(false);
      }
    }
  };

  const descargarBoletines = async () => ejecutarGeneracionDocx('descarga');

  const vistaPreviaBoletines = async () => ejecutarGeneracionDocx('vista-previa');

  const renderSelect = (
    label: string,
    value: number | null,
    onChange: (value: string) => void,
    opciones: OpcionBasica[] | GrupoItem[] | PeriodoItem[],
    placeholder: string,
    getOptionValue: (item: any) => number,
    getOptionLabel: (item: any) => string,
    disabled = false
  ) => (
    <label className="boletin-field">
      <span>{label}</span>
      <select
        value={value ?? ''}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled || opciones.length === 0}
      >
        <option value="">{placeholder}</option>
        {opciones.map((item) => (
          <option key={getOptionValue(item)} value={getOptionValue(item)}>
            {getOptionLabel(item)}
          </option>
        ))}
      </select>
    </label>
  );

  const periodoBloqueado =
    !canOverridePeriodo && periodoSeleccionado && normalizarEstado(periodoSeleccionado.estado) !== 'activo';

  return (
    <div className="generar-boletines">
      <div className="boletin-header">
        <div>
          <h2>Generar Boletines</h2>
          <p>Descarga la versión oficial en Word basada en la plantilla corporativa.</p>
        </div>
        {periodoActivo && (
          <div className="boletin-periodo-activo">
            <span>Período activo:</span>
            <strong>{periodoActivo.nombre_periodo}</strong>
          </div>
        )}
      </div>

      {mensaje && (
        <div className={`boletin-alert boletin-alert--${mensaje.tipo}`}>
          {mensaje.texto}
        </div>
      )}

      <div className="boletin-card">
        <h3>Filtros obligatorios</h3>
        <div className="boletin-grid">
          {renderSelect(
            'Año lectivo',
            selectedAnioLectivo,
            manejarCambioAnio,
            aniosLectivos,
            'Seleccione un año',
            (item) => item.id,
            (item) => item.nombre,
            loadingFiltros
          )}
          {renderSelect(
            'Grado',
            selectedGrado,
            manejarCambioGrado,
            grados,
            'Seleccione un grado',
            (item) => item.id,
            (item) => item.nombre,
            loadingFiltros
          )}
          {renderSelect(
            'Jornada',
            selectedJornada,
            manejarCambioJornada,
            jornadas,
            'Seleccione una jornada',
            (item) => item.id,
            (item) => item.nombre,
            loadingFiltros
          )}
          {renderSelect(
            'Grupo',
            selectedGrupo,
            manejarCambioGrupo,
            gruposFiltrados,
            'Seleccione un grupo',
            (item: GrupoItem) => item.id_grupo,
            (item: GrupoItem) => item.codigo_grupo,
            !selectedGrado || !selectedJornada || !selectedAnioLectivo
          )}
          {selectedGrado && selectedJornada && selectedAnioLectivo && grupos.length > 0 && (
            <label className="boletin-buscador">
              <span>Buscar grupo</span>
              <input
                type="search"
                placeholder="Filtrar por código de grupo"
                value={busquedaGrupo}
                onChange={(event) => setBusquedaGrupo(event.target.value)}
              />
            </label>
          )}
          {renderSelect(
            'Período',
            selectedPeriodo,
            manejarCambioPeriodo,
            periodos,
            'Seleccione un período',
            (item: PeriodoItem) => item.id_periodo,
            (item: PeriodoItem) => `${item.nombre_periodo} (${normalizarEstado(item.estado)})`,
            !selectedAnioLectivo
          )}
        </div>

        {busquedaGrupo.trim() && gruposFiltrados.length === 0 && (
          <div className="boletin-alert boletin-alert--info">
            No se encontraron grupos que coincidan con "{busquedaGrupo}".
          </div>
        )}

        {periodoBloqueado && (
          <div className="boletin-alert boletin-alert--warning">
            El período seleccionado no está activo. Solo los usuarios con permiso especial pueden generar
            boletines fuera del período activo.
          </div>
        )}

        {periodoSeleccionado && periodoRangoTexto && (
          <div className="boletin-periodo-rango">
            <span>Rango del período:</span>
            <strong>{periodoRangoTexto}</strong>
          </div>
        )}
      </div>

      <div className="boletin-acciones">
        <button
          className="btn btn-secondary"
          onClick={vistaPreviaBoletines}
          disabled={!puedeGenerar || previsualizando}
        >
          {previsualizando ? 'Generando vista previa…' : 'Vista previa'}
        </button>
        <button
          className="btn btn-primary"
          onClick={descargarBoletines}
          disabled={!puedeGenerar || descargando}
        >
          {descargando ? 'Generando archivo…' : 'Descargar Boletines'}
        </button>
        <div className="boletin-nota">
          <strong>Nota:</strong> Se descargará la plantilla Word oficial. Asegúrate de que las notas y fallas estén
          registradas antes de descargar.
        </div>
      </div>
    </div>
  );
};

export default GenerarBoletines;

