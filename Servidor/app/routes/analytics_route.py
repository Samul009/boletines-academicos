from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import text, func, extract
from ..core.database import get_db
from ..models.models import Nota, Estudiante, AnioLectivo, PeriodoAcademico
from typing import List, Dict, Any
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.get("/analytics/notas-por-periodo")
async def get_notas_por_periodo(db: Session = Depends(get_db)):
    """
    Obtiene estadísticas de notas agrupadas por período académico
    """
    try:
        # Query para obtener estadísticas de notas por período
        query = text("""
            SELECT 
                p.nombre as periodo,
                COUNT(n.id_nota) as total_notas,
                ROUND(AVG(n.nota), 2) as promedio_general,
                COUNT(CASE WHEN n.nota >= 3.0 THEN 1 END) as aprobados,
                COUNT(CASE WHEN n.nota < 3.0 THEN 1 END) as reprobados,
                MIN(n.nota) as nota_minima,
                MAX(n.nota) as nota_maxima
            FROM nota n
            INNER JOIN periodo p ON n.id_periodo = p.id_periodo
            WHERE n.fecha_eliminacion IS NULL 
            AND p.fecha_eliminacion IS NULL
            GROUP BY p.id_periodo, p.nombre
            ORDER BY p.nombre
        """)
        
        result = db.execute(query)
        data = []
        
        for row in result:
            data.append({
                "periodo": row.periodo,
                "total_notas": row.total_notas,
                "promedio_general": float(row.promedio_general) if row.promedio_general else 0.0,
                "aprobados": row.aprobados,
                "reprobados": row.reprobados,
                "nota_minima": float(row.nota_minima) if row.nota_minima else 0.0,
                "nota_maxima": float(row.nota_maxima) if row.nota_maxima else 0.0
            })
        
        return data
        
    except Exception as e:
        logger.error(f"Error obteniendo estadísticas de notas por período: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error interno del servidor: {str(e)}")

@router.get("/analytics/estudiantes-por-grado")
async def get_estudiantes_por_grado(db: Session = Depends(get_db)):
    """
    Obtiene estadísticas de estudiantes agrupadas por grado
    """
    try:
        query = text("""
            SELECT 
                g.nombre as grado,
                COUNT(e.id_estudiante) as total_estudiantes,
                COUNT(CASE WHEN e.estado = 'activo' THEN 1 END) as estudiantes_activos,
                COUNT(CASE WHEN e.estado = 'inactivo' THEN 1 END) as estudiantes_inactivos
            FROM estudiante e
            INNER JOIN grado g ON e.id_grado = g.id_grado
            WHERE e.fecha_eliminacion IS NULL 
            AND g.fecha_eliminacion IS NULL
            GROUP BY g.id_grado, g.nombre
            ORDER BY g.nombre
        """)
        
        result = db.execute(query)
        data = []
        
        for row in result:
            data.append({
                "grado": row.grado,
                "total_estudiantes": row.total_estudiantes,
                "estudiantes_activos": row.estudiantes_activos,
                "estudiantes_inactivos": row.estudiantes_inactivos
            })
        
        return data
        
    except Exception as e:
        logger.error(f"Error obteniendo estadísticas de estudiantes por grado: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error interno del servidor: {str(e)}")

@router.get("/analytics/rendimiento-asignaturas")
async def get_rendimiento_asignaturas(db: Session = Depends(get_db)):
    """
    Obtiene el rendimiento académico por asignatura
    """
    try:
        query = text("""
            SELECT 
                a.nombre as asignatura,
                COUNT(n.id_nota) as total_notas,
                ROUND(AVG(n.nota), 2) as promedio,
                COUNT(CASE WHEN n.nota >= 4.5 THEN 1 END) as excelente,
                COUNT(CASE WHEN n.nota >= 3.5 AND n.nota < 4.5 THEN 1 END) as bueno,
                COUNT(CASE WHEN n.nota >= 3.0 AND n.nota < 3.5 THEN 1 END) as aceptable,
                COUNT(CASE WHEN n.nota < 3.0 THEN 1 END) as deficiente
            FROM nota n
            INNER JOIN asignatura a ON n.id_asignatura = a.id_asignatura
            WHERE n.fecha_eliminacion IS NULL 
            AND a.fecha_eliminacion IS NULL
            GROUP BY a.id_asignatura, a.nombre
            HAVING COUNT(n.id_nota) > 0
            ORDER BY promedio DESC
            LIMIT 10
        """)
        
        result = db.execute(query)
        data = []
        
        for row in result:
            data.append({
                "asignatura": row.asignatura,
                "total_notas": row.total_notas,
                "promedio": float(row.promedio) if row.promedio else 0.0,
                "excelente": row.excelente,
                "bueno": row.bueno,
                "aceptable": row.aceptable,
                "deficiente": row.deficiente
            })
        
        return data
        
    except Exception as e:
        logger.error(f"Error obteniendo rendimiento por asignaturas: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error interno del servidor: {str(e)}")

@router.get("/analytics/resumen-general")
async def get_resumen_general(db: Session = Depends(get_db)):
    """
    Obtiene un resumen general del sistema
    """
    try:
        # Total de estudiantes activos
        total_estudiantes = db.query(func.count(Estudiante.id_estudiante))\
            .filter(Estudiante.fecha_eliminacion.is_(None))\
            .filter(Estudiante.estado == 'activo')\
            .scalar() or 0
        
        # Total de notas registradas
        total_notas = db.query(func.count(Nota.id_nota))\
            .filter(Nota.fecha_eliminacion.is_(None))\
            .scalar() or 0
        
        # Promedio general del sistema
        promedio_general = db.query(func.avg(Nota.nota))\
            .filter(Nota.fecha_eliminacion.is_(None))\
            .scalar() or 0.0
        
        # Tasa de aprobación
        notas_aprobadas = db.query(func.count(Nota.id_nota))\
            .filter(Nota.fecha_eliminacion.is_(None))\
            .filter(Nota.nota >= 3.0)\
            .scalar() or 0
        
        tasa_aprobacion = (notas_aprobadas / total_notas * 100) if total_notas > 0 else 0
        
        # Año lectivo actual
        anio_actual = db.query(AnioLectivo)\
            .filter(AnioLectivo.fecha_eliminacion.is_(None))\
            .first()
        
        return {
            "total_estudiantes": total_estudiantes,
            "total_notas": total_notas,
            "promedio_general": round(float(promedio_general), 2),
            "tasa_aprobacion": round(tasa_aprobacion, 1),
            "anio_lectivo_actual": anio_actual.anio if anio_actual else "No definido"
        }
        
    except Exception as e:
        logger.error(f"Error obteniendo resumen general: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Error interno del servidor: {str(e)}")