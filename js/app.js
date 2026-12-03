/**
 * GoodPlace 메인 앱 컨트롤러 (js/app.js)
 * - 여행지 검색 파이프라인 실행 (웹 검색 -> Top 5 랭킹 -> 사진 검색 -> 블로그 생성/렌더링)
 * - 최근 검색, 블로그 스크랩(localStorage), URL 쿼리(?place=) 동기화 관리
 */
(function (global) {
  'use strict';

  const GoodPlace = (global.GoodPlace = global.GoodPlace || {});
  const { Config, WebSearch, ImageSearch, BlogGenerator, UI } = GoodPlace;

  let activeSearchToken = 0;
  let lastSearchedPlace = '';

  /* ========================================================================
     localStorage 상태 유틸리티
     ======================================================================== */
  function readJsonStorage(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }

  function writeJsonStorage(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      // 프라이빗 브라우징 등 저장 불가 환경 무시
    }
  }

  function getRecentSearches() {
    return readJsonStorage(Config.STORAGE_KEYS.RECENT_SEARCHES, []);
  }

  function pushRecentSearch(place) {
    const clean = (place || '').trim();
    if (!clean) return;
    const list = getRecentSearches().filter((p) => p !== clean);
    list.unshift(clean);
    const trimmed = list.slice(0, 8);
    writeJsonStorage(Config.STORAGE_KEYS.RECENT_SEARCHES, trimmed);
    UI.renderRecentSearches(trimmed, handleSearchPlace);
  }

  function getSavedBlogs() {
    return readJsonStorage(Config.STORAGE_KEYS.SAVED_BLOGS, []);
  }

  function isBlogSaved(placeName) {
    return getSavedBlogs().some((item) => item.placeName === placeName);
  }

  function toggleSaveBlog(blog) {
    const list = getSavedBlogs();
    const exists = list.some((item) => item.placeName === blog.placeName);
    let updated;
    if (exists) {
      updated = list.filter((item) => item.placeName !== blog.placeName);
      UI.showToast(`"${blog.placeName}" 스크랩을 해제했습니다.`);
    } else {
      updated = [
        {
          placeName: blog.placeName,
          title: blog.title,
          date: blog.date,
          spotCount: blog.spotCount
        },
        ...list
      ].slice(0, 20);
      UI.showToast(`"${blog.placeName}" 여행 블로그를 스크랩했습니다.`);
    }
    writeJsonStorage(Config.STORAGE_KEYS.SAVED_BLOGS, updated);
    refreshSavedUi();
    return !exists;
  }

  function removeSavedBlog(placeName) {
    const updated = getSavedBlogs().filter((item) => item.placeName !== placeName);
    writeJsonStorage(Config.STORAGE_KEYS.SAVED_BLOGS, updated);
    refreshSavedUi();
    UI.showToast(`"${placeName}" 스크랩을 삭제했습니다.`);
  }

  function refreshSavedUi() {
    UI.renderSavedList(getSavedBlogs(), handleSearchPlace, removeSavedBlog);
  }

  /* ========================================================================
     URL 쿼리(?place=) 동기화
     ======================================================================== */
  function syncUrlPlace(placeName) {
    try {
      const url = new URL(window.location.href);
      if (placeName) {
        url.searchParams.set('place', placeName);
      } else {
        url.searchParams.delete('place');
      }
      window.history.pushState({ place: placeName || '' }, '', url.toString());
    } catch (err) {
      // file:// 환경 등 history API 제약 시 무시
    }
  }

  function goHome(pushHistory = true) {
    activeSearchToken += 1;
    UI.switchView('landing');
    document.title = 'GoodPlace — 실시간 웹 검색 여행지 추천 블로그';
    if (pushHistory) syncUrlPlace('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ========================================================================
     핵심 파이프라인: 여행지 실시간 웹 검색 -> 5대 명소 -> 사진 -> 블로그 생성
     ======================================================================== */
  async function handleSearchPlace(rawPlace, options = { updateUrl: true }) {
    const place = (rawPlace || '').trim();
    if (!place) {
      UI.showToast('여행 장소를 입력해 주세요.');
      return;
    }

    lastSearchedPlace = place;
    const token = ++activeSearchToken;

    const placeInput = document.getElementById('placeInput');
    const headerInput = document.getElementById('headerSearchInput');
    if (placeInput) placeInput.value = place;
    if (headerInput) headerInput.value = place;
    document.getElementById('clearInputBtn')?.classList.toggle('hidden', !place);

    if (options.updateUrl) {
      syncUrlPlace(place);
    }

    UI.switchView('loading');
    UI.updateLoadingProgress(place, 1, `"${place}"의 기본 정보와 지리 좌표를 웹에서 검색하고 있습니다...`);
    window.scrollTo({ top: 0, behavior: 'smooth' });

    try {
      // 1단계: 여행지 정규화 및 좌표/영문명/요약 웹 검색
      const destination = await WebSearch.resolveDestination(place);
      if (token !== activeSearchToken) return;

      // 2단계: 대중 인기 명소 5곳 실시간 탐색 및 랭킹
      UI.updateLoadingProgress(
        destination.shortName,
        2,
        `"${destination.shortName}"의 관광 명소 후보를 분석해 대중 인기 Top 5를 선별하고 있습니다...`
      );
      const top5Spots = await WebSearch.searchPopularSpots(destination);
      if (token !== activeSearchToken) return;

      // 3단계: 여행지 및 5개 명소에 어울리는 실제 웹 사진 검색
      UI.updateLoadingProgress(
        destination.shortName,
        3,
        `선별된 ${top5Spots.length}곳의 명소에 어울리는 고화질 현장 사진을 웹에서 가져오고 있습니다...`
      );
      const curatedMedia = await ImageSearch.curatePhotosForBlog(destination, top5Spots);
      if (token !== activeSearchToken) return;

      // 4단계: 1인칭 감성 여행 블로그 페이지 생성 및 렌더링
      UI.updateLoadingProgress(
        destination.shortName,
        4,
        `직접 여행을 다녀온 듯한 감성 여행 블로그 페이지를 조립하고 있습니다...`
      );
      const blogPost = BlogGenerator.generateBlogPost(destination, curatedMedia);
      if (token !== activeSearchToken) return;

      pushRecentSearch(destination.shortName);
      document.title = `${blogPost.placeName} 여행 블로그 — GoodPlace`;

      UI.renderBlogPost(blogPost, {
        isSaved: isBlogSaved,
        onToggleSave: toggleSaveBlog,
        onShare: handleShareBlog,
        onGoHome: () => {
          goHome(true);
          setTimeout(() => document.getElementById('placeInput')?.focus(), 200);
        }
      });
    } catch (err) {
      if (token !== activeSearchToken) return;
      console.error('[GoodPlace Search Error]', err);
      UI.renderError(
        `"${place}" 여행 정보를 불러오지 못했습니다`,
        err.message || '네트워크 연결을 확인하거나 다른 여행지 이름(예: 제주도, 경주, 부산, 교토, 파리)으로 검색해 보세요.'
      );
    }
  }

  /**
   * 블로그 링크 복사 공유
   */
  async function handleShareBlog(blog) {
    const shareUrl = window.location.href;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        UI.showToast(`"${blog.placeName}" 여행 블로그 링크가 복사되었습니다.`);
      } else {
        throw new Error('clipboard unavailable');
      }
    } catch (err) {
      UI.showToast(`현재 주소창의 URL을 복사해 "${blog.placeName}" 여행기를 공유해 보세요.`);
    }
  }

  /* ========================================================================
     앱 초기화 및 이벤트 바인딩
     ======================================================================== */
  function init() {
    UI.bindGlobalUiEvents();
    UI.renderPopularChips(handleSearchPlace);
    UI.renderRecentSearches(getRecentSearches(), handleSearchPlace);
    UI.renderFeaturedCards(handleSearchPlace);
    refreshSavedUi();

    const heroForm = document.getElementById('heroSearchForm');
    const placeInput = document.getElementById('placeInput');
    const clearBtn = document.getElementById('clearInputBtn');
    const headerForm = document.getElementById('headerSearchForm');
    const headerInput = document.getElementById('headerSearchInput');

    heroForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSearchPlace(placeInput?.value || '');
    });

    placeInput?.addEventListener('input', () => {
      clearBtn?.classList.toggle('hidden', !placeInput.value.trim());
    });

    clearBtn?.addEventListener('click', () => {
      if (placeInput) {
        placeInput.value = '';
        placeInput.focus();
      }
      clearBtn.classList.add('hidden');
    });

    headerForm?.addEventListener('submit', (e) => {
      e.preventDefault();
      handleSearchPlace(headerInput?.value || '');
    });

    document.getElementById('brandHomeBtn')?.addEventListener('click', (e) => {
      e.preventDefault();
      goHome(true);
    });

    document.getElementById('navExploreBtn')?.addEventListener('click', () => {
      goHome(true);
      setTimeout(() => document.getElementById('placeInput')?.focus(), 180);
    });

    document.getElementById('navSavedBtn')?.addEventListener('click', () => {
      refreshSavedUi();
      UI.openSavedModal();
    });

    document.getElementById('errorRetryBtn')?.addEventListener('click', () => {
      if (lastSearchedPlace) {
        handleSearchPlace(lastSearchedPlace);
      } else {
        goHome(true);
      }
    });

    document.getElementById('errorHomeBtn')?.addEventListener('click', () => goHome(true));

    // 브라우저 뒤로/앞으로 가기 지원
    window.addEventListener('popstate', () => {
      const params = new URLSearchParams(window.location.search);
      const q = params.get('place');
      if (q) {
        handleSearchPlace(q, { updateUrl: false });
      } else {
        goHome(false);
      }
    });

    // 초기 진입 시 ?place= 쿼리가 있으면 즉시 해당 여행지 블로그 생성
    const initialPlace = new URLSearchParams(window.location.search).get('place');
    if (initialPlace) {
      handleSearchPlace(initialPlace, { updateUrl: false });
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  GoodPlace.App = {
    handleSearchPlace,
    goHome
  };
})(window);
