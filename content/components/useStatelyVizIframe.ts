'use client';

import type { MachineInitOptions } from '@statelyai/sdk/embed';
import { mountStatelyVizFrame } from './statelyVizFrame';
import { useEffect, useRef, type RefObject } from 'react';

type Options = {
  src: string | null;
  init?: MachineInitOptions | null;
  title: string;
  colorScheme: string;
  load: boolean;
  visible: boolean;
  reloadKey?: number;
  onError?: () => void;
};

export function useStatelyVizIframe(
  container: RefObject<HTMLDivElement | null>,
  { src, init, title, colorScheme, load, visible, reloadKey, onError }: Options,
) {
  const iframe = useRef<HTMLIFrameElement | null>(null);
  const visibleRef = useRef(visible);

  useEffect(() => {
    if (!load || !src || !container.current) return;
    const mounted = mountStatelyVizFrame(container.current, {
      src,
      init,
      title,
      colorScheme,
      onError,
    });
    const frame = mounted.iframe;
    frame.setAttribute('aria-hidden', String(!visibleRef.current));
    iframe.current = frame;
    return () => {
      mounted.destroy();
      iframe.current = null;
    };
  }, [container, src, init, title, colorScheme, load, reloadKey, onError]);

  useEffect(() => {
    visibleRef.current = visible;
    iframe.current?.setAttribute('aria-hidden', String(!visible));
  }, [visible]);

  return iframe;
}
