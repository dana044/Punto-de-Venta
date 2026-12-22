/**
 * @file receiving.routes.js
 * @description Rutas para la generación y recepción de pedidos a proveedores (HU-31 y HU-32).
 * @author Jetzaly Josmery Tello Campos (Coach - Programadora XP)
 * @author Stephanie Elizdeth Hernández Prieto (Manager - Programadora XP)
 * @author Alfonso Mendoza Vásquez (Doomsayer - Programador XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 * @version 2.0.0
 */

const express = require('express');
const router = express.Router();
const receivingController = require('../controllers/receiving.controller.js');
const { verificarToken, permitirRoles } = require('../middlewares/auth.middleware.js');

// HU-31: Filtrar productos que surte un proveedor seleccionado
router.get(
  '/proveedores/:proveedorId/productos',
  verificarToken,
  permitirRoles('administrador', 'almacenista'),
  receivingController.getProductosPorProveedor
);

// HU-31: Generar orden de reabastecimiento a distribuidores (permite múltiples líneas)
router.post(
  '/pedidos',
  verificarToken,
  permitirRoles('administrador', 'almacenista'),
  receivingController.crearPedido
);

// HU-32: Seguimiento de pedidos pendientes
router.get(
  '/pedidos',
  verificarToken,
  permitirRoles('administrador', 'almacenista'),
  receivingController.getPedidosPendientes
);

// Consulta de una orden por folio
router.get(
  '/pedidos/:folio',
  verificarToken,
  permitirRoles('administrador', 'almacenista'),
  receivingController.getDetallePedido
);

// HU-32: Recepción física de mercancía y actualización de existencias
router.post(
  '/pedidos/:folio/confirmar',
  verificarToken,
  permitirRoles('administrador', 'almacenista'),
  receivingController.confirmarRecepcion
);

// HU-33: Actualizar manualmente el estado de un pedido (solo administrador)
router.put(
  '/pedidos/:folio/estado',
  verificarToken,
  permitirRoles('administrador'),
  receivingController.actualizarEstadoPedido
);

module.exports = router;