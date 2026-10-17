import './Footer.css';

interface FooterProps {
  handleSmoothScroll: (e: React.MouseEvent<HTMLAnchorElement>, id: string) => void;
}

export default function Footer({ handleSmoothScroll }: FooterProps) {
  return (
    <footer className="footer">
      
      {/* BACKGROUND DECORATIONS */}
      <div className="footer-bg-decorations">
        <div className="footer-glow footer-glow-1"></div>
        <div className="footer-glow footer-glow-2"></div>
        <div className="footer-rays"></div>
        <div className="footer-deco-square footer-square-1"></div>
        <div className="footer-deco-square footer-square-2"></div>
        <div className="footer-deco-ring footer-ring-1"></div>
      </div>

      <div className="footer-relative-z">
        {/* TOP SECTION */}
        <div className="container footer-top">
          <div className="footer-brand">
            <div className="footer-logo">
              <img src="/logo.png" alt="JustCBT Logo" className="footer-logo-img" />
              <span>JustCBT</span>
            </div>
            <p className="footer-tagline">
              Secure, AI-driven exams for modern Nigerian schools. 
              Save hours marking, eliminate malpractice, and cut printing costs.
            </p>
            
            {/* Social Icons */}
            <div className="footer-socials">
              <a 
                href="https://www.youtube.com/channel/UCrCfAdEqSKpGOkKTRqBtN-g" 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="YouTube" 
                className="social-icon youtube"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>
                </svg>
              </a>
              <a 
                href="https://www.linkedin.com/company/109649006/" 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="LinkedIn" 
                className="social-icon linkedin"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>
                </svg>
              </a>
              <a 
                href="https://www.instagram.com/bb_aitech" 
                target="_blank" 
                rel="noopener noreferrer" 
                aria-label="Instagram" 
                className="social-icon instagram"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324zm0 10.162a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881z"/>
                </svg>
              </a>
            </div>
          </div>

          {/* Newsletter Form */}
          <div className="footer-newsletter">
            <h4>Get Updates</h4>
            <p>Join our newsletter for tips on modern school management and AI in education.</p>
            <form className="newsletter-form" onSubmit={(e) => e.preventDefault()}>
              <input type="email" placeholder="Enter your email" required />
              <button type="submit">Subscribe</button>
            </form>
          </div>
        </div>

        {/* MIDDLE SECTION */}
        <div className="container footer-middle">
          <div className="footer-links-grid">
            
            <div className="footer-column">
              <h5>Product</h5>
              <a href="#features" onClick={(e) => handleSmoothScroll(e, 'features')}>Features</a>
              <a href="#solutions" onClick={(e) => handleSmoothScroll(e, 'solutions')}>Solutions</a>
              <a href="#pilot" onClick={(e) => handleSmoothScroll(e, 'pilot')}>Pilot Program</a>
              <a href="#how-it-works" onClick={(e) => handleSmoothScroll(e, 'how-it-works')}>How It Works</a>
            </div>

            <div className="footer-column">
              <h5>Company</h5>
              <a href="#why" onClick={(e) => handleSmoothScroll(e, 'why')}>Why JustCBT</a>
              <a href="#who-is-it-for" onClick={(e) => handleSmoothScroll(e, 'who-is-it-for')}>Who It's For</a>
              <a href="#faq" onClick={(e) => handleSmoothScroll(e, 'faq')}>FAQ</a>
              <a href="#contact" onClick={(e) => handleSmoothScroll(e, 'contact')}>Contact Us</a>
            </div>

            <div className="footer-column">
              <h5>Legal</h5>
              <a href="/terms-of-service">Terms of Service</a>
              <a href="/privacy-policy">Privacy Policy</a>
              <a href="/compliance">Compliance</a>
              <a href="/data-security">Data Security</a>
            </div>

            <div className="footer-column">
              <h5>Contact</h5>
              <a href="tel:+2348130458020">📞 +234 813 045 8020</a>
              <a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer">💬 WhatsApp Us</a>
              <a href="mailto:hello@justcbt.com">✉️ hello@justcbt.com</a>
              <span className="footer-address">📍 Ekiti, Nigeria</span>
            </div>

          </div>
        </div>

        {/* BOTTOM SECTION */}
        <div className="footer-bottom">
          <div className="container footer-bottom-content">
            <p>© 2026 JustCBT. All rights reserved.</p>
            
            {/* NEW: Made by BB AITECH SOLUTIONS */}
            <div className="footer-credit">
              Made by{' '}
              <a 
                href="https://www.bbaitech.com" 
                target="_blank" 
                rel="noopener noreferrer"
              >
                BB AITECH SOLUTIONS
              </a>
            </div>

            <div className="footer-bottom-links">
              <a href="/terms-of-service">Terms</a>
              <a href="/privacy-policy">Privacy</a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}