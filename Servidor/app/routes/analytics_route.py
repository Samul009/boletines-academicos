from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import func, case
from typing import List, Dict

from app.core.database import get_db
from app.models.models import (
    Calificacion,
    PeriodoAcademico,
    Matricula,
    Grupo,
    Grado,
    Asignatura,
    AnioLectivo,
    EstadoAnioLectivo,
)


router = APIRouter(prefix="/analytics", tags=["Analytics"])


def _decimal_to_float(value) -> float:
    if value is None:
        return 0.0
    try:
        return float(value)
    except (TypeError, ValueError):
        return 0.0


@router.get("/notas-por-periodo")
def notas_por_periodo(db: Session = Depends(get_db)) -> List[Dict]:
    try:
        query = (
            db.query(
                PeriodoAcademico.nombre_periodo.label("periodo"),
                func.count(Calificacion.id_calificacion).label("total_notas"),
                func.avg(Calificacion.calificacion_numerica).label("promedio_general"),
                func.sum(case((Calificacion.calificacion_numerica >= 3.0, 1), else_=0)).label("aprobados"),
                func.sum(case((Calificacion.calificacion_numerica < 3.0, 1), else_=0)).label("reprobados"),
                func.min(Calificacion.calificacion_numerica).label("nota_minima"),
                func.max(Calificacion.calificacion_numerica).label("nota_maxima"),
            )
            .join(PeriodoAcademico, Calificacion.id_periodo == PeriodoAcademico.id_periodo)
            .filter(Calificacion.fecha_eliminacion.is_(None))
            .filter(PeriodoAcademico.fecha_eliminacion.is_(None))
            .group_by(PeriodoAcademico.id_periodo, PeriodoAcademico.nombre_periodo)
            .order_by(PeriodoAcademico.fecha_inicio)
        )

        resultados = query.all()
        return [
            {
                "periodo": fila.periodo,
                "total_notas": int(fila.total_notas or 0),
                "promedio_general": round(_decimal_to_float(fila.promedio_general), 2),
                "aprobados": int(fila.aprobados or 0),
                "reprobados": int(fila.reprobados or 0),
                "nota_minima": round(_decimal_to_float(fila.nota_minima), 1),
                "nota_maxima": round(_decimal_to_float(fila.nota_maxima), 1),
            }
            for fila in resultados
        ]
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error obteniendo notas por período: {exc}") from exc


@router.get("/estudiantes-por-grado")
def estudiantes_por_grado(db: Session = Depends(get_db)) -> List[Dict]:
    try:
        query = (
            db.query(
                Grado.nombre_grado.label("grado"),
                func.count(Matricula.id_matricula).label("total_estudiantes"),
                func.sum(case((Matricula.activo.is_(True), 1), else_=0)).label("estudiantes_activos"),
                func.sum(case((Matricula.activo.is_(False), 1), else_=0)).label("estudiantes_inactivos"),
            )
            .join(Grupo, Matricula.id_grupo == Grupo.id_grupo)
            .join(Grado, Grupo.id_grado == Grado.id_grado)
            .filter(Matricula.fecha_eliminacion.is_(None))
            .filter(Grupo.fecha_eliminacion.is_(None))
            .filter(Grado.fecha_eliminacion.is_(None))
            .group_by(Grado.id_grado, Grado.nombre_grado)
            .order_by(Grado.nombre_grado)
        )

        resultados = query.all()
        return [
            {
                "grado": fila.grado,
                "total_estudiantes": int(fila.total_estudiantes or 0),
                "estudiantes_activos": int(fila.estudiantes_activos or 0),
                "estudiantes_inactivos": int(fila.estudiantes_inactivos or 0),
            }
            for fila in resultados
        ]
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error obteniendo estudiantes por grado: {exc}") from exc


@router.get("/rendimiento-asignaturas")
def rendimiento_asignaturas(db: Session = Depends(get_db)) -> List[Dict]:
    try:
        query = (
            db.query(
                Asignatura.nombre_asignatura.label("asignatura"),
                func.count(Calificacion.id_calificacion).label("total_notas"),
                func.avg(Calificacion.calificacion_numerica).label("promedio"),
                func.sum(case((Calificacion.calificacion_numerica >= 4.5, 1), else_=0)).label("excelente"),
                func.sum(case((Calificacion.calificacion_numerica.between(3.5, 4.4999), 1), else_=0)).label("bueno"),
                func.sum(case((Calificacion.calificacion_numerica.between(3.0, 3.4999), 1), else_=0)).label("aceptable"),
                func.sum(case((Calificacion.calificacion_numerica < 3.0, 1), else_=0)).label("deficiente"),
            )
            .join(Asignatura, Calificacion.id_asignatura == Asignatura.id_asignatura)
            .filter(Calificacion.fecha_eliminacion.is_(None))
            .filter(Asignatura.fecha_eliminacion.is_(None))
            .group_by(Asignatura.id_asignatura, Asignatura.nombre_asignatura)
            .having(func.count(Calificacion.id_calificacion) > 0)
            .order_by(func.avg(Calificacion.calificacion_numerica).desc())
            .limit(5)
        )

        resultados = query.all()
        return [
            {
                "asignatura": fila.asignatura,
                "total_notas": int(fila.total_notas or 0),
                "promedio": round(_decimal_to_float(fila.promedio), 2),
                "excelente": int(fila.excelente or 0),
                "bueno": int(fila.bueno or 0),
                "aceptable": int(fila.aceptable or 0),
                "deficiente": int(fila.deficiente or 0),
            }
            for fila in resultados
        ]
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error obteniendo rendimiento por asignaturas: {exc}") from exc


@router.get("/resumen-general")
def resumen_general(db: Session = Depends(get_db)) -> Dict:
    try:
        total_estudiantes = (
            db.query(func.count(Matricula.id_matricula))
            .filter(Matricula.fecha_eliminacion.is_(None))
            .filter(Matricula.activo.is_(True))
            .scalar()
            or 0
        )

        total_notas = (
            db.query(func.count(Calificacion.id_calificacion))
            .filter(Calificacion.fecha_eliminacion.is_(None))
            .scalar()
            or 0
        )

        promedio_general = (
            db.query(func.avg(Calificacion.calificacion_numerica))
            .filter(Calificacion.fecha_eliminacion.is_(None))
            .scalar()
        )

        notas_aprobadas = (
            db.query(func.count(Calificacion.id_calificacion))
            .filter(Calificacion.fecha_eliminacion.is_(None))
            .filter(Calificacion.calificacion_numerica >= 3.0)
            .scalar()
            or 0
        )

        tasa_aprobacion = (notas_aprobadas / total_notas * 100) if total_notas else 0.0

        anio_actual = (
            db.query(AnioLectivo)
            .join(EstadoAnioLectivo, AnioLectivo.estado)
            .filter(AnioLectivo.fecha_eliminacion.is_(None))
            .filter(EstadoAnioLectivo.nombre == 'activo')
            .order_by(AnioLectivo.fecha_inicio.desc())
            .first()
        )

        return {
            "total_estudiantes": int(total_estudiantes),
            "total_notas": int(total_notas),
            "promedio_general": round(_decimal_to_float(promedio_general), 2),
            "tasa_aprobacion": round(tasa_aprobacion, 1),
            "anio_lectivo_actual": anio_actual.anio if anio_actual else "No definido",
        }
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error obteniendo resumen general: {exc}") from exc

