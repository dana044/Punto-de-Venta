-- Estructura de la base de datos (solo DDL: tablas, vistas y restricciones).
-- Los datos iniciales están en seed.sql. Ejecutar primero este archivo y después seed.sql.
-- ============================================================
-- Punto de Venta - Esquema NORMALIZADO (3FN) para MySQL 8.0.16+
--
-- @author Citlaly Morales Viveros (Cliente / Programadora XP)
--
-- Cambios principales respecto al esquema anterior:
--  * Catálogos: roles, categorias, unidades_medida, estados_producto,
--    tipos_movimiento, ubicaciones, cat_regimen_fiscal, cat_uso_cfdi.
--  * Se eliminan datos derivados: productos.stock_almacen (y sus
--    triggers), totales de ventas, estado_facturacion/folio_facturacion
--    de ventas, enviar_correo de facturas. Se calculan con VISTAS o
--    columnas generadas.
--  * proveedores ya no repite teléfono/correo; dirección atómica.
--  * facturas: datos fiscales del contribuyente en clientes_fiscales.
-- ============================================================
DROP DATABASE IF EXISTS punto_de_venta;

CREATE DATABASE punto_de_venta CHARACTER
SET
  utf8mb4 COLLATE utf8mb4_unicode_ci;

USE punto_de_venta;

-- ============================================================
-- CATÁLOGOS
-- ============================================================
CREATE TABLE
  roles (
    id TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(30) NOT NULL UNIQUE
  );

CREATE TABLE
  categorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
  );

CREATE TABLE
  unidades_medida (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
  );

CREATE TABLE
  estados_producto (
    id TINYINT UNSIGNED PRIMARY KEY,
    -- 0 inactivo, 1 activo, 2 archivado
    nombre VARCHAR(20) NOT NULL UNIQUE
  );

CREATE TABLE
  tipos_movimiento (
    id INT AUTO_INCREMENT PRIMARY KEY,
    codigo VARCHAR(30) NOT NULL UNIQUE,
    descripcion VARCHAR(100) NOT NULL
  );

-- Ubicación física del producto en la tienda
CREATE TABLE
  ubicaciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    area VARCHAR(100) NOT NULL,
    pasillo VARCHAR(100) NOT NULL,
    seccion VARCHAR(100) NOT NULL,
    UNIQUE KEY uq_ubicacion (area, pasillo, seccion)
  );

-- Catálogos SAT (facturación simulada). Carga parcial; ampliar si hace falta.
CREATE TABLE
  cat_regimen_fiscal (
    clave CHAR(3) PRIMARY KEY,
    descripcion VARCHAR(150) NOT NULL
  );

CREATE TABLE
  cat_uso_cfdi (
    clave VARCHAR(4) PRIMARY KEY,
    descripcion VARCHAR(150) NOT NULL
  );

-- ============================================================
-- USUARIOS
-- ============================================================
CREATE TABLE
  usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre_completo VARCHAR(150) NOT NULL,
    correo VARCHAR(255) NOT NULL UNIQUE,
    -- Se conserva el nombre/valor actual para no romper el login de la app.
    -- Recomendado: guardar un hash (bcrypt) desde la aplicación.
    password VARCHAR(255) NOT NULL,
    rol_id TINYINT UNSIGNED NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (rol_id) REFERENCES roles (id)
  );

-- ============================================================
-- PROVEEDORES
-- ============================================================
CREATE TABLE
  proveedores (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    calle VARCHAR(150) NULL,
    colonia VARCHAR(100) NULL,
    ciudad VARCHAR(100) NULL,
    estado VARCHAR(100) NULL,
    codigo_postal CHAR(5) NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE
  );

-- Un proveedor puede tener varios teléfonos y varios correos
CREATE TABLE
  proveedor_telefonos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    proveedor_id INT NOT NULL,
    telefono VARCHAR(15) NOT NULL,
    tipo ENUM ('oficina', 'celular', 'whatsapp', 'otro') NOT NULL DEFAULT 'oficina',
    es_principal BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE KEY uq_proveedor_telefono (proveedor_id, telefono),
    FOREIGN KEY (proveedor_id) REFERENCES proveedores (id) ON DELETE CASCADE
  );

CREATE TABLE
  proveedor_correos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    proveedor_id INT NOT NULL,
    correo VARCHAR(100) NOT NULL,
    es_principal BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE KEY uq_proveedor_correo (proveedor_id, correo),
    FOREIGN KEY (proveedor_id) REFERENCES proveedores (id) ON DELETE CASCADE
  );

