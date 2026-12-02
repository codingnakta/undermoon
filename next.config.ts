import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // 공유 카드를 합성할 때 서버가 파일로 읽는 글꼴과 그림. 서버 묶음에 함께 넣는다
  outputFileTracingIncludes: {
    '/api/share/*': ['./src/assets/fonts/*.ttf', './public/assets/frame/*.png', './public/assets/ilgan/*.png'],
    '/dev/share': ['./src/assets/fonts/*.ttf', './public/assets/frame/*.png', './public/assets/ilgan/*.png'],
  },
};

export default nextConfig;
