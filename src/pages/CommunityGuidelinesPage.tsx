import { ArrowLeft, HeartHandshake, ShieldCheck, UserRoundCheck } from 'lucide-react'
import { Button } from '../components/ui'

export function CommunityGuidelinesPage() {
  return <section className="page-stack page-stack--narrow">
    <Button to="/community-hub" variant="quiet"><ArrowLeft size={16} />Community hub</Button>
    <div className="page-heading"><div><span className="eyebrow">OUR SHARED RESPONSIBILITY</span><h1>Community Guidelines</h1><p>Help keep Banjara Connect welcoming, useful and safe for every member.</p></div></div>
    <section className="settings-group"><h2><HeartHandshake size={18} /> Respect people</h2><ul><li>Speak respectfully, even when opinions differ.</li><li>No harassment, threats, hate speech, discrimination or targeted abuse.</li><li>Do not impersonate another person or misrepresent your identity, business or qualifications.</li><li>Respect cultural differences and do not use community spaces to provoke or divide members.</li></ul></section>
    <section className="settings-group"><h2><ShieldCheck size={18} /> Share responsibly</h2><ul><li>Share accurate events, job openings, scholarships and business information.</li><li>Do not post scams, misleading offers, spam, unlawful content or dangerous advice.</li><li>Never publish passwords, bank details, government ID numbers, private addresses, medical records or another person's personal information.</li><li>Get permission before sharing someone's photo, contact details or private conversation.</li><li>Use public venue details only when sharing an event or service.</li></ul></section>
    <section className="settings-group"><h2><UserRoundCheck size={18} /> Protect the community</h2><ul><li>Report content that appears abusive, fraudulent, unsafe or impersonating someone.</li><li>Do not misuse reporting, blocking or verification features to target another member.</li><li>Community resource submissions are reviewed before publication. Approval does not guarantee the accuracy of third-party offers.</li><li>Meet people and exchange goods or services using your own judgement. Connect is not a payment intermediary and does not guarantee transactions.</li></ul></section>
    <section className="settings-group"><h2>Moderation</h2><p>Moderators may reject or remove submissions that breach these guidelines, restrict accounts when necessary, and review reports. Serious or repeated violations may lead to account restrictions. Members can contact the Connect team to request a review of a moderation decision.</p><p className="micro-note">These guidelines are a community standard, not a substitute for applicable law or professional advice. They may be updated as the platform grows.</p></section>
    <Button to="/report" variant="outline">Report a concern</Button>
  </section>
}