-- ============================================================
-- PRODUCTOS E INVENTARIO
-- ============================================================
CREATE TABLE
  productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(150) NOT NULL,
    codigo_barras VARCHAR(50) NOT NULL UNIQUE,
    categoria_id INT NOT NULL,
    presentacion VARCHAR(50) NULL,
    -- descripción libre (ej. '100 hojas')
    unidad_medida_id INT NOT NULL,
    precio DECIMAL(10, 2) NOT NULL,
    stock_mostrador INT NOT NULL DEFAULT 0,
    estado_id TINYINT UNSIGNED NOT NULL DEFAULT 1,
    -- 1 = activo
    ubicacion_id INT NULL,
    creado_en DATETIME DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_producto_precio CHECK (precio >= 0),
    CONSTRAINT chk_producto_mostrador CHECK (stock_mostrador >= 0),
    FOREIGN KEY (categoria_id) REFERENCES categorias (id),
    FOREIGN KEY (unidad_medida_id) REFERENCES unidades_medida (id),
    FOREIGN KEY (estado_id) REFERENCES estados_producto (id),
    FOREIGN KEY (ubicacion_id) REFERENCES ubicaciones (id) ON DELETE SET NULL
  );

-- Relación muchos-a-muchos: producto <-> proveedores
CREATE TABLE
  producto_proveedor (
    producto_id INT NOT NULL,
    proveedor_id INT NOT NULL,
    PRIMARY KEY (producto_id, proveedor_id),
    FOREIGN KEY (producto_id) REFERENCES productos (id) ON DELETE CASCADE,
    FOREIGN KEY (proveedor_id) REFERENCES proveedores (id) ON DELETE CASCADE
  );

-- ============================================================
-- PEDIDOS A PROVEEDOR
-- ============================================================
CREATE TABLE
  pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    folio VARCHAR(30) NOT NULL UNIQUE,
    proveedor_id INT NOT NULL,
    fecha DATETIME NOT NULL,
    destino ENUM ('almacen', 'mostrador') NOT NULL DEFAULT 'almacen',
    estado ENUM (
      'pendiente',
      'en_transito',
      'incompleto',
      'recibido',
      'cancelado'
    ) NOT NULL DEFAULT 'pendiente',
    fecha_recepcion DATETIME NULL,
    -- Auditoría de quién realizó cada acción (HU-50)
    creado_por_id INT NULL,
    recibido_por_id INT NULL,
    estado_actualizado_por_id INT NULL,
    FOREIGN KEY (proveedor_id) REFERENCES proveedores (id),
    FOREIGN KEY (creado_por_id) REFERENCES usuarios (id) ON DELETE SET NULL,
    FOREIGN KEY (recibido_por_id) REFERENCES usuarios (id) ON DELETE SET NULL,
    FOREIGN KEY (estado_actualizado_por_id) REFERENCES usuarios (id) ON DELETE SET NULL
  );

CREATE TABLE
  pedido_detalle (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad_solicitada INT NOT NULL,
    cantidad_recibida INT NOT NULL DEFAULT 0,
    costo_unitario DECIMAL(10, 2) NOT NULL,
    -- Derivado de las cantidades (ya no se almacena)
    estado_linea VARCHAR(10) GENERATED ALWAYS AS (
      CASE
        WHEN cantidad_recibida = 0 THEN 'pendiente'
        WHEN cantidad_recibida >= cantidad_solicitada THEN 'completo'
        ELSE 'incompleto'
      END
    ) VIRTUAL,
    UNIQUE KEY uq_pedido_producto (pedido_id, producto_id),
    CONSTRAINT chk_pd_solicitada CHECK (cantidad_solicitada > 0),
    CONSTRAINT chk_pd_recibida CHECK (cantidad_recibida >= 0),
    CONSTRAINT chk_pd_costo CHECK (costo_unitario >= 0),
    FOREIGN KEY (pedido_id) REFERENCES pedidos (id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos (id)
  );

-- Lotes en almacén. La existencia de almacén = SUM(cantidad) de lotes
-- 'registrado' (ver vista v_stock_almacen); ya no hay triggers.
CREATE TABLE
  lotes_producto (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT NOT NULL,
    pedido_detalle_id INT NULL,
    -- origen del lote, si vino de un pedido
    cantidad INT NOT NULL DEFAULT 0,
    fecha_caducidad DATE NULL,
    recibido_en DATETIME DEFAULT CURRENT_TIMESTAMP,
    estado ENUM ('pendiente', 'registrado') NOT NULL DEFAULT 'registrado',
    CONSTRAINT chk_lote_cantidad CHECK (cantidad >= 0),
    FOREIGN KEY (producto_id) REFERENCES productos (id) ON DELETE CASCADE,
    FOREIGN KEY (pedido_detalle_id) REFERENCES pedido_detalle (id) ON DELETE SET NULL
  );

-- Movimientos de inventario (Kardex / historial)
CREATE TABLE
  movimientos_inventario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    producto_id INT NOT NULL,
    tipo_movimiento_id INT NOT NULL,
    cantidad INT NOT NULL,
    ubicacion ENUM ('almacen', 'mostrador') NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    usuario_id INT NOT NULL,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_mov_producto_fecha (producto_id, fecha),
    FOREIGN KEY (producto_id) REFERENCES productos (id) ON DELETE CASCADE,
    FOREIGN KEY (tipo_movimiento_id) REFERENCES tipos_movimiento (id),
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id)
  );

