# Documento de Requisitos - Panel de Reporte de Notas

## Introducción

El Panel de Reporte de Notas es un módulo del sistema de gestión académica que permite a personal administrativo (secretarias) ingresar calificaciones de estudiantes de manera eficiente. El sistema facilita la captura de notas basándose en las planillas que los docentes entregan, automatizando la identificación de asignaciones y períodos activos. Este módulo utiliza la estructura de base de datos existente sin requerir modificaciones adicionales.

## Glosario

- **Sistema de Reporte de Notas**: Módulo del sistema que permite el ingreso y gestión de calificaciones estudiantiles
- **Secretaria**: Personal administrativo autorizado para ingresar notas al sistema
- **Docente**: Profesor que dicta asignaturas y entrega planillas de calificaciones
- **Asignación Docente**: Relación entre un docente, una asignatura y un grupo en un año lectivo específico (tabla docente_asignatura)
- **Año Lectivo**: Período académico anual durante el cual se imparten clases
- **Período Académico**: División temporal del año lectivo (primer período, segundo período, tercer período, cuarto período)
- **Período Activo**: Período académico actual determinado por la fecha actual
- **Bloqueo Global**: Funcionalidad que deshabilita ingreso y edición de notas para usuarios sin permisos administrativos
- **Escala de Calificación**: Sistema de valoración (por defecto 0.0 a 5.0)
- **Plantilla de Boletín**: Diseño HTML/CSS configurable para impresión de boletines académicos


## Requisitos

### Requisito 1: Búsqueda y Selección de Docente

**Historia de Usuario:** Como secretaria, quiero buscar un docente por su número de identificación y ver todas sus asignaciones activas, para seleccionar rápidamente el grupo y asignatura correctos según la planilla recibida.

#### Criterios de Aceptación

1. WHEN la secretaria ingresa un número de identificación en el campo de búsqueda, THE Sistema de Reporte de Notas SHALL consultar la tabla de docentes y validar su existencia

2. WHEN el docente existe, THE Sistema de Reporte de Notas SHALL consultar la tabla docente_asignatura filtrando por el año lectivo activo y mostrar todas las asignaciones

3. THE Sistema de Reporte de Notas SHALL mostrar cada asignación con: código de grupo, nombre de grado, nombre de asignatura y jornada

4. THE Sistema de Reporte de Notas SHALL ordenar las asignaciones alfabéticamente por grado y grupo

5. IF el número de docente no existe, THEN THE Sistema de Reporte de Notas SHALL mostrar mensaje de error "Docente no encontrado"

6. IF el docente no tiene asignaciones activas, THEN THE Sistema de Reporte de Notas SHALL mostrar mensaje "No hay asignaciones para el año lectivo activo"


### Requisito 2: Detección Automática del Período Activo

**Historia de Usuario:** Como secretaria, quiero que el sistema identifique automáticamente el período académico actual basándose en la fecha, para ingresar notas en el período correcto sin selección manual.

#### Criterios de Aceptación

1. WHEN la secretaria selecciona una asignación, THE Sistema de Reporte de Notas SHALL determinar el período activo comparando la fecha actual con las fechas de inicio y fin de cada período del año lectivo

2. THE Sistema de Reporte de Notas SHALL mostrar el nombre del período activo en la interfaz de forma destacada

3. THE Sistema de Reporte de Notas SHALL habilitar únicamente el ingreso de notas para el período activo identificado

4. IF no existe un período activo para la fecha actual, THEN THE Sistema de Reporte de Notas SHALL mostrar advertencia "No hay período activo configurado" y deshabilitar ingreso de notas

5. THE Sistema de Reporte de Notas SHALL permitir al administrador seleccionar manualmente un período diferente si es necesario


### Requisito 3: Visualización y Gestión de Calificaciones

**Historia de Usuario:** Como secretaria, quiero ver la lista de estudiantes del grupo con sus calificaciones actuales y poder ingresar o modificar notas, para mantener actualizado el registro académico.

