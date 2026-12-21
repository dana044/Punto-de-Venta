# Punto de Venta «La Number One»

Sistema web de punto de venta para una tienda: autenticación por roles, administración de empleados, control de inventario con lotes y fechas de caducidad, gestión de proveedores y pedidos de reabastecimiento, caja con cobro y ticket, facturación, reportes y respaldos automáticos de la base de datos.

Proyecto de la experiencia educativa **Gestión del Proceso de Desarrollo de Software** (Universidad Veracruzana), desarrollado con la metodología ágil **Extreme Programming (XP)** en iteraciones semanales de historias de usuario.

**Tecnologías:** Node.js · Express 5 · MySQL · HTML, CSS y JavaScript

## Características

### Acceso y personal

- Inicio de sesión con validación de credenciales y acceso según el rol: **administrador, cajero o almacenista**.
- Cierre automático de sesión por inactividad.
- Registro de empleados con puesto, rol y credenciales.
- Gestión de empleados: editar, desactivar/reactivar y eliminar (un empleado desactivado no puede iniciar sesión).

### Inventario

- Alta, edición y baja (archivado) de productos, con código de barras, categoría, presentación, unidad de medida y ubicación física (área, pasillo y sección).
- Stock dividido en **almacén** y **mostrador**, con transferencias entre ambos.
- **Lotes** con fecha de caducidad por recepción de mercancía.
- Ajustes manuales con motivo (merma, daño/caducidad, conteo físico), registrados en el historial de movimientos de inventario.
- Alertas de **stock bajo** y de **productos próximos a caducar**, con vistas de consulta por ubicación.
- Búsqueda y filtrado por nombre, código de barras o categoría.
- Actualización automática del stock tras ventas y tras recepción de mercancía.

### Proveedores, pedidos y recepción

- Registro de distribuidores con múltiples teléfonos y correos, edición y baja lógica.
- Asociación de productos a uno o varios distribuidores.
- Generación de pedidos de reabastecimiento con detalle de compra (cantidad pedida, recibida y precio).
- Recepción de mercancía con validación de pedidos pendientes y actualización del estado del pedido.

### Punto de venta y facturación

- Venta con folio, fecha y empleado responsable.
- Carrito de compra con búsqueda por nombre, categoría o código de barras (compatible con lectores de código de barras), descuentos y cálculo de subtotal, IVA y total.
- Cobro en **efectivo, tarjeta o transferencia**.
- Ticket de venta con folio y folio de facturación.
- Generación de factura validando los datos del ticket y capturando los datos fiscales del cliente.
- Historial de ventas.

### Reportes y respaldos

- Reporte de inventario y de stock bajo (mostrador y almacén), con gráficas e impresión.
- Reporte general y mensual de ventas, con descarga a Excel.
- Reporte de ventas diario y por presentación.
- **Respaldos automáticos** programados de la base de datos.

## Tecnologías

- **Backend:** Node.js con Express 5, organizado en capas (rutas, controladores, modelos, middlewares, servicios y utilidades).
- **Base de datos:** MySQL (`punto_de_venta`), acceso con mysql2.
- **Frontend:** HTML, CSS y JavaScript en `public/`.
- **Otros:** dotenv para configuración y node-cron para los respaldos programados.

## API

| Ruta base          | Módulo                            |
| ------------------ | --------------------------------- |
| `/api/auth`        | Autenticación y sesiones          |
| `/api/employees`   | Empleados y cuentas de usuario    |
| `/api/inventory`   | Productos, stock, lotes y ajustes |
| `/api/alerts`      | Alertas de stock bajo y caducidad |
| `/api/suppliers`   | Distribuidores                    |
| `/api/receiving`   | Pedidos y recepción de mercancía  |
| `/api/pos`         | Ventas y cobro                    |
| `/api/facturacion` | Facturación                       |

## Base de datos

El esquema completo está en [`schema.sql`](schema.sql): 22 tablas, entre ellas `usuarios`, `roles`, `productos`, `lotes_producto`, `movimientos_inventario`, `proveedores`, `proveedor_telefonos`, `proveedor_correos`, `producto_proveedor`, `pedidos`, `pedido_detalle`, `ventas`, `venta_detalle`, `clientes_fiscales` y `facturas`, además de catálogos de categorías, unidades de medida, ubicaciones y régimen fiscal.

## Cómo ejecutar

### Requisitos

- Node.js y npm.
- MySQL Server en ejecución.

### Pasos

```bash
git clone https://github.com/dana044/Punto-de-Venta.git
cd Punto-de-Venta
npm install
```

1. Crea la base de datos ejecutando el script `schema.sql` en MySQL.
2. Crea un archivo `.env` en la raíz con tus credenciales locales:

```env
PORT=3020
DB_HOST=localhost
DB_PORT=3306
DB_USER=tu_usuario
DB_PASSWORD=tu_contraseña
DB_NAME=punto_de_venta
```

3. Inicia el servidor:

```bash
npm start
```

4. Abre http://localhost:3020 en el navegador.

> El archivo `.env` contiene credenciales y **no debe subirse al repositorio**; agrégalo a `.gitignore`.

## Estructura del repositorio

```text
Punto-de-Venta/
├── public/          # Frontend: css/, img/, js/ y view/ (pantallas HTML)
├── src/
│   ├── config/      # Conexión a la base de datos
│   ├── controllers/ # Controladores por módulo
│   ├── middlewares/ # Middlewares (autenticación, roles)
│   ├── models/      # Modelos y acceso a datos
│   ├── routes/      # Rutas de la API por módulo
│   ├── services/    # Servicios (respaldos automáticos)
│   ├── utils/       # Utilidades
│   └── app.js       # Configuración de la aplicación Express
├── tests/           # Pruebas (inventario, ventas, facturación)
├── backups/         # Respaldos generados de la base de datos
├── schema.sql       # Esquema de la base de datos MySQL
└── server.js        # Punto de entrada del servidor
```

## Equipo LISTI

| Integrante                          | GitHub                                                   |
| ----------------------------------- | -------------------------------------------------------- |
| Dana Carmona Santamaria             | [@dana044](https://github.com/dana044)                   |
| Camila Mariné Crespo Zurita         | [@CamPr0ngs](https://github.com/CamPr0ngs)               |
| Stephanie Elizdeth Hernández Prieto | [@stephanieePrieto](https://github.com/stephanieePrieto) |
| Diego Rafael Jiménez Trujano        | [@begotrujano](https://github.com/begotrujano)           |
| Alfonso Mendoza Vasquez             | [@AMendozaVas](https://github.com/AMendozaVas)           |
| Citlaly Morales Viveros             | [@Peps06](https://github.com/Peps06)                     |
| Jetzaly Josmery Tello Campos        | [@jetzz-uwux](https://github.com/jetzz-uwux)             |

**Institución:** Universidad Veracruzana
**Experiencia educativa:** Gestión del Proceso de Desarrollo de Software
**Profesor:** Fredy Castañeda Sánchez
