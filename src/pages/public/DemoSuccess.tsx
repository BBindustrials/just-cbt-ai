// DemoSuccess.tsx
import { useNavigate } from 'react-router-dom';
import './DemoSuccess.css';

const DemoSuccess = () => {
  const navigate = useNavigate();

  return (
    <div className="demo-success-page">
      <div className="demo-success-container">
        <div className="success-icon">🎉</div>
        <h1>Demo Request Submitted!</h1>
        <p>
          Thank you for your interest in JustCBT. We have received your institution details 
          and will create an invitation link for your admin within 24 hours.
        </p>
        <div className="success-details">
          <h3>What happens next?</h3>
          <ul>
            <li>✅ Our team will review your request</li>
            <li>✅ We'll create your institution account</li>
            <li>✅ An invitation link will be sent to your admin email</li>
            <li>✅ You'll receive a demo walkthrough call</li>
          </ul>
        </div>
        <div className="success-actions">
          <button onClick={() => navigate('/')} className="btn-primary">
            Back to Home
          </button>
          <a href="https://wa.me/2348130458020" target="_blank" rel="noopener noreferrer" className="btn-whatsapp">
            💬 Chat on WhatsApp
          </a>
        </div>
        <div className="contact-info">
          <p>Need immediate assistance? Contact us:</p>
          <p>📞 +234 813 045 8020 | 📧 bbaitechofficial@gmail.com</p>
        </div>
      </div>
    </div>
  );
};

export default DemoSuccess;