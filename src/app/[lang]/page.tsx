import { notFound } from 'next/navigation';
import { App } from '@/components/App';
import { isLang } from '@/lib/i18n';
export default async function Page({ params }: { params: Promise<{ lang: string }> }) { const { lang } = await params; if (!isLang(lang)) notFound(); return <App lang={lang} />; }
