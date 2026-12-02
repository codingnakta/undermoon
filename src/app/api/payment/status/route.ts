/**
 * 내 결제가 반영됐는지. 결제를 마치고 돌아온 화면이 PayApp의 통보를 기다리는 동안 물어본다.
 */
import { NextResponse } from 'next/server';
import { hasPaid } from '@/lib/data/report';
import { getCurrentUser } from '@/lib/supabase/server';

export type PaymentStatusResponse = { paid: boolean };

export async function GET() {
  const { supabase, user } = await getCurrentUser();
  const paid = Boolean(user) && !user!.is_anonymous && (await hasPaid(supabase, user!.id));
  return NextResponse.json<PaymentStatusResponse>({ paid }, { headers: { 'Cache-Control': 'no-store' } });
}
