import { Link } from "react-router-dom";
import { LegalPage, LegalSection, LegalList, ContactLine } from "@/components/pulse/LegalPage";

const Privacy = () => (
  <LegalPage title="Privacy Policy">
    <LegalSection title="The short version">
      <p>
        Pulse XP collects what it needs to run your training, nutrition and progress features, and nothing for
        advertising. There are no ads, no analytics or tracking tools, and we never sell your data. You can
        download everything we hold about you, or delete your account and all its data, from Settings at any time.
      </p>
    </LegalSection>

    <LegalSection title="What we collect">
      <LegalList
        items={[
          <><strong>Account:</strong> your email address and a password (stored only as a salted hash by our authentication provider) and the display name you choose.</>,
          <><strong>Profile and preferences:</strong> fitness level, goals, equipment, workout location, preferred training days, rest time, timezone, optional gender, and your calorie goal.</>,
          <><strong>Training activity:</strong> workouts generated or built, completed workouts and their duration, XP, level, streaks, rank, achievements, and Gates (challenges) you create or join.</>,
          <><strong>Nutrition and body data you enter:</strong> meals you log (including photos you choose to take or upload and the nutrition estimate) and body measurements.</>,
          <><strong>Social:</strong> friend requests and friendships.</>,
          <><strong>Device:</strong> a push-notification token if you turn on reminders, and your camera only when you choose to photograph a meal. We do not read your location, contacts or files.</>,
        ]}
      />
    </LegalSection>

    <LegalSection title="How we use it">
      <LegalList
        items={[
          "To generate workouts and analyse meals for you.",
          "To calculate your XP, level, rank, streaks, leaderboards and Gates, and to keep them fair.",
          "To send the reminders and notifications you enable (for example workout reminders and friend or Gate alerts).",
          "To secure the service, prevent cheating and abuse, and fix bugs.",
        ]}
      />
    </LegalSection>

    <LegalSection title="Who can see your information">
      <p>
        Other signed-in users can see your <strong>display name, avatar, level and rank, XP, streak and workout
        statistics</strong> (this powers leaderboards, friends and Gates). Your email, body measurements, meals,
        calorie goal, gender and other preferences are private to you. A workout you choose to share is visible to
        anyone with its link until it expires.
      </p>
    </LegalSection>

    <LegalSection title="Service providers who process data for us">
      <LegalList
        items={[
          <><strong>Supabase</strong> - database, sign-in, file storage and server functions.</>,
          <><strong>Vercel</strong> - hosting for the web app.</>,
          <><strong>Google (Gemini AI)</strong> - to generate workouts we send your fitness profile (level, goals, equipment, optional gender); to analyse a meal we send the photo you took. We do not send your name or email.</>,
          <><strong>Google Firebase Cloud Messaging</strong> - delivers push notifications to Android.</>,
          <><strong>YouTube (privacy-enhanced mode)</strong> - plays exercise tutorial videos when you open them.</>,
        ]}
      />
      <p>They process data only to provide their service to us. Some of them run in other countries, so your data may be transferred internationally.</p>
    </LegalSection>

    <LegalSection title="How long we keep it">
      <p>
        We keep your data while your account exists. When you delete your account, your profile, activity, meals,
        measurements, friendships, Gates and uploaded files are removed straight away. Copies held in our
        providers' routine backups are overwritten on their normal schedule.
      </p>
    </LegalSection>

    <LegalSection title="Your choices and rights">
      <p>
        In <Link to="/settings" className="text-primary underline underline-offset-2">Settings</Link> you can{" "}
        <strong>download all your data</strong> and <strong>permanently delete your account</strong>. You can turn
        notifications and voice coaching off, edit or clear your information, and remove individual meals or
        measurements. Depending on where you live (for example under the Nigeria Data Protection Act or the GDPR)
        you may also have the right to object to or restrict processing, and to complain to your data protection
        authority. To use a right the app does not cover, contact <ContactLine />.
      </p>
    </LegalSection>

    <LegalSection title="Security">
      <p>
        Data is encrypted in transit, access is limited by per-user rules in the database, and rewards such as XP are
        verified on the server. No system is perfectly secure, so please use a strong, unique password.
      </p>
    </LegalSection>

    <LegalSection title="Children">
      <p>
        Pulse XP is not directed at children under 13 and we do not knowingly collect their data. If you believe a
        child has created an account, contact <ContactLine /> and we will delete it.
      </p>
    </LegalSection>

    <LegalSection title="Changes and contact">
      <p>
        If we change this policy materially we will update the date above and tell you in the app. Questions:{" "}
        <ContactLine />. See also our{" "}
        <Link to="/terms" className="text-primary underline underline-offset-2">Terms of Service</Link>.
      </p>
    </LegalSection>
  </LegalPage>
);

export default Privacy;
