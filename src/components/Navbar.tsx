import { useNavigate } from 'react-router-dom';
import './Navbar.css';

interface NavbarProps {
  isScrolled: boolean;
  mobileMenuOpen: boolean;
  setMobileMenuOpen: (open: boolean) => void;
  handleSmoothScroll: (e: React.MouseEvent<HTMLAnchorElement>, id: string) => void;
  handleLogin: () => void;
  handleGetStarted: () => void;
}

export default function Navbar({ isScrolled, mobileMenuOpen, setMobileMenuOpen, handleSmoothScroll, handleLogin, handleGetStarted }: NavbarProps) {
  const navigate = useNavigate();

  return (
    <nav className={`navbar ${isScrolled ? 'scrolled' : 'transparent'}`}>
      <div className="container nav-container">
        <div className="logo" onClick={() => navigate('/')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
          <img src="/logo.png" alt="JustCBT Logo" style={{ width: '35px', height: '35px', objectFit: 'contain' }} />
          <span className={isScrolled ? 'logo-dark' : 'logo-light'}>JustCBT</span>
        </div>
        
        <button className="nav-toggle" onClick={() => setMobileMenuOpen(!mobileMenuOpen)} aria-label="Toggle menu">
          <span style={{ color: isScrolled ? '#172554' : '#ffffff' }}>{mobileMenuOpen ? "✕" : "☰"}</span>
        </button>

        {/* NAV LINKS & MOBILE BUTTONS */}
        <div className={`nav-links ${mobileMenuOpen ? "open" : ""} ${isScrolled ? 'links-dark' : 'links-light'}`}>
          <a href="#features" onClick={(e) => handleSmoothScroll(e, 'features')}>Features</a>
          <a href="#why" onClick={(e) => handleSmoothScroll(e, 'why')}>Why Us</a>
          <a href="#how-it-works" onClick={(e) => handleSmoothScroll(e, 'how-it-works')}>How It Works</a>
          <a href="#contact" onClick={(e) => handleSmoothScroll(e, 'contact')}>Contact</a>

          {/* MOBILE ONLY BUTTONS (Inside the dropdown) */}
          <div className="mobile-only-buttons">
            <button onClick={handleLogin} className="btn-outline-small btn-mobile-login">
              Login
            </button>
            <button onClick={handleGetStarted} className="btn-primary-small btn-mobile-cta">
              Get Started
            </button>
          </div>
        </div>

        {/* DESKTOP BUTTONS (Hidden on Mobile) */}
        <div className="desktop-buttons">
          <button onClick={handleLogin} className={`btn-outline-small ${isScrolled ? 'btn-outline-dark' : 'btn-outline-light'}`}>Login</button>
          <button onClick={handleGetStarted} className="btn-primary-small nav-cta">Get Started</button>
        </div>
      </div>
    </nav>
  );
}