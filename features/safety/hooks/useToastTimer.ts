import { useAppDispatch } from '@/store/hooks';
import { toastHidden } from '@/store/slices/safetySlice';
import { useEffect } from 'react';

const TOAST_MS = 5000;

/** Toast 5 sn sonra kendiliğinden kalkar (zamanlayıcı dış sistemdir; yeni toast eskisinin süresini sıfırlar). */
export function useToastTimer(id: number | undefined) {
  const dispatch = useAppDispatch();
  useEffect(() => {
    if (id == null) return;
    const timer = setTimeout(() => dispatch(toastHidden(id)), TOAST_MS);
    return () => clearTimeout(timer);
  }, [id, dispatch]);
}
