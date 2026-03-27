from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import text
import pandas as pd
import io
from datetime import datetime
from typing import Optional

from ..core.database import get_db
from ..core.security import get_current_user
from ..models.models import Usuario, Calificacion, Falla, DocenteAsignatura, Asignatura, Persona, PeriodoAcademico

router = APIRouter(prefix="/reportes", tags=["Reportes"])

@router.get("/exportar-planilla")
async def exportar_planilla(
    docente_asignatura_id: int = Query(..., description="ID de la asignación docente-asignatura"),
    periodo_id: int = Query(..., description="ID del período académico"),
    tipo: str = Query(..., description="Tipo de planilla: 'calificaciones' o 'fallas'"),
    current_user: Usuario = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Exporta una planilla de calificaciones o fallas en formato Excel
    """
    try:
        # Verificar que la asignación existe
        asignacion = db.query(DocenteAsignatura).filter(
            DocenteAsignatura.id_docente_asignatura == docente_asignatura_id
        ).first()
        
        if not asignacion:
            raise HTTPException(status_code=404, detail="Asignación no encontrada")

        # Obtener información del período
        periodo = db.query(PeriodoAcademico).filter(PeriodoAcademico.id_periodo == periodo_id).first()
        if not periodo:
            raise HTTPException(status_code=404, detail="Período no encontrado")

        # Obtener asignatura
        asignatura = db.query(Asignatura).filter(
            Asignatura.id_asignatura == asignacion.id_asignatura
        ).first()

        if tipo == "calificaciones":
            return await exportar_planilla_calificaciones(
                db, docente_asignatura_id, periodo_id, asignatura, periodo
            )
        elif tipo == "fallas":
            return await exportar_planilla_fallas(
                db, docente_asignatura_id, periodo_id, asignatura, periodo
            )
        else:
            raise HTTPException(status_code=400, detail="Tipo de planilla no válido")

    except Exception as e:
        print(f"Error exportando planilla: {e}")
        raise HTTPException(status_code=500, detail=f"Error al exportar planilla: {str(e)}")

async def exportar_planilla_calificaciones(
    db: Session, 
    docente_asignatura_id: int, 
    periodo_id: int, 
    asignatura, 
    periodo
):
    """Exporta planilla de calificaciones"""
    
    # Query para obtener estudiantes con sus calificaciones
    query = text("""
        SELECT DISTINCT
            p.id_persona,
            p.primer_nombre,
            p.segundo_nombre,
            p.apellido,
            p.numero_identificacion,
            c.calificacion_numerica,
            c.id_calificacion
        FROM persona p
        INNER JOIN matricula m ON p.id_persona = m.id_persona
        INNER JOIN grupo g ON m.id_grupo = g.id_grupo
        INNER JOIN docente_asignatura da ON g.id_grupo = da.id_grupo
        LEFT JOIN calificacion c ON (
            p.id_persona = c.id_persona 
            AND da.id_asignatura = c.id_asignatura 
            AND c.id_periodo = :periodo_id
        )
        WHERE da.id_docente_asignatura = :docente_asignatura_id
        ORDER BY p.primer_nombre, p.apellido
    """)
    
    result = db.execute(query, {
        "docente_asignatura_id": docente_asignatura_id,
        "periodo_id": periodo_id
    })
    
    estudiantes = result.fetchall()
    
    # Crear DataFrame
    data = []
    for estudiante in estudiantes:
        nombre_completo = f"{estudiante.primer_nombre or ''} {estudiante.segundo_nombre or ''}".strip()
        nombre_completo += f" {estudiante.apellido or ''}"
        
        data.append({
            'ID_Persona': estudiante.id_persona,
            'Nombre_Completo': nombre_completo.strip(),
            'Numero_Identificacion': estudiante.numero_identificacion or '',
            'Calificacion': estudiante.calificacion_numerica if estudiante.calificacion_numerica is not None else '',
            'ID_Calificacion': estudiante.id_calificacion or ''
        })
    
    df = pd.DataFrame(data)
    
    # Crear archivo Excel en memoria
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, sheet_name='Calificaciones', index=False)
        
        # Agregar información adicional
        info_df = pd.DataFrame({
            'Campo': ['Asignatura', 'Período', 'Fecha_Exportación'],
            'Valor': [asignatura.nombre if asignatura else 'N/A', 
                     periodo.nombre if periodo else 'N/A',
                     datetime.now().strftime('%Y-%m-%d %H:%M:%S')]
        })
        info_df.to_excel(writer, sheet_name='Información', index=False)
    
    output.seek(0)
    
    filename = f"Calificaciones_{asignatura.nombre if asignatura else 'Asignatura'}_{periodo.nombre if periodo else 'Periodo'}_{datetime.now().strftime('%Y%m%d')}.xlsx"
    
    return StreamingResponse(
        io.BytesIO(output.read()),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

async def exportar_planilla_fallas(
    db: Session, 
    docente_asignatura_id: int, 
    periodo_id: int, 
    asignatura, 
    periodo
):
    """Exporta planilla de fallas"""
    
    # Query para obtener estudiantes con sus fallas
    query = text("""
        SELECT DISTINCT
            p.id_persona,
            p.primer_nombre,
            p.segundo_nombre,
            p.apellido,
            p.numero_identificacion,
            f.fecha_falla,
            f.es_justificada,
            f.id_falla
        FROM persona p
        INNER JOIN matricula m ON p.id_persona = m.id_persona
        INNER JOIN grupo g ON m.id_grupo = g.id_grupo
        INNER JOIN docente_asignatura da ON g.id_grupo = da.id_grupo
        LEFT JOIN calificacion c ON (
            p.id_persona = c.id_persona 
            AND da.id_asignatura = c.id_asignatura 
            AND c.id_periodo = :periodo_id
        )
        LEFT JOIN falla f ON c.id_calificacion = f.id_calificacion
        WHERE da.id_docente_asignatura = :docente_asignatura_id
        ORDER BY p.primer_nombre, p.apellido, f.fecha_falla
    """)
    
    result = db.execute(query, {
        "docente_asignatura_id": docente_asignatura_id,
        "periodo_id": periodo_id
    })
    
    estudiantes = result.fetchall()
    
    # Crear DataFrame
    data = []
    for estudiante in estudiantes:
        nombre_completo = f"{estudiante.primer_nombre or ''} {estudiante.segundo_nombre or ''}".strip()
        nombre_completo += f" {estudiante.apellido or ''}"
        
        data.append({
            'ID_Persona': estudiante.id_persona,
            'Nombre_Completo': nombre_completo.strip(),
            'Numero_Identificacion': estudiante.numero_identificacion or '',
            'Fecha_Falla': estudiante.fecha_falla.strftime('%Y-%m-%d') if estudiante.fecha_falla else '',
            'Es_Justificada': 'Sí' if estudiante.es_justificada else 'No' if estudiante.fecha_falla else '',
            'ID_Falla': estudiante.id_falla or ''
        })
    
    df = pd.DataFrame(data)
    
    # Crear archivo Excel en memoria
    output = io.BytesIO()
    with pd.ExcelWriter(output, engine='openpyxl') as writer:
        df.to_excel(writer, sheet_name='Fallas', index=False)
        
        # Agregar información adicional
        info_df = pd.DataFrame({
            'Campo': ['Asignatura', 'Período', 'Fecha_Exportación'],
            'Valor': [asignatura.nombre if asignatura else 'N/A', 
                     periodo.nombre if periodo else 'N/A',
                     datetime.now().strftime('%Y-%m-%d %H:%M:%S')]
        })
        info_df.to_excel(writer, sheet_name='Información', index=False)
    
    output.seek(0)
    
    filename = f"Fallas_{asignatura.nombre if asignatura else 'Asignatura'}_{periodo.nombre if periodo else 'Periodo'}_{datetime.now().strftime('%Y%m%d')}.xlsx"
    
    return StreamingResponse(
        io.BytesIO(output.read()),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f"attachment; filename={filename}"}
    )

@router.post("/importar-planilla")
async def importar_planilla(
    file: UploadFile = File(...),
    docente_asignatura_id: int = Query(...),
    periodo_id: int = Query(...),
    tipo: str = Query(...),
    current_user: Usuario = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    Importa una planilla de calificaciones o fallas desde Excel
    """
    try:
        # Verificar que el archivo es Excel
        if not file.filename.endswith(('.xlsx', '.xls')):
            raise HTTPException(status_code=400, detail="El archivo debe ser un Excel (.xlsx o .xls)")

        # Leer el archivo Excel
        contents = await file.read()
        df = pd.read_excel(io.BytesIO(contents))

        if tipo == "calificaciones":
            return await importar_planilla_calificaciones(
                db, df, docente_asignatura_id, periodo_id, current_user
            )
        elif tipo == "fallas":
            return await importar_planilla_fallas(
                db, df, docente_asignatura_id, periodo_id, current_user
            )
        else:
            raise HTTPException(status_code=400, detail="Tipo de planilla no válido")

    except Exception as e:
        print(f"Error importando planilla: {e}")
        raise HTTPException(status_code=500, detail=f"Error al importar planilla: {str(e)}")

async def importar_planilla_calificaciones(
    db: Session, 
    df: pd.DataFrame, 
    docente_asignatura_id: int, 
    periodo_id: int, 
    current_user: Usuario
):
    """Importa planilla de calificaciones"""
    
    # Verificar columnas requeridas
    required_columns = ['ID_Persona', 'Calificacion']
    missing_columns = [col for col in required_columns if col not in df.columns]
    if missing_columns:
        raise HTTPException(
            status_code=400, 
            detail=f"Faltan columnas requeridas: {', '.join(missing_columns)}"
        )

    # Obtener información de la asignación
    asignacion = db.query(DocenteAsignatura).filter(
        DocenteAsignatura.id_docente_asignatura == docente_asignatura_id
    ).first()
    
    if not asignacion:
        raise HTTPException(status_code=404, detail="Asignación no encontrada")

    procesados = 0
    errores = []

    for index, row in df.iterrows():
        try:
            id_persona = int(row['ID_Persona'])
            calificacion = row['Calificacion']
            
            # Saltar filas vacías
            if pd.isna(calificacion) or calificacion == '':
                continue
                
            calificacion = float(calificacion)
            
            # Validar rango de calificación
            if calificacion < 0 or calificacion > 5:
                errores.append(f"Fila {index + 2}: Calificación fuera de rango (0-5)")
                continue

            # Buscar calificación existente
            calificacion_existente = db.query(Calificacion).filter(
                Calificacion.id_persona == id_persona,
                Calificacion.id_asignatura == asignacion.id_asignatura,
                Calificacion.id_periodo == periodo_id
            ).first()

            if calificacion_existente:
                # Actualizar calificación existente
                calificacion_existente.calificacion_numerica = calificacion
                calificacion_existente.id_usuario = current_user.id_usuario
            else:
                # Crear nueva calificación
                nueva_calificacion = Calificacion(
                    id_persona=id_persona,
                    id_asignatura=asignacion.id_asignatura,
                    id_periodo=periodo_id,
                    id_anio_lectivo=asignacion.id_anio_lectivo,
                    id_usuario=current_user.id_usuario,
                    calificacion_numerica=calificacion
                )
                db.add(nueva_calificacion)

            procesados += 1

        except Exception as e:
            errores.append(f"Fila {index + 2}: {str(e)}")

    db.commit()

    return {
        "procesados": procesados,
        "errores": errores,
        "mensaje": f"Se procesaron {procesados} registros correctamente"
    }

async def importar_planilla_fallas(
    db: Session, 
    df: pd.DataFrame, 
    docente_asignatura_id: int, 
    periodo_id: int, 
    current_user: Usuario
):
    """Importa planilla de fallas"""
    
    # Verificar columnas requeridas
    required_columns = ['ID_Persona', 'Fecha_Falla', 'Es_Justificada']
    missing_columns = [col for col in required_columns if col not in df.columns]
    if missing_columns:
        raise HTTPException(
            status_code=400, 
            detail=f"Faltan columnas requeridas: {', '.join(missing_columns)}"
        )

    # Obtener información de la asignación
    asignacion = db.query(DocenteAsignatura).filter(
        DocenteAsignatura.id_docente_asignatura == docente_asignatura_id
    ).first()
    
    if not asignacion:
        raise HTTPException(status_code=404, detail="Asignación no encontrada")

    procesados = 0
    errores = []

    for index, row in df.iterrows():
        try:
            id_persona = int(row['ID_Persona'])
            fecha_falla = row['Fecha_Falla']
            es_justificada = row['Es_Justificada']
            
            # Saltar filas vacías
            if pd.isna(fecha_falla) or fecha_falla == '':
                continue
                
            # Convertir fecha
            if isinstance(fecha_falla, str):
                fecha_falla = datetime.strptime(fecha_falla, '%Y-%m-%d').date()
            
            # Convertir es_justificada
            es_justificada = str(es_justificada).lower() in ['sí', 'si', 'yes', 'true', '1']

            # Buscar calificación del estudiante
            calificacion = db.query(Calificacion).filter(
                Calificacion.id_persona == id_persona,
                Calificacion.id_asignatura == asignacion.id_asignatura,
                Calificacion.id_periodo == periodo_id
            ).first()

            if not calificacion:
                errores.append(f"Fila {index + 2}: No se encontró calificación para el estudiante")
                continue

            # Verificar si ya existe la falla
            falla_existente = db.query(Falla).filter(
                Falla.id_calificacion == calificacion.id_calificacion,
                Falla.fecha_falla == fecha_falla
            ).first()

            if not falla_existente:
                # Crear nueva falla
                nueva_falla = Falla(
                    id_calificacion=calificacion.id_calificacion,
                    id_persona=id_persona,
                    id_asignatura=asignacion.id_asignatura,
                    fecha_falla=fecha_falla,
                    es_justificada=es_justificada
                )
                db.add(nueva_falla)
                procesados += 1

        except Exception as e:
            errores.append(f"Fila {index + 2}: {str(e)}")

    db.commit()

    return {
        "procesados": procesados,
        "errores": errores,
        "mensaje": f"Se procesaron {procesados} registros correctamente"
    }