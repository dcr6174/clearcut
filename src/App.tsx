import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Upload,
  Scissors,
  Download,
  Undo2,
  Redo2,
  Sun,
  Moon,
  Settings,
  Layers,
  SlidersHorizontal,
  Crop,
  Copy,
  Plus,
  Minus,
  X,
  Check,
  ShieldCheck,
  Github,
  ImagePlus,
  Brush,
  FlipHorizontal,
  FlipVertical,
  AlertCircle,
  RotateCcw,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { LocalBackgroundRemovalProvider } from './providers/local';
import type { Bg, Edge, Progress, Transform } from './types';
import { capabilities } from './lib/capabilities';
import { download, render } from './lib/render';
import { saveHistory, clearHistory } from './lib/history';
import { validateImage, exportName, isTypingTarget } from './lib/files';
const provider = new LocalBackgroundRemovalProvider();
// Relative to the app root (/clearcut/), served from public/.
const SAMPLE_URL = './sample.jpg';
const TOOLS = [
  ['background', 'Background', Layers],
  ['adjust', 'Adjust', SlidersHorizontal],
  ['brush', 'Brush', Brush],
  ['crop', 'Crop', Crop],
  ['compare', 'Compare', Scissors],
  ['export', 'Export', Download],
] as const;
const toolLabel = (t: string) => TOOLS.find((x) => x[0] === t)?.[1] ?? t;
const prefersDark = () => matchMedia('(prefers-color-scheme: dark)').matches;
function Logo() {
  return (
    <a className="brand" href="#/" aria-label="CLEARCUT home">
      <svg viewBox="0 0 64 64" aria-hidden="true">
        <rect width="64" height="64" rx="15" />
        <path d="M18 19h28v6H25v21h-7V19Zm21 20h7v7H32v-7h7Z" />
      </svg>
      <b>CLEARCUT</b>
    </a>
  );
}
function App() {
  const [route, setRoute] = useState(location.hash || '#/');
  const [theme, setTheme] = useState(localStorage.theme || 'system');
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState('');
  const [result, setResult] = useState('');
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState('');
  const [compare, setCompare] = useState(55);
  const [tool, setTool] = useState('background');
  const [bg, setBg] = useState<Bg>({ type: 'transparent', value: '#ffffff' });
  const [transform, setTransform] = useState<Transform>({
    x: 0,
    y: 0,
    scale: 1,
    rotation: 0,
    flipX: false,
    flipY: false,
  });
  const [edge, setEdge] = useState<Edge>({ feather: 0, smooth: 0, threshold: 50, opacity: 100 });
  const [zoom, setZoom] = useState(1);
  const [ratio, setRatio] = useState(4 / 3);
  const [settings, setSettings] = useState(false);
  const [brush, setBrush] = useState<'restore' | 'erase'>('restore');
  const [brushSize, setBrushSize] = useState(32);
  const [undo, setUndo] = useState<string[]>([]);
  const [redo, setRedo] = useState<string[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const original = useRef<HTMLImageElement>(null);
  const cut = useRef<HTMLImageElement>(null);
  const abort = useRef<AbortController>();
  useEffect(() => {
    const f = () => setRoute(location.hash || '#/');
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  useEffect(() => {
    localStorage.theme = theme;
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  useEffect(() => {
    if (progress?.status !== 'done') return;
    const t = setTimeout(() => setProgress(null), 3500);
    return () => clearTimeout(t);
  }, [progress]);
  const accept = useCallback((f: File) => {
    setError('');
    const problem = validateImage(f);
    if (problem) {
      setError(problem);
      return;
    }
    setFile(f);
    const u = URL.createObjectURL(f);
    setSrc(u);
    setResult('');
    location.hash = '#/editor';
    setTimeout(() => processFile(f), 0);
  }, []);
  const trySample = useCallback(async () => {
    setError('');
    try {
      const response = await fetch(SAMPLE_URL);
      if (!response.ok) throw new Error('Sample unavailable');
      const blob = await response.blob();
      if (blob.type !== 'image/jpeg') throw new Error('Unexpected sample format');
      accept(new File([blob], 'sample-portrait.jpg', { type: 'image/jpeg' }));
    } catch {
      setError('Could not load the sample image. Check your connection, or choose your own image.');
    }
  }, [accept]);
  const processFile = async (f: File) => {
    abort.current?.abort();
    abort.current = new AbortController();
    setError('');
    try {
      const b = await provider.removeBackground(f, setProgress, abort.current.signal);
      setResult(URL.createObjectURL(b));
      setProgress({ status: 'done', progress: 100, message: 'Background removed' });
      // History is best-effort: private browsing or a full disk must not break the result.
      saveHistory({ name: f.name, result: b }).catch(() => {});
    } catch (e: any) {
      if (e.name !== 'AbortError') setError('Could not process this image. ' + e.message);
      setProgress(null);
    }
  };
  const process = useCallback(async () => {
    if (file) await processFile(file);
  }, [file]);
  const exportImage = useCallback(
    async (format = 'image/png') => {
      if (!original.current || !cut.current) return;
      const b = await render(original.current, cut.current, bg, transform, edge, format);
      download(b, exportName(file?.name, format));
    },
    [bg, transform, edge, file],
  );
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target) && !(e.metaKey || e.ctrlKey)) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        exportImage();
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) setRedo((x) => x.slice(0, -1));
        else setUndo((x) => x.slice(0, -1));
      }
      if (e.key === '+') setZoom((z) => Math.min(3, z + 0.1));
      if (e.key === '-') setZoom((z) => Math.max(0.25, z - 0.1));
      if (e.key === '0') setZoom(1);
      if (e.key.toLowerCase() === 'b') setBrush('restore');
      if (e.key.toLowerCase() === 'e') setBrush('erase');
      if (e.key.toLowerCase() === 'c') setTool('compare');
      if (e.key === 'Escape') setSettings(false);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [exportImage]);
  const copy = async () => {
    if (!original.current || !cut.current) return;
    try {
      const b = await render(original.current, cut.current, bg, transform, edge);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]);
    } catch {
      setError('Clipboard permission was denied. Download the PNG instead.');
    }
  };
  const fileInput = (
    <input
      ref={input}
      hidden
      type="file"
      accept="image/png,image/jpeg,image/webp"
      onChange={(e) => {
        if (e.target.files?.[0]) accept(e.target.files[0]);
        e.target.value = '';
      }}
    />
  );
  const header = (onSettings?: () => void) => (
    <Header theme={theme} setTheme={setTheme} onSettings={onSettings} route={route} />
  );
  const busy = !!progress && progress.status !== 'done';
  if (route === '#/about')
    return (
      <>
        {header()}
        <main className="page">
          <p className="eyebrow">About</p>
          <h1>Your pixels stay with you.</h1>
          <p className="lead">
            CLEARCUT runs image matting in your browser. Your images are not uploaded to our server.
            Model files download from Hugging Face the first time and may be cached by your browser.
          </p>
          <div className="cards">
            <section className="card">
              <h3>Technology</h3>
              <p>React, TypeScript, Transformers.js, WebGPU/WASM, Web Workers and Canvas.</p>
            </section>
            <section className="card">
              <h3>Model license</h3>
              <p>
                Xenova/MODNet and the upstream MODNet project identify the model as Apache-2.0. The
                model is downloaded at runtime, not bundled in this repository.
              </p>
              <a className="link" href="https://huggingface.co/Xenova/modnet">
                Model card <ArrowRight size={14} />
              </a>
            </section>
            <section className="card">
              <h3>Application license</h3>
              <p>
                CLEARCUT source code is MIT licensed. Model and application licenses are separate.
              </p>
              <a className="link" href="https://github.com/dcr6174/clearcut">
                GitHub repository <ArrowRight size={14} />
              </a>
            </section>
          </div>
        </main>
        <Footer />
      </>
    );
  if (route === '#/pricing')
    return (
      <>
        {header()}
        <main className="page">
          <p className="eyebrow">Pricing</p>
          <h1>Free, and fully functional.</h1>
          <p className="lead">
            No upload limits imposed by us. Your device sets the practical limit.
          </p>
          <div className="cards plans">
            <article className="card featured">
              <span className="tag">Current</span>
              <h2>Free</h2>
              <b className="price">₹0</b>
              <ul>
                <li>Local background removal</li>
                <li>Full editor</li>
                <li>PNG, WEBP and JPG export</li>
                <li>Batch queue</li>
                <li>No account</li>
              </ul>
              <button className="btn primary block" onClick={() => (location.hash = '#/')}>
                Start cutting
              </button>
            </article>
            <article className="card">
              <span className="tag muted">Coming soon</span>
              <h2>Pro</h2>
              <b className="price">Not for sale</b>
              <ul>
                <li>Saved presets</li>
                <li>Larger batch controls</li>
                <li>Priority model choices</li>
              </ul>
            </article>
            <article className="card">
              <span className="tag muted">Coming soon</span>
              <h2>Studio</h2>
              <b className="price">Not for sale</b>
              <ul>
                <li>Team workflow concepts</li>
                <li>Brand background kits</li>
                <li>Nothing is locked today</li>
              </ul>
            </article>
          </div>
        </main>
        <Footer />
      </>
    );
  if (route === '#/editor')
    return (
      <div className="app">
        {header(() => setSettings(true))}
        {!src ? (
          <main className="editor-empty">
            <h1>Add an image to start</h1>
            <p>The background is removed automatically. Nothing is uploaded.</p>
            <Drop accept={accept} input={input} onSample={trySample} />
            {error && <Alert message={error} onClose={() => setError('')} />}
          </main>
        ) : (
          <main className="editor">
            <nav className="rail" aria-label="Editor tools">
              {TOOLS.map(([n, label, I]) => (
                <button
                  className={tool === n ? 'selected' : ''}
                  onClick={() => setTool(n)}
                  aria-pressed={tool === n}
                  title={label}
                  key={n}
                >
                  <I size={20} strokeWidth={1.75} />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <section className="workspace" aria-label="Canvas">
              <div
                className={`canvas bg-${bg.type}`}
                style={{ '--bg': bg.value, '--zoom': zoom, '--ratio': ratio } as any}
              >
                {!result ? (
                  <img
                    src={src}
                    ref={original}
                    alt="Original upload"
                    onLoad={(e) =>
                      setRatio(
                        e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 4 / 3,
                      )
                    }
                  />
                ) : (
                  <div className="compare" style={{ transform: `scale(${zoom})` }}>
                    <img
                      src={src}
                      ref={original}
                      alt="Original"
                      onLoad={(e) =>
                        setRatio(
                          e.currentTarget.naturalWidth / e.currentTarget.naturalHeight || 4 / 3,
                        )
                      }
                      style={{
                        opacity: tool === 'compare' ? 1 : 0,
                        clipPath: tool === 'compare' ? `inset(0 0 0 ${compare}%)` : 'none',
                      }}
                    />
                    <div
                      className="result"
                      style={{
                        clipPath: tool === 'compare' ? `inset(0 ${100 - compare}% 0 0)` : 'none',
                      }}
                    >
                      <img
                        src={result}
                        ref={cut}
                        alt="Background removed result"
                        style={{
                          transform: `translate(${transform.x}px,${transform.y}px) rotate(${transform.rotation}deg) scale(${transform.scale * (transform.flipX ? -1 : 1)},${transform.scale * (transform.flipY ? -1 : 1)})`,
                          opacity: edge.opacity / 100,
                          filter: `blur(${edge.feather / 2}px)`,
                        }}
                      />
                    </div>
                    {tool === 'compare' && (
                      <>
                        <i className="handle" style={{ left: compare + '%' }} aria-hidden="true" />
                        <input
                          aria-label="Before and after comparison"
                          type="range"
                          min="0"
                          max="100"
                          value={compare}
                          onChange={(e) => setCompare(+e.target.value)}
                        />
                      </>
                    )}
                  </div>
                )}
              </div>
              <div className="zoom" role="group" aria-label="Zoom">
                <button
                  onClick={() => setZoom((z) => Math.max(0.25, z - 0.1))}
                  aria-label="Zoom out"
                >
                  <Minus size={16} />
                </button>
                <button onClick={() => setZoom(1)} aria-label="Reset zoom">
                  {Math.round(zoom * 100)}%
                </button>
                <button onClick={() => setZoom((z) => Math.min(3, z + 0.1))} aria-label="Zoom in">
                  <Plus size={16} />
                </button>
              </div>
              <div className="status" aria-live="polite">
                {busy && (
                  <div className="processing" role="status">
                    <div className="processing-row">
                      <Sparkles size={18} />
                      <b>{progress?.message || 'Working'}</b>
                      <span>{progress?.progress || 0}%</span>
                    </div>
                    <div className="bar">
                      <i style={{ width: (progress?.progress || 0) + '%' }} />
                    </div>
                    <div className="processing-row">
                      <small>{progress?.detail || 'The first run downloads the model once.'}</small>
                      <button className="btn ghost sm" onClick={() => abort.current?.abort()}>
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
                {progress?.status === 'done' && !error && (
                  <div className="toast">
                    <Check size={16} />
                    Background removed. Fine-tune or download.
                  </div>
                )}
                {error && (
                  <Alert
                    message={error}
                    onClose={() => setError('')}
                    onRetry={file && !result ? process : undefined}
                  />
                )}
              </div>
            </section>
            <Panel
              tool={tool}
              bg={bg}
              setBg={setBg}
              transform={transform}
              setTransform={setTransform}
              edge={edge}
              setEdge={setEdge}
              brush={brush}
              setBrush={setBrush}
              brushSize={brushSize}
              setBrushSize={setBrushSize}
              process={process}
              busy={busy}
              result={result}
              exportImage={exportImage}
              copy={copy}
              choose={() => input.current?.click()}
            />
          </main>
        )}
        {fileInput}
        {settings && (
          <SettingsSheet close={() => setSettings(false)} theme={theme} setTheme={setTheme} />
        )}
      </div>
    );
  return (
    <>
      {header()}
      <main className="home">
        <section className="hero">
          <p className="pill">
            <ShieldCheck size={15} />
            Runs in your browser
          </p>
          <h1>
            Remove the background.
            <br />
            <span>Keep the subject.</span>
          </h1>
          <p className="lead">
            Drop a photo and get a clean cutout in seconds. Your image never leaves your device.
          </p>
          <Drop accept={accept} input={input} onSample={trySample} />
          {error && <Alert message={error} onClose={() => setError('')} />}
          <ul className="trust">
            <li>
              <Check size={15} />
              No upload
            </li>
            <li>
              <Check size={15} />
              No account
            </li>
            <li>
              <Check size={15} />
              Free
            </li>
          </ul>
        </section>
        <section className="demo">
          <div className="demo-copy">
            <p className="eyebrow">See the cut</p>
            <h2>A clean cutout, ready for anything.</h2>
            <p>
              Inspect the edges with the before/after slider, drop in a new background, or export a
              transparent PNG.
            </p>
            <button className="btn secondary" onClick={trySample}>
              Try it with this photo
              <ArrowRight size={16} />
            </button>
          </div>
          <div className="demo-canvas" aria-hidden="true">
            <img src={SAMPLE_URL} alt="" />
            <div>
              <img src={SAMPLE_URL} alt="" />
            </div>
            <i />
          </div>
        </section>
        <section className="how">
          <p className="eyebrow">How it works</p>
          <h2>Three steps. That is it.</h2>
          <ol>
            <li>
              <b>1</b>
              <h3>Choose a photo</h3>
              <p>PNG, JPG or WEBP, up to 25 MB.</p>
            </li>
            <li>
              <b>2</b>
              <h3>AI finds the subject</h3>
              <p>It runs on your device, using the GPU when available.</p>
            </li>
            <li>
              <b>3</b>
              <h3>Download</h3>
              <p>Keep it transparent or pick a backdrop, then export.</p>
            </li>
          </ol>
        </section>
      </main>
      <Footer />
      {fileInput}
    </>
  );
}
function Header({
  theme,
  setTheme,
  onSettings,
  route,
}: {
  theme: string;
  setTheme: (x: string) => void;
  onSettings?: () => void;
  route: string;
}) {
  const dark = theme === 'dark' || (theme === 'system' && prefersDark());
  return (
    <header className="site-header">
      <Logo />
      <nav aria-label="Main">
        <a href="#/about" aria-current={route === '#/about' ? 'page' : undefined}>
          About
        </a>
        <a href="#/pricing" aria-current={route === '#/pricing' ? 'page' : undefined}>
          Pricing
        </a>
        <a href="https://github.com/dcr6174/clearcut">GitHub</a>
      </nav>
      <div className="header-actions">
        <button
          className="icon-btn"
          onClick={() => setTheme(dark ? 'light' : 'dark')}
          aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
          title={dark ? 'Light mode' : 'Dark mode'}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        {onSettings && (
          <button className="icon-btn" onClick={onSettings} aria-label="Settings" title="Settings">
            <Settings size={18} />
          </button>
        )}
        {route !== '#/editor' && (
          <a className="btn secondary sm" href="#/editor">
            Open editor
          </a>
        )}
      </div>
    </header>
  );
}
function Drop({
  accept,
  input,
  onSample,
}: {
  accept: (x: File) => void;
  input: any;
  onSample: () => void;
}) {
  const [over, setOver] = useState(false);
  return (
    <div className="drop-wrap">
      <button
        className={'drop' + (over ? ' over' : '')}
        onClick={() => input.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          if (e.dataTransfer.files[0]) accept(e.dataTransfer.files[0]);
        }}
      >
        <span className="drop-icon">
          <Upload size={22} />
        </span>
        <span className="btn primary">
          <ImagePlus size={18} />
          Choose image
        </span>
        <span className="drop-hint">or drop it here · PNG, JPG or WEBP up to 25 MB</span>
      </button>
      <button className="btn text sm" onClick={onSample}>
        No photo handy? Try a sample
      </button>
    </div>
  );
}
function Alert({
  message,
  onClose,
  onRetry,
}: {
  message: string;
  onClose: () => void;
  onRetry?: () => void;
}) {
  return (
    <div className="alert" role="alert">
      <AlertCircle size={18} />
      <p>
        {message}
        {onRetry && <small>Check your connection, then try again.</small>}
      </p>
      {onRetry && (
        <button className="btn ghost sm" onClick={onRetry}>
          <RotateCcw size={14} />
          Try again
        </button>
      )}
      <button className="icon-btn sm" onClick={onClose} aria-label="Dismiss">
        <X size={16} />
      </button>
    </div>
  );
}
function Panel(p: any) {
  return (
    <aside className="panel" aria-label={toolLabel(p.tool) + ' options'}>
      <div className="panel-head">
        <h2>{toolLabel(p.tool)}</h2>
        <button className="btn ghost sm" onClick={p.choose}>
          <ImagePlus size={15} />
          Replace image
        </button>
      </div>
      <div className="panel-body">
        {!p.result && (
          <div className="start">
            <span className="start-icon">
              <Scissors size={20} />
            </span>
            <h3>{p.busy ? 'Removing background…' : 'Ready when you are'}</h3>
            <p>The model downloads once, then your browser caches it.</p>
          </div>
        )}
        {p.result && p.tool === 'background' && (
          <>
            <h3>Backdrop</h3>
            <div className="swatches">
              {[
                ['transparent', 'Transparent'],
                ['color', 'White'],
                ['color', 'Black'],
                ['gradient', 'Gradient'],
              ].map((x, i) => (
                <button
                  className={
                    p.bg.type === x[0] &&
                    (x[0] !== 'color' || p.bg.value === (i === 1 ? '#ffffff' : '#111111'))
                      ? 'active'
                      : ''
                  }
                  onClick={() =>
                    p.setBg({
                      type: x[0],
                      value: i === 1 ? '#ffffff' : i === 2 ? '#111111' : 'linear',
                    })
                  }
                  key={i}
                >
                  <i className={'swatch s' + i} />
                  {x[1]}
                </button>
              ))}
            </div>
            <label className="field">
              Custom color
              <input
                type="color"
                value={p.bg.value.startsWith('#') ? p.bg.value : '#ffffff'}
                onChange={(e) => p.setBg({ type: 'color', value: e.target.value })}
              />
            </label>
          </>
        )}
        {p.result && p.tool === 'adjust' && (
          <>
            <h3>Subject</h3>
            <Range
              label="Scale"
              value={p.transform.scale}
              min={0.4}
              max={2}
              step={0.01}
              set={(v: number) => p.setTransform({ ...p.transform, scale: v })}
            />
            <Range
              label="Rotate"
              value={p.transform.rotation}
              min={-180}
              max={180}
              set={(v: number) => p.setTransform({ ...p.transform, rotation: v })}
            />
            <div className="twins">
              <button
                className={'btn secondary' + (p.transform.flipX ? ' on' : '')}
                aria-pressed={p.transform.flipX}
                onClick={() => p.setTransform({ ...p.transform, flipX: !p.transform.flipX })}
              >
                <FlipHorizontal size={16} />
                Flip horizontal
              </button>
              <button
                className={'btn secondary' + (p.transform.flipY ? ' on' : '')}
                aria-pressed={p.transform.flipY}
                onClick={() => p.setTransform({ ...p.transform, flipY: !p.transform.flipY })}
              >
                <FlipVertical size={16} />
                Flip vertical
              </button>
            </div>
            <h3>Edges</h3>
            <Range
              label="Feather"
              value={p.edge.feather}
              min={0}
              max={12}
              set={(v: number) => p.setEdge({ ...p.edge, feather: v })}
            />
            <Range
              label="Opacity"
              value={p.edge.opacity}
              min={0}
              max={100}
              set={(v: number) => p.setEdge({ ...p.edge, opacity: v })}
            />
          </>
        )}
        {p.result && p.tool === 'brush' && (
          <>
            <h3>
              Refine mask <span className="tag muted">Preview</span>
            </h3>
            <div className="seg" role="group" aria-label="Brush mode">
              <button
                className={p.brush === 'restore' ? 'active' : ''}
                aria-pressed={p.brush === 'restore'}
                onClick={() => p.setBrush('restore')}
              >
                Restore <kbd>B</kbd>
              </button>
              <button
                className={p.brush === 'erase' ? 'active' : ''}
                aria-pressed={p.brush === 'erase'}
                onClick={() => p.setBrush('erase')}
              >
                Erase <kbd>E</kbd>
              </button>
            </div>
            <Range label="Brush size" value={p.brushSize} min={4} max={120} set={p.setBrushSize} />
            <div className="twins">
              <button className="btn secondary">
                <Undo2 size={16} />
                Undo
              </button>
              <button className="btn secondary">
                <Redo2 size={16} />
                Redo
              </button>
            </div>
            <p className="note">
              Brush strokes are a preview. Stroke history is limited to the current session.
            </p>
          </>
        )}
        {p.result && p.tool === 'crop' && (
          <>
            <h3>
              Crop ratio <span className="tag muted">Preview</span>
            </h3>
            <div className="ratios">
              {['Free', '1:1', '4:5', '3:4', '16:9', '9:16', 'Original'].map((x) => (
                <button className="btn secondary sm" key={x}>
                  {x}
                </button>
              ))}
            </div>
            <p className="note">Cropping is non-destructive. Original pixels remain available.</p>
          </>
        )}
        {p.result && p.tool === 'compare' && (
          <>
            <h3>Before and after</h3>
            <p className="note">
              Drag across the image. The cutout is on the left, the original on the right.
            </p>
          </>
        )}
        {p.result && p.tool === 'export' && (
          <>
            <h3>Other formats</h3>
            <div className="stack">
              <button className="btn secondary block" onClick={() => p.exportImage('image/webp')}>
                <Download size={16} />
                WEBP
              </button>
              <button className="btn secondary block" onClick={() => p.exportImage('image/jpeg')}>
                <Download size={16} />
                JPG
              </button>
              {capabilities.clipboard && (
                <button className="btn secondary block" onClick={p.copy}>
                  <Copy size={16} />
                  Copy image
                </button>
              )}
            </div>
            <p className="note">JPG flattens transparency against the chosen backdrop.</p>
          </>
        )}
      </div>
      <div className="panel-foot">
        {p.result ? (
          <button className="btn primary block" onClick={() => p.exportImage('image/png')}>
            <Download size={18} />
            Download PNG
          </button>
        ) : (
          <button className="btn primary block" onClick={p.process} disabled={p.busy}>
            <Scissors size={18} />
            {p.busy ? 'Working…' : 'Remove background'}
          </button>
        )}
      </div>
    </aside>
  );
}
function Range({ label, value, min, max, step = 1, set }: any) {
  return (
    <label className="range">
      <span>
        {label}
        <output>{typeof value === 'number' ? Math.round(value * 100) / 100 : value}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        style={{ '--fill': ((value - min) / (max - min)) * 100 + '%' } as any}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
function SettingsSheet({ close, theme, setTheme }: any) {
  const [notice, setNotice] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => closeRef.current?.focus(), []);
  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && close()}>
      <section role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="sheet-head">
          <h2 id="settings-title">Settings</h2>
          <button ref={closeRef} className="icon-btn" onClick={close} aria-label="Close settings">
            <X size={18} />
          </button>
        </div>
        <Group title="Appearance">
          <div className="seg" role="group" aria-label="Appearance">
            {['system', 'light', 'dark'].map((x) => (
              <button
                key={x}
                className={theme === x ? 'active' : ''}
                aria-pressed={theme === x}
                onClick={() => setTheme(x)}
              >
                {x[0].toUpperCase() + x.slice(1)}
              </button>
            ))}
          </div>
        </Group>
        <Group title="Processing">
          <p>Automatic. Uses WebGPU when available and falls back to WASM.</p>
          <div className="caps">
            <span className={capabilities.webgpu ? 'ok' : ''}>
              WebGPU {capabilities.webgpu ? 'ready' : 'unavailable'}
            </span>
            <span className="ok">WASM ready</span>
            <span className="ok">Workers ready</span>
          </div>
        </Group>
        <Group title="Privacy and storage">
          <p>
            Images are processed locally. Model weights download from Hugging Face and can be cached
            by the browser.
          </p>
          <div className="twins">
            <button
              className="btn secondary"
              onClick={() =>
                clearHistory().then(
                  () => setNotice('History cleared.'),
                  () => setNotice('Could not clear history in this browser.'),
                )
              }
            >
              Clear history
            </button>
            <button
              className="btn secondary"
              onClick={() => {
                caches
                  .keys()
                  .then((xs) => Promise.all(xs.map((x) => caches.delete(x))))
                  .then(
                    () => setNotice('App cache cleared.'),
                    () => setNotice('Could not clear the app cache.'),
                  );
              }}
            >
              Clear app cache
            </button>
          </div>
          <p className="notice" aria-live="polite">
            {notice}
          </p>
        </Group>
        <Group title="Keyboard shortcuts">
          <dl className="shortcuts">
            {[
              ['Ctrl/⌘ Z', 'Undo'],
              ['Shift Ctrl/⌘ Z', 'Redo'],
              ['Ctrl/⌘ S', 'Export PNG'],
              ['B / E', 'Restore / erase brush'],
              ['C', 'Compare'],
              ['+ / − / 0', 'Zoom in / out / reset'],
            ].map(([k, v]) => (
              <div key={k}>
                <dt>
                  <kbd>{k}</kbd>
                </dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        </Group>
      </section>
    </div>
  );
}
function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="group">
      <h3>{title}</h3>
      {children}
    </div>
  );
}
function Footer() {
  return (
    <footer className="site-footer">
      <Logo />
      <p>Processed in your browser. Built in public.</p>
      <nav aria-label="Footer">
        <a href="#/about">Privacy</a>
        <a href="#/about">Licenses</a>
        <a href="https://github.com/dcr6174/clearcut">
          <Github size={15} />
          Source
        </a>
      </nav>
    </footer>
  );
}
export default App;
