"use client"; // Necesario porque usamos WebSockets y hooks de estado

import { useEffect, useState } from 'react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';

// Definimos la estructura de los datos que envía tu motor en C++
interface Telemetria {
  evento_id: number;
  temperatura: number;
  z_score: number;
  tiempo: string;
}

export default function Dashboard() {
  const [conectado, setConectado] = useState(false);
  const [alertas, setAlertas] = useState<Telemetria[]>([]);

  useEffect(() => {
    // Conectamos al puente que construimos en C++
    const ws = new WebSocket('ws://localhost:8080/alertas');

    ws.onopen = () => setConectado(true);
    ws.onclose = () => setConectado(false);

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      const nuevaAlerta: Telemetria = {
        ...data,
        tiempo: new Date().toLocaleTimeString(), // Le agregamos la hora local
      };

      // Actualizamos el estado manteniendo solo las últimas 20 alertas
      setAlertas((prev) => [nuevaAlerta, ...prev].slice(0, 20));
    };

    // Limpieza al desmontar el componente
    return () => ws.close();
  }, []);

  // Preparamos los datos para la gráfica (los invertimos para que fluyan de derecha a izquierda)
  const chartData = [...alertas].reverse();

  return (
    <main className="min-h-screen bg-neutral-950 text-white p-8 font-sans">
      <header className="mb-8 border-b border-neutral-800 pb-4">
        <h1 className="text-3xl font-bold flex items-center gap-3">
          ⚡ Smart Grid Control Center
        </h1>
        <div className="mt-2 flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${conectado ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`} />
          <span className="text-neutral-400 font-medium">
            {conectado ? 'Motor C++ Enlazado (WebSocket)' : 'Buscando Señal del Motor...'}
          </span>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

        {/* PANEL IZQUIERDO: Gráfica en Tiempo Real */}
        <div className="lg:col-span-2 bg-neutral-900 border border-neutral-800 rounded-xl p-6 shadow-2xl">
          <h2 className="text-xl font-semibold mb-6 text-neutral-300">Fluctuación de Temperatura Crítica</h2>
          <div className="h-96 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                <XAxis dataKey="tiempo" stroke="#888" fontSize={12} />
                <YAxis domain={[0, 150]} stroke="#888" />
                <Tooltip
                  contentStyle={{ backgroundColor: '#171717', borderColor: '#404040' }}
                  itemStyle={{ color: '#ef4444' }}
                />
                {/* Línea de peligro a los 100 grados */}
                <ReferenceLine y={100} stroke="#ef4444" strokeDasharray="3 3" label={{ position: 'top', value: 'Umbral de Peligro', fill: '#ef4444', fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="temperatura"
                  stroke="#3b82f6"
                  strokeWidth={3}
                  dot={{ r: 4, fill: '#ef4444', strokeWidth: 0 }}
                  activeDot={{ r: 8 }}
                  isAnimationActive={false} // Apagamos la animación por defecto para máximo rendimiento
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* PANEL DERECHO: Feed de Alertas */}
        <div className="bg-neutral-900 border border-neutral-800 rounded-xl p-6 shadow-2xl flex flex-col h-[500px]">
          <h2 className="text-xl font-semibold mb-4 text-neutral-300 border-b border-neutral-800 pb-2">Registro de Anomalías</h2>
          <div className="overflow-y-auto flex-1 pr-2 space-y-4 custom-scrollbar">
            {alertas.length === 0 ? (
              <p className="text-neutral-500 text-center mt-10 italic">Esperando telemetría del motor...</p>
            ) : (
              alertas.map((alerta) => (
                <div key={alerta.evento_id} className="bg-red-950/30 border-l-4 border-red-500 p-4 rounded-r-md">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-red-400 font-bold text-sm">EVENTO {alerta.evento_id}</span>
                    <span className="text-neutral-400 text-xs">{alerta.tiempo}</span>
                  </div>
                  <div className="text-neutral-200 font-mono text-lg">
                    {alerta.temperatura.toFixed(1)} °C
                  </div>
                  <div className="text-neutral-500 text-xs mt-1">
                    Desviación: {alerta.z_score.toFixed(2)} σ
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

      </div>
    </main>
  );
}
