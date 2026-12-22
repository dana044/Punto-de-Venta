/**
 * @file pos.controller.js
 * @description Controlador del punto de venta, reportes analíticos de ventas (HU-40) e historial de ventas.
 * @author Jetzaly Josmery Tello Campos (Coach - Programadora XP)
 * @author Diego Rafael Jiménez Trujano (The Peacemaker - Programador XP)
 * @author Alfonso Mendoza Vásquez (Doomsayer - Programador XP)
 * @author Stephanie Elizdeth Hernández Prieto (Manager - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 */

const bcrypt = require('bcryptjs');
const salesService = require('../services/sales.service.js');
const SaleModel = require('../models/sale.model.js');
const { getAdministradoresActivos, getUserAuthById } = require('../models/user.model.js');

const abrirVenta = async (req, res) => {
  try {
    const cajeroId = req.user && req.user.id;

    if (!cajeroId) {
      return res.status(401).json({ success: false, message: 'No autenticado. Se requiere el ID del cajero para abrir la venta.' });
    }

    const nuevaVenta = await SaleModel.createSale(cajeroId);

    return res.status(201).json({
      success: true,
      message: 'Venta abierta exitosamente.',
      data: nuevaVenta
    });
  } catch (error) {
    console.error('[Error Log - ERROR EN APERTURA DE VENTA]:', error);
    return res.status(500).json({ success: false, message: 'Error interno al generar el folio de venta.' });
  }
};

const obtenerSiguienteFolio = async (req, res) => {
  try {
    const data = await SaleModel.getSiguienteFolio();
    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error('[Error Log - ERROR AL CONSULTAR SIGUIENTE FOLIO]:', error);
    return res.status(500).json({ success: false, message: 'Error interno al consultar el siguiente folio.' });
  }
};

const calcularTotales = async (req, res) => {
  try {
    const { items } = req.body;
    const resultado = await salesService.calcularVenta(items);

    if (!resultado.ok) {
      return res.status(400).json({ mensaje: resultado.mensaje });
    }

    return res.status(200).json(resultado.resultado);
  } catch (error) {
    console.error("Error al calcular totales:", error);
    return res.status(500).json({ mensaje: "Error interno al calcular la venta." });
  }
};

const procesarCobro = async (req, res) => {
  try {
    const { items, metodoPago, montoRecibido, numAutorizacion } = req.body;
    const usuarioId = req.user && req.user.id;

    if (!usuarioId) {
      return res.status(401).json({ mensaje: 'Se requiere el usuario en sesión para cobrar. Vuelve a iniciar sesión.' });
    }

    const resultado = await salesService.registrarVenta(items, usuarioId, metodoPago, montoRecibido, numAutorizacion);

    if (!resultado.ok) {
      return res.status(400).json({ mensaje: resultado.mensaje });
    }

    return res.status(201).json(resultado.resultado);
  } catch (error) {
    console.error("Error al procesar cobro:", error);
    return res.status(500).json({ mensaje: "Error interno al procesar el pago." });
  }
};

const obtenerReporteVentaMensual = async (req, res) => {
  try {
    const { anio, mes } = req.query;

    if (!anio || !mes) {
      return res.status(400).json({
        mensaje: 'Debes proporcionar los parámetros "anio" y "mes" para generar el reporte.'
      });
    }

    const ranking = await SaleModel.getRankingMensual(anio, mes);

    return res.status(200).json({
      total: ranking.length,
      ranking
    });
  } catch (error) {
    console.error('[Error Log - ERROR REPORTE MENSUAL HU-40]:', error);
    return res.status(500).json({ mensaje: 'Error interno al consultar las ventas mensuales.' });
  }
};

const listarCategoriasCatalogo = async (req, res) => {
  try {
    const categorias = await SaleModel.getCategoriasCatalogo();
    return res.status(200).json({ categorias });
  } catch (error) {
    console.error('[Error Log - ERROR CATALOGO POS CATEGORIAS]:', error);
    return res.status(500).json({ mensaje: 'Error interno al consultar las categorías.' });
  }
};

