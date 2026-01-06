# TerraIndex

Sistema GIS modular desarrollado con Node.js. Permite gestionar capas geográficas, mapas, usuarios y más mediante una arquitectura modular y extensible.

## Características

- 🗺️ **Gestión de Capas GIS**: Crea y gestiona capas vectoriales con features geográficos
- 🗺️ **Gestión de Mapas**: Crea mapas personalizados combinando múltiples capas
- 👥 **Sistema de Usuarios**: Autenticación y autorización con roles (admin, user, viewer)
- 🛡️ **Panel de Administración**: Gestión completa de usuarios, perfiles, contraseñas y permisos por módulo
- 💾 **Sistema de Backups**: Creación y gestión de backups de base de datos
- 🔌 **Arquitectura Modular**: Sistema de módulos extensible y flexible
- 🔒 **Seguridad**: JWT authentication, permisos por rol y por módulo
- 📊 **API REST**: API completa para todas las operaciones
- 🗄️ **PostgreSQL**: Base de datos relacional con soporte PostGIS
- 🎨 **Interfaz Web**: UI responsive y moderna con Leaflet para visualización de mapas
- 📝 **Metadatos NTC 5661**: Gestión de metadatos según estándar colombiano
- 🗄️ **Conexiones a Bases de Datos**: Gestión de conexiones a PostgreSQL/PostGIS externas
- 🎯 **Vector Tiles**: Generación y publicación de vector tiles

## Estructura del Proyecto

```
terraindex/
├── core/                           # Núcleo del sistema
│   ├── middleware/                # Middleware (auth, error-handler, upload)
│   ├── utils/                     # Utilidades (backup, errors, response)
│   ├── associations.js            # Asociaciones de modelos
│   ├── database.js                # Configuración de base de datos
│   ├── logger.js                  # Sistema de logging
│   └── module-manager.js          # Gestor de módulos
├── modules/                       # Módulos del sistema
│   ├── base/                      # Módulo base (usuarios, auth)
│   ├── admin/                     # Módulo de administración
│   │   ├── controllers/           # Gestión de usuarios, perfiles, permisos
│   │   ├── models/               # UserProfile, ModulePermission
│   │   └── routes/               # Rutas de administración
│   ├── layers/                    # Módulo de capas GIS
│   ├── maps/                      # Módulo de mapas
│   ├── metadata/                 # Módulo de metadatos NTC 5661
│   ├── databases/                 # Gestión de conexiones a bases de datos
│   └── vectortiles/               # Generación de vector tiles
├── database/                      # Directorio para backups de base de datos
├── scripts/                       # Scripts utilitarios
│   └── backup.js                 # Script de backup de base de datos
├── public/                        # Interfaz web frontend
│   ├── css/                      # Estilos
│   ├── js/                       # JavaScript (API, App)
│   └── index.html                # Página principal
├── uploads/                      # Archivos subidos (capas, etc.)
├── server.js                      # Servidor principal
└── package.json
```

## Instalación

1. Clonar o descargar el proyecto
2. Instalar dependencias:
```bash
npm install
```

3. Configurar variables de entorno:
```bash
cp .env.example .env
```

Editar `.env` con tus configuraciones:
```
PORT=3000
DB_NAME=oddolike
DB_USER=postgres
DB_PASSWORD=postgres
DB_HOST=localhost
DB_PORT=5432
JWT_SECRET=tu-clave-secreta
```

4. Asegúrate de tener PostgreSQL corriendo con la base de datos "oddolike" creada

5. Iniciar el servidor:
```bash
npm start
```

Para desarrollo con auto-reload:
```bash
npm run dev
```

6. Abrir el navegador en: `http://localhost:3000`

La interfaz web estará disponible automáticamente en la raíz del servidor.

### Scripts Disponibles

```bash
npm start              # Iniciar servidor
npm run dev            # Desarrollo con auto-reload (nodemon)
npm test               # Ejecutar tests
npm run backup         # Crear backup de la base de datos
npm run backup:list    # Listar backups disponibles
```

