import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  FileJson, 
  Code2, 
  Copy, 
  Check, 
  ArrowRight,
  Zap,
  Edit3,
  Save,
  Image as ImageIcon,
  Database,
  HelpCircle,
  Table,
  AlertCircle,
  Loader2,
  BrainCircuit,
  Search,
  History as HistoryIcon,
  ShoppingBag,
  Briefcase,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { 
  jsonToRojosoftSoapXml, 
  RojosoftConfig 
} from '@/src/lib/xmlConverter';
import { formatCurrency, formatISOToReadable, cn, generateIDTablaWS, parseComprobanteNumber } from '@/src/lib/utils';
import { patternService } from '@/src/lib/patternService';

interface ResultsDisplayProps {
  data: any;
  fileUrl: string | null;
  onUpdateData?: (newData: any) => void;
}

export function ResultsDisplay({ data, fileUrl, onUpdateData }: ResultsDisplayProps) {
  const [activeTab, setActiveTab] = useState<'json' | 'xml' | 'sql' | 'patterns'>('patterns');
  const [copied, setCopied] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [localData, setLocalData] = useState(data);
  const [isInserting, setIsInserting] = useState(false);
  const [integrationStatus, setIntegrationStatus] = useState<{ success?: boolean; message?: string; fault?: string; details?: string } | null>(null);
  const [showTechnicalDetails, setShowTechnicalDetails] = useState(false); // Nuevo estado

  // Rojosoft Integration State
  const [rojosoftConfig, setRojosoftConfig] = useState<RojosoftConfig>(() => {
    // Auto-detect flow based on details
    const hasItems = data.detalle && data.detalle.length > 0 && data.detalle.some((i: any) => i.codigo_articulo || i.cantidad > 1);
    const isUSD = data.cabecera.moneda?.includes('US') || data.cabecera.moneda?.includes('$');
    const { pos, num } = parseComprobanteNumber(data.cabecera.numero || '');
    
    return {
      planta: 'PB',
      cliente: '00118',
      comprobante: hasItems ? 'REMEF' : 'FCOMS',
      puntoVenta: data.cabecera.punto_venta || pos,
      nroComprobante: data.cabecera.numero || num,
      ordenCompra: '', // Manual integration key
      facturaAfe: '', 
      facturaCuerpoAfe: '',
      tipoComprobanteCAI: data.cabecera.tipo_comprobante_cai || 1,
      idTablaWS: generateIDTablaWS(),
      centroCosto1: '1.1.2.1.4',
      centroCosto2: '1.1.2.2.2',
      porcentaje1: 50,
      porcentaje2: 50,
      moneda: isUSD ? 'DO' : 'PE',
      condicionPago: '0001',
      cotizacion: isUSD ? 1000 : 1,
      flow: hasItems ? 'B' : 'A'
    };
  });

  // Adaptive Intelligence: Load suggestions & SQL Vistas
  useEffect(() => {
    const emisor = localData.cabecera?.razon_social_emisor;
    if (emisor) {
      const suggestion = patternService.suggest(emisor);
      if (suggestion) {
        setRojosoftConfig(prev => ({
          ...prev,
          centroCosto1: suggestion.centroCosto,
          porcentaje1: suggestion.distribucion.cc1,
          porcentaje2: suggestion.distribucion.cc2
        }));
      }
    }
    
    const fetchDbData = async () => {
      const cuit = localData.cabecera?.cuit_emisor;
      if (!cuit) return;
      try {
        const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
        const res = await fetch(`${backendUrl}/api/vistas/xml?cuit=${cuit}`);
        if (res.ok) {
          const dbData = await res.json();
          if (dbData.cliente && dbData.cliente.Cuenta) {
            setRojosoftConfig(prev => ({
              ...prev,
              cliente: dbData.cliente.Cuenta
            }));
          } else {
             console.warn("El backend no encontró cuenta para el CUIT:", cuit);
          }
        }
      } catch (err) {
        console.warn("No se pudo obtener la cuenta del cliente de SQL", err);
      }
    };

    fetchDbData();
  }, [localData.cabecera?.razon_social_emisor, localData.cabecera?.cuit_emisor]);

  const testSqlVistas = async () => {
    const cuit = localData.cabecera?.cuit_emisor;
    if (!cuit) {
      alert("Primero debe procesar un comprobante que contenga un CUIT.");
      return;
    }
    
    setIsQuerying(true);
    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      const res = await fetch(`${backendUrl}/api/vistas/xml?cuit=${cuit}`);
      if (res.ok) {
        const dbData = await res.json();
        alert(`Resultados de las vistas de SQL Server:\n\nCliente: ${JSON.stringify(dbData.cliente, null, 2)}`);
        if (dbData.cliente && dbData.cliente.Cuenta) {
          setRojosoftConfig(prev => ({
            ...prev,
            cliente: dbData.cliente.Cuenta
          }));
        }
      } else {
        alert(`Error al consultar vistas: Código ${res.status}`);
      }
    } catch (err: any) {
      alert(`Error de red: ${err.message}`);
    } finally {
      setIsQuerying(false);
    }
  };

  const [expandedSections, setExpandedSections] = useState({
    cabecera: true,
    maestro: true,
    detalle: false,
    totales: true
  });

  const toggleSection = (section: keyof typeof expandedSections) => {
    setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
  };

  const [isQuerying, setIsQuerying] = useState(false);
  const [queryResults, setQueryResults] = useState<any[] | null>(null);

  // Match Modal states
  const [isMatchModalOpen, setIsMatchModalOpen] = useState(false);
  const [isMatching, setIsMatching] = useState(false);
  const [matchData, setMatchData] = useState<{ cliente: any, ordenes: any[] } | null>(null);

  const openMatchModal = async () => {
    const cuit = localData.cabecera?.cuit_emisor;
    if (!cuit) {
      alert("No hay CUIT detectado en el comprobante.");
      return;
    }
    
    setIsMatchModalOpen(true);
    setIsMatching(true);
    setMatchData(null);
    try {
      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      const response = await fetch(`${backendUrl}/api/vistas/xml?cuit=${cuit}&fetchOrdenes=true`);
      
      if (response.ok) {
        const data = await response.json();
        setMatchData({ cliente: data.cliente, ordenes: data.ordenes || [] });
        // Automatically sync matched client to config
        if (data.cliente?.Cuenta) {
          setRojosoftConfig(prev => ({ ...prev, cliente: data.cliente.Cuenta }));
        }
      } else {
        alert("Error de matching: Falló la petición");
        setIsMatchModalOpen(false);
      }
    } catch (e: any) {
      alert("Error de red: " + e.message);
      setIsMatchModalOpen(false);
    } finally {
      setIsMatching(false);
    }
  };

  const selectOcForMatch = (oc: any, cuerpoRow?: any) => {
    // Vincular OC
    setRojosoftConfig(prev => ({
      ...prev,
      ordenCompra: oc.NumeroComprobante || oc.IdTabla || oc.comprobante || oc.NegocioTipo || '',
      facturaAfe: oc.IdTabla || oc.comprobante || oc.NegocioTipo || '',
      facturaCuerpoAfe: cuerpoRow ? (cuerpoRow.IdCuerpo || cuerpoRow.IDCuerpo || cuerpoRow.Id) : ''
    }));
    setIsMatchModalOpen(false);
  };

  const simulateSqlQuery = async () => {
    if (!rojosoftConfig.ordenCompra) return;
    
    setIsQuerying(true);
    setQueryResults(null);
    
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 1200));
    
    // Mock response based on the OC provided
    const mockResults = [
      { 
        IDTabla: '76892', 
        IDTablaCuerpo: '12', 
        CodigoArticulo: 'ART-00234', 
        Descripcion: data.detalle?.[0]?.descripcion || 'Servicio de Mantenimiento',
        Cantidad: data.detalle?.[0]?.cantidad || 1,
        Precio: 125000 
      },
      { 
        IDTabla: '76892', 
        IDTablaCuerpo: '13', 
        CodigoArticulo: 'ART-00235', 
        Descripcion: 'Insumos Varios',
        Cantidad: 5,
        Precio: 4500 
      }
    ];
    
    setQueryResults(mockResults);
    setIsQuerying(false);
    setActiveTab('sql');
    setShowTechnicalDetails(true);
  };

  const handleSelectSqlRow = (row: any) => {
    setRojosoftConfig(prev => ({
      ...prev,
      facturaAfe: row.IDTabla,
      facturaCuerpoAfe: row.IDTablaCuerpo
    }));
    
    // If the detail matches partially, we can even auto-fill the item code
    if (localData.detalle && localData.detalle.length > 0) {
      const newDetalle = [...localData.detalle];
      newDetalle[0].codigo_articulo = row.CodigoArticulo;
      setLocalData({ ...localData, detalle: newDetalle });
    }
  };

  const xmlOutput = jsonToRojosoftSoapXml(localData, rojosoftConfig);

  const handleInsert = async () => {
    setIsInserting(true);
    setIntegrationStatus(null);
    
    // Refresh IDTabla WS for this unique attempt
    const currentIdWS = generateIDTablaWS();
    const updatedConfig = { ...rojosoftConfig, idTablaWS: currentIdWS };
    setRojosoftConfig(updatedConfig);

    try {
      // Create XML just in case it's needed for UI or logs
      const currentXml = jsonToRojosoftSoapXml(localData, updatedConfig);

      const backendUrl = import.meta.env.VITE_BACKEND_URL || '';
      const response = await fetch(`${backendUrl}/api/facturas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ facturaData: localData, rojosoftConfig: updatedConfig })
      });

      const resultText = await response.text();
      let responseJson: any = {};
      try { responseJson = JSON.parse(resultText); } catch(e){}
      
      if (response.ok) {
        setIntegrationStatus({ 
          success: true, 
          message: responseJson.message || 'Factura insertada correctamente en SQL Server.',
          details: responseJson.soapResponse
        });
        
        // Learning from success
        if (localData.cabecera.razon_social_emisor) {
          patternService.savePattern(localData.cabecera.razon_social_emisor, {
            centroCosto: rojosoftConfig.centroCosto1,
            cliente: rojosoftConfig.cliente,
            distribucion: { cc1: rojosoftConfig.porcentaje1, cc2: rojosoftConfig.porcentaje2 }
          });
        }
      } else {
        setIntegrationStatus({ 
          success: false, 
          fault: responseJson.error || 'Error desconocido en el servidor.',
          details: responseJson.details 
        });
      }
    } catch (err: any) {
      setIntegrationStatus({ success: false, message: err.message || 'Error de conexión con el servidor VIGIA.' });
    } finally {
      setIsInserting(false);
    }
  };

  const copyToClipboard = async () => {
    let textToCopy = '';
    if (activeTab === 'json') textToCopy = JSON.stringify(localData, null, 2);
    else if (activeTab === 'xml') textToCopy = xmlOutput;
    else textToCopy = sqlHelperText;
    
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const handleFieldChange = (field: string, value: string) => {
    setLocalData((prev: any) => ({
      ...prev,
      cabecera: {
        ...prev.cabecera,
        [field]: value
      }
    }));
  };

  const handleConfigChange = (field: keyof RojosoftConfig, value: string | number) => {
    setRojosoftConfig(prev => ({ ...prev, [field]: value }));
  };

  const toggleEdit = () => {
    if (isEditing && onUpdateData) {
      onUpdateData(localData);
    }
    setIsEditing(!isEditing);
  };

  const sqlHelperText = `
-- CONSULTAS DE INTEGRACIÓN VIGIA

-- 1. LLAVE DE INTEGRACIÓN (Orden de Compra / Remito Interno)
-- Usada para obtener los IDs de Afectación (Vinculación)
SELECT 
    IDTabla as FacturaAfe, 
    IDTablaCuerpo as FacturaCuerpoAfe,
    CodigoArticulo,
    Cantidad
FROM app_bi.Vista_Facturacion 
WHERE NroComprobante = '${rojosoftConfig.ordenCompra || 'OC-XXXXXX'}';

-- 2. VALIDACIÓN DE ARTÍCULOS
SELECT Codigo, Descripcion 
FROM app_bi.Vista_Articulo 
WHERE Descripcion LIKE '%${localData.detalle?.[0]?.descripcion || ''}%';

-- 3. CENTROS DE COSTO
SELECT CODIGO, DESCRIPCION FROM app_bi.Vista_CentroCosto;
  `.trim();

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 w-full max-w-none pb-10">
      
      {/* Left Panel: Original Document Preview */}
      <div className="xl:col-span-5 h-[800px] bg-slate-900 rounded-2xl border border-slate-800 overflow-hidden flex flex-col shadow-xl">
        <div className="px-4 py-3 border-b border-slate-800 bg-slate-950/50 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-300">
            <ImageIcon className="w-4 h-4" />
            <span className="text-xs font-bold uppercase tracking-widest">Documento Original</span>
          </div>
        </div>
        <div className="flex-1 bg-slate-800 p-4 overflow-auto custom-scrollbar flex items-center justify-center">
          {fileUrl ? (
            fileUrl.startsWith('blob:') && !fileUrl.includes('pdf') ? (
              <img src={fileUrl} alt="Comprobante Original" className="max-w-full h-auto rounded shadow-lg" referrerPolicy="no-referrer" />
            ) : (
               fileUrl.includes('pdf') ? (
                 <iframe src={`${fileUrl}#toolbar=0`} className="w-full h-full rounded shadow-lg bg-white" />
               ) : (
                  <img src={fileUrl} alt="Comprobante Original" className="max-w-full h-auto rounded shadow-lg" referrerPolicy="no-referrer" />
               )
            )
          ) : (
            <div className="text-slate-500 text-sm font-mono text-center">
              Previsualización no disponible
            </div>
          )}
        </div>
      </div>

      {/* Right Panel: Extracted Data & Rojosoft Actions */}
      <div className="xl:col-span-7 space-y-6 h-[800px] overflow-auto custom-scrollbar pr-2">
        
        {/* Cabecera & Data */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm transition-colors duration-200"
        >
          <div className="px-5 py-3 bg-slate-50 dark:bg-slate-950/50 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center transition-colors duration-200 cursor-pointer" onClick={() => toggleSection('cabecera')}>
            <div className="flex items-center gap-2">
              {expandedSections.cabecera ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-loose">Cabecera de Comprobante</span>
            </div>
            <button 
              onClick={(e) => {
                e.stopPropagation();
                toggleEdit();
              }}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold tracking-widest uppercase transition-all",
                isEditing 
                  ? "bg-red-600 text-white shadow-md active:scale-95" 
                  : "bg-white dark:bg-slate-800 text-red-600 dark:text-red-400 border border-red-200 dark:border-red-900/50 hover:bg-red-50 dark:hover:bg-red-900/30"
              )}
            >
              {isEditing ? (
                <><Save className="w-3.5 h-3.5" /> Guardar</>
              ) : (
                <><Edit3 className="w-3.5 h-3.5" /> Editar</>
              )}
            </button>
          </div>

          <AnimatePresence>
            {expandedSections.cabecera && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-y-6 gap-x-8">
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Tipo</label>
                    <input 
                      type="text" 
                      value={localData.cabecera.tipo} 
                      readOnly={!isEditing}
                      onChange={(e) => handleFieldChange('tipo', e.target.value)}
                      className={cn(
                        "w-full text-sm font-semibold pb-1 outline-none uppercase bg-transparent border-b transition-all",
                        isEditing ? "border-blue-400 dark:border-blue-600 bg-blue-50/50 dark:bg-blue-900/20 px-1 dark:text-white" : "border-transparent text-slate-900 dark:text-slate-200"
                      )}
                    />
                  </div>
                  
                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">PV - Número</label>
                    <div className="flex items-center gap-2">
                      <input 
                        type="text" 
                        value={rojosoftConfig.puntoVenta} 
                        readOnly={!isEditing}
                        onChange={(e) => handleConfigChange('puntoVenta', e.target.value)}
                        className={cn(
                          "w-12 text-sm font-mono font-bold pb-1 outline-none bg-transparent border-b transition-all text-center",
                          isEditing ? "border-blue-400 dark:border-blue-600 bg-blue-50/50 dark:bg-blue-900/20" : "border-transparent text-slate-600 dark:text-slate-400"
                        )}
                      />
                      <span className="text-slate-300">-</span>
                      <input 
                        type="text" 
                        value={rojosoftConfig.nroComprobante} 
                        readOnly={!isEditing}
                        onChange={(e) => handleConfigChange('nroComprobante', e.target.value)}
                        className={cn(
                          "w-24 text-sm font-mono font-bold pb-1 outline-none bg-transparent border-b transition-all",
                          isEditing ? "border-blue-400 dark:border-blue-600 bg-blue-50/50 dark:bg-blue-900/20" : "border-transparent text-slate-900 dark:text-slate-200"
                        )}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Fecha</label>
                    <input 
                      type="text" 
                      value={localData.cabecera.fecha} 
                      readOnly={!isEditing}
                      onChange={(e) => handleFieldChange('fecha', e.target.value)}
                      className={cn(
                        "w-full text-sm font-semibold pb-1 outline-none bg-transparent border-b transition-all",
                        isEditing ? "border-blue-400 dark:border-blue-600 bg-blue-50/50 dark:bg-blue-900/20 px-1 dark:text-white" : "border-transparent text-slate-900 dark:text-slate-200"
                      )}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Emisor</label>
                    <input 
                      type="text" 
                      value={localData.cabecera.razon_social_emisor || ''} 
                      readOnly={!isEditing}
                      onChange={(e) => handleFieldChange('razon_social_emisor', e.target.value)}
                      className={cn(
                        "w-full text-sm font-semibold pb-1 outline-none uppercase bg-transparent border-b transition-all",
                        isEditing ? "border-blue-400 dark:border-blue-600 bg-blue-50/50 dark:bg-blue-900/20 px-1 dark:text-white" : "border-transparent text-slate-900 dark:text-slate-200"
                      )}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">CUIT</label>
                    <input 
                      type="text" 
                      value={localData.cabecera.cuit_emisor} 
                      readOnly={!isEditing}
                      onChange={(e) => handleFieldChange('cuit_emisor', e.target.value)}
                      className={cn(
                        "w-full text-sm font-mono font-medium pb-1 outline-none tracking-wider bg-transparent border-b transition-all",
                        isEditing ? "border-blue-400 dark:border-blue-600 bg-blue-50/50 dark:bg-blue-900/20 px-1 dark:text-white" : "border-transparent text-slate-900 dark:text-slate-200"
                      )}
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">CAI/CAE</label>
                    <input 
                      type="text" 
                      value={localData.cae_cai || '-'} 
                      readOnly={!isEditing}
                      className={cn(
                        "w-full text-sm font-mono font-medium pb-1 outline-none tracking-wider bg-transparent border-b transition-all",
                        isEditing ? "border-blue-400 dark:border-blue-600" : "border-transparent text-slate-500"
                      )}
                    />
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Rojosoft Integration Fields */}
        <section className="bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm transition-all relative">
          <div className="absolute top-0 right-0 p-2 opacity-5 pointer-events-none">
            <Database className="w-24 h-24" />
          </div>
          
          <div className="px-5 py-3 bg-white/50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex justify-between items-center relative z-10 cursor-pointer" onClick={() => toggleSection('maestro')}>
            <div className="flex items-center gap-2">
              {expandedSections.maestro ? <ChevronUp className="w-3 h-3 text-red-400" /> : <ChevronDown className="w-3 h-3 text-red-400" />}
              <h3 className="text-[10px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest flex items-center gap-2">
                <Zap className="w-4 h-4 fill-current" /> Configuración Maestro ERP
              </h3>
            </div>
            <div className="flex items-center gap-4">
              <span className="text-[9px] font-mono text-slate-400 bg-slate-200/50 dark:bg-white/5 px-2 py-1 rounded">
                ID: {rojosoftConfig.idTablaWS}
              </span>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  testSqlVistas();
                }}
                className="text-[9px] font-bold text-slate-400 hover:text-emerald-500 uppercase flex items-center gap-1 transition-colors group"
                title="Probar conexión de Vistas Cliente/Artículo con este CUIT"
              >
                <Database className="w-3 h-3 group-hover:scale-110" /> PROBAR VISTAS
              </button>
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  setActiveTab('sql');
                  setShowTechnicalDetails(true);
                }}
                className="text-[9px] font-bold text-slate-400 hover:text-slate-600 uppercase flex items-center gap-1 transition-colors group"
              >
                <HelpCircle className="w-3 h-3 group-hover:scale-110" /> Ayuda
              </button>
            </div>
          </div>
          
          <AnimatePresence>
            {expandedSections.maestro && (
              <motion.div 
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="p-6 space-y-6">
                  {/* LLAVE DE INTEGRACIÓN */}
                  <div className="bg-red-600/5 dark:bg-red-600/10 p-4 rounded-xl border border-red-200/50 dark:border-red-900/30">
                    <div className="flex flex-col md:flex-row gap-6">
                      <div className="flex-1 space-y-1">
                        <label className="text-[10px] text-red-600 dark:text-red-400 uppercase font-black tracking-widest flex items-center gap-1.5 mb-1">
                          <ShoppingBag className="w-3 h-3" /> Llave de Integración (OC / Remito)
                        </label>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input 
                            type="text" 
                            value={rojosoftConfig.ordenCompra}
                            onChange={(e) => handleConfigChange('ordenCompra', e.target.value)}
                            placeholder="Ingrese número de Orden de Compra o Remito..."
                            className="flex-1 bg-white dark:bg-slate-900 border border-red-400/30 dark:border-red-900/50 rounded-lg px-3 py-2 text-sm font-mono font-bold text-slate-800 dark:text-white outline-none focus:ring-2 ring-red-500/20 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-600"
                          />
                          <button 
                            onClick={simulateSqlQuery}
                            disabled={!rojosoftConfig.ordenCompra || isQuerying}
                            className="px-4 py-2 sm:py-0 bg-red-600 hover:bg-red-700 disabled:bg-slate-300 dark:disabled:bg-slate-800 text-white rounded-lg text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 whitespace-nowrap"
                          >
                            {isQuerying ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                            Consultar
                          </button>
                        </div>
                        <button 
                          onClick={openMatchModal}
                          className="w-full mt-2 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-black uppercase tracking-widest transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-2"
                        >
                          <Zap className="w-3.5 h-3.5 fill-current" /> Vincular OC Automáticamente
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-4 w-full md:w-[35%]">
                        <div className="space-y-1">
                          <label className="text-[9px] text-slate-400 uppercase font-bold tracking-tight">FacturaAfe</label>
                          <input 
                            type="text" 
                            value={rojosoftConfig.facturaAfe}
                            onChange={(e) => handleConfigChange('facturaAfe', e.target.value)}
                            placeholder="IDTabla"
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold text-blue-600 dark:text-blue-400"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[9px] text-slate-400 uppercase font-bold tracking-tight">CuerpoAfe</label>
                          <input 
                            type="text" 
                            value={rojosoftConfig.facturaCuerpoAfe}
                            onChange={(e) => handleConfigChange('facturaCuerpoAfe', e.target.value)}
                            placeholder="IDCuerpo"
                            className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-bold text-blue-600 dark:text-blue-400"
                          />
                        </div>
                      </div>
                    </div>

                    {/* SQL RESULTS CONSOLE */}
                    <AnimatePresence>
                      {queryResults && (
                        <motion.div 
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: 'auto', opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          className="mt-4 border border-blue-200 dark:border-blue-900/50 rounded-xl overflow-hidden shadow-inner bg-slate-50 dark:bg-slate-950"
                        >
                          <div className="px-4 py-2 bg-red-600/10 border-b border-red-200 dark:border-red-900/30 flex items-center justify-between">
                            <span className="text-[9px] font-black text-red-600 dark:text-red-400 uppercase tracking-widest">Resultados Vista app_bi (Mock)</span>
                            <span className="text-[8px] text-slate-400 font-bold uppercase italic">Vencimiento Aprox: 40min</span>
                          </div>
                          <div className="overflow-x-auto custom-scrollbar">
                            <table className="w-full text-left text-[10px] min-w-[600px]">
                              <thead>
                                <tr className="border-b border-red-100 dark:border-red-900/20 text-slate-400 uppercase font-bold">
                                  <th className="px-4 py-2">IDTabla</th>
                                  <th className="px-4 py-2">IDPropio</th>
                                  <th className="px-4 py-2">Cuerpo</th>
                                  <th className="px-4 py-2">Articulo</th>
                                  <th className="px-4 py-2">Descripcion</th>
                                  <th className="px-4 py-2 text-right">Cant.</th>
                                  <th className="px-4 py-2 text-center">Acción</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-red-50 dark:divide-red-900/10">
                                {queryResults.map((row, idx) => (
                                  <tr key={idx} className="hover:bg-red-50/50 dark:hover:bg-red-900/10 transition-colors">
                                    <td className="px-4 py-2 font-mono text-red-600">{row.IDTabla}</td>
                                    <td className="px-4 py-2 font-mono text-slate-400">---</td>
                                    <td className="px-4 py-2 font-mono">{row.IDTablaCuerpo}</td>
                                    <td className="px-4 py-2 font-mono font-bold text-slate-700 dark:text-slate-300">{row.CodigoArticulo}</td>
                                    <td className="px-4 py-2 truncate max-w-[150px]">{row.Descripcion}</td>
                                    <td className="px-4 py-2 text-right font-mono">{row.Cantidad}</td>
                                    <td className="px-4 py-2 text-center">
                                      <button 
                                        onClick={() => handleSelectSqlRow(row)}
                                        className="px-2 py-1 bg-emerald-500 hover:bg-emerald-600 text-white rounded text-[8px] font-black uppercase tracking-tighter shadow-sm transition-all"
                                      >
                                        Vincular
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <div className="space-y-1">
                      <label className="text-[9px] text-slate-400 uppercase font-bold tracking-tight">Planta</label>
                      <select 
                        value={rojosoftConfig.planta}
                        onChange={(e) => handleConfigChange('planta', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-500 transition-all cursor-pointer"
                      >
                        <option value="PB">PB</option>
                        <option value="SL">SL</option>
                        <option value="BA">BA</option>
                      </select>
                    </div>
                    
                    <div className="space-y-1">
                      <label className="text-[9px] text-slate-400 uppercase font-bold tracking-tight">Cliente</label>
                      <input 
                        type="text" 
                        value={rojosoftConfig.cliente}
                        onChange={(e) => handleConfigChange('cliente', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono font-medium text-slate-700 dark:text-slate-200 outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] text-slate-400 uppercase font-bold tracking-tight">Comprobante</label>
                      <input 
                        type="text" 
                        value={rojosoftConfig.comprobante}
                        onChange={(e) => handleConfigChange('comprobante', e.target.value)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] text-slate-400 uppercase font-bold tracking-tight">Tipo CAI</label>
                      <input 
                        type="number" 
                        value={rojosoftConfig.tipoComprobanteCAI}
                        onChange={(e) => handleConfigChange('tipoComprobanteCAI', parseInt(e.target.value) || 1)}
                        className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-500"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-[9px] text-slate-400 uppercase font-bold tracking-tight">Moneda / CP</label>
                      <div className="flex gap-2">
                        <input 
                          type="text" 
                          value={rojosoftConfig.moneda}
                          onChange={(e) => handleConfigChange('moneda', e.target.value)}
                          className="w-16 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-500"
                        />
                        <input 
                          type="text" 
                          value={rojosoftConfig.condicionPago}
                          placeholder="CP"
                          onChange={(e) => handleConfigChange('condicionPago', e.target.value)}
                          className="flex-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-6 border-t border-slate-200 dark:border-slate-800">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <div className="space-y-4">
                        <h4 className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Centro de Costo 1</h4>
                        <div className="flex gap-4">
                          <div className="flex-1 space-y-1">
                            <label className="text-[9px] text-slate-400">Código</label>
                            <input 
                              type="text" 
                              value={rojosoftConfig.centroCosto1}
                              onChange={(e) => handleConfigChange('centroCosto1', e.target.value)}
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono text-slate-700 dark:text-slate-300"
                            />
                          </div>
                          <div className="w-20 space-y-1">
                            <label className="text-[9px] text-slate-400">%</label>
                            <input 
                              type="number" 
                              value={rojosoftConfig.porcentaje1}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0;
                                handleConfigChange('porcentaje1', val);
                                handleConfigChange('porcentaje2', 100 - val);
                              }}
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs text-center font-bold text-red-600 dark:text-red-400"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="space-y-4">
                        <h4 className="text-[9px] font-bold text-slate-500 uppercase tracking-wider">Centro de Costo 2</h4>
                        <div className="flex gap-4">
                          <div className="flex-1 space-y-1">
                            <label className="text-[9px] text-slate-400">Código</label>
                            <input 
                              type="text" 
                              value={rojosoftConfig.centroCosto2}
                              onChange={(e) => handleConfigChange('centroCosto2', e.target.value)}
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs font-mono text-slate-700 dark:text-slate-300"
                            />
                          </div>
                          <div className="w-20 space-y-1">
                            <label className="text-[9px] text-slate-400">%</label>
                            <input 
                              type="number" 
                              value={rojosoftConfig.porcentaje2}
                              onChange={(e) => {
                                const val = parseInt(e.target.value) || 0;
                                handleConfigChange('porcentaje2', val);
                                handleConfigChange('porcentaje1', 100 - val);
                              }}
                              className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded px-2 py-1.5 text-xs text-center font-bold text-red-600 dark:text-red-400"
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                    {rojosoftConfig.porcentaje1 + rojosoftConfig.porcentaje2 !== 100 && (
                      <p className="text-[9px] text-rose-500 mt-2 font-bold uppercase tracking-widest text-center animate-pulse">
                        Error: La sumatoria de porcentajes debe ser 100%
                      </p>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Detailed Items Table */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-sm transition-colors duration-200">
          <div className="bg-slate-50 dark:bg-slate-950/50 px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between cursor-pointer" onClick={() => toggleSection('detalle')}>
            <div className="flex items-center gap-2">
              {expandedSections.detalle ? <ChevronUp className="w-3 h-3 text-slate-400" /> : <ChevronDown className="w-3 h-3 text-slate-400" />}
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest leading-loose">Detalle de Ítems</span>
            </div>
          </div>
          <AnimatePresence>
            {expandedSections.detalle && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="overflow-hidden"
              >
                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left border-collapse min-w-[600px]">
                    <thead className="bg-slate-50/30 dark:bg-slate-900/50 text-[10px] font-bold text-slate-400 uppercase border-b border-slate-100 dark:border-slate-800">
                      <tr>
                        {rojosoftConfig.flow === 'B' && <th className="px-5 py-3 font-bold tracking-wider">Código</th>}
                        <th className="px-5 py-3 font-bold tracking-wider">Descripción</th>
                        <th className="px-5 py-3 text-right font-bold tracking-wider">Cant.</th>
                        <th className="px-5 py-3 text-right font-bold tracking-wider">Precio</th>
                        <th className="px-5 py-3 text-right font-bold tracking-wider">IVA</th>
                        <th className="px-5 py-3 text-right font-bold tracking-wider">Total</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs text-slate-700 dark:text-slate-300 transition-all duration-300">
                      {localData.detalle?.map((item: any, idx: number) => (
                        <tr key={idx} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/50 transition-colors border-b border-slate-50 dark:border-slate-800/50">
                            <td className="px-5 py-3 font-mono text-blue-500">
                              <div className="flex flex-col gap-1">
                                {isEditing ? (
                                  <input 
                                 type="text"
                                 value={item.codigo_articulo || ''}
                                 placeholder="ART-000"
                                 onChange={(e) => {
                                   const newDetalle = [...localData.detalle];
                                   newDetalle[idx].codigo_articulo = e.target.value;
                                   setLocalData({...localData, detalle: newDetalle});
                                 }}
                                 className="w-20 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-400 outline-none px-1"
                               />
                             ) : (
                               item.codigo_articulo || '---'
                             )}
                             {!item.codigo_articulo && (
                               <span className="text-[8px] font-black text-amber-500 flex items-center gap-1 animate-pulse">
                                 <Database className="w-2 h-2" /> REQUERIDO
                               </span>
                             )}
                           </div>
                         </td>
                       <td className="px-5 py-3 font-medium truncate max-w-[150px]" title={item.descripcion}>
                         {isEditing ? (
                           <input 
                              type="text"
                              value={item.descripcion}
                              onChange={(e) => {
                                const newDetalle = [...localData.detalle];
                                newDetalle[idx].descripcion = e.target.value;
                                setLocalData({...localData, detalle: newDetalle});
                              }}
                              className="w-full bg-blue-50 dark:bg-blue-900/20 border-b border-blue-400 outline-none px-1"
                           />
                         ) : (
                           item.descripcion
                         )}
                       </td>
                       <td className="px-5 py-3 text-right font-mono">
                         {isEditing ? (
                           <input 
                              type="number"
                              value={item.cantidad}
                              onChange={(e) => {
                                const newDetalle = [...localData.detalle];
                                newDetalle[idx].cantidad = parseFloat(e.target.value) || 0;
                                newDetalle[idx].total = newDetalle[idx].cantidad * newDetalle[idx].precio;
                                
                                let neto_gravado = 0;
                                let iva_21 = 0;
                                let iva_105 = 0;
                                newDetalle.forEach(d => {
                                  neto_gravado += d.total;
                                  if (d.alicuota_iva === 10.5) {
                                    iva_105 += d.total * 0.105;
                                  } else {
                                    iva_21 += d.total * 0.21;
                                  }
                                });
                                const percepciones = localData.totales?.percepciones || 0;
                                const newTotales = { ...localData.totales, neto_gravado, iva_105, iva_21, total: neto_gravado + iva_105 + iva_21 + percepciones };

                                setLocalData({...localData, detalle: newDetalle, totales: newTotales});
                              }}
                              className="w-12 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-400 outline-none text-right px-1"
                           />
                         ) : (
                           item.cantidad?.toFixed(2)
                         )}
                       </td>
                       <td className="px-5 py-3 text-right font-mono">
                         {isEditing ? (
                           <input 
                              type="number"
                              value={item.precio}
                              onChange={(e) => {
                                const newDetalle = [...localData.detalle];
                                newDetalle[idx].precio = parseFloat(e.target.value) || 0;
                                newDetalle[idx].total = newDetalle[idx].cantidad * newDetalle[idx].precio;
                                
                                let neto_gravado = 0;
                                let iva_21 = 0;
                                let iva_105 = 0;
                                newDetalle.forEach(d => {
                                  neto_gravado += d.total;
                                  if (d.alicuota_iva === 10.5) {
                                    iva_105 += d.total * 0.105;
                                  } else {
                                    iva_21 += d.total * 0.21;
                                  }
                                });
                                const percepciones = localData.totales?.percepciones || 0;
                                const newTotales = { ...localData.totales, neto_gravado, iva_105, iva_21, total: neto_gravado + iva_105 + iva_21 + percepciones };

                                setLocalData({...localData, detalle: newDetalle, totales: newTotales});
                              }}
                              className="w-16 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-400 outline-none text-right px-1"
                           />
                         ) : (
                           formatCurrency(item.precio, localData.cabecera.moneda)
                         )}
                       </td>
                       <td className="px-5 py-3 text-right font-mono">
                           {isEditing ? (
                             <select
                               value={item.alicuota_iva || 21}
                               onChange={(e) => {
                                 const newDetalle = [...localData.detalle];
                                 newDetalle[idx].alicuota_iva = parseFloat(e.target.value);
                                 
                                 let neto_gravado = 0;
                                 let iva_21 = 0;
                                 let iva_105 = 0;
                                 newDetalle.forEach(d => {
                                   neto_gravado += d.total;
                                   if (d.alicuota_iva === 10.5) {
                                     iva_105 += d.total * 0.105;
                                   } else {
                                     iva_21 += d.total * 0.21;
                                   }
                                 });
                                 const percepciones = localData.totales?.percepciones || 0;
                                 const newTotales = { ...localData.totales, neto_gravado, iva_105, iva_21, total: neto_gravado + iva_105 + iva_21 + percepciones };
  
                                 setLocalData({...localData, detalle: newDetalle, totales: newTotales});
                               }}
                               className="w-16 bg-blue-50 dark:bg-blue-900/20 border-b border-blue-400 outline-none text-right px-1"
                             >
                               <option value="21">21%</option>
                               <option value="10.5">10.5%</option>
                             </select>
                           ) : (
                             `${item.alicuota_iva || 21}%`
                           )}
                       </td>
                       <td className="px-5 py-3 text-right font-bold text-slate-900 dark:text-white font-mono tracking-tighter">
                         {formatCurrency(item.total, localData.cabecera.moneda)}
                       </td>
                     </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>

        {/* Totals & Export Actions Container */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-12">
          <section className="bg-slate-900 border-slate-800 dark:bg-slate-950 dark:border-slate-800 border text-white rounded-xl overflow-hidden shadow-xl transition-colors duration-200 flex flex-col">
            <div className="bg-slate-800/50 px-5 py-3 border-b border-slate-800 flex justify-between items-center cursor-pointer" onClick={() => toggleSection('totales')}>
              <div className="flex items-center gap-2">
                {expandedSections.totales ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
                <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Resumen de Comprobante</div>
              </div>
            </div>
            
            <AnimatePresence>
              {expandedSections.totales && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="overflow-hidden"
                >
                  <div className="p-5 space-y-6">
                    <div className="flex gap-2 p-1 bg-slate-800 rounded-lg">
                      <button 
                        onClick={() => handleConfigChange('flow', 'A')}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-[10px] font-bold uppercase transition-all",
                          rojosoftConfig.flow === 'A' ? "bg-blue-600 text-white shadow-lg" : "text-slate-500 hover:text-slate-300"
                        )}
                      >
                        <Briefcase className="w-3 h-3" /> Servicios
                      </button>
                      <button 
                        onClick={() => handleConfigChange('flow', 'B')}
                        className={cn(
                          "flex-1 flex items-center justify-center gap-2 py-2 rounded-md text-[10px] font-bold uppercase transition-all",
                          rojosoftConfig.flow === 'B' ? "bg-indigo-600 text-white shadow-lg" : "text-slate-500 hover:text-slate-300"
                        )}
                      >
                        <ShoppingBag className="w-3 h-3" /> Compras
                      </button>
                    </div>

                    <div className="space-y-4">
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-4">Cálculo de Totales</div>
                      <div className="space-y-3">
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400 font-medium">Gravado</span>
                          <span className="font-mono tracking-wider text-slate-200">{formatCurrency(localData.totales.neto_gravado, localData.cabecera.moneda)}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400 font-medium">IVA Total</span>
                          <span className="font-mono tracking-wider text-slate-200">{formatCurrency((localData.totales.iva_21 || 0) + (localData.totales.iva_105 || 0), localData.cabecera.moneda)}</span>
                        </div>
                        <div className="flex justify-between items-center text-xs">
                          <span className="text-slate-400 font-medium">Percepciones</span>
                          <span className="font-mono tracking-wider text-amber-500">{formatCurrency(localData.totales.percepciones || 0, localData.cabecera.moneda)}</span>
                        </div>
                        
                        {rojosoftConfig.moneda === 'DO' && (
                          <div className="pt-3 mt-3 border-t border-slate-800 space-y-2">
                            <label className="text-[10px] text-red-400 uppercase font-black tracking-tight">Valor de Cotización (U$S)</label>
                            <input 
                              type="number"
                              value={rojosoftConfig.cotizacion}
                              onChange={(e) => handleConfigChange('cotizacion', parseFloat(e.target.value))}
                              className="w-full bg-slate-800 border border-slate-700 rounded px-2 py-1.5 text-xs font-mono font-bold text-white outline-none focus:border-red-500"
                              placeholder="Ingrese cotización..."
                            />
                          </div>
                        )}

                        <div className="pt-4 mt-4 border-t border-slate-800">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest block mb-1">Neto Final</span>
                          <span className="text-2xl font-bold text-red-400 font-mono tracking-tighter">
                            {formatCurrency(localData.totales.total, localData.cabecera.moneda)}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </section>

          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 shadow-sm flex flex-col justify-between transition-colors duration-200">
            <div>
              <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-3">Integración Rojosoft</div>
              <p className="text-[10px] text-slate-400 leading-relaxed font-medium">
                Los datos se mapearán automáticamente al esquema SOAP Cuenta Corriente externo. Use la Ayuda SQL para validar códigos en <span className="text-blue-500">app_bi</span>.
              </p>
            </div>
            
            <div className="pt-4 mt-4">
              <AnimatePresence>
                {integrationStatus && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }} 
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={cn(
                      "p-3 rounded-lg flex flex-col gap-3 text-[10px] uppercase tracking-widest mb-4",
                      integrationStatus.success ? "bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-100 dark:border-emerald-500/20" : "bg-rose-50 dark:bg-rose-500/10 border border-rose-100 dark:border-rose-500/20"
                    )}
                  >
                    <div className={cn("flex gap-3 font-bold", integrationStatus.success ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400")}>
                      {integrationStatus.success ? <Check className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                      <div>
                        <p>{integrationStatus.success ? 'Proceso Exitoso' : 'Fallo en Integración'}</p>
                        <p className="text-[9px] mt-1 opacity-70 normal-case font-medium">{integrationStatus.message || integrationStatus.fault}</p>
                      </div>
                    </div>
                    {integrationStatus.details && (
                      <div className={cn(
                        "mt-2 w-full overflow-hidden rounded border",
                        integrationStatus.success 
                          ? "border-emerald-200 dark:border-emerald-500/30 bg-emerald-100/50 dark:bg-emerald-900/20"
                          : "border-rose-200 dark:border-rose-500/30 bg-rose-100/50 dark:bg-rose-900/20"
                      )}>
                        <div className={cn(
                          "px-2 py-1 text-[8px] font-bold flex justify-between items-center",
                          integrationStatus.success
                            ? "bg-emerald-200 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-300"
                            : "bg-rose-200 dark:bg-rose-900/50 text-rose-800 dark:text-rose-300"
                        )}>
                          <span>RESPUESTA RAW</span>
                        </div>
                        <pre className={cn(
                          "p-2 text-[9px] font-mono overflow-auto max-h-48 normal-case whitespace-pre-wrap",
                          integrationStatus.success
                            ? "text-emerald-900 dark:text-emerald-200"
                            : "text-rose-900 dark:text-rose-200"
                        )}>
                          {integrationStatus.details}
                        </pre>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              <button 
                onClick={handleInsert}
                disabled={isEditing || isInserting || rojosoftConfig.porcentaje1 + rojosoftConfig.porcentaje2 !== 100} 
                className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold transition-all shadow-lg active:scale-[0.98] tracking-widest uppercase mb-2 disabled:bg-slate-300 disabled:dark:bg-slate-800 disabled:cursor-not-allowed group"
              >
                {isInserting ? 'PROCESANDO...' : 'INSERTAR COMPROBANTES'}
                {isInserting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Zap className="w-4 h-4 fill-white group-hover:scale-110 transition-transform" />}
              </button>
            </div>
          </section>
        </div>

        {/* Technical Details Toggle */}
        <div className="flex justify-center my-4">
          <button 
            onClick={() => setShowTechnicalDetails(!showTechnicalDetails)}
            className="flex items-center gap-2 px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-full text-xs font-bold uppercase tracking-widest transition-all shadow-sm"
          >
            {showTechnicalDetails ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {showTechnicalDetails ? 'Ocultar Detalles Técnicos' : 'Ver Detalles Técnicos'}
          </button>
        </div>

        {/* Code Viewer (JSON/XML/SQL) - Now inside AnimatePresence based on showTechnicalDetails */}
        <AnimatePresence>
          {showTechnicalDetails && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="bg-white dark:bg-slate-950 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm dark:shadow-none transition-colors mb-10">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50 transition-colors">
                  <div className="flex gap-4">
                    <button
                      onClick={() => setActiveTab('patterns')}
                      className={cn(
                        "text-[10px] font-bold tracking-widest transition-all uppercase",
                        activeTab === 'patterns' ? "text-indigo-600 dark:text-indigo-400" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                      )}
                    >
                      PATRONES
                    </button>
                    <button
                      onClick={() => setActiveTab('xml')}
                      className={cn(
                        "text-[10px] font-bold tracking-widest transition-all uppercase",
                        activeTab === 'xml' ? "text-red-600 dark:text-red-400" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                      )}
                    >
                      SOAP ROJOSOFT
                    </button>
                    <button
                      onClick={() => setActiveTab('sql')}
                      className={cn(
                        "text-[10px] font-bold tracking-widest transition-all uppercase",
                        activeTab === 'sql' ? "text-amber-600 dark:text-amber-400" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                      )}
                    >
                      AYUDA SQL
                    </button>
                    <button
                      onClick={() => setActiveTab('json')}
                      className={cn(
                        "text-[10px] font-bold tracking-widest transition-all uppercase",
                        activeTab === 'json' ? "text-emerald-600 dark:text-emerald-400" : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300"
                      )}
                    >
                      JSON RAW
                    </button>
                  </div>
                  <button
                    onClick={copyToClipboard}
                    className="text-slate-500 hover:text-slate-900 dark:hover:text-white transition-all flex items-center gap-2"
                  >
                    <span className="text-[10px] font-bold tracking-widest uppercase">{copied ? 'Copiado' : 'Copiar'}</span>
                    {copied ? <Check className="w-3 h-3 text-emerald-500 dark:text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
                <div className="p-4 font-mono text-[11px] leading-relaxed max-h-[350px] overflow-auto custom-scrollbar text-slate-700 dark:text-slate-400">
                  {activeTab === 'xml' ? (
                    <pre className="whitespace-pre-wrap">
                      <code className="text-red-700 dark:text-red-400/80">{xmlOutput}</code>
                    </pre>
                  ) : activeTab === 'json' ? (
                    <pre className="text-emerald-700 dark:text-emerald-400/90 whitespace-pre-wrap">
                      <code>{JSON.stringify(localData, null, 2)}</code>
                    </pre>
                  ) : activeTab === 'sql' ? (
                    <pre className="text-amber-700 dark:text-amber-400/90 whitespace-pre-wrap">
                      <code>{sqlHelperText}</code>
                    </pre>
                  ) : (
                    <div className="space-y-4 font-sans">
                      <div className="flex items-center gap-3 text-indigo-400 mb-6">
                        <BrainCircuit className="w-5 h-5" />
                        <div>
                          <p className="text-[10px] font-black uppercase tracking-widest leading-none">Inteligencia Adaptativa VIGIA</p>
                          <p className="text-[9px] font-medium opacity-60 normal-case mt-1">Registros de comportamiento y sugerencias aprendidas.</p>
                        </div>
                      </div>
                      <div className="space-y-2">
                        {patternService.getLog().length === 0 ? (
                          <p className="text-center py-10 opacity-30 italic">No hay patrones registrados todavía.</p>
                        ) : (
                          patternService.getLog().map((p, i) => (
                            <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-white/5 group border border-slate-200 dark:border-slate-800">
                              <div className="flex items-center gap-4">
                                <HistoryIcon className="w-4 h-4 opacity-40 text-slate-500 dark:text-slate-400" />
                                <div>
                                  <p className="text-[10px] font-black text-slate-800 dark:text-white uppercase">{p.provider}</p>
                                  <p className="text-[9px] text-slate-500 dark:text-slate-400 font-medium">CC: {p.centroCosto} ({p.distribucion.cc1}/{p.distribucion.cc2})</p>
                                </div>
                              </div>
                              <button 
                                onClick={() => {
                                  setRojosoftConfig(prev => ({
                                    ...prev,
                                    centroCosto1: p.centroCosto,
                                    cliente: p.cliente,
                                    porcentaje1: p.distribucion.cc1,
                                    porcentaje2: p.distribucion.cc2
                                  }));
                                }}
                                className="text-[9px] font-black text-indigo-500 dark:text-indigo-400 opacity-0 group-hover:opacity-100 transition-opacity bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1 rounded"
                              >
                                USAR
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Match Modal */}
      <AnimatePresence>
        {isMatchModalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: 10 }}
              className="bg-white dark:bg-slate-900 max-w-5xl w-full h-[80vh] flex flex-col rounded-3xl shadow-2xl overflow-hidden border border-red-500/20"
            >
              <div className="p-6 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex justify-between items-center">
                <div>
                  <h3 className="text-xl font-black text-slate-800 dark:text-white uppercase flex items-center gap-2">
                    <Zap className="w-5 h-5 text-red-500" /> Vinculación de Orden de Compra
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    Buscando en Rojosoft: CUIT <span className="font-mono text-slate-700 dark:text-slate-300 font-bold">{localData.cabecera?.cuit_emisor}</span>
                  </p>
                </div>
                <button 
                  onClick={() => setIsMatchModalOpen(false)}
                  className="px-4 py-2 bg-slate-200 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 rounded-xl text-xs font-bold transition-all text-slate-700 dark:text-slate-300"
                >
                  CERRAR
                </button>
              </div>
              
              <div className="flex-1 overflow-auto p-6 bg-slate-100 dark:bg-slate-900 custom-scrollbar">
                {isMatching ? (
                  <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-500">
                    <Loader2 className="w-10 h-10 animate-spin text-red-500" />
                    <p className="text-sm font-bold animate-pulse uppercase tracking-widest">Ejecutando consultas SQL...</p>
                  </div>
                ) : matchData ? (
                  <div className="space-y-6">
                    <div className="bg-white dark:bg-slate-950 p-4 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-800 flex items-center gap-4">
                      <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
                        <Briefcase className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Cliente Identificado</p>
                        <p className="text-lg font-black text-slate-800 dark:text-white">{matchData.cliente?.RazonSocial || matchData.cliente?.Nombre || "Nombre Desconocido"}</p>
                      </div>
                      <div className="ml-auto text-right">
                        <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Cuenta ERP</p>
                        <p className="text-lg font-mono font-black text-blue-600 dark:text-blue-400">{matchData.cliente?.Cuenta || "---"}</p>
                      </div>
                    </div>
                    
                    <div>
                      <h4 className="text-sm font-black text-slate-700 dark:text-slate-300 uppercase tracking-widest mb-4">
                        Órdenes de Compra Pendientes ({matchData.ordenes?.length || 0})
                      </h4>
                      {matchData.ordenes?.length === 0 ? (
                        <div className="bg-white dark:bg-slate-950 p-8 rounded-2xl border border-slate-200 dark:border-slate-800 flex flex-col items-center text-center">
                          <Check className="w-10 h-10 text-emerald-500 mb-2" />
                          <p className="text-sm font-bold text-slate-600 dark:text-slate-400">No hay órdenes pendientes para este cliente.</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {matchData.ordenes.map((oc, i) => (
                            <div key={i} className="bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden shadow-sm">
                              <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-900/50">
                                <div className="flex items-center gap-3">
                                  <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
                                  <h5 className="font-mono font-black text-sm text-slate-800 dark:text-slate-200">
                                    OC: {oc.NumeroComprobante || oc.IdTabla || oc.FacturaID || oc.Id}
                                  </h5>
                                  <span className="text-[10px] font-bold text-slate-400 uppercase">
                                    Total: {formatCurrency(oc.Total || oc.ImporteTotal || oc.ImporteGravado || 0, localData.cabecera?.moneda)}
                                  </span>
                                </div>
                                <button 
                                  onClick={() => selectOcForMatch(oc)}
                                  className="px-4 py-1.5 bg-red-600 hover:bg-red-700 text-white text-[10px] font-black uppercase tracking-widest rounded-lg transition-all shadow-md active:scale-95 flex items-center gap-2"
                                >
                                  Vincular Completa
                                </button>
                              </div>
                              {oc.cuerpos && oc.cuerpos.length > 0 && (
                                <div className="p-0">
                                  <table className="w-full text-left text-xs">
                                    <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800">
                                      <tr>
                                        <th className="px-4 py-2 font-bold text-slate-400 tracking-wider">Afecta (Ítem)</th>
                                        <th className="px-4 py-2 font-bold text-slate-400 tracking-wider text-right">Cant.</th>
                                        <th className="px-4 py-2 font-bold text-slate-400 tracking-wider text-right">Precio</th>
                                        <th className="px-4 py-2 font-bold text-slate-400 tracking-wider text-right">Neto/Gravado</th>
                                        <th className="px-4 py-2 font-bold text-slate-400 text-center">Acción</th>
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/50">
                                      {oc.cuerpos.map((cuerpo: any, j: number) => {
                                        // Match estimation
                                        const canti = localData.detalle?.[0]?.cantidad;
                                        const precio = localData.detalle?.[0]?.precio;
                                        const isPerfectMatch = parseFloat(cuerpo.Cantidad) === canti || parseFloat(cuerpo.Precio) === precio;
                                        
                                        return (
                                          <tr key={j} className={cn("hover:bg-slate-50 dark:hover:bg-slate-800/30", isPerfectMatch && "bg-emerald-50 dark:bg-emerald-900/10")}>
                                            <td className="px-4 py-2 font-mono text-slate-700 dark:text-slate-300">
                                              {cuerpo.IdCuerpo || cuerpo.IDCuerpo || cuerpo.Id || j}
                                            </td>
                                            <td className={cn("px-4 py-2 text-right font-mono", isPerfectMatch ? "text-emerald-600 font-bold" : "text-slate-600")}>
                                              {cuerpo.Cantidad}
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono text-slate-600 dark:text-slate-400 border-r border-slate-100 dark:border-slate-800/50">
                                              {cuerpo.Precio}
                                            </td>
                                            <td className="px-4 py-2 text-right font-mono text-amber-600 dark:text-amber-400 font-bold">
                                              {cuerpo.ImporteGravado || cuerpo.ImporteNoGravado || cuerpo.Total || '---'}
                                            </td>
                                            <td className="px-4 py-2 text-center">
                                              <button 
                                                onClick={() => selectOcForMatch(oc, cuerpo)}
                                                className={cn("px-2 py-1 text-[9px] font-black uppercase tracking-widest rounded transition-all", isPerfectMatch ? "bg-emerald-500 hover:bg-emerald-600 text-white" : "bg-slate-200 dark:bg-slate-800 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white")}
                                              >
                                                Unir Item
                                              </button>
                                            </td>
                                          </tr>
                                        );
                                      })}
                                    </tbody>
                                  </table>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center gap-4 text-slate-400">
                    <AlertCircle className="w-10 h-10" />
                    <p className="text-sm font-bold uppercase tracking-widest">No se obtuvieron datos</p>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Success Modal */}
      <AnimatePresence>
        {integrationStatus?.success && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-md"
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={{ type: "spring", bounce: 0.5, duration: 0.6 }}
              className="bg-white dark:bg-slate-900 max-w-xl w-full rounded-3xl shadow-2xl overflow-hidden border border-emerald-500/20"
            >
              <div className="p-8 md:p-12 text-center flex flex-col items-center relative overflow-hidden">
                {/* Background glow */}
                <div className="absolute inset-0 bg-emerald-500/10 dark:bg-emerald-500/5 pointer-events-none" />
                
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.2, type: "spring", bounce: 0.6 }}
                  className="w-24 h-24 bg-emerald-100 dark:bg-emerald-500/20 rounded-full flex items-center justify-center mb-8 relative z-10"
                >
                  <Check className="w-12 h-12 text-emerald-600 dark:text-emerald-400" />
                  <motion.div 
                    className="absolute inset-0 border-4 border-emerald-500 rounded-full"
                    initial={{ scale: 1, opacity: 1 }}
                    animate={{ scale: 1.5, opacity: 0 }}
                    transition={{ duration: 1, repeat: Infinity }}
                  />
                </motion.div>
                
                <h2 className="text-3xl md:text-4xl font-black tracking-tighter text-slate-900 dark:text-white mb-4 relative z-10">
                  ¡Factura Insertada!
                </h2>
                
                <p className="text-slate-600 dark:text-slate-400 text-lg mb-8 relative z-10 leading-relaxed font-light">
                  {integrationStatus.message || 'El comprobante ha sido procesado e integrado exitosamente hacia Rojosoft.'}
                </p>

                <div className="w-full flex gap-4 relative z-10">
                  <button
                    onClick={() => {
                        setIntegrationStatus(null);
                        onUpdateData && onUpdateData(null); // Optional: close the view and go back to uploader
                    }}
                    className="flex-1 py-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold uppercase tracking-widest text-sm transition-all shadow-lg hover:shadow-emerald-600/30 active:scale-95"
                  >
                    Procesar Otro
                  </button>
                  <button
                    onClick={() => setIntegrationStatus(null)}
                    className="flex-1 py-4 bg-slate-100 dark:bg-white/5 hover:bg-slate-200 dark:hover:bg-white/10 text-slate-700 dark:text-white rounded-xl font-bold uppercase tracking-widest text-sm transition-all active:scale-95"
                  >
                    Ver Detalles
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}