import { getSupabaseClient } from './supabaseClient';

export type PhotoFrameStyle = 'polaroid' | 'postcard' | 'film';

export interface SavedIslandPhoto {
  id: string;
  owner_id: string;
  room_code: string;
  storage_path: string;
  caption: string;
  players: string[];
  frame_style: PhotoFrameStyle;
  is_shared: boolean;
  taken_at: string;
  signedUrl: string;
}

export interface IslandStatusResponse {
  island: string;
  serverTime: string;
  secondsUntilMidnightUtc: number;
  message: string;
}

const BUCKET = 'island-photos';

export async function uploadIslandPhoto(params: {
  blob: Blob;
  roomCode: string;
  caption: string;
  players: string[];
  frameStyle: PhotoFrameStyle;
  isShared?: boolean;
}): Promise<{ ok: true; photo: SavedIslandPhoto } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase is not configured.' };

  const { data: userData, error: userErr } = await client.auth.getUser();
  if (userErr || !userData.user) {
    return { ok: false, error: 'Sign in first to save photos to the shared cloud gallery.' };
  }

  const uid = userData.user.id;
  const filename = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
  const storagePath = `${uid}/${filename}`;

  const { error: uploadErr } = await client.storage.from(BUCKET).upload(storagePath, params.blob, {
    contentType: 'image/png',
    upsert: false,
  });

  if (uploadErr) {
    return { ok: false, error: uploadErr.message };
  }

  const { data: row, error: insertErr } = await client
    .from('island_photos')
    .insert({
      owner_id: uid,
      room_code: (params.roomCode || 'SOLO').slice(0, 24),
      storage_path: storagePath,
      caption: params.caption.trim().slice(0, 180),
      players: params.players,
      frame_style: params.frameStyle,
      is_shared: params.isShared ?? true,
    })
    .select()
    .single();

  if (insertErr || !row) {
    // Clean up orphaned blob if DB insert failed
    await client.storage.from(BUCKET).remove([storagePath]);
    return { ok: false, error: insertErr?.message ?? 'Failed to save photo record.' };
  }

  const { data: signed } = await client.storage.from(BUCKET).createSignedUrl(storagePath, 3600);
  return {
    ok: true,
    photo: {
      ...(row as Omit<SavedIslandPhoto, 'signedUrl'>),
      signedUrl: signed?.signedUrl ?? '',
    },
  };
}

export async function listIslandPhotos(): Promise<{ ok: true; photos: SavedIslandPhoto[] } | { ok: false; error: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase is not configured.' };

  const { data: rows, error } = await client
    .from('island_photos')
    .select('id, owner_id, room_code, storage_path, caption, players, frame_style, is_shared, taken_at')
    .order('taken_at', { ascending: false })
    .limit(24);

  if (error) return { ok: false, error: error.message };
  if (!rows || rows.length === 0) return { ok: true, photos: [] };

  const paths = rows.map((r) => r.storage_path as string);
  const { data: signedList } = await client.storage.from(BUCKET).createSignedUrls(paths, 3600);
  const urlMap = new Map<string, string>();
  signedList?.forEach((item) => {
    if (item.path && item.signedUrl) urlMap.set(item.path, item.signedUrl);
  });

  const photos: SavedIslandPhoto[] = rows.map((r) => ({
    id: r.id as string,
    owner_id: r.owner_id as string,
    room_code: r.room_code as string,
    storage_path: r.storage_path as string,
    caption: r.caption as string,
    players: (r.players as string[]) ?? [],
    frame_style: r.frame_style as PhotoFrameStyle,
    is_shared: Boolean(r.is_shared),
    taken_at: r.taken_at as string,
    signedUrl: urlMap.get(r.storage_path as string) ?? '',
  }));

  return { ok: true, photos };
}

export async function deleteIslandPhoto(photo: SavedIslandPhoto): Promise<{ ok: boolean; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase is not configured.' };

  const { error: dbErr } = await client.from('island_photos').delete().eq('id', photo.id);
  if (dbErr) return { ok: false, error: dbErr.message };

  await client.storage.from(BUCKET).remove([photo.storage_path]);
  return { ok: true };
}

export async function fetchConnectionCheck(): Promise<{
  ok: boolean;
  source: string;
  message: string;
}> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, source: 'none', message: 'Supabase env vars not set.' };

  const { data, error } = await client.from('todos').select('id, title').limit(3);
  if (error) {
    return {
      ok: false,
      source: 'todos',
      message: error.message.includes('does not exist') || error.code === 'PGRST205'
        ? 'Connected to Supabase! Schema migration not pushed yet.'
        : error.message,
    };
  }
  const first = data?.[0] as { title?: string } | undefined;
  return {
    ok: true,
    source: 'todos',
    message: first?.title ? `Read row: "${first.title}"` : 'Connected (table is empty).',
  };
}

export async function fetchIslandStatusEdgeFunction(): Promise<IslandStatusResponse | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.functions.invoke<IslandStatusResponse>('island-status');
  if (error || !data) return null;
  return data;
}
