/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

// Typing animation phrases
const phrases = [
  "Autograde Theory Exams in Minutes.",
  "Save money on theory exam printing.",
  "Generate MCQs and Theory Exams in seconds.",
  "Generate Lesson Notes & Plans in Seconds.",
  "Stop Student Cheating Instantly.",
  "Save hours grading exams manually.",
  "Get AI feedbacks/comments for students."
];

// FAQ data
const faqItems = [
  { q: "How does JUST CBT AI help my school save money?", a: "Our platform completely eliminates the need to print and manually distribute theory exam papers and answer sheets. You generate a digital exam once, and every student takes it on their own device. This cuts printing costs by over 80%." },
  { q: "How does the auto-grading work?", a: "AI automatically grades both MCQ and Theory exams instantly. For Theory, we use WAEC/NECO standard rubrics. Teachers can review, adjust, and override any grade before results are published." },
  { q: "How does anti-cheating work?", a: "We built PROTECT mode: browser lock, system focus lock, tab switching prevention, copy/paste block, and random question ordering so no two students get the same exam at the same time." },
  { q: "Can I customize the grading system?", a: "Yes. We support American (A-F), British, WAEC (A1-F9), or fully Custom grading scales. You can set your CA (Continuous Assessment) weights to match your school's exact rules." },
  { q: "Can teachers generate lesson notes and plans?", a: "Absolutely. Our AI generates structured lesson notes and weekly lesson plans based on the Nigerian curriculum in just one click, saving teachers hours of prep time." },
  { q: "Can the school admin monitor teacher workloads?", a: "Yes. Admin dashboards provide deep insights into how many classes, subjects, and students each teacher is handling, so you can balance workloads effectively." }
];

