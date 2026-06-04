import type { ComponentType } from 'react';

// 匯入基礎版模型元件
import { ChickModel } from '@/components/pets/ChickModel';
import { ShibaModel } from '@/components/pets/ShibaModel';
import { CatModel } from '@/components/pets/CatModel';
import { RabbitModel } from '@/components/pets/RabbitModel';
import { RacoonModel } from '@/components/pets/RacoonModel';

// 匯入升級版模型元件
import { ChickUpgradeModel } from '@/components/pets/ChickUpgradeModel';
import { ShibaUpgradeModel } from '@/components/pets/ShibaUpgradeModel';
import { CatUpgradeModel } from '@/components/pets/CatUpgradeModel';
import { RabbitUpgradeModel } from '@/components/pets/RabbitUpgradeModel';
import { RacoonUpgradeModel } from '@/components/pets/RacoonUpgradeModel';

export interface PetDetail {
  label: string;
  text: string;
}

export interface Pet {
  id: string;
  name: string;
  trait: string;
  accent: string;
  image: any;
  upgradeImage?: any;
  
  // 改用這兩個欄位接收 JS 元件
  ModelComponent?: ComponentType<any>;
  UpgradeModelComponent?: ComponentType<any>;
  
  scale?: number;
  rotation?: [number, number, number];
  position?: [number, number, number];
  locked?: boolean;

  // 寵物專屬檔案文案
  type?: string;
  role?: string;
  details?: PetDetail[];
  quote?: string;
}

export const PETS: Pet[] = [
  {
    id: 'chick',
    name: 'chick',
    trait: 'Rhythm & focus',
    accent: '#FACC15', 
    image: require('../assets/pets/chick.png'),
    upgradeImage: require('../assets/pets/chick_upgrade.png'), 
    ModelComponent: ChickModel,
    UpgradeModelComponent: ChickUpgradeModel, 
    scale: 1.8,
    rotation: [0, -1.57, 0],
    position: [0, 0, 0],
    locked: false,
    
    // 寵物檔案
    type: '工作型',
    role: '幹勁十足的新鮮人',
    details: [
      { label: '個性', text: '勤奮守時；雖然嬌小但步伐很快。是個對時間管理嚴格的工作狂，即使遇到挫折也會重新站起來。' },
      { label: '風格', text: '俐落、都會、反差萌。' }
    ],
    quote: '「今日的待辦事項還有一些，讓我們以最高效率拿下它們！」'
  },
  {
    id: 'shiba',
    name: 'shiba',
    trait: 'Loyal & energetic',
    accent: '#F97316', 
    image: require('../assets/pets/shiba.png'),
    upgradeImage: require('../assets/pets/shiba_upgrade.png'),
    ModelComponent: ShibaModel,
    UpgradeModelComponent: ShibaUpgradeModel,
    scale: 1.8,
    rotation: [0, -1.57, 0],
    position: [0, 0, 0],
    locked: false,
    
    // 寵物檔案
    type: '科技型',
    role: '活力滿點',
    details: [
      { label: '個性', text: '熱情且忠誠：就像一隻標準的柴犬，對主人的指令絕對忠誠。精力旺盛，是個熱愛挑戰的樂天派。' },
      { label: '風格', text: '龐克與活力的結合。' }
    ],
    quote: '「汪！將時間交給我！」'
  },
  {
    id: 'cat',
    name: 'cat',
    trait: 'Lazy but smart',
    accent: '#84CC16', 
    image: require('../assets/pets/cat.png'),
    upgradeImage: require('../assets/pets/cat_upgrade.png'),
    ModelComponent: CatModel,
    UpgradeModelComponent: CatUpgradeModel,
    scale: 1.8,
    rotation: [0, -1.57, 0],
    position: [0, 0, 0],
    locked: false,
    
    // 寵物檔案
    type: '閱讀型',
    role: '優雅靜謐的學霸',
    details: [
      { label: '個性', text: '傲嬌且充滿智慧；喜歡安靜，討厭在看書時被打擾。擁有淵博的知識，平時看起來懶洋洋的，但閱讀的速度極快。' },
      { label: '風格', text: '古典學術風。' }
    ],
    quote: '「別分心了，我們一起專注戰勝它。」'
  },
  {
    id: 'rabbit',
    name: 'rabbit',
    trait: 'Quick & quiet',
    accent: '#F472B6', 
    image: require('../assets/pets/rabbit.png'),
    upgradeImage: require('../assets/pets/rabbit_upgrade.png'),
    ModelComponent: RabbitModel,
    UpgradeModelComponent: RabbitUpgradeModel,
    scale: 1.8,
    rotation: [0, -1.57, 0], 
    position: [0, 0, 0], 
    locked: false,
    
    // 寵物檔案
    type: '綜合型',
    role: '好奇心旺盛的全能學者',
    details: [
      { label: '個性', text: '敏捷、博學。牠不侷限於單一領域，什麼都學、什麼都懂，並也為你的每一次學習喝采。' },
      { label: '風格', text: '榮耀、象徵性。' }
    ],
    quote: '「學習是沒有邊界的草原，準備好跟我一起跳向下一個未知領域了嗎？」'
  },
  {
    id: 'racoon',
    name: 'racoon',
    trait: 'Curious & clever',
    accent: '#A8A29E', 
    image: require('../assets/pets/racoon.png'),
    upgradeImage: require('../assets/pets/racoon_upgrade.png'),
    ModelComponent: RacoonModel,
    UpgradeModelComponent: RacoonUpgradeModel,
    scale: 1.8,
    rotation: [0, -1.57, 0],
    position: [0, 0, 0],
    locked: false,
    
    // 寵物檔案
    type: '醫學型',
    role: '嚴謹又溫柔的守護者',
    details: [
      { label: '個性', text: '重度潔癖與細節控：浣熊天生愛洗東西的特性。外冷內熱：表面上看起來很嚴肅、一絲不苟，但其實非常關心你的身心狀態。' },
      { label: '風格', text: '純淨、專業、令人安心。' }
    ],
    quote: '「研究證實，適度專注可以讓生活更快樂。現在一起加油吧！」'
  }
];