#### Criterios de Aceptación

1. WHEN la secretaria selecciona una asignación y período, THE Sistema de Reporte de Notas SHALL consultar la tabla de matrícula para obtener todos los estudiantes del grupo

2. THE Sistema de Reporte de Notas SHALL consultar la tabla de calificaciones para cargar las notas existentes del período seleccionado

3. THE Sistema de Reporte de Notas SHALL mostrar para cada estudiante: número de identificación, nombre completo, calificación actual y campo editable

4. THE Sistema de Reporte de Notas SHALL diferenciar visualmente estudiantes con nota ingresada versus estudiantes sin calificación

5. THE Sistema de Reporte de Notas SHALL validar que las calificaciones ingresadas estén en el rango 0.0 a 5.0 con máximo un decimal

6. WHEN se ingresa una calificación inválida, THE Sistema de Reporte de Notas SHALL mostrar mensaje de error y no permitir guardar

7. THE Sistema de Reporte de Notas SHALL permitir guardar calificaciones individualmente o todas a la vez mediante botón "Guardar Todo"

8. WHEN se guardan calificaciones exitosamente, THE Sistema de Reporte de Notas SHALL mostrar mensaje de confirmación "Notas guardadas correctamente"


### Requisito 4: Bloqueo Global de Notas

**Historia de Usuario:** Como administrador de permisos, quiero activar un bloqueo global que impida a todos los usuarios (excepto administradores) ingresar o editar notas, para controlar períodos de captura y evitar modificaciones no autorizadas.

#### Criterios de Aceptación

1. WHERE el usuario tiene permiso "administrar_permisos", THE Sistema de Reporte de Notas SHALL mostrar botón "Bloqueo Global de Notas" en la interfaz

2. WHEN el administrador activa el bloqueo, THE Sistema de Reporte de Notas SHALL almacenar el estado en configuración del sistema (puede ser variable de sesión o tabla de configuración)

3. WHEN el bloqueo está activo, THE Sistema de Reporte de Notas SHALL deshabilitar campos de ingreso y edición para usuarios sin permiso "administrar_permisos"

4. THE Sistema de Reporte de Notas SHALL mostrar banner visible indicando "Ingreso de notas bloqueado temporalmente"

5. WHEN usuario sin permisos intenta modificar notas con bloqueo activo, THE Sistema de Reporte de Notas SHALL mostrar mensaje "Funcionalidad deshabilitada por el administrador"

6. THE Sistema de Reporte de Notas SHALL permitir desactivar el bloqueo mediante el mismo botón

7. THE Sistema de Reporte de Notas SHALL registrar en log cada activación/desactivación con fecha, hora y usuario


### Requisito 5: Exportación de Notas a Excel

**Historia de Usuario:** Como secretaria, quiero exportar las notas de un grupo a archivo Excel, para compartir calificaciones con docentes o generar reportes externos.

#### Criterios de Aceptación

1. WHEN la secretaria visualiza notas de una asignación, THE Sistema de Reporte de Notas SHALL mostrar botón "Exportar Notas"

2. WHEN se hace clic en exportar, THE Sistema de Reporte de Notas SHALL generar archivo Excel con columnas: número de identificación, nombre completo, calificación y observaciones

3. THE Sistema de Reporte de Notas SHALL incluir en el archivo: nombre del docente, asignatura, grupo, grado, período y fecha de exportación

4. THE Sistema de Reporte de Notas SHALL descargar automáticamente el archivo con nombre formato "GradoGrupo_Asignatura_Periodo.xlsx"

5. THE Sistema de Reporte de Notas SHALL incluir en el Excel la escala de calificación utilizada como referencia


### Requisito 6: Importación Masiva de Notas

**Historia de Usuario:** Como secretaria, quiero importar notas desde archivo Excel con plantilla predefinida, para cargar calificaciones masivamente sin ingreso manual uno por uno.

