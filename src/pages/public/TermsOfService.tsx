// TermsOfService.tsx
import { useNavigate } from 'react-router-dom';
import './LegalPages.css';

const TermsOfService = () => {
  const navigate = useNavigate();

  return (
    <div className="legal-page">
      
      {/* Back Button - Repositioned to Top Left of Page */}
      <button onClick={() => navigate('/')} className="back-button">
        ← Back to Home
      </button>

      <div className="legal-container">
        
        {/* Centered Logo Header */}
        <div className="brand-logo-container">
          <div className="brand-logo">
            <img src="/logo.png" alt="JustCBT Logo" />
            <span>JustCBT</span>
          </div>
        </div>

        <h1>Terms of Service</h1>
        <p className="last-updated">Last Updated: September 2026</p>

        <section>
          <h2>1. Acceptance of Terms</h2>
          <p>
            By accessing or using JustCBT ("the Platform"), you agree to be bound by these Terms of Service. 
            If you do not agree to these terms, please do not use the Platform.
          </p>
          <p>
            These Terms apply to all users including school administrators, teachers, students, parents, and any other 
            individuals or entities accessing the Platform.
          </p>
        </section>

        <section>
          <h2>2. Description of Service</h2>
          <p>
            JustCBT provides an AI-powered examination management system that includes:
          </p>
          <ul>
            <li>AI-generated lesson notes and lesson plans</li>
            <li>Multiple-choice and theory question generation</li>
            <li>Secure online exam delivery</li>
            <li>AI-powered auto-grading for both MCQ and theory questions</li>
            <li>Anti-cheating protection (PROTECT Mode)</li>
            <li>Customizable grading systems (WAEC, NECO, American, British, etc.)</li>
            <li>Student performance analytics and reporting</li>
            <li>Parent portal for result access</li>
          </ul>
        </section>

        <section>
          <h2>3. User Accounts</h2>
          <h3>3.1 Account Creation</h3>
          <p>
            To use JustCBT, you must create an account. You are responsible for maintaining the confidentiality 
            of your login credentials and for all activities that occur under your account.
          </p>
          
          <h3>3.2 Account Types</h3>
          <ul>
            <li><strong>School Administrators:</strong> Full platform access, user management, and system configuration</li>
            <li><strong>Teachers:</strong> Create and manage exams, generate content, and grade assessments</li>
            <li><strong>Students:</strong> Take exams, view results, and access feedback</li>
            <li><strong>Parents:</strong> View student progress and results</li>
          </ul>

          <h3>3.3 Account Security</h3>
          <p>
            You agree to:
          </p>
          <ul>
            <li>Provide accurate and complete information when creating your account</li>
            <li>Update your information promptly if it changes</li>
            <li>Notify us immediately of any unauthorized use of your account</li>
            <li>Not share your login credentials with others</li>
          </ul>
        </section>

        <section>
          <h2>4. User Responsibilities and Conduct</h2>
          <h3>4.1 Acceptable Use</h3>
          <p>You agree to use JustCBT responsibly and lawfully. You shall not:</p>
          <ul>
            <li>Attempt to bypass or circumvent our security measures, including PROTECT Mode</li>
            <li>Share exam content or answers with unauthorized individuals</li>
            <li>Impersonate another user or create multiple accounts without authorization</li>
            <li>Use the platform for any illegal or unauthorized purpose</li>
            <li>Attempt to reverse engineer or decompile the platform</li>
            <li>Upload malicious code, viruses, or harmful content</li>
            <li>Harass, threaten, or abuse other users</li>
          </ul>

          <h3>4.2 Content Creation</h3>
          <p>
            When generating content through JustCBT, you agree that:
          </p>
          <ul>
            <li>You own or have the rights to any content you upload</li>
            <li>Your content does not violate any third-party rights</li>
            <li>AI-generated content is used for educational purposes only</li>
            <li>You will not use the platform to create misleading or inappropriate content</li>
          </ul>
        </section>

        <section>
          <h2>5. Academic Integrity</h2>
          <h3>5.1 Examination Security</h3>
          <p>
            JustCBT employs various anti-cheating measures including:
          </p>
          <ul>
            <li>Browser lockdown during exams</li>
            <li>Tab-switching prevention</li>
            <li>Copy-paste restrictions</li>
            <li>Developer tools restrictions</li>
            <li>Question randomization</li>
            <li>System focus lock</li>
          </ul>

          <h3>5.2 Student Conduct</h3>
          <p>
            Students are expected to:
          </p>
          <ul>
            <li>Take exams independently without external assistance</li>
            <li>Not attempt to cheat using any means</li>
            <li>Report any technical issues promptly</li>
            <li>Respect the academic integrity of the examination process</li>
          </ul>
        </section>

        <section>
          <h2>6. Intellectual Property</h2>
          <h3>6.1 Platform Ownership</h3>
          <p>
            JustCBT, including all content, features, functionality, and intellectual property, 
            is owned by JustCBT and protected by Nigerian and international copyright, trademark, 
            and other intellectual property laws.
          </p>

          <h3>6.2 User-Generated Content</h3>
          <p>
            You retain ownership of content you upload to the platform. However, by uploading content, 
            you grant JustCBT a non-exclusive, worldwide, royalty-free license to:
          </p>
          <ul>
            <li>Store and process the content as necessary to provide the service</li>
            <li>Use the content to improve and enhance the platform</li>
            <li>Share content with authorized users as part of the platform functionality</li>
          </ul>

          <h3>6.3 AI-Generated Content</h3>
          <p>
            Content generated by JustCBT's AI systems is provided for educational purposes. 
            While we strive for accuracy, we do not guarantee the completeness or correctness of 
            AI-generated content.
          </p>
        </section>

        <section>
          <h2>7. Data Privacy</h2>
          <p>
            Your privacy is important to us. Our data handling practices are described in our 
            <a href="/privacy-policy"> Privacy Policy</a>. Key points include:
          </p>
          <ul>
            <li>We collect and process student data only as necessary for educational purposes</li>
            <li>We implement strong security measures to protect user data</li>
            <li>We do not sell user data to third parties</li>
            <li>Users have the right to request data deletion</li>
          </ul>
        </section>

        <section>
          <h2>8. School Administrator Responsibilities</h2>
          <p>School administrators using JustCBT agree to:</p>
          <ul>
            <li>Manage user accounts and permissions appropriately</li>
            <li>Ensure faculty and students comply with these Terms</li>
            <li>Provide accurate institution information</li>
            <li>Handle student data in accordance with applicable privacy laws</li>
            <li>Maintain backup procedures for critical institutional data</li>
            <li>Report any platform issues or security concerns promptly</li>
          </ul>
        </section>

        <section>
          <h2>9. Teacher Responsibilities</h2>
          <p>Teachers using JustCBT agree to:</p>
          <ul>
            <li>Create appropriate and educationally sound content</li>
            <li>Review AI-generated grades and maintain final authority over grading</li>
            <li>Maintain the confidentiality of student data</li>
            <li>Use the platform in accordance with their school's policies</li>
            <li>Provide constructive feedback to students</li>
          </ul>
        </section>

        <section>
          <h2>10. Payment Terms</h2>
          <h3>10.1 Subscription Fees</h3>
          <p>
            JustCBT may offer paid subscription plans. Fees are billed on a recurring basis 
            (monthly, termly, or annually) depending on your selected plan.
          </p>

          <h3>10.2 Refund Policy</h3>
          <p>
            Refunds are provided at the discretion of JustCBT. We offer a 14-day refund period 
            for new subscriptions. After this period, fees are non-refundable.
          </p>

          <h3>10.3 Pricing Changes</h3>
          <p>
            We reserve the right to modify pricing with notice. Pricing changes will be communicated 
            at least 30 days in advance.
          </p>
        </section>

        <section>
          <h2>11. Service Availability and Support</h2>
          <h3>11.1 Service Level</h3>
          <p>
            We strive to maintain 99.9% uptime for the platform. However, we cannot guarantee 
            uninterrupted or error-free service.
          </p>

          <h3>11.2 Maintenance</h3>
          <p>
            Scheduled maintenance will be communicated in advance. We reserve the right to perform 
            emergency maintenance without notice if necessary for platform security or stability.
          </p>

          <h3>11.3 Technical Support</h3>
          <p>
            Support is available via:
          </p>
          <ul>
            <li>Email: support@justcbtai.com</li>
            <li>Phone: +234 813 045 8020</li>
            <li>WhatsApp: +234 813 045 8020</li>
          </ul>
        </section>

        <section>
          <h2>12. Limitation of Liability</h2>
          <p>
            To the maximum extent permitted by Nigerian law, JustCBT shall not be liable for:
          </p>
          <ul>
            <li>Any indirect, incidental, special, consequential, or punitive damages</li>
            <li>Loss of profits, revenue, data, or business opportunity</li>
            <li>Damages resulting from service interruptions or data loss</li>
            <li>Any claims arising from the use or inability to use the platform</li>
          </ul>
          <p>
            In no event shall our total liability exceed the total amount paid by you for the 
            platform in the 12 months preceding the claim.
          </p>
        </section>

        <section>
          <h2>13. Disclaimer of Warranties</h2>
          <p>
            JustCBT is provided "as is" and "as available" without warranties of any kind, 
            whether express or implied. We do not warrant that:
          </p>
          <ul>
            <li>The platform will meet your specific requirements</li>
            <li>The platform will be uninterrupted, timely, secure, or error-free</li>
            <li>Results obtained from using the platform will be accurate or reliable</li>
            <li>Any errors will be corrected</li>
          </ul>
        </section>

        <section>
          <h2>14. Indemnification</h2>
          <p>
            You agree to indemnify and hold harmless JustCBT from any claims, damages, losses, 
            liabilities, and expenses arising from:
          </p>
          <ul>
            <li>Your use of the platform</li>
            <li>Your violation of these Terms</li>
            <li>Your violation of any third-party rights</li>
            <li>Any content you submit to the platform</li>
          </ul>
        </section>

        <section>
          <h2>15. Termination</h2>
          <h3>15.1 Termination by User</h3>
          <p>
            You may terminate your account at any time through the platform settings or by contacting 
            support. Your data will be retained for 30 days after termination.
          </p>

          <h3>15.2 Termination by JustCBT</h3>
          <p>
            We reserve the right to suspend or terminate access to the platform for:
          </p>
          <ul>
            <li>Violation of these Terms</li>
            <li>Fraudulent or illegal activities</li>
            <li>Non-payment of fees</li>
            <li>Extended periods of inactivity</li>
          </ul>
        </section>

        <section>
          <h2>16. Governing Law</h2>
          <p>
            These Terms shall be governed by and construed in accordance with the laws of the 
            Federal Republic of Nigeria. Any disputes shall be subject to the exclusive jurisdiction 
            of Nigerian courts.
          </p>
        </section>

        <section>
          <h2>17. Changes to Terms</h2>
          <p>
            We reserve the right to modify these Terms at any time. Changes will be posted on this 
            page with a new effective date. Continued use of the platform after changes constitutes 
            acceptance of the updated Terms.
          </p>
        </section>

        <section>
          <h2>18. Contact Information</h2>
          <p>
            For questions about these Terms, please contact us at:
          </p>
          <ul>
            <li><strong>Email:</strong> legal@justcbtai.com</li>
            <li><strong>Phone:</strong> +234 813 045 8020</li>
            <li><strong>Address:</strong> JustCBT Headquarters, Ekiti, Nigeria</li>
          </ul>
        </section>
      </div>
    </div>
  );
};

export default TermsOfService;