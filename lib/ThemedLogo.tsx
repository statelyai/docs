import Logo from '@/content/docs/assets/logo-black.svg';

export function ThemedLogo() {
  return (
    <img src={Logo.src} alt="Stately" className="h-8 w-auto dark:invert" />
  );
}
