export interface KanaEntry {
  char: string;
  romaji: string;
  tip?: string;
}

export const HIRAGANA_BASIC: (KanaEntry | null)[] = [
  { char: 'あ', romaji: 'a', tip: 'Horizontal, vertical curvo e laço à direita (3 traços).' },
  { char: 'い', romaji: 'i', tip: 'Esquerdo com pequeno gancho + direito curto (2 traços).' },
  { char: 'う', romaji: 'u', tip: 'Tracinho superior + arco curvo para baixo (2 traços).' },
  { char: 'え', romaji: 'e', tip: 'Tracinho superior + zigue-zague fluido (2 traços).' },
  { char: 'お', romaji: 'o', tip: 'Horizontal, vertical com laço fechado + ponto (3 traços).' },

  { char: 'か', romaji: 'ka', tip: 'Gancho curvo, traço vertical inclinado e traço à direita.' },
  { char: 'き', romaji: 'ki', tip: 'Dois horizontais, diagonal e base curva.' },
  { char: 'く', romaji: 'ku', tip: 'Um único traço em ângulo aberto para a direita.' },
  { char: 'け', romaji: 'ke', tip: 'Esquerdo vertical, horizontal e curva para dentro.' },
  { char: 'こ', romaji: 'ko', tip: 'Dois arcos horizontais sutis, superior e inferior.' },

  { char: 'さ', romaji: 'sa', tip: 'Horizontal, diagonal inclinada e curva inferior.' },
  { char: 'し', romaji: 'shi', tip: 'Um traço vertical descendo e curvando para a direita.' },
  { char: 'す', romaji: 'su', tip: 'Horizontal + vertical com pequeno laço no meio.' },
  { char: 'せ', romaji: 'se', tip: 'Horizontal, vertical direito e estrutura em L à esquerda.' },
  { char: 'そ', romaji: 'so', tip: 'Zigue-zague superior terminando em curva aberta.' },

  { char: 'た', romaji: 'ta', tip: 'Horizontal + diagonal à esquerda + pequeno こ à direita.' },
  { char: 'ち', romaji: 'chi', tip: 'Horizontal, vertical que abre em arco para a direita.' },
  { char: 'つ', romaji: 'tsu', tip: 'Um único arco largo voltado para baixo.' },
  { char: 'て', romaji: 'te', tip: 'Horizontal que desce em curva suave em C.' },
  { char: 'と', romaji: 'to', tip: 'Tracinho inclinado tocando um arco à direita.' },

  { char: 'な', romaji: 'na', tip: 'Horizontal, diagonal, ponto à direita e laço inferior.' },
  { char: 'に', romaji: 'ni', tip: 'Vertical à esquerda com gancho + dois horizontais.' },
  { char: 'ぬ', romaji: 'nu', tip: 'Diagonal + curva ampla terminando em laço.' },
  { char: 'ね', romaji: 'ne', tip: 'Vertical + zigue-zague terminando em laço.' },
  { char: 'の', romaji: 'no', tip: 'Espiral única aberta no sentido horário.' },

  { char: 'は', romaji: 'ha', tip: 'Vertical à esquerda + horizontal + laço à direita.' },
  { char: 'ひ', romaji: 'hi', tip: 'Um traço único em forma de U largo com alça.' },
  { char: 'ふ', romaji: 'fu', tip: 'Ponto superior, centro curvo e duas asas laterais.' },
  { char: 'へ', romaji: 'he', tip: 'Um traço único lembrando um pequeno monte.' },
  { char: 'ほ', romaji: 'ho', tip: 'Semelhante a は, mas com dois traços horizontais.' },

  { char: 'ま', romaji: 'ma', tip: 'Dois horizontais + vertical com laço inferior.' },
  { char: 'み', romaji: 'mi', tip: 'Forma em laço contínuo + corte inclinado à direita.' },
  { char: 'む', romaji: 'mu', tip: 'Horizontal, vertical com laço + ponto superior direito.' },
  { char: 'め', romaji: 'me', tip: 'Diagonal + curva ampla sem laço final (diferente de ぬ).' },
  { char: 'も', romaji: 'mo', tip: 'Curva vertical + dois traços horizontais curtos.' },

  { char: 'や', romaji: 'ya', tip: 'Arco superior, tracinho direito e diagonal esquerda.' },
  null,
  { char: 'ゆ', romaji: 'yu', tip: 'Curva fechada à esquerda + corte vertical.' },
  null,
  { char: 'よ', romaji: 'yo', tip: 'Tracinho horizontal curto + vertical com laço inferior.' },

  { char: 'ら', romaji: 'ra', tip: 'Ponto superior + curva que abre para a direita.' },
  { char: 'り', romaji: 'ri', tip: 'Dois verticais, direito mais longo curvando à esquerda.' },
  { char: 'る', romaji: 'ru', tip: 'Zigue-zague terminando em laço fechado (diferente de ろ).' },
  { char: 'れ', romaji: 're', tip: 'Vertical + zigue-zague abrindo para fora.' },
  { char: 'ろ', romaji: 'ro', tip: 'Zigue-zague aberto sem laço final.' },

  { char: 'わ', romaji: 'wa', tip: 'Vertical + zigue-zague em arco amplo à direita.' },
  null,
  null,
  null,
  { char: 'を', romaji: 'wo (o)', tip: 'Partícula de objeto direto, pronunciada "o".' },

  { char: 'ん', romaji: 'n', tip: 'Único som consonantal isolado (n nasal).' },
  null,
  null,
  null,
  null,
];

