// resources/js/pages/PrivacyPolicy.jsx
//
// Public page (guests + logged-in users) shown over the planetary
// UniverseBackdrop, same look as Login / Sign Up.
//
// ⚠️ PLACEHOLDER DRAFT. Replace everything in [brackets], check it matches what
// Lightverse really does, and have it reviewed (ideally by a lawyer) before
// relying on it.

import React from "react";
import { Head, Link } from "@inertiajs/react";
import MainLayout from "@/MainLayout";
import UniverseBackdrop from "@/components/visuals/UniverseBackdrop";

const LAST_UPDATED = "[date]";

const SECTIONS = [
  {
    title: "1. Who we are",
    body: [
      "Lightverse (lightverse.cloud) is operated by Tin Papucic, 31000, Croatia. For any privacy question, contact papucictin@gmail.com.",
    ],
  },
  {
    title: "2. What we collect",
    list: [
      "Account data: your username and a password (stored only as a secure hash, never in plain text).",
      "Activity data: Light transactions, achievements, task progress, notifications, and the buildings you save or publish in the Forge and Gallery.",
      "Technical data: IP address, browser information and the pages you visit, kept in server logs for security and to keep the service running.",
      "Cookies: strictly necessary cookies for your session and security (CSRF protection).",
    ],
  },
  {
    title: "3. Why we use it",
    body: [
      "To run your account and the Light system (performance of a contract), to secure and improve the service (legitimate interests), and, where the law requires it, with your consent.",
    ],
  },
  {
    title: "4. What is public",
    body: [
      "Content you choose to publish, such as buildings in the Gallery, and public rankings may be visible to other users and visitors. Your password and private account settings are never public.",
    ],
  },
  {
    title: "5. Sharing",
    body: [
      "We do not sell your data. We only share it with service providers needed to run Lightverse (for example hosting) (Hostinger) or when the law requires it.",
    ],
  },
  {
    title: "6. How long we keep it",
    body: [
      "Account data is kept while your account exists. Server logs are kept for a limited period. You can ask us to delete your account at any time. While deleting account by yourself is not yet implemented, you can contact us to request deletion.",
    ],
  },
  {
    title: "7. Your rights",
    body: [
      "Under the GDPR you can ask for access to your data, correction, deletion, restriction or portability, object to processing, and withdraw consent at any time. You can also complain to your data protection authority [e.g. AZOP in Croatia]. Contact papucictin@gmail.com to exercise these rights.",
    ],
  },
  {
    title: "8. Changes",
    body: [
      "We may update this policy. The date below shows the latest version, and significant changes will be announced in Lightverse.",
    ],
  },
  
];

const heading = {
  fontSize: "0.85rem",
  margin: "2.5rem 0 0.5rem",
  color: "#66e0ff",
};

export default function PrivacyPolicy() {
  return (
    <>
      <Head title="Privacy Policy" />

      <div className="overlay overlay--auth">
        {/* long text: let the panel scroll instead of overflowing the screen */}
          <div className="lumina-codex__projector" />
        <div
          className="overlay__content"
          style={{ maxHeight: "60vh", overflowY: "auto", textAlign: "left" }}
        >
          <h1 className="overlay__title">Privacy Policy</h1>

          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2 style={heading}>{section.title}</h2>

              {section.body?.map((text) => (
                <p key={text} style={{ opacity: 0.85, lineHeight: 1.6 }}>
                  {text}
                </p>
              ))}

              {section.list && (
                <ul style={{ opacity: 0.85, lineHeight: 1.6, paddingLeft: "1.25rem" }}>
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}

          

          <p style={{ opacity: 0.6, marginTop: "1.5rem", fontSize: "0.85rem" }}>
            Last updated: {LAST_UPDATED}
          </p>

          <div className="overlay__footer">
            <Link href="/register">← Back to Sign Up</Link>
          </div>
        </div>
      </div>

      {/* Same planet scene as the Sign Up page; swap the mode for any terrain
          type your Terrain component supports. */}
      <UniverseBackdrop mode="signup" />
    </>
  );
}

PrivacyPolicy.layout = (page) => <MainLayout>{page}</MainLayout>;