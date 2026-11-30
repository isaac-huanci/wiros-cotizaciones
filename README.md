# Sistema Web de Gestión de Cotizaciones — Wiros Servidores E.I.R.L.

Sistema web para gestionar clientes, productos, inventario y cotizaciones de una empresa de venta de servidores y componentes. Proyecto académico de IDAT desarrollado para Wiros Servidores E.I.R.L.

**Autores:** Isaac Huanci Chujai · Hildebrando Gabriel Carrera Palacios

## Funcionalidades

- **Autenticación** con JWT y contraseñas cifradas (bcrypt).
- **Roles de usuario:** administrador, vendedor e inventario, con acceso según el rol.
- **Gestión de clientes** (razón social, RUC, contacto).
- **Catálogo de productos** (servidores y componentes) con control de **inventario**, movimientos de entrada y salida, y **alerta de stock bajo**.
- **Cotizaciones** con número correlativo, cálculo de subtotal, IGV y total, y estados (pendiente, enviada, aprobada, rechazada, reemplazada).
- **Generación de PDF** de cotizaciones, comprobantes de venta y reportes.
- **Envío de cotizaciones por correo electrónico.**
- **Comprobantes de venta** generados a partir de cotizaciones aprobadas.
- **Dashboard** y **reportes** con filtros.
- **Auditoría** de las acciones realizadas por los usuarios.
- **Perfil de usuario** con foto.

## Tecnologías

| Capa | Herramientas |
|---|---|
| Frontend | React 19, Vite, React Router, Axios, React Hook Form, SweetAlert2 |
| Backend | Node.js, Express, JWT, bcryptjs, Multer, Nodemailer, PDFKit |
| Base de datos | MySQL |

## Estructura

```
├── wiros-backend/     API REST (Node.js + Express)
├── wiros-frontend/    Aplicación web (React + Vite)
└── Wiros completo.sql Script de creación de la base de datos
```

## Cómo ejecutarlo

### 1. Base de datos
1. Instala MySQL y crea la base ejecutando el script `Wiros completo.sql`.
2. Crea el primer administrador (el sistema no tiene registro público). Genera el hash de la contraseña:
   ```
   node -e "console.log(require('bcryptjs').hashSync('TuContraseña', 10))"
   ```
   y luego ejecuta en MySQL:
   ```sql
   INSERT INTO usuarios (nombre, apellido, email, password, rol)
   VALUES ('Admin', 'Sistema', 'admin@ejemplo.com', 'HASH_GENERADO', 'admin');
   ```

### 2. Backend
```
cd wiros-backend
npm install
```
Crea un archivo `.env` a partir de `.env.example` con tus datos y ejecuta:
```
npm run dev
```
El servidor queda en `http://localhost:3000`.

### 3. Frontend
```
cd wiros-frontend
npm install
npm run dev
```
La aplicación queda en `http://localhost:5173` y se conecta al backend en `http://localhost:3000`.

## Seguridad

El archivo `.env` (claves de base de datos, JWT y correo) no se incluye en el repositorio.

## Autor

**Isaac Huanci Chujai**
Egresado de Desarrollo de Sistemas de Información, IDAT
[LinkedIn](https://www.linkedin.com/in/isaac-huanci-chujai-764b992b6)
