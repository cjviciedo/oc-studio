import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useUserId } from '../lib/auth';
import { checkFile, extractPalette, signedUrls, uploadImage } from '../lib/images';
import { IMAGE_KINDS, type CharImage, type Character, type ImageKind, type Visibility } from '../lib/types';
import Palette from '../components/Palette';

const TEXT_FIELDS = ['name', 'pronouns', 'age', 'role', 'backstory', 'personality', 'voice', 'wants', 'fears'] as const;
type Form = Record<(typeof TEXT_FIELDS)[number], string> & { visibility: Visibility };

const empty: Form = { name: '', pronouns: '', age: '', role: '', backstory: '', personality: '', voice: '', wants: '', fears: '', visibility: 'private' };

export default function CharacterEdit() {
  const { id } = useParams();
  const userId = useUserId()!;
  const nav = useNavigate();
  const [form, setForm] = useState<Form>(empty);
  const [tags, setTags] = useState('');
  const [images, setImages] = useState<CharImage[]>([]);
  const [mainId, setMainId] = useState<string | null>(null);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [newFile, setNewFile] = useState<File | null>(null);
  const [newKind, setNewKind] = useState<ImageKind>('art');
  const [newCredit, setNewCredit] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!id) return;
    (async () => {
      const [{ data: c, error: e1 }, { data: imgs }, { data: ct }] = await Promise.all([
        supabase.from('characters').select('*').eq('id', id).single(),
        supabase.from('images').select('*').eq('character_id', id).order('created_at'),
        supabase.from('character_tags').select('tags(name)').eq('character_id', id),
      ]);
      if (e1 || !c) return setError(e1?.message || 'Character not found.');
      const ch = c as Character;
      setForm({ ...empty, ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, ch[k] ?? ''])), visibility: ch.visibility } as Form);
      setMainId(ch.main_image_id);
      const list = (imgs ?? []) as CharImage[];
      setImages(list);
      setUrls(await signedUrls('character-images', list.map((i) => i.path)));
      setTags(((ct ?? []) as unknown as { tags: { name: string } | null }[]).map((r) => r.tags?.name).filter(Boolean).join(', '));
    })();
  }, [id]);

  const set = (k: keyof Form) => (e: { target: { value: string } }) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function addImage(characterId: string, file: File, makeMain: boolean) {
    const path = await uploadImage('character-images', userId, file);
    const palette = await extractPalette(file).catch(() => []);
    const { data, error } = await supabase.from('images')
      .insert({ character_id: characterId, path, kind: newKind, credit: newCredit || null, palette })
      .select().single();
    if (error) throw error;
    if (makeMain) await supabase.from('characters').update({ main_image_id: data.id, palette }).eq('id', characterId);
    return data as CharImage;
  }

  async function saveTags(characterId: string) {
    const names = [...new Set(tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))].slice(0, 20);
    await supabase.from('character_tags').delete().eq('character_id', characterId);
    if (!names.length) return;
    const { data, error } = await supabase.from('tags')
      .upsert(names.map((name) => ({ owner_id: userId, name })), { onConflict: 'owner_id,name' })
      .select('id');
    if (error) throw error;
    await supabase.from('character_tags').insert((data ?? []).map((t) => ({ character_id: characterId, tag_id: t.id })));
  }

  async function save(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.name.trim()) return setError('Give your character a name.');
    if (newFile) { const bad = checkFile(newFile); if (bad) return setError(bad); }
    setBusy(true);
    try {
      const values = { ...Object.fromEntries(TEXT_FIELDS.map((k) => [k, form[k].trim() || null])), visibility: form.visibility, updated_at: new Date().toISOString() };
      let characterId = id;
      if (id) {
        const { error } = await supabase.from('characters').update(values).eq('id', id);
        if (error) throw error;
      } else {
        const { data, error } = await supabase.from('characters').insert({ ...values, owner_id: userId }).select('id').single();
        if (error) throw error;
        characterId = data.id;
      }
      if (newFile) await addImage(characterId!, newFile, !mainId);
      await saveTags(characterId!);
      nav(`/c/${characterId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong while saving.');
    } finally {
      setBusy(false);
    }
  }

  async function makeMain(img: CharImage) {
    await supabase.from('characters').update({ main_image_id: img.id, palette: img.palette }).eq('id', id!);
    setMainId(img.id);
  }

  async function removeImage(img: CharImage) {
    await supabase.from('images').delete().eq('id', img.id);
    await supabase.storage.from('character-images').remove([img.path]);
    setImages((l) => l.filter((i) => i.id !== img.id));
    if (mainId === img.id) setMainId(null);
  }

  async function deleteCharacter() {
    if (!confirmDelete) return setConfirmDelete(true);
    await supabase.storage.from('character-images').remove(images.map((i) => i.path));
    await supabase.from('characters').delete().eq('id', id!);
    nav('/');
  }

  return (
    <main className="page">
      <form className="edit" onSubmit={save}>
        <section className="stack">
          <h2>Images</h2>
          {images.length > 0 && (
            <div className="imgs">
              {images.map((img) => (
                <figure key={img.id} className={img.id === mainId ? 'main' : ''}>
                  {urls[img.path] ? <img src={urls[img.path]} alt="" /> : <div className="ph" />}
                  <figcaption>
                    <span className="small">{IMAGE_KINDS.find((k) => k.value === img.kind)?.label}{img.credit ? ` · ${img.credit}` : ''}</span>
                    <span className="row">
                      {img.id === mainId ? <span className="badge">Main</span> : <button type="button" className="link small" onClick={() => makeMain(img)}>Make main</button>}
                      <button type="button" className="link small danger" onClick={() => removeImage(img)}>Remove</button>
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <label className="drop">
            <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => setNewFile(e.target.files?.[0] ?? null)} />
            <b>{newFile ? newFile.name : images.length ? 'Add another image' : 'Choose the main image'}</b>
            <span className="muted small">Your art, a Picrew, a commission or a face claim. PNG, JPG, WebP or GIF, up to 10 MB.</span>
          </label>
          <div className="two">
            <label className="field">Image type
              <select value={newKind} onChange={(e) => setNewKind(e.target.value as ImageKind)}>
                {IMAGE_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
              </select>
            </label>
            <label className="field">Credit (artist or link)
              <input value={newCredit} onChange={(e) => setNewCredit(e.target.value)} />
            </label>
          </div>
          {images.find((i) => i.id === mainId)?.palette && (
            <div><span className="label">Palette</span><Palette colors={images.find((i) => i.id === mainId)!.palette} /></div>
          )}
        </section>

        <section className="stack">
          <h2>Profile</h2>
          <label className="field">Name<input value={form.name} onChange={set('name')} required maxLength={120} /></label>
          <div className="three">
            <label className="field">Pronouns<input value={form.pronouns} onChange={set('pronouns')} /></label>
            <label className="field">Age<input value={form.age} onChange={set('age')} /></label>
            <label className="field">Visibility
              <select value={form.visibility} onChange={set('visibility')}>
                <option value="private">Private</option>
                <option value="public">Public (anyone with the link)</option>
              </select>
            </label>
          </div>
          <label className="field">Role or tagline<input value={form.role} onChange={set('role')} /></label>
          <label className="field">Tags (comma separated)<input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="witch, autumn, cozy" /></label>
          <label className="field">Backstory<textarea rows={4} value={form.backstory} onChange={set('backstory')} /></label>
          <div className="two">
            <label className="field">Personality<input value={form.personality} onChange={set('personality')} /></label>
            <label className="field">Voice and quirks<input value={form.voice} onChange={set('voice')} /></label>
            <label className="field">Wants<input value={form.wants} onChange={set('wants')} /></label>
            <label className="field">Fears<input value={form.fears} onChange={set('fears')} /></label>
          </div>
          {error && <p className="error" role="alert">{error}</p>}
          <div className="row">
            <button className="btn" disabled={busy}>{busy ? 'Saving…' : 'Save character'}</button>
            <button type="button" className="btn ghost" onClick={() => nav(-1)}>Cancel</button>
            <span className="spacer" />
            {id && <button type="button" className="btn ghost danger" onClick={deleteCharacter}>{confirmDelete ? 'Click again to delete' : 'Delete character'}</button>}
          </div>
        </section>
      </form>
    </main>
  );
}
