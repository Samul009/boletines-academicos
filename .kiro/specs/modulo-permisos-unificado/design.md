# Design Document - Módulo Permisos Unificado

## Overview

El módulo de Permisos Unificado es una interfaz administrativa moderna que consolida la gestión de roles y asignaciones usuario-rol en una sola experiencia cohesiva. El diseño se basa en patrones de UI empresariales con navegación por pestañas, búsqueda en tiempo real, y operaciones CRUD intuitivas.

## Architecture

### Component Structure

```
PermisosModule/
├── PermisosModule.tsx          # Componente principal con navegación por tabs
├── components/
│   ├── RolesPanel.tsx          # Panel de gestión de roles
│   ├── UsuarioRolPanel.tsx     # Panel de asignaciones usuario-rol
│   ├── SearchBar.tsx           # Barra de búsqueda reutilizable
│   ├── PermisosTable.tsx       # Tabla genérica para datos
│   ├── RolModal.tsx            # Modal para crear/editar roles
│   ├── AsignacionModal.tsx     # Modal para asignar roles a usuarios
│   └── ConfirmDialog.tsx       # Diálogo de confirmación (reutilizar existente)
├── hooks/
│   ├── useRoles.ts             # Hook para gestión de roles
│   ├── useUsuarioRol.ts        # Hook para gestión de asignaciones
│   └── usePermisosSearch.ts    # Hook para búsqueda y filtrado
├── types/
│   └── permisos.types.ts       # Tipos TypeScript del módulo
└── styles/
    └── PermisosModule.css      # Estilos específicos del módulo
```

### State Management

El módulo utilizará React hooks locales para el manejo de estado, siguiendo el patrón establecido en el sistema:

- **Estado de navegación**: Pestaña activa, términos de búsqueda
- **Estado de datos**: Roles, usuarios, asignaciones, estados de carga
- **Estado de UI**: Modales abiertos, elementos seleccionados, confirmaciones

## Components and Interfaces

### 1. PermisosModule (Componente Principal)

**Responsabilidades:**
- Renderizar la estructura de pestañas
- Manejar navegación entre secciones
- Coordinar estado global del módulo
- Integrar con el sistema de navegación existente

**Props Interface:**
```typescript
interface PermisosModuleProps {
  // Sin props específicas, se integra con el dashboard existente
}
```

**Estado Interno:**
```typescript
interface PermisosModuleState {
  activeTab: 'roles' | 'usuario-rol';
  searchTerm: string;
  isLoading: boolean;
}
```

### 2. RolesPanel

**Responsabilidades:**
- Mostrar tabla de roles con paginación
- Manejar operaciones CRUD de roles
- Filtrar roles por término de búsqueda
- Integrar con modales de creación/edición

**Funcionalidades:**
- Tabla responsive con columnas: ID, Nombre, Descripción, Fecha Creación, Acciones
- Botón "Nuevo Rol" prominente
- Iconos de acción (editar, eliminar) por fila
- Paginación cuando hay más de 10 elementos
- Estados de carga y error

### 3. UsuarioRolPanel

**Responsabilidades:**
- Mostrar tabla de asignaciones usuario-rol
- Manejar creación y eliminación de asignaciones
- Mostrar nombres legibles en lugar de IDs
- Filtrar asignaciones por usuario o rol

**Funcionalidades:**
- Tabla con columnas: Usuario, Rol, Fecha Creación, Acciones
- Botón "Asignar Rol a Usuario"
- Resolución de nombres de usuario y rol
- Confirmación antes de eliminar asignaciones

### 4. SearchBar (Componente Reutilizable)

**Props Interface:**
```typescript
interface SearchBarProps {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onClear?: () => void;
}
```

**Funcionalidades:**
- Input con icono de búsqueda
- Placeholder dinámico según contexto
- Botón de limpiar cuando hay texto
- Debounce para optimizar rendimiento

### 5. Modales

