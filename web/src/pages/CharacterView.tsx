import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useUserId } from '../lib/auth';
import { signedUrls } from '../lib/images';
import { IMAGE_KINDS, type CharImage, type Character } from '../lib/types';
import Palette from '../components/Palette';
import ReportButton from '../components/ReportButton';

export default function CharacterView() {
  const { id } = useParams();
  const userId = useUserId();
  const [c, setC] = useState<Character | null>(null);
  const [images, setImages] = useState<CharImage[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [active, setActive] = useState<string | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  const [missing, setMissing] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    (async () => {
      const { data, error } = await supabase.from('characters').select('*').eq('id', id!).maybeSingle();
      if (error || !data) return setMissing(true);
      const ch = data as Character;
      setC(ch);
      const [{ data: imgs }, { data: ct }] = await Promise.all([
        supabase.from('images').select('*').eq('character_id', ch.id).order('created_at'),
        supabase.from('character_tags').select('tags(name)').eq('character_id', ch.id),
      ]);
      const list = (imgs ?? []) as CharImage[];
      setImages(list);
      setActive(ch.main_image_id ?? list[0]?.id ?? null);
      setUrls(await signedUrls('character-images', list.map((i) => i.path)));
      setTags(((ct ?? []) as unknown as { tags: { name: string } | null }[]).map((r) => r.tags?.name ?? '').filter(Boolean));
    })();
  }, [id]);

  if (missing) return <main className="page narrow"><h1>Character not found</h1><p className="muted">It may be private or deleted.</p></main>;
  if (!c) return <p className="muted pad">Loading…</p>;

  const mine = c.owner_id === userId;
  const shown = images.find((i) => i.id === active);
  const meta = [c.pronouns, c.age && `age ${c.age}`, c.role].filter(Boolean).join(' · ');
  const details: [string, string | null][] = [['Personality', c.personality], ['Voice', c.voice], ['Wants', c.wants], ['Fears', c.fears]];

  async function copyLink() {
    try { await navigator.clipboard.writeText(window.location.href); setCopied(true); } catch { /* clipboard blocked */ }
  }

  return (
    <main className="page profile">
      <div className="gallery">
        <div className="hero">{shown && urls[shown.path] ? <img src={urls[shown.path]} alt={c.name} /> : <span className="muted">No image yet</span>}</div>
        {shown && <p className="muted small">{IMAGE_KINDS.find((k) => k.value === shown.kind)?.label}{shown.credit ? ` · credit: ${shown.credit}` : ''}</p>}
        {images.length > 1 && (
          <div className="thumbs">
            {images.map((i) => (
              <button key={i.id} aria-pressed={i.id === active} onClick={() => setActive(i.id)} aria-label="Show image">
                {urls[i.path] && <img src={urls[i.path]} alt="" />}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="stack">
        <div>
          <h1 className="big">{c.name}</h1>
          {meta && <p className="muted lead">{meta}</p>}
          {tags.length > 0 && <div className="row wrap">{tags.map((t) => <span key={t} className="chip">{t}</span>)}</div>}
        </div>
        <div className="row wrap">
          {mine && <Link className="btn" to={`/characters/${c.id}/edit`}>Edit character</Link>}
          {c.visibility === 'public' && <button className="btn ghost" onClick={copyLink}>{copied ? 'Link copied' : 'Copy share link'}</button>}
          {mine && c.visibility === 'private' && <span className="muted small">Private: only you can see this.</span>}
          {!mine && <ReportButton targetType="character" targetId={c.id} />}
        </div>
        <Palette colors={c.palette} />
        {c.backstory && <section className="panel"><h2>About</h2><p className="pre">{c.backstory}</p></section>}
        {details.some(([, v]) => v) && (
          <section className="panel details">
            {details.filter(([, v]) => v).map(([k, v]) => <div key={k}><span className="label">{k}</span><p>{v}</p></div>)}
          </section>
        )}
      </div>
    </main>
  );
}
