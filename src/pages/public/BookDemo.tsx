// BookDemo.tsx
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import './BookDemo.css';

const BookDemo = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    institutionName: '',
    abbreviation: '',
    institutionType: 'secondary',
    adminFirstName: '',
    adminLastName: '',
    adminEmail: '',
    institutionEmail: '',
    institutionPhone: '',
    maxLecturers: '50',
    maxStudents: '1000'
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<{ type: 'success' | 'error' | null; message: string }>({
    type: null,
    message: ''
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setStatus({ type: null, message: '' });
  
    try {
      const response = await fetch('https://formsubmit.co/ajax/bbaitechofficial@gmail.com', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          _subject: 'New Institution Demo Request - JustCBT',
          _template: 'table',
          _next: `${window.location.origin}/demo-success`,
          institutionName: formData.institutionName,
          abbreviation: formData.abbreviation,
          institutionType: formData.institutionType,
          adminFirstName: formData.adminFirstName,
          adminLastName: formData.adminLastName,
          adminEmail: formData.adminEmail,
          institutionEmail: formData.institutionEmail,
          institutionPhone: formData.institutionPhone,
          maxLecturers: formData.maxLecturers,
          maxStudents: formData.maxStudents
        })
      });
  
      if (response.ok) {
        window.location.href = '/demo-success';
      } else {
        throw new Error('Failed to submit form');
      }
    } catch (error) {
      setStatus({
        type: 'error',
        message: '❌ Failed to submit your request. Please try again or contact us directly at +234 813 045 8020.'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="demo-page">
      
      {/* Back Button - Positioned at Top Left */}
      <button onClick={() => navigate('/')} className="back-button">
        ← Back to Home
      </button>

      <div className="demo-container">
        {/* Premium Header with Logo */}
        <div className="demo-top-bar">
          <div className="brand-logo">
            <img src="/logo.png" alt="JustCBT Logo" />
            <span>JustCBT</span>
          </div>
        </div>

        <div className="demo-header">
          <h1>Book a Demo</h1>
          <p>Fill in your institution details to request a personalized demo and get your invitation link</p>
        </div>

        {status.type && (
          <div className={`status-message ${status.type}`}>
            {status.message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="demo-form">
          {/* Institution Details */}
          <div className="form-section">
            <h2>Institution Details</h2>
            
            <div className="form-group">
              <label htmlFor="institutionName">
                Institution Name <span className="required">*</span>
              </label>
              <input
                type="text"
                id="institutionName"
                name="institutionName"
                placeholder="e.g., Abuja International School"
                value={formData.institutionName}
                onChange={handleChange}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="abbreviation">
                Abbreviation <span className="required">*</span>
              </label>
              <input
                type="text"
                id="abbreviation"
                name="abbreviation"
                placeholder="e.g., AIS"
                value={formData.abbreviation}
                onChange={handleChange}
                required
              />
              <small>Used for student IDs (e.g., AIS-JS1A-0001)</small>
            </div>

            <div className="form-group">
              <label htmlFor="institutionType">
                Institution Type <span className="required">*</span>
              </label>
              <select
                id="institutionType"
                name="institutionType"
                value={formData.institutionType}
                onChange={handleChange}
                required
              >
                <option value="secondary">Secondary School</option>
                <option value="college">College</option>
                <option value="university">University</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>

          {/* Admin Account */}
          <div className="form-section">
            <h2>Institution Admin Account</h2>
            <p className="section-description">This will be the primary administrator for your institution</p>

            <div className="form-row">
              <div className="form-group half">
                <label htmlFor="adminFirstName">
                  Admin First Name <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="adminFirstName"
                  name="adminFirstName"
                  placeholder="e.g., John"
                  value={formData.adminFirstName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="form-group half">
                <label htmlFor="adminLastName">
                  Admin Last Name <span className="required">*</span>
                </label>
                <input
                  type="text"
                  id="adminLastName"
                  name="adminLastName"
                  placeholder="e.g., Doe"
                  value={formData.adminLastName}
                  onChange={handleChange}
                  required
                />
              </div>
            </div>

            <div className="form-group">
              <label htmlFor="adminEmail">
                Admin Email <span className="required">*</span>
              </label>
              <input
                type="email"
                id="adminEmail"
                name="adminEmail"
                placeholder="admin@institution.edu.ng"
                value={formData.adminEmail}
                onChange={handleChange}
                required
              />
            </div>
          </div>

          {/* Contact Information */}
          <div className="form-section">
            <h2>Contact Information <span className="optional">(Optional)</span></h2>

            <div className="form-group">
              <label htmlFor="institutionEmail">Institution Email</label>
              <input
                type="email"
                id="institutionEmail"
                name="institutionEmail"
                placeholder="contact@institution.edu.ng"
                value={formData.institutionEmail}
                onChange={handleChange}
              />
            </div>

            <div className="form-group">
              <label htmlFor="institutionPhone">Institution Phone</label>
              <input
                type="tel"
                id="institutionPhone"
                name="institutionPhone"
                placeholder="+234 XXXX XXX XXXX"
                value={formData.institutionPhone}
                onChange={handleChange}
              />
            </div>
          </div>

          {/* Institution Limits */}
          <div className="form-section">
            <h2>Institution Limits</h2>

            <div className="form-row">
              <div className="form-group half">
                <label htmlFor="maxLecturers">Max Lecturers</label>
                <input
                  type="number"
                  id="maxLecturers"
                  name="maxLecturers"
                  value={formData.maxLecturers}
                  onChange={handleChange}
                  min="1"
                  max="1000"
                />
                <small>Default: 50 lecturers</small>
              </div>

              <div className="form-group half">
                <label htmlFor="maxStudents">Max Students</label>
                <input
                  type="number"
                  id="maxStudents"
                  name="maxStudents"
                  value={formData.maxStudents}
                  onChange={handleChange}
                  min="1"
                  max="10000"
                />
                <small>Default: 1,000 students</small>
              </div>
            </div>
          </div>

          <div className="form-actions">
            <button type="button" onClick={() => navigate('/')} className="btn-cancel">
              Cancel
            </button>
            <button type="submit" className="btn-submit" disabled={loading}>
              {loading ? 'Submitting...' : 'Book Demo'}
            </button>
          </div>

          <div className="form-footer-note">
            <p>
              After submission, an invitation link will be generated for the admin to set up their account.
              Our team will contact you within 24 hours.
            </p>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BookDemo;