-- ============================================================
-- VENTAS
-- ============================================================
-- Subtotal, descuentos, IVA y total NO se guardan: se calculan desde
-- venta_detalle (vista v_ventas).
CREATE TABLE
  ventas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    folio VARCHAR(30) NULL UNIQUE,
    usuario_id INT NOT NULL,
    fecha DATETIME DEFAULT CURRENT_TIMESTAMP,
    metodo_pago ENUM ('efectivo', 'tarjeta', 'transferencia') NOT NULL DEFAULT 'efectivo',
    num_autorizacion VARCHAR(6) NULL UNIQUE,
    estado ENUM (
      'completada',
      'solicitada_cancelacion',
      'cancelada'
    ) NOT NULL DEFAULT 'completada',
    motivo_cancelacion VARCHAR(255) NULL,
    cancelacion_solicitada_por INT NULL,
    cancelada_por INT NULL,
    fecha_cancelacion DATETIME NULL,
    INDEX idx_ventas_fecha (fecha),
    CONSTRAINT chk_autorizacion_efectivo CHECK (
      metodo_pago <> 'efectivo'
      OR num_autorizacion IS NULL
    ),
    FOREIGN KEY (usuario_id) REFERENCES usuarios (id),
    FOREIGN KEY (cancelacion_solicitada_por) REFERENCES usuarios (id),
    FOREIGN KEY (cancelada_por) REFERENCES usuarios (id)
  );

CREATE TABLE
  venta_detalle (
    id INT AUTO_INCREMENT PRIMARY KEY,
    venta_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10, 2) NOT NULL,
    -- precio histórico al momento de la venta
    descuento_tipo ENUM ('porcentaje', 'monto') NOT NULL DEFAULT 'monto',
    descuento_valor DECIMAL(10, 2) NOT NULL DEFAULT 0,
    -- Derivados (el orden importa: cada uno usa los anteriores)
    subtotal_linea DECIMAL(10, 2) GENERATED ALWAYS AS (ROUND(cantidad * precio_unitario, 2)) VIRTUAL,
    descuento_linea DECIMAL(10, 2) GENERATED ALWAYS AS (
      CASE
        WHEN descuento_tipo = 'porcentaje' THEN ROUND(
          cantidad * precio_unitario * descuento_valor / 100,
          2
        )
        ELSE descuento_valor
      END
    ) VIRTUAL,
    total_linea DECIMAL(10, 2) GENERATED ALWAYS AS (subtotal_linea - descuento_linea) VIRTUAL,
    UNIQUE KEY uq_venta_producto (venta_id, producto_id),
    CONSTRAINT chk_vd_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_vd_precio CHECK (precio_unitario >= 0),
    CONSTRAINT chk_vd_descuento CHECK (
      descuento_valor >= 0
      AND (
        (
          descuento_tipo = 'porcentaje'
          AND descuento_valor <= 100
        )
        OR (
          descuento_tipo = 'monto'
          AND descuento_valor <= cantidad * precio_unitario
        )
      )
    ),
    FOREIGN KEY (venta_id) REFERENCES ventas (id) ON DELETE CASCADE,
    FOREIGN KEY (producto_id) REFERENCES productos (id)
  );

