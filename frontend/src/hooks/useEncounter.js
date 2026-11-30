import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { useApi, errMsg } from "@/lib/api";

export function useEncounter(id) {
  const api = useApi();
  const [enc, setEnc] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

  const refresh = useCallback(async () => {
    try {
      const r = await api.get(`/encounters/${id}`);
      setEnc(r.data);
      setError(null);
    } catch (e) {
      setError(errMsg(e));
    }
  }, [api, id]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Runs a mutating call, stores the returned encounter, toasts failures.
  const act = useCallback(async (label, fn, okMsg) => {
    setBusy(label);
    try {
      const r = await fn(api);
      if (r?.data?.id) setEnc(r.data);
      if (okMsg) toast.success(okMsg);
      return r?.data ?? true;
    } catch (e) {
      toast.error(errMsg(e));
      return null;
    } finally {
      setBusy(null);
    }
  }, [api]);

  return { api, enc, setEnc, error, refresh, act, busy };
}
