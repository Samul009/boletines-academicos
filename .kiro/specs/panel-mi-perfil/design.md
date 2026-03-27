# Design Document

## Technical Architecture

### Frontend Components
- **MiPerfil.tsx**: Componente principal con navegación por pestañas
- **DatosPersonalesPanel.tsx**: Panel para editar información personal
- **CambiarContrasenaPanel.tsx**: Panel para cambio de contraseña con verificación
- **MiPerfil.css**: Estilos modernos y responsive

### Backend Integration
- **Existing endpoints**: `/auth/cambiar-contrasena` para cambio con sesión activa
- **Existing endpoints**: `/recuperacion-contrasena/solicitar-recuperacion` para códigos
- **Existing endpoints**: `/recuperacion-contrasena/reiniciar-password` para verificación
- **New endpoint**: `/usuarios/perfil` para actualizar datos personales

### Data Flow
1. **Load user data**: Obtener información del usuario autenticado
2. **Update personal data**: Validar y actualizar información personal
3. **Password change**: Proceso de verificación con código por email
4. **Real-time validation**: Validación de formularios en tiempo real

## Component Structure

### MiPerfil (Main Component)
```typescript
interface MiPerfilProps {}

interface UserData {
  id_usuario: number;
  username: string;
  persona: {
    primer_nombre: string;
    segundo_nombre?: string;
    apellido: string;
    numero_identificacion: string;
    telefono?: string;
    direccion?: string;
    email: string;
  };
}
```

### DatosPersonalesPanel
```typescript
interface DatosPersonalesProps {
  userData: UserData;
  onUpdate: (data: PersonalData) => void;
}

interface PersonalData {
  primer_nombre: string;
  segundo_nombre?: string;
  apellido: string;
  telefono?: string;
  direccion?: string;
}
```

### CambiarContrasenaPanel
```typescript
interface CambiarContrasenaProps {
  userEmail: string;
}

interface PasswordChangeData {
  contrasena_actual: string;
  nueva_contrasena: string;
  confirmar_contrasena: string;
}

interface VerificationData {
  email: string;
  codigo: string;
  nueva_password: string;
}
```

## UI/UX Design

### Layout Structure
```
┌─────────────────────────────────────┐
│           Mi Perfil                 │
├─────────────────────────────────────┤
│  [Datos Personales] [Contraseña]    │
├─────────────────────────────────────┤
│                                     │
│  Panel Content Area                 │
│                                     │
│  - Form fields                      │
│  - Validation messages              │
│  - Action buttons                   │
│                                     │
└─────────────────────────────────────┘
```

### Color Scheme
- Primary: #3b82f6 (blue-500)
- Success: #10b981 (emerald-500)
- Warning: #f59e0b (amber-500)
- Error: #ef4444 (red-500)
- Background: #f8fafc (slate-50)
- Cards: #ffffff with shadow

### Form Validation
- **Real-time validation**: Validar campos mientras el usuario escribe
- **Visual feedback**: Colores y iconos para estados de validación
- **Error messages**: Mensajes claros y específicos
- **Success indicators**: Confirmación visual de operaciones exitosas

## API Integration

### Existing Endpoints to Use
```typescript
// Cambiar contraseña con sesión activa
POST /auth/cambiar-contrasena
{
  "contrasena_actual": string,
  "nueva_contrasena": string
}

// Solicitar código de verificación
POST /recuperacion-contrasena/solicitar-recuperacion
{
  "email": string
}

// Verificar código y cambiar contraseña
POST /recuperacion-contrasena/reiniciar-password
{
  "email": string,
  "codigo": string,
  "nueva_password": string
}
```

### New Endpoint Needed
```typescript
// Actualizar datos personales
PUT /usuarios/perfil
{
  "primer_nombre": string,
  "segundo_nombre"?: string,
  "apellido": string,
  "telefono"?: string,
  "direccion"?: string
}
```

## State Management

### Component State
```typescript
interface MiPerfilState {
  activeTab: 'datos' | 'contrasena';
  userData: UserData | null;
  loading: boolean;
  error: string | null;
  success: string | null;
}

interface DatosPersonalesState {
  formData: PersonalData;
  errors: Record<string, string>;
  saving: boolean;
}

interface CambiarContrasenaState {
  step: 'form' | 'verification';
  formData: PasswordChangeData;
  verificationData: VerificationData;
  errors: Record<string, string>;
  loading: boolean;
  codeSent: boolean;
}
```

## Security Considerations

### Password Change Security
1. **Current password verification**: Verificar contraseña actual antes de cambiar
2. **Email verification**: Enviar código de verificación al email registrado
3. **Code expiration**: Códigos válidos por 1 hora solamente
4. **Single use codes**: Códigos se invalidan después del uso
5. **Password strength**: Validar fortaleza de nueva contraseña

### Data Validation
1. **Input sanitization**: Limpiar y validar todos los inputs
2. **XSS prevention**: Escapar contenido dinámico
3. **CSRF protection**: Usar tokens CSRF en formularios
4. **Rate limiting**: Limitar intentos de cambio de contraseña

## Error Handling

### Frontend Error Handling
```typescript
interface ErrorState {
  type: 'validation' | 'network' | 'server' | 'auth';
  message: string;
  field?: string;
}
```

### Error Messages
- **Validation errors**: Mensajes específicos por campo
- **Network errors**: "Error de conexión, intenta nuevamente"
- **Server errors**: "Error interno del servidor"
- **Auth errors**: "Sesión expirada, inicia sesión nuevamente"

## Performance Optimization

### Loading States
- **Skeleton loaders**: Para carga inicial de datos
- **Button loading states**: Indicadores en botones durante operaciones
- **Progressive enhancement**: Funcionalidad básica sin JavaScript

### Caching Strategy
- **User data caching**: Cache de información del usuario
- **Form state persistence**: Mantener estado del formulario
- **Optimistic updates**: Actualizar UI antes de confirmación del servidor