#### Criterios de Aceptación

1. WHEN la secretaria selecciona una asignación, THE Sistema de Reporte de Notas SHALL mostrar botón "Importar Notas"

2. THE Sistema de Reporte de Notas SHALL proporcionar botón "Descargar Plantilla" que genera Excel pre-llenado con números de identificación y nombres de estudiantes del grupo

3. WHEN se selecciona archivo para importar, THE Sistema de Reporte de Notas SHALL validar formato: columnas requeridas (número identificación, calificación)

4. THE Sistema de Reporte de Notas SHALL validar que todos los números de identificación corresponden a estudiantes matriculados en el grupo

5. THE Sistema de Reporte de Notas SHALL validar que calificaciones están en rango 0.0 a 5.0

6. IF hay errores, THEN THE Sistema de Reporte de Notas SHALL mostrar reporte detallado de errores por fila y no realizar importación

7. WHEN archivo es válido, THE Sistema de Reporte de Notas SHALL mostrar vista previa de notas a importar

8. THE Sistema de Reporte de Notas SHALL ofrecer opciones: "Actualizar solo vacías" o "Sobrescribir todas"

9. WHEN se confirma importación, THE Sistema de Reporte de Notas SHALL guardar calificaciones y mostrar mensaje "X notas importadas exitosamente"

10. THE Sistema de Reporte de Notas SHALL validar que no existan números de identificación duplicados en el archivo


### Requisito 7: Gestión de Asistencia

**Historia de Usuario:** Como secretaria, quiero registrar la asistencia diaria de estudiantes por asignación, para llevar control de asistencia a clases y generar estadísticas.

#### Criterios de Aceptación

1. WHEN la secretaria selecciona una asignación, THE Sistema de Reporte de Notas SHALL mostrar pestaña "Asistencia"

2. THE Sistema de Reporte de Notas SHALL mostrar selector de fecha para elegir el día de registro

3. THE Sistema de Reporte de Notas SHALL mostrar lista de estudiantes con opciones: Presente, Ausente, Tardanza, Excusa

4. WHEN se selecciona una fecha, THE Sistema de Reporte de Notas SHALL cargar registros de asistencia previamente guardados para esa fecha

5. THE Sistema de Reporte de Notas SHALL proporcionar botones "Marcar Todos Presentes" y "Marcar Todos Ausentes" para acción masiva

6. WHEN se aplica acción masiva, THE Sistema de Reporte de Notas SHALL solicitar confirmación antes de ejecutar

7. THE Sistema de Reporte de Notas SHALL permitir guardar asistencia mediante botón "Guardar Asistencia"

8. THE Sistema de Reporte de Notas SHALL calcular y mostrar estadísticas por estudiante: total clases, asistencias, ausencias, porcentaje de asistencia

9. WHEN porcentaje de asistencia es menor a 75%, THE Sistema de Reporte de Notas SHALL mostrar indicador rojo de alerta

10. WHEN porcentaje está entre 75% y 85%, THE Sistema de Reporte de Notas SHALL mostrar indicador amarillo de precaución


### Requisito 8: Exportación e Importación de Asistencia

**Historia de Usuario:** Como secretaria, quiero exportar e importar listas de asistencia en Excel, para facilitar registro masivo y compartir información con docentes.

#### Criterios de Aceptación

1. WHEN la secretaria visualiza asistencia, THE Sistema de Reporte de Notas SHALL mostrar botones "Exportar Asistencia" e "Importar Asistencia"

2. WHEN se exporta, THE Sistema de Reporte de Notas SHALL generar Excel con columnas: número identificación, nombre, fecha, estado de asistencia

3. THE Sistema de Reporte de Notas SHALL permitir descargar plantilla de asistencia pre-llenada con estudiantes del grupo

4. WHEN se importa asistencia, THE Sistema de Reporte de Notas SHALL validar formato y que fechas estén dentro del período activo