const listarProductosCatalogo = async (req, res) => {
  try {
    const categoria = (req.query.categoria || '').trim();
    const termino = (req.query.q || '').trim();

    const productos = await SaleModel.getProductosCatalogo(categoria, termino);
    return res.status(200).json({ productos });
  } catch (error) {
    console.error('[Error Log - ERROR CATALOGO POS PRODUCTOS]:', error);
    return res.status(500).json({ mensaje: 'Error interno al consultar los productos.' });
  }
};

const leerPeriodoReporte = (req) => {
  const anio = Number(req.query.anio);
  const mes = Number(req.query.mes);

  if (!Number.isInteger(anio) || anio < 2000 || anio > 2100) return null;
  if (!Number.isInteger(mes) || mes < 1 || mes > 12) return null;
  return { anio, mes };
};

const esFechaValida = (fecha) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha || '')) return false;

  const [anio, mes, dia] = fecha.split('-').map(Number);
  const fechaJs = new Date(Date.UTC(anio, mes - 1, dia));
  return fechaJs.getUTCFullYear() === anio
    && fechaJs.getUTCMonth() === mes - 1
    && fechaJs.getUTCDate() === dia;
};

const obtenerReporteDiario = async (req, res) => {
  try {
    const fecha = req.query.fecha;
    if (!esFechaValida(fecha)) {
      return res.status(400).json({
        mensaje: 'Debes proporcionar una "fecha" válida (AAAA-MM-DD) para generar el reporte.'
      });
    }

    const ventas = await SaleModel.getReporteDiario(fecha);

    return res.status(200).json({
      fecha,
      total: ventas.length,
      ventas
    });
  } catch (error) {
    console.error('[Error Log - ERROR REPORTE DIARIO DE VENTAS]:', error);
    return res.status(500).json({ mensaje: 'Error interno al consultar las ventas del día.' });
  }
};

const obtenerReportePresentacion = async (req, res) => {
  try {
    const periodo = leerPeriodoReporte(req);
    if (!periodo) {
      return res.status(400).json({
        mensaje: 'Debes proporcionar un "anio" y un "mes" válidos para generar el reporte.'
      });
    }

    const presentaciones = await SaleModel.getReportePresentacion(periodo.anio, periodo.mes);

    return res.status(200).json({
      total: presentaciones.length,
      presentaciones
    });
  } catch (error) {
    console.error('[Error Log - ERROR REPORTE POR PRESENTACION]:', error);
    return res.status(500).json({ mensaje: 'Error interno al consultar las ventas por presentación.' });
  }
};

/**
 * Reporte de compras por distribuidor y rango de fechas.
 */
const obtenerReporteCompras = async (req, res) => {
  try {
    const { inicio, fin } = req.query;
    if (!esFechaValida(inicio) || !esFechaValida(fin)) {
      return res.status(400).json({ mensaje: 'Rango de fechas inválido (AAAA-MM-DD).' });
    }

    const compras = await SaleModel.getReporteCompras(inicio, fin);
    return res.status(200).json({ compras });
  } catch (error) {
    console.error('[Error Log - ERROR REPORTE COMPRAS DISTRIBUIDOR]:', error);
    return res.status(500).json({ mensaje: 'Error al consultar las compras por distribuidor.' });
  }
};

/**
 * Consulta el historial de ventas con filtros de empleado y día.
 * Toma el rol y el ID exclusivamente desde `req.user` (verificado en BD).
 */
const consultarHistorialVentas = async (req, res) => {
  try {
    const usuarioSesionId = req.user && req.user.id;
    const rol = String((req.user && req.user.rol) || '').toLowerCase();

    if (!usuarioSesionId) {
      return res.status(401).json({ mensaje: 'No autenticado. Inicia sesión nuevamente.' });
    }

    const filtros = {};

    // Si es cajero, solo se le permite consultar su propio historial
    if (rol === 'cajero') {
      filtros.usuarioId = usuarioSesionId;
    } else if (req.query.usuarioId) {
      filtros.usuarioId = req.query.usuarioId;
    }

    if (req.query.fecha) filtros.fecha = req.query.fecha;
    if (req.query.estado) filtros.estado = req.query.estado;

    const historial = await SaleModel.getHistorialVentas(filtros);
    return res.status(200).json({ historial });
  } catch (error) {
    console.error('[Error Log - ERROR HISTORIAL VENTAS]:', error);
    return res.status(500).json({ mensaje: 'Error al consultar el historial de ventas.' });
  }
};