## Interfaz Web

El sistema incluye una interfaz web responsive y moderna que permite:

- 🔐 **Autenticación**: Login y registro de usuarios
- 📊 **Dashboard**: Vista general con estadísticas y acciones rápidas
- 🗺️ **Gestión de Capas**: Crear, editar, eliminar y buscar capas GIS
- 🗺️ **Gestión de Mapas**: Crear, editar, eliminar y visualizar mapas
- 🗺️ **Visualizador de Mapas**: Visualización interactiva con Leaflet
- 🛡️ **Panel de Administración**: Gestión completa de usuarios, perfiles y permisos (solo admin)
- 📝 **Gestión de Metadatos**: Crear y gestionar metadatos según NTC 5661
- 🗄️ **Conexiones a Bases de Datos**: Gestionar conexiones a PostgreSQL/PostGIS
- 🎯 **Vector Tiles**: Configurar y publicar vector tiles
- 📱 **Diseño Responsive**: Funciona en móviles, tablets y desktop

### Características de la UI

- Diseño moderno y limpio
- Navegación intuitiva con menú responsive
- Búsqueda en tiempo real con debounce
- Notificaciones toast
- Modales para formularios
- Integración completa con la API REST
- Panel de administración completo con tabs
- Gestión de permisos por módulo
- Sistema de backups integrado

Para acceder a la interfaz web, simplemente abre `http://localhost:3000` en tu navegador después de iniciar el servidor.

## Uso de la API

### Autenticación

#### Registrar usuario
```bash
POST /api/register
Content-Type: application/json

{
  "name": "Juan Pérez",
  "email": "juan@example.com",
  "password": "password123",
  "role": "user"
}
```

#### Login
```bash
POST /api/login
Content-Type: application/json

{
  "email": "juan@example.com",
  "password": "password123"
}
```

Respuesta:
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": { ... },
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
  }
}
```

### Capas (Layers)

#### Crear capa
```bash
POST /api/layers
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Ciudades",
  "description": "Capas de ciudades principales",
  "type": "vector",
  "geometryType": "Point",
  "features": [
    {
      "type": "Feature",
      "geometry": {
        "type": "Point",
        "coordinates": [-74.006, 40.7128]
      },
      "properties": {
        "name": "New York",
        "population": 8336817
      }
    }
  ],
  "public": false
}
```

#### Obtener todas las capas
```bash
GET /api/layers?page=1&limit=10&search=ciudades
Authorization: Bearer <token>
```

#### Agregar feature a una capa
```bash
POST /api/layers/:layerId/features
Authorization: Bearer <token>
Content-Type: application/json

{
  "type": "Feature",
  "geometry": {
    "type": "Point",
    "coordinates": [-122.4194, 37.7749]
  },
  "properties": {
    "name": "San Francisco"
  }
}
```

### Mapas

#### Crear mapa
```bash
POST /api/maps
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Mapa Principal",
  "description": "Mapa con todas las capas",
  "center": {
    "type": "Point",
    "coordinates": [-74.006, 40.7128]
  },
  "zoom": 10,
  "baseLayer": "osm",
  "layers": [
    {
      "layer": "<layerId>",
      "visible": true,
      "opacity": 1,
      "zIndex": 0
    }
  ],
  "public": false
}
```

#### Agregar capa a un mapa
```bash
POST /api/maps/:mapId/layers
Authorization: Bearer <token>
Content-Type: application/json

