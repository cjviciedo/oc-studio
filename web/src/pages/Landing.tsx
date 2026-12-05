import { Link } from 'react-router-dom';

const features = [
  {
    title: 'Character profiles',
    body: 'Names, pronouns, backstory, voice, wants and fears. Every image gets a type and an artist credit, and a color palette is pulled from it automatically.',
    icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7 8c.9-3.6 3.7-6 7-6s6.1 2.4 7 6',
  },
  {
    title: 'Moodboards',
    body: 'Collect characters, reference images, notes and links on Pinterest-style boards: one per character, pairing or whole story world.',
    icon: 'M4 4h7v9H4zM13 4h7v5h-7zM13 11h7v9h-7zM4 15h7v5H4z',
  },
  {
    title: 'Relationship web',
    body: 'See who’s family, friends, rivals or exes at a glance, and track how each relationship changes over your story.',
    icon: 'M6 6a2 2 0 1 0 0 .01M18 6a2 2 0 1 0 0 .01M12 18a2 2 0 1 0 0 .01M7.5 7.5l3.5 9M16.5 7.5l-3.5 9M8 6h8',
    soon: true,
  },
  {
    title: 'Inspiration that gets them',
    body: 'Photo suggestions matched to a character’s board, tags and palette: places, outfits, textures and moods.',
    icon: 'M12 3l2.2 5.3L20 9l-4.4 3.8L17 19l-5-3.1L7 19l1.4-6.2L4 9l5.8-.7z',
    soon: true,
  },
];

const steps = [
  ['Add your characters', 'Upload their art, a Picrew or a face claim, and fill in as much or as little as you like.'],
  ['Build their boards', 'Pin the places, outfits and moods that make them who they are.'],
  ['Share when you’re ready', 'Everything is private until you choose to share a link with readers or co-writers.'],
];

export default function Landing() {
  return (
    <main className="landing">
      <section className="lp-hero">
        <div className="hero-copy">
          <p className="eyebrow">For writers, fan fiction fans and OC creators</p>
          <h1 className="display">Every character deserves a&nbsp;home.</h1>
          <p className="hero-lead">OC Studio keeps your original characters, their looks and their worlds in one beautiful place, so you can picture them while you write.</p>
          <div className="row wrap">
            <Link className="btn lg" to="/login?mode=up">Start your cast, free</Link>
            <Link className="btn lg ghost" to="/login">Sign in</Link>
          </div>
        </div>

        <div className="hero-art" aria-hidden="true">
          <div className="mock-card mock-char">
            <div className="mock-portrait"><span className="m-head" /><span className="m-body" /></div>
            <div className="mock-text">
              <b>Juniper Vale</b>
              <span>she/her · Reluctant witch apprentice</span>
              <div className="mock-tags"><i>witch</i><i>autumn</i><i>cozy</i></div>
            </div>
          </div>
          <div className="mock-card mock-palette">
            <span style={{ background: '#6b2e3a' }} /><span style={{ background: '#a36b4f' }} /><span style={{ background: '#d6c2a1' }} />
            <span style={{ background: '#3f5d4a' }} /><span style={{ background: '#2f3e5c' }} />
          </div>
          <div className="mock-card mock-note">“She thinks he’s hiding something. She’s right.”</div>
          <div className="mock-card mock-photo mock-photo-a" />
          <div className="mock-card mock-photo mock-photo-b" />
          <div className="mock-card mock-web">
            <span className="n n1" /><span className="n n2" /><span className="n n3" />
            <svg viewBox="0 0 120 70"><path d="M20 50 L60 18 L100 50" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" /></svg>
          </div>
        </div>
      </section>

      <section className="band">
        <div className="section-head">
          <h2 className="display-sm">Everything about your characters, in one place</h2>
          <p className="muted">No art skills needed. Bring the images you already love and OC Studio organizes the rest.</p>
        </div>
        <div className="features">
          {features.map((f) => (
            <article key={f.title} className="feature">
              <svg width="28" height="28" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={f.icon} /></svg>
              <h3>{f.title} {f.soon && <span className="soon">Coming soon</span>}</h3>
              <p>{f.body}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="band steps-band">
        <h2 className="display-sm">How it works</h2>
        <ol className="steps">
          {steps.map(([t, b], i) => (
            <li key={t}><span className="step-n">{i + 1}</span><div><h3>{t}</h3><p>{b}</p></div></li>
          ))}
        </ol>
      </section>

      <section className="cta">
        <h2 className="display-sm">Your cast is waiting.</h2>
        <p>Free to use. Private by default. Made for people who think about their characters way too much.</p>
        <Link className="btn lg light" to="/login?mode=up">Create your account</Link>
      </section>
    </main>
  );
}
