import React, { createContext, useContext, useEffect, useState } from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';

const MODE_KEY = 'pathfolio.themeMode';
const ACCENT_KEY = 'pathfolio.themeAccent';

export const ACCENTS = [
  { id: 'forest', label: 'Forest', light: '#264E36', dark: '#6CA682' },
  { id: 'monochrome', label: 'Monochrome', light: '#161616', dark: '#E4E4E4' },
  { id: 'midnight', label: 'Midnight', light: '#274264', dark: '#84A9D8' },
  { id: 'espresso', label: 'Espresso', light: '#5C3D2E', dark: '#CFA182' }
];

const ThemeContext = createContext(null);

function resolveTheme(mode) {
  if (mode === 'light' || mode === 'dark') return mode;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(() => localStorage.getItem(MODE_KEY) || 'system');
  const [accent, setAccent] = useState(() => localStorage.getItem(ACCENT_KEY) || 'forest');

  useEffect(() => {
    const apply = () => {
      document.documentElement.dataset.theme = resolveTheme(mode);
      document.documentElement.dataset.accent = accent;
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
    <ThemeContext.Provider value={{ mode, setMode, accent, setAccent }}>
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
  const { mode, setMode, accent, setAccent } = ctx;
  const isDark = document.documentElement.dataset.theme === 'dark';
  const modes = [
    ['system', 'System', Monitor],
    ['light', 'Light', Sun],
    ['dark', 'Dark', Moon]
  ];
  return (
    <div style={{ display: 'grid', gap: '12px' }}>
      <div style={{ display: 'flex', gap: '6px', background: 'var(--bg-subtle)', padding: '4px', borderRadius: '10px', border: '1px solid var(--border-subtle)' }}>
        {modes.map(([id, label, Icon]) => (
          <button
            key={id}
            type="button"
            onClick={() => setMode(id)}
            aria-pressed={mode === id}
            style={{
              flex: 1,
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              padding: '8px 10px',
              borderRadius: '8px',
              border: 'none',
              fontSize: '0.86rem',
              fontWeight: 600,
              cursor: 'pointer',
              background: mode === id ? 'var(--bg-surface)' : 'transparent',
              color: mode === id ? 'var(--text-primary)' : 'var(--text-secondary)',
              boxShadow: mode === id ? 'var(--shadow-sm)' : 'none'
            }}
          >
            <Icon size={14} /> {label}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {ACCENTS.map(item => {
          const active = accent === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setAccent(item.id)}
              aria-pressed={active}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '7px',
                padding: '6px 12px',
                borderRadius: '999px',
                border: `1px solid ${active ? 'var(--color-primary)' : 'var(--border-subtle)'}`,
                background: active ? 'var(--color-primary-light)' : 'var(--bg-subtle)',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <span
                style={{
                  width: '12px',
                  height: '12px',
                  borderRadius: '50%',
                  background: isDark ? item.dark : item.light,
                  border: '1px solid rgba(128,128,128,0.25)'
                }}
              />
              {item.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
