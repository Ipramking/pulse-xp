import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/pulse/PageHeader";
import { PageAmbient } from "@/components/pulse/PageAmbient";
import { GlassCard } from "@/components/pulse/GlassCard";
import { CONTACT_EMAIL, LEGAL_UPDATED } from "@/lib/legal";

export const LegalSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-2">
    <h2 className="text-base font-semibold">{title}</h2>
    <div className="text-sm text-muted-foreground leading-relaxed space-y-2">{children}</div>
  </section>
);

export const LegalList = ({ items }: { items: React.ReactNode[] }) => (
  <ul className="list-disc pl-5 space-y-1">
    {items.map((item, i) => (
      <li key={i}>{item}</li>
    ))}
  </ul>
);

export const ContactLine = () =>
  CONTACT_EMAIL ? (
    <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline underline-offset-2">
      {CONTACT_EMAIL}
    </a>
  ) : (
    <span>the developer through the website or store listing you got Pulse XP from</span>
  );

/** Shared layout for the public legal pages (reachable without an account). */
export const LegalPage = ({ title, children }: { title: string; children: React.ReactNode }) => {
  const navigate = useNavigate();
  return (
    <div className="min-h-screen bg-background px-4 py-8 pb-16">
      <PageAmbient variant="warm" />
      <div className="max-w-2xl mx-auto space-y-6">
        <PageHeader
          title={title}
          subtitle={`Last updated ${LEGAL_UPDATED}`}
          // Opened directly from a link there may be no history to go back to
          onBack={() => (window.history.length > 1 ? navigate(-1) : navigate("/"))}
        />
        <GlassCard className="space-y-6">{children}</GlassCard>
      </div>
    </div>
  );
};
