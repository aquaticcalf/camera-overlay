import React, { useRef, useEffect, useState, useCallback } from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';

declare global {
  interface Window {
    electronAPI?: {
      openControlPanel: () => void;
      setShape: (shape: string) => void;
      onShapeChange: (callback: (shape: string) => void) => void;
      setWindowSize: (w: number, h: number) => void;
    };
  }
}

type Shape = 'rectangle' | 'squircle' | 'circle';

const CameraOverlay: React.FC = () => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [panPct, setPanPct] = useState({ x: 50, y: 50 });
  const [videoNatural, setVideoNatural] = useState({ w: 640, h: 480 });
  const [containerSize, setContainerSize] = useState({ w: 640, h: 480 });
  const [camReady, setCamReady] = useState(false);
  const [spaceDown, setSpaceDown] = useState(false);
  const [shape, setShape] = useState<Shape>('squircle');
  const dragRef = useRef({
    active: false,
    startMouseX: 0,
    startMouseY: 0,
    startPanX: 50,
    startPanY: 50,
  });

  useEffect(() => {
    navigator.mediaDevices.getUserMedia({ video: true }).then((stream) => {
      const v = videoRef.current;
      if (v) {
        v.srcObject = stream;
        v.onloadedmetadata = () => {
          setVideoNatural({ w: v.videoWidth, h: v.videoHeight });
          setCamReady(true);
        };
      }
    });
  }, []);

  useEffect(() => {
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerSize({
          w: entry.contentRect.width,
          h: entry.contentRect.height,
        });
      }
    });
    const el = containerRef.current;
    if (el) obs.observe(el);
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    window.electronAPI?.onShapeChange((s: string) => {
      setShape(s as Shape);
      if (s === 'circle') {
        const min = Math.min(window.innerWidth, window.innerHeight);
        window.electronAPI?.setWindowSize(min, min);
      }
    });
  }, []);

  const scale = Math.max(
    containerSize.w / videoNatural.w,
    containerSize.h / videoNatural.h,
  );
  const displayW = videoNatural.w * scale;
  const displayH = videoNatural.h * scale;
  const excessX = Math.max(0, displayW - containerSize.w);
  const excessY = Math.max(0, displayH - containerSize.h);

  const onMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (e.button === 1) {
        e.preventDefault();
        window.electronAPI?.openControlPanel();
        return;
      }
      if (!spaceDown) return;
      dragRef.current.active = true;
      dragRef.current.startMouseX = e.clientX;
      dragRef.current.startMouseY = e.clientY;
      dragRef.current.startPanX = panPct.x;
      dragRef.current.startPanY = panPct.y;
    },
    [spaceDown, panPct],
  );

  const onMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (!dragRef.current.active) return;
      const dx = e.clientX - dragRef.current.startMouseX;
      const dy = e.clientY - dragRef.current.startMouseY;
      const pctX = excessX > 0 ? (dx / excessX) * 100 : 0;
      const pctY = excessY > 0 ? (dy / excessY) * 100 : 0;
      setPanPct({
        x: Math.max(0, Math.min(100, dragRef.current.startPanX + pctX)),
        y: Math.max(0, Math.min(100, dragRef.current.startPanY + pctY)),
      });
    },
    [excessX, excessY],
  );

  const onMouseUp = useCallback(() => {
    dragRef.current.active = false;
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        e.preventDefault();
        setSpaceDown(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpaceDown(false);
        dragRef.current.active = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, []);

  const circleSize = Math.min(containerSize.w, containerSize.h);
  const shapeStyle: React.CSSProperties =
    shape === 'rectangle'
      ? { borderRadius: 0 }
      : shape === 'circle'
        ? { borderRadius: '50%', width: circleSize, height: circleSize, margin: 'auto' }
        : { borderRadius: 16 };

  return (
    <div
      ref={containerRef}
      className={`shape-${shape}`}
      style={{
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...(shape === 'circle' ? {} : shapeStyle),
      }}
      onMouseDown={onMouseDown}
      onMouseMove={onMouseMove}
      onMouseUp={onMouseUp}
      onMouseLeave={onMouseUp}
    >
      <div style={shape === 'circle' ? { ...shapeStyle, position: 'relative' } : { width: '100%', height: '100%', borderRadius: shapeStyle.borderRadius, position: 'relative' }}>
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          objectPosition: `${panPct.x}% ${panPct.y}%`,
          display: 'block',
          transform: 'scaleX(-1)',
          cursor: spaceDown ? 'grab' : 'default',
          borderRadius: 'inherit',
        }}
      />
      {!camReady && (
        <div
          style={{
            position: 'absolute',
            bottom: 8,
            left: 8,
            color: 'rgba(255,255,255,0.5)',
            fontSize: 12,
            pointerEvents: 'none',
          }}
        >
          Requesting camera...
        </div>
      )}
    </div>
    </div>
  );
};

const ControlPanel: React.FC = () => {
  const [current, setCurrent] = useState<Shape>('squircle');

  useEffect(() => {
    window.electronAPI?.onShapeChange((s: string) => {
      setCurrent(s as Shape);
    });
  }, []);

  const select = (s: Shape) => {
    setCurrent(s);
    window.electronAPI?.setShape(s);
    window.close();
  };

  const btnStyle = (s: Shape): React.CSSProperties => ({
    width: '100%',
    padding: '10px 16px',
    border: 'none',
    borderRadius: 6,
    cursor: 'pointer',
    fontSize: 14,
    fontWeight: current === s ? 700 : 400,
    background: current === s ? '#3b82f6' : '#1e1e2e',
    color: '#fff',
    textAlign: 'left',
  });

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: '#111118',
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        padding: 16,
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      <div style={{ color: '#888', fontSize: 11, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 }}>
        Shape
      </div>
      <button style={btnStyle('rectangle')} onClick={() => select('rectangle')}>
        Raw Rectangle
      </button>
      <button style={btnStyle('squircle')} onClick={() => select('squircle')}>
        Squircle
      </button>
      <button style={btnStyle('circle')} onClick={() => select('circle')}>
        Pure Circle
      </button>
    </div>
  );
};

const isControlMode = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'control';
if (isControlMode) {
  document.body.classList.add('control-mode');
}
const App = isControlMode ? ControlPanel : CameraOverlay;

const root = document.getElementById('root');
if (root) {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}
