/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css';

// Typing animation phrases
const phrases = [
  "Create Exams in Minutes.",
  "Mark Theory Exams with AI.",
  "Generate MCQs & Theory Questions.",
  "Run Secure Online Exams.",
  "Save Thousands of Naira on Printing.",
  "Save Hours on Manual Marking.",
  "Get Instant AI Feedback for Students."
];

// FAQ data
const faqItems = [
  {
    q: "How does JustCBT help my school save money?",
    a: "JustCBT reduces the need to print examination papers, answer sheets, and booklets. Create a digital exam once and deliver it to students on their devices, helping your school significantly reduce examination printing costs."
  },
  {
    q: "How does the AI auto-grading work?",
    a: "AI automatically grades both MCQ and theory answers. For theory questions, grading can follow defined marking criteria and WAEC/NECO-style rubrics. Teachers can review, adjust, and override any AI-generated mark before results are published."
  },
  {
    q: "How does the anti-cheating system work?",
    a: "Our PROTECT Mode includes browser lockdown, system focus lock, tab-switching prevention, copy-and-paste restrictions, developer tools restrictions, and randomized question ordering to help reduce opportunities for cheating during online examinations."
  },
  {
    q: "Can I customize the grading system?",
    a: "Yes. JustCBT supports American (A–F), British, WAEC (A1–F9), Nigerian, and fully custom grading scales. You can also set your school's exact CA and examination weightings."
  },
  {
    q: "Can teachers generate examination questions?",
    a: "Yes. Teachers can generate MCQ and theory questions from their subject, class, and list of topics. They can also upload lesson notes and let AI generate relevant questions from the content."
  },
  {
    q: "Can teachers generate lesson notes and lesson plans?",
    a: "Absolutely. Our AI generates structured lesson notes and weekly lesson plans aligned with the Nigerian curriculum, helping teachers save valuable preparation time."
  },
  {
    q: "Does JustCBT work with our existing school curriculum?",
    a: "Yes. JustCBT is designed to support the Nigerian curriculum. Teachers can create content based on their subjects, classes, topics, and lesson notes while customizing assessments to fit their school's academic structure."
  },
  {
    q: "Can school administrators monitor teacher workloads?",
    a: "Yes. The admin dashboard provides insights into the classes, subjects, and students assigned to each teacher, helping school administrators monitor workloads and distribute responsibilities more effectively."
  },
  {
    q: "Can teachers review AI-generated marks?",
    a: "Yes. Teachers always retain the final say. They can review AI-generated marks, make corrections, override grades, and approve results before they are released to students or parents."
  },
  {
    q: "Can parents see their child's results?",
    a: "Yes. Parents can access their child's academic performance, results, and progress through the parent portal, based on the features enabled by the school."
  },
  {
    q: "Do students need a computer to take exams?",
    a: "No. JustCBT is designed to work on supported smartphones, tablets, and computers, giving schools flexibility in choosing the devices students use for examinations."
  },
  {
    q: "What happens if a student loses internet connection during an exam?",
    a: "JustCBT is designed to handle temporary connectivity interruptions as smoothly as possible. Depending on the school's configuration and the device being used, a student's exam progress can be preserved so they can continue when the connection is restored."
  }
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

    if (!deleting && charIndex < currentPhrase.length) {
      // Typing speed: 55ms per character
      timeout = setTimeout(() => {
        setDisplayText(currentPhrase.slice(0, charIndex + 1));
        setCharIndex(charIndex + 1);
      }, 55);
    } else if (!deleting && charIndex >= currentPhrase.length) {
      // HOLD FOR 5 SECONDS (5000ms) before deleting
      timeout = setTimeout(() => setDeleting(true), 5000);
    } else if (deleting && charIndex > 0) {
      // Deleting speed: 35ms per character (smooth)
      timeout = setTimeout(() => {
        setDisplayText(currentPhrase.slice(0, charIndex - 1));
        setCharIndex(charIndex - 1);
      }, 35);
    } else if (deleting && charIndex <= 0) {
      // Short pause before typing the next phrase
      setDeleting(false);
      setPhraseIndex((phraseIndex + 1) % phrases.length);
      setCharIndex(0);
      timeout = setTimeout(() => setDisplayText(''), 300);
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

  // Navigate handlers
  const handleGetStarted = () => {
    navigate('/book-demo');
  };

  const handleLogin = () => {
    navigate('/login');
  };

  const handleNavGetStarted = () => {
    navigate('/book-demo');
  };

  // Real Contact Form Submission
  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormLoading(true);
    setFormStatus(null);

    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch('https://formsubmit.co/ajax/bbaitechofficial@gmail.com', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          _subject: 'New Inquiry from JustCBT Landing Page',
          _template: 'table',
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
          <div className="logo" onClick={() => navigate('/')} style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <img src="/logo.png" alt="JustCBT Logo" style={{ width: '35px', height: '35px', objectFit: 'contain' }} />
            <span>JustCBT</span>
          </div>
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
            <button onClick={handleLogin} className="btn-outline-small">Login</button>
            <button onClick={handleNavGetStarted} className="btn-primary-small">Get Started</button>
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
              JustCBT is the AI-powered exam platform built for Nigerian schools. 
              Create MCQ and theory questions from your topics or lesson notes, 
              conduct secure online exams, and mark hundreds of scripts in minutes. 
              Reduce exam printing costs, save teachers hours of manual marking, 
              and strengthen examination security — all in one platform.
            </p>
            <div className="hero-buttons">
              <button onClick={handleGetStarted} className="btn-primary">🚀 Get Started</button>
              <button 
                className="btn-secondary" 
                onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              >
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
              <h2>Why JustCBT?</h2>
              <p className="subtitle">The ultimate toolkit for modern secondary school management.</p>
            </div>
            <div className="cards-grid">
              <div className="card">
                <div className="card-icon">💰</div>
                <h3>Reduce Printing Costs</h3>
                <p>Say goodbye to the cost and stress of printing theory exams, answer sheets, and booklets - helping your school save thousands of naira every term.</p>
              </div>
              <div className="card">
                <div className="card-icon">🤖</div>
                <h3>AI Auto-Grading</h3>
                <p>Instantly mark both MCQ and theory questions with AI. Teachers stay in full control, with the ability to review and override AI-generated marks.</p>
              </div>
              <div className="card">
                <div className="card-icon">📚</div>
                <h3>AI Question Bank</h3>
                <p>Generate MCQ and theory exam questions from your list of topics in seconds, or upload your lesson notes and let AI create the questions for you.</p>
              </div>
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
              <p>Everything you need, all in one place.</p>
            </div>
            <div className="features-grid">
              <div className="feature-card">
                <h3>📖 Lesson Notes & Plans</h3>
                <p>Generate structured lesson notes and weekly lesson plans in one click, aligned with the Nigerian curriculum.</p>
              </div>
              <div className="feature-card">
                <h3>📖 AI Question Bank</h3>
                <p>Generate hundreds of MCQ and theory questions in minutes using AI—from your list of topics or uploaded lesson notes.</p>
              </div>
              <div className="feature-card">
                <h3>📖 AI-Powered Grading</h3>
                <p>Mark hundreds of student scripts in minutes, covering both MCQs and theory questions, with customized performance feedback for each student.</p>
              </div>
              <div className="feature-card">
                <h3>🛡️ Secure Anti-Cheat</h3>
                <p>Block tab switching, lock system focus, disable copy and paste, restrict developer tools, and randomize exam views to help prevent cheating.</p>
              </div>
              <div className="feature-card">
                <h3>📊 Custom Grading System</h3>
                <p>Choose from American, British, WAEC, Nigerian (A1–F9), or fully custom grading scales. Set your exact CA and examination weightings.</p>
              </div>
              <div className="feature-card">
                <h3>💬 AI Report Card Comments</h3>
                <p>Generate meaningful, personalized comments on each student's performance for their report card.</p>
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
              <p>Enter the subject, topic, and class, or upload your lesson notes. AI instantly generates relevant MCQ and theory questions.</p>
            </div>
            <div className="step-card">
              <div className="step-number">2</div>
              <h3>🎯 Assign & Deliver</h3>
              <p>Assign the exam to your students and let them take it securely on their devices. Questions can be randomized so students receive different question sets.</p>
            </div>
            <div className="step-card">
              <div className="step-number">3</div>
              <h3>📊 Autograde & AI Feedback</h3>
              <p>AI automatically grades MCQ and theory answers, provides personalized performance feedback, and generates results for teachers, students, and parents. Teachers can review and adjust marks before results are released.</p>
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
                  <li>✔ Drastically reduce examination printing costs</li>
                  <li>✔ Track teacher workloads and performance</li>
                  <li>✔ Strengthen examination security and reduce cheating</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>📚 For Teachers</h3>
                <ul>
                  <li>✔ Generate questions and lesson notes instantly</li>
                  <li>✔ Reduce manual marking by up to 90%</li>
                  <li>✔ Use custom rubrics, CA weightings, and full mark overrides</li>
                </ul>
              </div>
              <div className="impact-card">
                <h3>🎓 For Students & Parents</h3>
                <ul>
                  <li>✔ Take fair, randomized assessments</li>
                  <li>✔ Receive instant feedback on theory answers</li>
                  <li>✔ Track academic progress through the parent portal</li>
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
              <p>"JustCBT saved our school over ₦200,000 in printing costs for one term alone, and completely stopped cheating in our SSS3 exams."</p>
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
      <section className="section faq-section" id="faq">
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
              <input type="hidden" name="_subject" value="New Inquiry from JustCBT Landing Page" />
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
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <img src="/logo.png" alt="JustCBT Logo" style={{ width: '30px', height: '30px', objectFit: 'contain' }} />
                <h3 style={{ margin: 0 }}>JustCBT</h3>
              </div>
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
              <a href="/terms-of-service" target="_blank" rel="noopener noreferrer">Terms of Service</a>
              <a href="/privacy-policy" target="_blank" rel="noopener noreferrer">Privacy Policy</a>
              <a href="/compliance" target="_blank" rel="noopener noreferrer">Compliance</a>
            </div>
            <div>
              <h4>Connect</h4>
              <a href="tel:+2348130458020">📞 +234 813 045 8020</a>
              <a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer">💬 WhatsApp</a>
            </div>
          </div>
          <div className="footer-bottom">
            © 2026 JustCBT – Built for Nigerian academic integrity. All rights reserved.
          </div>
        </div>
      </footer>
    </main>
  );
}