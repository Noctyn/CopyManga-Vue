/** HTML → domain object parsers. Pure functions, no I/O. */

import type {
  BannerItem,
  ComicListItem,
  FilterLetterGroup,
  FilterTag,
  HomeRankGroup,
  NewestItem,
  QuickRankItem,
  RankItem,
  RankTrend
} from './types.ts';

/**
 * Upstream encodes rank movement as a CSS class on an icon div:
 * `up` -> climbed, `end` -> fell, `ping` -> unchanged.
 */
export function parseRankTrend(classNames: string | undefined): RankTrend | undefined {
  if (!classNames) return undefined;
  if (/\bup\b/.test(classNames)) return 'up';
  if (/\bend\b/.test(classNames)) return 'down';
  if (/\bping\b/.test(classNames)) return 'flat';
  return undefined;
}

/** Upstream embeds Python dict literals inside HTML attributes. */
export function parsePythonDictList(rawStr: string): ComicListItem[] {
  try {
    let i = 0;
    let jsonResult = '';

    while (i < rawStr.length) {
      if (rawStr.startsWith('&#x27;', i)) {
        i += 6;
        let strVal = '';
        while (i < rawStr.length) {
          if (rawStr[i] === '\\') {
            const next = rawStr[i + 1] || '';
            if (next === "'" || next === '"') strVal += next;
            else strVal += '\\' + next;
            i += 2;
            continue;
          }
          if (rawStr.startsWith('&#x27;', i)) {
            i += 6;
            break;
          }
          strVal += rawStr[i];
          i += 1;
        }
        jsonResult += JSON.stringify(strVal.replace(/&quot;/g, '"'));
        continue;
      }

      if (rawStr.startsWith('&quot;', i)) {
        i += 6;
        let strVal = '';
        while (i < rawStr.length) {
          if (rawStr[i] === '\\') {
            const next = rawStr[i + 1] || '';
            if (next === "'" || next === '"') strVal += next;
            else strVal += '\\' + next;
            i += 2;
            continue;
          }
          if (rawStr.startsWith('&quot;', i)) {
            i += 6;
            break;
          }
          strVal += rawStr[i];
          i += 1;
        }
        jsonResult += JSON.stringify(strVal.replace(/&#x27;/g, "'"));
        continue;
      }

      const ch = rawStr[i];
      if (
        ch === ':' ||
        ch === ',' ||
        ch === '{' ||
        ch === '}' ||
        ch === '[' ||
        ch === ']' ||
        /\s/.test(ch) ||
        /\d/.test(ch)
      ) {
        jsonResult += ch;
        i += 1;
        continue;
      }

      if (rawStr.startsWith('True', i)) {
        jsonResult += 'true';
        i += 4;
        continue;
      }
      if (rawStr.startsWith('False', i)) {
        jsonResult += 'false';
        i += 5;
        continue;
      }
      if (rawStr.startsWith('None', i)) {
        jsonResult += 'null';
        i += 4;
        continue;
      }

      jsonResult += ch;
      i += 1;
    }

    return JSON.parse(jsonResult) as ComicListItem[];
  } catch {
    return [];
  }
}

export interface ComicDetailResult {
  path_word: string;
  name: string;
  cover: string;
  alias: string;
  author: Array<{ path_word: string; name: string }>;
  popular: string;
  datetime_updated: string;
  status: string;
  theme: Array<{ path_word: string; name: string }>;
  comic_id: string;
  description: string;
  dnt: number;
  ccz: string;
}

export function parseComicDetail(html: string, pathWord: string): ComicDetailResult {
  const titleMatch =
    html.match(/<h6[^>]*title="([^"]+)"/i) || html.match(/<h6[^>]*>([^<]+)<\/h6>/i);
  const coverMatch =
    html.match(/class="[^"]*comicParticulars-left-img[^"]*"[\s\S]*?<img[^>]*data-src="([^"]+)"/i) ||
    html.match(/<img class="lazyload"[^>]*data-src="([^"]+)"/i);
  const aliasMatch = html.match(
    /<span>別名：<\/span>[\s\S]*?<p class="comicParticulars-right-txt">([\s\S]*?)<\/p>/i
  );
  const authorMatches = Array.from(
    html.matchAll(/<a[^>]*href="\/author\/([^/"]+)\/comics"[^>]*>([^<]+)<\/a>/g)
  );
  const popularMatch = html.match(
    /<span>熱度：<\/span>[\s\S]*?<p class="comicParticulars-right-txt">[\s\S]*?<span class="flameIcon[^"]*"><\/span>\s*([^<\s]+)/i
  );
  const updateMatch = html.match(
    /<span class="comicParticulars-sigezi">最後更新：<\/span>[\s\S]*?<span class="comicParticulars-right-txt">([^<]+)<\/span>/i
  );
  const statusMatch = html.match(
    /<span>狀態：<\/span>[\s\S]*?<span class="comicParticulars-right-txt">([^<]+)<\/span>/i
  );

  const themeBlockMatch = html.match(
    /<span class="comicParticulars-left-theme-all[^"]*">([\s\S]*?)<\/span>/i
  );
  const tagMatches = themeBlockMatch
    ? Array.from(
        themeBlockMatch[1].matchAll(/<a[^>]*href="\/comics\?theme=([^"&]+)"[^>]*>#?([^<]+)<\/a>/g)
      )
    : [];

  const collectMatch = html.match(/collect\('([a-f0-9-]+)'\)/i);
  const introMatch = html.match(/<p class="intro"[^>]*>([\s\S]*?)<\/p>/i);
  const dntMatch =
    html.match(/<span[^>]*id="dnt"[^>]*value="(\d+)"/i) ||
    html.match(/id="dnt"[^>]*value="(\d+)"/i);
  const dnt = dntMatch ? Number.parseInt(dntMatch[1], 10) || 9 : 9;

  return {
    path_word: pathWord,
    name: titleMatch ? titleMatch[1].trim() : pathWord,
    cover: coverMatch ? coverMatch[1].trim() : '',
    alias: aliasMatch ? aliasMatch[1].trim() : '',
    author: authorMatches.map((m) => ({ path_word: m[1], name: m[2].trim() })),
    popular: popularMatch ? popularMatch[1].trim() : '',
    datetime_updated: updateMatch ? updateMatch[1].trim() : '',
    status: statusMatch ? statusMatch[1].trim() : '',
    theme: tagMatches.map((m) => ({ path_word: m[1], name: m[2].trim() })),
    comic_id: collectMatch ? collectMatch[1] : '',
    description: introMatch ? introMatch[1].replace(/<[^>]+>/g, '').trim() : '',
    dnt,
    ccz: '0p0zzpvv.nmn.oop'
  };
}