/**
 * Límite compartido de intentos fallidos para las autorizaciones de cancelación y
 * eliminación. Llaves: `usuario:<id>` (5 fallos en 15 minutos) e `ip:<dirección>`
 * (25 fallos en 15 minutos; configurable con AUTH_LIMITE_IP). Solo cuentan las
 * contraseñas incorrectas (401). Ambas rutas comparten el mismo registro.
 */
const VENTANA_LIMITE_MS = 15 * 60 * 1000;
const MAX_FALLOS_USUARIO = 5;
const MAX_FALLOS_IP = Number(process.env.AUTH_LIMITE_IP) > 0 ? Number(process.env.AUTH_LIMITE_IP) : 25;
const MENSAJE_LIMITE = 'Demasiados intentos fallidos. Intenta de nuevo en 15 minutos.';
const registroFallos = new Map();

/**
 * Devuelve los fallos vigentes de una llave del limitador, descartando la ventana vencida.
 *
 * @function obtenerFallosVigentes
 * @param {string} clave - Llave del limitador.
 * @returns {number} Fallos dentro de la ventana activa.
 */
const obtenerFallosVigentes = (clave) => {
  const registro = registroFallos.get(clave);
  if (!registro) return 0;
  if (Date.now() - registro.inicio > VENTANA_LIMITE_MS) {
    registroFallos.delete(clave);
    return 0;
  }
  return registro.fallos;
};

/**
 * Indica si el usuario en sesión o su IP alcanzaron el límite de intentos fallidos.
 *
 * @function estaBloqueadoAutorizacion
 * @param {number|string} usuarioId - ID del usuario en sesión.
 * @param {string} ip - Dirección IP de la petición.
 * @returns {boolean} True si la petición debe rechazarse con 429.
 */
const estaBloqueadoAutorizacion = (usuarioId, ip) => (
  obtenerFallosVigentes(`usuario:${usuarioId}`) >= MAX_FALLOS_USUARIO
  || obtenerFallosVigentes(`ip:${ip}`) >= MAX_FALLOS_IP
);

/**
 * Registra un intento fallido en ambas llaves (usuario e IP).
 *
 * @function registrarFalloAutorizacion
 * @param {number|string} usuarioId - ID del usuario en sesión.
 * @param {string} ip - Dirección IP de la petición.
 * @returns {void}
 */
const registrarFalloAutorizacion = (usuarioId, ip) => {
  const ahora = Date.now();
  for (const clave of [`usuario:${usuarioId}`, `ip:${ip}`]) {
    const registro = registroFallos.get(clave);
    if (!registro || ahora - registro.inicio > VENTANA_LIMITE_MS) {
      registroFallos.set(clave, { fallos: 1, inicio: ahora });
    } else {
      registro.fallos += 1;
    }
  }
};

/**
 * Reinicia el contador individual del usuario tras una contraseña correcta.
 *
 * @function reiniciarFallosUsuario
 * @param {number|string} usuarioId - ID del usuario en sesión.
 * @returns {void}
 */
const reiniciarFallosUsuario = (usuarioId) => {
  registroFallos.delete(`usuario:${usuarioId}`);
};

const limpiadorRegistroFallos = setInterval(() => {
  const ahora = Date.now();
  for (const [clave, registro] of registroFallos) {
    if (ahora - registro.inicio > VENTANA_LIMITE_MS) registroFallos.delete(clave);
  }
}, VENTANA_LIMITE_MS);
limpiadorRegistroFallos.unref();

/**
 * Resuelve el administrador que autoriza una operación sensible (Opción 1A).
 * - Sesión de administrador: usa su propia cuenta e ignora cualquier `adminId` enviado.
 * - Sesión de cajero: exige `adminId` de un administrador activo.
 *
 * @async
 * @function resolverAdministradorAutorizador
 * @param {import('express').Request} req - Petición con `req.user` y `req.body`.
 * @returns {Promise<{ok: boolean, status?: number, mensaje?: string, administrador?: Object}>}
 *   Administrador validado, o el estado HTTP y mensaje a devolver.
 */
