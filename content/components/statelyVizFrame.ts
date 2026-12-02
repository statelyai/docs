import {
  createStatelyEmbed,
  createStatelyInteractionGate,
  type MachineInitOptions,
} from '@statelyai/sdk/embed';

type Options = {
  src: string;
  init?: MachineInitOptions | null;
  title: string;
  colorScheme: string;
  onError?: () => void;
};

export function mountStatelyVizFrame(container: HTMLElement, options: Options) {
  const embed = options.init
    ? createStatelyEmbed({
        ...options.init,
        baseUrl: 'https://editor.stately.ai',
        clickToInteract: true,
        onError: options.onError,
      })
    : undefined;
  const iframe = embed
    ? embed.mount(container)
    : document.createElement('iframe');
  iframe.title = options.title;
  iframe.loading = 'lazy';
  iframe.allowFullscreen = true;
  iframe.style.width = '100%';
  iframe.style.height = '100%';
  iframe.style.display = 'block';
  iframe.style.border = '0';
  iframe.style.colorScheme = options.colorScheme;
  if (options.onError) iframe.addEventListener('error', options.onError);

  if (!embed) {
    iframe.src = options.src;
    container.appendChild(iframe);
  }
  const gate = embed ? undefined : createStatelyInteractionGate(iframe);
  gate?.setColorScheme(options.colorScheme);

  return {
    iframe,
    destroy() {
      if (options.onError) iframe.removeEventListener('error', options.onError);
      if (embed) embed.destroy();
      else {
        gate?.destroy();
        iframe.remove();
      }
    },
  };
}
