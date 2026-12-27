import React from 'react';
import { Phone, Edit2, Trash2, Clock, MapPin, Share2, CheckCircle2, Loader2, AlertCircle, Wallet } from 'lucide-react';
import { formatCurrency, formatTime12h } from '../utils/formatters';
import { getPago } from '../utils/pedidos';

const getPagoInfo = (pago, metodo) => {
  switch (pago.estado) {
    case 'pagado': return { texto: `Pagado${metodo ? ` · ${metodo}` : ''}`, color: '#047857', fondo: '#ECFDF5' };
    case 'abono': return { texto: `Debe ${formatCurrency(pago.debe)}`, detalle: `Abonó ${formatCurrency(pago.abono)}${metodo ? ` · ${metodo}` : ''}`, color: '#B45309', fondo: '#FFFBEB' };
    case 'pendiente': return { texto: `Debe ${formatCurrency(pago.debe)}`, color: '#B91C1C', fondo: '#FEF2F2' };
    case 'sin-precio': return { texto: 'Falta el precio', color: '#475569', fondo: '#F1F5F9' };
    default: return { texto: 'Pago sin registrar', color: '#475569', fondo: '#F1F5F9' };
  }
};

const getStatusInfo = (status) => {
  switch(status) {
    case 'listo': return { label: 'Listo', color: '#10B981', icon: <CheckCircle2 size={14} /> };
    case 'proceso': return { label: 'En Proceso', color: '#F59E0B', icon: <Loader2 size={14} className="animate-spin" /> };
    default: return { label: 'Pendiente', color: '#EF4444', icon: <AlertCircle size={14} /> };
  }
};

