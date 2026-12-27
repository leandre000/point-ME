import type { Metadata } from 'next';
import { StaffFrame } from '@/components/staff/frame';

export const metadata: Metadata = { title: 'PointMe staff', robots: { index: false, follow: false } };
export default function Layout({ children }: { children: React.ReactNode }) { return <StaffFrame>{children}</StaffFrame>; }
