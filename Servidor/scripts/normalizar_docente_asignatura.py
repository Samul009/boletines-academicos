"""Script de utilidad para normalizar las asignaciones de docentes.

Este script reproduce la lógica del endpoint `/docente-asignatura/normalizar`,
por lo que puede ejecutarse directamente desde consola cuando se quiera
regularizar la información sin necesidad de disponer de un token o levantar
el servidor.
"""

from __future__ import annotations

import sys
from pathlib import Path
from datetime import datetime


# Asegurar que el paquete `app` esté en el path
BASE_DIR = Path(__file__).resolve().parents[1]
sys.path.append(str(BASE_DIR))


from app.core.database import SessionLocal  # noqa: E402
from app.models.models import DocenteAsignatura, Grupo  # noqa: E402
from app.routes.Docente_asignatura_route import _expandir_asignacion_a_grupos  # noqa: E402


def normalizar_asignaciones() -> None:
    session = SessionLocal()
    try:
        asignaciones = (
            session.query(DocenteAsignatura)
            .filter(DocenteAsignatura.fecha_eliminacion.is_(None))
            .all()
        )

        actualizados = 0
        nuevos_creados = 0
        completados_campos = 0

        procesados = set()
        for asignacion in asignaciones:
            key = (
                asignacion.id_persona_docente,
                asignacion.id_asignatura,
                asignacion.id_grado,
                asignacion.id_anio_lectivo,
            )
            if key in procesados:
                continue

            cambios = False

            # Completar datos faltantes basados en el grupo
            if asignacion.id_grupo is not None and (
                asignacion.id_grado is None or asignacion.id_anio_lectivo is None
            ):
                grupo = (
                    session.query(Grupo)
                    .filter(
                        Grupo.id_grupo == asignacion.id_grupo,
                        Grupo.fecha_eliminacion.is_(None),
                    )
                    .first()
                )
                if grupo:
                    if asignacion.id_grado is None:
                        asignacion.id_grado = grupo.id_grado
                        cambios = True
                        completados_campos += 1
                    if asignacion.id_anio_lectivo is None:
                        asignacion.id_anio_lectivo = grupo.id_anio_lectivo
                        cambios = True
                        completados_campos += 1

            expandio, creados = _expandir_asignacion_a_grupos(
                session,
                asignacion,
                fallback_grado=asignacion.id_grado,
                fallback_anio=asignacion.id_anio_lectivo,
            )
            if expandio:
                cambios = True
            if creados:
                nuevos_creados += creados

            if cambios:
                asignacion.fecha_actualizacion = datetime.now()
                actualizados += 1

            procesados.add(key)

        if actualizados or nuevos_creados or completados_campos:
            session.commit()

        print(
            "Normalización completada:\n"
            f" - Registros con campos completados/actualizados: {actualizados}\n"
            f" - Registros creados por grupos adicionales: {nuevos_creados}\n"
        )
    finally:
        session.close()


if __name__ == "__main__":
    normalizar_asignaciones()


