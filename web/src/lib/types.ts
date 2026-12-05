export type Visibility = 'private' | 'public';
export type ImageKind = 'art' | 'commission' | 'picrew' | 'face_claim' | 'reference';

export interface Character {
  id: string;
  owner_id: string;
  name: string;
  pronouns: string | null;
  age: string | null;
  role: string | null;
  backstory: string | null;
  personality: string | null;
  voice: string | null;
  wants: string | null;
  fears: string | null;
  palette: string[] | null;
  visibility: Visibility;
  main_image_id: string | null;
  updated_at: string;
}

export interface CharImage {
  id: string;
  character_id: string;
  path: string;
  kind: ImageKind;
  credit: string | null;
  palette: string[] | null;
}

export interface Board {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  visibility: Visibility;
}

export type PinKind = 'character' | 'image' | 'note' | 'palette' | 'link';

export interface Pin {
  id: string;
  board_id: string;
  kind: PinKind;
  character_id: string | null;
  image_path: string | null;
  image_url: string | null;
  note_text: string | null;
  palette: string[] | null;
  link_url: string | null;
  caption: string | null;
  sort_order: number;
}

export const IMAGE_KINDS: { value: ImageKind; label: string }[] = [
  { value: 'art', label: 'My own art' },
  { value: 'commission', label: 'Commissioned art' },
  { value: 'picrew', label: 'Picrew / maker' },
  { value: 'face_claim', label: 'Face claim' },
  { value: 'reference', label: 'Reference' },
];
