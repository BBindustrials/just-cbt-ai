/* eslint-disable react-hooks/set-state-in-effect */
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './Landing.css'; 

// Import Components
import Navbar from '../../components/Navbar';
import Hero from '../../components/Hero';
import WhySection from '../../components/WhySection';
import SolutionsSection from '../../components/SolutionsSection';
import HowItWorksSection from '../../components/HowItWorksSection';
import WhoIsItForSection from '../../components/WhoIsItFor';
import PilotSection from '../../components/PilotSection';
import FAQSection from '../../components/FAQSection';
import FinalCTASection from '../../components/FinalCTA';
import ContactSection from '../../components/ContactSection';
import Footer from '../../components/Footer';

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

export default function LandingPage() {
  const navigate = useNavigate();
  
  // Shared State
  const [displayText, setDisplayText] = useState("");
  const [phraseIndex, setPhraseIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  
  // Contact Form State
  const [formStatus, setFormStatus] = useState<string | null>(null);
  const [formLoading, setFormLoading] = useState(false);

  // Typing effect
  useEffect(() => {
    const currentPhrase = phrases[phraseIndex];
    let timeout: ReturnType<typeof setTimeout> | undefined;

    if (!deleting && charIndex < currentPhrase.length) {
      timeout = setTimeout(() => {
        setDisplayText(currentPhrase.slice(0, charIndex + 1));
        setCharIndex(charIndex + 1);
      }, 55);
    } else if (!deleting && charIndex >= currentPhrase.length) {
      timeout = setTimeout(() => setDeleting(true), 5000);
    } else if (deleting && charIndex > 0) {
      timeout = setTimeout(() => {
        setDisplayText(currentPhrase.slice(0, charIndex - 1));
        setCharIndex(charIndex - 1);
      }, 35);
    } else if (deleting && charIndex <= 0) {
      setDeleting(false);
      setPhraseIndex((phraseIndex + 1) % phrases.length);
      setCharIndex(0);
      timeout = setTimeout(() => setDisplayText(''), 300);
    }

    return () => clearTimeout(timeout);
  }, [charIndex, deleting, phraseIndex]);

  // Scroll listener for navbar
  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 20);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close mobile menu when window resizes above mobile breakpoint
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth > 1024) setMobileMenuOpen(false);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Handlers
  const handleSmoothScroll = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string) => {
    e.preventDefault();
    const target = document.getElementById(targetId);
    if (target) target.scrollIntoView({ behavior: 'smooth' });
    setMobileMenuOpen(false);
  };

  const handleGetStarted = () => navigate('/book-demo');
  const handleLogin = () => navigate('/login');

  // Contact Form Submit Handler
  const handleContactSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormLoading(true);
    setFormStatus(null);

    const form = e.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch('https://formsubmit.co/ajax/bbaitechofficial@gmail.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          _subject: 'New Inquiry from JustCBT Landing Page',
          _template: 'table',
          name: formData.get('name'),
          email: formData.get('email'),
          institution: formData.get('institution'),
          role: formData.get('role'),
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
      <Navbar 
        isScrolled={isScrolled} 
        mobileMenuOpen={mobileMenuOpen} 
        setMobileMenuOpen={setMobileMenuOpen} 
        handleSmoothScroll={handleSmoothScroll} 
        handleLogin={handleLogin} 
        handleGetStarted={handleGetStarted} 
      />
      
      <Hero 
        displayText={displayText} 
        handleGetStarted={handleGetStarted} 
      />
      
      <WhySection />
      <SolutionsSection />
      <HowItWorksSection />
      <WhoIsItForSection />
      <PilotSection />
      <FAQSection />
      <FinalCTASection handleGetStarted={handleGetStarted} />
      
      {/* Contact Section is now properly included and connected to the form logic */}
      <ContactSection 
        formStatus={formStatus} 
        formLoading={formLoading} 
        handleContactSubmit={handleContactSubmit} 
      />
      
      <Footer handleSmoothScroll={handleSmoothScroll} />
    </main>
  );
}