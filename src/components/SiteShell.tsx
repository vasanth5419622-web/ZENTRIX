import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, LogOut, Menu, ShoppingBag, UserRound, X } from 'lucide-react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthProvider';
import { getCategories } from '../features/catalog/api';
import { errorMessage, requireSupabase, supabaseConfigured } from '../lib/supabase';
import type { Category } from '../types/database';

export function SiteShell() {
  const { user, profile } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const initialLocation = useRef(true);
  const [categories, setCategories] = useState<Category[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [signOutError, setSignOutError] = useState('');

  useEffect(() => {
    if (initialLocation.current) {
      initialLocation.current = false;
      if (location.pathname === '/' && location.hash === '#story') {
        navigate('/', { replace: true });
        window.scrollTo(0, 0);
      }
      return;
    }
    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      });
    }
  }, [location.hash, location.pathname, navigate]);

  useEffect(() => {
    if (!supabaseConfigured) return;
    getCategories().then(setCategories).catch((error: unknown) => console.error('Unable to load categories.', error));
  }, []);

  const closeMenu = () => setMenuOpen(false);

  async function signOut() {
    setSignOutError('');
    try {
      const { error } = await requireSupabase().auth.signOut();
      if (error) setSignOutError(errorMessage(error));
    } catch (cause) {
      setSignOutError(errorMessage(cause));
    }
  }

  return (
    <>
      <div className="announcement"><span>BUILT FOR THE NEXT PLAY</span><span>GEAR UP. GO BEYOND.</span></div>
      <header className="site-header">
        <Link className="brand" to="/" aria-label="ZENTRIX home" onClick={closeMenu}>ZENTRIX<span>.</span></Link>
        <button className="mobile-menu icon-button" aria-label={menuOpen ? 'Close menu' : 'Open menu'} onClick={() => setMenuOpen(!menuOpen)}>
          {menuOpen ? <X /> : <Menu />}
        </button>
        <nav className={menuOpen ? 'main-nav is-open' : 'main-nav'} aria-label="Main navigation">
          <NavLink to="/shop" onClick={closeMenu}>Shop all</NavLink>
          {categories.map((category) => <NavLink key={category.id} to={`/${category.slug}`} onClick={closeMenu}>{category.name}</NavLink>)}
          <NavLink to="/#story" onClick={closeMenu}>Our edge</NavLink>
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <Link className="header-account" to={profile?.role === 'admin' ? '/admin' : '/profile'} aria-label="Your account"><UserRound size={19} /><span>{profile?.role === 'admin' ? 'Admin' : 'Account'}</span></Link>
              <button className="header-signout" onClick={signOut} aria-label="Sign out"><LogOut size={17} /><span>Sign out</span></button>
            </>
          ) : <Link className="header-account" to="/login"><UserRound size={19} /><span>Sign in</span></Link>}
          <Link className="bag-link" to={user ? '/cart' : '/login'} aria-label="Shopping bag"><ShoppingBag size={19} /></Link>
        </div>
      </header>
      {signOutError && <div className="header-error" role="alert">{signOutError}</div>}
      {!supabaseConfigured && (
        <div className="setup-banner">
          Connect Supabase to load live products and account features. See the <strong>SETUP.md</strong> project guide.
        </div>
      )}
      <main><div key={location.pathname} className="page-transition"><Outlet /></div></main>
      <footer className="site-footer">
        <div className="footer-top">
          <div><Link className="brand brand-footer" to="/">ZENTRIX<span>.</span></Link><p>Gear up. Go beyond.</p></div>
          <div className="footer-links"><Link to="/shop">Shop all</Link><Link to="/orders">My orders</Link><Link to="/profile">Profile</Link><Link to="/#story">Our edge <ArrowUpRight size={14} /></Link></div>
        </div>
        <div className="footer-bottom"><span>© {new Date().getFullYear()} ZENTRIX. Built for the next play.</span><span>Performance starts here.</span></div>
      </footer>
    </>
  );
}
