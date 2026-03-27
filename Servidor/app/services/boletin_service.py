from __future__ import annotations

from datetime import datetime
from io import BytesIO
from pathlib import Path
from typing import Dict, List, Tuple
import base64
import mimetypes
import tempfile

from docxtpl import DocxTemplate
from docx2pdf import convert as docx2pdf_convert
from fastapi import HTTPException, status
from sqlalchemy import and_, or_
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.models import (
    AnioLectivo,
    Asignatura,
    Calificacion,
    DocenteAsignatura,
    Falla,
    Grado,
    GradoAsignatura,
    Grupo,
    Jornada,
    Matricula,
    PeriodoAcademico,
    Persona,
)


def _get_template_path() -> Path:
    settings = get_settings()
    template_path = Path(settings.BOLETIN_TEMPLATE_PATH)
    if not template_path.exists():
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"No se encontró la plantilla de boletín configurada en '{template_path}'."
        )
    return template_path


def _calcular_desempeno(nota: float | None) -> str:
    if nota is None:
        return ""
    if nota >= 4.5:
        return "SUPERIOR"
    if nota >= 4.0:
        return "ALTO"
    if nota >= 3.0:
        return "BÁSICO"
    return "BAJO"


def _formatear_fecha(fecha: datetime | None, formato: str = "%d/%m/%Y") -> str:
    if not fecha:
        return ""
    if isinstance(fecha, datetime):
        return fecha.strftime(formato)
    return fecha.strftime(formato)


def _normalizar_estado(valor: str | None) -> str:
    if not valor:
        return ""
    return valor.lower()


def _resolver_logo_source(valor: str | None) -> str | None:
    if not valor:
        return None

    valor = valor.strip()
    if not valor:
        return None

    if valor.startswith("data:"):
        return valor

    if valor.startswith("http://") or valor.startswith("https://"):
        return valor

    if valor.startswith("/"):
        return valor

    ruta = Path(valor)
    if not ruta.is_absolute():
        base_dir = Path(__file__).resolve().parent.parent.parent
        ruta = base_dir / valor

    if not ruta.exists() or not ruta.is_file():
        return None

    mime_type, _ = mimetypes.guess_type(ruta.name)
    if not mime_type:
        mime_type = "image/png"

    try:
        contenido = ruta.read_bytes()
    except OSError:
        return None

    encoded = base64.b64encode(contenido).decode("ascii")
    return f"data:{mime_type};base64,{encoded}"


