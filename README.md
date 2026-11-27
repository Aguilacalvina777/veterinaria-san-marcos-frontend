# 🐾 Veterinaria San Marcos — Frontend React

**DSY1104 · Desarrollo Fullstack II · EP3 · 2026-2**

Frontend React + Vite para el sistema de gestión de la Veterinaria San Marcos (Forma A).

## Requisitos

- Node.js 18+
- npm 9+
- Backend Spring Boot corriendo en puerto 8080

## Instalación y ejecución

```bash
# Instalar dependencias
npm install

# Iniciar servidor de desarrollo
npm run dev
```

Accesible en **http://localhost:5173**

## Configuración

Crear archivo `.env` a partir de `.env.example`:

```
VITE_API_URL=http://localhost:8080
```

## Tests

```bash
npm test
# 17 tests (session, components, forms, storage)
```

## Build de producción

```bash
npm run build
# Genera carpeta dist/
```

## Credenciales demo

| Usuario | Contraseña | Rol |
|---|---|---|
| `admin` | `Admin123!` | Administrador |
| `recep` | `Recep123!` | Recepcionista |
| `cliente` | `Cliente123!` | Cliente |

## Tecnologías

- React 18.3 + Vite 5.4
- React Router DOM 6.26
- Bootstrap 5.3 + Bootstrap Icons
- Leaflet (mapa interactivo)
- Vitest + Testing Library
