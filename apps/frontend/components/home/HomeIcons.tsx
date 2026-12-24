// SSOT screenshot/0_home/home.md — inline SVG icon set (zero icon dependencies).
// Canonical: apps/frontend/components/home/HomeIcons.tsx
'use client';

export type HomeIconName =
  | 'logo'
  | 'search'
  | 'cart'
  | 'bell'
  | 'menu'
  | 'close'
  | 'shield'
  | 'home'
  | 'book'
  | 'ebook'
  | 'course'
  | 'bundle'
  | 'code'
  | 'briefcase'
  | 'mind'
  | 'spark'
  | 'gift'
  | 'library'
  | 'wishlist'
  | 'orders'
  | 'cert'
  | 'support'
  | 'live'
  | 'chevronLeft'
  | 'chevronRight'
  | 'chevronDown'
  | 'arrowRight'
  | 'star'
  | 'check'
  | 'lock'
  | 'refresh'
  | 'error'
  | 'user'
  | 'globe'
  | 'grid'
  | 'profile'
  | 'sparkles';

const PATHS: Record<HomeIconName, string[]> = {
  logo: ['M12 2l8 4v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10V6z', 'm9 12 2 2 4-5'],
  search: ['M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14z', 'M20 20l-4-4'],
  cart: ['M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 7H6', 'M10 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z', 'M18 20a1 1 0 1 0 0-2 1 1 0 0 0 0 2z'],
  bell: ['M6 8a6 6 0 1 1 12 0c0 5 2 6 2 6H4s2-1 2-6', 'M10 20a2 2 0 0 0 4 0'],
  menu: ['M4 6h16M4 12h16M4 18h16'],
  close: ['M6 6l12 12M18 6L6 18'],
  shield: ['M12 3 20 6v5c0 5.25-3.4 8.2-8 10-4.6-1.8-8-4.75-8-10V6l8-3Z', 'm9 12 2 2 4-5'],
  home: ['m3 11 9-8 9 8v9a2 2 0 0 1-2 2h-4v-7H9v7H5a2 2 0 0 1-2-2z'],
  book: ['M5 4.5h10.5A2.5 2.5 0 0 1 18 7v12.5H7.5A2.5 2.5 0 0 1 5 17V4.5Z', 'M5 17a2.5 2.5 0 0 1 2.5-2.5H18'],
  ebook: ['M7 3.5h10a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1Z', 'M10 7h4', 'M10 11h4'],
  course: ['m3 8 9-4 9 4-9 4-9-4Z', 'M7 10v4c0 1.7 2.2 3 5 3s5-1.3 5-3v-4'],
  bundle: ['M12 3v18', 'M3 7.5h18', 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z'],
  code: ['m8 8-4 4 4 4', 'm16 8 4 4-4 4', 'm13 5-2 14'],
  briefcase: ['M3 8h18v11H3z', 'M9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2', 'M3 13h18'],
  mind: ['M12 3a5 5 0 0 0-5 5v1a4 4 0 0 0 0 8v2h10v-2a4 4 0 0 0 0-8V8a5 5 0 0 0-5-5Z', 'M9 12h6', 'M12 9v6'],
  spark: ['m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z', 'm18 16 .8 2.2L21 19l-2.2.8L18 22l-.8-2.2L15 19l2.2-.8L18 16Z'],
  gift: ['M4 10h16v10H4z', 'M12 10v10', 'M3 7h18v3H3z', 'M12 7C9 7 8 5 8 4a2 2 0 0 1 4 0c0-1 1-2 3-2a2 2 0 0 1 0 4h-3'],
  library: ['M4 4h6v16H4z', 'M12 4h8v16h-8z', 'M14 8h4', 'M14 12h4'],
  wishlist: ['M12 20s-7-4.4-7-10a4 4 0 0 1 7-2 4 4 0 0 1 7 2c0 5.6-7 10-7 10Z'],
  orders: ['M6 3h12v18H6z', 'M9 8h6', 'M9 12h6', 'M9 16h4'],
  cert: ['M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12z', 'm9 14-1 7 4-2 4 2-1-7'],
  support: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M9.5 9a2.5 2.5 0 1 1 4 2c-1 .7-1.5 1.2-1.5 2.5', 'M12 17h.01'],
  live: ['M4 5h16v11H4z', 'm9 9 4 2.5L9 14z', 'M8 20h8'],
  chevronLeft: ['m15 18-6-6 6-6'],
  chevronRight: ['m9 18 6-6-6-6'],
  chevronDown: ['m6 9 6 6 6-6'],
  arrowRight: ['M5 12h14', 'm12 5 7 7-7 7'],
  star: ['m12 3 2.7 5.7 6.3.9-4.6 4.4 1.1 6.2L12 17.3 6.5 20.2l1.1-6.2L3 9.6l6.3-.9L12 3Z'],
  check: ['m5 12 4 4 10-10'],
  lock: ['M6 10h12v10H6z', 'M8 10V7a4 4 0 0 1 8 0v3'],
  refresh: ['M20 11a8 8 0 0 0-14.7-4', 'M4 4v4h4', 'M4 13a8 8 0 0 0 14.7 4', 'M20 20v-4h-4'],
  error: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 8v5', 'M12 16h.01'],
  user: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21a8 8 0 0 1 16 0'],
  globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M3 12h18', 'M12 3c2.5 2.4 3.8 5.4 3.8 9s-1.3 6.6-3.8 9c-2.5-2.4-3.8-5.4-3.8-9S9.5 5.4 12 3Z'],
  grid: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
  profile: ['M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M4 21a8 8 0 0 1 16 0'],
  sparkles: ['m12 3 1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8L12 3Z'],
};

export function HomeIcon({
  name,
  size = 18,
  className,
}: {
  name: HomeIconName;
  size?: number;
  className?: string;
}) {
  const paths = PATHS[name] ?? PATHS.book;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {paths.map((d, index) => (
        <path key={index} d={d} />
      ))}
    </svg>
  );
}

export default HomeIcon;
