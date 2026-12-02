/**
 * 화면이 넘어가는 동안 보이는 대기 화면. 링크나 버튼을 누르면 다음 화면의 자료를 읽는 동안 바로 이것이 뜬다.
 */
export default function Loading() {
  return (
    <main className="flex grow flex-col items-center justify-center gap-6 px-6 py-24" role="status" aria-live="polite">
      <div className="moon moon-wait size-[92px] rounded-full" aria-hidden="true" />
      <p className="m-0 font-display text-lg tracking-[2px] text-moon">달빛을 따라가는 중</p>
      <div className="flex w-[160px] flex-col gap-2.5" aria-hidden="true">
        <span className="writing-line h-2.5 w-full rounded-full bg-moon/10" />
        <span className="writing-line h-2.5 w-[70%] rounded-full bg-moon/10" />
      </div>
    </main>
  );
}