export default function LandingPage() {
  const navigate = useNavigate();
  const [displayText, setDisplayText] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [formStatus, setFormStatus] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);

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

  // Real Contact Form Submission
  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormLoading(true);
    setFormStatus(null);

    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      // Using FormSubmit.co to send emails without a backend
      const response = await fetch(`https://formsubmit.co/ajax/${formData.get('email')}`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          name: formData.get('name'),
          email: formData.get('email'),
          institution: formData.get('institution'),
          message: formData.get('message')
        })
      });

      if (response.ok) {
        setFormStatus('success');
        form.reset();
      } else {
        setFormStatus('error');
      }
    } catch (error) {
      console.error('Contact form error:', error);
      setFormStatus('error');
    } finally {
      setFormLoading(false);
      setTimeout(() => setFormStatus(null), 5000);
    }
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
            <a href="#why" onClick={(e) => handleSmoothScroll(e, 'why')}>Why Us</a>
            <a href="#how-it-works" onClick={(e) => handleSmoothScroll(e, 'how-it-works')}>How It Works</a>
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
            <div className="badge">🏫 Built for Secondary Schools & Colleges</div>
            <h1>
              <span className="typed-text">{displayText}</span>
              <span className="cursor">|</span>
            </h1>
            <p className="hero-subheadline">
              The all-in-one Exam Management System for School Admins, Teachers, Students, and Parents. 
              Generate, assign, and auto-grade exams in minutes — both Theory or MCQs.
              Say goodbye to theory exam printing, manual grading, and student cheating.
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
                  const target = e.target as HTMLImageElement;
                  target.style.display = 'none';
                  const parent = target.parentElement;
                  if (parent) {
                    const fallback = document.createElement('div');
                    fallback.className = 'blob-placeholder';
                    fallback.innerHTML = `
                      <span class="blob-icon">🏫</span>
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
              <p className="subtitle">The ultimate toolkit for modern secondary school management.</p>
            </div>
            <div className="cards-grid">
              <div className="card">
                <div className="card-icon">💰</div>
                <h3>Reduce Printing Costs</h3>
                <p>Stop buying papers and ink for theory exams. Our platform digitizes everything, saving your school thousands every term.</p>
              </div>
              <div className="card">
                <div className="card-icon">🤖</div>
                <h3>AI Auto-Grading</h3>
                <p>Instantly grade both MCQs and Theory questions with WAEC/NECO rubrics. Teachers retain full control to review and override.</p>
              </div>
              <div className="card">
                <div className="card-icon">📚</div>
                <h3>AI Question Bank</h3>
                <p>Generate MCQs and Theory questions from your syllabus in seconds, or upload PDF/CSV and let AI organize them.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ FEATURES SECTION (Tailored to Secondary Schools) ============ */}
      <section className="section features-section" id="features">
        <div className="container split-layout">
          <div className="split-content">
            <div className="section-header">
              <h2>Core Features</h2>
              <p>Everything you need, all in one place.</p>
            </div>
            <div className="features-grid">
              <div className="feature-card">
                <h3>📖 Lesson Notes & Plans</h3>
                <p>One-click generation of structured lesson notes and weekly lesson plans aligned with the Nigerian curriculum.</p>
              </div>
              <div className="feature-card">
                <h3>💬 AI Feedback for Students</h3>
                <p>Generate meaningful, personalized comments on student performance to help them improve faster.</p>
              </div>
              <div className="feature-card">
                <h3>📊 Custom Grading System</h3>
                <p>Choose American, British, WAEC, Nigerian (A1-F9), or fully custom grading scales. Set your exact CA weights!</p>
              </div>
              <div className="feature-card">
                <h3>📈 Admin Workload Insights</h3>
                <p>See exactly what each teacher is doing. Track how many classes, subjects, and students they manage.</p>
              </div>
              <div className="feature-card">
                <h3>🛡️ Secure Anti-Cheat</h3>
                <p>PROTECT Mode: tab switching blocked, system focus lock, copy/paste disabled, and randomized exam views.</p>
              </div>
              <div className="feature-card">
                <h3>📲 Parent Access</h3>
                <p>Parents get a secure portal to see their children's results, grades, and teacher comments in real-time.</p>
              </div>
            </div>
          </div>
          <div className="split-image">
            <div className="blob-shape wide-blob">
              <img 
                src="/images/features-dashboard.png" 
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
              <p>Teacher inputs the subject and topic or uploads lesson notes, AI generates MCQs/Theory questions instantly.</p>
            </div>
            <div className="step-card">
              <div className="step-number">2</div>
              <h3>🎯 Assign & Deliver</h3>
              <p>Students take secure randomised exams on their devices. No two students see the same questions at the same time.</p>
            </div>
            <div className="step-card">
              <div className="step-number">3</div>
              <h3>📊 Autograde & AI Feedback</h3>
              <p>AI auto-grades, provides instant feedback, teacher reviews and generate results to students and parents</p>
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
                <h3>👩‍🏫 For School Admins</h3>
                <ul>
                  <li>✔ Drastically cut examination printing costs</li>
                  <li>✔ Track teacher workloads and performance</li>
                  <li>✔ Ensure zero cheating across the entire school</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>📚 For Teachers</h3>
                <ul>
                  <li>✔ Instant question & lesson note generation</li>
                  <li>✔ AI reduces manual marking by 90%</li>
                  <li>✔ Custom rubrics, CAs, and full grade override</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>🎓 For Students & Parents</h3>
                <ul>
                  <li>✔ Fair, randomised assessments</li>
                  <li>✔ Instant feedback on theory answers</li>
                  <li>✔ Parent portal shows real-time progress</li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============ TESTIMONIALS ============ */}
      <section className="section testimonials-section">
        <div className="container">
          <div className="section-header text-center">
            <h2>What School Leaders Say</h2>
          </div>
          <div className="testimonials-grid">
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"JUST CBT AI saved our school over ₦200,000 in printing costs for one term alone, and completely stopped cheating in our SSS3 exams."</p>
              <cite>— Mr. Adebayo, Principal, Lagos</cite>
            </div>
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"My teachers now generate their lesson plans and exams in minutes. The custom CA grading system matches our school rules perfectly."</p>
              <cite>— Mrs. Okonkwo, Academic Director, Abuja</cite>
            </div>
            <div className="testimonial-card">
              <div className="avatar"></div>
              <p>"The admin workload insights are a game-changer. I can finally see exactly what each teacher is doing in real-time."</p>
              <cite>— Dr. Bello, Proprietor, Ibadan</cite>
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

      {/* ============ CONTACT (Real Form) ============ */}
      <section className="section contact-section" id="contact">
        <div className="container split-layout reverse">
          <div className="split-image">
            <div className="blob-shape">
              <img 
                src="/images/contact-support.png" 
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
            <h2>Get Support / Request a Demo</h2>
            {formStatus === 'success' && (
              <div className="form-success" style={{ color: '#166534', padding: '10px', background: '#dcfce7', borderRadius: '8px', marginBottom: '16px' }}>
                ✅ Message sent successfully! We will get back to you shortly.
              </div>
            )}
            {formStatus === 'error' && (
              <div className="form-error" style={{ color: '#991b1b', padding: '10px', background: '#fee2e2', borderRadius: '8px', marginBottom: '16px' }}>
                ❌ Failed to send. Please try again or call us directly.
              </div>
            )}
            <form onSubmit={handleContactSubmit}>
              <input type="hidden" name="_subject" value="New Inquiry from JUST CBT AI Landing Page" />
              <input type="text" name="name" placeholder="Full Name" aria-label="Your name" required />
              <input type="email" name="email" placeholder="Email Address" aria-label="Your email address" required />
              <select name="institution" aria-label="Institution type">
                <option value="">Select Institution Type</option>
                <option>Secondary School</option>
                <option>College</option>
                <option>Other</option>
              </select>
              <textarea name="message" placeholder="Your Message" rows={4} aria-label="Your message" required></textarea>
              <button type="submit" className="btn-primary" disabled={formLoading}>
                {formLoading ? 'Sending...' : 'Send Message'}
              </button>
            </form>
            <div className="contact-info">
              📞 <a href="tel:+2348130458020">+234 813 045 8020</a> | 💬 <a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer">WhatsApp Us</a>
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
              <p>Secure, AI-driven exams for Secondary Schools.</p>
            </div>
            <div>
              <h4>Product</h4>
              <a href="#features" onClick={(e) => handleSmoothScroll(e, 'features')}>Features</a>
              <a href="#why" onClick={(e) => handleSmoothScroll(e, 'why')}>Why Us</a>
              <a href="#how-it-works" onClick={(e) => handleSmoothScroll(e, 'how-it-works')}>How It Works</a>
            </div>
            <div>
              <h4>Support</h4>
              <a href="#contact" onClick={(e) => handleSmoothScroll(e, 'contact')}>Contact</a>
              <a href="#faq" onClick={(e) => handleSmoothScroll(e, 'faq')}>FAQ</a>
              <a href="#" target="_blank" rel="noopener noreferrer">Terms of Service</a>
              <a href="#" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
              <a href="#" target="_blank" rel="noopener noreferrer">Compliance</a>
            </div>
            <div>
              <h4>Connect</h4>
              <a href="tel:+2348130458020">📞 +234 813 045 8020</a>
              <a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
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