#### RolModal
```typescript
interface RolModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (rol: RolFormData) => Promise<void>;
  editingRol?: Rol | null;
}

interface RolFormData {
  nombre_rol: string;
  descripcion?: string;
  visible: boolean;
}
```

#### AsignacionModal
```typescript
interface AsignacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (asignacion: AsignacionFormData) => Promise<void>;
  usuarios: Usuario[];
  roles: Rol[];
}

interface AsignacionFormData {
  id_usuario: number;
  id_rol: number;
}
```

## Data Models

### Interfaces TypeScript

```typescript
// Rol del sistema
interface Rol {
  id_rol: number;
  nombre_rol: string;
  descripcion?: string;
  visible: boolean;
  fecha_creacion?: string;
  fecha_actualizacion?: string;
  fecha_eliminacion?: string;
}

// Usuario del sistema (simplificado para dropdowns)
interface Usuario {
  id_usuario: number;
  username: string;
  persona?: {
    nombre: string;
    apellido: string;
  };
  fecha_eliminacion?: string;
}

// Asignación usuario-rol
interface UsuarioRol {
  id_usuario_rol: number;
  id_usuario: number;
  id_rol: number;
  usuario_obj?: {
    id_usuario: number;
    username: string;
    persona?: {
      nombre: string;
      apellido: string;
    };
  };
  rol_obj?: {
    id_rol: number;
    nombre_rol: string;
    descripcion?: string;
  };
  fecha_creacion?: string;
  fecha_actualizacion?: string;
}

// Estados de UI
interface PermisosUIState {
  activeTab: 'roles' | 'usuario-rol';
  searchTerm: string;
  isLoading: boolean;
  showRolModal: boolean;
  showAsignacionModal: boolean;
  showDeleteConfirm: boolean;
  editingRol: Rol | null;
  deletingItem: Rol | UsuarioRol | null;
}
```

## API Integration

### Endpoints Utilizados

```typescript
// Roles
GET    /roles                    // Obtener todos los roles
POST   /roles                    // Crear nuevo rol
PUT    /roles/{id}               // Actualizar rol existente
DELETE /roles/{id}               // Eliminar rol

// Usuarios (para dropdowns)
GET    /usuarios                 // Obtener usuarios activos

// Usuario-Rol
GET    /usuario-rol              // Obtener asignaciones
POST   /usuario-rol              // Crear asignación
DELETE /usuario-rol?id_usuario={id}&id_rol={id}  // Eliminar asignación
```

### Manejo de Errores

```typescript
interface ApiError {
  message: string;
  details?: any;
  status?: number;
}

// Estrategia de manejo de errores:
// 1. Mostrar mensajes específicos al usuario
// 2. Log detallado en consola para debugging
// 3. Fallback a mensajes genéricos
// 4. Mantener UI en estado consistente
```

## UI/UX Design

### Layout Structure

```
┌─────────────────────────────────────────────────────────────┐
│ ← Volver                                    Permisos        │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  🛡️ Roles    👥 Usuario-Rol                                │
│  ─────────   ─────────────                                  │
│                                                             │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ 🔍 Buscar roles...                    [+ Nuevo Rol]    ││
│  └─────────────────────────────────────────────────────────┘│
│                                                             │
│  ┌─────────────────────────────────────────────────────────┐│
│  │ ID │ NOMBRE      │ DESCRIPCIÓN    │ FECHA      │ ACCIONES││
│  ├────┼─────────────┼────────────────┼────────────┼─────────┤│
│  │ 1  │ admin       │ Administrador  │ 23/10/2025 │ ✏️ 🗑️  ││
│  │ 2  │ docente     │ Profesor       │ 23/10/2025 │ ✏️ 🗑️  ││
│  └─────────────────────────────────────────────────────────┘│
│                                                             │
│                    ← Anterior  Página 1 de 3  Siguiente →  │
└─────────────────────────────────────────────────────────────┘
```

### Color Scheme & Styling

**Paleta de Colores:**
- Primary: `#2563eb` (azul profesional)
- Secondary: `#64748b` (gris neutro)
- Success: `#059669` (verde confirmación)
- Danger: `#dc2626` (rojo eliminación)
- Warning: `#d97706` (naranja advertencia)
- Background: `#f8fafc` (gris muy claro)

