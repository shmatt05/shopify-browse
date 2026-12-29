const PATHS = {
  cart: 'M3 4h2.2l2.1 11.2h10.4L20 7.5H6M9 20h.01M17 20h.01',
  heart: 'M12 20.3 4.6 13a4.9 4.9 0 0 1 0-6.9 4.8 4.8 0 0 1 6.8 0l.6.6.6-.6a4.8 4.8 0 0 1 6.8 0 4.9 4.9 0 0 1 0 6.9Z',
  close: 'M6 6l12 12M18 6 6 18', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM20 20l-4-4',
  filter: 'M4 7h16M7 12h10M10 17h4', next: 'm9 5 7 7-7 7', prev: 'm15 5-7 7 7 7', refresh: 'M20 11a8 8 0 1 0-2 6M20 5v6h-6',
  grid: 'M5 5h5.5v5.5H5zM13.500 5H19v5.500h-5.500zM5 13.500h5.500V19H5zM13.500 13.500H19V19h-5.500z', large: 'M5 5h14v14H5z', list: 'M4 6h16M4 12h16M4 18h16',
  ticket: 'M4 7h16v3.500a1.500 1.500 0 0 0 0 3V17H4v-3.500a1.500 1.500 0 0 0 0-3zM14 7v2M14 11v2M14 15v2',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4z', calendar: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4', pin: 'M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21ZM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  out: 'M14 5h5v5M19 5l-9 9M17 14v5H5V7h5', spark: 'M12 3v6M12 15v6M3 12h6M15 12h6',
} as const;
export type IconName = keyof typeof PATHS;

/** A decorative line icon. Its button or link carries the label. */
export function Icon({ name, filled = false, size = 20 }: { name: IconName; filled?: boolean; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
