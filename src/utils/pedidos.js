// ═══════════════════════════════════════════
// PAGOS
// ═══════════════════════════════════════════

export const METODOS_PAGO = ['Nequi', 'Daviplata', 'Bancolombia', 'Efectivo', 'Otro'];

// `abono` es lo recibido hasta ahora. El estado siempre se calcula, no se guarda:
// así, si cambia el precio, la deuda se actualiza sola.
export const getPago = (pedido = {}) => {
  // El domicilio es solo de referencia para las fichas: nunca se suma
  const total = Number(pedido.precioDesayuno) || 0;
  const abono = Number(pedido.abono) || 0;
  const debe = Math.max(0, total - abono);
  let estado;
  if (pedido.abono === undefined || pedido.abono === null) estado = 'sin-registrar'; // pedidos antiguos
  else if (total <= 0) estado = 'sin-precio';
  else if (debe === 0) estado = 'pagado';
  else if (abono > 0) estado = 'abono';
  else estado = 'pendiente';
  return { total, abono, debe, estado };
};

// ═══════════════════════════════════════════
// DUPLICADOS
// ═══════════════════════════════════════════

const telefonoLimpio = (tel) => String(tel || '').replace(/\D/g, '').slice(-10);

const nombreLimpio = (nombre) => String(nombre || '')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .toLowerCase().replace(/\s+/g, ' ').trim();

// Mismo día y mismo teléfono. Si a alguno le falta el teléfono, compara el nombre.
export const buscarDuplicados = (nuevo, pedidos = []) => {
  const tel = telefonoLimpio(nuevo.Telefono);
  const nombre = nombreLimpio(nuevo['nombre cliente']);
  return pedidos.filter(p => {
    if (p.internalId === nuevo.internalId || p.fechaEntrega !== nuevo.fechaEntrega) return false;
    const otroTel = telefonoLimpio(p.Telefono);
    if (tel && otroTel) return tel === otroTel;
    return nombre !== '' && nombre === nombreLimpio(p['nombre cliente']);
  });
};
