import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, doc } from 'firebase/firestore';
import { db } from '../firebase';
import { logger } from '../utils/logger';

export const usePedidos = (isAuthenticated) => {
  const [todosPedidos, setTodosPedidos] = useState([]);
  const [produccionManual, setProduccionManual] = useState({});
  const [gastosDetalle, setGastosDetalle] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      setTodosPedidos([]);
      setLoading(false);
      return;
    }

    const unsubscribe = onSnapshot(collection(db, "pedidos"), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ ...doc.data(), internalId: doc.id }));
      setTodosPedidos(data);
      setLoading(false);
    }, (error) => {
      // Si hay error de conexión, no borrar los pedidos que ya teníamos cargados
      logger.error("Error escuchando pedidos:", error);
      setLoading(false);
    });

    return () => unsubscribe();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setProduccionManual({});
      return;
    }
    const unsubscribe = onSnapshot(doc(db, "config", "produccion"), (snapshot) => {
      if (snapshot.exists()) setProduccionManual(snapshot.data());
    }, (error) => {
      logger.error("Error escuchando producción manual:", error);
    });
    return () => unsubscribe();
  }, [isAuthenticated]);

  useEffect(() => {
    if (!isAuthenticated) {
      setGastosDetalle({});
      return;
    }
    const unsubscribe = onSnapshot(doc(db, "config", "gastos"), (snapshot) => {
      if (snapshot.exists()) setGastosDetalle(snapshot.data());
    }, (error) => {
      logger.error("Error escuchando gastos detalle:", error);
    });
    return () => unsubscribe();
  }, [isAuthenticated]);

  // Los pedidos en papelera quedan fuera de listas, producción y contabilidad
  const pedidos = useMemo(() => todosPedidos.filter(p => p.eliminado !== true), [todosPedidos]);
  const pedidosEliminados = useMemo(() => todosPedidos.filter(p => p.eliminado === true), [todosPedidos]);

  return { pedidos, pedidosEliminados, produccionManual, setProduccionManual, gastosDetalle, setGastosDetalle, loading };
};