const resolverAdministradorAutorizador = async (req) => {
  const rolSesion = String((req.user && req.user.rol) || '').toLowerCase();
  let adminId = req.user.id;

  if (rolSesion === 'cajero') {
    adminId = Number(req.body && req.body.adminId);
    if (!Number.isInteger(adminId) || adminId <= 0) {
      return { ok: false, status: 400, mensaje: 'Selecciona el administrador que autoriza la operación.' };
    }
  }

  const administrador = await getUserAuthById(adminId);
  if (!administrador || !administrador.activo || administrador.role !== 'administrador' || !administrador.password) {
    return { ok: false, status: 403, mensaje: 'El usuario seleccionado no es un administrador activo.' };
  }

  return { ok: true, administrador };
};

/**
 * Solicitar cancelación de venta (por cajero o empleado).
 */
const pedirCancelacionVenta = async (req, res) => {
  try {
    const { id } = req.params;
    const { motivo } = req.body;
    const usuarioSesionId = req.user && req.user.id;
    const rolSesion = String((req.user && req.user.rol) || '').toLowerCase();

    if (!usuarioSesionId) {
      return res.status(401).json({ mensaje: 'No autenticado. Inicia sesión nuevamente.' });
    }

    if (typeof motivo !== 'string' || !motivo.trim()) {
      return res.status(400).json({ mensaje: 'Debes indicar el motivo de la cancelación.' });
    }

    // Un cajero solo puede solicitar la cancelación de sus propias ventas.
    const propietarioIdRequerido = rolSesion === 'cajero' ? usuarioSesionId : null;
    const ok = await SaleModel.solicitarCancelacion(id, motivo, usuarioSesionId, propietarioIdRequerido);
    if (!ok) {
      return res.status(400).json({
        mensaje: 'No se pudo solicitar la cancelación. Verifica que la venta exista, no esté ya cancelada y, si eres cajero, que sea tuya.'
      });
    }

    return res.status(200).json({ mensaje: 'Solicitud enviada para aprobación del administrador.' });
  } catch (error) {
    console.error('[Error Log - ERROR SOLICITAR CANCELACION]:', error);
    return res.status(500).json({ mensaje: 'Error al solicitar la cancelación de la venta.' });
  }
};

/**
 * Autoriza la cancelación de una venta con la contraseña de un administrador activo
 * (Opción 1A: el cajero elige el administrador; un administrador en sesión usa su propia cuenta).
 * Aplica el limitador compartido de intentos fallidos.
 */
