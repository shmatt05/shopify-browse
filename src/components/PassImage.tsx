import { useEffect, useRef, useState } from 'react';
import { sized } from '../app/format';
import { Icon } from './Icon';

interface Box { left: number; top: number; width: number; height: number }

/** Fits the full picture beside the thumbnail, or centered when there's no room. */
function placeBeside(button: HTMLElement): Box {
  const thumb = button.getBoundingClientRect();
  const img = button.querySelector('img');
  const ratio = img?.naturalWidth ? img.naturalWidth / img.naturalHeight : 5 / 7;
  const edge = 16;
  const { clientWidth: vw, clientHeight: vh } = document.documentElement;
  const height = Math.min(vh - edge * 2, 560, (vw - edge * 2) / ratio);
  const width = height * ratio;
  const beside = thumb.right + width + edge <= vw;
  return {
    left: beside ? thumb.right : (vw - width) / 2,
    top: beside ? Math.max(edge, Math.min(thumb.top + thumb.height / 2 - height / 2, vh - height - edge)) : (vh - height) / 2,
    width, height,
  };
}

/** A pass's picture. Expands on hover, or on tap, click or Enter without a mouse. */
export function PassImage({ src, name }: { src: string | null; name: string }) {
  const [box, setBox] = useState<Box | null>(null);
  const [broken, setBroken] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  // Asked fresh each time: closing the picture under the mouse sends no "leave" event.
  const hovering = () => matchMedia('(hover: hover)').matches && Boolean(wrap.current?.matches(':hover'));
  const open = box !== null;
  useEffect(() => {
    if (!open) return;
    const close = () => setBox(null);
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const onDown = (e: PointerEvent) => { if (!wrap.current?.contains(e.target as Node)) close(); };
    addEventListener('keydown', onKey);
    addEventListener('pointerdown', onDown);
    addEventListener('scroll', close, { passive: true });
    addEventListener('resize', close);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('pointerdown', onDown);
      removeEventListener('scroll', close);
      removeEventListener('resize', close);
    };
  }, [open]);

  if (!src || broken) return <span className="pass-image" aria-hidden="true"><span className="none"><Icon name="ticket" size={26} /></span></span>;
  const show = () => setBox(placeBeside(button.current!));
  return (
    <span className="pass-image" ref={wrap}
      onPointerEnter={(e) => { if (e.pointerType === 'mouse') show(); }}
      onPointerLeave={(e) => { if (e.pointerType === 'mouse') setBox(null); }}>
      <button ref={button} type="button" aria-label={`Enlarge picture: ${name}`} aria-expanded={open}
        onBlur={() => { if (!hovering()) setBox(null); }}
        onClick={() => { if (hovering() || !open) show(); else setBox(null); }}>
        <img src={sized(src, 240)} alt="" loading="lazy" onError={() => setBroken(true)} />
      </button>
      {box && (
        <span className="pass-preview" style={{ ...box, backgroundImage: `url(${JSON.stringify(sized(src, 240))})` }} onClick={() => { if (!hovering()) setBox(null); }}>
          <img src={sized(src, 900)} alt={`${name} pass`} />
        </span>
      )}
    </span>
  );
}