def obtener_contexto_boletin(
    db: Session,
    grupo_id: int,
    periodo_id: int,
) -> Dict:
    settings = get_settings()
    grupo: Grupo | None = db.get(Grupo, grupo_id)
    if not grupo or grupo.fecha_eliminacion is not None:
        raise HTTPException(status_code=404, detail="Grupo no encontrado")

    periodo: PeriodoAcademico | None = db.get(PeriodoAcademico, periodo_id)
    if not periodo or periodo.fecha_eliminacion is not None:
        raise HTTPException(status_code=404, detail="Período no encontrado")

    if periodo.id_anio_lectivo != grupo.id_anio_lectivo:
        raise HTTPException(status_code=400, detail="El período seleccionado no pertenece al año lectivo del grupo")

    anio: AnioLectivo | None = db.get(AnioLectivo, grupo.id_anio_lectivo)
    grado: Grado | None = db.get(Grado, grupo.id_grado)
    jornada: Jornada | None = db.get(Jornada, grupo.id_jornada) if getattr(grupo, "id_jornada", None) else None

    estudiantes_rows = (
        db.query(Persona, Matricula)
        .join(Matricula, Matricula.id_persona == Persona.id_persona)
        .filter(
            Matricula.id_grupo == grupo_id,
            Matricula.id_anio_lectivo == grupo.id_anio_lectivo,
            Matricula.activo.is_(True),
            Matricula.fecha_eliminacion.is_(None),
            Persona.fecha_eliminacion.is_(None)
        )
        .order_by(Persona.apellido.asc(), Persona.nombre.asc())
        .all()
    )

    if not estudiantes_rows:
        raise HTTPException(status_code=400, detail="No hay estudiantes matriculados en el grupo seleccionado")

    estudiante_ids = [persona.id_persona for persona, _ in estudiantes_rows]

    # Asignaturas asignadas al grupo (incluyendo asignaciones por grado sin grupo específico)
    asignaciones_crudas: List[DocenteAsignatura] = (
        db.query(DocenteAsignatura)
        .join(Asignatura)
        .filter(
            DocenteAsignatura.fecha_eliminacion.is_(None),
            DocenteAsignatura.id_anio_lectivo == grupo.id_anio_lectivo,
            or_(
                DocenteAsignatura.id_grupo == grupo_id,
                and_(
                    DocenteAsignatura.id_grupo.is_(None),
                    DocenteAsignatura.id_grado == grupo.id_grado,
                )
            )
        )
        .all()
    )

    if not asignaciones_crudas:
        raise HTTPException(status_code=400, detail="No hay asignaturas asignadas a este grupo para el año lectivo seleccionado")

    # Consolidar asignaciones por asignatura, prefiriendo la específica del grupo si existe
    asignaciones_por_asignatura: Dict[int, DocenteAsignatura] = {}
    for asignacion in asignaciones_crudas:
        key = asignacion.id_asignatura
        actual = asignaciones_por_asignatura.get(key)
        if actual is None:
            asignaciones_por_asignatura[key] = asignacion
            continue

        # Si el actual es general (sin grupo) y el nuevo es específico, reemplazar
        if actual.id_grupo is None and asignacion.id_grupo == grupo_id:
            asignaciones_por_asignatura[key] = asignacion
            continue

        # Si ambos son específicos, mantener el primero (evita duplicados exactos)
        # En caso de que el nuevo sea general y ya exista uno específico, ignorarlo
        # Si ambos son generales, mantener el primero

    asignaciones = list(asignaciones_por_asignatura.values())
    asignaciones.sort(key=lambda asig: asig.asignatura.nombre_asignatura.strip().lower())

    asignatura_ids = [asig.id_asignatura for asig in asignaciones]

    calificaciones = (
        db.query(Calificacion)
        .filter(
            Calificacion.id_periodo == periodo_id,
            Calificacion.id_anio_lectivo == grupo.id_anio_lectivo,
            Calificacion.id_asignatura.in_(asignatura_ids),
            Calificacion.id_persona.in_(estudiante_ids),
            Calificacion.fecha_eliminacion.is_(None)
        )
        .all()
    )

    calificacion_map: Dict[Tuple[int, int], float] = {
        (calificacion.id_persona, calificacion.id_asignatura): calificacion.calificacion_numerica
        for calificacion in calificaciones
        if calificacion.calificacion_numerica is not None
    }

    fallas = (
        db.query(Falla)
        .filter(
            Falla.id_persona.in_(estudiante_ids),
            Falla.id_asignatura.in_(asignatura_ids),
            Falla.fecha_eliminacion.is_(None),
            Falla.fecha_falla >= periodo.fecha_inicio,
            Falla.fecha_falla <= periodo.fecha_fin
        )
        .all()
    )

    fallas_map: Dict[Tuple[int, int], Dict[str, int]] = {}
    for falla in fallas:
        key = (falla.id_persona, falla.id_asignatura)
        bucket = fallas_map.setdefault(key, {"justificadas": 0, "injustificadas": 0})
        if falla.es_justificada:
            bucket["justificadas"] += 1
        else:
            bucket["injustificadas"] += 1

    grado_asignaturas = (
        db.query(GradoAsignatura)
        .filter(
            GradoAsignatura.id_grado == grupo.id_grado,
            GradoAsignatura.id_anio_lectivo == grupo.id_anio_lectivo,
            GradoAsignatura.fecha_eliminacion.is_(None)
        )
        .all()
    )
    intensidad_map = {
        ga.id_asignatura: ga.intensidad_horaria for ga in grado_asignaturas
    }

    estudiantes_context: List[Dict] = []
    total_intensidad = 0
    for persona, matricula in estudiantes_rows:
        asignaturas_estudiante: List[Dict] = []
        notas_acumuladas: List[float] = []

        for asignacion in asignaciones:
            asignatura: Asignatura = asignacion.asignatura
            nota = calificacion_map.get((persona.id_persona, asignacion.id_asignatura))
            if nota is not None:
                notas_acumuladas.append(nota)

            fallas_info = fallas_map.get((persona.id_persona, asignacion.id_asignatura), {"justificadas": 0, "injustificadas": 0})

            asignaturas_estudiante.append({
                "asignatura": asignatura.nombre_asignatura,
                "nota": f"{nota:.1f}" if nota is not None else "",
                "desempeno": _calcular_desempeno(nota),
                "intensidad_horaria": intensidad_map.get(asignacion.id_asignatura, asignatura.intensidad_horaria or 1),
                "fallas_justificadas": fallas_info["justificadas"],
                "fallas_injustificadas": fallas_info["injustificadas"],
            })

        promedio = sum(notas_acumuladas) / len(notas_acumuladas) if notas_acumuladas else 0

        intensidad_total_estudiante = sum(
            asignatura.get("intensidad_horaria", 0) or 0 for asignatura in asignaturas_estudiante
        )
        total_intensidad = max(total_intensidad, intensidad_total_estudiante)

        estudiantes_context.append({
            "nombre_completo": f"{persona.apellido} {persona.nombre}",
            "primer_nombre": persona.nombre.split()[0] if persona.nombre else persona.nombre,
            "segundo_nombre": " ".join(persona.nombre.split()[1:]) if persona and len(persona.nombre.split()) > 1 else "",
            "apellido": persona.apellido,
            "numero_identificacion": persona.numero_identificacion,
            "codigo_matricula": getattr(matricula, "codigo_matricula", getattr(matricula, "id_matricula", "")),
            "asignaturas": asignaturas_estudiante,
            "promedio": f"{promedio:.1f}" if notas_acumuladas else "",
            "recomendacion": "",
        })

    estudiantes_context.sort(key=lambda e: e["nombre_completo"])

    context = {
        "institucion": {
            "nombre": settings.INSTITUCION_NOMBRE,
            "subtitulo": settings.INSTITUCION_SUBTITULO,
            "resolucion": settings.INSTITUCION_RESOLUCION,
            "identificacion": settings.INSTITUCION_IDENTIFICACION,
            "dane": settings.INSTITUCION_DANE,
            "direccion": settings.INSTITUCION_DIRECCION,
            "telefono": settings.INSTITUCION_TELEFONO,
            "ciudad": settings.INSTITUCION_CIUDAD,
            "logo_izquierdo": _resolver_logo_source(settings.INSTITUCION_LOGO_IZQUIERDO),
            "logo_derecho": _resolver_logo_source(settings.INSTITUCION_LOGO_DERECHO),
        },
        "grupo": {
            "codigo": grupo.codigo_grupo,
            "grado": grado.nombre_grado if grado else "",
            "nivel": grado.nivel if grado else "",
            "jornada": jornada.nombre if jornada else "",
            "anio": anio.anio if anio else "",
        },
        "periodo": {
            "nombre": periodo.nombre_periodo,
            "estado": periodo.estado,
            "fecha_inicio": _formatear_fecha(periodo.fecha_inicio),
            "fecha_fin": _formatear_fecha(periodo.fecha_fin),
        },
        "fecha_generacion": datetime.now().strftime("%d/%m/%Y %H:%M"),
        "firmas": {
            "director": {
                "nombre": settings.FIRMA_DIRECTOR_NOMBRE,
                "cargo": settings.FIRMA_DIRECTOR_CARGO,
            },
            "rector": {
                "nombre": settings.FIRMA_RECTOR_NOMBRE,
                "cargo": settings.FIRMA_RECTOR_CARGO,
            },
        },
        "equivalencias": [
            {
                "calificacion": "SUPERIOR",
                "abreviatura": "SU",
                "recomendacion": "",
                "rango": "4.5 - 5.0 (90% a 100%)",
            },
            {
                "calificacion": "ALTO",
                "abreviatura": "AL",
                "recomendacion": "",
                "rango": "4.0 – 4.49 (80% a 89.9%)",
            },
            {
                "calificacion": "BÁSICO",
                "abreviatura": "BA",
                "recomendacion": "",
                "rango": "3.0 – 3.99 (60% a 79.9%)",
            },
            {
                "calificacion": "BAJO",
                "abreviatura": "BJ",
                "recomendacion": "",
                "rango": "0.0 – 2.99 (10% a 59.9%)",
            },
        ],
        "total_intensidad": total_intensidad,
        "estudiantes": estudiantes_context,
    }

    return context