5. THE Sistema de Reporte de Notas SHALL validar que estados de asistencia sean valores válidos: Presente, Ausente, Tardanza, Excusa


### Requisito 9: Auditoría de Modificaciones

**Historia de Usuario:** Como administrador, quiero ver historial de todas las modificaciones de notas, para tener trazabilidad y auditar cambios cuando sea necesario.

#### Criterios de Aceptación

1. WHEN una calificación es creada o modificada, THE Sistema de Reporte de Notas SHALL registrar automáticamente en tabla de auditoría: usuario, fecha, hora, valor anterior, valor nuevo

2. THE Sistema de Reporte de Notas SHALL proporcionar vista "Historial de Cambios" accesible desde interfaz de notas

3. THE Sistema de Reporte de Notas SHALL mostrar lista cronológica de modificaciones del grupo y período seleccionado

4. THE Sistema de Reporte de Notas SHALL permitir filtrar historial por: estudiante, fecha, usuario

5. THE Sistema de Reporte de Notas SHALL permitir exportar historial a Excel

6. WHEN se modifica nota existente, THE Sistema de Reporte de Notas SHALL mostrar notificación visual "Sobrescribiendo calificación existente"


### Requisito 10: Bloqueo de Períodos Académicos

**Historia de Usuario:** Como administrador, quiero cerrar períodos académicos específicos para evitar modificaciones una vez finalizados, mientras mantengo otros períodos abiertos.

#### Criterios de Aceptación

1. WHERE usuario tiene permisos de administrador, THE Sistema de Reporte de Notas SHALL mostrar opción "Gestión de Períodos" en configuración

2. THE Sistema de Reporte de Notas SHALL permitir marcar cada período como "Abierto" o "Cerrado"

3. WHEN período está cerrado, THE Sistema de Reporte de Notas SHALL deshabilitar ingreso y edición de notas para ese período

4. THE Sistema de Reporte de Notas SHALL mostrar indicador visual "Período Cerrado" en interfaz

5. THE Sistema de Reporte de Notas SHALL permitir al administrador reabrir período cerrado si es necesario

6. WHEN se intenta modificar notas de período cerrado, THE Sistema de Reporte de Notas SHALL mostrar mensaje "Período cerrado - Solo administradores pueden modificar"


### Requisito 11: Filtros y Búsqueda de Estudiantes

**Historia de Usuario:** Como secretaria, quiero filtrar y buscar estudiantes dentro del grupo, para encontrar rápidamente estudiantes específicos en listas largas.

#### Criterios de Aceptación

1. THE Sistema de Reporte de Notas SHALL proporcionar campo de búsqueda en interfaz de ingreso de notas

2. WHEN se escribe en búsqueda, THE Sistema de Reporte de Notas SHALL filtrar en tiempo real estudiantes cuyo nombre o número de identificación coincida

3. THE Sistema de Reporte de Notas SHALL proporcionar filtros: "Solo sin nota", "Solo con nota", "Todos"

4. WHEN se aplica filtro, THE Sistema de Reporte de Notas SHALL actualizar lista visible según criterio

5. THE Sistema de Reporte de Notas SHALL mantener filtros activos durante navegación


### Requisito 12: Vista de Resumen y Progreso

**Historia de Usuario:** Como secretaria, quiero ver resumen de cuántas notas faltan por ingresar, para tener visibilidad del progreso y priorizar trabajo.

#### Criterios de Aceptación

1. WHEN se selecciona asignación, THE Sistema de Reporte de Notas SHALL mostrar panel de resumen con: total estudiantes, notas ingresadas, notas pendientes, porcentaje de completitud

2. THE Sistema de Reporte de Notas SHALL mostrar barra de progreso visual indicando porcentaje de notas ingresadas

3. THE Sistema de Reporte de Notas SHALL actualizar estadísticas automáticamente al guardar calificaciones

