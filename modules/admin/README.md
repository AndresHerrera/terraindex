# Módulo de Administración

Módulo completo para la gestión de usuarios, perfiles, contraseñas y permisos de módulos. Solo accesible para usuarios con rol `admin`.

## Características

- ✅ Gestión completa de usuarios (CRUD)
- ✅ Gestión de perfiles de usuario con información adicional
- ✅ Actualización y reseteo de contraseñas
- ✅ Gestión de permisos por módulo
- ✅ Estadísticas de usuarios
- ✅ Filtros y búsqueda avanzada

## Endpoints

### Gestión de Usuarios (`/api/admin/users`)

Todos los endpoints requieren autenticación y rol `admin`.

- `GET /api/admin/users` - Listar todos los usuarios (con paginación y filtros)
  - Query params: `page`, `limit`, `search`, `role`, `active`, `sortBy`, `sortOrder`
- `GET /api/admin/users/stats` - Obtener estadísticas de usuarios
- `GET /api/admin/users/:id` - Obtener usuario por ID (con perfil y permisos)
- `POST /api/admin/users` - Crear nuevo usuario
- `PUT /api/admin/users/:id` - Actualizar usuario
- `DELETE /api/admin/users/:id` - Eliminar usuario

### Perfiles de Usuario (`/api/admin/profiles`)

- `GET /api/admin/profiles/:userId` - Obtener perfil de usuario (admin o propio)
- `PUT /api/admin/profiles/:userId` - Crear o actualizar perfil (admin o propio)
- `DELETE /api/admin/profiles/:userId` - Eliminar perfil (solo admin)

**Campos del perfil:**
- `phone` - Teléfono
- `address` - Dirección
- `city` - Ciudad
- `country` - País
- `postalCode` - Código postal
- `organization` - Organización
- `position` - Posición/Cargo
- `bio` - Biografía
- `avatar` - URL del avatar
- `timezone` - Zona horaria
- `language` - Idioma
- `metadata` - Metadatos adicionales (JSON)

### Contraseñas (`/api/admin/passwords`)

- `PUT /api/admin/passwords/:userId` - Actualizar contraseña
  - Usuarios: requieren `currentPassword` y `newPassword`
  - Admins: solo requieren `newPassword`
- `POST /api/admin/passwords/:userId/reset` - Resetear contraseña (solo admin)

### Permisos de Módulos (`/api/admin/module-permissions`)

- `GET /api/admin/module-permissions/modules` - Listar módulos disponibles (solo admin)
- `GET /api/admin/module-permissions/:userId` - Obtener permisos de un usuario (admin o propio)
- `PUT /api/admin/module-permissions/:userId/bulk` - Actualización masiva de permisos (solo admin)
- `PUT /api/admin/module-permissions/:userId/:moduleName` - Crear/actualizar permiso de módulo (solo admin)
- `DELETE /api/admin/module-permissions/:userId/:moduleName` - Eliminar permiso (solo admin)

**Permisos disponibles por módulo:**
- `canRead` - Puede leer
- `canCreate` - Puede crear
- `canUpdate` - Puede actualizar
- `canDelete` - Puede eliminar
- `canManage` - Puede gestionar (permisos completos)
- `customPermissions` - Permisos personalizados (JSON)
- `restrictions` - Restricciones adicionales (JSON)

## Modelos

### UserProfile
Perfil extendido de usuario con información adicional.

### ModulePermission
Permisos granulares por módulo para cada usuario.

## Ejemplos de Uso

### Crear usuario con perfil

```json
POST /api/admin/users
{
  "name": "Juan Pérez",
  "email": "juan@example.com",
  "password": "password123",
  "role": "user",
  "active": true,
  "profile": {
    "phone": "+1234567890",
    "organization": "Mi Empresa",
    "position": "Desarrollador"
  }
}
```

### Actualizar permisos de módulo

```json
PUT /api/admin/module-permissions/1/layers
{
  "canRead": true,
  "canCreate": true,
  "canUpdate": true,
  "canDelete": false,
  "canManage": false
}
```

### Actualización masiva de permisos

```json
PUT /api/admin/module-permissions/1/bulk
{
  "permissions": [
    {
      "moduleName": "layers",
      "canRead": true,
      "canCreate": true,
      "canUpdate": false,
      "canDelete": false
    },
    {
      "moduleName": "maps",
      "canRead": true,
      "canCreate": false,
      "canUpdate": false,
      "canDelete": false
    }
  ]
}
```

## Seguridad

- Todos los endpoints requieren autenticación
- La mayoría de endpoints requieren rol `admin`
- Los usuarios pueden acceder a sus propios perfiles y permisos
- Los usuarios pueden actualizar su propia contraseña (requiere contraseña actual)
- Los admins pueden actualizar cualquier contraseña sin contraseña actual
- Validación de permisos en cada operación

