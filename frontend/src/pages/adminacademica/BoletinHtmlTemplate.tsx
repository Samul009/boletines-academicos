import React, { ForwardedRef, forwardRef } from 'react';
import './BoletinHtmlTemplate.css';
import boletinStylesRaw from './BoletinHtmlTemplate.css?raw';

export const boletinHtmlStyles = boletinStylesRaw;

type BoletinAsignatura = {
  asignatura: string;
  nota?: string;
  desempeno?: string;
  intensidad_horaria?: number | null;
  fallas_justificadas?: number | null;
  fallas_injustificadas?: number | null;
};

type BoletinEstudiante = {
  nombre_completo: string;
  numero_identificacion?: string | null;
  codigo_matricula?: string | null;
  asignaturas: BoletinAsignatura[];
  promedio?: string;
  recomendacion?: string | null;
};

type BoletinEquivalencia = {
  calificacion: string;
  abreviatura: string;
  recomendacion?: string | null;
  rango: string;
};

type BoletinFirmas = {
  director?: {
    nombre?: string | null;
    cargo?: string | null;
  };
  rector?: {
    nombre?: string | null;
    cargo?: string | null;
  };
};

export interface BoletinContext {
  institucion: {
    nombre?: string | null;
    subtitulo?: string | null;
    resolucion?: string | null;
    identificacion?: string | null;
    dane?: string | null;
    direccion?: string | null;
    telefono?: string | null;
    ciudad?: string | null;
    logo_izquierdo?: string | null;
    logo_derecho?: string | null;
  };
  grupo: {
    codigo?: string | null;
    grado?: string | null;
    nivel?: string | null;
    jornada?: string | null;
    anio?: string | null;
  };
  periodo: {
    nombre?: string | null;
    estado?: string | null;
    fecha_inicio?: string | null;
    fecha_fin?: string | null;
  };
  fecha_generacion?: string | null;
  total_intensidad?: number | null;
  equivalencias?: BoletinEquivalencia[];
  firmas?: BoletinFirmas;
  estudiantes: BoletinEstudiante[];
}

interface BoletinHtmlTemplateProps {
  context: BoletinContext;
  className?: string;
}

const PLACEHOLDER_LOGO_LEFT =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Crect fill='%234CAF50' width='100' height='100' rx='8'/%3E%3C/svg%3E";

const PLACEHOLDER_LOGO_RIGHT =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'%3E%3Ccircle fill='%234A90E2' cx='50' cy='50' r='48'/%3E%3C/svg%3E";

const getUpper = (value?: string | null) => (value ? value.toUpperCase() : '');

const getPeriodoRango = (fechaInicio?: string | null, fechaFin?: string | null) => {
  if (!fechaInicio && !fechaFin) {
    return '';
  }
  if (fechaInicio && fechaFin) {
    return `${fechaInicio} – ${fechaFin}`;
  }
  return fechaInicio || fechaFin || '';
};

const buildContacto = (direccion?: string | null, telefono?: string | null, ciudad?: string | null) => {
  return [direccion, telefono, ciudad].filter(Boolean).join(' ');
};

const buildFirmaTexto = (nombre?: string | null, cargo?: string | null) => {
  const parts = [nombre, cargo].filter(Boolean);
  return parts.length ? parts.join('\n') : cargo || '';
};