export function parseComicsList(html: string): { list: ComicListItem[]; total: number } {
  const match =
    html.match(/class="[^"]*exemptComic-box[^"]*"[^>]*total="(\d+)"[^>]*list="([^"]+)"/i) ||
    html.match(/total="(\d+)"[^>]*list="([^"]+)"/i);

  if (!match) return { list: [], total: 0 };
  return { total: Number.parseInt(match[1], 10), list: parsePythonDictList(match[2]) };
}

export function parseRank(html: string): RankItem[] {
  const idx = html.indexOf('ranking-all row');
  if (idx === -1) return [];
  const listHtml = html.slice(idx);
  const liBlocks = listHtml.split(/<li class="col-[^"]*">/);
  const results: RankItem[] = [];

  for (let i = 1; i < liBlocks.length; i += 1) {
    const b = liBlocks[i];
    const rankMatch = b.match(/class="ranking-all-icon[^"]*">(\d+)<\/div>/);
    const linkMatch = b.match(/href="\/comic\/([^"]+)"/);
    const imgMatch = b.match(/data-src="([^"]+)"/);
    const titleMatch =
      b.match(/title="([^"]+)"/) || b.match(/<p class="[^"]*Lines[^"]*"[^>]*>([^<]+)<\/p>/);
    const authorMatches = Array.from(
      b.matchAll(/<a[^>]*href="\/author\/[^"]+"[^>]*>([^<]+)<\/a>/g)
    );
    const popularMatch = b.match(/class="flameIcon[^"]*"[^>]*><\/span>\s*([^<\s]+)/);
    const trendMatch = b.match(/class="update-icon([^"]*)"/);

    if (linkMatch && titleMatch) {
      results.push({
        rank: rankMatch ? Number.parseInt(rankMatch[1], 10) : i,
        path_word: linkMatch[1],
        name: titleMatch[1],
        cover: imgMatch ? imgMatch[1] : '',
        author: authorMatches.map((m) => m[1].trim()).join(', '),
        popular: popularMatch ? popularMatch[1].trim() : '',
        trend: parseRankTrend(trendMatch?.[1])
      });
    }
  }

  return results;
}

