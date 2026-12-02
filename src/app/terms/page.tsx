import type { Metadata } from 'next';
import Link from 'next/link';
import { LegalPage, LegalSection } from '@/components/legal';
import {
  ANON_RETENTION_DAYS, APP_NAME, CONTACT_EMAIL, INVITE_TTL_DAYS, MIN_AGE, OPERATOR_NAME, OPERATOR_REPRESENTATIVE, REPORT_PRICE,
} from '@/config/app';

export const metadata: Metadata = { title: `이용약관 · ${APP_NAME}` };

const link = 'text-brass underline underline-offset-4';

export default function TermsPage() {
  return (
    <LegalPage title="이용약관">
      <LegalSection title="제1조 (목적)">
        <p>
          이 약관은 {OPERATOR_NAME}(이하 &quot;운영자&quot;)가 제공하는 {APP_NAME}(이하 &quot;서비스&quot;)의 이용 조건과 절차, 운영자와 이용자의
          권리와 의무를 정합니다.
        </p>
      </LegalSection>

      <LegalSection title="제2조 (운영자)">
        <ul>
          <li>운영자: {OPERATOR_NAME}</li>
          <li>대표: {OPERATOR_REPRESENTATIVE}</li>
          <li>문의: {CONTACT_EMAIL}</li>
        </ul>
      </LegalSection>

      <LegalSection title="제3조 (서비스의 내용과 성격)">
        <ol>
          <li>서비스는 이용자가 입력한 생년월일시로 사주를 계산하고, 그 결과를 캐릭터 &quot;월하&quot;의 말투로 풀어 쓴 글(이하 &quot;풀이&quot;)과 그림을 제공합니다.</li>
          <li>사주 계산은 정해진 산식으로 하고, 풀이 글과 &quot;인연의 초상&quot; 그림은 인공지능이 만듭니다. 초상은 실존 인물과 관계없는 가상의 인물입니다.</li>
          <li>
            서비스의 모든 내용은 <strong>재미와 참고를 위한 것</strong>입니다. 의료, 법률, 재무, 투자, 진로에 관한 전문적인 조언이 아니며, 중요한
            결정의 근거로 삼아서는 안 됩니다. 운영자는 풀이 내용이 사실과 맞거나 실제로 이루어지는 것을 보증하지 않습니다.
          </li>
          <li>친구 초대와 궁합 기능은 두 사람의 사주를 비교한 점수와 풀이를 제공합니다.</li>
        </ol>
      </LegalSection>

      <LegalSection title="제4조 (이용 자격)">
        <ol>
          <li>서비스는 만 {MIN_AGE}세 이상만 이용할 수 있습니다.</li>
          <li>미성년자가 유료 서비스를 결제하려면 법정대리인의 동의가 필요합니다. 동의 없이 한 결제는 미성년자 본인이나 법정대리인이 취소할 수 있습니다.</li>
        </ol>
      </LegalSection>

      <LegalSection title="제5조 (계정)">
        <ol>
          <li>정보를 입력하면 가입 절차 없이 임시 계정이 만들어지고, 사주의 여덟 글자를 볼 수 있습니다. 임시 계정과 그 안의 정보는 {ANON_RETENTION_DAYS}일 뒤 자동으로 삭제됩니다.</li>
          <li>구글 계정으로 로그인하면 임시 계정이 정식 계정이 되고, 입력한 정보와 풀이가 계정에 남습니다.</li>
          <li>한 계정에는 사주가 하나입니다. 한 번 입력한 생년월일시와 성별은 고칠 수 없습니다.</li>
          <li>이용자는 자신의 정보를 정확하게 입력해야 하고, 다른 사람의 계정을 사용하거나 다른 사람인 것처럼 가장해서는 안 됩니다.</li>
          <li>
            이용자는 언제든지 <Link href="/account" className={link}>계정 삭제</Link>로 탈퇴할 수 있습니다. 탈퇴하면 계정의 정보가 삭제되고 되돌릴 수 없습니다.
          </li>
        </ol>
      </LegalSection>

      <LegalSection title="제6조 (유료 서비스와 결제)">
        <ol>
          <li>사주의 여덟 글자와 일간, 희귀도는 무료로 보여 주고, 풀이 열 장과 인연의 초상은 유료입니다. {REPORT_PRICE > 0 ? `가격은 ${REPORT_PRICE.toLocaleString('ko-KR')}원이며, ` : ''}결제 화면에 표시된 금액이 결제 금액입니다. 풀이가 어떤 글인지는 견본으로 미리 볼 수 있습니다.</li>
          <li>결제는 결제 대행사 페이앱(PayApp)을 통해 이루어집니다. 결제가 승인되면 유료 내용이 계정에 열리고, 풀이를 쓰기 시작합니다.</li>
          <li>유료 내용은 결제한 계정에서 기간 제한 없이 다시 볼 수 있습니다. 다만 서비스가 종료되는 경우에는 제12조를 따릅니다.</li>
          <li>궁합 풀이는 무료이지만, 두 사람이 모두 자신의 풀이를 결제하고 서로 이어져 있을 때만 전체가 열립니다.</li>
        </ol>
      </LegalSection>

      <LegalSection title="제7조 (청약철회와 환불)">
        <p>
          청약철회와 환불은 <Link href="/refund" className={link}>환불 규정</Link>을 따릅니다. 풀이를 쓰기 시작한 뒤에는 디지털콘텐츠의 제공이 개시된
          것이어서 청약철회가 제한되며, 운영자는 결제 전에 이를 알리고 동의를 받습니다.
        </p>
      </LegalSection>

      <LegalSection title="제8조 (초대, 친구, 궁합, 공유)">
        <ol>
          <li>초대 링크를 만들면 그 링크를 받은 사람에게 만든 사람의 별명과 일간이 표시됩니다. 초대 링크는 {INVITE_TTL_DAYS}일 동안 유효합니다.</li>
          <li>초대받은 사람이 로그인하고 &quot;붉은 실 잇기&quot;를 하면 두 사람이 이어지고, 서로의 목록에 별명, 일간, 둘의 궁합 점수와 한 줄 평이 표시됩니다.</li>
          <li>생년월일시와 사주 전체는 상대에게 표시되지 않습니다. 다만 궁합 풀이에는 두 사람의 넘치는 기운과 부족한 기운 같은 사주의 요약이 담깁니다.</li>
          <li>공유 카드에는 별명, 일간, 점수, 한 줄 평이 담깁니다. 궁합 공유 카드에는 상대의 별명과 일간도 담기므로, 공개된 곳에 올릴 때는 상대의 뜻을 존중해야 합니다.</li>
        </ol>
      </LegalSection>

      <LegalSection title="제9조 (이용자의 의무)">
        <p>이용자는 다음 행위를 해서는 안 됩니다.</p>
        <ul>
          <li>다른 사람의 정보를 그 사람의 동의 없이 입력하거나 도용하는 행위</li>
          <li>별명이나 질문에 다른 사람의 권리를 침해하거나 법령에 어긋나는 내용을 적는 행위</li>
          <li>자동화된 수단으로 서비스를 대량으로 이용하거나, 서비스의 운영을 방해하는 행위</li>
          <li>서비스의 내용을 운영자의 동의 없이 복제하여 판매하는 등 영리 목적으로 이용하는 행위</li>
          <li>결제를 부정한 방법으로 하거나 서비스의 보안을 우회하려는 행위</li>
        </ul>
        <p>이용자가 위 의무를 어기면 운영자는 서비스 이용을 제한하거나 계정을 삭제할 수 있습니다.</p>
      </LegalSection>

      <LegalSection title="제10조 (지식재산권)">
        <ol>
          <li>&quot;월하&quot; 캐릭터와 그림, 서비스의 디자인, 문구, 프로그램에 대한 권리는 운영자에게 있습니다.</li>
          <li>이용자는 자신의 풀이, 인연의 초상, 공유 카드를 개인적인 용도로 저장하고 공유할 수 있습니다.</li>
        </ol>
      </LegalSection>

      <LegalSection title="제11조 (서비스의 변경)">
        <p>
          운영자는 풀이의 구성, 사주 계산 기준, 사용하는 인공지능 모델 등 서비스의 내용을 바꿀 수 있습니다. 이미 만들어져 저장된 풀이는 바뀌지 않습니다.
        </p>
      </LegalSection>

      <LegalSection title="제12조 (서비스의 중단과 종료)">
        <ol>
          <li>운영자는 점검, 장애, 외부 서비스(인공지능 모델, 결제, 서버 등)의 사정으로 서비스의 전부 또는 일부를 잠시 멈출 수 있습니다.</li>
          <li>서비스를 종료할 때는 종료 30일 전까지 서비스 화면에 알립니다. 결제하고도 유료 내용을 받지 못한 이용자에게는 결제 금액을 환불합니다.</li>
        </ol>
      </LegalSection>

      <LegalSection title="제13조 (책임의 한계)">
        <ol>
          <li>운영자는 풀이의 내용을 믿고 내린 결정이나 그 결과에 대해 책임지지 않습니다.</li>
          <li>운영자는 천재지변, 외부 서비스의 장애 등 운영자가 통제할 수 없는 사유로 서비스를 제공하지 못한 경우 책임지지 않습니다.</li>
          <li>이용자 사이에 생긴 분쟁(초대, 친구 연결, 공유 카드의 게시 등)에 대해 운영자는 개입할 의무가 없습니다.</li>
          <li>위 내용은 운영자의 고의 또는 중대한 과실로 생긴 손해에는 적용되지 않습니다.</li>
        </ol>
      </LegalSection>

      <LegalSection title="제14조 (개인정보 보호)">
        <p>
          운영자는 이용자의 개인정보를 <Link href="/privacy" className={link}>개인정보 처리방침</Link>에 따라 처리합니다.
        </p>
      </LegalSection>

      <LegalSection title="제15조 (약관의 변경)">
        <p>
          운영자는 관련 법령을 어기지 않는 범위에서 약관을 바꿀 수 있습니다. 바꿀 때는 시행 7일 전(이용자에게 불리한 변경은 30일 전)부터 서비스 화면에
          알립니다. 바뀐 약관에 동의하지 않는 이용자는 탈퇴할 수 있습니다.
        </p>
      </LegalSection>

      <LegalSection title="제16조 (준거법과 관할)">
        <p>이 약관은 대한민국 법에 따라 해석하며, 서비스와 관련한 분쟁의 관할 법원은 민사소송법에 따라 정합니다.</p>
      </LegalSection>
    </LegalPage>
  );
}
