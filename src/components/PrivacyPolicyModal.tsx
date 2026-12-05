import { ArrowLeft, ShieldCheck } from 'lucide-react';

interface PrivacyPolicyModalProps {
  onBack: () => void;
}

export function PrivacyPolicyPage({ onBack }: PrivacyPolicyModalProps) {
  return (
    <main className="px-4 sm:px-6 py-4 pb-12">
      <button
        type="button"
        onClick={onBack}
        className="min-h-[44px] inline-flex items-center gap-2 text-sm font-display font-bold text-[#15803D] hover:underline cursor-pointer mb-4"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Downloader</span>
      </button>

      <div className="p-5 sm:p-6 rounded-3xl bg-white border border-[#DCE5DE] shadow-[0_4px_20px_rgba(10,25,16,0.05)]">
        <div className="flex items-center gap-2.5 mb-2">
          <ShieldCheck className="w-6 h-6 text-[#16A34A] shrink-0" />
          <h1 className="font-display font-bold text-xl sm:text-2xl text-[#0D1C13]">Privacy Policy</h1>
        </div>
        <p className="text-xs font-semibold text-[#5A6D61] mb-5">Last Updated: December 5, 2026</p>

        <div className="space-y-5 text-sm text-[#3C4F43] leading-relaxed">
          <div className="space-y-2.5">
            <p>Welcome to our Video Downloader website.</p>
            <p>
              We respect your privacy and are committed to protecting your personal information. This Privacy Policy explains how we collect, use, process, and protect information when you visit or use our website and its services.
            </p>
            <p>
              By using our website, you agree to the practices described in this Privacy Policy.
            </p>
          </div>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              1. Information We Collect
            </h2>
            <p className="mb-2">We may collect certain information when you use our website, including:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Video URLs submitted through our website.</li>
              <li>IP address and basic device information.</li>
              <li>Browser type and operating system.</li>
              <li>Website usage and interaction information.</li>
              <li>Technical information required to maintain website functionality.</li>
              <li>Information voluntarily provided through Customer Support.</li>
            </ul>
            <p className="mt-2">We aim to collect only information necessary to provide and improve our services.</p>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              2. How We Use Your Information
            </h2>
            <p className="mb-2">We may use collected information to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Provide video downloading services.</li>
              <li>Process submitted video links.</li>
              <li>Improve website functionality and performance.</li>
              <li>Maintain website security.</li>
              <li>Identify and resolve technical problems.</li>
              <li>Prevent misuse and unauthorized activities.</li>
              <li>Respond to customer inquiries and support requests.</li>
            </ul>
            <p className="mt-2">We do not intentionally use personal information for unrelated purposes.</p>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              3. Video URL Processing
            </h2>
            <div className="space-y-2">
              <p>
                When you submit a video URL, our website processes the link to provide the requested service.
              </p>
              <p>
                Depending on the technical requirements, video links may be handled by our servers or third-party processing services.
              </p>
              <p>We do not claim ownership of videos or other content processed through our website.</p>
              <p>
                Users are responsible for ensuring that they have the necessary rights or permissions to download content.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              4. Clipboard Permission
            </h2>
            <div className="space-y-2">
              <p>
                Our website may provide a Paste button to help users insert copied video links into the URL input field.
              </p>
              <p>
                When you click the Paste button, your browser may allow our website to access the copied clipboard text.
              </p>
              <p>
                Clipboard access is initiated by your action and is used to insert the copied link into the input field.
              </p>
              <p>
                We do not intentionally monitor clipboard contents continuously or access them without user interaction.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              5. Cookies and Similar Technologies
            </h2>
            <p className="mb-2">Our website may use cookies and similar technologies to:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Improve website functionality.</li>
              <li>Remember user preferences.</li>
              <li>Understand website traffic.</li>
              <li>Analyze website performance.</li>
              <li>Maintain security.</li>
            </ul>
            <p className="mt-2">
              You can manage or disable cookies through your browser settings. However, some website features may not work correctly if cookies are disabled.
            </p>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              6. Google Analytics and Advertising
            </h2>
            <div className="space-y-2">
              <p>
                We may use third-party analytics or advertising services, such as Google Analytics or Google AdSense, if enabled on our website.
              </p>
              <p>
                These services may collect technical information, browser information, device information, and usage data according to their respective privacy policies.
              </p>
              <p>
                Users should review the privacy policies of these third-party providers for additional information.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              7. Third-Party Services
            </h2>
            <div className="space-y-2">
              <p>
                Our website may use external APIs, hosting providers, video-processing services, and other third-party technologies to provide its functionality.
              </p>
              <p>These services may process information necessary to perform their respective functions.</p>
              <p>
                We do not control the independent privacy practices of third-party providers. Their services are governed by their own terms and privacy policies.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              8. Data Sharing
            </h2>
            <div className="space-y-2">
              <p>We do not sell users&apos; personal information.</p>
              <p>
                We may share necessary information with trusted service providers to operate our website, provide requested services, maintain security, or comply with applicable legal requirements.
              </p>
              <p>Information may also be disclosed when required by law or a valid legal request.</p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              9. Data Retention
            </h2>
            <div className="space-y-2">
              <p>
                We retain information only for as long as reasonably necessary for the purposes described in this Privacy Policy, including service delivery, security, troubleshooting, and legal compliance.
              </p>
              <p>The retention period may vary depending on the type of information and the services involved.</p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              10. Data Security
            </h2>
            <div className="space-y-2">
              <p>
                We take reasonable technical and organizational measures to protect information handled through our website.
              </p>
              <p>
                However, no online service or electronic storage system can guarantee complete security.
              </p>
              <p>We continuously aim to maintain a safe and reliable user experience.</p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              11. Children&apos;s Privacy
            </h2>
            <div className="space-y-2">
              <p>
                Our website is not specifically designed to collect personal information from children.
              </p>
              <p>
                We do not knowingly collect personal information from children where such collection requires parental or guardian authorization.
              </p>
              <p>
                If you believe that a child has provided personal information through our website, please contact our Customer Support team.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              12. Copyright and User Responsibility
            </h2>
            <div className="space-y-2">
              <p>Our website is a tool for processing supported video links.</p>
              <p>
                We do not own or control third-party videos, websites, trademarks, or copyrighted materials.
              </p>
              <p>
                Users are responsible for complying with applicable copyright laws, platform terms, and other relevant regulations.
              </p>
              <p>
                Downloading copyrighted content without appropriate permission may violate applicable laws.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              13. Your Privacy Rights
            </h2>
            <p className="mb-2">
              Depending on applicable laws, you may have rights regarding your personal information, including:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Requesting access to your personal information.</li>
              <li>Requesting correction of inaccurate information.</li>
              <li>Requesting deletion of eligible personal information.</li>
              <li>Withdrawing consent where applicable.</li>
              <li>Raising privacy-related concerns or complaints.</li>
            </ul>
            <p className="mt-2">
              You can contact our Customer Support team to submit a privacy-related request.
            </p>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              14. External Website Links
            </h2>
            <div className="space-y-2">
              <p>Our website may contain links to external websites or services.</p>
              <p>
                We are not responsible for the content, security, or privacy practices of external websites.
              </p>
              <p>We recommend reviewing their respective policies before using their services.</p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              15. Changes to This Privacy Policy
            </h2>
            <div className="space-y-2">
              <p>We reserve the right to update or modify this Privacy Policy when necessary.</p>
              <p>Any changes will be published on this page with an updated revision date.</p>
              <p>
                We encourage users to review this page periodically to stay informed about our privacy practices.
              </p>
            </div>
          </section>

          <section>
            <h2 className="font-display font-bold text-base text-[#0D1C13] mb-1.5">
              16. Contact Us – Customer Support
            </h2>
            <div className="space-y-2">
              <p>We value our users and are committed to providing support.</p>
              <p>
                If you have any questions, suggestions, technical issues, or privacy-related concerns, please contact us.
              </p>
              <div className="p-3.5 rounded-2xl bg-[#F4F7F4] border border-[#DCE5DE] space-y-1.5 text-xs sm:text-sm">
                <p>
                  <span className="font-semibold text-[#0D1C13]">Website:</span>{' '}
                  <a
                    href="https://ais-dev-6gbaiubeeqg7tqime4hgig-275049188939.asia-southeast1.run.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#15803D] font-medium underline break-all"
                  >
                    https://ais-dev-6gbaiubeeqg7tqime4hgig-275049188939.asia-southeast1.run.app
                  </a>
                </p>
                <p>
                  <span className="font-semibold text-[#0D1C13]">Customer Support Email:</span>{' '}
                  <span>[Enter Your Official Support Email]</span>
                </p>
                <p>
                  <span className="font-semibold text-[#0D1C13]">Support:</span> Contact us for assistance with website functionality, downloading issues, privacy questions, or general inquiries.
                </p>
              </div>
              <p>We will make reasonable efforts to review and respond to your requests.</p>
            </div>
          </section>

          <div className="pt-4 border-t border-[#E2EAE4] text-center space-y-1">
            <p className="font-display font-bold text-[#0D1C13]">Thank You for Using Our Website!</p>
            <p className="text-xs text-[#5A6D61]">
              Your privacy, security, and trust are important to us.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