const OrderCard = ({ pedido, onWhatsApp, onEdit, onDelete, onUpdateStatus, onSavePedido }) => {
  const s = getStatusInfo(pedido.status);
  const pago = getPago(pedido);
  const pagoInfo = getPagoInfo(pago, pedido.metodoPago);
  const [movilLocal, setMovilLocal] = React.useState(pedido.movil || '');
  
  // Sincronizar si el pedido cambia externamente
  React.useEffect(() => {
    setMovilLocal(pedido.movil || '');
  }, [pedido.movil]);

  const handlePagoTodo = async () => {
    if (!window.confirm(`¿Registrar que ${pedido['nombre cliente'] || 'el cliente'} ya pagó todo (${formatCurrency(pago.total)})?`)) return;
    try {
      await onSavePedido({ ...pedido, abono: pago.total });
    } catch (err) {
      alert('⚠️ No se pudo registrar el pago. Revisa tu conexión e intenta de nuevo.');
    }
  };

  const handleDelete = () => {
    const clientName = pedido['nombre cliente'] || 'Sin nombre';
    if (window.confirm(`⚠️ ¿Estás segura de eliminar el pedido #${pedido['Unnamed: 0']} de "${clientName}"?\n\nQuedará en la papelera y podrás restaurarlo.`)) {
      onDelete(pedido.internalId);
    }
  };
  
  return (
    <div className="premium-card">
      <div className="card-header">
        <div className="badge-status" style={{background: `${s.color}15`, color: s.color}}>{s.icon} {s.label}</div>
        <div className="no-print" style={{display: 'flex', gap: '10px'}}>
          <button className="btn-icon" style={{background: '#DCFCE7', color: '#15803D'}} title="Enviar WhatsApp" onClick={() => onWhatsApp(pedido)}><Phone size={16} /></button>
          <button className="btn-icon" onClick={() => onEdit({...pedido})}><Edit2 size={16} /></button>
          <button className="btn-icon" style={{color: '#FF8DA1'}} onClick={handleDelete}><Trash2 size={16} /></button>
        </div>
      </div>

      <div className="card-body">
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end'}}>
          <span style={{fontSize: '18px', fontWeight: '900', color: '#FFB7C5'}}>ORDEN #{pedido['Unnamed: 0']}</span>
          <div className="delivery-tag"><Clock size={16} /> {formatTime12h(pedido['Hora entrega'])}</div>
        </div>
        <h2 className="product-title">{pedido.Pedido}</h2>
        
        <div className="info-group">
          <span className="info-label">Cliente</span>
          <span className="info-value" style={{fontSize: '18px'}}>{pedido['nombre cliente']}</span>
          <div style={{display: 'flex', gap: '10px', marginTop: '5px', fontSize: '14px', color: '#717171'}}>
            <span>📞 Cliente: {pedido.Telefono || '---'}</span>
            {pedido.telefonoReceptor && <span>📞 Receptor: {pedido.telefonoReceptor}</span>}
          </div>
        </div>

        <div className="address-box" style={{position: 'relative'}}>
          <div className="info-label" style={{color: '#717171', marginBottom: '8px', fontSize: '12px'}}>Lugar de Entrega</div>
          <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
            <MapPin size={22} style={{color: '#FFB7C5', flexShrink: 0}} />
            <span style={{flex: 1}}>{pedido.Direccion}</span>
            <button 
              className="btn-icon no-print" 
              style={{background: '#EEF2FF', color: '#4F46E5'}} 
              title="Ver en Google Maps"
              onClick={() => window.open(`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent((pedido.Direccion || '') + " Ibagué")}`, '_blank')}
            >
              <Share2 size={16} />
            </button>
          </div>
        </div>

        <div style={{display: 'flex', alignItems: 'center', gap: '10px', background: '#F1F5F9', padding: '10px', borderRadius: '15px', marginTop: '15px'}}>
            <div className="info-label" style={{fontSize: '10px'}}>MÓVIL:</div>
            <input 
              type="text" 
              placeholder="Ej: 1" 
              value={movilLocal} 
              onChange={(e) => setMovilLocal(e.target.value)}
              onBlur={() => { if (movilLocal !== (pedido.movil || '')) onSavePedido({ ...pedido, movil: movilLocal }); }}
              style={{width: '60px', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '4px 8px', fontSize: '14px', fontWeight: 'bold', textAlign: 'center'}}
            />
            <div style={{flex: 1, textAlign: 'right', fontSize: '12px', fontWeight: 'bold', color: '#0369A1'}}>
              Envío: {formatCurrency(pedido.precioDomicilio)}
            </div>
        </div>

        {/* No se imprime: el papel puede ir con el regalo */}
        <div className="no-print" style={{display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '10px', background: pagoInfo.fondo, color: pagoInfo.color, padding: '10px 14px', borderRadius: '15px', margin: '10px 0'}}>
          <Wallet size={18} style={{flexShrink: 0}} />
          <div style={{flex: '1 1 120px'}}>
            <div style={{fontSize: '15px', fontWeight: '800'}}>{pagoInfo.texto}</div>
            {pagoInfo.detalle && <div style={{fontSize: '12px', fontWeight: '600'}}>{pagoInfo.detalle}</div>}
          </div>
          {pago.debe > 0 && (
            <button className="btn-main" style={{background: '#059669', padding: '8px 14px', fontSize: '12px', borderRadius: '12px'}} onClick={handlePagoTodo}>Pagó todo</button>
          )}
        </div>

        <div className="info-group">
          <span className="info-label">Detalles / Mensajes</span>
          <div style={{background: '#F8FAFC', padding: '15px', borderRadius: '15px', fontSize: '16px', fontStyle: 'italic', color: '#717171', border: '1px dashed #E2E8F0', lineHeight: '1.5'}}>
            {pedido.Ingredientes || 'Sin detalles adicionales'}
          </div>
        </div>

        {pedido.ingredientesProduccion && (
          <div className="info-group" style={{marginTop: '10px'}}>
            <span className="info-label" style={{color: '#0D9488'}}>Ingredientes Extras (Producción)</span>
            <div style={{background: '#F0FDFA', padding: '15px', borderRadius: '15px', fontSize: '16px', fontWeight: 'bold', color: '#0F766E', border: '1px solid #CCFBF1', lineHeight: '1.5'}}>
              {pedido.ingredientesProduccion}
            </div>
          </div>
        )}

        <div className="status-selector no-print" style={{display: 'flex', gap: '10px', justifyContent: 'center', background: '#F8FAFC', padding: '15px', borderRadius: '25px', marginTop: '20px'}}>
          <button className={`status-btn ${pedido.status === 'pendiente' ? 'active' : ''}`} style={{background: '#FEE2E2', color: '#EF4444'}} onClick={() => onUpdateStatus(pedido.internalId, 'pendiente')}>Pendiente</button>
          <button className={`status-btn ${pedido.status === 'proceso' ? 'active' : ''}`} style={{background: '#FEF3C7', color: '#F59E0B'}} onClick={() => onUpdateStatus(pedido.internalId, 'proceso')}>En Proceso</button>
          <button className={`status-btn ${pedido.status === 'listo' ? 'active' : ''}`} style={{background: '#D1FAE5', color: '#10B981'}} onClick={() => onUpdateStatus(pedido.internalId, 'listo')}>Listo</button>
        </div>
      </div>
    </div>
  );
};

export default OrderCard;
