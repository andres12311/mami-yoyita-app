import React, { useState } from 'react';
import { X, Trash2, RotateCcw } from 'lucide-react';
import { formatTime12h } from '../../utils/formatters';

const formatDeletedAt = (iso) => {
  const date = new Date(iso);
  if (!iso || isNaN(date)) return 'Fecha desconocida';
  return new Intl.DateTimeFormat('es-CO', {
    timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short'
  }).format(date);
};

const TrashModal = ({ isOpen, onClose, pedidosEliminados = [], onRestore }) => {
  const [restoringId, setRestoringId] = useState(null);
  if (!isOpen) return null;

  // Los eliminados más recientes primero
  const items = [...pedidosEliminados].sort((a, b) =>
    String(b.eliminadoAt || '').localeCompare(String(a.eliminadoAt || ''))
  );

  const handleRestore = async (id) => {
    setRestoringId(id);
    try {
      await onRestore(id);
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="modal-blur no-print">
      <div className="modal-lux">
        <div className="modal-header" style={{display: 'flex', justifyContent: 'space-between', marginBottom: '30px'}}>
          <h2 style={{margin: 0}}><Trash2 size={26} /> Papelera</h2>
          <button className="btn-icon" aria-label="Cerrar papelera" onClick={onClose}><X /></button>
        </div>

        {items.length === 0 && (
          <p style={{textAlign: 'center', color: '#717171'}}>No hay pedidos eliminados.</p>
        )}

        <div style={{display: 'flex', flexDirection: 'column', gap: '10px'}}>
          {items.map(p => (
            <div key={p.internalId} style={{display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '12px', padding: '15px', background: '#F8FAFC', borderRadius: '15px'}}>
              <div style={{flex: '1 1 220px', minWidth: 0, overflowWrap: 'anywhere'}}>
                <p style={{margin: 0, fontWeight: '700'}}>#{p['Unnamed: 0']} · {p['nombre cliente'] || 'Sin nombre'}</p>
                <p style={{margin: '4px 0 0', fontSize: '14px'}}>{p.Pedido || 'Sin producto'}</p>
                <p style={{margin: '4px 0 0', fontSize: '13px', color: '#717171'}}>Entrega: {p.fechaEntrega || 'sin fecha'}, {formatTime12h(p['Hora entrega'])}</p>
                <p style={{margin: '4px 0 0', fontSize: '13px', color: '#717171'}}>Eliminado: {formatDeletedAt(p.eliminadoAt)}</p>
              </div>
              <button className="btn-main" style={{background: '#059669'}} disabled={restoringId === p.internalId} onClick={() => handleRestore(p.internalId)}>
                <RotateCcw size={18} /> {restoringId === p.internalId ? 'Restaurando...' : 'Restaurar'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export default TrashModal;
