-- ============================================================
-- Migración incremental - Etapa 1 de Seguridad (MySQL 8.0.16+)
-- Conserva los datos existentes.
-- @author Citlaly Morales Viveros (Cliente / Programadora XP)
-- ============================================================
USE punto_de_venta;

-- ============================================================
-- PASO 1. DIAGNÓSTICO PREVIO (SOLO LECTURA)
-- Ejecutar primero y revisar la salida antes del Paso 2.
-- ============================================================
SHOW COLUMNS
FROM
    ventas;

SHOW
CREATE VIEW
    v_ventas;

SELECT
    *
FROM
    tipos_movimiento;

SHOW INDEX
FROM
    usuarios;

-- Verificar correos duplicados sin distinguir mayúsculas, espacios ni rol
SELECT
    LOWER(TRIM(correo)) AS correo_normalizado,
    COUNT(*) AS total,
    GROUP_CONCAT (
        CONCAT (id, ':', rol_id, ':', correo) SEPARATOR ' | '
    ) AS registros
FROM
    usuarios
GROUP BY
    LOWER(TRIM(correo))
HAVING
    COUNT(*) > 1;

-- ============================================================
-- PASO 2. ACTUALIZAR TABLA ventas
-- Ejecutar únicamente las líneas ADD COLUMN / ADD CONSTRAINT
-- que NO aparezcan ya en el resultado de SHOW COLUMNS FROM ventas.
-- ============================================================
ALTER TABLE ventas
ADD COLUMN estado ENUM (
    'completada',
    'solicitada_cancelacion',
    'cancelada'
) NOT NULL DEFAULT 'completada',
ADD COLUMN motivo_cancelacion VARCHAR(255) NULL,
ADD COLUMN cancelacion_solicitada_por INT NULL,
ADD COLUMN cancelada_por INT NULL,
ADD COLUMN fecha_cancelacion DATETIME NULL,
ADD CONSTRAINT fk_ventas_cancelacion_solicitada_por FOREIGN KEY (cancelacion_solicitada_por) REFERENCES usuarios (id),
ADD CONSTRAINT fk_ventas_cancelada_por FOREIGN KEY (cancelada_por) REFERENCES usuarios (id);

-- ============================================================
-- PASO 3. ACTUALIZAR VISTA v_ventas
-- Ejecutar una vez que ventas cuente con las columnas del Paso 2.
-- ============================================================
CREATE
OR REPLACE VIEW v_ventas AS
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

-- ============================================================
-- PASO 4. AGREGAR TIPO DE MOVIMIENTO PARA KARDEX (IDEMPOTENTE)
-- ============================================================
INSERT IGNORE INTO tipos_movimiento (codigo, descripcion)
VALUES
    (
        'cancelacion_venta',
        'Devolución por cancelación de venta'
    );

-- ============================================================
-- PASO 5 (CONDICIONAL). UNICIDAD DE CORREO EN usuarios
-- NO ejecutar si la consulta de duplicados del Paso 1 devolvió filas
-- ni si SHOW INDEX FROM usuarios ya muestra un índice UNIQUE exclusivo
-- sobre la columna correo.
-- Si existe un índice UNIQUE compuesto (ej. correo + rol_id), eliminarlo
-- primero con: DROP INDEX <nombre_del_indice> ON usuarios;
-- ============================================================
-- UPDATE usuarios SET correo = LOWER(TRIM(correo));
-- ALTER TABLE usuarios ADD UNIQUE KEY uq_usuarios_correo (correo);