{
  "layer": "<layerId>",
  "visible": true,
  "opacity": 0.8,
  "zIndex": 1
}
```

## Módulos

El sistema utiliza una arquitectura modular. Cada módulo debe tener:

- `manifest.json`: Metadatos del módulo
- `models/`: Modelos de datos (Sequelize)
- `controllers/`: Controladores de lógica
- `routes/`: Rutas de la API

### Módulos Disponibles

- **base**: Módulo base con usuarios y autenticación
- **admin**: Panel de administración (usuarios, perfiles, permisos, contraseñas)
- **layers**: Gestión de capas GIS
- **maps**: Gestión de mapas
- **metadata**: Metadatos según NTC 5661
- **databases**: Gestión de conexiones a bases de datos
- **vectortiles**: Generación y publicación de vector tiles

### Crear un nuevo módulo

1. Crear carpeta en `modules/nombre_modulo/`
2. Crear `manifest.json`:
```json
{
  "name": "nombre_modulo",
  "version": "1.0.0",
  "description": "Descripción del módulo",
  "base_path": "/api/nombre_modulo",
  "models": ["modelo.model.js"],
  "routes": [
    {
      "file": "ruta.routes.js",
      "path": "/api/nombre_modulo/ruta"
    }
  ],
  "controllers": ["controlador.controller.js"],
  "dependencies": ["base"]
}
```

3. El sistema cargará automáticamente el módulo al iniciar

## Roles de Usuario

- **admin**: Acceso completo a todas las funcionalidades, incluyendo panel de administración
- **user**: Puede crear y gestionar sus propios recursos
- **viewer**: Solo lectura de recursos públicos

### Permisos por Módulo

El sistema permite configurar permisos granulares por módulo para cada usuario:
- `canRead`: Puede leer datos del módulo
- `canCreate`: Puede crear nuevos registros
- `canUpdate`: Puede actualizar registros existentes
- `canDelete`: Puede eliminar registros
- `canManage`: Permisos completos de gestión
- `customPermissions`: Permisos personalizados (JSON)
- `restrictions`: Restricciones adicionales (JSON)

## Panel de Administración

El panel de administración (solo accesible para usuarios con rol `admin`) incluye:

### Gestión de Usuarios
- Listar usuarios con paginación y filtros
- Crear, editar y eliminar usuarios
- Modificar nombre, email y rol
- Activar/desactivar usuarios
- Estadísticas de usuarios

### Gestión de Perfiles
- Perfiles extendidos con información adicional
- Teléfono, dirección, organización, posición
- Biografía, avatar, zona horaria, idioma
- Metadatos personalizados

### Gestión de Contraseñas
- Actualizar contraseña propia (requiere contraseña actual)
- Resetear contraseña de otros usuarios (solo admin)
- Validación de seguridad

### Gestión de Permisos
- Permisos granulares por módulo
- Actualización masiva de permisos
- Asignación de permisos personalizados

Acceso: `/api/admin/*` (requiere autenticación y rol admin)

## Sistema de Backups

El sistema incluye un sistema completo de backups de base de datos:

### Crear Backup

```bash
# Backup en formato custom (recomendado, comprimido)
npm run backup

# Backup en formato SQL plano
node scripts/backup.js create --plain

# Backup en formato tar
node scripts/backup.js create --tar
```

### Listar Backups

```bash
npm run backup:list
# o
node scripts/backup.js list
```

### Restaurar Backup

Los backups se pueden restaurar usando las funciones del módulo `core/utils/backup.js` o mediante `pg_restore`/`psql` directamente.

Los backups se almacenan en el directorio `database/` con nombres como:
```
{database_name}_backup_{timestamp}.dump
```

### Formatos de Backup

- **Custom (`.dump`)**: Formato comprimido binario, recomendado para la mayoría de casos
- **Plain SQL (`.sql`)**: Archivo SQL de texto, legible por humanos
- **Tar (`.tar`)**: Formato tar archive

Ver más detalles en `database/README.md`

## Tecnologías

- **Node.js**: Runtime de JavaScript
- **Express**: Framework web
- **PostgreSQL**: Base de datos relacional
- **Sequelize**: ORM para PostgreSQL
- **PostGIS**: Extensión geográfica para PostgreSQL (opcional)
- **JWT**: Autenticación
- **bcryptjs**: Hash de contraseñas
- **Leaflet**: Visualización de mapas en el frontend
- **Turf.js**: Operaciones geoespaciales (opcional)
- **geojson-vt**: Generación de vector tiles
- **Sharp**: Procesamiento de imágenes raster
- **Multer**: Manejo de archivos

## Seguridad

- Autenticación JWT con tokens seguros
- Contraseñas hasheadas con bcrypt (12 rounds)
- Validación de permisos en cada endpoint
- Protección contra cambios no autorizados (no auto-eliminación, etc.)
- Encriptación de contraseñas de conexiones a bases de datos
- Validación de entrada en todos los formularios

## Contribuir

1. Fork el proyecto
2. Crea una rama para tu feature (`git checkout -b feature/AmazingFeature`)
3. Commit tus cambios (`git commit -m 'Add some AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abre un Pull Request

## Soporte

Para reportar bugs o solicitar features, por favor abre un issue en el repositorio.

## API de Administración

### Gestión de Usuarios

```bash
# Listar usuarios
GET /api/admin/users?page=1&limit=20&search=nombre&role=user&active=true
Authorization: Bearer <admin_token>

# Obtener usuario por ID
GET /api/admin/users/:id
Authorization: Bearer <admin_token>

# Crear usuario
POST /api/admin/users
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "name": "Juan Pérez",
  "email": "juan@example.com",
  "password": "password123",
  "role": "user",
  "active": true,
  "profile": {
    "phone": "+1234567890",
    "organization": "Mi Empresa"
  }
}

# Actualizar usuario
PUT /api/admin/users/:id
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "name": "Juan Pérez Actualizado",
  "email": "juan.nuevo@example.com",
  "role": "admin"
}

# Eliminar usuario
DELETE /api/admin/users/:id
Authorization: Bearer <admin_token>

# Estadísticas de usuarios
GET /api/admin/users/stats
Authorization: Bearer <admin_token>
```

### Gestión de Perfiles

```bash
# Obtener perfil
GET /api/admin/profiles/:userId
Authorization: Bearer <token>

# Crear/actualizar perfil
PUT /api/admin/profiles/:userId
Authorization: Bearer <token>
Content-Type: application/json

{
  "phone": "+1234567890",
  "address": "Calle 123",
  "city": "Bogotá",
  "country": "Colombia",
  "organization": "Mi Empresa",
  "position": "Desarrollador"
}
```

### Gestión de Contraseñas

```bash
# Actualizar contraseña
PUT /api/admin/passwords/:userId
Authorization: Bearer <token>
Content-Type: application/json

{
  "currentPassword": "password_actual",  // Solo si es propia cuenta
  "newPassword": "nueva_password123"
}

# Resetear contraseña (solo admin)
POST /api/admin/passwords/:userId/reset
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "newPassword": "nueva_password123"
}
```

### Gestión de Permisos por Módulo

```bash
# Obtener permisos de usuario
GET /api/admin/module-permissions/:userId
Authorization: Bearer <token>

# Obtener módulos disponibles
GET /api/admin/module-permissions/modules
Authorization: Bearer <admin_token>

# Crear/actualizar permiso
PUT /api/admin/module-permissions/:userId/:moduleName
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "canRead": true,
  "canCreate": true,
  "canUpdate": false,
  "canDelete": false,
  "canManage": false
}

# Actualización masiva
PUT /api/admin/module-permissions/:userId/bulk
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "permissions": [
    {
      "moduleName": "layers",
      "canRead": true,
      "canCreate": true,
      "canUpdate": false,
      "canDelete": false
    }
  ]
}
```

Ver documentación completa del módulo admin en `modules/admin/README.md`

## Próximas Mejoras

- [x] Panel de administración completo
- [x] Sistema de backups de base de datos
- [x] Gestión de permisos por módulo
- [x] Perfiles extendidos de usuario
- [ ] Soporte para WMS/WFS (parcialmente implementado)
- [ ] Operaciones geoespaciales avanzadas (buffer, intersect, etc.)
- [ ] Exportación a GeoJSON, KML, Shapefile
- [ ] Cache de capas
- [ ] Sistema de plugins
- [ ] API GraphQL
- [ ] Autenticación OAuth2

## Licencia

MIT

