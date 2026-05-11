import { useState, useEffect, ReactNode } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Toaster } from 'sonner';
import { 
  Scan, 
  History, 
  Settings as SettingsIcon, 
  LogOut, 
  Database,
  ArrowLeft,
  Sun,
  Moon,
  Sparkles,
  LayoutGrid,
  FileText,
  Truck,
  Link2,
  Menu,
  X
} from 'lucide-react';
import { UploadSection } from './components/UploadSection';
import { ResultsDisplay } from './components/ResultsDisplay';
import { Login } from './components/Login';
import { ApiConfig } from './components/ApiConfig';
import { Settings } from './components/Settings';
import { HistoryView } from './components/HistoryView';
import { VigiaLogo } from './components/VigiaLogo';
import { extractDocumentData } from './lib/gemini';
import { cn } from './lib/utils';
import { notify } from './lib/notifications';
import { auth, db } from './lib/firebase';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { useTenant } from './lib/TenantContext';

type ViewState = 'hub' | 'extractor' | 'history' | 'api' | 'settings';

function TabItem({ active, onClick, icon, label, className }: { active: boolean; onClick: () => void; icon: ReactNode; label: string, className?: string }) {
  return (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-3 px-4 py-3 hover:bg-slate-100 hover:dark:bg-white/5 transition-all outline-none rounded-xl relative w-full text-left",
        active ? "bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 font-bold border border-red-100 dark:border-red-500/20" : "text-slate-600 dark:text-slate-400 font-medium",
        className
      )}
    >
      {icon}
      <span className="text-sm tracking-tight whitespace-nowrap flex-1">
        {label}
      </span>
      {active && (
        <motion.div layoutId="activeTabIndicatorDesktop" className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-red-600 rounded-r-full hidden md:block" />
      )}
    </button>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const { activeTenant, setActiveTenant, tenants } = useTenant();
  
  const [currentView, setCurrentView] = useState<ViewState>('hub');
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem('theme');
    if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) return 'dark';
    return 'light';
  });

  const [isProcessing, setIsProcessing] = useState(false);
  const [extractedData, setExtractedData] = useState<any | null>(null);
  const [fileUrl, setFileUrl] = useState<string | null>(null);
  const [batchItems, setBatchItems] = useState<{ name: string; status: 'queued' | 'processing' | 'done' | 'error'; data?: any; error?: string }[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userDoc = await getDoc(doc(db, 'users', currentUser.uid));
          if (userDoc.exists()) {
            setIsAdmin(userDoc.data().role === 'admin');
          } else {
            setIsAdmin(currentUser.email === 'rivatagaston@gmail.com');
          }
        } catch (err) {
          console.warn("Could not reach firestore to check role, defaulting to email check.", err);
          setIsAdmin(currentUser.email === 'rivatagaston@gmail.com');
        }
      } else {
        setIsAdmin(false);
      }
      setAuthLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme(prev => prev === 'light' ? 'dark' : 'light');

  const handleProcessFiles = async (files: File[]) => {
    setIsProcessing(true);
    setBatchItems(files.map(f => ({ name: f.name, status: 'queued' })));

    for (let i = 0; i < files.length; i++) {
        const file = files[i];
        setBatchItems(prev => prev.map((item, idx) => idx === i ? { ...item, status: 'processing' } : item));

        try {
            const reader = new FileReader();
            const base64Promise = new Promise<string>((resolve) => {
                reader.onload = () => resolve((reader.result as string).split(',')[1]);
                reader.readAsDataURL(file);
            });

            const base64Data = await base64Promise;
            const data = await extractDocumentData(base64Data, file.type);
            
            setBatchItems(prev => prev.map((item, idx) => idx === i ? { ...item, status: 'done', data } : item));
            setHistory(prev => [{ data, timestamp: new Date(), id: Math.random().toString(36).substr(2, 9), filename: file.name, status: 'success' }, ...prev]);
            
            notify({
              type: 'success',
              title: 'Extracción Exitosa',
              message: `Comprobante ${file.name} procesado correctamente.`,
              important: false
            });

            if (files.length === 1) {
                setExtractedData(data);
                setFileUrl(URL.createObjectURL(file));
            }
        } catch (err: any) {
            setBatchItems(prev => prev.map((item, idx) => idx === i ? { ...item, status: 'error', error: err.message } : item));
            setHistory(prev => [{ timestamp: new Date(), id: Math.random().toString(36).substr(2, 9), filename: file.name, status: 'error', errorMsg: err.message }, ...prev]);
            
            notify({
              type: 'error',
              title: 'Error de Extracción',
              message: `Fallo al procesar ${file.name}.`,
              important: true
            });
        }
    }
    setIsProcessing(false);
  };

  const reset = () => {
    setExtractedData(null);
    setFileUrl(null);
  };

  const handleLogout = async () => {
    await signOut(auth);
  };

  const navigateTo = (view: ViewState) => {
    setCurrentView(view);
    setMobileMenuOpen(false);
  };

  if (authLoading) {
    return <div className="min-h-screen bg-[#050505] flex items-center justify-center"><div className="animate-spin w-8 h-8 border-4 border-emerald-500 border-t-transparent rounded-full" /></div>;
  }

  if (!user) {
    return <Login onLogin={(isAdminConfigured) => setIsAdmin(isAdminConfigured)} />;
  }

  const initialLetter = user.displayName ? user.displayName.charAt(0).toUpperCase() : user.email?.charAt(0).toUpperCase() || 'U';

  const TopNavItem = ({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: ReactNode; label: string }) => (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-4 py-2 rounded-full transition-all outline-none text-sm font-semibold relative",
        active ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-md" : "text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
      )}
    >
      {icon}
      <span className="tracking-tight">{label}</span>
    </button>
  );

  const SubNavItem = ({ active, onClick, icon, label }: { active: boolean; onClick: () => void; icon: ReactNode; label: string }) => (
    <button 
      onClick={onClick}
      className={cn(
        "flex items-center gap-2 px-4 py-3 transition-all outline-none border-b-2 text-sm font-semibold whitespace-nowrap",
        active ? "border-red-600 text-red-600 dark:text-red-400" : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-300"
      )}
    >
      {icon}
      {label}
    </button>
  );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 font-sans selection:bg-red-500/30 transition-colors duration-300">
      <Toaster 
        theme={theme} 
        position="top-right" 
        toastOptions={{
          duration: 4000,
          className: 'font-sans tracking-tight',
        }} 
      />

      {/* Floating Top Nav (Desktop) */}
      <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[100] hidden md:flex items-center bg-white/80 dark:bg-slate-900/80 backdrop-blur-2xl border border-slate-200/50 dark:border-white/10 p-1.5 rounded-full shadow-2xl shadow-slate-200/20 dark:shadow-black/40">
        <div className="flex items-center pl-2 pr-4 gap-2 mr-2 border-r border-slate-200 dark:border-white/10">
          <VigiaLogo size="sm" animated={false} />
          <span className="font-bold text-slate-900 dark:text-white tracking-tight">Vigia</span>
        </div>
        
        <TopNavItem 
          active={currentView === 'hub'} 
          onClick={() => navigateTo('hub')}
          icon={<LayoutGrid className="w-4 h-4" />}
          label="Hub"
        />
        <TopNavItem 
          active={['extractor', 'history'].includes(currentView)} 
          onClick={() => navigateTo('extractor')}
          icon={<Scan className="w-4 h-4" />}
          label="Lector Inteligente"
        />
        <TopNavItem 
          active={['api', 'settings'].includes(currentView)} 
          onClick={() => navigateTo('api')}
          icon={<SettingsIcon className="w-4 h-4" />}
          label="Configuración"
        />

        <div className="w-px h-6 bg-slate-200 dark:border-white/10 mx-2" />
        
        {/* Connection status selector */}
        <div className="flex items-center gap-2 pr-2 border-r border-slate-200 dark:border-white/10">
            <select 
              value={activeTenant?.id} 
              onChange={(e) => setActiveTenant(tenants.find(t => t.id === e.target.value) || null)}
              className="bg-transparent border-none text-xs font-bold text-slate-600 dark:text-slate-300 outline-none cursor-pointer hover:text-red-600 dark:hover:text-red-400 transition-colors w-24 truncate"
              title="Cliente Conectado"
            >
              {tenants.map(t => (
                <option key={t.id} value={t.id} className="dark:bg-slate-900 dark:text-slate-100">{t.name}</option>
              ))}
            </select>
        </div>

        <button onClick={toggleTheme} className="p-2 ml-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10 rounded-full transition-colors shrink-0">
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        <button onClick={handleLogout} className="p-2 mr-1 text-slate-500 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-600 rounded-full transition-colors shrink-0" title="Cerrar Sesión">
           <LogOut className="w-4 h-4" />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-h-screen relative overflow-hidden transition-colors duration-300 pt-0 md:pt-28">
        
        {/* Mobile Header */}
        <header className="md:hidden h-16 bg-white dark:bg-slate-950/80 backdrop-blur-xl border-b border-slate-200 dark:border-white/5 px-4 flex items-center justify-between sticky top-0 z-[100] transition-colors duration-300 shadow-sm">
           <div className="flex items-center gap-3">
            <VigiaLogo size="sm" animated={false} />
            <h1 className="text-xl font-semibold text-slate-900 dark:text-white tracking-tight">
              Vig<span className="text-red-500 font-bold">ia</span>
            </h1>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={toggleTheme} className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg transition-colors">
              {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
            </button>
            <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/5 rounded-lg transition-colors">
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </header>

        {/* Mobile Menu Overlay */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div 
              initial={{ opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="md:hidden fixed inset-x-0 top-16 bottom-0 bg-white dark:bg-slate-950 z-[90] overflow-y-auto flex flex-col"
            >
              <div className="px-4 py-4 border-b border-slate-200 dark:border-white/10">
                <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-widest">Cliente Activo</span>
                </div>
                <select 
                  value={activeTenant?.id} 
                  onChange={(e) => setActiveTenant(tenants.find(t => t.id === e.target.value) || null)}
                  className="mt-1 w-full bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-white/10 rounded-lg p-2 text-sm font-semibold text-slate-900 dark:text-white"
                >
                  {tenants.map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>
              <nav className="flex-1 px-4 py-6 flex flex-col gap-2">
                <p className="px-4 text-[10px] font-black tracking-widest uppercase text-slate-400 mb-2">Secciones</p>
                <TabItem 
                  active={currentView === 'hub'} 
                  onClick={() => navigateTo('hub')}
                  icon={<LayoutGrid className="w-5 h-5" />}
                  label="Hub de Integraciones"
                />
                <TabItem 
                  active={['extractor', 'history'].includes(currentView)} 
                  onClick={() => navigateTo('extractor')}
                  icon={<Scan className="w-5 h-5" />}
                  label="Lector Inteligente"
                />
                <TabItem 
                  active={['api', 'settings'].includes(currentView)} 
                  onClick={() => navigateTo('api')}
                  icon={<SettingsIcon className="w-5 h-5" />}
                  label="Configuración"
                />
              </nav>
              <div className="p-4 border-t border-slate-200 dark:border-white/10 mt-auto">
                <div className="flex items-center bg-slate-50 dark:bg-white/5 p-3 rounded-xl">
                  <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-red-600 to-rose-500 flex items-center justify-center font-black text-white shadow-lg shadow-red-600/20 text-sm overflow-hidden shrink-0">
                    {user.photoURL ? <img src={user.photoURL} alt="Avatar" className="w-full h-full object-cover" /> : initialLetter}
                  </div>
                  <div className="ml-3 overflow-hidden flex-1">
                     <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{user.displayName || user.email}</p>
                     <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mt-0.5">{isAdmin ? 'Admin' : 'Operador'}</p>
                  </div>
                  <button onClick={handleLogout} className="p-2 text-slate-400 hover:text-red-500 transition-colors" title="Cerrar Sesión">
                    <LogOut className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Sub Navigation (Desktop & Mobile if needed) */}
        {['extractor', 'history'].includes(currentView) && (
          <div className="w-full border-b border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-950/50 backdrop-blur-md px-4 md:px-8 flex items-center gap-6 overflow-x-auto custom-scrollbar sticky top-16 md:top-0 z-40">
             <SubNavItem active={currentView === 'extractor'} onClick={() => navigateTo('extractor')} icon={<Scan className="w-4 h-4" />} label="Lector" />
             <SubNavItem active={currentView === 'history'} onClick={() => navigateTo('history')} icon={<History className="w-4 h-4" />} label="Historial" />
          </div>
        )}
        
        {['api', 'settings'].includes(currentView) && (
          <div className="w-full border-b border-slate-200 dark:border-white/10 bg-white/50 dark:bg-slate-950/50 backdrop-blur-md px-4 md:px-8 flex items-center gap-6 overflow-x-auto custom-scrollbar sticky top-16 md:top-0 z-40">
             <SubNavItem active={currentView === 'api'} onClick={() => navigateTo('api')} icon={<Database className="w-4 h-4" />} label="Conexión Cliente" />
             <SubNavItem active={currentView === 'settings'} onClick={() => navigateTo('settings')} icon={<SettingsIcon className="w-4 h-4" />} label="Configuración Global" />
          </div>
        )}

        <main className="flex-1 overflow-auto custom-scrollbar relative px-4 py-6 md:p-8">
          <AnimatePresence mode="wait">
            {currentView === 'hub' && (
              <motion.div
                key="hub"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="w-full max-w-5xl mx-auto flex flex-col items-center justify-start mt-4 md:mt-12"
              >
                <div className="text-center mb-12 flex flex-col items-center">
                  <h2 className="text-3xl md:text-5xl font-semibold tracking-tighter text-slate-900 dark:text-white mb-4 leading-tight">
                    Hub de Integraciones
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm md:text-base font-medium dark:font-light tracking-wide max-w-xl mx-auto leading-relaxed">
                    Módulos activos para {activeTenant?.name || 'la empresa actual'}.
                  </p>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
                  
                  {/* Lector de Comprobantes */}
                  <motion.div
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => navigateTo('extractor')}
                    className="p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-sm hover:shadow-xl hover:border-red-500/50 dark:hover:border-red-500/50 cursor-pointer transition-all group relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                      <Scan className="w-32 h-32 text-slate-900 dark:text-white" />
                    </div>
                    <div className="flex justify-between items-start mb-6">
                       <div className="w-12 h-12 bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400 rounded-2xl flex items-center justify-center relative z-10 group-hover:scale-110 transition-transform shadow-inner shadow-red-500/20">
                         <FileText className="w-6 h-6" />
                       </div>
                       <span className="px-3 py-1 bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400 text-[10px] font-black uppercase tracking-widest rounded-full relative z-10 shadow-sm border border-emerald-200 dark:border-emerald-500/30">
                         Activo
                       </span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2 relative z-10 tracking-tight">
                      Lector Inteligente
                    </h3>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 relative z-10">
                      Extracción de datos contables e inserción directa por SOAP a Rojosoft.
                    </p>
                  </motion.div>

                  {/* Cintelink */}
                  <div className="p-6 bg-white dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/50 rounded-3xl shadow-sm relative overflow-hidden group cursor-not-allowed opacity-60 grayscale hover:grayscale-0 transition-all">
                   <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
                      <Link2 className="w-32 h-32 text-slate-900 dark:text-white" />
                    </div>
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-12 h-12 bg-slate-200 dark:bg-slate-800 text-slate-500 rounded-2xl flex items-center justify-center relative z-10">
                        <Link2 className="w-6 h-6" />
                      </div>
                      <span className="px-3 py-1 bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[10px] font-black uppercase tracking-widest rounded-full relative z-10 border border-slate-300 dark:border-slate-700">
                        Próximamente
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2 relative z-10 tracking-tight">
                      Cintelink
                    </h3>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 relative z-10">
                      Sincronización bancaria y conciliación automática. Cuentas corrientes.
                    </p>
                  </div>

                  {/* Williams Entregas */}
                  <div className="p-6 bg-slate-50 dark:bg-slate-900/40 border border-slate-200 dark:border-slate-800/50 rounded-3xl shadow-sm opacity-60 cursor-not-allowed relative grayscale hover:grayscale-0 transition-all">
                    <div className="flex justify-between items-start mb-6">
                      <div className="w-12 h-12 bg-slate-200 dark:bg-slate-800 text-slate-500 rounded-2xl flex items-center justify-center relative z-10">
                        <Truck className="w-6 h-6" />
                      </div>
                      <span className="px-3 py-1 bg-slate-200 text-slate-600 dark:bg-slate-800 dark:text-slate-400 text-[10px] font-black uppercase tracking-widest rounded-full relative z-10 border border-slate-300 dark:border-slate-700">
                        Próximamente
                      </span>
                    </div>
                    <h3 className="text-xl font-bold text-slate-900 dark:text-slate-200 mb-2 relative z-10 tracking-tight">
                      Williams Entregas
                    </h3>
                    <p className="text-sm font-medium text-slate-500 dark:text-slate-400 relative z-10">
                      Gestión y auditoría de cartas de porte y logística integrada.
                    </p>
                  </div>

                </div>
              </motion.div>
            )}

            {currentView === 'extractor' && (
              !extractedData ? (
                <motion.div
                  key="upload"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98 }}
                  transition={{ duration: 0.4 }}
                  className="w-full max-w-5xl mx-auto flex flex-col items-center justify-start mt-6 md:mt-12"
                >
                  <div className="text-center mb-12 flex flex-col items-center">
                    <motion.div 
                      initial={{ scale: 0.9, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      transition={{ delay: 0.1 }}
                      className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-red-50 dark:bg-red-600/10 text-red-600 dark:text-red-400 text-[10px] font-black tracking-[0.2em] uppercase mb-6 border border-red-100 dark:border-red-600/20 shadow-sm"
                    >
                        <Sparkles className="w-3.5 h-3.5 fill-current" />
                        Vigia Engine v3.0
                    </motion.div>
                    <h2 className="text-4xl md:text-5xl font-semibold tracking-tighter text-slate-900 dark:text-white mb-4 leading-tight">
                      Lector Inteligente
                    </h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm md:text-base font-medium tracking-wide max-w-xl mx-auto leading-relaxed">
                      Seleccione o arrastre comprobantes para extraer y rutear información hacia Rojosoft.
                    </p>
                  </div>
                  
                  <div className="w-full">
                    <UploadSection 
                      isProcessing={isProcessing}
                      setIsProcessing={setIsProcessing}
                      onFilesSelected={handleProcessFiles}
                      batchItems={batchItems}
                    />
                  </div>
                </motion.div>
              ) : (
                <motion.div key="results" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="w-full pb-10">
                   <div className="flex justify-between items-center mb-4">
                     <button 
                        onClick={reset}
                        className="text-sm font-bold text-slate-500 hover:text-slate-900 dark:hover:text-white flex items-center gap-1.5 transition-colors bg-white dark:bg-slate-900 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow"
                      >
                        <ArrowLeft className="w-4 h-4" /> Escanear otro comprobante
                     </button>
                   </div>
                  <ResultsDisplay 
                    data={extractedData} 
                    fileUrl={fileUrl} 
                    onUpdateData={setExtractedData} 
                  />
                </motion.div>
              )
            )}
            
            {currentView === 'api' && <ApiConfig isAdmin={isAdmin} />}
            {currentView === 'settings' && (
              <Settings 
                theme={theme} 
                onToggleTheme={toggleTheme} 
                isAdmin={isAdmin}
              />
            )}
            {/* Kept full History route if they want to see the big table */}
            {currentView === 'history' && (
              <motion.div key="history" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="w-full">
                <HistoryView history={history} />
              </motion.div>
            )}
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}

