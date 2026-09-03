// Compliance.tsx
import { useNavigate } from 'react-router-dom';
import './LegalPages.css';

const Compliance = () => {
  const navigate = useNavigate();

  return (
    <div className="legal-page">
      <div className="legal-container">
        <button onClick={() => navigate('/')} className="back-button">
          ← Back to Home
        </button>
        
        <h1>Compliance</h1>
        <p className="last-updated">Last Updated: February 2026</p>

        <section>
          <h2>1. Overview</h2>
          <p>
            JustCBT is committed to maintaining the highest standards of compliance with 
            Nigerian and international regulations. This page outlines our compliance framework 
            and commitments to data protection, academic integrity, and service excellence.
          </p>
        </section>

        <section>
          <h2>2. Regulatory Compliance</h2>
          
          <h3>2.1 Nigeria Data Protection Regulation (NDPR)</h3>
          <p>
            JustCBT fully complies with the Nigeria Data Protection Regulation 2019. Our 
            compliance measures include:
          </p>
          <ul>
            <li>Registration with the National Information Technology Development Agency (NITDA)</li>
            <li>Appointment of a Data Protection Officer (DPO)</li>
            <li>Implementation of data protection impact assessments (DPIAs)</li>
            <li>Maintenance of data processing records</li>
            <li>Regular privacy and security audits</li>
            <li>Data breach response procedures</li>
          </ul>

          <h3>2.2 Educational Regulatory Bodies</h3>
          <p>We comply with the requirements of:</p>
          <ul>
            <li>WAEC (West African Examinations Council) standards</li>
            <li>NECO (National Examinations Council) requirements</li>
            <li>Federal Ministry of Education guidelines</li>
            <li>State Education Boards</li>
            <li>NUC (National Universities Commission) for tertiary institutions</li>
          </ul>

          <h3>2.3 Privacy Laws</h3>
          <p>We adhere to privacy regulations including:</p>
          <ul>
            <li>Nigerian Data Protection Regulation (NDPR) 2019</li>
            <li>African Union Convention on Cyber Security and Personal Data Protection</li>
            <li>Global privacy standards where applicable (GDPR compliance for international users)</li>
          </ul>
        </section>

        <section>
          <h2>3. Data Protection Compliance</h2>
          
          <h3>3.1 Data Protection Principles</h3>
          <p>We adhere to the following principles:</p>
          <ul>
            <li>
              <strong>Lawfulness, Fairness, and Transparency:</strong> Data is processed lawfully, 
              fairly, and transparently
            </li>
            <li>
              <strong>Purpose Limitation:</strong> Data is collected for specified, explicit, and 
              legitimate purposes
            </li>
            <li>
              <strong>Data Minimization:</strong> We collect only the data necessary for our services
            </li>
            <li>
              <strong>Accuracy:</strong> Data is accurate and kept up to date
            </li>
            <li>
              <strong>Storage Limitation:</strong> Data is retained only as long as necessary
            </li>
            <li>
              <strong>Integrity and Confidentiality:</strong> Data is processed securely
            </li>
            <li>
              <strong>Accountability:</strong> We are responsible for demonstrating compliance
            </li>
          </ul>

          <h3>3.2 Data Processing Agreements</h3>
          <p>
            All third-party processors who handle user data on our behalf are bound by data 
            processing agreements that ensure compliance with Nigerian data protection standards.
          </p>

          <h3>3.3 Data Subject Rights Implementation</h3>
          <ul>
            <li>Process for handling data subject access requests</li>
            <li>Procedures for data rectification and deletion</li>
            <li>Mechanisms for data portability</li>
            <li>Process for handling objections to processing</li>
          </ul>
        </section>

        <section>
          <h2>4. Academic Integrity Compliance</h2>
          
          <h3>4.1 Examination Security</h3>
          <p>We maintain rigorous academic integrity through:</p>
          <ul>
            <li>PROTECT Mode anti-cheating measures</li>
            <li>Randomized question generation and ordering</li>
            <li>Secure exam delivery systems</li>
            <li>AI-powered monitoring of suspicious patterns</li>
            <li>Audit trails of all exam activities</li>
          </ul>

          <h3>4.2 Grading Fairness</h3>
          <ul>
            <li>Transparent grading criteria aligned with WAEC/NECO standards</li>
            <li>Customizable grading systems</li>
            <li>Teacher review and override capabilities</li>
            <li>Consistent and objective AI grading</li>
            <li>Grade appeal processes</li>
          </ul>

          <h3>4.3 Curriculum Alignment</h3>
          <ul>
            <li>Content aligned with Nigerian curriculum</li>
            <li>Subject-specific question generation</li>
            <li>Age-appropriate content for secondary school levels</li>
            <li>Support for diverse educational needs</li>
          </ul>
        </section>

        <section>
          <h2>5. Security Compliance</h2>
          
          <h3>5.1 Technical Security Measures</h3>
          <ul>
            <li>End-to-end encryption for data in transit and at rest</li>
            <li>Role-based access control (RBAC)</li>
            <li>Multi-factor authentication (MFA)</li>
            <li>Regular security penetration testing</li>
            <li>Intrusion detection and prevention systems</li>
            <li>Secure coding practices and code reviews</li>
          </ul>

          <h3>5.2 Organizational Security Measures</h3>
          <ul>
            <li>Security awareness training for all staff</li>
            <li>Incident response and disaster recovery plans</li>
            <li>Regular security audits and assessments</li>
            <li>Background checks for employees with data access</li>
            <li>Access control policies and procedures</li>
          </ul>

          <h3>5.3 Third-Party Security</h3>
          <ul>
            <li>Security assessments of all third-party vendors</li>
            <li>Contractual security requirements for vendors</li>
            <li>Regular vendor compliance monitoring</li>
          </ul>
        </section>

        <section>
          <h2>6. Privacy Compliance</h2>
          
          <h3>6.1 Data Collection</h3>
          <ul>
            <li>Clear disclosure of data collection practices</li>
            <li>Consent mechanisms for data collection</li>
            <li>Minimal data collection practices</li>
            <li>Transparency in AI data usage</li>
          </ul>

          <h3>6.2 Data Use</h3>
          <ul>
            <li>Data used only for stated educational purposes</li>
            <li>AI training using de-identified data</li>
            <li>Parental rights over student data</li>
            <li>School administrator control over institutional data</li>
          </ul>

          <h3>6.3 Data Sharing</h3>
          <ul>
            <li>No sale of personal data to third parties</li>
            <li>Data shared only with authorized parties</li>
            <li>International data transfer safeguards</li>
            <li>Disclosure limited by purpose</li>
          </ul>
        </section>

        <section>
          <h2>7. Nigerian Government Compliance</h2>
          
          <h3>7.1 NITDA Registration</h3>
          <p>
            JustCBT is registered with the National Information Technology Development Agency 
            (NITDA) and complies with all NITDA regulations and guidelines.
          </p>

          <h3>7.2 Federal Ministry of Education</h3>
          <p>
            Our platform complies with Federal Ministry of Education guidelines for educational 
            technology and digital learning platforms.
          </p>

          <h3>7.3 Information Technology Standards</h3>
          <ul>
            <li>Compliance with Nigerian IT standards</li>
            <li>Adherence to local content requirements where applicable</li>
            <li>Support for Nigerian examination systems</li>
          </ul>
        </section>

        <section>
          <h2>8. Industry Standards and Certifications</h2>
          
          <h3>8.1 ISO Standards</h3>
          <ul>
            <li>ISO 27001: Information Security Management</li>
            <li>ISO 9001: Quality Management Systems</li>
            <li>ISO 27701: Privacy Information Management</li>
          </ul>

          <h3>8.2 Educational Technology Standards</h3>
          <ul>
            <li>Following IMS Global standards for educational data</li>
            <li>Adherence to LTI (Learning Tools Interoperability) standards</li>
            <li>Compliance with open educational resource (OER) standards</li>
          </ul>
        </section>

        <section>
          <h2>9. Accessibility Compliance</h2>
          <p>
            We are committed to making our platform accessible to all users, including those with 
            disabilities:
          </p>
          <ul>
            <li>WCAG (Web Content Accessibility Guidelines) compliance</li>
            <li>Screen reader compatibility</li>
            <li>Keyboard navigation support</li>
            <li>Color contrast accessibility</li>
            <li>Alternative text for images</li>
            <li>Accessible forms and controls</li>
          </ul>
        </section>

        <section>
          <h2>10. Child Protection Compliance</h2>
          
          <h3>10.1 Child Safeguarding</h3>
          <ul>
            <li>Child safeguarding policies and procedures</li>
            <li>Safe online environment for students</li>
            <li>Age-appropriate content and features</li>
            <li>Parental consent mechanisms</li>
            <li>Reporting mechanisms for safeguarding concerns</li>
          </ul>

          <h3>10.2 Data Protection for Minors</h3>
          <ul>
            <li>Parental involvement in student data management</li>
            <li>School oversight of student data access</li>
            <li>Privacy settings for student accounts</li>
            <li>Limited data collection for younger users</li>
          </ul>
        </section>

        <section>
          <h2>11. Compliance Monitoring and Reporting</h2>
          
          <h3>11.1 Internal Monitoring</h3>
          <ul>
            <li>Regular internal compliance audits</li>
            <li>Privacy and security impact assessments</li>
            <li>Continuous monitoring of compliance status</li>
            <li>Incident logging and tracking</li>
          </ul>

          <h3>11.2 External Audits</h3>
          <ul>
            <li>Third-party compliance audits</li>
            <li>Regulatory authority inspections</li>
            <li>Independent security assessments</li>
          </ul>

          <h3>11.3 Reporting</h3>
          <ul>
            <li>Compliance reports to management and board</li>
            <li>Regulatory reporting as required</li>
            <li>Data breach notification procedures</li>
            <li>Transparency reports</li>
          </ul>
        </section>

        <section>
          <h2>12. Training and Awareness</h2>
          <p>We maintain comprehensive training programs:</p>
          <ul>
            <li>Staff data protection training</li>
            <li>Privacy awareness programs</li>
            <li>Security best practices training</li>
            <li>Academic integrity education</li>
            <li>Regular compliance updates</li>
          </ul>
        </section>

        <section>
          <h2>13. Compliance Contact</h2>
          <p>
            For compliance-related questions, concerns, or to report a compliance issue:
          </p>
          <ul>
            <li><strong>Email:</strong> compliance@justcbtai.com</li>
            <li><strong>Phone:</strong> +234 813 045 8020</li>
            <li><strong>Data Protection Officer:</strong> dpo@justcbtai.com</li>
            <li><strong>Address:</strong> JustCBT Headquarters, Lagos, Nigeria</li>
          </ul>
        </section>

        <section>
          <h2>14. Whistleblower Policy</h2>
          <p>
            JustCBT maintains a whistleblower policy that allows individuals to report 
            compliance violations confidentially. Reports can be made through the compliance 
            contact channels above.
          </p>
        </section>

        <section>
          <h2>15. Non-Retaliation Policy</h2>
          <p>
            We strictly prohibit retaliation against any individual who reports compliance 
            concerns in good faith. All reports are investigated thoroughly and confidentially.
          </p>
        </section>
      </div>
    </div>
  );
};

export default Compliance;