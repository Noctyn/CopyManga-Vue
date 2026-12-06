import { describe, expect, it } from 'vitest';
import {
  parseAuthor,
  parseComicDetail,
  parseComicGrid,
  parseComicsList,
  parseFilter,
  parseHome,
  parsePythonDictList,
  parseRank,
  parseRankTrend,
  parseTopicDetail,
  parseTopicList
} from '../server/parsers.ts';

describe('server HTML parsers', () => {
  it('parses rank trend CSS tokens', () => {
    expect(parseRankTrend('update-icon up allIcon')).toBe('up');
    expect(parseRankTrend('update-icon end allIcon')).toBe('down');
    expect(parseRankTrend('update-icon ping allIcon')).toBe('flat');
    expect(parseRankTrend('update-icon allIcon')).toBeUndefined();
    expect(parseRankTrend(undefined)).toBeUndefined();
  });

  it('parses Python dict literals from HTML attributes', () => {
    const raw =
      '[{&#x27;path_word&#x27;: &#x27;demo&#x27;, &#x27;name&#x27;: &#x27;测试漫画&#x27;, &#x27;cover&#x27;: &#x27;https://img/a.jpg&#x27;, &#x27;status&#x27;: 0, &#x27;author&#x27;: [{&#x27;name&#x27;: &#x27;作者A&#x27;, &#x27;path_word&#x27;: &#x27;a&#x27;}]}]';
    const items = parsePythonDictList(raw);
    expect(items).toHaveLength(1);
    expect(items[0].path_word).toBe('demo');
    expect(items[0].name).toBe('测试漫画');
    expect(items[0].author?.[0].name).toBe('作者A');
  });

  it('parses comic detail HTML', () => {
    const html = `
      <h6 title="进击的巨人">进击的巨人</h6>
      <div class="comicParticulars-left-img"><img class="lazyload" data-src="https://img/cover.jpg" /></div>
      <span>別名：</span><p class="comicParticulars-right-txt">AOT</p>
      <a href="/author/isayama/comics">谏山创</a>
      <span>熱度：</span><p class="comicParticulars-right-txt"><span class="flameIcon"></span> 999.9W</p>
      <span class="comicParticulars-sigezi">最後更新：</span><span class="comicParticulars-right-txt">2026-10-01</span>
      <span>狀態：</span><span class="comicParticulars-right-txt">已完結</span>
      <span class="comicParticulars-left-theme-all"><a href="/comics?theme=rexue">#热血</a></span>
      <button onclick="collect('11111111-2222-3333-4444-555555555555')">Collect</button>
      <p class="intro">简介内容</p>
    `;
    const detail = parseComicDetail(html, 'aot');
    expect(detail.path_word).toBe('aot');
    expect(detail.name).toBe('进击的巨人');
    expect(detail.cover).toBe('https://img/cover.jpg');
    expect(detail.alias).toBe('AOT');
    expect(detail.author[0]).toEqual({ path_word: 'isayama', name: '谏山创' });
    expect(detail.popular).toBe('999.9W');
    expect(detail.status).toBe('已完結');
    expect(detail.theme[0]).toEqual({ path_word: 'rexue', name: '热血' });
    expect(detail.comic_id).toBe('11111111-2222-3333-4444-555555555555');
    expect(detail.description).toBe('简介内容');
  });

  it('parses comics list and grid totals', () => {
    const html = `<div class="exemptComic-box" total="120" list="[{&#x27;path_word&#x27;:&#x27;c1&#x27;,&#x27;name&#x27;:&#x27;C1&#x27;,&#x27;cover&#x27;:&#x27;u1&#x27;}]"></div>`;
    expect(parseComicsList(html)).toEqual({
      total: 120,
      list: [{ path_word: 'c1', name: 'C1', cover: 'u1' }]
    });

    const gridHtml = `
      <div class="col-auto exemptComic_Item">
        <a href="/comic/one" title="One"><img data-src="https://img/1.jpg" /></a>
        <a href="/author/a1">Author1</a>
      </div>
      <li class="page-total">/ 3</li>
    `;
    const grid = parseComicGrid(gridHtml, /<div class="col-auto exemptComic_Item">/);
    expect(grid.total).toBe(180);
    expect(grid.list[0].path_word).toBe('one');
  });

  it('parses rank, home, filter, topic, and author pages', () => {
    const rankHtml = `
      <div class="ranking-all row">
        <li class="col-4">
          <div class="ranking-all-icon">1</div>
          <a href="/comic/r1" title="Rank One"><img data-src="https://img/r1.jpg" /></a>
          <a href="/author/a1">A1</a>
          <span class="flameIcon"></span> 12.3W
          <div class="update-icon up allIcon"></div>
        </li>
      </div>
    `;
    const rank = parseRank(rankHtml);
    expect(rank).toHaveLength(1);
    expect(rank[0]).toMatchObject({ rank: 1, path_word: 'r1', trend: 'up', popular: '12.3W' });

    const homeHtml = `
      <div class="carousel-item"><a href="/comic/b1"><img data-src="https://img/b1.jpg" /></a></div><div class="carousel-caption"><p>Banner1</p></div>
      <p class="rank-txt"><a href="/comic/q1" title="Quick1">Quick1</a><span class="rank-txt-icon up"></span></p>
      <div>漫畫</font>推薦 <a href="/comic/rec1"><img class="lazyload" data-src="https://img/rec1.jpg" /><p class="edit-txt">Rec1</p></a></div>
    `;
    const home = parseHome(homeHtml);
    expect(home.banners[0].title).toBe('Banner1');
    expect(home.quickRank[0]).toMatchObject({ rank: 1, path_word: 'q1', trend: 'up' });
    expect(home.recommend[0].path_word).toBe('rec1');

    const filterHtml = `
      <a href="#pane-a">A</a>
      <div class="tab-pane" id="pane-a"><div class="screenAll-clarity-all"><a href="/comics?theme=aiqing">爱情<span>(1,234)</span></a></div></div>
    `;
    const filter = parseFilter(filterHtml);
    expect(filter.allTags[0]).toEqual({ theme: 'aiqing', name: '爱情', count: 1234 });

    const topicHtml = `
      <div class="specialContent"><a href="/topic/t1"><img data-src="https://img/t1.jpg" /><span class="specialContentImageSpan">特辑1</span></a><div class="specialContentTextContent">描述</div><span class="specialContentButtonTime">2026-01</span></div>
    `;
    expect(parseTopicList(topicHtml).list[0].path_word).toBe('t1');

    const topicDetailHtml = `
      <title>特辑1 - 拷貝漫畫</title>
      <div class="col-4 specialDetailItem"><a href="/comic/c1" title="C1"><img data-src="https://img/c1.jpg" /></a></div>
    `;
    expect(parseTopicDetail(topicDetailHtml, 't1').title).toBe('特辑1');

    const authorHtml = `
      作者<span>[尾田]相關作品</span> 總共：<span>2部</span>
      <div class="col-auto correlationItem"><a href="/comic/op" title="OP"><img data-src="https://img/op.jpg" /></a></div>
    `;
    expect(parseAuthor(authorHtml, 'oda')).toMatchObject({ authorName: '尾田', total: 2 });
  });
});
