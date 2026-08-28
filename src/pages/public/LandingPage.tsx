/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

// Typing animation phrases
const phrases = [
  "Save your money on theory exam printing.",
  "Save your time setting theory exams.",
  "Save your stress from endless theory grading.",
  "Let AI do all for you and your school.",
  "Detect plagiarism with AI Checker.",
  "Generate lesson notes & plans instantly."
];

// FAQ data
const faqItems = [
  { q: "What is JUST CBT AI?", a: "An enterprise-grade, AI-powered CBE platform built specifically for Nigerian exams – supports MCQ, theory, LaTeX, and WAEC/NECO standards." },
  { q: "How does anti-cheating work?", a: "Browser lock + system focus lock + tab switching prevention + copy/paste block + optional IP/geolocation restrictions." },
  { q: "How do I create questions?", a: "Upload PDF/DOCX/CSV, paste syllabus, or let AI generate from any topic. Also import from past exam history." },
  { q: "Can I customise grading rubrics?", a: "Yes – AI generates a rubric, and you can edit marks, add criteria, or manually override any grade." },
  { q: "Does it work without an existing school portal?", a: "Absolutely. JUST CBT AI acts as a standalone exam management system with student registration, gradebook, and transcripts." },
  { q: "What is the AI Checker feature?", a: "AI Checker detects plagiarism, flags AI-generated content, and provides detailed feedback reports on student answers to promote academic integrity." }
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [displayText, setDisplayText] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Typing effect
  useEffect(() => {
    const currentPhrase = phrases[phraseIndex];
    let timeout: ReturnType<typeof setTimeout> | undefined;

    if (!deleting && charIndex <= currentPhrase.length) {
      timeout = setTimeout(() => {
        setDisplayText(currentPhrase.slice(0, charIndex + 1));
        setCharIndex(charIndex + 1);
      }, 80);
    } else if (!deleting && charIndex > currentPhrase.length) {
      timeout = setTimeout(() => setDeleting(true), 1500);
    } else if (deleting && charIndex >= 0) {
      timeout = setTimeout(() => {
        setDisplayText(currentPhrase.slice(0, charIndex - 1));
        setCharIndex(charIndex - 1);
      }, 50);
    } else if (deleting && charIndex < 0) {
      setDeleting(false);
      setPhraseIndex((phraseIndex + 1) % phrases.length);
      setCharIndex(0);
    }

    return () => clearTimeout(timeout);
  }, [charIndex, deleting, phraseIndex]);

  // Close mobile menu when window resizes above mobile breakpoint
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024) {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Smooth scroll handler
  const handleSmoothScroll = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
    setMobileMenuOpen(false);
  };

  return (
    <main className="landing">
      {/* ============ NAVIGATION BAR ============ */}
      <nav className="navbar">
        <div className="container nav-container">
          <div className="logo">JUST CBT AI</div>
          <button 
            className="nav-toggle" 
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle menu"
          >
            <span>{mobileMenuOpen ? "✕" : "☰"}</span>
          </button>
          <div className={`nav-links ${mobileMenuOpen ? "open" : ""}`}>
            <a href="#features" onClick={(e) => handleSmoothScroll(e, 'features')}>Features</a>
            <a href="#ai-checker" onClick={(e) => handleSmoothScroll(e, 'ai-checker')}>AI Checker</a>
            <a href="#how-it-works" onClick={(e) => handleSmoothScroll(e, 'how-it-works')}>How It Works</a>
            <a href="#pricing" onClick={(e) => handleSmoothScroll(e, 'pricing')}>Pricing</a>
            <a href="#contact" onClick={(e) => handleSmoothScroll(e, 'contact')}>Contact</a>
          </div>
          <div className="nav-buttons">
            <button onClick={() => navigate('/login')} className="btn-outline-small">Login</button>
            <button onClick={() => navigate('/login')} className="btn-primary-small">Get Started</button>
          </div>
        </div>
      </nav>

      {/* ============ HERO SECTION ============ */}
      <section className="section hero-section" id="hero">
        <div className="container split-layout">
          <div className="split-content">
            <div className="badge">✨ AI-Powered Theory Grading Platform</div>
            <h1>
              <span className="typed-text">{displayText}</span>
              <span className="cursor">|</span>
            </h1>
            <p className="hero-subheadline">
              Built for Lecturers & Educators. Say goodbye to cheating and manual marking — generate, deliver, and auto‑grade your exams in minutes, be it Theory or OBJ.
            </p>
            <div className="hero-buttons">
              <button onClick={() => navigate('/login')} className="btn-primary">🚀 Get Started</button>
              <button className="btn-secondary" onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}>
                📄 How It Works
              </button>
            </div>
          </div>
          <div className="split-image">
            <div className="blob-shape">
              <img 
                src="/images/hero-illustration.png" 
                alt="AI Exam Engine interface showing question generation dashboard" 
                className="blob-image"
                onError={(e) => {
                  // Fallback if image doesn't load
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">🏛️</span>
                      <span class="blob-text">AI Exam Engine</span>
                    `;
                    parent.appendChild(fallback);
                  }
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ============ WHY SECTION ============ */}
      <section className="section why-section" id="why">
        <div className="container split-layout reverse">
          <div className="split-image">
            <div className="blob-shape wide-blob">
              <img 
                src="/images/secure-exam.png" 
                alt="Secure exam delivery with anti-cheat features" 
                className="blob-image"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">🔒</span>
                      <span class="blob-text">Secure Exam Delivery</span>
                    `;
                    parent.appendChild(fallback);
                  }
                }}
              />
            </div>
          </div>
          <div className="split-content">
            <div className="section-header">
              <h2>Why JUST CBT AI?</h2>
              <p className="subtitle">AI that empowers examiners — not replaces them.</p>
            </div>
            <div className="cards-grid">
              <div className="card">
                <div className="card-icon">🔒</div>
                <h3>PROTECT Anti-Cheat</h3>
                <p>Browser lock, tab switching blocked, copy/paste disabled, system focus mode, face-mismatch alerts.</p>
              </div>
              <div className="card">
                <div className="card-icon">🤖</div>
                <h3>AI Auto-Grading</h3>
                <p>NLP semantic grading for theory + MCQ. WAEC/NECO/University rubrics simulated. Lecturer override always available.</p>
              </div>
              <div className="card">
                <div className="card-icon">📚</div>
                <h3>AI Question Bank</h3>
                <p>Generate from syllabus, PDF, DOCX, CSV, or past history. 50 questions in 30 seconds.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ AI CHECKER SECTION ============ */}
      <section className="section ai-checker-section" id="ai-checker">
        <div className="container split-layout">
          <div className="split-content">
            <div className="badge">🧠 NEW FEATURE</div>
            <h2>AI Answer Checker & Plagiarism Detection</h2>
            <p className="hero-subheadline">
              Beyond auto-grading — our AI checks for plagiarism, AI-generated content, 
              and provides detailed feedback on student answers.
            </p>
            <div className="ai-features-grid">
              <div className="ai-feature-card">
                <div className="ai-card-icon">🔍</div>
                <h3>Plagiarism Detection</h3>
                <p>Compares student answers against the model answer and identifies copied content.</p>
              </div>
              <div className="ai-feature-card">
                <div className="ai-card-icon">🤖</div>
                <h3>AI Content Detection</h3>
                <p>Flags answers that appear to be AI-generated, promoting academic integrity.</p>
              </div>
              <div className="ai-feature-card">
                <div className="ai-card-icon">📊</div>
                <h3>Detailed Feedback Reports</h3>
                <p>Provides comprehensive reports with similarity scores and improvement suggestions.</p>
              </div>
              <div className="ai-feature-card">
                <div className="ai-card-icon">⚡</div>
                <h3>Real-Time Analysis</h3>
                <p>Instant feedback on student submissions, helping them learn and improve faster.</p>
              </div>
            </div>
          </div>
          <div className="split-image">
            <div className="blob-shape">
              <img 
                src="/images/ai-checker-dashboard.jpg" 
                alt="AI Checker dashboard showing plagiarism detection results" 
                className="blob-image"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">🧠</span>
                      <span class="blob-text">AI Checker Dashboard</span>
                    `;
                    parent.appendChild(fallback);
                  }
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ============ HOW IT WORKS ============ */}
      <section className="section steps-section" id="how-it-works">
        <div className="container">
          <div className="section-header text-center">
            <h2>How It Works — 3 Simple Steps</h2>
          </div>
          <div className="steps-grid">
            <div className="step-card">
              <div className="step-number">1</div>
              <h3>📝 Create / Upload Content</h3>
              <p>Upload syllabus, PDFs, CSV, or let AI generate 50 MCQs/theory questions instantly.</p>
            </div>
            <div className="step-card">
              <div className="step-number">2</div>
              <h3>⚙️ Configure Your Exam</h3>
              <p>Choose question mix (MCQ + theory), shuffle options, set timers, enable PROTECT anti-cheat rules.</p>
            </div>
            <div className="step-card">
              <div className="step-number">3</div>
              <h3>🎯 Deliver & Auto-Grade</h3>
              <p>Students take secure randomised exams. AI auto-grades, provides transparent feedback, lecturer final review.</p>
            </div>
          </div>
        </div>
      </section>

      {/* ============ FEATURES SECTION ============ */}
      <section className="section features-section" id="features">
        <div className="container split-layout">
          <div className="split-content">
            <div className="section-header">
              <h2>Core Features</h2>
            </div>
            <div className="features-grid">
              <div className="feature-card">
                <h3>🧠 AI Question Bank</h3>
                <p>Generate from documents, syllabus, CSV, or past history. Intelligent tagging by topic, difficulty, Bloom's taxonomy.</p>
              </div>
              <div className="feature-card">
                <h3>🛡️ Secure Anti-Cheat</h3>
                <p>PROTECT Mode: tab switching blocked, system focus lock, screen monitoring, copy/paste disabled.</p>
              </div>
              <div className="feature-card">
                <h3>📊 Auto-Grading + Rubrics</h3>
                <p>AI evaluates theory + MCQ with WAEC/NECO/university rubrics. Lecturer override always available.</p>
              </div>
              <div className="feature-card">
                <h3>🎲 Randomised Exam Views</h3>
                <p>Every student gets unique question combinations and ordering — no two exams identical.</p>
              </div>
              <div className="feature-card">
                <h3>📖 Lesson Notes & Plans</h3>
                <p>One-click generation of structured lesson notes and weekly lesson plans aligned with Nigerian curriculum.</p>
              </div>
              <div className="feature-card">
                <h3>📈 Analytics & Feedback</h3>
                <p>Detailed score breakdown, item analysis, and personalised student feedback.</p>
              </div>
            </div>
          </div>
          <div className="split-image">
            <div className="blob-shape wide-blob">
              <img 
                src="/images/features-dashboard.jpg" 
                alt="Features dashboard showing exam creation interface" 
                className="blob-image"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">📊</span>
                      <span class="blob-text">Feature Dashboard</span>
                    `;
                    parent.appendChild(fallback);
                  }
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ============ IMPACT SECTION ============ */}
      <section className="section impact-section">
        <div className="container split-layout reverse">
          <div className="split-image">
            <div className="blob-shape">
              <img 
                src="/images/teacher-control.png" 
                alt="Teacher control panel showing grade override interface" 
                className="blob-image"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">👩‍🏫</span>
                      <span class="blob-text">Teacher Control</span>
                    `;
                    parent.appendChild(fallback);
                  }
                }}
              />
            </div>
          </div>
          <div className="split-content">
            <div className="section-header">
              <h2>Why It Matters</h2>
            </div>
            <div className="impact-grid">
              <div className="impact-card">
                <h3>👩‍🏫 For Lecturers</h3>
                <ul>
                  <li>✔ Instant question creation (95% time saved)</li>
                  <li>✔ AI reduces marking by 90%</li>
                  <li>✔ Zero cheating incidents</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>🎓 For Students</h3>
                <ul>
                  <li>✔ Fair, randomised assessments</li>
                  <li>✔ Instant feedback on theory answers</li>
                  <li>✔ Secure, distraction-free environment</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>🏛️ For Institutions</h3>
                <ul>
                  <li>✔ Trustworthy exam delivery</li>
                  <li>✔ Scalable (10,000+ concurrent users)</li>
                  <li>✔ Full audit trails & malpractice reduction</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ AI POWERED SECTION ============ */}
      <section className="section split-section">
        <div className="container split-layout">
          <div className="split-content">
            <h2>AI-Powered, Lecturer-Controlled</h2>
            <ul className="feature-list">
              <li>✓ AI creates marking guides and model answers</li>
              <li>✓ You review, adjust rubrics, and override any grade</li>
              <li>✓ You decide final marks and publish results</li>
              <li>✓ Full teacher-centric control — no black boxes</li>
            </ul>
          </div>
          <div className="split-image">
            <div className="blob-shape">
              <img 
                src="/images/ai-powered.jpg" 
                alt="AI-powered teacher control panel" 
                className="blob-image"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">⚙️</span>
                      <span class="blob-text">Teacher Control Panel</span>
                    `;
                    parent.appendChild(fallback);
                  }
                }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ============ BUILT FOR ALL EDUCATORS ============ */}
      <section className="section educators-section">
        <div className="container">
          <div className="section-header text-center">
            <h2>Built for All Educators</h2>
          </div>
          <div className="use-cases">
            <span>🏛️ University Exams (Federal/Private)</span>
            <span>📚 Secondary School Tests (WAEC/NECO)</span>
            <span>📝 Continuous Assessments (CATs)</span>
            <span>🎯 Practice Tests & Mock Exams</span>
            <span>💼 Professional Certification Bodies</span>
          </div>
        </div>
      </section>

      {/* ============ TESTIMONIALS ============ */}
      <section className="section testimonials-section">
        <div className="container">
          <div className="section-header text-center">
            <h2>What Educators Say</h2>
          </div>
          <div className="testimonials-grid">
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"JUST CBT AI saved me 15+ hours per exam cycle and completely stopped cheating in my 400-level class."</p>
              <cite>— Prof. Adewale, Computer Science, UNILAG</cite>
            </div>
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"My SSS3 students now take secure maths exams with LaTeX support – the auto-grading is incredibly accurate."</p>
              <cite>— Mrs. Okafor, Mathematics, Abuja</cite>
            </div>
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"The randomised question sets eliminated exam malpractice completely. Best investment our school made."</p>
              <cite>— Dr. Bello, Exam Officer, Lagos</cite>
            </div>
          </div>
        </div>
      </section>

      {/* ============ PRICING ============ */}
      <section className="section pricing-section" id="pricing">
        <div className="container">
          <div className="section-header text-center">
            <h2>Simple, Transparent Pricing</h2>
          </div>
          <div className="pricing-grid">
            <div className="pricing-card">
              <h3>👤 Lecturer (Individual)</h3>
              <p className="price">5 free credits on signup</p>
              <ul>
                <li>₦1,000 for 4 credits</li>
                <li>₦5,000 for 25 credits</li>
                <li>₦10,000 for 60 credits</li>
                <li>Email support</li>
              </ul>
              <button onClick={() => navigate('/login')} className="btn-outline">Get Started</button>
            </div>
            <div className="pricing-card featured">
              <h3>🏫 Secondary School</h3>
              <p className="price">₦60,000 <span>per term (90 days)</span></p>
              <ul>
                <li>Up to 50 lecturers</li>
                <li>100 credits per lecturer</li>
                <li>Full PROTECT anti-cheat</li>
                <li>Lesson notes & plans generation</li>
                <li>Export PDF/Word/Excel</li>
                <li>Email + Phone support (9-5)</li>
              </ul>
              <button onClick={() => navigate('/login')} className="btn-primary">Contact Sales</button>
            </div>
            <div className="pricing-card">
              <h3>🏛️ University / Institution</h3>
              <p className="price">₦400,000 <span>per year</span></p>
              <ul>
                <li>Up to 200 lecturers</li>
                <li>500 credits per lecturer</li>
                <li>Unlimited students</li>
                <li>24/7 priority support</li>
                <li>2 free training sessions</li>
                <li>Data migration included</li>
              </ul>
              <button onClick={() => navigate('/login')} className="btn-outline">Contact Sales</button>
            </div>
          </div>
        </div>
      </section>

      {/* ============ FAQ ============ */}
      <section className="section faq-section">
        <div className="container">
          <div className="section-header text-center">
            <h2>Frequently Asked Questions</h2>
          </div>
          <div className="faq-list">
            {faqItems.map((item, idx) => (
              <div key={idx} className="faq-item">
                <button className="faq-question" onClick={() => setOpenFaq(openFaq === idx ? null : idx)}>
                  {item.q} <span>{openFaq === idx ? "−" : "+"}</span>
                </button>
                <div className={`faq-answer ${openFaq === idx ? "open" : ""}`}>{item.a}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ CONTACT ============ */}
      <section className="section contact-section" id="contact">
        <div className="container split-layout reverse">
          <div className="split-image">
            <div className="blob-shape">
              <img 
                src="/images/contact-support.jpg" 
                alt="Customer support team illustration" 
                className="blob-image"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">💬</span>
                      <span class="blob-text">Get in Touch</span>
                    `;
                    parent.appendChild(fallback);
                  }
                }}
              />
            </div>
          </div>
          <div className="split-content contact-form">
            <h2>Get Support</h2>
            <form onSubmit={(e) => e.preventDefault()}>
              <input type="text" placeholder="Full Name" aria-label="Your name" />
              <input type="email" placeholder="Email Address" aria-label="Your email address" />
              <select aria-label="Institution type">
                <option>Secondary School</option>
                <option>University</option>
                <option>Polytechnic</option>
                <option>Other</option>
              </select>
              <textarea placeholder="Your Message" rows={4} aria-label="Your message"></textarea>
              <button type="submit" className="btn-primary">Send Message</button>
            </form>
            <div className="contact-info">
              📧 hello@justcbt.ai | 📞 +234 (0) 123 456 7890
            </div>
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <h3>JUST CBT AI</h3>
              <p>Secure, AI-driven exams for Nigeria.</p>
            </div>
            <div>
              <h4>Product</h4>
              <a href="#features" onClick={(e) => handleSmoothScroll(e, 'features')}>Features</a>
              <a href="#ai-checker" onClick={(e) => handleSmoothScroll(e, 'ai-checker')}>AI Checker</a>
              <a href="#pricing" onClick={(e) => handleSmoothScroll(e, 'pricing')}>Pricing</a>
            </div>
            <div>
              <h4>Support</h4>
              <a href="#contact" onClick={(e) => handleSmoothScroll(e, 'contact')}>Contact</a>
              <a href="#">Help Center</a>
              <a href="#">API Docs</a>
            </div>
            <div>
              <h4>Legal</h4>
              <a href="#">Terms of Service</a>
              <a href="#">Privacy Policy</a>
              <a href="#">Compliance</a>
            </div>
          </div>
          <div className="footer-bottom">
            © 2026 JUST CBT AI – Built for Nigerian academic integrity. All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
}