export const HIRAGANA_DAKUTEN: KanaEntry[] = [
  { char: 'が', romaji: 'ga' }, { char: 'ぎ', romaji: 'gi' }, { char: 'ぐ', romaji: 'gu' }, { char: 'げ', romaji: 'ge' }, { char: 'ご', romaji: 'go' },
  { char: 'ざ', romaji: 'za' }, { char: 'じ', romaji: 'ji' }, { char: 'ず', romaji: 'zu' }, { char: 'ぜ', romaji: 'ze' }, { char: 'ぞ', romaji: 'zo' },
  { char: 'だ', romaji: 'da' }, { char: 'ぢ', romaji: 'ji (di)' }, { char: 'づ', romaji: 'zu (du)' }, { char: 'で', romaji: 'de' }, { char: 'ど', romaji: 'do' },
  { char: 'ば', romaji: 'ba' }, { char: 'び', romaji: 'bi' }, { char: 'ぶ', romaji: 'bu' }, { char: 'べ', romaji: 'be' }, { char: 'ぼ', romaji: 'bo' },
  { char: 'ぱ', romaji: 'pa' }, { char: 'ぴ', romaji: 'pi' }, { char: 'ぷ', romaji: 'pu' }, { char: 'ぺ', romaji: 'pe' }, { char: 'ぽ', romaji: 'po' },
];

export const HIRAGANA_YOUON: KanaEntry[] = [
  { char: 'きゃ', romaji: 'kya' }, { char: 'きゅ', romaji: 'kyu' }, { char: 'きょ', romaji: 'kyo' },
  { char: 'しゃ', romaji: 'sha' }, { char: 'しゅ', romaji: 'shu' }, { char: 'しょ', romaji: 'sho' },
  { char: 'ちゃ', romaji: 'cha' }, { char: 'ちゅ', romaji: 'chu' }, { char: 'ちょ', romaji: 'cho' },
  { char: 'にゃ', romaji: 'nya' }, { char: 'にゅ', romaji: 'nyu' }, { char: 'にょ', romaji: 'nyo' },
  { char: 'ひゃ', romaji: 'hya' }, { char: 'ひゅ', romaji: 'hyu' }, { char: 'ひょ', romaji: 'hyo' },
  { char: 'みゃ', romaji: 'mya' }, { char: 'みゅ', romaji: 'myu' }, { char: 'みょ', romaji: 'myo' },
  { char: 'りゃ', romaji: 'rya' }, { char: 'りゅ', romaji: 'ryu' }, { char: 'りょ', romaji: 'ryo' },
  { char: 'ぎゃ', romaji: 'gya' }, { char: 'ぎゅ', romaji: 'gyu' }, { char: 'ぎょ', romaji: 'gyo' },
  { char: 'じゃ', romaji: 'ja' }, { char: 'じゅ', romaji: 'ju' }, { char: 'じょ', romaji: 'jo' },
  { char: 'びゃ', romaji: 'bya' }, { char: 'びゅ', romaji: 'byu' }, { char: 'びょ', romaji: 'byo' },
  { char: 'ぴゃ', romaji: 'pya' }, { char: 'ぴゅ', romaji: 'pyu' }, { char: 'ぴょ', romaji: 'pyo' },
];

