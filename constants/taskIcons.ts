import type { LucideIcon } from 'lucide-react-native';
import {
  BookOpen,
  Brain,
  Briefcase,
  Calendar,
  ClipboardList,
  CloudRain,
  Code2,
  Coffee,
  Dumbbell,
  Flame,
  FlaskConical,
  Gamepad2,
  GraduationCap,
  Headphones,
  Heart,
  Home,
  Laptop,
  Lightbulb,
  Moon,
  Music2,
  Palette,
  Pencil,
  Plane,
  ShoppingBag,
  Sprout,
  Star,
  Sun,
  Target,
  Timer,
  Utensils,
  Waves,
  Zap,
} from 'lucide-react-native';

export const DEFAULT_TASK_ICON_ID = 'target';

export const TASK_SVG_ICONS: { id: string; label: string; Icon: LucideIcon }[] = [
  { id: 'target', label: 'Goal', Icon: Target },
  { id: 'book', label: 'Book', Icon: BookOpen },
  { id: 'pencil', label: 'Write', Icon: Pencil },
  { id: 'code', label: 'Code', Icon: Code2 },
  { id: 'laptop', label: 'Laptop', Icon: Laptop },
  { id: 'briefcase', label: 'Work', Icon: Briefcase },
  { id: 'calendar', label: 'Calendar', Icon: Calendar },
  { id: 'clipboard', label: 'List', Icon: ClipboardList },
  { id: 'palette', label: 'Art', Icon: Palette },
  { id: 'music', label: 'Music', Icon: Music2 },
  { id: 'headphones', label: 'Audio', Icon: Headphones },
  { id: 'fitness', label: 'Fitness', Icon: Dumbbell },
  { id: 'science', label: 'Science', Icon: FlaskConical },
  { id: 'brain', label: 'Study', Icon: Brain },
  { id: 'graduate', label: 'School', Icon: GraduationCap },
  { id: 'plant', label: 'Grow', Icon: Sprout },
  { id: 'coffee', label: 'Coffee', Icon: Coffee },
  { id: 'food', label: 'Food', Icon: Utensils },
  { id: 'idea', label: 'Idea', Icon: Lightbulb },
  { id: 'star', label: 'Star', Icon: Star },
  { id: 'timer', label: 'Timer', Icon: Timer },
  { id: 'home', label: 'Home', Icon: Home },
  { id: 'heart', label: 'Life', Icon: Heart },
  { id: 'game', label: 'Play', Icon: Gamepad2 },
  { id: 'shop', label: 'Shop', Icon: ShoppingBag },
  { id: 'travel', label: 'Travel', Icon: Plane },
  { id: 'sun', label: 'Day', Icon: Sun },
  { id: 'moon', label: 'Night', Icon: Moon },
  { id: 'rain', label: 'Rain', Icon: CloudRain },
  { id: 'waves', label: 'Calm', Icon: Waves },
  { id: 'flame', label: 'Focus', Icon: Flame },
  { id: 'zap', label: 'Energy', Icon: Zap },
];

export function findTaskSvgIcon(id: string) {
  return TASK_SVG_ICONS.find((i) => i.id === id);
}

export function isValidTaskIconId(id: string): boolean {
  return TASK_SVG_ICONS.some((i) => i.id === id);
}
