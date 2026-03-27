import React, { useState, useEffect } from 'react';
import { useApi } from '../../hooks/useApi';
import './AnalyticsModule.css';

interface NotasStats {
  periodo: string;
  total_notas: number;
  promedio_general: number;
  aprobados: number;
  reprobados: number;
  nota_minima: number;
  nota_maxima: number;
}

interface EstudiantesStats {
  grado: string;
  total_estudiantes: number;
  estudiantes_activos: number;
  estudiantes_inactivos: number;
}

interface AsignaturaStats {
  asignatura: string;
  total_notas: number;
  promedio: number;
  excelente: number;
  bueno: number;
  aceptable: number;
  deficiente: number;
}

interface ResumenGeneral {
  total_estudiantes: number;
  total_notas: number;
  promedio_general: number;
  tasa_aprobacion: number;
  anio_lectivo_actual: string;
}

const AnalyticsModule: React.FC = () => {
  const { get } = useApi();
  const [notasData, setNotasData] = useState<NotasStats[]>([]);
  const [estudiantesData, setEstudiantesData] = useState<EstudiantesStats[]>([]);
  const [asignaturasData, setAsignaturasData] = useState<AsignaturaStats[]>([]);
  const [resumenData, setResumenData] = useState<ResumenGeneral | null>(null);
  const [isLoadingNotas, setIsLoadingNotas] = useState(true);
  const [isLoadingEstudiantes, setIsLoadingEstudiantes] = useState(true);
  const [isLoadingAsignaturas, setIsLoadingAsignaturas] = useState(true);
  const [isLoadingResumen, setIsLoadingResumen] = useState(true);

  useEffect(() => {
    loadNotasStats();
    loadEstudiantesStats();
    loadAsignaturasStats();
    loadResumenGeneral();
  }, []);

  const loadNotasStats = async () => {
    setIsLoadingNotas(true);
    try {
      const data = await get('/analytics/notas-por-periodo');
      setNotasData(data || []);
    } catch (error) {
      console.error('Error cargando estadísticas de notas:', error);
      setNotasData([]);
    } finally {
      setIsLoadingNotas(false);
    }
  };

  const loadEstudiantesStats = async () => {
    setIsLoadingEstudiantes(true);
    try {
      const data = await get('/analytics/estudiantes-por-grado');
      setEstudiantesData(data || []);
    } catch (error) {
      console.error('Error cargando estadísticas de estudiantes:', error);
      setEstudiantesData([]);
    } finally {
      setIsLoadingEstudiantes(false);
    }
  };

  const loadAsignaturasStats = async () => {
    setIsLoadingAsignaturas(true);
    try {
      const data = await get('/analytics/rendimiento-asignaturas');
      setAsignaturasData(data || []);
    } catch (error) {
      console.error('Error cargando estadísticas de asignaturas:', error);
      setAsignaturasData([]);
    } finally {
      setIsLoadingAsignaturas(false);
    }
  };

  const loadResumenGeneral = async () => {
    setIsLoadingResumen(true);
    try {
      const data = await get('/analytics/resumen-general');
      setResumenData(data);
    } catch (error) {
      console.error('Error cargando resumen general:', error);
      setResumenData(null);
    } finally {
      setIsLoadingResumen(false);
    }
  };

  const getMaxValue = (data: number[]) => Math.max(...data);

  const renderNotasChart = () => {
    if (isLoadingNotas) {
      return <div className="chart-loading">Cargando datos de notas...</div>;
    }

    const maxNotas = getMaxValue(notasData.map(d => d.total_notas));

    return (
      <div className="chart-container">
        <div className="chart-bars">
          {notasData.map((item, index) => (
            <div key={index} className="bar-group">
              <div className="bar-container">
                <div 
                  className="bar bar-primary"
                  style={{ height: `${(item.total_notas / maxNotas) * 100}%` }}
                  title={`${item.total_notas} notas - Promedio: ${item.promedio_general}`}
                >
                  <span className="bar-value">{item.total_notas}</span>
                </div>
              </div>
              <div className="bar-label">{item.periodo}</div>
              <div className="bar-details">
                <small>Promedio: {item.promedio_general}</small>
                <small>Aprobados: {item.aprobados}</small>
                <small>Reprobados: {item.reprobados}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderEstudiantesChart = () => {
    if (isLoadingEstudiantes) {
      return <div className="chart-loading">Cargando datos de estudiantes...</div>;
    }

    const maxEstudiantes = getMaxValue(estudiantesData.map(d => d.total_estudiantes));

    return (
      <div className="chart-container">
        <div className="chart-bars">
          {estudiantesData.map((item, index) => (
            <div key={index} className="bar-group">
              <div className="bar-container">
                <div 
                  className="bar bar-success"
                  style={{ height: `${(item.total_estudiantes / maxEstudiantes) * 100}%` }}
                  title={`${item.total_estudiantes} estudiantes en ${item.grado}`}
                >
                  <span className="bar-value">{item.total_estudiantes}</span>
                </div>
              </div>
              <div className="bar-label">{item.grado}</div>
              <div className="bar-details">
                <small>Activos: {item.estudiantes_activos}</small>
                <small>Inactivos: {item.estudiantes_inactivos}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderAsignaturasChart = () => {
    if (isLoadingAsignaturas) {
      return <div className="chart-loading">Cargando rendimiento por asignaturas...</div>;
    }

    const maxPromedio = 5.0; // Escala de 1 a 5

    return (
      <div className="chart-container">
        <div className="chart-bars">
          {asignaturasData.map((item, index) => (
            <div key={index} className="bar-group">
              <div className="bar-container">
                <div 
                  className="bar bar-warning"
                  style={{ height: `${(item.promedio / maxPromedio) * 100}%` }}
                  title={`${item.asignatura}: Promedio ${item.promedio}`}
                >
                  <span className="bar-value">{item.promedio}</span>
                </div>
              </div>
              <div className="bar-label">{item.asignatura}</div>
              <div className="bar-details">
                <small>Excelente: {item.excelente}</small>
                <small>Deficiente: {item.deficiente}</small>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="analytics-module">
      {/* Header */}
      <div className="analytics-header">
        <div className="analytics-header-left">
          <button className="back-button" onClick={() => window.history.back()}>
            <span className="material-icons">arrow_back</span>
            Volver
          </button>
          <div className="analytics-title">
            <h1>
              <span className="material-icons">analytics</span>
              Analíticas del Sistema
            </h1>
            <p>Estadísticas y métricas del rendimiento académico</p>
          </div>
        </div>
      </div>

      {/* Contenido principal */}
      <div className="analytics-content">
        {/* Gráfico de Notas por Período */}
        <div className="analytics-card">
          <div className="card-header">
            <div className="card-title">
              <span className="material-icons">grade</span>
              <h2>Notas por Período Académico</h2>
            </div>
            <p className="card-subtitle">
              Distribución de calificaciones y rendimiento académico por período
            </p>
          </div>
          <div className="card-content">
            {renderNotasChart()}
          </div>
        </div>

        {/* Gráfico de Estudiantes por Grado */}
        <div className="analytics-card">
          <div className="card-header">
            <div className="card-title">
              <span className="material-icons">school</span>
              <h2>Estudiantes por Grado</h2>
            </div>
            <p className="card-subtitle">
              Distribución de estudiantes activos e inactivos por grado académico
            </p>
          </div>
          <div className="card-content">
            {renderEstudiantesChart()}
          </div>
        </div>

        {/* Gráfico de Rendimiento por Asignaturas */}
        <div className="analytics-card">
          <div className="card-header">
            <div className="card-title">
              <span className="material-icons">subject</span>
              <h2>Rendimiento por Asignaturas</h2>
            </div>
            <p className="card-subtitle">
              Promedio de calificaciones por asignatura (Top 5)
            </p>
          </div>
          <div className="card-content">
            {renderAsignaturasChart()}
          </div>
        </div>

        {/* Resumen de métricas */}
        <div className="analytics-summary">
          <div className="summary-card">
            <div className="summary-icon">
              <span className="material-icons">groups</span>
            </div>
            <div className="summary-content">
              <h3>Total Estudiantes</h3>
              <p className="summary-value">
                {isLoadingResumen ? '...' : resumenData?.total_estudiantes || 0}
              </p>
              <small>Estudiantes activos</small>
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-icon">
              <span className="material-icons">assignment</span>
            </div>
            <div className="summary-content">
              <h3>Total Notas</h3>
              <p className="summary-value">
                {isLoadingResumen ? '...' : resumenData?.total_notas || 0}
              </p>
              <small>Calificaciones registradas</small>
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-icon">
              <span className="material-icons">assessment</span>
            </div>
            <div className="summary-content">
              <h3>Promedio General</h3>
              <p className="summary-value">
                {isLoadingResumen ? '...' : resumenData?.promedio_general || '0.0'}
              </p>
              <small>Promedio del sistema</small>
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-icon">
              <span className="material-icons">check_circle</span>
            </div>
            <div className="summary-content">
              <h3>Tasa de Aprobación</h3>
              <p className="summary-value">
                {isLoadingResumen ? '...' : `${resumenData?.tasa_aprobacion || 0}%`}
              </p>
              <small>Estudiantes aprobados</small>
            </div>
          </div>

          <div className="summary-card">
            <div className="summary-icon">
              <span className="material-icons">event</span>
            </div>
            <div className="summary-content">
              <h3>Año Lectivo</h3>
              <p className="summary-value">
                {isLoadingResumen ? '...' : resumenData?.anio_lectivo_actual || 'N/A'}
              </p>
              <small>Período actual</small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AnalyticsModule;