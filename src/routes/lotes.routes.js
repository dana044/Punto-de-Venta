/**
 * @file lotes.routes.js
 * @description Rutas del API para la gestión de lotes.
 * @author Dana Carmona Santamaria (Tracker - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 * @version 1.1.0
 */
const express = require('express');
const router = express.Router();
const lotesController = require('../controllers/lotes.controller.js');
const { verificarToken, permitirRoles } = require('../middlewares/auth.middleware.js');

router.post(
    '/productos/:id/lotes',
    verificarToken,
    permitirRoles('administrador', 'almacenista'),
    lotesController.registrarLote
);
router.get(
    '/productos/:id/lotes',
    verificarToken,
    permitirRoles('administrador', 'almacenista'),
    lotesController.listarLotesDeProducto
);
router.put(
    '/lotes/:id',
    verificarToken,
    permitirRoles('administrador', 'almacenista'),
    lotesController.actualizarLote
);
router.delete(
    '/lotes/:id',
    verificarToken,
    permitirRoles('administrador', 'almacenista'),
    lotesController.eliminarLote
);

module.exports = router;