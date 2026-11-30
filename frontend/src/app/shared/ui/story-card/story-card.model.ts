import { MediaDto } from '../../../core/models';
import { CoverVariant } from '../../../core/util/cover-variant';

/** One entry of the staggered story layout (a news article, a resource…). */
export interface StoryItem {
  readonly key: string;
  readonly path: string;
  readonly image: MediaDto | null;
  /** Placeholder art when there is no image. */
  readonly variant: CoverVariant;
  /** Small highlighted label above the title (category, type). */
  readonly label: string;
  readonly title: string;
  /** Bold line under the title: place, date, author. */
  readonly meta: string | null;
  readonly text: string | null;
  readonly linkLabel: string;
  /** Shows a play button on the picture (videos). */
  readonly playable?: boolean;
}

/** Width / height of the picture, kept between portrait 4:5 and wide 16:9 so columns stay readable. */
export function storyRatio(item: StoryItem, fallback = 4 / 3): number {
  const { width, height } = item.image ?? {};
  const ratio = width && height ? width / height : fallback;
  return Math.min(16 / 9, Math.max(4 / 5, ratio));
}
