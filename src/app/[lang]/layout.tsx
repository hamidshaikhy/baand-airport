import '@fontsource/b612/latin-400.css';
import '@fontsource/b612/latin-700.css';
import '@fontsource-variable/vazirmatn/wght.css';
import '../globals.css';
import type { Metadata, Viewport } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { DICT, dirOf, isLang, LANGS } from '@/lib/i18n';

export const dynamicParams = false;
export const generateStaticParams = () => LANGS.map((lang) => ({ lang }));
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#ffc414' };
type Props = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params; if (!isLang(lang)) return {};
  return { title: DICT[lang].title, description: DICT[lang].description, icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}/icon.svg` } };
}
export default async function Layout({ children, params }: Props & { children: ReactNode }) {
  const { lang } = await params; if (!isLang(lang)) notFound();
  return <html lang={lang} dir={dirOf(lang)}><body>{children}</body></html>;
}
