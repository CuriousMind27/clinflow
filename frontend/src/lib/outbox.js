// Device-local persistence so capture survives network loss, crashes and restarts.
const okey = (id) => `clinflow_outbox_${id}`;
const dkey = (id) => `clinflow_draft_${id}`;

const read = (k, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? fallback;
  } catch {
    return fallback;
  }
};

export const getOutbox = (id) => read(okey(id), []);
export const pushOutbox = (id, seg) => localStorage.setItem(okey(id), JSON.stringify([...getOutbox(id), seg]));
const dropFromOutbox = (id, clientId) =>
  localStorage.setItem(okey(id), JSON.stringify(getOutbox(id).filter((s) => s.client_id !== clientId)));

export const getDraft = (id) => read(dkey(id), null);
export const setDraft = (id, text) =>
  text ? localStorage.setItem(dkey(id), JSON.stringify({ text, at: new Date().toISOString() })) : localStorage.removeItem(dkey(id));

export const clearLocal = (id) => {
  localStorage.removeItem(okey(id));
  localStorage.removeItem(dkey(id));
};

export const newClientId = () => `seg-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

// Sends queued segments in order; server dedupes by client_id so retries never duplicate.
export async function flushOutbox(api, id) {
  let latest = null;
  for (const seg of getOutbox(id)) {
    const r = await api.post(`/encounters/${id}/segments`, seg);
    latest = r.data;
    dropFromOutbox(id, seg.client_id);
  }
  return latest;
}
