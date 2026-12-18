import { useState } from 'react';
import { Menu, Moon, Sun, Volume2, VolumeX, X } from 'lucide-react';
import type { AppPrefs, RouteView } from '../types';

interface HeaderProps {
  activeView: RouteView;
  prefs: AppPrefs;
  onNavigate: (view: RouteView) => void;
  onTogglePref: (key: 'showRomaji' | 'soundEnabled' | 'theme') => void;
}

const NAV_ITEMS: { id: RouteView; label: string }[] = [
  { id: 'trilha', label: 'Trilha' },
  { id: 'kana', label: 'Kana & Kanji' },
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'progresso', label: 'Progresso' },
];

export function Header({ activeView, prefs, onNavigate, onTogglePref }: HeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleNav = (view: RouteView) => {
    setMenuOpen(false);
    onNavigate(view);
  };

  return (
    <header className="app-header">
      <div className="app-header-inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => handleNav('trilha')}
          aria-label="Voltar para a trilha"
        >
          <span className="brand-seal" aria-hidden="true">言</span>
          <span className="brand-name">Koto</span>
          <span className="brand-sub">Curso de Japonês</span>
        </button>

        <nav className={`main-nav ${menuOpen ? 'open' : ''}`} aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const isCurrent =
              activeView === item.id || (activeView === 'aula' && item.id === 'trilha');
            return (
              <button
                key={item.id}
                type="button"
                className={`nav-link ${isCurrent ? 'active' : ''}`}
                onClick={() => handleNav(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="header-controls">
          <button
            type="button"
            className={`icon-toggle ${prefs.showRomaji ? 'active' : ''}`}
            onClick={() => onTogglePref('showRomaji')}
            title={prefs.showRomaji ? 'Ocultar romaji' : 'Mostrar romaji'}
            aria-pressed={prefs.showRomaji}
          >
            Aa
          </button>
          <button
            type="button"
            className={`icon-toggle ${prefs.soundEnabled ? 'active' : ''}`}
            onClick={() => onTogglePref('soundEnabled')}
            title={prefs.soundEnabled ? 'Desativar efeitos sonoros' : 'Ativar efeitos sonoros'}
            aria-label={prefs.soundEnabled ? 'Desativar efeitos sonoros' : 'Ativar efeitos sonoros'}
            aria-pressed={prefs.soundEnabled}
          >
            {prefs.soundEnabled ? <Volume2 size={15} strokeWidth={1.8} /> : <VolumeX size={15} strokeWidth={1.8} />}
          </button>
          <button
            type="button"
            className="icon-toggle"
            onClick={() => onTogglePref('theme')}
            title={prefs.theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
            aria-label={prefs.theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
          >
            {prefs.theme === 'dark' ? <Sun size={15} strokeWidth={1.8} /> : <Moon size={15} strokeWidth={1.8} />}
          </button>
          <button
            type="button"
            className="icon-toggle mobile-menu-btn"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Abrir menu de navegação"
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={16} strokeWidth={1.8} /> : <Menu size={16} strokeWidth={1.8} />}
          </button>
        </div>
      </div>
    </header>
  );
}