4. THE Sistema de Reporte de Notas SHALL mostrar en dashboard principal resumen de todas las asignaciones con notas pendientes


### Requisito 13: Configuración de Escala de Calificación

**Historia de Usuario:** Como administrador, quiero configurar la escala de calificación del sistema, para adaptar el sistema a diferentes metodologías de evaluación.

#### Criterios de Aceptación

1. WHERE usuario tiene permisos de administrador, THE Sistema de Reporte de Notas SHALL proporcionar sección "Configuración de Escala" accesible solo para administradores

2. THE Sistema de Reporte de Notas SHALL ofrecer opciones predefinidas: Numérica 0.0-5.0, Numérica 0-100, Alfabética (A-F), Conceptual (Excelente-Deficiente)

3. WHEN se selecciona escala, THE Sistema de Reporte de Notas SHALL actualizar validaciones de ingreso según escala seleccionada

4. THE Sistema de Reporte de Notas SHALL adaptar cálculos de promedios según escala configurada

5. THE Sistema de Reporte de Notas SHALL permitir definir valor mínimo aprobatorio para cada escala

6. THE Sistema de Reporte de Notas SHALL mostrar escala activa en interfaz como referencia

7. WHEN se cambia escala, THE Sistema de Reporte de Notas SHALL solicitar confirmación y advertir sobre impacto en notas existentes


### Requisito 14: Generación e Impresión de Boletines

**Historia de Usuario:** Como secretaria, quiero generar e imprimir boletines académicos con vista previa, para entregar reportes oficiales de calificaciones con formato institucional.

#### Criterios de Aceptación

1. THE Sistema de Reporte de Notas SHALL proporcionar botón "Generar Boletines" visible en interfaz principal

2. WHEN se hace clic en generar boletines, THE Sistema de Reporte de Notas SHALL mostrar lista de grupos disponibles del año lectivo activo

3. WHEN existen múltiples grupos, THE Sistema de Reporte de Notas SHALL permitir seleccionar uno o varios grupos

4. WHEN se selecciona grupo, THE Sistema de Reporte de Notas SHALL recuperar todas las calificaciones de todos los períodos para cada estudiante

5. THE Sistema de Reporte de Notas SHALL generar vista previa de todos los boletines del grupo seleccionado

6. THE Sistema de Reporte de Notas SHALL permitir navegar entre boletines de cada estudiante en vista previa

7. THE Sistema de Reporte de Notas SHALL aplicar plantilla de boletín configurada con diseño institucional

8. WHEN se confirma impresión, THE Sistema de Reporte de Notas SHALL generar documento PDF con todos los boletines

9. THE Sistema de Reporte de Notas SHALL incluir en cada boletín: información del estudiante, institución, año lectivo, grado, grupo, calificaciones por asignatura y período, promedio general, observaciones

10. THE Sistema de Reporte de Notas SHALL permitir imprimir boletines individuales o masivos

11. THE Sistema de Reporte de Notas SHALL validar que todas las notas del período estén completas antes de generar boletines


### Requisito 15: Configuración de Plantilla de Boletín

**Historia de Usuario:** Como administrador, quiero configurar la plantilla visual del boletín académico mediante HTML/CSS, para personalizar el diseño según necesidades institucionales.

#### Criterios de Aceptación

1. WHERE usuario tiene permisos de administrador, THE Sistema de Reporte de Notas SHALL proporcionar sección "Configuración de Boletín"

2. THE Sistema de Reporte de Notas SHALL permitir personalizar: logo institucional, encabezado, pie de página, colores, distribución de secciones

3. THE Sistema de Reporte de Notas SHALL proporcionar vista previa en tiempo real de cambios realizados

4. THE Sistema de Reporte de Notas SHALL permitir guardar múltiples plantillas y seleccionar cuál usar por defecto

