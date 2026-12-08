import { AlertCircle, LoaderCircle } from 'lucide-react';

export function Loading({ label = 'Loading' }: { label?: string }) {
  return <div className="feedback" role="status"><LoaderCircle className="spin" size={20} />{label}</div>;
}

export function ErrorMessage({ message }: { message: string }) {
  return <div className="notice notice-error" role="alert"><AlertCircle size={18} />{message}</div>;
}

export function EmptyState({ title, body }: { title: string; body: string }) {
  return <div className="empty-state"><span className="eyebrow">NOTHING HERE YET</span><h2>{title}</h2><p>{body}</p></div>;
}
