import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useUserId } from '../lib/auth';
import { signedUrls } from '../lib/images';
import type { Character } from '../lib/types';

type Row = Character & { main: { path: string } | null };

export default function Characters() {
  const userId = useUserId();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [q, setQ] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    (async () => {
      const { data, error } = await supabase
        .from('characters')
        .select('*, main:images!characters_main_image_fk(path)')
        .eq('owner_id', userId)
        .order('updated_at', { ascending: false });
      if (error) return setError(error.message);
      const list = (data ?? []) as Row[];
      setRows(list);
      setUrls(await signedUrls('character-images', list.map((c) => c.main?.path ?? '')));
    })();
  }, [userId]);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return (rows ?? []).filter((c) => !t || `${c.name} ${c.role ?? ''}`.toLowerCase().includes(t));
  }, [rows, q]);

  return (
    <main className="page">
      <div className="head">
        <div>
          <h1>My characters</h1>
          {rows && <p className="muted">{rows.length} {rows.length === 1 ? 'character' : 'characters'}</p>}
        </div>
        <div className="row">
          <input className="search" placeholder="Search characters" aria-label="Search characters" value={q} onChange={(e) => setQ(e.target.value)} />
          <Link className="btn" to="/characters/new">+ New character</Link>
        </div>
      </div>
      {error && <p className="error">{error}</p>}
      {rows === null && !error && <p className="muted">Loading…</p>}
      {rows?.length === 0 && (
        <div className="empty">
          <h2>No characters yet</h2>
          <p className="muted">Add your first OC: a name and one image is enough to start.</p>
          <Link className="btn" to="/characters/new">Create a character</Link>
        </div>
      )}
      <div className="grid">
        {shown.map((c) => (
          <Link key={c.id} to={`/c/${c.id}`} className="card">
            <div className="thumb">{c.main && urls[c.main.path] ? <img src={urls[c.main.path]} alt="" /> : <span>No image yet</span>}</div>
            <div className="card-body">
              <b>{c.name}</b>
              <span className="muted small">{c.role || c.pronouns || ' '}</span>
              {c.visibility === 'public' && <span className="badge">Public</span>}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
