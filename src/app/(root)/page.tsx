'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { isLang, LANGS } from '@/lib/i18n';

/** Sends people to the language they used last, or the one their browser asks for. */
export default function Root() {
  const router = useRouter();
  useEffect(() => {
    let saved: string | null = null;
    try { saved = localStorage.getItem('baand-lang'); } catch { /* private mode */ }
    const wanted = saved && isLang(saved) ? saved : (navigator.languages ?? []).map((l) => l.slice(0, 2)).find(isLang);
    router.replace(`/${wanted ?? 'en'}/`);
  }, [router]);
  return <p style={{ font: '18px system-ui', padding: 24 }}>{LANGS.map((l) => <a key={l} href={`${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/${l}/`} style={{ marginInlineEnd: 16 }}>{l}</a>)}</p>;
}