**Tipografía:**
- Headers: `font-weight: 600`, `font-size: 1.25rem`
- Body: `font-weight: 400`, `font-size: 0.875rem`
- Labels: `font-weight: 500`, `font-size: 0.875rem`

**Espaciado:**
- Padding contenedor: `24px`
- Gap entre elementos: `16px`
- Padding botones: `8px 16px`
- Border radius: `6px`

### Responsive Design

**Breakpoints:**
- Mobile: `< 768px`
- Tablet: `768px - 1024px`
- Desktop: `> 1024px`

**Adaptaciones Mobile:**
- Pestañas se convierten en dropdown
- Tabla se hace scrollable horizontalmente
- Botones se apilan verticalmente
- Modales ocupan pantalla completa

## Error Handling

### Estrategias de Manejo

1. **Errores de Red:**
   - Mostrar mensaje: "Error de conexión. Verifique su conexión a internet."
   - Botón de reintentar
   - Mantener datos en caché cuando sea posible

2. **Errores de Validación:**
   - Mostrar errores específicos por campo
   - Resaltar campos con error
   - Prevenir envío hasta corregir errores

3. **Errores del Servidor:**
   - Parsear mensaje del servidor si está disponible
   - Fallback a mensaje genérico
   - Log completo en consola

4. **Estados de Carga:**
   - Skeleton loaders para tablas
   - Spinners para botones durante operaciones
   - Deshabilitar controles durante operaciones

### Mensajes de Error Específicos

```typescript
const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Error de conexión. Verifique su conexión a internet.',
  ROLE_EXISTS: 'Ya existe un rol con ese nombre.',
  ROLE_IN_USE: 'No se puede eliminar el rol porque está asignado a usuarios.',
  ASSIGNMENT_EXISTS: 'El usuario ya tiene asignado ese rol.',
  VALIDATION_REQUIRED: 'Este campo es requerido.',
  VALIDATION_MIN_LENGTH: 'Debe tener al menos {min} caracteres.',
  GENERIC_ERROR: 'Ha ocurrido un error inesperado. Intente nuevamente.'
};
```

## Testing Strategy

### Unit Tests

**Componentes a testear:**
- `PermisosModule`: Navegación entre pestañas
- `RolesPanel`: Renderizado de tabla y operaciones CRUD
- `UsuarioRolPanel`: Asignaciones y eliminaciones
- `SearchBar`: Filtrado en tiempo real
- Modales: Validación y envío de formularios

**Hooks a testear:**
- `useRoles`: Operaciones CRUD y manejo de estado
- `useUsuarioRol`: Asignaciones y eliminaciones
- `usePermisosSearch`: Lógica de filtrado

### Integration Tests

**Flujos a testear:**
- Crear rol → Asignar a usuario → Verificar asignación
- Buscar rol → Editar → Verificar cambios
- Eliminar asignación → Confirmar eliminación
- Manejo de errores de API

### E2E Tests (Opcional)

**Escenarios críticos:**
- Flujo completo de gestión de permisos
- Navegación entre pestañas
- Operaciones CRUD end-to-end
- Responsive design en diferentes dispositivos

## Performance Considerations

### Optimizaciones

1. **Lazy Loading:**
   - Cargar datos solo cuando se necesiten
   - Paginación para listas grandes

2. **Memoization:**
   - `useMemo` para cálculos de filtrado
   - `useCallback` para funciones de evento

3. **Debouncing:**
   - Búsqueda con delay de 300ms
   - Evitar llamadas excesivas a API

4. **Caching:**
   - Cache de usuarios para dropdowns
   - Invalidación inteligente de cache

### Métricas de Rendimiento

- Tiempo de carga inicial: < 2 segundos
- Tiempo de respuesta de búsqueda: < 500ms
- Tiempo de operaciones CRUD: < 1 segundo
- Bundle size del módulo: < 50KB gzipped