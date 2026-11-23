import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Terms of Service" };

// Plain-language terms describing how the service works. Have them reviewed by a lawyer before go-live.
export default function TermsPage() {
  return (
    <LegalPage title="Terms of Service" updated="23 November 2026">
      <p>
        RF Health Ortho is software for orthopaedic clinics to record consultations, imaging, surgeries, billing and
        follow-up. By creating an account you agree to these terms on behalf of your clinic.
      </p>
      <h2>Your clinic’s responsibilities</h2>
      <ul>
        <li>You are the data fiduciary for your patients’ information under the Digital Personal Data Protection Act, 2023, and you obtain each patient’s consent using the consent screens provided.</li>
        <li>Only registered medical practitioners sign prescriptions and clinical notes. Clinical decisions remain yours; the software does not give medical advice.</li>
        <li>You keep sign-in details confidential, give staff only the role they need, and remove access when someone leaves.</li>
        <li>You keep the information you enter accurate and do not use the service for anything unlawful.</li>
      </ul>
      <h2>Our responsibilities</h2>
      <ul>
        <li>We host your data in India, protect it with encryption in transit and at rest, and process it only to provide the service.</li>
        <li>We keep an audit trail of who viewed or changed patient records, and back data up regularly.</li>
        <li>We tell you without delay if we become aware of a breach affecting your data.</li>
      </ul>
      <h2>Your data</h2>
      <p>
        Your clinic’s records belong to your clinic. You can export them at any time. Clinical records are never
        permanently deleted from inside the app, so that medical records can be kept for the period the law requires.
      </p>
      <h2>Availability and changes</h2>
      <p>
        We work to keep the service available but cannot promise it will never be interrupted. We may update these terms
        and will tell account holders about significant changes before they take effect.
      </p>
      <h2>Contact</h2>
      <p>Questions about these terms: write to the email address your clinic was given when it joined.</p>
    </LegalPage>
  );
}
