import type { Preview } from '@storybook/nextjs-vite';
import '../renderer/app/globals.css';

const preview: Preview = {
  initialGlobals: { theme: 'light dark' },
  globalTypes: {
    theme: {
      toolbar: {
        title: 'Theme',
        items: [
          { value: 'light dark', title: 'System' },
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
      },
    },
  },
  decorators: [
    (Story, { globals }) => {
      // What nativeTheme does in the app.
      document.documentElement.style.colorScheme = String(globals.theme);
      return <Story />;
    },
  ],
};

export default preview;