5. THE Sistema de Reporte de Notas SHALL validar que plantilla incluye campos obligatorios antes de guardar

6. THE Sistema de Reporte de Notas SHALL permitir configurar información adicional a mostrar: asistencia, observaciones de comportamiento, escala de valoración

7. THE Sistema de Reporte de Notas SHALL soportar carga de archivos HTML/CSS para personalización avanzada


### Requisito 16: Experiencia de Usuario Optimizada

**Historia de Usuario:** Como secretaria, quiero una interfaz intuitiva con atajos de teclado y retroalimentación visual, para ingresar notas de manera rápida y eficiente.

#### Criterios de Aceptación

1. THE Sistema de Reporte de Notas SHALL permitir usar tecla Enter para avanzar automáticamente al siguiente campo de calificación

2. THE Sistema de Reporte de Notas SHALL permitir usar teclas flecha arriba/abajo para navegar entre estudiantes

3. THE Sistema de Reporte de Notas SHALL resaltar notas bajas (menores a 3.0) en color rojo

4. THE Sistema de Reporte de Notas SHALL resaltar notas altas (mayores o iguales a 4.5) en color verde

5. THE Sistema de Reporte de Notas SHALL mostrar indicador visual "Guardado" después de guardar exitosamente

6. THE Sistema de Reporte de Notas SHALL enfocar automáticamente primer campo de calificación vacío al cargar lista

7. THE Sistema de Reporte de Notas SHALL mostrar tooltips de ayuda contextual en cada funcionalidad


### Requisito 17: Control de Acceso y Seguridad

**Historia de Usuario:** Como administrador, quiero que solo usuarios autorizados accedan al Panel de Reporte de Notas, para mantener seguridad e integridad de calificaciones.

#### Criterios de Aceptación

1. THE Sistema de Reporte de Notas SHALL verificar que usuario tiene permiso "reportar_notas" antes de permitir acceso

2. IF usuario no tiene permisos requeridos, THEN THE Sistema de Reporte de Notas SHALL mostrar mensaje "Acceso denegado" y redirigir a dashboard principal

3. THE Sistema de Reporte de Notas SHALL registrar cada acceso al panel incluyendo usuario, fecha y hora

4. THE Sistema de Reporte de Notas SHALL verificar permisos en cada operación crítica (guardar, modificar, eliminar)


### Requisito 18: Navegación y Usabilidad General

**Historia de Usuario:** Como secretaria, quiero una interfaz clara con navegación fluida, para trabajar eficientemente con múltiples grupos y asignaciones.

#### Criterios de Aceptación

1. THE Sistema de Reporte de Notas SHALL permitir regresar a búsqueda de docente sin perder contexto del año lectivo activo

2. THE Sistema de Reporte de Notas SHALL mostrar en todo momento información contextual: docente seleccionado, asignación actual, período activo

3. WHEN se termina de ingresar notas para un grupo, THE Sistema de Reporte de Notas SHALL ofrecer opción de seleccionar otra asignación del mismo docente sin volver a buscarlo

4. THE Sistema de Reporte de Notas SHALL mostrar indicadores de progreso cuando se guarden múltiples calificaciones

5. THE Sistema de Reporte de Notas SHALL organizar funcionalidades de notas y asistencia en pestañas claramente diferenciadas

6. THE Sistema de Reporte de Notas SHALL proporcionar breadcrumbs de navegación mostrando ruta actual

7. THE Sistema de Reporte de Notas SHALL mantener estado de navegación al cambiar entre pestañas

## Restricciones Técnicas

1. El sistema DEBE utilizar la estructura de base de datos existente sin modificaciones
2. El sistema DEBE ser compatible con las tablas actuales: docente_asignatura, matricula, calificaciones, asistencia
3. El sistema DEBE mantener compatibilidad con el backend existente
4. El sistema DEBE funcionar con la configuración actual de períodos académicos
5. El sistema DEBE respetar el sistema de permisos ya implementado
