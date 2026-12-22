/**
 * @file pos.routes.js
 * @description Rutas para el módulo de punto de venta
 * @author Jetzaly Josmery Tello Campos (Coach - Programadora XP)
 * @author Diego Rafael Jiménez Trujano (The Peacemaker - Programador XP)
 * @author Alfonso Mendoza Vásquez (Doomsayer - Programador XP)
 * @author Stephanie Elizdeth Hernández Prieto (Manager - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 */

const express = require('express');
const router = express.Router();
const posController = require('../controllers/pos.controller.js');
const { verificarToken, permitirRoles } = require('../middlewares/auth.middleware.js');

router.post(
    '/abrir',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.abrirVenta
);
router.get(
    '/siguiente-folio',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.obtenerSiguienteFolio
);
router.post(
    '/calcular',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.calcularTotales
);
router.post(
    '/cobrar',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.procesarCobro
);
router.get(
    '/reporte-mensual',
    verificarToken,
    permitirRoles('administrador'),
    posController.obtenerReporteVentaMensual
);
router.get(
    '/reporte-diario',
    verificarToken,
    permitirRoles('administrador'),
    posController.obtenerReporteDiario
);
router.get(
    '/reporte-presentacion',
    verificarToken,
    permitirRoles('administrador'),
    posController.obtenerReportePresentacion
);

// Rutas añadidas: Compras por distribuidor e Historial de ventas
router.get(
    '/reporte-compras',
    verificarToken,
    permitirRoles('administrador'),
    posController.obtenerReporteCompras
);
router.get(
    '/historial',
    verificarToken,
    permitirRoles('administrador', 'cajero'),
    posController.consultarHistorialVentas
);
router.post(
    '/ventas/:id/solicitar-cancelacion',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.pedirCancelacionVenta
);
router.post(
    '/ventas/:id/autorizar-cancelacion',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.aprobarCancelacionVenta
);

router.post(
    '/autorizar-eliminacion',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.autorizarEliminacion
);
router.get(
    '/administradores-activos',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.listarAdministradoresActivos
);
router.get(
    '/catalogo/categorias',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.listarCategoriasCatalogo
);
router.get(
    '/catalogo/productos',
    verificarToken,
    permitirRoles('cajero', 'administrador'),
    posController.listarProductosCatalogo
);

module.exports = router;