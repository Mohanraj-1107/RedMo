import { useRef, useState } from 'react';
import type { MouseEvent } from 'react';

/**
 * Resizable width via a draggable handle. `direction` is 1 for a right-edge
 * handle (drag right = wider) and -1 for a left-edge handle.
 */
export function useResize(initial: number, min: number, max: number, direction: 1 | -1 = 1) {
  const [width, setWidth] = useState(initial);
  const startRef = useRef({ x: 0, width: initial });

  function startDrag(e: MouseEvent) {
    e.preventDefault();
    startRef.current = { x: e.clientX, width };
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';

    const onMove = (ev: globalThis.MouseEvent) => {
      const delta = (ev.clientX - startRef.current.x) * direction;
      setWidth(Math.min(max, Math.max(min, startRef.current.width + delta)));
    };
    const onUp = () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };

    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  }

  function adjust(delta: number) {
    setWidth((current) => Math.min(max, Math.max(min, current + delta)));
  }

  return { width, startDrag, adjust };
}
