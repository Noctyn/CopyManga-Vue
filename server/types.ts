/** Domain types shared by the proxy router and Worker entry point. */

/**
 * Upstream encodes rank movement as a CSS class, not a number:
 * `up` (climbed), `end` (fell), `ping` (unchanged). Missing means no comparison data.
 */
export type RankTrend = 'up' | 'down' | 'flat';

export interface AuthorRef {
  name: string;
  path_word: string;
}

export interface ComicListItem {
  path_word: string;
  name: string;
  cover: string;
  status?: number;
  author?: AuthorRef[];
  theme?: AuthorRef[];
}

export interface RankItem {
  rank: number;
  path_word: string;
  name: string;
  cover: string;
  author: string;
  popular: string;
  trend?: RankTrend;
}

export interface BannerItem {
  path_word: string;
  cover: string;
  title: string;
}

export interface QuickRankItem {
  rank: number;
  name: string;
  path_word: string;
  trend?: RankTrend;
}

export interface NewestItem {
  path_word: string;
  cover: string;
  name: string;
}

export interface FilterTag {
  theme: string;
  name: string;
  count: number;
}

export interface FilterLetterGroup {
  id: string;
  letter: string;
  tags: FilterTag[];
}

export interface HomeRankItem {
  rank: number;
  path_word: string;
  name: string;
  cover?: string;
  author: string;
}

export interface HomeRankGroup {
  top1: HomeRankItem | null;
  rest: HomeRankItem[];
}

export const EMPTY_RANK_GROUP: HomeRankGroup = { top1: null, rest: [] };