export const KATAKANA_BASIC: (KanaEntry | null)[] = [
  { char: 'ア', romaji: 'a', tip: 'Horizontal que retorna em gancho + diagonal curva.' },
  { char: 'イ', romaji: 'i', tip: 'Diagonal curta à esquerda + traço vertical.' },
  { char: 'ウ', romaji: 'u', tip: 'Ponto superior, vertical esquerdo e telhado curvo.' },
  { char: 'エ', romaji: 'e', tip: 'Superior horizontal, vertical central e base larga.' },
  { char: 'オ', romaji: 'o', tip: 'Horizontal, vertical com gancho e diagonal esquerda.' },

  { char: 'カ', romaji: 'ka', tip: 'Angular como か, mas sem o terceiro traço.' },
  { char: 'キ', romaji: 'ki', tip: 'Dois horizontais retos cortados por diagonal.' },
  { char: 'ク', romaji: 'ku', tip: 'Diagonal esquerda + telhado angular à direita.' },
  { char: 'ケ', romaji: 'ke', tip: 'Diagonal curta, horizontal e curva para dentro.' },
  { char: 'コ', romaji: 'ko', tip: 'Topo e lado direito em ângulo reto + base horizontal.' },

  { char: 'サ', romaji: 'sa', tip: 'Horizontal, vertical curto à esquerda + longo curvo à direita.' },
  { char: 'シ', romaji: 'shi', tip: 'Dois pontos mais empilhados + traço subindo de baixo para cima.' },
  { char: 'ス', romaji: 'su', tip: 'Topo horizontal com diagonal + perna curta à direita.' },
  { char: 'セ', romaji: 'se', tip: 'Horizontal inclinado com gancho + base em L.' },
  { char: 'ソ', romaji: 'so', tip: 'Ponto mais vertical + traço descendo de cima para baixo.' },

  { char: 'タ', romaji: 'ta', tip: 'Semelhante a ク, mas com um traço cruzando o meio.' },
  { char: 'チ', romaji: 'chi', tip: 'Topo curto inclinado, horizontal e vertical curvando.' },
  { char: 'ツ', romaji: 'tsu', tip: 'Dois pontos lado a lado + traço descendo de cima para baixo.' },
  { char: 'テ', romaji: 'te', tip: 'Horizontal curto, horizontal maior e perna curva central.' },
  { char: 'ト', romaji: 'to', tip: 'Vertical reto + tracinho inclinado saindo para a direita.' },

  { char: 'ナ', romaji: 'na', tip: 'Horizontal reto + vertical curvando para a esquerda.' },
  { char: 'ニ', romaji: 'ni', tip: 'Dois traços horizontais: superior menor, inferior maior.' },
  { char: 'ヌ', romaji: 'nu', tip: 'Horizontal angular + diagonal cruzando para a direita.' },
  { char: 'ネ', romaji: 'ne', tip: 'Ponto, ângulo, vertical central e tracinho lateral.' },
  { char: 'ノ', romaji: 'no', tip: 'Um único traço diagonal suave da direita para a esquerda.' },

  { char: 'ハ', romaji: 'ha', tip: 'Dois traços afastando-se como um telhado aberto.' },
  { char: 'ヒ', romaji: 'hi', tip: 'Horizontal curto saindo de um L vertical.' },
  { char: 'フ', romaji: 'fu', tip: 'Horizontal + diagonal curva descendo à esquerda.' },
  { char: 'ヘ', romaji: 'he', tip: 'Praticamente idêntico ao へ do Hiragana.' },
  { char: 'ホ', romaji: 'ho', tip: 'Horizontal, vertical + dois pequenos traços laterais.' },

  { char: 'マ', romaji: 'ma', tip: 'Horizontal angular + ponto tocando a linha.' },
  { char: 'ミ', romaji: 'mi', tip: 'Três traços inclinados para a direita em degrau.' },
  { char: 'ム', romaji: 'mu', tip: 'Diagonal esquerda virando horizontal + ponto à direita.' },
  { char: 'メ', romaji: 'me', tip: 'Duas diagonais cruzando-se em X inclinado.' },
  { char: 'モ', romaji: 'mo', tip: 'Dois horizontais + L central descendo.' },

  { char: 'ヤ', romaji: 'ya', tip: 'Angular e enxuto (2 traços).' },
  null,
  { char: 'ユ', romaji: 'yu', tip: 'Lado direito em ângulo + base horizontal estendida.' },
  null,
  { char: 'ヨ', romaji: 'yo', tip: 'Espelho de E com três barras horizontais.' },

  { char: 'ラ', romaji: 'ra', tip: 'Horizontal curto + ângulo aberto inferior.' },
  { char: 'リ', romaji: 'ri', tip: 'Vertical curto esquerdo + vertical longo direito curvo.' },
  { char: 'ル', romaji: 'ru', tip: 'Esquerdo curvo à esquerda + direito em gancho.' },
  { char: 'レ', romaji: 're', tip: 'Vertical descendo e subindo em V aberto.' },
  { char: 'ロ', romaji: 'ro', tip: 'Um quadrado simples de três traços.' },

  { char: 'ワ', romaji: 'wa', tip: 'Vertical curto à esquerda + telhado descendo.' },
  null,
  null,
  null,
  { char: 'ヲ', romaji: 'wo (o)', tip: 'Raro no uso moderno; pronunciado "o".' },

  { char: 'ン', romaji: 'n', tip: 'Ponto horizontal + traço subindo de baixo para cima.' },
  null,
  null,
  null,
  null,
];