-- ============================================================
-- FACTURACIÓN (SIMULADA, fines académicos: sin timbrado ni UUID SAT)
-- ============================================================
-- Datos fiscales del contribuyente (dependen del RFC, no de la factura)
CREATE TABLE
  clientes_fiscales (
    rfc VARCHAR(13) PRIMARY KEY,
    nombre_razon_social VARCHAR(150) NOT NULL,
    codigo_postal CHAR(5) NOT NULL,
    regimen_fiscal CHAR(3) NOT NULL,
    FOREIGN KEY (regimen_fiscal) REFERENCES cat_regimen_fiscal (clave)
  );

-- venta_id UNIQUE: una venta solo admite una solicitud de facturación.
CREATE TABLE
  facturas (
    id INT AUTO_INCREMENT PRIMARY KEY,
    venta_id INT NOT NULL UNIQUE,
    folio_factura VARCHAR(30) NULL UNIQUE,
    rfc VARCHAR(13) NOT NULL,
    uso_cfdi VARCHAR(4) NOT NULL,
    correo VARCHAR(120) NULL,
    -- si es NULL, no se envía por correo
    acepta_aviso_privacidad TINYINT (1) NOT NULL DEFAULT 0,
    estado ENUM ('solicitada', 'emitida', 'cancelada') NOT NULL DEFAULT 'solicitada',
    fecha_solicitud DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (venta_id) REFERENCES ventas (id),
    FOREIGN KEY (rfc) REFERENCES clientes_fiscales (rfc),
    FOREIGN KEY (uso_cfdi) REFERENCES cat_uso_cfdi (clave)
  );

-- ============================================================
-- VISTAS (datos derivados)
-- ============================================================
CREATE VIEW
  v_stock_almacen AS
SELECT
  p.id AS producto_id,
  COALESCE(SUM(l.cantidad), 0) AS stock_almacen
FROM
  productos p
  LEFT JOIN lotes_producto l ON l.producto_id = p.id
  AND l.estado = 'registrado'
GROUP BY
  p.id;

CREATE VIEW
  v_productos AS
SELECT
  p.id,
  p.nombre,
  p.codigo_barras,
  c.nombre AS categoria,
  p.presentacion,
  u.nombre AS unidad_medida,
  p.precio,
  s.stock_almacen,
  p.stock_mostrador,
  e.nombre AS estado,
  ub.area,
  ub.pasillo,
  ub.seccion,
  p.creado_en
FROM
  productos p
  JOIN categorias c ON c.id = p.categoria_id
  JOIN unidades_medida u ON u.id = p.unidad_medida_id
  JOIN estados_producto e ON e.id = p.estado_id
  JOIN v_stock_almacen s ON s.producto_id = p.id
  LEFT JOIN ubicaciones ub ON ub.id = p.ubicacion_id;

-- Totales de venta. IVA = 16 % de (subtotal - descuentos).
CREATE VIEW
  v_ventas AS
SELECT
  x.*,
  ROUND(x.subtotal - x.descuentos + x.iva, 2) AS total
FROM
  (
    SELECT
      v.id,
      v.folio,
      v.usuario_id,
      u.nombre_completo AS colaborador,
      v.fecha,
      v.metodo_pago,
      v.num_autorizacion,
      v.estado,
      v.motivo_cancelacion,
      v.cancelacion_solicitada_por,
      v.cancelada_por,
      v.fecha_cancelacion,
      COALESCE(t.subtotal, 0) AS subtotal,
      COALESCE(t.descuentos, 0) AS descuentos,
      ROUND(
        (
          COALESCE(t.subtotal, 0) - COALESCE(t.descuentos, 0)
        ) * 0.16,
        2
      ) AS iva,
      f.folio_factura AS folio_facturacion,
      IF (f.id IS NULL, 'sin_facturar', 'solicitada') AS estado_facturacion
    FROM
      ventas v
      JOIN usuarios u ON u.id = v.usuario_id
      LEFT JOIN (
        SELECT
          venta_id,
          SUM(subtotal_linea) AS subtotal,
          SUM(descuento_linea) AS descuentos
        FROM
          venta_detalle
        GROUP BY
          venta_id
      ) t ON t.venta_id = v.id
      LEFT JOIN facturas f ON f.venta_id = v.id
  ) x;

ALTER TABLE productos
ADD COLUMN activo TINYINT (1) DEFAULT 1;