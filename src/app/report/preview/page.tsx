import type { Metadata } from 'next';
import { APP_NAME } from '@/config/app';
import { PreviewView } from './PreviewView';

export const metadata: Metadata = { title: `무료 맛보기 · ${APP_NAME}` };

export default function PreviewPage() {
  return <PreviewView />;
}
