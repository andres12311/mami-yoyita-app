import React, { useState, useMemo, useEffect } from 'react';
import './styles/main.css';
import { Loader2 } from 'lucide-react';

// Hooks
import { useAuth } from './hooks/useAuth';
import { usePedidos } from './hooks/usePedidos';
import { useStats } from './hooks/useStats';
import { useCatalog } from './hooks/useCatalog';
import { useViewMode } from './hooks/useViewMode';

// Components
import Login from './components/Login';
import Header from './components/Header';
import Dashboard from './components/Dashboard';
import OrderCard from './components/OrderCard';
import PublicCatalog from './components/PublicCatalog';

// Modals
import EditOrderModal from './components/Modals/EditOrderModal';
import AccountingModal from './components/Modals/AccountingModal';
import SummaryModal from './components/Modals/SummaryModal';
import ExpenseModal from './components/Modals/ExpenseModal';
import DeliveryExportModal from './components/Modals/DeliveryExportModal';
import TrashModal from './components/Modals/TrashModal';
import PinModal from './components/Modals/PinModal';
import CatalogAdminPage from './components/CatalogAdminPage';

// Services
import { savePedidoCloud, deletePedidoCloud, restorePedidoCloud, saveConfigCloud } from './services/firebaseService';
import { sortableTime, formatTime12h } from './utils/formatters';
import { buscarDuplicados } from './utils/pedidos';

