'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

/** 움직임을 줄이도록 설정했거나 데이터를 아끼는 중이면 영상을 틀지 않는다 */
function wantsVideo(): boolean {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return !connection?.saveData;
}
const noSubscribe = () => () => {};

/**
 * 그림 위에 겹쳐 트는 영상. 같은 그림을 움직이게 만든 것이라, 그림과 같은 자리·같은 크기로 놓는다.
 *
 * 그림은 그대로 밑에 깔려 있고, 영상은 재생이 시작된 뒤에야 서서히 나타난다.
 * 그래서 영상이 늦게 오거나 자동 재생이 막힌 기기(저전력 모드 등)에서는 그림이 그대로 보인다.
 * 소리는 없고, 끝나면 처음부터 다시 돈다.
 */
export function HeroVideo({ src, className = '' }: { src: string; className?: string }) {
  // 서버에서 그릴 때는 넣지 않고, 화면이 뜬 뒤 기기 설정을 보고 넣는다
  const enabled = useSyncExternalStore(noSubscribe, wantsVideo, () => false);
  const video = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    // 자동 재생이 막혀도 오류로 두지 않는다. 그림이 그대로 보인다
    void video.current?.play().catch(() => {});
  }, [enabled]);

  if (!enabled) return null;
  return (
    <video
      ref={video}
      src={src}
      muted
      loop
      playsInline
      autoPlay
      preload="auto"
      aria-hidden="true"
      tabIndex={-1}
      disablePictureInPicture
      onPlaying={() => setPlaying(true)}
      className={`pointer-events-none absolute inset-0 size-full transition-opacity duration-700 ${playing ? 'opacity-100' : 'opacity-0'} ${className}`}
    />
  );
}