const BoletinHtmlTemplate = forwardRef<HTMLDivElement, BoletinHtmlTemplateProps>(
  ({ context, className }, ref: ForwardedRef<HTMLDivElement>) => {
    const {
      institucion,
      grupo,
      periodo,
      estudiantes,
      equivalencias = [],
      total_intensidad,
      firmas,
      fecha_generacion,
    } = context;

    const institucionInfo = institucion || {};
    const grupoInfo = grupo || {};
    const periodoInfo = periodo || {};
    const estudiantesLista = Array.isArray(estudiantes) ? estudiantes : [];

    const logoIzquierdo = institucionInfo.logo_izquierdo || PLACEHOLDER_LOGO_LEFT;
    const logoDerecho = institucionInfo.logo_derecho || PLACEHOLDER_LOGO_RIGHT;

    const contacto = buildContacto(
      institucionInfo.direccion,
      institucionInfo.telefono,
      institucionInfo.ciudad,
    );
    const periodoRango = getPeriodoRango(periodoInfo.fecha_inicio, periodoInfo.fecha_fin);

    return (
      <div ref={ref} className={`boletin-html-root ${className ?? ''}`}>
        {estudiantesLista.map((estudiante, index) => {
          const intensidadTotalEstudiante = estudiante.asignaturas.reduce((acc, asignatura) => {
            const valor = asignatura.intensidad_horaria || 0;
            return acc + (Number.isFinite(valor) ? Number(valor) : 0);
          }, 0);
          const intensidadMostrar =
            typeof total_intensidad === 'number' && !Number.isNaN(total_intensidad)
              ? total_intensidad
              : intensidadTotalEstudiante;

          const recomendacionTexto =
            estudiante.recomendacion && estudiante.recomendacion.trim().length > 0
              ? estudiante.recomendacion
              : 'Debe seguir trabajando en las diferentes asignaturas.';

          return (
            <React.Fragment key={`${estudiante.nombre_completo}-${index}`}>
              <div className="boletin-page">
                <div className="boletin-document">
                  <div className="boletin-header">
                    <div className="boletin-logo">
                      <img src={logoIzquierdo} alt="Logo institución" />
                    </div>
                    <div className="boletin-header-center">
                      <div className="boletin-header-title">
                        {institucionInfo.nombre || 'INSTITUCIÓN EDUCATIVA'}
                      </div>
                      {institucionInfo.subtitulo && (
                        <div className="boletin-header-subtitle">{institucionInfo.subtitulo}</div>
                      )}
                      <div className="boletin-header-info">
                        {institucionInfo.resolucion && <div>{institucionInfo.resolucion}</div>}
                        <div>
                          {[institucionInfo.identificacion, institucionInfo.dane]
                            .filter(Boolean)
                            .join(' • ')}
                        </div>
                        <strong>BOLETÍN DE CALIFICACIONES – {grupoInfo.anio || ''}</strong>
                      </div>
                    </div>
                    <div className="boletin-logo">
                      <img src={logoDerecho} alt="Logo complementario" />
                    </div>
                  </div>

                  <table className="boletin-info-table">
                    <tbody>
                      <tr>
                        <td className="boletin-info-label">GRADO:</td>
                        <td>{getUpper(grupoInfo.grado)}</td>
                        <td className="boletin-info-label">JORNADA:</td>
                        <td>{getUpper(grupoInfo.jornada)}</td>
                      </tr>
                      <tr>
                        <td className="boletin-info-label">NIVEL:</td>
                        <td>{getUpper(grupoInfo.nivel)}</td>
                        <td colSpan={2}></td>
                      </tr>
                      <tr>
                        <td colSpan={3} className="boletin-info-large">
                          NOMBRES Y APELLIDOS: {getUpper(estudiante.nombre_completo)}
                        </td>
                        <td className="boletin-info-label" style={{ textAlign: 'right' }}>
                          PERÍODO: {getUpper(periodoInfo.nombre)}
                        </td>
                      </tr>
                      <tr>
                        <td className="boletin-info-label">IDENTIFICACIÓN:</td>
                        <td>{estudiante.numero_identificacion || ''}</td>
                        <td className="boletin-info-label">MATRÍCULA:</td>
                        <td>{estudiante.codigo_matricula || ''}</td>
                      </tr>
                      {periodoRango && (
                        <tr>
                          <td className="boletin-info-label">FECHA PERÍODO:</td>
                          <td colSpan={3}>{periodoRango}</td>
                        </tr>
                      )}
                    </tbody>
                  </table>

                  <div className="boletin-table-wrapper">
                    <table className="boletin-table">
                      <thead>
                        <tr>
                          <th colSpan={2}>ÁREAS / ASIGNATURAS</th>
                          <th>I.H.</th>
                          <th>
                            <strong>1P</strong>
                            <br />
                            <strong>25%</strong>
                          </th>
                          <th>
                            <strong>2P</strong>
                            <br />
                            <strong>25%</strong>
                          </th>
                          <th>
                            <strong>3P</strong>
                            <br />
                            <strong>25%</strong>
                          </th>
                          <th>
                            <strong>4P</strong>
                            <br />
                            <strong>25%</strong>
                          </th>
                          <th colSpan={2}>
                            <strong>DESEMPEÑO</strong>
                            <br />
                            <strong>PERÍODO</strong>
                          </th>
                          <th colSpan={2}>
                            <div style={{ borderBottom: '1px solid #999', padding: '4px' }}>
                              <strong>ACUMULADO FINAL</strong>
                            </div>
                            <div style={{ display: 'flex' }}>
                              <div
                                style={{
                                  flex: 1,
                                  borderRight: '1px solid #999',
                                  padding: '4px',
                                  textAlign: 'center',
                                }}
                              >
                                PRO.
                              </div>
                              <div style={{ flex: 1, padding: '4px', textAlign: 'center' }}>DESEMPEÑO</div>
                            </div>
                          </th>
                          <th>NJ</th>
                          <th>FJ</th>
                        </tr>
                      </thead>
                      <tbody>
                        {estudiante.asignaturas.map((asignatura, asignaturaIndex) => {
                          const nota = asignatura.nota || '';
                          const desempeno = asignatura.desempeno || '';
                          const fallasInjustificadas =
                            typeof asignatura.fallas_injustificadas === 'number'
                              ? asignatura.fallas_injustificadas
                              : '';
                          const fallasJustificadas =
                            typeof asignatura.fallas_justificadas === 'number'
                              ? asignatura.fallas_justificadas
                              : '';

                          return (
                            <tr key={`${asignatura.asignatura}-${asignaturaIndex}`}>
                              <td colSpan={2} className="boletin-subject-col">
                                {asignatura.asignatura}
                              </td>
                              <td className="boletin-intensity-col">
                                {asignatura.intensidad_horaria ?? ''}
                              </td>
                              <td>{nota}</td>
                              <td></td>
                              <td></td>
                              <td></td>
                              <td colSpan={2}>{desempeno}</td>
                              <td>{nota}</td>
                              <td>{desempeno}</td>
                              <td>{fallasInjustificadas}</td>
                              <td>{fallasJustificadas}</td>
                            </tr>
                          );
                        })}
                        <tr className="boletin-total-row">
                          <td colSpan={2} className="boletin-subject-col">
                            TOTAL
                          </td>
                          <td className="boletin-intensity-col">
                            {intensidadMostrar}
                          </td>
                          <td colSpan={8} style={{ textAlign: 'left', paddingLeft: '5px', fontSize: '9px' }}>
                            NJ: Fallas no Justificadas - FJ: Fallas Justificadas
                          </td>
                          <td></td>
                          <td></td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <div className="boletin-promedio">
                    Promedio del período: {estudiante.promedio || ''}
                  </div>
                  {fecha_generacion && (
                    <div style={{ fontSize: '10px', marginTop: '4px' }}>
                      Fecha de generación: {fecha_generacion}
                    </div>
                  )}

                  <div className="boletin-separator" />

                  <table className="boletin-recommendation">
                    <tbody>
                      <tr>
                        <td className="boletin-recommendation-title">
                          RECOMENDACIONES DIRECTOR(A) DE GRUPO:
                        </td>
                        <td>{recomendacionTexto}</td>
                      </tr>
                    </tbody>
                  </table>

                  <div className="boletin-separator" />

                  <div className="boletin-scale-title">TABLA DE EQUIVALENCIAS</div>
                  <table className="boletin-scale-table">
                    <thead>
                      <tr>
                        <th>CALIFICACIÓN</th>
                        <th>ABREVIATURA</th>
                        <th>RECOMENDACIÓN</th>
                        <th>ESCALA</th>
                      </tr>
                    </thead>
                    <tbody>
                      {equivalencias.map((item, equivalenciaIndex) => (
                        <tr key={`${item.calificacion}-${equivalenciaIndex}`}>
                          <td>{item.calificacion}</td>
                          <td>{item.abreviatura}</td>
                          <td>{item.recomendacion || ''}</td>
                          <td>{item.rango}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  <div className="boletin-footer">
                    <div className="boletin-signature-line">
                      _______________________________
                      <br />
                      {buildFirmaTexto(
                        firmas?.director?.nombre,
                        firmas?.director?.cargo || 'Director de Grupo'
                      ).split('\n').map((line, idxLine) => (
                        <React.Fragment key={`dir-${idxLine}`}>
                          {line}
                          <br />
                        </React.Fragment>
                      ))}
                    </div>
                    <div className="boletin-signature-line">
                      _______________________________
                      <br />
                      {buildFirmaTexto(
                        firmas?.rector?.nombre,
                        firmas?.rector?.cargo || 'Rector(a)'
                      ).split('\n').map((line, idxLine) => (
                        <React.Fragment key={`rect-${idxLine}`}>
                          {line}
                          <br />
                        </React.Fragment>
                      ))}
                    </div>
                  </div>

                  {contacto && <div className="boletin-footer-contact">{contacto}</div>}
                </div>
              </div>
              {index < estudiantes.length - 1 && <div className="boletin-page-break" />}
            </React.Fragment>
          );
        })}
      </div>
    );
  }
);

BoletinHtmlTemplate.displayName = 'BoletinHtmlTemplate';

export default BoletinHtmlTemplate;

