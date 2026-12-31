import { isAdmin, isRecruiter } from '../../app/config/roles';
import React, { useEffect, useRef, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../ui/Button';
import { useAuth } from '../../app/providers/AuthProvider';
import './Header.css';

export function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const { student, loading } = useAuth();
  const [portalOpen, setPortalOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuToggleRef = useRef(null);

  useEffect(() => {
    setMenuOpen(false);
    setPortalOpen(false);
  }, [location.pathname, location.search, location.hash]);

  const closeOnEscape = (event) => {
    if (event.key !== 'Escape') return;
    if (!menuOpen && !portalOpen) return;
    setMenuOpen(false);
    setPortalOpen(false);
    if (menuOpen) menuToggleRef.current?.focus();
    else event.currentTarget.querySelector('.pf-portal-menu__trigger')?.focus();
  };

  const scrollToSection = (e, sectionId) => {
    e.preventDefault();
    setMenuOpen(false);
    setPortalOpen(false);
    if (location.pathname !== '/') {
      navigate(`/#${sectionId}`);
      return;
    }
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    } else {
      navigate(`/#${sectionId}`);
    }
  };

  return (
    <header className="pf-header" onKeyDown={closeOnEscape}>
        <div className="container pf-header__inner">
          <Link to="/" className="pf-brand" aria-label="PathfolioApp Home">
            <div className="pf-brand__logo">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
                <path d="M6 6h10" />
                <path d="M6 10h10" />
                <path d="m14 14 2 2 4-4" />
              </svg>
            </div>
            <span className="pf-brand__name">Pathfolio<span className="pf-brand__sub">App</span></span>
          </Link>

          <button
            ref={menuToggleRef}
            type="button"
            className="pf-header__menu-toggle"
            aria-label={menuOpen ? 'Close navigation' : 'Open navigation'}
            aria-expanded={menuOpen}
            aria-controls="public-header-menu"
            onClick={() => { setMenuOpen(open => !open); setPortalOpen(false); }}
          >
            {menuOpen ? <X size={22} /> : <Menu size={22} />}
          </button>

          <div id="public-header-menu" className={`pf-header__menu${menuOpen ? ' is-open' : ''}`}>
            <nav className="pf-nav" aria-label="Main Navigation">
              <a href="#how-it-works" onClick={(e) => scrollToSection(e, 'how-it-works')} className="pf-nav__link">
                How it works
              </a>
              <a href="#your-journey" onClick={(e) => scrollToSection(e, 'your-journey')} className="pf-nav__link">
                Your journey
              </a>
              <a href="#privacy" onClick={(e) => scrollToSection(e, 'privacy')} className="pf-nav__link">
                Privacy
              </a>
              <a href="#meet-the-team" onClick={(e) => scrollToSection(e, 'meet-the-team')} className="pf-nav__link">
                Meet the team
              </a>
              <div className={`pf-portal-menu${portalOpen ? ' is-open' : ''}`} onMouseLeave={() => setPortalOpen(false)}>
                <button
                  type="button"
                  className="pf-nav__link pf-portal-menu__trigger"
                  aria-haspopup="true"
                  aria-expanded={portalOpen}
                  onClick={() => setPortalOpen(open => !open)}
                >
                  Portals
                </button>
                <div className="pf-portal-menu__items">
                  <button type="button" onClick={() => { setPortalOpen(false); navigate(student ? (student.onboarding?.completed ? '/dashboard' : '/onboarding') : '/signin'); }}>Student portal</button>
                  <button type="button" onClick={() => { setPortalOpen(false); navigate(isRecruiter(student) ? '/recruiter' : '/signin?portal=recruiter'); }}>Recruiter portal</button>
                  <button type="button" onClick={() => { setPortalOpen(false); navigate(isAdmin(student) ? '/admin' : '/signin?portal=admin'); }}>Admin portal</button>
                </div>
              </div>
            </nav>

            <div className="pf-header__actions">
              {!loading && (student ? <button type="button" onClick={() => navigate(student.onboarding?.completed ? '/dashboard' : '/onboarding')} className="pf-header__signin">{student.onboarding?.completed ? `Hi, ${student.personal.fullName.split(' ')[0]}` : 'Continue onboarding'}</button> : <button type="button" onClick={() => navigate('/signin')} className="pf-header__signin">Sign in</button>)}
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(student?.onboarding?.completed ? '/dashboard' : '/onboarding')}
              >
                {student?.onboarding?.completed ? 'Go to dashboard' : 'Begin your journey'}
              </Button>
            </div>
            </div>
          </div>
      </header>
    );
  }