export interface HomeResult {
  banners: BannerItem[];
  quickRank: QuickRankItem[];
  recommend: NewestItem[];
  hot: NewestItem[];
  newest: NewestItem[];
  topic?: {
    title: string;
    period: string;
    cover: string;
    date: string;
    url: string;
  };
  rankings: {
    day: { man: HomeRankGroup; woman: HomeRankGroup };
    week: { man: HomeRankGroup; woman: HomeRankGroup };
    month: { man: HomeRankGroup; woman: HomeRankGroup };
    total: { man: HomeRankGroup; woman: HomeRankGroup };
  };
}

export function parseHome(html: string): HomeResult {
  const banners: BannerItem[] = [];
  const carBlocks = html.split(/<div class="carousel-item[^"]*">/);
  for (let i = 1; i < carBlocks.length; i += 1) {
    const b = carBlocks[i].split('</div>')[0];
    const link = b.match(/href="\/comic\/([^"]+)"/);
    const img = b.match(/data-src="([^"]+)"/);
    const p = carBlocks[i].match(/<div class="carousel-caption">[\s\S]*?<p>([^<]+)<\/p>/);
    if (link && img) {
      banners.push({ path_word: link[1], cover: img[1], title: p ? p[1].trim() : link[1] });
    }
  }

  const quickRank: QuickRankItem[] = [];
  const rankBlocks = html.split(/<p class="rank-txt"/);
  for (let i = 1; i < rankBlocks.length && quickRank.length < 10; i += 1) {
    const block = rankBlocks[i].slice(0, 600);
    const title = block.match(/title="([^"]+)"/);
    const link = block.match(/<a href="\/comic\/([^"]+)"/);
    const icon = block.match(/class="rank-txt-icon([^"]*)"/);
    if (!title || !link) continue;
    quickRank.push({
      rank: quickRank.length + 1,
      name: title[1],
      path_word: link[1],
      trend: parseRankTrend(icon?.[1])
    });
  }

  const extractSection = (headingKeyword: string): NewestItem[] => {
    const idx = html.indexOf(headingKeyword);
    if (idx === -1) return [];
    const slice = html.slice(idx, idx + 15000);
    const items: NewestItem[] = [];
    const regex =
      /<a href="\/comic\/([^"]+)"[^>]*>[\s\S]*?<img class="lazyload"\s+data-src="([^"]+)"[\s\S]*?<p class="edit-txt[^>]*>([^<]+)<\/p>/g;
    let m: RegExpExecArray | null;
    while ((m = regex.exec(slice)) !== null) {
      items.push({ path_word: m[1], cover: m[2], name: m[3].trim() });
      if (items.length >= 12) break;
    }
    return items;
  };

  const recommend = extractSection('漫畫</font>推薦');
  const hot = extractSection('熱門</font>更新');
  const newest = extractSection('全新</font>上架');

  const topicImg =
    html.match(/class="special-image[^"]*"[\s\S]*?<img[^>]*data-src="([^"]+)"/i) ||
    html.match(/class="special[^"]*"[\s\S]*?<img[^>]*data-src="([^"]+)"/i);
  const topicTitle = html.match(
    /<div class="special-text">[\s\S]*?<p>([^<]+)<\/p>[\s\S]*?<span>([^<]+)<\/span>/i
  );
  const topicDate = html.match(/<span class="special-time">([^<]+)<\/span>/i);
  const topicLink = html.match(/<a href="(\/topic\/[^"]+)"/i);

  const topic = topicTitle
    ? {
        title: topicTitle[1].trim(),
        period: topicTitle[2].trim(),
        cover: topicImg ? topicImg[1] : '',
        date: topicDate ? topicDate[1].trim() : '',
        url: topicLink ? topicLink[1] : '/topic'
      }
    : undefined;

  const parseRankTab = (tabId: string): HomeRankGroup => {
    const idx = html.indexOf(`id="${tabId}"`);
    if (idx === -1) return { top1: null, rest: [] };
    const endTab = html.indexOf('</div>\n        </div>', idx);
    const slice = html.slice(idx, endTab !== -1 ? endTab : idx + 8000);

    const top1Match = slice.match(
      /class="comicRank-yi"[\s\S]*?<a href="\/comic\/([^"]+)"[\s\S]*?<img class="lazyload"\s+data-src="([^"]+)"[\s\S]*?<p class="comicRank-txt-p[^"]*"[\s\S]*?<a[^>]*>([^<]+)<\/a>[\s\S]*?作者：[\s\S]*?<a[^>]*>([^<]+)<\/a>/
    );

    const restMatches = Array.from(
      slice.matchAll(
        /<div class="comicRank-all">[\s\S]*?<div class="comicRank-all-icon">(\d+)<\/div>[\s\S]*?<p class="comicRank-all-txt">[\s\S]*?<a href="\/comic\/([^"]+)"[^>]*>([^<]+)<\/a>[\s\S]*?作者：[\s\S]*?<a[^>]*>([^<]+)<\/a>/g
      )
    );

    return {
      top1: top1Match
        ? {
            rank: 1,
            path_word: top1Match[1],
            cover: top1Match[2],
            name: top1Match[3].trim(),
            author: top1Match[4].trim()
          }
        : null,
      rest: restMatches.slice(0, 9).map((m) => ({
        rank: Number.parseInt(m[1], 10),
        path_word: m[2],
        name: m[3].trim(),
        author: m[4].trim()
      }))
    };
  };

  return {
    banners,
    quickRank,
    recommend,
    hot,
    newest,
    topic,
    rankings: {
      day: { man: parseRankTab('rankDayComicMan'), woman: parseRankTab('rankDayComicWoman') },
      week: { man: parseRankTab('rankWeekComicMan'), woman: parseRankTab('rankWeekComicWoman') },
      month: {
        man: parseRankTab('rankMonthComicMan'),
        woman: parseRankTab('rankMonthComicWoman')
      },
      total: {
        man: parseRankTab('rankTotalComicMan'),
        woman: parseRankTab('rankTotalComicWoman')
      }
    }
  };
}

