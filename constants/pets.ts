import type { ComponentType } from 'react';

// 1. 匯入基礎版模型元件
import { ChickModel } from '@/components/pets/ChickModel';
import { ShibaModel } from '@/components/pets/ShibaModel';
import { CatModel } from '@/components/pets/CatModel';
import { RabbitModel } from '@/components/pets/RabbitModel';
import { RacoonModel } from '@/components/pets/RacoonModel';

// 2. 匯入升級版模型元件
import { ChickUpgradeModel } from '@/components/pets/ChickUpgradeModel';
import { ShibaUpgradeModel } from '@/components/pets/ShibaUpgradeModel';
import { CatUpgradeModel } from '@/components/pets/CatUpgradeModel';
import { RabbitUpgradeModel } from '@/components/pets/RabbitUpgradeModel';
import { RacoonUpgradeModel } from '@/components/pets/RacoonUpgradeModel';

export interface Pet {
  id: string;
  name: string;
  trait: string;
  accent: string;
  image: any;
  upgradeImage?: any;
  
  // 捨棄 modelUri，改用這兩個欄位接收 JS 元件
  ModelComponent?: ComponentType<any>;
  UpgradeModelComponent?: ComponentType<any>;
  
  scale?: number;
  rotation?: [number, number, number];
  position?: [number, number, number];
  locked?: boolean;
}

export const PETS: Pet[] = [
  {
    id: 'chick',
    name: 'chick',
    trait: 'Rhythm & focus',
    accent: '#FACC15', 
    image: require('../assets/pets/chick.png'),
    upgradeImage: require('../assets/pets/chick_upgrade.png'), // 如果有升級圖片請確認路徑
    
    // 綁定 JS 元件
    ModelComponent: ChickModel,
    UpgradeModelComponent: ChickUpgradeModel, 
    
    scale: 1.8,
    rotation: [0, -1.57, 0],
    position: [0, 0, 0],
    locked: false,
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
  }
];