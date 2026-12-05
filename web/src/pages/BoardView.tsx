import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useUserId } from '../lib/auth';
import { checkFile, extractPalette, signedUrls, uploadImage } from '../lib/images';
import type { Board, Character, Pin, PinKind } from '../lib/types';
import Palette from '../components/Palette';
import ReportButton from '../components/ReportButton';

type CharLite = Pick<Character, 'id' | 'name' | 'role'> & { main: { path: string } | null };

export default function BoardView() {
  const { id } = useParams();
  const userId = useUserId();
  const nav = useNavigate();
  const [board, setBoard] = useState<Board | null>(null);
  const [pins, setPins] = useState<Pin[]>([]);
  const [chars, setChars] = useState<Record<string, CharLite>>({});
  const [myChars, setMyChars] = useState<CharLite[]>([]);
  const [pinUrls, setPinUrls] = useState<Record<string, string>>({});
  const [charUrls, setCharUrls] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState(false);
  const [filter, setFilter] = useState<'all' | PinKind>('all');
  const [adding, setAdding] = useState<PinKind | null>(null);
  const [error, setError] = useState('');

  async function load() {
    const { data: b } = await supabase.from('boards').select('*').eq('id', id!).maybeSingle();
    if (!b) return setMissing(true);
    setBoard(b as Board);
    const { data: p } = await supabase.from('pins').select('*').eq('board_id', id!).order('sort_order').order('created_at');
    const list = (p ?? []) as Pin[];
    setPins(list);
    setPinUrls(await signedUrls('pin-images', list.map((x) => x.image_path ?? '')));
    const ids = [...new Set(list.map((x) => x.character_id).filter(Boolean))] as string[];
    if (ids.length) {
      const { data: cs } = await supabase.from('characters').select('id, name, role, main:images!characters_main_image_fk(path)').in('id', ids);
      const m: Record<string, CharLite> = {};
      for (const c of (cs ?? []) as unknown as CharLite[]) m[c.id] = c;
      setChars(m);
      setCharUrls(await signedUrls('character-images', Object.values(m).map((c) => c.main?.path ?? '')));
    }
  }

  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!userId) return;
    supabase.from('characters').select('id, name, role, main:images!characters_main_image_fk(path)').eq('owner_id', userId).order('name')
      .then(({ data }) => setMyChars((data ?? []) as unknown as CharLite[]));
  }, [userId]);

  if (missing) return <main className="page narrow"><h1>Board not found</h1><p className="muted">It may be private or deleted.</p></main>;
  if (!board) return <p className="muted pad">Loading…</p>;
  const mine = board.owner_id === userId;
  const shown = filter === 'all' ? pins : pins.filter((p) => p.kind === filter);

  async function addPin(values: Partial<Pin>) {
    setError('');
    const { error } = await supabase.from('pins').insert({ board_id: board!.id, sort_order: pins.length, ...values });
    if (error) return setError(error.message);
    setAdding(null);
    load();
  }

  async function removePin(p: Pin) {
    await supabase.from('pins').delete().eq('id', p.id);
    if (p.image_path) await supabase.storage.from('pin-images').remove([p.image_path]);
    setPins((l) => l.filter((x) => x.id !== p.id));
  }

  async function toggleVisibility() {
    const visibility = board!.visibility === 'public' ? 'private' : 'public';
    await supabase.from('boards').update({ visibility }).eq('id', board!.id);
    setBoard({ ...board!, visibility });
  }

  async function deleteBoard() {
    const paths = pins.map((p) => p.image_path).filter(Boolean) as string[];
    if (paths.length) await supabase.storage.from('pin-images').remove(paths);
    await supabase.from('boards').delete().eq('id', board!.id);
    nav('/boards');
  }

  return (
    <main className="page">
      <div className="head">
        <div>
          <h1>{board.title}</h1>
          <p className="muted">{pins.length} pins · {board.visibility === 'public' ? 'Public' : 'Private'}</p>
        </div>
        <div className="row wrap">
          {mine && <>
            <button className="btn ghost" onClick={toggleVisibility}>{board.visibility === 'public' ? 'Make private' : 'Make public'}</button>
            <DeleteButton onConfirm={deleteBoard} />
          </>}
          {!mine && <ReportButton targetType="board" targetId={board.id} />}
        </div>
      </div>

      {mine && (
        <div className="row wrap addbar">
          <span className="label">Add</span>
          {(['character', 'image', 'note', 'link'] as PinKind[]).map((k) => (
            <button key={k} className={`btn small ${adding === k ? '' : 'ghost'}`} onClick={() => setAdding(adding === k ? null : k)}>{label(k)}</button>
          ))}
        </div>
      )}
      {adding && <AddPin kind={adding} userId={userId!} myChars={myChars} onAdd={addPin} onError={setError} />}
      {error && <p className="error">{error}</p>}

      <div className="row wrap filters">
        {(['all', 'character', 'image', 'note', 'palette', 'link'] as const).map((k) => (
          <button key={k} className={`chip ${filter === k ? 'on' : ''}`} onClick={() => setFilter(k)}>{k === 'all' ? 'All' : label(k)}</button>
        ))}
      </div>

      {pins.length === 0 && <div className="empty"><p className="muted">No pins yet.{mine ? ' Add a character, an image or a note above.' : ''}</p></div>}
      <div className="masonry">
        {shown.map((p) => {
          const c = p.character_id ? chars[p.character_id] : null;
          return (
            <article key={p.id} className="pin">
              {p.kind === 'character' && c && (
                <Link to={`/c/${c.id}`}>
                  {c.main && charUrls[c.main.path] ? <img src={charUrls[c.main.path]} alt={c.name} /> : <div className="ph tall" />}
                  <div className="pin-body"><b>{c.name}</b><span className="muted small">{c.role}</span></div>
                </Link>
              )}
              {p.kind === 'image' && (p.image_path ? pinUrls[p.image_path] : p.image_url) && <img src={(p.image_path ? pinUrls[p.image_path] : p.image_url)!} alt={p.caption ?? ''} />}
              {p.kind === 'note' && <p className="note pre">{p.note_text}</p>}
              {p.kind === 'link' && p.link_url && <a className="note" href={p.link_url} target="_blank" rel="noreferrer noopener">{p.link_url}</a>}
              {p.palette && p.palette.length > 0 && <Palette colors={p.palette} height={p.kind === 'palette' ? 80 : 14} />}
              {(p.caption || mine) && (
                <div className="pin-body row">
                  <span className="small">{p.caption}</span>
                  <span className="spacer" />
                  {mine ? <button className="link small danger" onClick={() => removePin(p)}>Remove</button> : <ReportButton targetType="pin" targetId={p.id} />}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </main>
  );
}

const label = (k: PinKind) => ({ character: 'Character', image: 'Image', note: 'Note', palette: 'Palette', link: 'Link' })[k];

function DeleteButton({ onConfirm }: { onConfirm: () => void }) {
  const [armed, setArmed] = useState(false);
  return <button className="btn ghost danger" onClick={() => (armed ? onConfirm() : setArmed(true))}>{armed ? 'Click again to delete' : 'Delete board'}</button>;
}

function AddPin({ kind, userId, myChars, onAdd, onError }: {
  kind: PinKind; userId: string; myChars: CharLite[];
  onAdd: (v: Partial<Pin>) => Promise<void>; onError: (m: string) => void;
}) {
  const [text, setText] = useState('');
  const [caption, setCaption] = useState('');
  const [charId, setCharId] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (kind === 'character') { if (charId) await onAdd({ kind, character_id: charId, caption: caption || null }); }
      if (kind === 'note' && text.trim()) await onAdd({ kind, note_text: text.trim() });
      if (kind === 'link') {
        let url: URL;
        try { url = new URL(text.trim()); } catch { onError('That doesn’t look like a web address.'); return; }
        if (!['http:', 'https:'].includes(url.protocol)) { onError('Links must start with http or https.'); return; }
        await onAdd({ kind, link_url: url.toString(), caption: caption || null });
      }
      if (kind === 'image' && file) {
        const bad = checkFile(file);
        if (bad) { onError(bad); return; }
        const path = await uploadImage('pin-images', userId, file);
        const palette = await extractPalette(file, 5).catch(() => []);
        await onAdd({ kind, image_path: path, palette, caption: caption || null });
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Couldn’t add that pin.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel stack addpin" onSubmit={submit}>
      {kind === 'character' && (
        <label className="field">Character
          <select value={charId} onChange={(e) => setCharId(e.target.value)} required>
            <option value="">Choose one of your characters</option>
            {myChars.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
      {kind === 'image' && <label className="field">Image<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => setFile(e.target.files?.[0] ?? null)} required /></label>}
      {kind === 'note' && <label className="field">Note<textarea rows={3} value={text} onChange={(e) => setText(e.target.value)} required /></label>}
      {kind === 'link' && <label className="field">Web address<input type="url" value={text} onChange={(e) => setText(e.target.value)} placeholder="https://" required /></label>}
      {kind !== 'note' && <label className="field">Caption (optional)<input value={caption} onChange={(e) => setCaption(e.target.value)} /></label>}
      <div><button className="btn" disabled={busy}>{busy ? 'Adding…' : 'Add pin'}</button></div>
    </form>
  );
}