export function parseFilter(html: string): { groups: FilterLetterGroup[]; allTags: FilterTag[] } {
  const letterMap = new Map<string, string>();
  const navLinks = Array.from(html.matchAll(/<a[^>]*href="#([^"]+)"[^>]*>([^<]+)<\/a>/g));
  for (const m of navLinks) letterMap.set(m[1], m[2].trim());

  const groups: FilterLetterGroup[] = [];
  const allTagsMap = new Map<string, FilterTag>();

  const paneRegex =
    /<div class="tab-pane[^"]*"\s+id="([^"]+)"[\s\S]*?<div class="screenAll-clarity-all">([\s\S]*?)<\/div>\s*<\/div>/g;
  let match: RegExpExecArray | null;
  while ((match = paneRegex.exec(html)) !== null) {
    const paneId = match[1];
    const letter = letterMap.get(paneId) || paneId;
    const tagContent = match[2];
    const tags: FilterTag[] = [];
    const tagRegex = /<a href="\/comics\?theme=([^"]+)"[^>]*>([^<]+)<span>\s*\(([^)]+)\)<\/span><\/a>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tagRegex.exec(tagContent)) !== null) {
      const tagItem: FilterTag = {
        theme: tm[1].trim(),
        name: tm[2].trim(),
        count: Number.parseInt(tm[3].replace(/,/g, ''), 10) || 0
      };
      tags.push(tagItem);
      if (!allTagsMap.has(tagItem.theme)) allTagsMap.set(tagItem.theme, tagItem);
    }
    groups.push({ id: paneId, letter, tags });
  }

  const allTags = Array.from(allTagsMap.values()).sort((a, b) => b.count - a.count);
  return { groups, allTags };
}

/** Shared grid parser for /recommend and /newest. */
export function parseComicGrid(
  html: string,
  blockSplit: RegExp,
  withAuthor = true
): { list: ComicListItem[]; total: number } {
  const blocks = html.split(blockSplit);
  const list: ComicListItem[] = [];

  for (let i = 1; i < blocks.length; i += 1) {
    const b = blocks[i];
    const link = b.match(/href="\/comic\/([^"]+)"/);
    const img = b.match(/data-src="([^"]+)"/);
    const title = b.match(/title="([^"]+)"/) || b.match(/<p class="twoLines"[^>]*>([^<]+)<\/p>/);
    if (!link || !title) continue;

    const item: ComicListItem = {
      path_word: link[1],
      name: title[1].trim(),
      cover: img ? img[1] : ''
    };

    if (withAuthor) {
      const authors = Array.from(
        b.matchAll(/<a[^>]*href="\/author\/[^"]+"[^>]*>([^<]+)<\/a>/g)
      ).map((m) => m[1].trim());
      item.author = authors.map((name) => ({ name, path_word: name }));
    }

    list.push(item);
  }

  const pageTotalMatch =
    html.match(/<li[^>]*class="page-total"[^>]*>\s*\/\s*(\d+)\s*<\/li>/i) ||
    html.match(/next-all[\s\S]*?offset=(\d+)/i);

  let maxPage = 1;
  if (pageTotalMatch) {
    maxPage = pageTotalMatch[0].includes('offset=')
      ? Math.floor(Number.parseInt(pageTotalMatch[1], 10) / 60) + 1
      : Number.parseInt(pageTotalMatch[1], 10);
  } else {
    const pageNums = Array.from(
      html.matchAll(/class="page-all-item[^"]*"[\s\S]*?<a[^>]*>(\d+)<\/a>/g)
    ).map((m) => Number.parseInt(m[1], 10));
    if (pageNums.length > 0) maxPage = Math.max(...pageNums);
  }

  return { list, total: maxPage * 60 };
}

