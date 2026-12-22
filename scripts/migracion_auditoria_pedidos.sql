-- =====================================================================
-- Migración: auditoría de pedidos (HU-50)
-- Registra quién emitió, quién recibió y quién cambió el estado de cada pedido.
-- Ejecutar paso por paso. El PASO 1 solo consulta.
-- =====================================================================
-- PASO 1 (solo lectura): revisar la estructura actual
SHOW
CREATE TABLE
    pedidos;

SHOW COLUMNS
FROM
    usuarios LIKE 'id';

SHOW COLUMNS
FROM
    pedidos LIKE 'creado_por_id';

SHOW COLUMNS
FROM
    pedidos LIKE 'recibido_por_id';

SHOW COLUMNS
FROM
    pedidos LIKE 'estado_actualizado_por_id';

-- PASO 2: agregar columnas.
-- Si el PASO 1 muestra que alguna ya existe, quítala de esta lista antes de ejecutar.
ALTER TABLE pedidos
ADD COLUMN creado_por_id INT NULL,
ADD COLUMN recibido_por_id INT NULL,
ADD COLUMN estado_actualizado_por_id INT NULL;

-- PASO 3: llaves foráneas hacia usuarios.
-- ON DELETE SET NULL: si se elimina un empleado, el pedido se conserva con el campo vacío.
ALTER TABLE pedidos ADD CONSTRAINT fk_pedidos_creado_por FOREIGN KEY (creado_por_id) REFERENCES usuarios (id) ON DELETE SET NULL,
ADD CONSTRAINT fk_pedidos_recibido_por FOREIGN KEY (recibido_por_id) REFERENCES usuarios (id) ON DELETE SET NULL,
ADD CONSTRAINT fk_pedidos_estado_por FOREIGN KEY (estado_actualizado_por_id) REFERENCES usuarios (id) ON DELETE SET NULL;

-- PASO 4: verificación
SELECT
    id,
    folio,
    estado,
    creado_por_id,
    recibido_por_id,
    estado_actualizado_por_id
FROM
    pedidos
ORDER BY
    id DESC
LIMIT
    5;

-- ROLLBACK (solo si hace falta revertir):
-- ALTER TABLE pedidos DROP FOREIGN KEY fk_pedidos_creado_por, DROP FOREIGN KEY fk_pedidos_recibido_por, DROP FOREIGN KEY fk_pedidos_estado_por;
-- ALTER TABLE pedidos DROP COLUMN creado_por_id, DROP COLUMN recibido_por_id, DROP COLUMN estado_actualizado_por_id;