import React, { createContext, useContext, useEffect, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import './ThemeProvider.css';

const MODE_KEY = 'pathfolio.themeMode';
const ACCENT_KEY = 'pathfolio.themeAccent';

export const ACCENTS = [
  { id: 'forest', label: 'Forest', lightBg: '#FBF9F5', darkBg: '#0E1411', light: '#264E36', dark: '#6CA682' },
  { id: 'monochrome', label: 'Monochrome', lightBg: '#F8F8F7', darkBg: '#0B0B0B', light: '#161616', dark: '#E4E4E4' },
  { id: 'midnight', label: 'Midnight', lightBg: '#F7F9FC', darkBg: '#0D121A', light: '#274264', dark: '#84A9D8' },
  { id: 'espresso', label: 'Espresso', lightBg: '#FCF9F4', darkBg: '#14100D', light: '#5C3D2E', dark: '#CFA182' }
];

const ThemeContext = createContext(null);

function resolveTheme(mode) {
  if (mode === 'light' || mode === 'dark') return mode;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem(MODE_KEY) || 'system');
  const [accent, setAccent] = useState(() => localStorage.getItem(ACCENT_KEY) || 'forest');
  const [resolved, setResolved] = useState(() => resolveTheme(localStorage.getItem(MODE_KEY) || 'system'));

  useEffect(() => {
    const apply = () => {
      const next = resolveTheme(mode);
      document.documentElement.dataset.theme = next;
      document.documentElement.dataset.accent = accent;
      setResolved(next);
    };
    apply();
    localStorage.setItem(MODE_KEY, mode);
    localStorage.setItem(ACCENT_KEY, accent);
    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    if (mode === 'system' && mq) {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
    return undefined;
  }, [mode, accent]);

  return (
    <ThemeContext.Provider value={{ mode, resolved, setMode, accent, setAccent }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}

export function AppearancePicker() {
  const ctx = useTheme();
  if (!ctx) return null;
  const { mode, resolved, setMode, accent, setAccent } = ctx;
  const isDark = resolved === 'dark';
  const modes = [
    ['system', 'System', Monitor],
    ['light', 'Light', Sun],
    ['dark', 'Dark', Moon]
  ];
  return (
    <div className="pf-appearance">
      <div className="pf-appearance-row">
        <span className="pf-appearance-label">Theme mode</span>
        <div className="pf-theme-segment" role="group" aria-label="Theme mode">
          {modes.map(([id, label, Icon]) => (
            <button
              key={id}
              type="button"
              className={mode === id ? 'is-active' : ''}
              onClick={() => setMode(id)}
              aria-pressed={mode === id}
            >
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      </div>

      <div className="pf-accent-grid" role="group" aria-label="Color palette">
        {ACCENTS.map(item => {
          const active = accent === item.id;
          const bg = isDark ? item.darkBg : item.lightBg;
          const bar = isDark ? item.dark : item.light;
          return (
            <button
              key={item.id}
              type="button"
              className={`pf-accent-card${active ? ' is-active' : ''}`}
              onClick={() => setAccent(item.id)}
              aria-pressed={active}
            >
              <div className="pf-accent-swatch" style={{ background: bg }}>
                <span className="pf-accent-bar" style={{ background: bar }} />
                <span className="pf-accent-dot" style={{ background: bar }} />
              </div>
              <div className="pf-accent-meta">
                <span className="pf-accent-name">{item.label}</span>
                {active && <Check size={15} className="pf-accent-check" />}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
