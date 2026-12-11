const P: Record<string, string> = {
  walk: 'M13 4.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM9 22l2-7 3 3v6M7 12l2-4 4-1 3 4 3 1M11 15l-1-4',
  smoke: 'M3 16h14v3H3zM20 16v3M17 8c0-2 2-2 2-4M20 8c0-2 2-2 2-4',
  drink: 'M8 2h8l-1 9a3 3 0 0 1-6 0L8 2ZM12 14v6M8 22h8',
  food: 'M4 3v8a3 3 0 0 0 3 3v8M7 3v6M10 3v8M17 22V3c2 1 3 4 3 8h-3',
  health: 'M12 21s-8-5.5-8-11a4.5 4.5 0 0 1 8-2.8A4.5 4.5 0 0 1 20 10c0 5.5-8 11-8 11ZM9 11h6M12 8v6',
  pill: 'M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7l-7 7ZM7 10l7 7',
  mind: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01',
  home: 'M3 11 12 3l9 8M5 10v10h14V10M10 20v-6h4v6',
  muscle: 'M4 15c2-4 5-6 9-6M13 9l3-4 3 2-2 4M4 15c3 3 9 4 15 0',
  scale: 'M4 20h16l-2-13H6L4 20ZM9 11a3 3 0 0 1 6 0',
  skin: 'M7 3v8M7 21v-6M17 3v18M4 11h6M14 7h6',
  car: 'M5 17h14l-1.5-6h-11L5 17ZM7 17v2M17 17v2M8 11l1.5-4h5L16 11',
  drop: 'M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11Z',
  glasses: 'M6 15a3 3 0 1 0 0-.01M18 15a3 3 0 1 0 0-.01M9 15h6M3 15l1-6h3M21 15l-1-6h-3',
  lift: 'M6 20h12M8 20V10h8v10M12 10V4M9 7l3-3 3 3',
  alert: 'M12 3 2 20h20L12 3ZM12 10v4M12 17h.01',
  calendar: 'M4 5h16v15H4zM4 10h16M8 3v4M16 3v4',
  doc: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  phone: 'M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z',
}

export function Icon({ name, size = 22 }: { name: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={P[name] ?? P.doc} />
    </svg>
  )
}