export const KATAKANA_DAKUTEN: KanaEntry[] = [
  { char: 'ガ', romaji: 'ga' }, { char: 'ギ', romaji: 'gi' }, { char: 'グ', romaji: 'gu' }, { char: 'ゲ', romaji: 'ge' }, { char: 'ゴ', romaji: 'go' },
  { char: 'ザ', romaji: 'za' }, { char: 'ジ', romaji: 'ji' }, { char: 'ズ', romaji: 'zu' }, { char: 'ゼ', romaji: 'ze' }, { char: 'ゾ', romaji: 'zo' },
  { char: 'ダ', romaji: 'da' }, { char: 'ヂ', romaji: 'ji' }, { char: 'ヅ', romaji: 'zu' }, { char: 'デ', romaji: 'de' }, { char: 'ド', romaji: 'do' },
  { char: 'バ', romaji: 'ba' }, { char: 'ビ', romaji: 'bi' }, { char: 'ブ', romaji: 'bu' }, { char: 'ベ', romaji: 'be' }, { char: 'ボ', romaji: 'bo' },
  { char: 'パ', romaji: 'pa' }, { char: 'ピ', romaji: 'pi' }, { char: 'プ', romaji: 'pu' }, { char: 'ペ', romaji: 'pe' }, { char: 'ポ', romaji: 'po' },
];

export const KATAKANA_YOUON: KanaEntry[] = [
  { char: 'キャ', romaji: 'kya' }, { char: 'キュ', romaji: 'kyu' }, { char: 'キョ', romaji: 'kyo' },
  { char: 'シャ', romaji: 'sha' }, { char: 'シュ', romaji: 'shu' }, { char: 'ショ', romaji: 'sho' },
  { char: 'チャ', romaji: 'cha' }, { char: 'チュ', romaji: 'chu' }, { char: 'チョ', romaji: 'cho' },
  { char: 'ニャ', romaji: 'nya' }, { char: 'ニュ', romaji: 'nyu' }, { char: 'ニョ', romaji: 'nyo' },
  { char: 'ファ', romaji: 'fa' }, { char: 'フィ', romaji: 'fi' }, { char: 'フェ', romaji: 'fe' }, { char: 'フォ', romaji: 'fo' },
  { char: 'ティ', romaji: 'ti' }, { char: 'ディ', romaji: 'di' }, { char: 'ウィ', romaji: 'wi' }, { char: 'ウェ', romaji: 'we' },
];