def _render_docx(context: Dict) -> BytesIO:
    template_path = _get_template_path()
    doc = DocxTemplate(str(template_path))
    doc.render(context)
    buffer = BytesIO()
    doc.save(buffer)
    buffer.seek(0)
    return buffer


def generar_boletin_docx(db: Session, grupo_id: int, periodo_id: int) -> Tuple[BytesIO, str]:
    context = obtener_contexto_boletin(db, grupo_id, periodo_id)
    buffer = _render_docx(context)

    periodo_nombre = context["periodo"]["nombre"]
    grupo_codigo = context["grupo"]["codigo"]
    filename = f"Boletines_{grupo_codigo}_{periodo_nombre}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.docx"

    buffer.seek(0)
    return buffer, filename


def generar_boletin_pdf(db: Session, grupo_id: int, periodo_id: int) -> Tuple[BytesIO, str]:
    context = obtener_contexto_boletin(db, grupo_id, periodo_id)
    docx_buffer = _render_docx(context)

    with tempfile.TemporaryDirectory() as tmpdir:
        tmpdir_path = Path(tmpdir)
        docx_path = tmpdir_path / "boletin.docx"
        pdf_path = tmpdir_path / "boletin.pdf"

        docx_path.write_bytes(docx_buffer.getvalue())

        try:
            docx2pdf_convert(str(docx_path), str(pdf_path))
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=(
                    "No se pudo convertir el boletín a PDF. "
                    "Verifica que Microsoft Word o LibreOffice esté instalado en el servidor."
                ),
            ) from exc

        if not pdf_path.exists():
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="La generación del boletín no produjo un archivo PDF.",
            )

        buffer = BytesIO(pdf_path.read_bytes())
        buffer.seek(0)

    periodo_nombre = context["periodo"]["nombre"]
    grupo_codigo = context["grupo"]["codigo"]
    filename = f"Boletines_{grupo_codigo}_{periodo_nombre}_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"

    return buffer, filename


