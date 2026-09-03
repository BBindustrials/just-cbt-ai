// PrivacyPolicy.tsx
import { useNavigate } from 'react-router-dom';
import './LegalPages.css';

const PrivacyPolicy = () => {
  const navigate = useNavigate();

  return (
    <div className="legal-page">
      <div className="legal-container">
        <button onClick={() => navigate('/')} className="back-button">
          ← Back to Home
        </button>
        
        <h1>Privacy Policy</h1>
        <p className="last-updated">Last Updated: February 2026</p>

        <section>
          <h2>1. Introduction</h2>
          <p>
            JustCBT ("we," "our," or "us") is committed to protecting the privacy and security of 
            your personal information. This Privacy Policy explains how we collect, use, disclose, and 
            safeguard your information when you use our AI-powered examination management platform.
          </p>
          <p>
            This policy applies to all users including school administrators, teachers, students, 
            parents, and any other individuals who interact with our platform.
          </p>
        </section>

        <section>
          <h2>2. Information We Collect</h2>
          
          <h3>2.1 Information You Provide to Us</h3>
          <ul>
            <li>
              <strong>Account Information:</strong> Name, email address, phone number, role 
              (administrator, teacher, student, parent), institution name and address
            </li>
            <li>
              <strong>Profile Information:</strong> Profile photo, professional title, subject 
              specializations, grade levels taught
            </li>
            <li>
              <strong>Student Data:</strong> Student name, class/grade level, student ID, 
              academic performance records, exam results, attendance records
            </li>
            <li>
              <strong>Parent Information:</strong> Relationship to student, contact information, 
              communication preferences
            </li>
            <li>
              <strong>Content You Create:</strong> Lesson notes, exam questions, grading rubrics, 
              personalized feedback, report card comments
            </li>
            <li>
              <strong>Communication Data:</strong> Messages sent through the platform, support 
              tickets, feedback submissions
            </li>
          </ul>

          <h3>2.2 Information Automatically Collected</h3>
          <ul>
            <li>
              <strong>Usage Data:</strong> Pages visited, features used, time spent on platform, 
              click patterns, navigation paths
            </li>
            <li>
              <strong>Device Information:</strong> IP address, browser type, operating system, 
              device type, screen resolution
            </li>
            <li>
              <strong>Exam Session Data:</strong> Exam start and end times, answer patterns, 
              typing patterns, mouse movements, tab switches (for security monitoring)
            </li>
            <li>
              <strong>Performance Metrics:</strong> System response times, error logs, platform 
              usage statistics
            </li>
          </ul>

          <h3>2.3 Information from Third Parties</h3>
          <ul>
            <li>
              <strong>School Data:</strong> Academic calendars, grading policies, curriculum 
              requirements provided by school administrators
            </li>
            <li>
              <strong>Payment Information:</strong> Payment processing data through our payment 
              providers (we do not store credit card details)
            </li>
          </ul>
        </section>

        <section>
          <h2>3. How We Use Your Information</h2>
          
          <h3>3.1 Core Platform Services</h3>
          <ul>
            <li>Providing, maintaining, and improving the platform</li>
            <li>Creating and managing user accounts</li>
            <li>Generating AI-powered content (lesson notes, exam questions)</li>
            <li>Administering and grading examinations</li>
            <li>Providing personalized feedback to students</li>
            <li>Delivering exam results and academic reports</li>
          </ul>

          <h3>3.2 Security and Anti-Cheating</h3>
          <ul>
            <li>Monitoring exam sessions for suspicious activities</li>
            <li>Implementing PROTECT Mode security features</li>
            <li>Investigating and preventing fraudulent activities</li>
            <li>Detecting and preventing unauthorized access</li>
          </ul>

          <h3>3.3 Communication</h3>
          <ul>
            <li>Sending important notifications about exams and results</li>
            <li>Responding to support requests and inquiries</li>
            <li>Sharing platform updates and new features</li>
            <li>Sending administrative messages and newsletters</li>
          </ul>

          <h3>3.4 Analytics and Improvement</h3>
          <ul>
            <li>Analyzing platform usage to improve user experience</li>
            <li>Training and improving our AI algorithms</li>
            <li>Developing new features and functionalities</li>
            <li>Identifying and resolving technical issues</li>
          </ul>

          <h3>3.5 Legal Compliance</h3>
          <ul>
            <li>Complying with Nigerian data protection laws and regulations</li>
            <li>Responding to legal requests and court orders</li>
            <li>Enforcing our Terms of Service</li>
          </ul>
        </section>

        <section>
          <h2>4. Legal Basis for Processing</h2>
          <p>We process your information based on the following legal grounds:</p>
          <ul>
            <li>
              <strong>Contractual Necessity:</strong> Processing necessary for the performance 
              of our service agreement with your institution
            </li>
            <li>
              <strong>Legitimate Interests:</strong> Processing necessary for our legitimate 
              interests in providing and improving our services
            </li>
            <li>
              <strong>Consent:</strong> Processing based on your explicit consent for specific 
              purposes
            </li>
            <li>
              <strong>Legal Obligation:</strong> Processing necessary to comply with Nigerian laws 
              and regulations
            </li>
            <li>
              <strong>Educational Purposes:</strong> Processing necessary for the educational 
              functions and academic assessment
            </li>
          </ul>
        </section>

        <section>
          <h2>5. Information Sharing and Disclosure</h2>
          
          <h3>5.1 Within the Platform</h3>
          <ul>
            <li>
              <strong>School Administrators:</strong> Can access data for students and teachers 
              within their institution
            </li>
            <li>
              <strong>Teachers:</strong> Can access data for students in their classes
            </li>
            <li>
              <strong>Parents:</strong> Can access results and progress for their children
            </li>
            <li>
              <strong>Students:</strong> Can access their own results and feedback
            </li>
          </ul>

          <h3>5.2 Third-Party Service Providers</h3>
          <p>We share data with trusted service providers who assist in:</p>
          <ul>
            <li>Cloud hosting and infrastructure services</li>
            <li>Payment processing</li>
            <li>Customer support services</li>
            <li>Data analytics and AI processing</li>
            <li>Security monitoring and threat detection</li>
          </ul>

          <h3>5.3 Legal Requirements</h3>
          <p>We may disclose your information if required by:</p>
          <ul>
            <li>Nigerian law or regulatory requirements</li>
            <li>Court orders or legal proceedings</li>
            <li>Government investigations</li>
            <li>Fraud detection and prevention</li>
          </ul>

          <h3>5.4 Business Transfers</h3>
          <p>
            In the event of a merger, acquisition, or sale of assets, your information may be 
            transferred to the new entity.
          </p>
        </section>

        <section>
          <h2>6. Data Storage and Security</h2>
          
          <h3>6.1 Data Storage</h3>
          <ul>
            <li>Data is stored on secure servers located in Nigeria and/or international data centers</li>
            <li>We implement industry-standard encryption for data in transit and at rest</li>
            <li>Backup procedures are in place to prevent data loss</li>
            <li>Student data is segregated by institution for privacy</li>
          </ul>

          <h3>6.2 Security Measures</h3>
          <ul>
            <li>Role-based access controls</li>
            <li>Two-factor authentication (2FA) for administrator accounts</li>
            <li>Regular security audits and vulnerability assessments</li>
            <li>Encryption of sensitive data</li>
            <li>Access logging and monitoring</li>
            <li>Secure examination features (PROTECT Mode)</li>
          </ul>

          <h3>6.3 Data Retention</h3>
          <ul>
            <li>
              <strong>Student Data:</strong> Retained while the student is enrolled in the 
              institution and for up to 5 years after graduation
            </li>
            <li>
              <strong>Teacher/Staff Data:</strong> Retained for the duration of employment and 
              for up to 3 years after departure
            </li>
            <li>
              <strong>Exam Records:</strong> Retained for a minimum of 3 years for academic 
              verification purposes
            </li>
            <li>
              <strong>Usage Logs:</strong> Retained for up to 1 year for system optimization and 
              security monitoring
            </li>
            <li>
              <strong>Deleted Accounts:</strong> Data is anonymized or deleted after 30 days of 
              account termination
            </li>
          </ul>
        </section>

        <section>
          <h2>7. Data Subject Rights</h2>
          <p>Under Nigerian data protection laws, you have the following rights:</p>

          <h3>7.1 Right to Access</h3>
          <p>You have the right to request a copy of the personal data we hold about you.</p>

          <h3>7.2 Right to Rectification</h3>
          <p>You have the right to request correction of inaccurate or incomplete data.</p>

          <h3>7.3 Right to Erasure</h3>
          <p>You have the right to request deletion of your personal data in certain circumstances.</p>

          <h3>7.4 Right to Restrict Processing</h3>
          <p>You have the right to request restriction of processing of your data.</p>

          <h3>7.5 Right to Data Portability</h3>
          <p>You have the right to receive your data in a structured, commonly used format.</p>

          <h3>7.6 Right to Object</h3>
          <p>You have the right to object to processing of your data for certain purposes.</p>

          <h3>7.7 Right to Withdraw Consent</h3>
          <p>You have the right to withdraw your consent at any time.</p>

          <p>
            To exercise these rights, contact us at <strong>privacy@justcbtai.com</strong> or 
            through your school administrator.
          </p>
        </section>

        <section>
          <h2>8. Cookie Policy</h2>
          <p>We use cookies and similar tracking technologies for:</p>
          <ul>
            <li>
              <strong>Essential Cookies:</strong> Required for platform functionality and 
              security (cannot be disabled)
            </li>
            <li>
              <strong>Performance Cookies:</strong> Analytics and usage tracking to improve 
              platform performance
            </li>
            <li>
              <strong>Session Cookies:</strong> Maintain user sessions and preferences
            </li>
          </ul>
          <p>
            You can manage cookie preferences through your browser settings. Disabling cookies 
            may affect platform functionality.
          </p>
        </section>

        <section>
          <h2>9. Student Data Protection</h2>
          <p>We are committed to protecting student data and privacy:</p>
          <ul>
            <li>Student data is accessed only on a need-to-know basis</li>
            <li>All AI processing is done without exposing individual student identities</li>
            <li>Parents are given appropriate access to their children's data</li>
            <li>Student data is never used for marketing or sold to third parties</li>
            <li>Institutions maintain control over their student data</li>
          </ul>
        </section>

        <section>
          <h2>10. International Data Transfers</h2>
          <p>
            JustCBT may transfer data to servers located outside Nigeria. In such cases, 
            we ensure appropriate safeguards are in place:
          </p>
          <ul>
            <li>Standard Contractual Clauses (SCCs) with data processors</li>
            <li>Adequate data protection measures consistent with Nigerian requirements</li>
            <li>Data protection impact assessments for international transfers</li>
          </ul>
        </section>

        <section>
          <h2>11. Third-Party Links</h2>
          <p>
            Our platform may contain links to third-party websites. This Privacy Policy does not 
            apply to third-party sites. We recommend reviewing their privacy policies before 
            providing any information.
          </p>
        </section>

        <section>
          <h2>12. Compliance and Certifications</h2>
          <ul>
            <li>
              <strong>Nigerian Data Protection Regulation (NDPR):</strong> We comply with the 
              Nigeria Data Protection Regulation
            </li>
            <li>
              <strong>NITDA:</strong> Registered with the National Information Technology 
              Development Agency
            </li>
            <li>
              <strong>ISO 27001:</strong> Committed to information security management standards
            </li>
            <li>
              <strong>WAEC/NECO Compliance:</strong> Designed to meet Nigerian examination standards
            </li>
          </ul>
        </section>

        <section>
          <h2>13. Data Breach Notification</h2>
          <p>
            In the event of a data breach that may affect your personal information, we commit to:
          </p>
          <ul>
            <li>Notifying affected users within 72 hours of discovery</li>
            <li>Reporting to NITDA within the required timeframe</li>
            <li>Providing information about the nature of the breach and impacted data</li>
            <li>Taking immediate steps to mitigate and remediate the breach</li>
          </ul>
        </section>

        <section>
          <h2>14. Children's Privacy</h2>
          <p>
            JustCBT is designed for use in secondary schools and colleges. We recognize the 
            need to protect children's privacy:
          </p>
          <ul>
            <li>Parental consent is obtained through the school for student data collection</li>
            <li>We do not knowingly collect data from children without appropriate consent</li>
            <li>Students access the platform through controlled school accounts</li>
          </ul>
        </section>

        <section>
          <h2>15. Changes to This Privacy Policy</h2>
          <p>
            We reserve the right to update this Privacy Policy. Changes will be posted on this 
            page with a new effective date. For significant changes, we will provide notice through 
            the platform or via email.
          </p>
        </section>

        <section>
          <h2>16. Contact Us</h2>
          <p>For questions, concerns, or requests regarding this Privacy Policy:</p>
          <ul>
            <li><strong>Email:</strong> privacy@justcbtai.com</li>
            <li><strong>Phone:</strong> +234 813 045 8020</li>
            <li><strong>Address:</strong> JustCBT Headquarters, Lagos, Nigeria</li>
            <li><strong>Data Protection Officer:</strong> dpo@justcbtai.com</li>
          </ul>
        </section>
      </div>
    </div>
  );
};

export default PrivacyPolicy;