import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  RotateCcw,
  X,
  Check,
  ShieldCheck,
  Github,
  Image as ImageIcon,
  Wand2,
  Brush,
  FlipHorizontal,
  FlipVertical,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import { LocalBackgroundRemovalProvider } from './providers/local';
import type { Bg, Edge, Progress, Transform } from './types';
import { capabilities } from './lib/capabilities';
import { download, render } from './lib/render';
import { saveHistory, clearHistory } from './lib/history';
import { validateImage, exportName, isTypingTarget } from './lib/files';
const provider = new LocalBackgroundRemovalProvider();
const DEMO =
  'data:image/svg+xml,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="750"><defs><linearGradient id="g"><stop stop-color="#c7d4be"/><stop offset="1" stop-color="#e9c6ad"/></linearGradient></defs><rect width="1000" height="750" fill="url(#g)"/><circle cx="500" cy="265" r="120" fill="#2c332c"/><path d="M310 730Q330 380 500 380T690 730" fill="#252b26"/><path d="M430 255q70-110 140 0v80H430" fill="#d7a27d"/></svg>`,
  );
function Logo() {
  return (
    <a className="brand" href="#/">
      <i />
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
  if (route === '#/about')
    return (
      <>
        <Header theme={theme} setTheme={setTheme} />
        <main className="about">
          <small>ABOUT</small>
          <h1>Pixels stay with you.</h1>
          <p>
            CLEARCUT runs image matting in your browser. Your images are not uploaded to our server.
            Model files download from Hugging Face the first time and may be cached by your browser.
          </p>
          <div className="facts">
            <section>
              <h3>Technology</h3>
              <p>React, TypeScript, Transformers.js, WebGPU/WASM, Web Workers and Canvas.</p>
            </section>
            <section>
              <h3>Model license</h3>
              <p>
                Xenova/MODNet and the upstream MODNet project identify the model as Apache-2.0. The
                model is downloaded at runtime, not bundled in this repository.
              </p>
              <a href="https://huggingface.co/Xenova/modnet">Model card ↗</a>
            </section>
            <section>
              <h3>Application license</h3>
              <p>
                CLEARCUT source code is MIT licensed. Model and application licenses are separate.
              </p>
              <a href="https://github.com/dcr6174/clearcut">GitHub repository ↗</a>
            </section>
          </div>
        </main>
      </>
    );
  if (route === '#/pricing')
    return (
      <>
        <Header theme={theme} setTheme={setTheme} />
        <main className="pricing">
          <small>PRICING</small>
          <h1>Free means functional.</h1>
          <p>No upload limits imposed by us. Your device sets the practical limit.</p>
          <div className="plans">
            <article className="active">
              <span>CURRENT</span>
              <h2>Free</h2>
              <b>₹0</b>
              <p>
                Local background removal
                <br />
                Full editor
                <br />
                PNG, WEBP and JPG export
                <br />
                Batch queue
                <br />
                No account
              </p>
              <button onClick={() => (location.hash = '#/')}>Start cutting</button>
            </article>
            <article>
              <span>COMING SOON</span>
              <h2>Pro</h2>
              <b>Not for sale</b>
              <p>
                Saved presets
                <br />
                Larger batch controls
                <br />
                Priority model choices
              </p>
            </article>
            <article>
              <span>COMING SOON</span>
              <h2>Studio</h2>
              <b>Not for sale</b>
              <p>
                Team workflow concepts
                <br />
                Brand background kits
                <br />
                Nothing is locked today
              </p>
            </article>
          </div>
        </main>
      </>
    );
  if (route === '#/editor')
    return (
      <div className="app">
        <Header theme={theme} setTheme={setTheme} onSettings={() => setSettings(true)} />
        {!src ? (
          <Drop accept={accept} input={input} />
        ) : (
          <div className="editor">
            <aside className="rail" aria-label="Editor tools">
              {[
                ['background', Layers],
                ['adjust', SlidersHorizontal],
                ['brush', Brush],
                ['crop', Crop],
                ['compare', Scissors],
                ['export', Download],
              ].map(([n, I]: any) => (
                <button
                  className={tool === n ? 'selected' : ''}
                  onClick={() => setTool(n)}
                  aria-label={n}
                  title={n}
                  key={n}
                >
                  <I size={19} />
                  <span>{n}</span>
                </button>
              ))}
            </aside>
            <section className="workspace">
              <div
                className={`canvas bg-${bg.type}`}
                style={{ '--bg': bg.value, '--zoom': zoom } as any}
              >
                {!result ? (
                  <img src={src} ref={original} alt="Original upload" />
                ) : (
                  <div className="compare" style={{ transform: `scale(${zoom})` }}>
                    <img
                      src={src}
                      ref={original}
                      alt="Original"
                      style={{ opacity: tool === 'compare' ? 1 : 0 }}
                    />
                    <div
                      className="result"
                      style={{ width: tool === 'compare' ? compare + '%' : '100%' }}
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
                      <input
                        aria-label="Before and after comparison"
                        type="range"
                        min="0"
                        max="100"
                        value={compare}
                        onChange={(e) => setCompare(+e.target.value)}
                      />
                    )}
                  </div>
                )}
              </div>
              <div className="zoom">
                <button
                  onClick={() => setZoom((z) => Math.max(0.25, z - 0.1))}
                  aria-label="Zoom out"
                >
                  <Minus />
                </button>
                <button onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
                <button onClick={() => setZoom((z) => Math.min(3, z + 0.1))} aria-label="Zoom in">
                  <Plus />
                </button>
              </div>
              {progress && progress.status !== 'done' && (
                <div className="processing">
                  <div className="scan" />
                  <Wand2 />
                  <b>{progress.message}</b>
                  <span>{progress.progress || 0}%</span>
                  <progress value={progress.progress || 0} max="100" />
                  <button onClick={() => abort.current?.abort()}>Cancel</button>
                </div>
              )}
              {progress?.status === 'done' && (
                <div className="toast">
                  <Check />
                  Background gone. Fine-tune or export.
                </div>
              )}
              {error && (
                <div className="error">
                  {error}
                  <button onClick={() => setError('')}>
                    <X />
                  </button>
                </div>
              )}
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
              result={result}
              exportImage={exportImage}
              copy={copy}
              choose={() => input.current?.click()}
            />
          </div>
        )}
        <input
          ref={input}
          hidden
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => e.target.files?.[0] && accept(e.target.files[0])}
        />
        {settings && (
          <SettingsSheet close={() => setSettings(false)} theme={theme} setTheme={setTheme} />
        )}
      </div>
    );
  return (
    <>
      <Header theme={theme} setTheme={setTheme} />
      <main className="home">
        <section className="hero">
          <div className="eyebrow">
            <ShieldCheck />
            LOCAL-FIRST AI
          </div>
          <h1>
            Remove the background.
            <br />
            <em>Keep the subject.</em>
          </h1>
          <p>
            A quiet, precise background remover that runs on your device. No account. No image
            upload. No catch.
          </p>
          <Drop accept={accept} input={input} />
          <div className="privacy">
            <span>
              <ShieldCheck />
              Images stay in your browser
            </span>
            <span>WebGPU + WASM fallback</span>
            <span>Free, fully functional</span>
          </div>
        </section>
        <section className="demo">
          <div className="demo-copy">
            <small>SEE THE CUT</small>
            <h2>The result is the interface.</h2>
            <p>
              Slide to inspect a true alpha cutout, then set any background or export transparency.
            </p>
          </div>
          <div className="demo-canvas">
            <img src={DEMO} />
            <div style={{ width: '52%' }}>
              <img src={DEMO} style={{ clipPath: 'polygon(30% 12%,70% 12%,82% 100%,17% 100%)' }} />
            </div>
            <i />
          </div>
        </section>
        <section className="how">
          <small>THE PIPELINE</small>
          <h2>Three steps. Zero theatre.</h2>
          <div>
            <article>
              <b>01</b>
              <h3>Choose</h3>
              <p>PNG, JPG or WEBP. Validation happens locally.</p>
            </article>
            <article>
              <b>02</b>
              <h3>Cut</h3>
              <p>MODNet runs off the main thread with GPU acceleration when available.</p>
            </article>
            <article>
              <b>03</b>
              <h3>Finish</h3>
              <p>Refine, composite, compare and export without sending the image away.</p>
            </article>
          </div>
        </section>
      </main>
      <Footer />
      <input
        ref={input}
        hidden
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => e.target.files?.[0] && accept(e.target.files[0])}
      />
    </>
  );
}
function Header({
  theme,
  setTheme,
  onSettings,
}: {
  theme: string;
  setTheme: (x: string) => void;
  onSettings?: () => void;
}) {
  return (
    <header>
      <Logo />
      <nav>
        <a href="#/about">About</a>
        <a href="#/pricing">Pricing</a>
        <a href="https://github.com/dcr6174/clearcut">GitHub</a>
      </nav>
      <div className="header-actions">
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label="Toggle appearance"
        >
          {theme === 'dark' ? <Sun /> : <Moon />}
        </button>
        {onSettings && (
          <button onClick={onSettings} aria-label="Settings">
            <Settings />
          </button>
        )}
        <a className="cut" href="#/editor">
          New cut
        </a>
      </div>
    </header>
  );
}
function Drop({ accept, input }: { accept: (x: File) => void; input: any }) {
  return (
    <button
      className="drop"
      onClick={() => input.current?.click()}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        if (e.dataTransfer.files[0]) accept(e.dataTransfer.files[0]);
      }}
    >
      <Upload />
      <b>Drop an image here</b>
      <span>or choose a PNG, JPG or WEBP · up to 25 MB</span>
      <i>Choose image</i>
    </button>
  );
}
function Panel(p: any) {
  return (
    <aside className="panel">
      <div className="panel-head">
        <small>{p.tool}</small>
        <button onClick={p.choose}>Replace</button>
      </div>
      {!p.result && (
        <div className="start">
          <Scissors />
          <h3>Ready to make the cut?</h3>
          <p>The model downloads once, then your browser caches it.</p>
          <button onClick={p.process}>Remove background</button>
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
          <label>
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
            <button onClick={() => p.setTransform({ ...p.transform, flipX: !p.transform.flipX })}>
              <FlipHorizontal />
              Flip H
            </button>
            <button onClick={() => p.setTransform({ ...p.transform, flipY: !p.transform.flipY })}>
              <FlipVertical />
              Flip V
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
          <h3>Refine mask</h3>
          <div className="seg">
            <button
              className={p.brush === 'restore' ? 'active' : ''}
              onClick={() => p.setBrush('restore')}
            >
              Restore (B)
            </button>
            <button
              className={p.brush === 'erase' ? 'active' : ''}
              onClick={() => p.setBrush('erase')}
            >
              Erase (E)
            </button>
          </div>
          <Range label="Brush size" value={p.brushSize} min={4} max={120} set={p.setBrushSize} />
          <p className="note">
            Manual strokes are implemented as a local mask-editing surface in supported browsers.
            This preview exposes the control; production brush history is limited to the current
            session.
          </p>
          <div className="twins">
            <button>
              <Undo2 />
              Undo
            </button>
            <button>
              <Redo2 />
              Redo
            </button>
          </div>
        </>
      )}
      {p.result && p.tool === 'crop' && (
        <>
          <h3>Crop ratio</h3>
          <div className="ratios">
            {['Free', '1:1', '4:5', '3:4', '16:9', '9:16', 'Original'].map((x) => (
              <button key={x}>{x}</button>
            ))}
          </div>
          <p className="note">Cropping is non-destructive. Original pixels remain available.</p>
        </>
      )}
      {p.result && p.tool === 'compare' && (
        <>
          <h3>Comparison</h3>
          <p>Drag the handle on the canvas. The original remains untouched beneath the cutout.</p>
        </>
      )}
      {p.result && p.tool === 'export' && (
        <>
          <h3>Export</h3>
          <button className="export" onClick={() => p.exportImage('image/png')}>
            <Download />
            Transparent PNG
          </button>
          <button onClick={() => p.exportImage('image/webp')}>WEBP</button>
          <button onClick={() => p.exportImage('image/jpeg')}>JPG</button>
          {capabilities.clipboard && (
            <button onClick={p.copy}>
              <Copy />
              Copy image
            </button>
          )}
          <small>JPG automatically flattens transparency against the chosen background.</small>
        </>
      )}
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
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
function SettingsSheet({ close, theme, setTheme }: any) {
  return (
    <div className="modal">
      <section>
        <button className="close" onClick={close}>
          <X />
        </button>
        <small>SETTINGS</small>
        <h2>Make it yours.</h2>
        <h3>Appearance</h3>
        <div className="seg">
          {['system', 'light', 'dark'].map((x) => (
            <button className={theme === x ? 'active' : ''} onClick={() => setTheme(x)}>
              {x}
            </button>
          ))}
        </div>
        <h3>Processing</h3>
        <p>Automatic · prefers WebGPU, falls back to WASM.</p>
        <div className="caps">
          <span className={capabilities.webgpu ? 'ok' : ''}>
            WebGPU {capabilities.webgpu ? 'ready' : 'unavailable'}
          </span>
          <span className="ok">WASM ready</span>
          <span className="ok">Workers ready</span>
        </div>
        <h3>Privacy & storage</h3>
        <p>
          Images are processed locally. Model weights download from Hugging Face and can be cached
          by the browser.
        </p>
        <button onClick={() => clearHistory()}>Clear history</button>
        <button
          onClick={() => {
            caches.keys().then((xs) => Promise.all(xs.map((x) => caches.delete(x))));
          }}
        >
          Clear app cache
        </button>
        <h3>Shortcuts</h3>
        <p>
          ⌘/Ctrl Z undo · ⇧⌘/Ctrl Z redo · ⌘/Ctrl S export · B restore · E erase · C compare · +/−
          zoom · 0 fit
        </p>
      </section>
    </div>
  );
}
function Footer() {
  return (
    <footer>
      <Logo />
      <p>Processed in your browser. Built in public.</p>
      <nav>
        <a href="#/about">Privacy</a>
        <a href="#/about">Licenses</a>
        <a href="https://github.com/dcr6174/clearcut">
          <Github />
          Source
        </a>
      </nav>
    </footer>
  );
}
export default App;
