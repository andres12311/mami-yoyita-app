import React from 'react';

// Lee "2:00 pm", "8:30 am" o "14:00". Devuelve null si el texto no es una hora clara.
const parseHora = (valor) => {
  const m = String(valor || '').trim().toLowerCase()
    .match(/^(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?)?$/);
  if (!m) return null;
  let hora = Number(m[1]);
  const minuto = m[2] || '00';
  let periodo = m[3] ? (m[3].startsWith('p') ? 'pm' : 'am') : null;
  if (hora > 23 || Number(minuto) > 59) return null;
  if (!periodo) {
    // Sin am/pm: 1 a 6 se toma como tarde, igual que al ordenar la lista
    periodo = hora >= 12 || (hora > 0 && hora < 7) ? 'pm' : 'am';
  }
  hora = hora % 12 || 12;
  return { hora: String(hora), minuto, periodo };
};

const HORAS = Array.from({ length: 12 }, (_, i) => String(i + 1));
const MINUTOS = Array.from({ length: 12 }, (_, i) => String(i * 5).padStart(2, '0'));

const TimePicker = ({ value, onChange }) => {
  const actual = parseHora(value);
  const { hora, minuto, periodo } = actual || { hora: '', minuto: '00', periodo: 'am' };
  const minutos = MINUTOS.includes(minuto) ? MINUTOS : [...MINUTOS, minuto].sort();

  const guardar = (h, m, p) => onChange(h ? `${h}:${m} ${p}` : '');

  const cambiarHora = (h) => {
    // La primera vez propone am o pm según la hora; después respeta lo elegido
    const p = actual ? periodo : (Number(h) === 12 || Number(h) < 7 ? 'pm' : 'am');
    guardar(h, minuto, p);
  };

  const estilo = { flex: 1, minWidth: 0, cursor: 'pointer', padding: '12px 10px' };

  return (
    <div>
      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
        <select className="premium-input" aria-label="Hora" style={estilo} value={hora} onChange={e => cambiarHora(e.target.value)}>
          <option value="">Hora</option>
          {HORAS.map(h => <option key={h} value={h}>{h}</option>)}
        </select>
        <select className="premium-input" aria-label="Minutos" style={estilo} value={minuto} disabled={!hora} onChange={e => guardar(hora, e.target.value, periodo)}>
          {minutos.map(m => <option key={m} value={m}>:{m}</option>)}
        </select>
        <select className="premium-input" aria-label="am o pm" style={estilo} value={periodo} disabled={!hora} onChange={e => guardar(hora, minuto, e.target.value)}>
          <option value="am">am</option>
          <option value="pm">pm</option>
        </select>
      </div>
      {value && !actual && (
        <p style={{ margin: '8px 0 0', fontSize: '13px', color: '#717171' }}>Hora escrita antes: "{value}". Se conserva si no eliges otra.</p>
      )}
      {hora === '12' && periodo === 'am' && (
        <p role="alert" style={{ margin: '8px 0 0', fontSize: '13px', fontWeight: '700', color: '#B45309' }}>12:{minuto} am es medianoche. Si es al mediodía, elige pm.</p>
      )}
    </div>
  );
};

export default TimePicker;
