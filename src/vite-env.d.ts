/// <reference types="vite/client" />

declare module 'vanta/dist/vanta.fog.min' {
  const FOG: (options: Record<string, unknown>) => {
    destroy: () => void;
    setOptions: (opts: Record<string, unknown>) => void;
  };
  export default FOG;
}
