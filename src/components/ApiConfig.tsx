import { motion, AnimatePresence } from 'motion/react';
import { Database, Server, Settings2, Search, Link2, CheckCircle2, XCircle, Terminal, Play, Loader2, Save, Users, Key, Globe, FileJson, AlertCircle } from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { useState, useEffect } from 'react';

type DbConfig = {
  id: string;
  name: string;
  host: string;
  database: string;
  user: string;
  pass: string;
  endpointCompras: string;
  endpointServicios: string;
};

const defaultEnvs: DbConfig[] = [
  { 
    id: '1', name: 'Cliente Axion', host: 'axion.dyndns.org', database: 'Rojosoft_Axion', user: 'sa', pass: '*****', 
    endpointCompras: '/IA/ServiceFactura.asmx', endpointServicios: '/IA/ServiceCuentaCorriente.asmx' 
  },
  { 
    id: '2', name: 'Comagro S.A.', host: 'comagro-erp.ddns.net', database: 'Rojosoft_Comagro', user: 'admin', pass: '*****', 
    endpointCompras: '/IA/ServiceFactura.asmx', endpointServicios: '/IA/ServiceCuentaCorriente.asmx' 
  }
];

export function ApiConfig({ isAdmin }: { isAdmin?: boolean }) {
  const [environments, setEnvironments] = useState<DbConfig[]>(() => {
    const saved = localStorage.getItem('leia_envs');
    return saved ? JSON.parse(saved) : defaultEnvs;
  });
  
  const [activeEnvId, setActiveEnvId] = useState<string>(environments[0]?.id || '1');
  const [isSaved, setIsSaved] = useState(false);

  const [isTesting, setIsTesting] = useState(false);
  const [testResult, setTestResult] = useState<'none' | 'success' | 'error'>('none');

  const [sqlQuery, setSqlQuery] = useState("SELECT * FROM app_bi.Vista_Facturacion WHERE NumeroComprobante = 'OC-12345'");
  const [isQuerying, setIsQuerying] = useState(false);
  const [queryResults, setQueryResults] = useState<any[] | null>(null);

  const activeEnv = environments.find(e => e.id === activeEnvId) || environments[0];

  useEffect(() => {
    localStorage.setItem('leia_envs', JSON.stringify(environments));
  }, [environments]);

  const updateActiveEnv = (field: keyof DbConfig, value: string) => {
    setEnvironments(prev => prev.map(env => 
      env.id === activeEnvId ? { ...env, [field]: value } : env
    ));
    setIsSaved(false);
  };

  const handleSave = () => {
    localStorage.setItem('leia_envs', JSON.stringify(environments));
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult('none');
    
    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      const res = await fetch(`${backendUrl}/api/db/test`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: activeEnv })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al conectar');
      
      setTestResult('success');
    } catch (e: any) {
      setTestResult('error');
      alert(`Error al probar la conexión:\n\n${e.message}`);
    } finally {
      setIsTesting(false);
      setTimeout(() => setTestResult('none'), 4000);
    }
  };

  const handleExecuteQuery = async () => {
    setIsQuerying(true);
    setQueryResults(null);
    
    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      const res = await fetch(`${backendUrl}/api/db/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ config: activeEnv, query: sqlQuery })
      });
      
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Error al ejecutar consulta');
      
      if (data.results && data.results.length > 0) {
        setQueryResults(data.results);
      } else {
        setQueryResults([{ Mensaje: 'Consulta ejecutada sin resultados.' }]);
      }
    } catch (error: any) {
      setQueryResults([{ Mensaje: error.message }]);
    } finally {
      setIsQuerying(false);
    }
  };

  const applyTemplate = (type: 'factura' | 'articulo') => {
    if (type === 'factura') setSqlQuery("SELECT * FROM app_bi.Vista_Facturacion\nWHERE NumeroComprobante = '{Nro_OC}'");
    if (type === 'articulo') setSqlQuery("SELECT * FROM app_bi.Vista_Articulo\nWHERE Codigo = '{Cod_Leido}'");
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-none h-full mx-auto space-y-6 pb-10 flex flex-col"
    >
      <div className="flex items-end justify-between border-b border-slate-200 dark:border-slate-800 pb-4 shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Settings2 className="w-6 h-6 text-red-600" /> VIGIA - Control de Mapeos
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">Parámetros técnicos de conexión SQL y endpoints SOAP a Rojosoft.</p>
        </div>
        <button 
          onClick={handleSave}
          className="flex items-center gap-2 px-5 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 uppercase tracking-widest"
        >
          {isSaved ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {isSaved ? 'GUARDADO' : 'Guardar Config'}
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 flex-1 min-h-[600px] overflow-hidden">
        {/* Left Panel: Configuration */}
        <div className={cn("h-full flex flex-col gap-6 overflow-y-auto custom-scrollbar pr-2 pb-10", isAdmin ? "xl:col-span-4" : "xl:col-span-12 max-w-4xl mx-auto w-full")}>
          
          {/* Perfiles Multicliente */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden shrink-0">
            <div className="px-5 py-4 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-red-600" />
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Perfiles de Entorno</h3>
              </div>
            </div>
            <div className="p-4 flex gap-2 overflow-x-auto custom-scrollbar">
              {environments.map(env => (
                <button
                  key={env.id}
                  onClick={() => setActiveEnvId(env.id)}
                  className={cn(
                    "px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all border",
                    activeEnvId === env.id 
                      ? "bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800"
                      : "bg-white dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600"
                  )}
                >
                  {env.name}
                </button>
              ))}
            </div>
          </div>

          {/* Configuración SQL */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm shrink-0">
            <div className="px-5 py-4 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-red-600" />
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-200 uppercase tracking-tight">Conexión SQL Server</h3>
              </div>
            </div>
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5 col-span-2">
                  <label className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Nombre del Cliente</label>
                  <input 
                    type="text" 
                    value={activeEnv.name}
                    onChange={(e) => updateActiveEnv('name', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950/50 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-red-500"
                  />
                </div>
                <div className="space-y-1.5 col-span-2 md:col-span-1">
                  <label className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Servidor / Host</label>
                  <div className="relative">
                    <Globe className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input 
                      type="text" 
                      value={activeEnv.host}
                      onChange={(e) => updateActiveEnv('host', e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950/50 pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-mono text-red-600 outline-none focus:border-red-500"
                    />
                  </div>
                </div>
                <div className="space-y-1.5 col-span-2 md:col-span-1">
                  <label className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Base de Datos</label>
                  <div className="relative">
                    <Database className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input 
                      type="text" 
                      value={activeEnv.database}
                      onChange={(e) => updateActiveEnv('database', e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950/50 pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-700 dark:text-slate-300 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="space-y-1.5 col-span-2 md:col-span-1">
                  <label className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Usuario</label>
                  <input 
                    type="text" 
                    value={activeEnv.user}
                    onChange={(e) => updateActiveEnv('user', e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950/50 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-700 dark:text-slate-300 outline-none focus:border-red-500"
                  />
                </div>
                <div className="space-y-1.5 col-span-2 md:col-span-1">
                  <label className="text-[10px] font-bold text-slate-500 tracking-widest uppercase">Contraseña</label>
                  <div className="relative">
                    <Key className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                    <input 
                      type="password" 
                      value={activeEnv.pass}
                      onChange={(e) => updateActiveEnv('pass', e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950/50 pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-mono text-slate-700 dark:text-slate-300 outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 dark:border-slate-800">
                <button 
                  onClick={handleTestConnection}
                  disabled={isTesting}
                  className="w-full relative flex items-center justify-center gap-2 py-2.5 rounded-lg text-sm font-bold border transition-all disabled:opacity-80
                    bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                >
                  {isTesting ? (
                    <Loader2 className="w-4 h-4 animate-spin text-red-500" />
                  ) : testResult === 'success' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  ) : testResult === 'error' ? (
                    <AlertCircle className="w-4 h-4 text-rose-500" />
                  ) : (
                    <Server className="w-4 h-4" />
                  )}
                  {isTesting ? 'Probando...' : testResult === 'success' ? '¡Conexión Exitosa!' : testResult === 'error' ? 'Fallo de Conexión' : 'Probar Conexión'}
                </button>
              </div>
            </div>
          </div>

          {/* Endpoints SOAP */}
          <div className="bg-red-50/50 dark:bg-red-900/10 rounded-2xl border border-red-100 dark:border-red-900/30 shadow-sm overflow-hidden shrink-0">
             <div className="px-5 py-4 border-b border-red-100 dark:border-red-900/30 flex items-center gap-2">
                <FileJson className="w-4 h-4 text-red-600 dark:text-red-500" />
                <h3 className="text-sm font-black text-red-900 dark:text-red-300 uppercase tracking-tight">Endpoints SOAP Destino</h3>
             </div>
             <div className="p-5 space-y-4">
                <div className="space-y-1.5">
                   <label className="text-[10px] font-bold text-red-600/70 tracking-widest uppercase">Service Factura (Compras/Stock)</label>
                   <input 
                     type="text" 
                     value={activeEnv.endpointCompras}
                     onChange={(e) => updateActiveEnv('endpointCompras', e.target.value)}
                     className="w-full bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-red-200/50 dark:border-red-800/50 text-sm font-mono outline-none text-slate-700 dark:text-slate-300 focus:border-red-500 shadow-sm"
                   />
                </div>
                <div className="space-y-1.5">
                   <label className="text-[10px] font-bold text-red-600/70 tracking-widest uppercase">Service Cta Cte (Servicios/Gastos)</label>
                   <input 
                     type="text" 
                     value={activeEnv.endpointServicios}
                     onChange={(e) => updateActiveEnv('endpointServicios', e.target.value)}
                     className="w-full bg-white dark:bg-slate-900 px-3 py-2 rounded-lg border border-red-200/50 dark:border-red-800/50 text-sm font-mono outline-none text-slate-700 dark:text-slate-300 focus:border-red-500 shadow-sm"
                   />
                </div>
             </div>
          </div>

        </div>

        {/* Right Panel: SQL Live Console */}
        {isAdmin && (
        <div className="xl:col-span-8 h-full flex flex-col bg-slate-900 rounded-2xl border border-slate-800 shadow-xl overflow-hidden pb-4">
          <div className="bg-slate-950 px-5 py-3 border-b border-slate-800 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2">
              <Terminal className="w-4 h-4 text-emerald-500" />
              <span className="text-sm font-bold text-slate-200">Terminal SQL Play</span>
            </div>
            
            <div className="flex gap-2">
              <select 
                title="Plantillas SQL"
                onChange={(e) => {
                  if (e.target.value) applyTemplate(e.target.value as any);
                  e.target.value = '';
                }}
                className="bg-slate-800 text-slate-300 text-xs font-bold rounded-lg px-3 outline-none border border-slate-700 hover:border-slate-600 transition-colors"
                defaultValue=""
              >
                <option value="" disabled>Seleccionar Plantilla...</option>
                <option value="factura">Afectación de Remito/OC</option>
                <option value="articulo">Consulta de Artículo</option>
              </select>
              
              <button 
                onClick={handleExecuteQuery}
                disabled={!sqlQuery.trim() || isQuerying}
                className="flex items-center gap-1.5 px-4 py-1.5 bg-emerald-600/20 text-emerald-400 hover:bg-emerald-600/30 disabled:opacity-50 border border-emerald-500/30 rounded-lg text-xs font-bold uppercase tracking-widest transition-all"
              >
                {isQuerying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                Ejecutar
              </button>
            </div>
          </div>
          
          {/* Editor Area */}
          <div className="p-4 bg-[#0d1117] border-b border-slate-800 shrink-0">
             <div className="relative">
                <div className="absolute left-3 top-3 bottom-3 flex flex-col text-[13px] font-mono text-slate-600 leading-relaxed select-none pointer-events-none">
                  {[1, 2, 3, 4, 5].map(n => <span key={n}>{n}</span>)}
                </div>
                <textarea
                  value={sqlQuery}
                  onChange={(e) => setSqlQuery(e.target.value)}
                  placeholder="Escibí tu consulta SQL aquí..."
                  className="w-full h-32 bg-transparent text-[#e6edf3] font-mono text-[13px] leading-relaxed pl-10 pr-4 py-3 outline-none resize-none"
                  spellCheck={false}
                />
             </div>
          </div>

          {/* Results Area */}
          <div className="flex-1 overflow-auto custom-scrollbar p-0 bg-slate-900 border-t border-slate-900">
            <AnimatePresence mode="wait">
              {!queryResults && !isQuerying && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full flex flex-col items-center justify-center text-slate-600 space-y-4">
                  <Database className="w-12 h-12 opacity-20" />
                  <p className="text-sm font-mono">Los resultados de la consulta aparecerán aquí.</p>
                </motion.div>
              )}

              {isQuerying && (
                <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="h-full flex flex-col items-center justify-center text-emerald-500 space-y-4">
                  <Loader2 className="w-8 h-8 animate-spin" />
                  <p className="text-xs font-mono animate-pulse">Ejecutando en {activeEnv.host}...</p>
                </motion.div>
              )}

              {queryResults && !isQuerying && (
                <motion.div 
                  initial={{ opacity: 0 }} 
                  animate={{ opacity: 1 }}
                  className="h-full"
                >
                  <table className="w-full text-left font-mono text-[11px] text-slate-300">
                    <thead className="bg-slate-950 sticky top-0 border-b border-slate-800 text-[9px] text-slate-500 uppercase tracking-widest shadow-sm z-10">
                      <tr>
                        {Object.keys(queryResults[0] || {}).map(key => (
                          <th key={key} className="px-4 py-3 font-bold">{key}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/50">
                      {queryResults.map((row: any, i: number) => (
                        <tr key={i} className="hover:bg-slate-800/50 transition-colors">
                          {Object.values(row).map((val: any, j: number) => (
                            <td key={j} className={cn(
                              "px-4 py-3",
                              typeof val === 'number' ? "text-right text-red-300 font-bold" : "",
                              typeof val === 'string' && val.startsWith('ART-') ? "text-emerald-400 font-bold" : ""
                            )}>
                              {val === null || val === undefined ? (
                                <span className="text-slate-600 italic">NULL</span>
                              ) : typeof val === 'object' ? (
                                JSON.stringify(val)
                              ) : typeof val === 'boolean' ? (
                                val ? 'TRUE' : 'FALSE'
                              ) : (
                                String(val)
                              )}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        )}

      </div>
    </motion.div>
  );
}

