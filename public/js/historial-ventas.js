/**
 * Escapa caracteres HTML para insertar datos de la API en plantillas innerHTML.
 *
 * @function escapeHtml
 * @param {*} valor - Valor a escapar.
 * @returns {string} Texto seguro para insertarse como HTML.
 */
function escapeHtml(valor) {
  return String(valor ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * @file historial-ventas.js
 * @description Gestión de auditoría de ventas por empleado, día y cancelaciones.
 * @author Stephanie Elizdeth Hernández Prieto (Manager - Programadora XP)
 * @author Citlaly Morales Viveros (Cliente - Programadora XP)
 */

document.addEventListener('DOMContentLoaded', () => {
  const userRole = (localStorage.getItem('userRole') || '').toLowerCase();
  const token = localStorage.getItem('token');

  if (!token || !userRole) {
    window.location.href = '/login';
    return;
  }

  if (userRole === 'almacenista') {
    alert('Acceso no autorizado.');
    window.location.replace('/inventario');
    return;
  }

  const formFiltro = document.getElementById('formFiltroHistorial');
  const selColaborador = document.getElementById('selColaborador');
  const inputFecha = document.getElementById('inputFechaHistorial');
  const tablaBody = document.getElementById('tablaHistorialBody');
  const alerta = document.getElementById('alertaHistorial');

  const modalCancel = document.getElementById('modalCancelarVenta');
  const formCancel = document.getElementById('formCancelarVenta');
  const cancelarVentaId = document.getElementById('cancelarVentaId');
  const cancelarFolio = document.getElementById('cancelarFolio');
  const cancelarMotivo = document.getElementById('cancelarMotivo');
  const grupoAdminCancelar = document.getElementById('grupoAdminCancelar');
  const selAdminCancelar = document.getElementById('selAdminCancelar');
  const adminPassword = document.getElementById('adminPassword');
  const modalCancelError = document.getElementById('modalCancelError');
  const btnCerrarModalCancel = document.getElementById('btnCerrarModalCancel');
  const btnDescartarCancel = document.getElementById('btnDescartarCancel');

  // Inicializar fecha de hoy (local AAAA-MM-DD)
  const hoy = new Date();
  inputFecha.value = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;

  if (userRole === 'cajero') {
    const grupoColaborador = document.getElementById('grupoColaborador');
    if (grupoColaborador) grupoColaborador.style.display = 'none';
  } else {
    cargarListaColaboradores();
  }

  /**
   * Cierra la sesión si el servidor responde 401 en una consulta de sesión.
   * No se usa en la autorización de cancelación, donde 401 indica contraseña incorrecta.
   *
   * @function manejarSesionExpirada
   * @param {Response} res - Respuesta HTTP recibida.
   * @returns {boolean} True si se cerró la sesión y la ejecución debe detenerse.
   */
  function manejarSesionExpirada(res) {
    if (res.status !== 401) return false;
    localStorage.clear();
    alert('Tu sesión ha expirado. Inicia sesión nuevamente.');
    window.location.href = '/login';
    return true;
  }

  async function cargarListaColaboradores() {
    try {
      const res = await fetch('/api/employees', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (manejarSesionExpirada(res)) return;

      const data = await res.json();
      const empleados = Array.isArray(data) ? data : (data.empleados || []);

      if (res.ok && empleados.length > 0) {
        selColaborador.innerHTML = '<option value="">Todos los colaboradores</option>';
        empleados.forEach(emp => {
          const opt = document.createElement('option');
          opt.value = emp.id;
          opt.textContent = `${emp.nombreCompleto} (${emp.role})`;
          selColaborador.appendChild(opt);
        });
      }
    } catch (e) {
      console.error('Error cargando colaboradores:', e);
    }
  }

  formFiltro?.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (alerta) alerta.hidden = true;

    let url = `/api/pos/historial?fecha=${encodeURIComponent(inputFecha.value)}`;
    if (userRole !== 'cajero' && selColaborador.value) {
      url += `&usuarioId=${encodeURIComponent(selColaborador.value)}`;
    }

    tablaBody.innerHTML = `<tr><td colspan="7" class="text-muted" style="text-align: center; padding: 2rem;">Cargando ventas...</td></tr>`;

    try {
      const res = await fetch(url, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (manejarSesionExpirada(res)) return;

      const data = await res.json();

      if (!res.ok) {
        alerta.textContent = data.mensaje || 'Error al obtener el historial.';
        alerta.className = 'alert alert--error';
        alerta.hidden = false;
        tablaBody.innerHTML = `<tr><td colspan="7" class="text-muted" style="text-align: center; padding: 2rem;">Error al cargar ventas.</td></tr>`;
        return;
      }

      renderizarTabla(data.historial || []);
    } catch (err) {
      console.error('Error:', err);
      tablaBody.innerHTML = `<tr><td colspan="7" class="text-muted" style="text-align: center; padding: 2rem;">Error de conexión con el servidor.</td></tr>`;
    }
  });

  function renderizarTabla(ventas) {
    tablaBody.innerHTML = '';

    if (!ventas.length) {
      tablaBody.innerHTML = `<tr><td colspan="7" class="text-muted" style="text-align: center; padding: 2.5rem;">No hay ventas registradas para este criterio de búsqueda.</td></tr>`;
      return;
    }

    ventas.forEach(v => {
      const tr = document.createElement('tr');
      const hora = new Date(v.fecha).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });

      let badgeEstado = '<span class="badge badge--success">Completada</span>';
      if (v.estado === 'solicitada_cancelacion') badgeEstado = '<span class="badge badge--warning">Solicitada</span>';
      if (v.estado === 'cancelada') badgeEstado = '<span class="badge badge--danger">Cancelada</span>';

      tr.innerHTML = `
        <td><code>${escapeHtml(v.folio)}</code></td>
        <td>${hora}</td>
        <td><strong>${escapeHtml(v.colaborador || 'Cajero')}</strong></td>
        <td style="text-transform: capitalize;">${escapeHtml(v.metodo_pago)}</td>
        <td><strong>$${Number(v.total).toFixed(2)}</strong></td>
        <td>${badgeEstado}</td>
        <td class="celda-accion"></td>
      `;

      const celdaAccion = tr.querySelector('.celda-accion');
      if (v.estado !== 'cancelada') {
        const boton = document.createElement('button');
        boton.type = 'button';
        boton.className = 'btn btn--danger';
        boton.style.cssText = 'padding: 0.25rem 0.6rem; font-size: 0.8rem;';
        boton.textContent = 'Cancelar Venta';
        boton.addEventListener('click', () => abrirModalCancelar(v.id, v.folio));
        celdaAccion.appendChild(boton);
      } else {
        const texto = document.createElement('span');
        texto.className = 'text-muted';
        texto.style.fontSize = '0.85rem';
        texto.textContent = 'Cancelada';
        celdaAccion.appendChild(texto);
      }

      tablaBody.appendChild(tr);
    });
  }

  /**
   * Carga los administradores activos en el selector de autorización (Opción 1A).
   * Para un cajero muestra el selector y preselecciona si solo hay un administrador.
   * Para un administrador en sesión oculta el selector: solo pide su propia contraseña.
   *
   * @async
   * @function cargarAdministradoresCancelar
   * @returns {Promise<void>}
   */
  async function cargarAdministradoresCancelar() {
    if (userRole === 'administrador') {
      grupoAdminCancelar.hidden = true;
      return;
    }

    grupoAdminCancelar.hidden = false;
    selAdminCancelar.innerHTML = '';
    const opcionVacia = document.createElement('option');
    opcionVacia.value = '';
    opcionVacia.textContent = 'Selecciona un administrador';
    selAdminCancelar.appendChild(opcionVacia);

    try {
      const res = await fetch('/api/pos/administradores-activos', { headers: { 'Authorization': `Bearer ${token}` } });
      if (manejarSesionExpirada(res)) return;

      const data = await res.json().catch(() => ({}));
      const administradores = data.administradores || [];
      administradores.forEach((admin) => {
        const opcion = document.createElement('option');
        opcion.value = String(admin.id);
        opcion.textContent = admin.nombreCompleto;
        selAdminCancelar.appendChild(opcion);
      });

      if (administradores.length === 1) {
        selAdminCancelar.value = String(administradores[0].id);
      }
    } catch (err) {
      console.error('Error cargando administradores:', err);
    }
  }

  function abrirModalCancelar(id, folio) {
    cancelarVentaId.value = id;
    cancelarFolio.value = folio;
    cancelarMotivo.value = '';
    adminPassword.value = '';
    modalCancelError.hidden = true;
    modalCancel.classList.remove('modal--hidden');
    cargarAdministradoresCancelar();
    cancelarMotivo.focus();
  }

  const cerrarModal = () => {
    modalCancel.classList.add('modal--hidden');
    adminPassword.value = '';
  };

  btnCerrarModalCancel?.addEventListener('click', cerrarModal);
  btnDescartarCancel?.addEventListener('click', cerrarModal);

  formCancel?.addEventListener('submit', async (e) => {
    e.preventDefault();
    modalCancelError.hidden = true;

    const id = cancelarVentaId.value;
    const motivo = cancelarMotivo.value.trim();
    const contrasena = adminPassword.value;

    if (!motivo || !contrasena) {
      modalCancelError.textContent = 'Debes ingresar el motivo y la contraseña del administrador.';
      modalCancelError.hidden = false;
      return;
    }

    const cuerpo = { motivo, contrasena };
    if (userRole !== 'administrador') {
      if (!selAdminCancelar.value) {
        modalCancelError.textContent = 'Selecciona el administrador que autoriza la cancelación.';
        modalCancelError.hidden = false;
        selAdminCancelar.focus();
        return;
      }
      cuerpo.adminId = Number(selAdminCancelar.value);
    }

    try {
      const res = await fetch(`/api/pos/ventas/${encodeURIComponent(id)}/autorizar-cancelacion`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(cuerpo)
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        modalCancelError.textContent = data.mensaje || 'Error al autorizar la cancelación.';
        modalCancelError.hidden = false;
        adminPassword.value = '';
        return;
      }

      alert(data.mensaje);
      cerrarModal();
      formFiltro.dispatchEvent(new Event('submit'));
    } catch (err) {
      console.error(err);
      modalCancelError.textContent = 'Error de conexión con el servidor.';
      modalCancelError.hidden = false;
    }
  });
});