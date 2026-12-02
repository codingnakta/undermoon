import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection } from '@/components/legal';
import { APP_NAME, CONTACT_EMAIL } from '@/config/app';

export const metadata: Metadata = { title: `환불 규정 · ${APP_NAME}` };

export default function RefundPage() {
  return (
    <LegalPage title="환불 규정">
      <LegalSection title="1. 풀이를 쓰기 전">
        <p>
          결제한 뒤 유료 풀이를 쓰기 시작하기 전이라면, 결제한 날부터 7일 안에 청약을 철회하고 결제 금액 전부를 환불받을 수 있습니다.
        </p>
      </LegalSection>

      <LegalSection title="2. 풀이를 쓰기 시작한 뒤">
        <p>
          결제를 마치고 풀이 화면이 열리면 곧바로 유료 풀이를 쓰기 시작합니다. 풀이를 쓰기 시작한 뒤에는 디지털콘텐츠의 제공이 개시된 것이어서
          「전자상거래 등에서의 소비자보호에 관한 법률」에 따라 청약철회가 제한되고, 환불되지 않습니다.
        </p>
        <p>
          운영자는 결제 화면에서 이 내용을 알리고 동의를 받습니다. 결제 전에 <Link href="/sample" className="text-brass underline underline-offset-4">풀이 견본</Link>으로
          풀이의 내용과 말투를 미리 확인할 수 있습니다.
        </p>
      </LegalSection>

      <LegalSection title="3. 풀이가 제대로 제공되지 않은 경우">
        <ul>
          <li>결제했는데 풀이가 열리지 않거나, 일부 장이나 그림이 만들어지지 않은 경우 다시 만들어 드립니다.</li>
          <li>다시 만들어도 해결되지 않으면 결제 금액 전부를 환불합니다.</li>
          <li>표시된 내용과 다르게 제공된 경우에는 그 사실을 안 날부터 30일 안, 제공받은 날부터 3개월 안에 환불을 요청할 수 있습니다.</li>
        </ul>
      </LegalSection>

      <LegalSection title="4. 궁합 풀이">
        <p>궁합 풀이와 공유 카드는 무료로 제공하는 기능이라 환불 대상이 아닙니다.</p>
      </LegalSection>

      <LegalSection title="5. 미성년자의 결제">
        <p>미성년자가 법정대리인의 동의 없이 결제한 경우, 미성년자 본인이나 법정대리인이 결제를 취소할 수 있습니다.</p>
      </LegalSection>

      <LegalSection title="6. 환불을 요청하는 방법">
        <ul>
          <li>{CONTACT_EMAIL}로 로그인에 쓴 구글 계정의 이메일, 결제한 날짜, 환불을 요청하는 까닭을 적어 보내 주세요.</li>
          <li>환불 대상으로 확인되면 확인한 날부터 3영업일 안에 결제를 취소합니다. 실제로 돈이 돌아오는 때는 결제 수단(카드사 등)에 따라 다를 수 있습니다.</li>
          <li>환불되면 유료 풀이는 다시 잠깁니다.</li>
        </ul>
      </LegalSection>
    </LegalPage>
  );
}