export function parseTopicList(html: string) {
  const blocks = html.split(/<div class="specialContent/);
  const list: Array<{
    path_word: string;
    title: string;
    cover: string;
    description: string;
    date: string;
  }> = [];

  for (let i = 1; i < blocks.length; i += 1) {
    const b = blocks[i];
    const link = b.match(/href="\/topic\/([^"]+)"/);
    const img = b.match(/data-src="([^"]+)"/);
    const title = b.match(/class="specialContentImageSpan">([^<]+)<\/span>/);
    const desc = b.match(/class="specialContentTextContent"[\s\S]*?>([\s\S]*?)<\/div>/);
    const date = b.match(/class="specialContentButtonTime"[^>]*>([^<]+)<\/span>/);
    if (link && title) {
      list.push({
        path_word: link[1],
        title: title[1].trim(),
        cover: img ? img[1] : '',
        description: desc ? desc[1].trim() : '',
        date: date ? date[1].trim() : ''
      });
    }
  }

  return { list };
}

export function parseTopicDetail(html: string, pathWord: string) {
  const titleMatch = html.match(/<title>([^<]+)<\/title>/i);
  const introMatch =
    html.match(/class="specialContentTextContent"[^>]*>([\s\S]*?)<\/div>/i) ||
    html.match(/<div class="container"[^>]*>([\s\S]*?)<\/div>/i);
  const dateMatch =
    html.match(/class="specialContentButtonTime"[^>]*>([^<]+)<\/span>/i) ||
    html.match(/(\d{4}-\d{2}-\d{2})/);

  const blocks = html.split(/<div class="col-[^"]*specialDetailItem">/);
  const list: ComicListItem[] = [];
  for (let i = 1; i < blocks.length; i += 1) {
    const b = blocks[i];
    const link = b.match(/href="\/comic\/([^"]+)"/);
    const img = b.match(/data-src="([^"]+)"/);
    const title =
      b.match(/class="specialDetailItemHeaderContentName[^"]*"[\s\S]*?<a[^>]*>([^<]+)<\/a>/) ||
      b.match(/title="([^"]+)"/);
    if (!link || !title) continue;
    const authors = Array.from(b.matchAll(/<a[^>]*href="\/author\/[^"]+"[^>]*>([^<]+)<\/a>/g)).map(
      (m) => m[1].trim()
    );
    list.push({
      path_word: link[1],
      name: title[1].trim(),
      cover: img ? img[1] : '',
      author: authors.map((name) => ({ name, path_word: name }))
    });
  }

  const cleanTitle = titleMatch
    ? titleMatch[1].replace(/\s*[-–—－]?\s*拷貝漫畫.*$/i, '').trim()
    : pathWord;

  return {
    title: cleanTitle,
    intro: introMatch ? introMatch[1].replace(/<[^>]+>/g, '').trim() : '',
    date: dateMatch ? dateMatch[1].trim() : '',
    list
  };
}

export function parseAuthor(html: string, fallback: string) {
  const titleMatch =
    html.match(/作者<span>\[([^\]]+)\]相關作品<\/span>/i) ||
    html.match(/<title>([^<]+)-相關漫畫/i);
  const totalMatch = html.match(/總共：<span>(\d+)部<\/span>/i);

  const blocks = html.split(/<div class="col-auto correlationItem">/);
  const list: ComicListItem[] = [];
  for (let i = 1; i < blocks.length; i += 1) {
    const b = blocks[i];
    const link = b.match(/href="\/comic\/([^"]+)"/);
    const img = b.match(/data-src="([^"]+)"/);
    const title = b.match(/title="([^"]+)"/) || b.match(/<p class="twoLines"[^>]*>([^<]+)<\/p>/);
    if (link && title) {
      list.push({ path_word: link[1], name: title[1].trim(), cover: img ? img[1] : '' });
    }
  }

  return {
    authorName: titleMatch ? titleMatch[1].trim() : fallback,
    total: totalMatch ? Number.parseInt(totalMatch[1], 10) : list.length,
    list
  };
}
