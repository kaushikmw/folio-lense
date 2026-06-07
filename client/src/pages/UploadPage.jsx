import { useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, FileText, Eye, EyeOff, Loader2, X, AlertCircle, FileWarning } from 'lucide-react';
import { uploadCasPdf } from '../api';
import Toast from '../components/Toast';

export default function UploadPage() {
  const navigate  = useNavigate();
  const fileRef   = useRef(null);

  const [file,         setFile]         = useState(null);
  const [password,     setPassword]     = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [dragging,     setDragging]     = useState(false);
  const [isLoading,    setIsLoading]    = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [parseError,   setParseError]   = useState('');
  const [toast,        setToast]        = useState(null); // { message, type }

  // ── File helpers ──────────────────────────────────────────────
  const pickFile = (f) => {
    if (!f) return;
    if (f.type !== 'application/pdf' && !f.name.toLowerCase().endsWith('.pdf')) {
      setParseError('Please select a valid PDF file.');
      return;
    }
    setFile(f);
    setParseError('');
    setPasswordError('');
  };

  const handleFileInput  = (e) => pickFile(e.target.files?.[0]);
  const handleDrop       = useCallback((e) => {
    e.preventDefault();
    setDragging(false);
    pickFile(e.dataTransfer.files?.[0]);
  }, []);
  const handleDragOver   = (e) => { e.preventDefault(); setDragging(true);  };
  const handleDragLeave  = ()  => setDragging(false);

  // ── Submit ────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();
    setPasswordError('');
    setParseError('');

    if (!file) {
      setParseError('Please select a PDF file first.');
      return;
    }
    if (!password) {
      setPasswordError('Please enter the PDF password.');
      return;
    }

    setIsLoading(true);
    try {
      const res = await uploadCasPdf(file, password);
      const { holdingsCount } = res.data;
      setToast({ message: `Snapshot imported — ${holdingsCount} holding${holdingsCount !== 1 ? 's' : ''} found!`, type: 'success' });
      setTimeout(() => navigate('/snapshots'), 1800);
    } catch (err) {
      const msg = err.message || '';
      if (msg.toLowerCase().includes('password') || msg.toLowerCase().includes('incorrect')) {
        setPasswordError('Incorrect PDF password. Please try again.');
      } else if (msg.toLowerCase().includes('parse') || msg.toLowerCase().includes('format')) {
        setParseError(
          'Could not parse this PDF. Make sure it is a KFintech or CAMS Combined Account Summary.',
        );
      } else {
        setParseError(msg || 'Upload failed. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex-1 flex items-start md:items-center justify-center p-4 md:p-8 min-h-[calc(100svh-4rem)] md:min-h-0">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <div className="w-full max-w-lg animate-fade-in">
        <div className="mb-6 md:mb-8">
          <h1 className="text-2xl md:text-3xl font-extrabold text-white tracking-tight">
            Import Portfolio
          </h1>
          <p className="text-slate-400 text-sm mt-1">
            Upload your password-protected CAS PDF from CAMS or KFintech
          </p>
        </div>

        <form onSubmit={handleSubmit} className="glass p-6 md:p-8 rounded-2xl border border-white/10 space-y-6">

          {/* ── Drop Zone ── */}
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-3">
              CAS PDF File
            </label>

            {file ? (
              /* Selected file chip */
              <div className="flex items-center gap-3 p-4 bg-indigo-600/10 border border-indigo-500/30 rounded-xl">
                <div className="p-2 bg-indigo-600/20 rounded-lg flex-shrink-0">
                  <FileText className="w-5 h-5 text-indigo-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-indigo-200 truncate">{file.name}</p>
                  <p className="text-xs text-slate-400">{(file.size / 1024).toFixed(0)} KB</p>
                </div>
                <button
                  type="button"
                  onClick={() => { setFile(null); if (fileRef.current) fileRef.current.value = ''; }}
                  className="text-slate-400 hover:text-white transition-colors min-w-[32px] min-h-[32px] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              /* Drop target */
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileRef.current?.click()}
                onKeyDown={(e) => e.key === 'Enter' && fileRef.current?.click()}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                className={`min-h-[160px] border-2 border-dashed rounded-xl flex flex-col items-center justify-center gap-3 cursor-pointer transition-all duration-200 text-center px-4
                  ${dragging
                    ? 'border-indigo-400 bg-indigo-600/10 scale-[1.01]'
                    : 'border-indigo-500/25 hover:border-indigo-500/50 hover:bg-indigo-500/5 bg-slate-950/30'
                  }`}
              >
                <div className={`p-3 rounded-full transition-all duration-200 ${dragging ? 'bg-indigo-500/20 scale-110' : 'bg-indigo-500/10'}`}>
                  <Upload className="w-6 h-6 text-indigo-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-200">
                    {dragging ? 'Drop it here!' : 'Drag & drop your CAS PDF'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">or tap to browse files · PDF only · max 20 MB</p>
                </div>
                <div className="flex gap-2">
                  {['CAMS', 'KFINTECH'].map((r) => (
                    <span key={r} className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/20">
                      {r}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileInput}
              className="sr-only"
            />

            {parseError && (
              <div className="mt-3 flex items-start gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400">
                <FileWarning className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p className="text-xs">{parseError}</p>
              </div>
            )}
          </div>

          {/* ── Password ── */}
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
              PDF Password
            </label>
            <div className="relative">
              <input
                id="pdf-password"
                type={showPassword ? 'text' : 'password'}
                placeholder="Usually your PAN or date of birth"
                value={password}
                onChange={(e) => { setPassword(e.target.value); setPasswordError(''); }}
                className="input-field pr-12 min-h-[48px]"
                disabled={isLoading}
                autoComplete="off"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>

            {passwordError && (
              <div className="mt-2 flex items-center gap-1.5 text-red-400">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                <p className="text-xs">{passwordError}</p>
              </div>
            )}

            <p className="text-[11px] text-slate-500 mt-2">
              Typical passwords: PAN number (e.g. <span className="font-mono text-slate-400">ABCDE1234F</span>), or date of birth in <span className="font-mono text-slate-400">DDMMYYYY</span> format.
            </p>
          </div>

          {/* ── Submit ── */}
          <button
            type="submit"
            disabled={isLoading}
            className="btn-primary w-full flex items-center justify-center gap-3 min-h-[52px] text-base disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Parsing your CAS report…
              </>
            ) : (
              <>
                <Upload className="w-5 h-5" />
                Import Portfolio
              </>
            )}
          </button>
        </form>

        <p className="mt-4 text-center text-xs text-slate-500">
          Your PDF is processed on the server and never stored permanently. Only the extracted holdings data is saved.
        </p>
      </div>
    </div>
  );
}
