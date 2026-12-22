import type { ReactNode } from 'react';

function icon(shape: ReactNode) {
  return function Icon({ className = 'size-4' }: { className?: string }) {
    return (
      <svg
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
      >
        {shape}
      </svg>
    );
  };
}

export const SearchIcon = icon(<><circle cx="7" cy="7" r="4.25" /><path d="m10.5 10.5 3 3" /></>);
export const PlusIcon = icon(<path d="M8 3v10M3 8h10" />);
export const SettingsIcon = icon(<><path d="M2.5 5h5M11.5 5h2M2.5 11h2M8.5 11h5" /><circle cx="9.5" cy="5" r="2" /><circle cx="6.5" cy="11" r="2" /></>);
export const BackIcon = icon(<path d="M9.75 3.5 5.25 8l4.5 4.5" />);
export const CommandIcon = icon(<path d="m3 5 3 3-3 3M8 11.5h5" />);
// #region example
export const PinIcon = icon(<path d="M6 2.5h4l-.5 4 2 2.5h-7l2-2.5zM8 9v4.5" />);
export const ImportIcon = icon(<path d="M8 2.5v7m0 0L5 6.75M8 9.5l3-2.75M2.75 10.5v3h10.5v-3" />);
export const NoteIcon = icon(<path d="M3.5 2.5h6l3 3v8h-9zM9.5 2.5v3h3M5.75 8.5h4.5M5.75 11h3" />);
// #endregion
