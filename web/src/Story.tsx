import { useEffect, useState } from "react";
import type { ComponentType } from "react";
import { Cover, Masthead } from "./Cover";
import type { ArticleDataset } from "./articleData";
import type { HeroData, RaceCountry } from "./types";

declare const __COVER_DATA__: {
  hero: HeroData;
  series: RaceCountry["series_1980_2025"];
  milestones: RaceCountry["first_reached"];
};

type Article = { Chapters: ComponentType<{ data: ArticleDataset }>; data: ArticleDataset };
let articleRequest: Promise<Article> | undefined;
export function loadArticle() {
  articleRequest ??= Promise.all([
    import("./App"),
    import("virtual:road-to-50k-article").then(module => module.default),
  ]).then(([module, data]) => ({ Chapters: module.default, data })).catch(error => {
    articleRequest = undefined;
    throw error;
  });
  return articleRequest;
}

export default function Story({ initialArticle }: { initialArticle?: Article }) {
  const [article, setArticle] = useState<Article | undefined>(initialArticle);
  useEffect(() => {
    if (location.hostname !== '50k.databrew.co.kr' || document.querySelector('script[data-databrew-loader]')) return;
    const analytics = document.createElement("script");
    analytics.dataset.databrewLoader = "true";
    analytics.src = "/databrew-analytics.js?v=61f3b92d539c";
    document.head.appendChild(analytics);
  }, []);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (initialArticle) return;
    let alive = true;
    loadArticle().then(result => {
      if (alive) setArticle(result);
    }).catch(() => { if (alive) setError(true); });
    return () => { alive = false; };
  }, [attempt, initialArticle]);
  useEffect(() => {
    if (!article) return;
    const id = window.location.hash.slice(1);
    if (!id) return;
    document.getElementById(id)?.scrollIntoView({ behavior: "instant" });
  }, [article]);

  return <>
    <Masthead ready={Boolean(article)} />
    <main id="story">
      <Cover {...__COVER_DATA__} />
      {article ? <article.Chapters data={article.data} /> : <div className="container article-status">
        {error ? <><p role="alert">특집 데이터를 불러올 수 없습니다.</p><button type="button" onClick={() => { setError(false); setAttempt(attempt + 1); }}>다시 불러오기</button></>
          : <p role="status">챕터 데이터를 불러오는 중…</p>}
      </div>}
    </main>
  </>;
}