function App() {
  const { isAuthenticated, loading: authLoading, error: authError, login, logout } = useAuth();
  const { 
    pedidos, 
    pedidosEliminados,
    produccionManual, 
    gastosDetalle, 
    setGastosDetalle 
  } = usePedidos(isAuthenticated);

  const [searchTerm, setSearchTerm] = useState('');
  // Usar fecha LOCAL de Colombia (UTC-5) explícitamente
  const getLocalDate = () => {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
  };
  const [selectedDate, setSelectedDate] = useState(getLocalDate());
  const [sortConfig, setSortConfig] = useState({ key: 'Hora entrega', direction: 'asc' });
  const [editingPedido, setEditingPedido] = useState(null);
  
  const [showSummary, setShowSummary] = useState(false);
  const [showAccounting, setShowAccounting] = useState(false);
  const [showExpenses, setShowExpenses] = useState(false);
  const [showDeliveryExport, setShowDeliveryExport] = useState(false);
  const [showTrash, setShowTrash] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  // View Mode: Operativo vs Admin
  const { viewMode, isAdmin, isOperativo, unlockAdmin, lockOperativo, currentPin } = useViewMode();

  const handleToggleViewMode = () => {
    if (isAdmin) {
      lockOperativo();
    } else {
      setShowPinModal(true);
    }
  };

  // Hash routing for public catalog
  const [currentRoute, setCurrentRoute] = useState(window.location.hash);
  
  useEffect(() => {
    const handleHashChange = () => setCurrentRoute(window.location.hash);
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Catalog data (always loaded for both public and admin)
  const { productos: catalogProducts, catalogConfig, loading: catalogLoading } = useCatalog();

  // Filter & Sort Logic
  const displayPedidos = useMemo(() => {
    return [...pedidos]
      .filter(p => {
        const matchesDate = p.fechaEntrega === selectedDate;
        if (searchTerm) {
          const term = searchTerm.toLowerCase();
          return (
            (p['nombre cliente'] || '').toLowerCase().includes(term) ||
            (p.Pedido || '').toLowerCase().includes(term) ||
            (p.Direccion || '').toLowerCase().includes(term) ||
            (p.Ingredientes || '').toLowerCase().includes(term) ||
            (p['Unnamed: 0'] || '').toString().includes(term)
          );
        }
        return matchesDate;
      })
      .sort((a, b) => {
        let valA, valB;
        if (sortConfig.key === 'Hora entrega') {
          valA = sortableTime(a['Hora entrega']);
          valB = sortableTime(b['Hora entrega']);
        } else {
          valA = Number(a['Unnamed: 0']) || 0;
          valB = Number(b['Unnamed: 0']) || 0;
        }
        if (valA === valB) return a.internalId > b.internalId ? 1 : -1;
        
        let comparison;
        if (typeof valA === 'string' && typeof valB === 'string') {
          comparison = valA.localeCompare(valB);
        } else {
          comparison = valA - valB;
        }
        
        return sortConfig.direction === 'asc' ? comparison : -comparison;
      });
  }, [pedidos, searchTerm, sortConfig, selectedDate]);

  const stats = useStats(pedidos, displayPedidos, selectedDate, produccionManual, gastosDetalle);

  const statusCounts = useMemo(() => {
    const counts = { pendientes: 0, proceso: 0, listos: 0 };
    displayPedidos.forEach(p => {
      if (p.status === 'listo') counts.listos++;
      else if (p.status === 'proceso') counts.proceso++;
      else counts.pendientes++;
    });
    return counts;
  }, [displayPedidos]);

  const handleUpdateStatus = async (id, newStatus) => {
    const pedido = pedidos.find(p => p.internalId === id);
    if (!pedido) return;
    try {
      await savePedidoCloud({ ...pedido, status: newStatus });
      if (newStatus === 'listo') {
        const confirmSend = window.confirm(`¿Quieres enviar la notificación de despacho a ${pedido['nombre cliente'] || 'el cliente'} por WhatsApp?`);
        if (confirmSend) {
          const phone = (pedido.Telefono || '').replace(/\D/g, '');
          if (phone) {
            const message = `¡Hola ${pedido['nombre cliente']}! 🌸 Te saludamos de *Delicias de la Mami Yoyita*. Tu pedido ya salió!`;
            window.open(`https://wa.me/57${phone}?text=${encodeURIComponent(message)}`, '_blank');
          }
        }
      }
    } catch (err) {
      alert('⚠️ Error al actualizar el estado del pedido. Revisa tu conexión.');
    }
  };

  const handleDeletePedido = async (id) => {
    try {
      await deletePedidoCloud(id);
    } catch (err) {
      alert('⚠️ No se pudo eliminar el pedido. Revisa tu conexión e intenta de nuevo.');
    }
  };

  // Primer número libre del día entre los pedidos activos: así se llenan los
  // huecos de pedidos eliminados y la numeración queda seguida
  const getNextOrderNumber = (fecha) => {
    const usados = new Set(
      pedidos.filter(p => p.fechaEntrega === fecha).map(p => Number(p['Unnamed: 0']))
    );
    let numero = 1;
    while (usados.has(numero)) numero++;
    return numero;
  };

  const handleRestorePedido = async (id) => {
    const pedido = pedidosEliminados.find(p => p.internalId === id);
    if (!pedido) return;
    // Si otro pedido del mismo día ya tomó su número, recibe el siguiente libre
    const numeroOcupado = pedidos.some(p =>
      p.fechaEntrega === pedido.fechaEntrega && Number(p['Unnamed: 0']) === Number(pedido['Unnamed: 0'])
    );
    const nuevoNumero = numeroOcupado ? getNextOrderNumber(pedido.fechaEntrega) : null;
    try {
      await restorePedidoCloud(id, nuevoNumero);
      if (nuevoNumero) {
        alert(`El número #${pedido['Unnamed: 0']} ya lo tiene otro pedido. Este quedó restaurado como #${nuevoNumero}.`);
      }
    } catch (err) {
      alert('⚠️ No se pudo restaurar el pedido. Revisa tu conexión e intenta de nuevo.');
    }
  };

  const handleWhatsApp = (pedido) => {
    const phone = (pedido.Telefono || '').replace(/\D/g, '');
    if (!phone) {
      alert('Este pedido no tiene número de teléfono.');
      return;
    }
    const message = `¡Hola ${pedido['nombre cliente'] || ''}! 🌸 Confirmamos tu pedido de ${pedido.Pedido || ''}.`;
    window.open(`https://wa.me/57${phone}?text=${encodeURIComponent(message)}`, '_blank');
  };

  const handleNewPedido = () => {
    setEditingPedido({ 
      internalId: `new-${Date.now()}`, 
      'Unnamed: 0': getNextOrderNumber(selectedDate), 
      Pedido: '', 
      'nombre cliente': '', 
      Direccion: '', 
      Telefono: '', 
      telefonoReceptor: '',
      'Hora entrega': '', 
      Ingredientes: '', 
      ingredientesProduccion: '',
      precioDesayuno: 0, 
      precioDomicilio: 0, 
      abono: 0,
      metodoPago: '',
      fechaEntrega: selectedDate, 
      status: 'pendiente', 
      isNew: true 
    });
  };

  // ═══════════════════════════════════════════
  // PUBLIC CATALOG ROUTE — no auth needed
  // ═══════════════════════════════════════════
  if (currentRoute === '#/catalogo') {
    return <PublicCatalog productos={catalogProducts} catalogConfig={catalogConfig} loading={catalogLoading} />;
  }

  // ═══════════════════════════════════════════
  // ADMIN CATALOG ROUTE
  // ═══════════════════════════════════════════
  if (currentRoute === '#/admin-catalogo' && isAuthenticated) {
    return <CatalogAdminPage productos={catalogProducts} catalogConfig={catalogConfig} />;
  }

  if (authLoading) {
    return (
      <div style={{height: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #FFF5F7 0%, #F3E8FF 100%)'}}>
        <Loader2 className="animate-spin" size={60} color="#FF8DA1" />
        <p style={{marginTop: '20px', fontWeight: '600', color: '#717171'}}>Cargando portal seguro...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Login onLogin={login} loginError={authError} />;
  }

  return (
    <div className="app-container">
      <Header 
        setShowExpenses={setShowExpenses}
        setShowAccounting={setShowAccounting}
        setShowSummary={setShowSummary}
        logout={logout}
        searchTerm={searchTerm}
        setSearchTerm={setSearchTerm}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        sortConfig={sortConfig}
        setSortConfig={setSortConfig}
        onNewPedido={handleNewPedido}
        setShowDeliveryExport={setShowDeliveryExport}
        setShowTrash={setShowTrash}
        trashCount={pedidosEliminados.length}
        viewMode={viewMode}
        isAdmin={isAdmin}
        onToggleViewMode={handleToggleViewMode}
      />

      <Dashboard 
        pedidosCount={displayPedidos.length}
        totalVentas={stats.totalVentasDia}
        totalGastos={stats.totalGastosDia}
        utilidad={stats.utilidadDia}
        isOperativo={isOperativo}
        statusCounts={statusCounts}
      />

      <div className="orders-grid">
        {displayPedidos.map(pedido => (
          <OrderCard 
            key={pedido.internalId}
            pedido={pedido}
            onWhatsApp={handleWhatsApp}
            onEdit={(p) => setEditingPedido({ ...p, isNew: false })}
            onDelete={handleDeletePedido}
            onUpdateStatus={handleUpdateStatus}
            onSavePedido={savePedidoCloud}
          />
        ))}
      </div>

      <EditOrderModal 
        editingPedido={editingPedido} 
        setEditingPedido={setEditingPedido} 
        onSave={async () => { 
          // Solo al crear: avisar si ya hay un pedido del mismo cliente ese día
          if (!pedidos.some(p => p.internalId === editingPedido.internalId)) {
            const duplicados = buscarDuplicados(editingPedido, pedidos);
            if (duplicados.length > 0) {
              const lista = duplicados.map(p => `• #${p['Unnamed: 0']} ${p['nombre cliente'] || 'Sin nombre'}: ${p.Pedido || 'Sin producto'}, ${formatTime12h(p['Hora entrega'])}`).join('\n');
              if (!window.confirm(`⚠️ Posible pedido duplicado.\n\nEste cliente ya tiene pedido para el ${editingPedido.fechaEntrega}:\n${lista}\n\n¿Guardar este también?`)) return;
            }
          }
          try {
            await savePedidoCloud(editingPedido); 
            setEditingPedido(null); 
          } catch (err) {
            alert('⚠️ ERROR: No se pudo guardar el pedido. Revisa tu conexión a internet e intenta de nuevo.');
          }
        }}
        catalogProducts={catalogProducts}
      />

      <AccountingModal 
        isOpen={showAccounting && isAdmin} 
        onClose={() => setShowAccounting(false)} 
        selectedDate={selectedDate} 
        deliveryStats={stats.deliveryStats} 
        productStats={stats.productStats} 
        globalStats={stats.globalStats}
        monthlyStats={stats.monthlyStats}
      />

      <SummaryModal 
        isOpen={showSummary} 
        onClose={() => setShowSummary(false)} 
        productionSummary={stats.productionSummary} 
        rawMaterialSummary={stats.rawMaterialSummary}
      />

      <ExpenseModal 
        isOpen={showExpenses && isAdmin} 
        onClose={() => setShowExpenses(false)} 
        selectedDate={selectedDate} 
        gastosDetalle={gastosDetalle} 
        onSaveGastos={async (data) => { 
          try {
            setGastosDetalle(data); 
            await saveConfigCloud('gastos', data); 
          } catch (err) {
            alert('⚠️ Error al guardar gastos: ' + (err.message || 'Revisa tu conexión.'));
          }
        }}
      />

      <DeliveryExportModal 
        isOpen={showDeliveryExport} 
        onClose={() => setShowDeliveryExport(false)} 
        displayPedidos={displayPedidos}
        selectedDate={selectedDate}
      />

      <TrashModal 
        isOpen={showTrash} 
        onClose={() => setShowTrash(false)} 
        pedidosEliminados={pedidosEliminados}
        onRestore={handleRestorePedido}
      />

      <PinModal 
        isOpen={showPinModal} 
        onClose={() => setShowPinModal(false)} 
        onUnlock={unlockAdmin}
        currentPin={currentPin}
      />
    </div>
  );
}

export default App;
