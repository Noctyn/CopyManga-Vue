export interface AuthorItem {
  name: string;
  path_word: string;
  alias?: string;
}

export interface ThemeItem {
  name: string;
  path_word: string;
}

export interface ComicItem {
  name: string;
  path_word: string;
  cover: string;
  alias?: string;
  author?: AuthorItem[];
  popular?: number | string;
  status?: number | string;
  theme?: ThemeItem[];
}

export interface ComicDetail {
  path_word: string;
  name: string;
  cover: string;
  alias: string;
  author: AuthorItem[];
  popular: string;
  datetime_updated: string;
  status: string;
  theme: ThemeItem[];
  comic_id: string;
  description: string;
  dnt: number;
  ccz: string;
}

export interface ChapterItem {
  id: string;
  name: string;
  type: number;
}

export interface ChapterGroup {
  count: number;
  name?: string;
  path_word: string;
  chapters: ChapterItem[];
}

export interface ChaptersCatalog {
  build: {
    path_word: string;
    type: Array<{ id: number; name: string }>;
  };
  groups: {
    default?: ChapterGroup;
    tankobon?: ChapterGroup;
    karapeji?: ChapterGroup;
    [key: string]: ChapterGroup | undefined;
  };
}

export interface ChapterImage {
  url: string;
}

export interface UserProfile {
  user_id: string;
  username: string;
  nickname: string;
  avatar: string;
  datetime_created?: string;
  ticket?: number;
  reward_ticket?: number;
}

export interface UserUpdateDetail {
  username: string;
  nickname: string;
  avatar: string;
  avatar_rp: string;
  gender: {
    value: number;
    display: string;
  };
  blood: string | null;
  datetime_birthday: string | null;
}

export interface UserUpdateInfoResponse {
  info: UserUpdateDetail;
  bloods: Array<{ key: string; value: string }>;
  genders: Array<{ key: number; value: string }>;
}

export interface UserEditPayload {
  nickname: string;
  avatar?: string;
  gender?: number;
  blood?: string;
  birthday?: string | null;
}

export interface BookshelfComic {
  uuid: string;
  b_display?: boolean;
  name: string;
  path_word: string;
  cover: string;
  author: AuthorItem[];
  theme: ThemeItem[];
  status?: number | string;
  popular?: number | string;
}

export interface BookshelfItem {
  uuid: number;
  comic: BookshelfComic;
  last_browse: {
    chapter_name: string;
    chapter_uuid: string;
  } | null;
}

export interface BookshelfResponse {
  list: BookshelfItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface CloudHistoryComic {
  uuid: string;
  name: string;
  path_word: string;
  cover: string;
  author: AuthorItem[];
  popular?: number | string;
  status?: number | string;
  datetime_updated?: string;
  last_chapter_id?: string;
  last_chapter_name?: string;
}

export interface CloudHistoryItem {
  id: number;
  last_chapter_id: string;
  last_chapter_name: string;
  comic: CloudHistoryComic;
}

export interface CloudHistoryResponse {
  list: CloudHistoryItem[];
  total: number;
  limit: number;
  offset: number;
}

export interface SearchResponse {
  list: ComicItem[];
  total: number;
  limit: number;
  offset: number;
}

/** `up` climbed / `down` fell / `flat` unchanged; undefined = no upstream data. */
export type RankTrend = 'up' | 'down' | 'flat';

export interface RankItem {
  rank: number;
  path_word: string;
  name: string;
  cover: string;
  author: string;
  popular: string;
  trend?: RankTrend;
}

export interface HomeBanner {
  path_word: string;
  cover: string;
  title: string;
}

export interface HomeQuickRank {
  rank: number;
  name: string;
  path_word: string;
  trend?: RankTrend;
}

export interface HomeNewest {
  path_word: string;
  cover: string;
  name: string;
}

export interface HomeTopic {
  title: string;
  period: string;
  cover: string;
  date: string;
  url?: string;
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

export interface HomeRankData {
  day: { man: HomeRankGroup; woman: HomeRankGroup };
  week: { man: HomeRankGroup; woman: HomeRankGroup };
  month: { man: HomeRankGroup; woman: HomeRankGroup };
  total: { man: HomeRankGroup; woman: HomeRankGroup };
}

export interface HomeData {
  banners: HomeBanner[];
  quickRank: HomeQuickRank[];
  recommend: HomeNewest[];
  hot: HomeNewest[];
  newest: HomeNewest[];
  topic?: HomeTopic;
  rankings?: HomeRankData;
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

export interface FilterData {
  groups: FilterLetterGroup[];
  allTags: FilterTag[];
}

export interface TopicItem {
  path_word: string;
  title: string;
  cover: string;
  description: string;
  date: string;
}

export interface TopicDetail {
  title: string;
  intro: string;
  date: string;
  list: ComicItem[];
}

export interface AuthorComicsResponse {
  authorName: string;
  total: number;
  list: ComicItem[];
}

export interface RoastItem {
  id: number;
  create_at: string;
  user_id: string;
  user_name: string;
  user_avatar: string;
  comment: string;
}

export interface RoastsResponse {
  total: number;
  list: RoastItem[];
}

export interface CommentItem {
  id: number;
  create_at: string;
  user_id: string;
  user_name: string;
  user_avatar: string;
  comment: string;
  count: number;
  parent_id?: number | null;
  parent_user_id?: string | null;
  parent_user_name?: string | null;
}

export interface CommentsResponse {
  total: number;
  list: CommentItem[];
}

export interface ComicCloudQueryResponse {
  browse: {
    comic_uuid?: string;
    comic_id?: string;
    path_word?: string;
    chapter_uuid: string;
    chapter_id: string;
    chapter_name: string;
  } | null;
  collect: unknown | null;
  is_lock?: boolean;
  is_login?: boolean;
}

export interface ApiResponse<T> {
  code: number;
  message: string;
  results: T;
}
