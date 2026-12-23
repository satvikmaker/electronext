import { defineEcConfig } from '@astrojs/starlight/expressive-code';

export default defineEcConfig({
  themes: ['vitesse-dark', 'vitesse-light'],
  styleOverrides: {
    borderRadius: '10px',
    codeFontFamily: "'Geist Mono Variable', ui-monospace, monospace",
    codeFontSize: '0.84rem',
    frames: { shadowColor: 'transparent' },
  },
});
