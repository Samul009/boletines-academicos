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
      // Datos de ejemplo para desarrollo
      setNotasData([
        { periodo: 'Primer Período', total_notas: 450, promedio_general: 3.8, aprobados: 380, reprobados: 70, nota_minima: 1.0, nota_maxima: 5.0 },
        { periodo: 'Segundo Período', total_notas: 420, promedio_general: 4.1, aprobados: 360, reprobados: 60, nota_minima: 1.2, nota_maxima: 5.0 },
        { periodo: 'Tercer Período', total_notas: 390, promedio_general: 4.0, aprobados: 340, reprobados: 50, nota_minima: 1.5, nota_maxima: 5.0 }
      ]);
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
      // Datos de ejemplo para desarrollo
      setEstudiantesData([
        { grado: 'Sexto', total_estudiantes: 85, estudiantes_activos: 82, estudiantes_inactivos: 3 },
        { grado: 'Séptimo', total_estudiantes: 78, estudiantes_activos: 75, estudiantes_inactivos: 3 },
        { grado: 'Octavo', total_estudiantes: 92, estudiantes_activos: 88, estudiantes_inactivos: 4 },
        { grado: 'Noveno', total_estudiantes: 87, estudiantes_activos: 84, estudiantes_inactivos: 3 },
        { grado: 'Décimo', total_estudiantes: 79, estudiantes_activos: 76, estudiantes_inactivos: 3 },
        { grado: 'Once', total_estudiantes: 73, estudiantes_activos: 71, estudiantes_inactivos: 2 }
      ]);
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
      // Datos de ejemplo para desarrollo
      setAsignaturasData([
        { asignatura: 'Matemáticas', total_notas: 120, promedio: 4.2, excelente: 35, bueno: 45, aceptable: 25, deficiente: 15 },
        { asignatura: 'Español', total_notas: 118, promedio: 4.0, excelente: 28, bueno: 50, aceptable: 30, deficiente: 10 },
        { asignatura: 'Ciencias', total_notas: 115, promedio: 3.8, excelente: 22, bueno: 48, aceptable: 32, deficiente: 13 },
        { asignatura: 'Sociales', total_notas: 112, promedio: 3.9, excelente: 25, bueno: 47, aceptable: 28, deficiente: 12 },
        { asignatura: 'Inglés', total_notas: 110, promedio: 3.7, excelente: 20, bueno: 45, aceptable: 30, deficiente: 15 }
      ]);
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
      // Datos de ejemplo para desarrollo
      setResumenData({
        total_estudiantes: 494,
        total_notas: 1260,
        promedio_general: 3.9,
        tasa_aprobacion: 87.5,
        anio_lectivo_actual: '2024'
      });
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