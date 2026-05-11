import { useCallback, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, Loader2, AlertCircle, Camera, CheckCircle2, XCircle, Clock } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { cn } from '@/src/lib/utils';

interface UploadSectionProps {
  onFilesSelected: (files: File[]) => Promise<void>;
  isProcessing: boolean;
  setIsProcessing: (val: boolean) => void;
  batchItems: { name: string; status: 'queued' | 'processing' | 'done' | 'error'; data?: any; error?: string }[];
}

export function UploadSection({ onFilesSelected, isProcessing, setIsProcessing, batchItems }: UploadSectionProps) {
  const [error, setError] = useState<string | null>(null);

  const onDrop = useCallback(async (acceptedFiles: File[]) => {
    if (acceptedFiles.length === 0) return;
    setError(null);
    await onFilesSelected(acceptedFiles);
  }, [onFilesSelected]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop,
    accept: {
      'image/*': ['.png', '.jpg', '.jpeg'],
      'application/pdf': ['.pdf']
    },
    disabled: isProcessing,
    multiple: true,
    noClick: true
  } as any);

  return (
    <div className="w-full space-y-8">
      <motion.div
        {...getRootProps()}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={cn(
          "relative group overflow-hidden rounded-[2rem] border-2 border-dashed transition-all duration-500 shadow-xl",
          "flex flex-col items-center justify-center p-8 md:p-20 text-center",
          isDragActive 
            ? "border-red-600 bg-red-600/5 shadow-red-600/10 scale-[1.01]" 
            : "bg-white dark:bg-slate-900 border-slate-200 dark:border-white/10 hover:border-red-500/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 shadow-slate-200/40 dark:shadow-none",
          isProcessing && "pointer-events-none opacity-80"
        )}
      >
        <div className="absolute inset-0 cursor-pointer pointer-events-auto" onClick={open} />
        <input {...getInputProps()} />
        
        <div className="relative mb-8 cursor-pointer pointer-events-none">
          <div className={cn(
            "w-24 h-24 rounded-3xl flex items-center justify-center transition-all duration-700 shadow-2xl",
            isDragActive 
              ? "bg-red-600 text-white scale-110 shadow-red-600/40 rotate-6" 
              : "bg-slate-100 dark:bg-white/5 text-slate-400 dark:text-slate-500 group-hover:scale-110 group-hover:bg-red-50 dark:group-hover:bg-red-600/10 group-hover:text-red-600 dark:group-hover:text-red-400 group-hover:-rotate-3"
          )}>
            {isProcessing ? (
              <Loader2 className="w-10 h-10 animate-spin" />
            ) : (
              <Upload className="w-10 h-10" />
            )}
          </div>
        </div>

        <div className="space-y-3 cursor-pointer relative z-10 w-full mb-10 pointer-events-none">
          <h3 className="text-2xl md:text-3xl font-black text-slate-900 dark:text-white tracking-tighter uppercase italic">
            {isProcessing ? 'Procesamiento Neuronal...' : 'Captura de Lote'}
          </h3>
          <p className="text-slate-500 dark:text-slate-400 text-sm md:text-base max-w-sm font-medium mx-auto opacity-70">
            Sube múltiples archivos PDF o Imágenes. <br/> Haz clic o arrastra para iniciar la extracción.
          </p>
        </div>

        <div className="relative z-20 flex flex-wrap justify-center gap-4" onClick={(e) => e.stopPropagation()}>
          <label className="flex items-center gap-3 px-8 py-4 bg-slate-900 dark:bg-red-600 text-white rounded-2xl text-xs font-black cursor-pointer transition-all border border-transparent shadow-xl hover:shadow-red-500/20 active:scale-95 group">
            <Camera className="w-4 h-4 group-hover:scale-125 transition-transform" />
            TOMAR FOTO
            <input 
              type="file" 
              accept="image/*" 
              capture="environment" 
              multiple
              className="hidden" 
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  onFilesSelected(Array.from(e.target.files));
                }
              }} 
            />
          </label>
        </div>

        <div className="mt-12 flex flex-wrap justify-center gap-4 md:gap-8 text-[10px] font-black text-slate-400 dark:text-slate-600 tracking-[0.2em] pointer-events-none relative z-10 uppercase italic">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
            Direct OCR Engine
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            SOAP Rojosoft v3.1
          </div>
        </div>
      </motion.div>

      {/* Batch Processing List */}
      <AnimatePresence>
        {batchItems.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-white dark:bg-slate-950 rounded-[2rem] border border-slate-100 dark:border-white/5 overflow-hidden shadow-2xl"
          >
            <div className="px-8 py-5 border-b border-slate-50 dark:border-white/5 flex items-center justify-between">
              <h4 className="text-xs font-black text-slate-900 dark:text-white uppercase tracking-widest italic">Estado de Procesamiento de Lote</h4>
              <span className="text-[10px] font-black px-3 py-1 bg-red-50 dark:bg-red-600/10 text-red-600 dark:text-red-400 rounded-full border border-red-100 dark:border-red-600/20 uppercase tracking-widest">
                {batchItems.filter(i => i.status === 'done').length} / {batchItems.length} Finalizados
              </span>
            </div>
            <div className="p-4 max-h-[300px] overflow-auto custom-scrollbar">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {batchItems.map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-100 dark:border-white/5 transition-all">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center shrink-0",
                        item.status === 'done' && "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-500",
                        item.status === 'processing' && "bg-red-50 dark:bg-red-500/10 text-red-500",
                        item.status === 'queued' && "bg-slate-100 dark:bg-white/10 text-slate-400",
                        item.status === 'error' && "bg-rose-50 dark:bg-rose-500/10 text-rose-500"
                      )}>
                        {item.status === 'done' ? <CheckCircle2 className="w-5 h-5" /> : 
                         item.status === 'processing' ? <Loader2 className="w-5 h-5 animate-spin" /> : 
                         item.status === 'error' ? <XCircle className="w-5 h-5" /> : 
                         <Clock className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold text-slate-900 dark:text-white truncate uppercase tracking-tight">{item.name}</p>
                        <p className={cn("text-[10px] font-medium uppercase tracking-widest mt-0.5", item.status === 'error' ? 'text-rose-500 normal-case' : 'text-slate-400')}>
                          {item.status === 'done' ? 'Extracción Completa' : 
                           item.status === 'processing' ? 'Analizando documento...' : 
                           item.status === 'error' ? (item.error || 'Fallo en lectura') : 'En cola de espera'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="p-6 bg-rose-50 dark:bg-rose-900/10 border border-rose-100 dark:border-rose-900/20 rounded-2xl flex items-start gap-4 text-rose-600 dark:text-rose-400 shadow-xl"
          >
            <AlertCircle className="w-6 h-6 flex-shrink-0" />
            <div className="space-y-1">
              <p className="text-xs font-black uppercase tracking-widest">Error Crítico de Integración</p>
              <p className="text-sm font-medium leading-relaxed">{error}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