const aprobarCancelacionVenta = async (req, res) => {
  try {
    const { id } = req.params;
    const { contrasena, motivo } = req.body;
    const usuarioSesionId = req.user && req.user.id;
    const rolSesion = String((req.user && req.user.rol) || '').toLowerCase();

    if (!usuarioSesionId) {
      return res.status(401).json({ mensaje: 'No autenticado. Inicia sesión nuevamente.' });
    }

    if (!['cajero', 'administrador'].includes(rolSesion)) {
      return res.status(403).json({ mensaje: 'No tienes permisos para autorizar la cancelación de ventas.' });
    }

    if (typeof contrasena !== 'string' || !contrasena) {
      return res.status(400).json({ mensaje: 'Se requiere la contraseña del administrador para autorizar la cancelación.' });
    }

    if (estaBloqueadoAutorizacion(usuarioSesionId, req.ip)) {
      return res.status(429).json({ mensaje: MENSAJE_LIMITE });
    }

    const seleccion = await resolverAdministradorAutorizador(req);
    if (!seleccion.ok) {
      return res.status(seleccion.status).json({ mensaje: seleccion.mensaje });
    }
    const { administrador } = seleccion;

    const passwordValida = await bcrypt.compare(contrasena, administrador.password);
    if (!passwordValida) {
      registrarFalloAutorizacion(usuarioSesionId, req.ip);
      return res.status(401).json({ mensaje: 'Contraseña de administrador incorrecta. Cancelación rechazada.' });
    }
    reiniciarFallosUsuario(usuarioSesionId);

    // Un cajero solo puede cancelar ventas propias; un administrador no tiene esa restricción.
    const propietarioIdRequerido = rolSesion === 'cajero' ? usuarioSesionId : null;
    const ok = await SaleModel.autorizarCancelacion(id, administrador.id, {
      motivo,
      solicitanteId: usuarioSesionId,
      propietarioIdRequerido
    });
    if (!ok) {
      return res.status(400).json({ mensaje: 'No se pudo cancelar la venta. Verifica que no haya sido cancelada previamente.' });
    }

    return res.status(200).json({
      mensaje: `Venta cancelada exitosamente por ${administrador.nombreCompleto}. La mercancía regresó al stock.`
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({ mensaje: error.message });
    }
    console.error('[Error Log - ERROR APROBAR CANCELACION]:', error);
    return res.status(500).json({ mensaje: 'Error interno al autorizar la cancelación de la venta.' });
  }
};

/**
 * Autoriza quitar productos del carrito verificando los permisos del usuario
 * en sesión y la contraseña de un administrador activo mediante bcrypt.
 */
const autorizarEliminacion = async (req, res) => {
  try {
    const { contrasena } = req.body;
    const usuarioSesionId = req.user && req.user.id;
    const rolSesion = String((req.user && req.user.rol) || '').toLowerCase();

    if (!usuarioSesionId) {
      return res.status(401).json({ mensaje: 'No autenticado. Inicia sesión nuevamente.' });
    }

    if (!['cajero', 'administrador'].includes(rolSesion)) {
      return res.status(403).json({ mensaje: 'No tienes permisos para solicitar esta autorización.' });
    }

    if (typeof contrasena !== 'string' || !contrasena) {
      return res.status(400).json({ mensaje: 'Ingresa la contraseña del administrador.' });
    }

    if (estaBloqueadoAutorizacion(usuarioSesionId, req.ip)) {
      return res.status(429).json({ mensaje: MENSAJE_LIMITE });
    }

    const seleccion = await resolverAdministradorAutorizador(req);
    if (!seleccion.ok) {
      return res.status(seleccion.status).json({ mensaje: seleccion.mensaje });
    }
    const { administrador } = seleccion;

    const coincide = await bcrypt.compare(contrasena, administrador.password);
    if (!coincide) {
      registrarFalloAutorizacion(usuarioSesionId, req.ip);
      return res.status(401).json({ mensaje: 'Contraseña de administrador incorrecta.' });
    }
    reiniciarFallosUsuario(usuarioSesionId);

    return res.status(200).json({
      autorizado: true,
      administrador: administrador.nombreCompleto
    });
  } catch (error) {
    console.error('[Error Log - ERROR AUTORIZACION DE ELIMINACION]:', error);
    return res.status(500).json({ mensaje: 'Error interno al validar la autorización.' });
  }
};

/**
 * Lista los administradores activos con solo su ID y nombre, para el selector de autorización.
 * No incluye contraseñas ni otros datos sensibles.
 *
 * @async
 * @function listarAdministradoresActivos
 * @param {import('express').Request} req - Petición HTTP de Express.
 * @param {import('express').Response} res - Respuesta HTTP con `administradores`.
 * @returns {Promise<Object>} Respuesta JSON con estado 200 o 500.
 */
const listarAdministradoresActivos = async (req, res) => {
  try {
    const administradores = await getAdministradoresActivos();
    return res.status(200).json({
      administradores: administradores.map(({ id, nombreCompleto }) => ({ id, nombreCompleto }))
    });
  } catch (error) {
    console.error('[Error Log - ERROR ADMINISTRADORES ACTIVOS]:', error);
    return res.status(500).json({ mensaje: 'Error interno al consultar los administradores activos.' });
  }
};

module.exports = {
  abrirVenta,
  obtenerSiguienteFolio,
  calcularTotales,
  procesarCobro,
  obtenerReporteVentaMensual,
  obtenerReporteDiario,
  obtenerReportePresentacion,
  obtenerReporteCompras,
  consultarHistorialVentas,
  pedirCancelacionVenta,
  aprobarCancelacionVenta,
  autorizarEliminacion,
  listarAdministradoresActivos,
  listarCategoriasCatalogo,
  listarProductosCatalogo
};