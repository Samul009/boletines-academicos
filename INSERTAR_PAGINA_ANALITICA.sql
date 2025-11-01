-- Insertar la página de Analíticas en la base de datos
-- Ejecutar este SQL en tu base de datos

INSERT INTO pagina (nombre, ruta, descripcion, visible, fecha_creacion) 
VALUES (
    'Analíticas', 
    '/analitica', 
    'Panel de analíticas y estadísticas del sistema de boletines', 
    1, 
    NOW()
);

-- Verificar que se insertó correctamente
SELECT * FROM pagina WHERE ruta = '/analitica';

-- Opcional: Asignar permisos de analíticas al rol admin
-- (Reemplaza 'X' con el ID de la página que se acaba de crear y 'Y' con el ID del rol admin)

-- Primero obtener los IDs necesarios:
SELECT id_pagina FROM pagina WHERE ruta = '/analitica';
SELECT id_rol FROM rol WHERE nombre_rol = 'admin';

-- Luego insertar el permiso (reemplaza los valores según los IDs obtenidos):
-- INSERT INTO permisos (id_rol, id_pagina, puede_ver, puede_crear, puede_editar, puede_eliminar, fecha_creacion)
-- VALUES (Y, X, 1, 1, 1, 1, NOW());

-- Ejemplo si el ID de la página es 35 y el ID del rol admin es 1:
-- INSERT INTO permisos (id_rol, id_pagina, puede_ver, puede_crear, puede_editar, puede_eliminar, fecha_creacion)
-- VALUES (1, 35, 1, 0, 0, 0, NOW());

-- Para analíticas normalmente solo se necesita permiso de VER, ya que es solo consulta de datos
-- Si quieres dar permisos completos, cambia los 0 por 1