import type { ReactElement } from 'react';

/** Original pixel-art icons, drawn as crisp SVG rects from character grids. */
const PAL: Record<string, string> = {
  k: '#3b2a17', // ink outline
  K: '#25291F', // olive dark
  p: '#f5e7c4', // parchment
  g: '#b5a46a', // gold
  y: '#e2b94a', // bright gold
  W: '#fffaf0', // white
  w: '#f3d9a6', // cream
  R: '#c8463f', // red
  r: '#8e2f2b', // dark red
  B: '#2f5fa8', // blue
  b: '#7fb2dc', // water
  G: '#9cc45a', // leaf light
  m: '#5f9a3c', // leaf
  d: '#3d6f2b', // leaf dark
  t: '#6b4a2a', // trunk
  s: '#d9c9a0', // stone
  S: '#a8987a', // stone shade
  P: '#f08cb0', // pink
  c: '#9a6a32', // leather
  O: '#e8892b', // orange
  E: '#2f8a3e', // flag green
  N: '#24356e', // navy
  C: '#c98d5e', // crust
};

const SPRITES: Record<string, string[]> = {
  book: [
    '..kkkk....kkkk..',
    '.kwwwwkkkkwwwwk.',
    'kwwwwwwkkwwwwwwk',
    'kwSSSwwkkwwSSSwk',
    'kwwwwwwkkwwwwwwk',
    'kwSSSSwkkwSSSSwk',
    'kwwwwwwkkwwwwwwk',
    'kkkkkkkkkkkkkkkk',
    '.cccccccccccccc.',
  ],
  fork: [
    'k.k.k...kk',
    'k.k.k..kkk',
    'k.k.k..kkk',
    'kkkkk..kkk',
    '.kkk...kkk',
    '..k.....kk',
    '..k.....k.',
    '..k.....k.',
    '..k.....k.',
    '..k.....k.',
  ],
  tree: [
    '...dddd...',
    '..dGGmmd..',
    '.dGGmmmmd.',
    '.dGmmmmdd.',
    'dmmmmmdddd',
    'dmmmddddmd',
    '.ddddddd..',
    '....tt....',
    '....tt....',
    '...tttt...',
  ],
  sparkle: [
    '.....k.....',
    '....kyk....',
    '....kyk....',
    '...kyWyk...',
    'kkkyWWWykkk',
    'kyyWWWWWyyk',
    'kkkyWWWykkk',
    '...kyWyk...',
    '....kyk....',
    '....kyk....',
    '.....k.....',
  ],
  bowl: [
    '.....kk.k..',
    '....kGGk...',
    'kkkkkkkkkkk',
    'kwwwwwwwwwk',
    'kRRRRRRRRRk',
    '.kRRWRRRRk.',
    '..kRRRRRk..',
    '...kkkkk...',
    '..kkkkkkk..',
  ],
  ferry: [
    '....kk......',
    '....kRk.....',
    '..kkkkkkkk..',
    '..kWbWbWbk..',
    'kkkkkkkkkkkk',
    'kWWWWWWWWWWk',
    '.kBBBBBBBBk.',
    '..kkkkkkkk..',
    'bbb.bbb.bbb.',
  ],
  museum: [
    '....kkk....',
    '..kkssskk..',
    'kkssssssskk',
    'kkkkkkkkkkk',
    '.s.s.s.s.s.',
    '.s.s.s.s.s.',
    '.S.S.S.S.S.',
    '.S.S.S.S.S.',
    'kkkkkkkkkkk',
    'sssssssssss',
  ],
  pier: [
    '...y.......',
    '..kyk......',
    '...k.......',
    '...k.......',
    'kkkkkkkkkkk',
    'ggggggggggg',
    'k.k.k.k.k.k',
    'bbbbbbbbbbb',
    '.b.b.b.b.b.',
  ],
  star: [
    '....k....',
    '...kyk...',
    'kkkkyykkk',
    'kyyyWyyyk',
    '.kyyyyyk.',
    '..kyyyk..',
    '.kyykyyk.',
    '.kyk.kyk.',
    '.kk...kk.',
  ],
  market: [
    'RWRWRWRWR',
    'RWRWRWRWR',
    '.k.....k.',
    '.k.....k.',
    '.kyRmyGk.',
    '.kkkkkkk.',
  ],
  heart: [
    '.kk.kk.',
    'kRRkRRk',
    'kRWRRRk',
    'kRRRRRk',
    '.kRRRk.',
    '..kRk..',
    '...k...',
  ],
  cup: [
    '..k.k...',
    '.k.k....',
    'kkkkkkk.',
    'kWWWWWkk',
    'kWWWWWk.k',
    'kWWWWWkk',
    '.kWWWk..',
    'kkkkkkkk',
  ],
  pin: [
    '..kkkk..',
    '.kRRRRk.',
    'kRRWWRrk',
    'kRWWWWrk',
    'kRRWWRrk',
    '.kRRRrk.',
    '..kRrk..',
    '..kRrk..',
    '...kk...',
  ],
  plus: ['..kkk..', '..kkk..', 'kkkkkkk', 'kkkkkkk', 'kkkkkkk', '..kkk..', '..kkk..'],
  minus: ['kkkkkkk', 'kkkkkkk', 'kkkkkkk'],
  target: [
    '...kkk...',
    '.kk...kk.',
    '.k.....k.',
    'k...k...k',
    'k..kkk..k',
    'k...k...k',
    '.k.....k.',
    '.kk...kk.',
    '...kkk...',
  ],
  search: [
    '.kkk....',
    'k...k...',
    'k...k...',
    'k...k...',
    '.kkkk...',
    '....kk..',
    '.....kk.',
    '......kk',
  ],
  close: ['kk...kk', '.kk.kk.', '..kkk..', '...k...', '..kkk..', '.kk.kk.', 'kk...kk'],
  skyline: [
    '........y.......',
    '.......yyy......',
    '.......yKy......',
    '...y...yyy...y..',
    '..yyy..yKy..yyy.',
    '..yKy.yyyyy.yKy.',
    'y.yyy.yKyKy.yyy.',
    'yyyKyyyyyyyyyKyy',
    'yKyyyKyKyKyyyyKy',
    'yyyyyyyyyyyyyyyy',
  ],
  'flag-tw': [
    'BBBBBRRRRRR',
    'BBWBBRRRRRR',
    'BWWWBRRRRRR',
    'BBWBBRRRRRR',
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
  ],
  'flag-jp': [
    'WWWWWWWWWWW',
    'WWWWRRRWWWW',
    'WWWRRRRRWWW',
    'WWWRRRRRWWW',
    'WWWRRRRRWWW',
    'WWWWRRRWWWW',
    'WWWWWWWWWWW',
  ],
  'flag-kr': [
    'WWWWWWWWWWW',
    'WkWWWWWWWkW',
    'WWWWRRRWWWW',
    'WWWRRRBBWWW',
    'WWWWBBBWWWW',
    'WkWWWWWWWkW',
    'WWWWWWWWWWW',
  ],
  'flag-vn': [
    'RRRRRRRRRRR',
    'RRRRRyRRRRR',
    'RRRRyyyRRRR',
    'RRRyyyyyRRR',
    'RRRRyRyRRRR',
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
  ],
  'flag-th': [
    'RRRRRRRRRRR',
    'WWWWWWWWWWW',
    'BBBBBBBBBBB',
    'BBBBBBBBBBB',
    'WWWWWWWWWWW',
    'RRRRRRRRRRR',
  ],
  'flag-cn': [
    'RRRRRRRRRRR',
    'RyyRRyRRRRR',
    'RyyRRRyRRRR',
    'RRRRRyRRRRR',
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
  ],
  'flag-it': [
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
  ],
  'flag-mx': [
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
    'EEEWccWRRRR',
    'EEEWmcWRRRR',
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
    'EEEWWWWRRRR',
  ],
  'flag-in': [
    'OOOOOOOOOOO',
    'OOOOOOOOOOO',
    'WWWWWBWWWWW',
    'WWWWBWBWWWW',
    'WWWWWBWWWWW',
    'EEEEEEEEEEE',
    'EEEEEEEEEEE',
  ],
  'flag-fr': [
    'NNNNWWWWRRRR',
    'NNNNWWWWRRRR',
    'NNNNWWWWRRRR',
    'NNNNWWWWRRRR',
    'NNNNWWWWRRRR',
    'NNNNWWWWRRRR',
    'NNNNWWWWRRRR',
  ],
  'flag-gr': [
    'BBWBBBBBBBB',
    'WWWWWWWWWWW',
    'BBWBBBBBBBB',
    'WWWWWWWWWWW',
    'BBBBBBBBBBB',
    'WWWWWWWWWWW',
    'BBBBBBBBBBB',
  ],
  'flag-es': [
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
    'yyyyyyyyyyy',
    'yyRyyyyyyyy',
    'yyyyyyyyyyy',
    'RRRRRRRRRRR',
    'RRRRRRRRRRR',
  ],
  'flag-us': [
    'NWNWNRRRRRR',
    'NNWNNWWWWWW',
    'NWNWNRRRRRR',
    'WWWWWWWWWWW',
    'RRRRRRRRRRR',
    'WWWWWWWWWWW',
    'RRRRRRRRRRR',
  ],
  pizza: [
    'kkkkkkkkkk',
    'kCCCCCCCCk',
    '.kyRyyyRk.',
    '.kyyyRyyk.',
    '..kyRyyk..',
    '..kyyyyk..',
    '...kRyk...',
    '...kyyk...',
    '....kk....',
  ],
  cake: [
    '....R....',
    '....k....',
    '..kkkkk..',
    '.kPPPPPk.',
    'kWWWWWWWk',
    'kPPPPPPPk',
    'kCCCCCCCk',
    'kCCCCCCCk',
    '.kkkkkkk.',
  ],
  glass: [
    'kkkkkkkkk',
    'kbbbbbbbk',
    '.kyyyyyk.',
    '..kyyyk..',
    '...kyk...',
    '....k....',
    '....k....',
    '....k....',
    '..kkkkk..',
  ],
  fish: [
    '...kkkk.....',
    '..kbbbbk..k.',
    '.kbkbbbbkkbk',
    'kbbbbbbbbbbk',
    '.kbbbbbbkkbk',
    '..kbbbbk..k.',
    '...kkkk.....',
  ],
  sprout: [
    '.kk...kk.',
    'kGGk.kGGk',
    'kGmGkGmGk',
    '.kGmkmGk.',
    '..kkmkk..',
    '....m....',
    '..kkmkk..',
    '.kttttk..',
    '..kkkk...',
  ],
  link: [
    '.....kkkk',
    '....kWWWk',
    '...kWkkWk',
    '..kWk.kWk',
    '.kWkkWk..',
    'kWk.kWk..',
    'kWkkWk...',
    'kWWWk....',
    'kkkk.....',
  ],
};

export function PixelIcon({ name, size = 2, color, className, title }: {
  name: string;
  size?: number; // css px per pixel
  color?: string; // override outline/ink colour (for icons on dark bars)
  className?: string;
  title?: string;
}) {
  const grid = SPRITES[name];
  if (!grid) return null;
  const w = Math.max(...grid.map((r) => r.length));
  const h = grid.length;
  const rects: ReactElement[] = [];
  grid.forEach((row, y) =>
    [...row].forEach((ch, x) => {
      if (ch === '.') return;
      const fill = (ch === 'k' && color) || PAL[ch];
      rects.push(<rect key={`${x}-${y}`} x={x} y={y} width={1.02} height={1.02} fill={fill} />);
    }),
  );
  const flag = name.startsWith('flag-');
  return (
    <svg
      className={`pixel-icon${flag ? ' flag' : ''}${className ? ` ${className}` : ''}`}
      width={w * size}
      height={h * size}
      viewBox={`0 0 ${w} ${h}`}
      shapeRendering="crispEdges"
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      {rects}
    </svg>
  );
}
