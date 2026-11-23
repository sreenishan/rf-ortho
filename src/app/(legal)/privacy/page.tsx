import type { Metadata } from "next";
import { LegalPage } from "../legal-page";

export const metadata: Metadata = { title: "Privacy Policy" };

// Describes what the application actually does with personal data. Have it reviewed by a lawyer before go-live.
export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="23 November 2026">
      <p>This policy explains how RF Health Ortho handles personal data for clinics and their patients.</p>
      <h2>What we collect</h2>
      <ul>
        <li><strong>Clinic staff:</strong> name, email address, mobile number, role, and for doctors their registration number. Passwords are stored only as a one-way hash.</li>
        <li><strong>Patients</strong> (entered by the clinic, with the patient’s consent): name, age, sex, contact details, and the health information recorded during care, such as examination findings, X-rays, prescriptions and surgical records.</li>
        <li><strong>Security records:</strong> sign-in times and an audit trail of who viewed or changed each record.</li>
      </ul>
      <h2>How it is used</h2>
      <ul>
        <li>Only to provide care at the clinic, follow up on it, and send the documents and reminders the patient agreed to.</li>
        <li>Never sold, and never used for advertising.</li>
        <li>Emails we send to staff contain only sign-in and password-reset links, never patient information.</li>
      </ul>
      <h2>Where it is stored</h2>
      <p>
        Data is stored in India (Mumbai) with encryption in transit and at rest. Access inside the clinic is limited by
        role, and every access to a patient’s record is logged.
      </p>
      <h2>Patients’ rights</h2>
      <p>
        Patients can ask their clinic to see, correct or export their records, and to withdraw consent for messages.
        Clinical records are kept for as long as the law requires.
      </p>
      <h2>Contact</h2>
      <p>For privacy requests, contact the clinic that holds your records, or write to the address your clinic was given when it joined.</p>
    </LegalPage>
  );
}
