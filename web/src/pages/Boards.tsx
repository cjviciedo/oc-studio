import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useUserId } from '../lib/auth';
import type { Board } from '../lib/types';

type Row = Board & { pins: { count: number }[] };

export default function Boards() {
  const userId = useUserId();
  const nav = useNavigate();
  const [rows, setRows] = useState<Row[] | null>(null);
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    supabase.from('boards').select('*, pins(count)').eq('owner_id', userId).order('created_at', { ascending: false })
      .then(({ data, error }) => (error ? setError(error.message) : setRows((data ?? []) as Row[])));
  }, [userId]);

  async function create(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const { data, error } = await supabase.from('boards').insert({ title: title.trim(), owner_id: userId }).select('id').single();
    if (error) return setError(error.message);
    nav(`/b/${data.id}`);
  }

  return (
    <main className="page">
      <div className="head">
        <h1>Boards</h1>
        <form className="row" onSubmit={create}>
          <input className="search" placeholder="New board name, e.g. Juniper: witchcore" aria-label="New board name" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button className="btn">+ New board</button>
        </form>
      </div>
      {error && <p className="error">{error}</p>}
      {rows?.length === 0 && <div className="empty"><h2>No boards yet</h2><p className="muted">Make one for a character, a pairing or a whole story world.</p></div>}
      <div className="grid">
        {rows?.map((b) => (
          <Link key={b.id} to={`/b/${b.id}`} className="card board-card">
            <b>{b.title}</b>
            <span className="muted small">{b.pins[0]?.count ?? 0} pins{b.visibility === 'public' ? ' · Public' : ''}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
