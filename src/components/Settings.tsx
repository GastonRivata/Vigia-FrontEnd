import { motion, AnimatePresence } from 'motion/react';
import { 
  Building2, 
  Globe2, 
  BrainCircuit, 
  SlidersHorizontal,
  BellRing,
  ShieldCheck,
  Download,
  AlertTriangle,
  RotateCcw,
  Sun,
  Moon,
  Save,
  CheckCircle2,
  Lock,
  User as UserIcon,
  Database,
  Plus,
  Trash2,
  Edit2
} from 'lucide-react';
import { cn } from '@/src/lib/utils';
import { useState } from 'react';
import { loadNotificationSettings, saveNotificationSettings, requestOsNotificationPermission, notify } from '@/src/lib/notifications';
import { auth } from '@/src/lib/firebase';
import { useTenant } from '@/src/lib/TenantContext';
import { VigiaLogo } from './VigiaLogo';

interface SettingsProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  isAdmin?: boolean;
}

export function Settings({ theme, onToggleTheme, isAdmin = false }: SettingsProps) {
  const isDarkMode = theme === 'dark';
  const user = auth.currentUser;
  const { tenants, addTenant, updateTenant, activeTenant } = useTenant();
  
  // States for UI simulation
  const [automationLevel, setAutomationLevel] = useState<'manual' | 'assist' | 'auto'>('assist');
  const [tolerance, setTolerance] = useState('10');
  
  // Real Notification Settings
  const [alerts, setAlerts] = useState(() => {
    const saved = loadNotificationSettings();
    return {
      os_enabled: saved.os_enabled || false,
      sound: saved.sound !== false,
      soap: true,
      iva: true,
      cuit: false
    };
  });

  const [isSaved, setIsSaved] = useState(false);
  
  // Tenant Editing State
  const [editingTenantId, setEditingTenantId] = useState<string | null>(null);
  const [newTenantData, setNewTenantData] = useState<any>(null);

  const toggleAlert = async (key: keyof typeof alerts) => {
    if (key === 'os_enabled' && !alerts.os_enabled) {
      const granted = await requestOsNotificationPermission();
      if (granted) {
        setAlerts(prev => {
          const newAlerts = { ...prev, os_enabled: true };
          saveNotificationSettings({ os_enabled: newAlerts.os_enabled, sound: newAlerts.sound });
          return newAlerts;
        });
      }
    } else {
      setAlerts(prev => {
        const newAlerts = { ...prev, [key]: !prev[key] };
        if (key === 'os_enabled' || key === 'sound') {
           saveNotificationSettings({ os_enabled: newAlerts.os_enabled, sound: newAlerts.sound });
        }
        return newAlerts;
      });
    }
  };

  const handleSave = () => {
    setIsSaved(true);
    notify({
      type: 'success',
      title: 'Configuración Guardada',
      message: 'Los ajustes globales han sido actualizados.',
      important: false
    });
    setTimeout(() => setIsSaved(false), 2000);
  };

  const startEditTenant = (tenant: any) => {
    setEditingTenantId(tenant.id);
    setNewTenantData({ ...tenant });
  };
  
  const saveTenantEdit = () => {
    if (newTenantData && editingTenantId) {
       updateTenant(editingTenantId, newTenantData);
       setEditingTenantId(null);
       notify({ type: 'success', title: 'Empresa Actualizada', message: 'Los datos han sido guardados.' });
    }
  };

  const createNewTenant = () => {
     const newId = 't-' + Math.random().toString(36).substr(2, 6);
     const newT = {
       id: newId,
       name: 'Nueva Empresa',
       dbCredentials: { host: '127.0.0.1', port: '1433', name: '', user: 'sa' },
       endpoints: { terra: 'https://' }
     };
     addTenant(newT);
     startEditTenant(newT);
  };

  const handleReset = () => {
    if (confirm("¿Estás seguro de que deseas restablecer la caché y la interfaz local? Esto no afectará las bases de datos.")) {
      setAutomationLevel('assist');
      setTolerance('10');
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="max-w-6xl mx-auto space-y-6 pb-10"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-slate-200 dark:border-slate-800 pb-4 gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2 tracking-tight">
             {isAdmin ? 'Configuración Global (Multi-Tenant)' : 'Mi Perfil & Ajustes'}
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 font-medium">
            {isAdmin ? 'Administración de clientes, bases de datos y preferencias de conectividad.' : 'Ajustes personales y visuales.'}
          </p>
        </div>
        
        {isAdmin && (
          <button 
            onClick={handleSave}
            className="flex items-center justify-center gap-2 px-6 py-2.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-all shadow-md active:scale-95 uppercase tracking-widest whitespace-nowrap"
          >
            {isSaved ? <CheckCircle2 className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {isSaved ? 'GUARDADO' : 'Guardar Global'}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN - Core Settings */}
        {isAdmin ? (
          <div className="lg:col-span-8 space-y-6">
            
            {/* Multi-Tenant Configuration */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
               <div className="px-6 py-5 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                 <div className="flex items-center gap-3">
                   <Building2 className="w-5 h-5 text-red-600" />
                   <h3 className="text-base font-bold text-slate-900 dark:text-slate-200 tracking-tight">Empresas & Clientes Activos</h3>
                 </div>
                 <button onClick={createNewTenant} className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-900 dark:bg-white text-white dark:text-slate-900 rounded-lg text-xs font-bold hover:opacity-90 transition-opacity">
                   <Plus className="w-4 h-4" /> Nueva Empresa
                 </button>
               </div>

               <div className="p-6 space-y-6">
                  {tenants.map(tenant => (
                    <div key={tenant.id} className={cn(
                      "p-5 rounded-xl border transition-all",
                      editingTenantId === tenant.id 
                        ? "border-red-500 bg-red-50/30 dark:bg-red-500/5 shadow-md" 
                        : "border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 hover:border-slate-300 dark:hover:border-slate-700"
                    )}>
                       {editingTenantId === tenant.id ? (
                          <div className="space-y-4">
                             <div className="flex justify-between items-start">
                               <h4 className="text-sm font-black text-slate-900 dark:text-white uppercase tracking-widest flex items-center gap-2">
                                  Configurando Empresa ID: {tenant.id}
                               </h4>
                               <button onClick={saveTenantEdit} className="text-red-600 hover:text-red-700 text-sm font-bold flex items-center gap-1">
                                 <Save className="w-4 h-4" /> Aplicar Cambios
                               </button>
                             </div>
                             
                             <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-1">
                                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Nombre de Razón Social</label>
                                  <input 
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm font-bold text-slate-900 dark:text-white outline-none focus:border-red-500" 
                                    value={newTenantData.name} 
                                    onChange={e => setNewTenantData({...newTenantData, name: e.target.value})}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Endpoint API Terra</label>
                                  <input 
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 font-mono" 
                                    value={newTenantData.endpoints.terra} 
                                    onChange={e => setNewTenantData({...newTenantData, endpoints: {...newTenantData.endpoints, terra: e.target.value}})}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Servidor DB (IP/Host)</label>
                                  <input 
                                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 font-mono" 
                                    value={newTenantData.dbCredentials.host} 
                                    onChange={e => setNewTenantData({...newTenantData, dbCredentials: {...newTenantData.dbCredentials, host: e.target.value}})}
                                  />
                                </div>
                                <div className="space-y-1 flex gap-2">
                                  <div className="flex-1">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">BD Nombre</label>
                                    <input 
                                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 font-mono" 
                                      value={newTenantData.dbCredentials.name} 
                                      onChange={e => setNewTenantData({...newTenantData, dbCredentials: {...newTenantData.dbCredentials, name: e.target.value}})}
                                    />
                                  </div>
                                  <div className="w-1/3">
                                    <label className="text-[10px] font-black uppercase tracking-widest text-slate-500">Puerto</label>
                                    <input 
                                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2 text-sm text-slate-900 dark:text-white outline-none focus:border-red-500 font-mono" 
                                      value={newTenantData.dbCredentials.port} 
                                      onChange={e => setNewTenantData({...newTenantData, dbCredentials: {...newTenantData.dbCredentials, port: e.target.value}})}
                                    />
                                  </div>
                                </div>
                             </div>
                          </div>
                       ) : (
                          <div className="flex items-start justify-between">
                             <div>
                               <div className="flex items-center gap-2 mb-1">
                                 <h4 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">{tenant.name}</h4>
                                 {activeTenant?.id === tenant.id && <span className="px-2 py-0.5 bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 text-[10px] font-bold uppercase rounded-md shadow-sm">Activo</span>}
                               </div>
                               <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-500 dark:text-slate-400">
                                  <div className="flex items-center gap-1"><Database className="w-3 h-3" /> {tenant.dbCredentials.host}:{tenant.dbCredentials.port} ({tenant.dbCredentials.name})</div>
                                  <div className="flex items-center gap-1"><Globe2 className="w-3 h-3" /> Terra API configurada</div>
                               </div>
                             </div>
                             <button onClick={() => startEditTenant(tenant)} className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 rounded-lg transition-colors">
                               <Edit2 className="w-4 h-4" />
                             </button>
                          </div>
                       )}
                    </div>
                  ))}
               </div>
            </div>

            {/* AI Settings */}
            <div className="bg-gradient-to-br from-red-50 to-rose-50 dark:from-slate-900 dark:to-red-950/20 rounded-2xl border border-red-100 dark:border-red-900/30 shadow-sm p-6 space-y-6">
              <div className="flex items-center gap-2 pb-4 border-b border-red-200/50 dark:border-red-900/50">
                <BrainCircuit className="w-5 h-5 text-red-600 dark:text-red-400" />
                <h3 className="text-base font-bold text-red-900 dark:text-red-100 tracking-tight">Reglas de Automatización de IA</h3>
              </div>
              
              <div className="space-y-6">
                <div className="space-y-3">
                  <label className="text-[10px] font-black text-red-800/70 dark:text-red-300/70 uppercase tracking-widest">Nivel de Intervención</label>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {(['manual', 'assist', 'auto'] as const).map((level) => (
                      <button
                        key={level}
                        onClick={() => setAutomationLevel(level)}
                        className={cn(
                          "flex flex-col items-center justify-center p-4 rounded-xl border-2 transition-all",
                          automationLevel === level 
                            ? "bg-white dark:bg-slate-800 border-red-500 shadow-md text-red-700 dark:text-red-300"
                            : "bg-white/50 dark:bg-slate-900/50 border-transparent hover:border-red-200 dark:hover:border-red-800 text-slate-500"
                        )}
                      >
                        <span className="text-sm font-black uppercase tracking-wider mb-1">
                          {level === 'manual' ? 'Manual' : level === 'assist' ? 'Asistido' : 'Full Auto'}
                        </span>
                        <span className="text-[10px]text-center px-2 opacity-80 leading-tight">
                          {level === 'manual' ? 'Requiere confirmación total' : 
                          level === 'assist' ? 'IA sugiere, usuario aprueba' : 
                          'Inserción directa >95% conf.'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <label className="text-[10px] font-black text-red-800/70 dark:text-red-300/70 uppercase tracking-widest flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4" /> Tolerancia de Auditoría Automática (%)
                  </label>
                  <div className="flex items-center gap-4">
                    <input 
                      type="range" 
                      min="1" max="50" 
                      value={tolerance} 
                      onChange={e => setTolerance(e.target.value)}
                      className="flex-1 accent-red-600"
                    />
                    <div className="w-16 h-10 bg-white dark:bg-slate-900 rounded-lg border border-red-200 dark:border-red-800 flex items-center justify-center font-black text-red-600 dark:text-red-400">
                      {tolerance}%
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 font-medium tracking-wide">
                    VIGIA alertará o detendrá el proceso si el importe excede este porcentaje histórico.
                  </p>
                </div>
              </div>
            </div>

          </div>
        ) : (
          <div className="lg:col-span-8 flex flex-col items-center justify-center text-slate-400 py-12 px-6 bg-slate-50 dark:bg-slate-900 rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 h-full">
            <VigiaLogo size="sm" animated={false} className="w-16 h-16 text-slate-300 dark:text-slate-700 mb-4 opacity-50 grayscale" />
            <p className="font-medium">Tu cuenta ({user?.email}) tiene rol de Operador.</p>
            <p className="text-sm mt-2 max-w-md text-center opacity-80 pl-2 pr-2">
              Las configuraciones globales del portal VIGIA solo pueden ser editadas por un Administrador de la plataforma.
            </p>
          </div>
        )}

        {/* RIGHT COLUMN - System & Security */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Apariencia */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Esquema Visual</h4>
            <div className="flex items-center justify-between p-2 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950">
              <span className="pl-3 text-[10px] font-black text-slate-500 uppercase tracking-widest">Dark Mode</span>
              <button 
                onClick={onToggleTheme}
                className={cn(
                  "relative w-16 h-8 rounded-full transition-all flex items-center px-1 shadow-inner",
                  isDarkMode ? "bg-red-900 border border-red-700" : "bg-slate-200 border border-slate-300"
                )}
              >
                <div className="absolute inset-x-0 flex justify-between px-2 pointer-events-none">
                  <Moon className="w-3.5 h-3.5 text-red-400" />
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                </div>
                <motion.span 
                  animate={{ x: isDarkMode ? 0 : 32 }}
                  className="relative  bg-white w-6 h-6 rounded-full z-10 shadow-sm" 
                />
              </button>
            </div>
          </div>

          {/* Notificaciones (Moved to right column to save space) */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-6 space-y-4">
              <div className="flex items-center gap-2 pb-4 border-b border-slate-100 dark:border-slate-800">
                <BellRing className="w-5 h-5 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-800 dark:text-slate-200">Alertas Locales</h3>
              </div>
              
              <div className="flex flex-col gap-3">
                {[
                  { id: 'os_enabled' as const, label: 'Notificaciones OS', color: 'peer-checked:bg-red-500' },
                  { id: 'sound' as const, label: 'Efectos de Sonido', color: 'peer-checked:bg-red-500' }
                ].map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">{item.label}</span>
                      <label className="relative inline-flex items-center cursor-pointer">
                        <input 
                          type="checkbox" 
                          className="sr-only peer" 
                          checked={alerts[item.id]}
                          onChange={() => toggleAlert(item.id)}
                        />
                        <div className={cn("w-9 h-5 bg-slate-200 dark:bg-slate-800 rounded-full peer peer-focus:ring-2 peer-focus:ring-red-300 transition-colors after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:after:translate-x-full peer-checked:after:border-white", item.color)}></div>
                      </label>
                  </div>
                ))}
              </div>
            </div>

          {/* Seguridad y Acceso */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
             <div className="px-6 py-4 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
               <ShieldCheck className="w-4 h-4 text-red-600" />
               <h3 className="text-[10px] font-black text-slate-800 dark:text-slate-200 uppercase tracking-widest">Seguridad</h3>
             </div>
             <div className="p-6 space-y-5">
               <div className="flex items-center gap-3">
                 <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400 font-bold text-lg overflow-hidden shrink-0">
                   {user?.photoURL ? <img src={user.photoURL} alt="User" /> : <UserIcon className="w-5 h-5"/>}
                 </div>
                 <div className="min-w-0">
                   <p className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">{user?.displayName || 'Usuario Activo'}</p>
                   <p className="text-[10px] font-mono text-slate-500">{isAdmin ? 'Gerencia Admin' : 'Operador'}</p>
                 </div>
               </div>
             </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
