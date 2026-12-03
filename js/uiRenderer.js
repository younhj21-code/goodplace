/**
 * UI DOM 렌더러 및 인터랙션 관리 모듈 (js/uiRenderer.js)
 * - 랜딩 페이지(인기 칩, 최근 검색, 추천 카드), 4단계 진행률 로더, 매거진형 블로그 출력
 * - 사진 확대 라이트박스, 스크랩 드로어, 이미지 폴백, 읽기 진행률, 토스트 알림
 */
(function (global) {
  'use strict';

  const GoodPlace = (global.GoodPlace = global.GoodPlace || {});
  const Config = GoodPlace.Config;

  let lightboxPhotos = [];
  let lightboxIndex = 0;
  let toastTimer = null;

  /**
   * XSS 방지를 위한 HTML 이스케이프
   */
  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * 이미지 로드 실패 시 대체 URL 또는 SVG 폴백으로 안전하게 교체하는 전역 핸들러
   */
  global.gpHandleImgError = function (imgEl, fallbackLabel) {
    if (!imgEl || imgEl.dataset.fallbackDone === '1') return;
    const altUrl = imgEl.dataset.fallbackUrl;
    if (altUrl && imgEl.src !== altUrl) {
      imgEl.dataset.fallbackUrl = '';
      imgEl.src = altUrl;
      return;
    }
    imgEl.dataset.fallbackDone = '1';
    const fb = GoodPlace.ImageSearch.createFallbackPhoto(fallbackLabel || 'GoodPlace');
    imgEl.src = fb.url;
  };

  /**
   * 토스트 메시지 표시
   */
  function showToast(message) {
    const toastEl = document.getElementById('toast');
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.classList.add('hidden');
    }, 2600);
  }

  /**
   * 화면 뷰 전환 ('landing' | 'loading' | 'error' | 'blog')
   */
  function switchView(viewName) {
    const views = {
      landing: document.getElementById('landingSection'),
      loading: document.getElementById('loadingSection'),
      error: document.getElementById('errorSection'),
      blog: document.getElementById('blogSection')
    };

    Object.entries(views).forEach(([key, el]) => {
      if (!el) return;
      el.classList.toggle('hidden', key !== viewName);
    });

    const headerSearch = document.getElementById('headerSearchForm');
    if (headerSearch) {
      headerSearch.classList.toggle('hidden', viewName !== 'blog');
    }

    const progressBar = document.getElementById('readingProgressBar');
    if (progressBar && viewName !== 'blog') {
      progressBar.style.width = '0%';
    }
  }

  /**
   * 랜딩 페이지 인기 여행지 칩 렌더링
   */
  function renderPopularChips(onSelect) {
    const container = document.getElementById('popularChips');
    if (!container) return;

    container.innerHTML = Config.POPULAR_CHIPS.map(
      (place) => `<button type="button" class="place-chip" data-place="${escapeHtml(place)}"># ${escapeHtml(place)}</button>`
    ).join('');

    container.querySelectorAll('.place-chip').forEach((btn) => {
      btn.addEventListener('click', () => onSelect(btn.dataset.place));
    });
  }

  /**
   * 최근 검색 기록 칩 렌더링
   */
  function renderRecentSearches(recentList, onSelect) {
    const wrap = document.getElementById('recentSearchesWrap');
    const container = document.getElementById('recentChips');
    if (!wrap || !container) return;

    if (!recentList || recentList.length === 0) {
      wrap.classList.add('hidden');
      return;
    }

    wrap.classList.remove('hidden');
    container.innerHTML = recentList
      .map(
        (place) =>
          `<button type="button" class="place-chip recent" data-place="${escapeHtml(place)}">${escapeHtml(place)}</button>`
      )
      .join('');

    container.querySelectorAll('.place-chip').forEach((btn) => {
      btn.addEventListener('click', () => onSelect(btn.dataset.place));
    });
  }

  /**
   * 랜딩 페이지 추천 여행지 카드 그리드 렌더링 + 비동기 실시간 썸네일 로딩
   */
  function renderFeaturedCards(onSelect) {
    const grid = document.getElementById('featuredGrid');
    if (!grid) return;

    grid.innerHTML = Config.FEATURED_DESTINATIONS.map((item, idx) => {
      const placeholder = GoodPlace.ImageSearch.createFallbackPhoto(item.place).url;
      return `
        <button type="button" class="featured-card" data-place="${escapeHtml(item.place)}">
          <div class="featured-card-visual">
            <img
              id="featured-img-${idx}"
              src="${placeholder}"
              alt="${escapeHtml(item.place)} 여행 풍경"
              loading="lazy"
            />
            <span class="featured-card-badge">${escapeHtml(item.tag)}</span>
          </div>
          <div class="featured-card-body">
            <h3 class="featured-card-title">${escapeHtml(item.place)}</h3>
            <p class="featured-card-desc">${escapeHtml(item.summary)}</p>
            <span class="featured-card-cta">실시간 여행 블로그 보기 →</span>
          </div>
        </button>
      `;
    }).join('');

    grid.querySelectorAll('.featured-card').forEach((card) => {
      card.addEventListener('click', () => onSelect(card.dataset.place));
    });

    // 각 추천 카드의 실제 여행 사진을 Wikimedia Commons에서 비동기 로드
    Config.FEATURED_DESTINATIONS.forEach(async (item, idx) => {
      const url = await GoodPlace.ImageSearch.fetchCardThumbnail(item.imageQuery);
      const imgEl = document.getElementById(`featured-img-${idx}`);
      if (url && imgEl) {
        imgEl.onerror = function () {
          global.gpHandleImgError(this, item.place);
        };
        imgEl.src = url;
      }
    });
  }

  /**
   * 실시간 검색 4단계 진행률 UI 업데이트
   */
  function updateLoadingProgress(placeName, stepNumber, customSubtitle) {
    const titleEl = document.getElementById('loadingTitle');
    const subEl = document.getElementById('loadingSubtitle');
    if (titleEl) {
      titleEl.textContent = `"${placeName}" 여행 블로그를 만들고 있습니다`;
    }
    if (subEl && customSubtitle) {
      subEl.textContent = customSubtitle;
    }

    document.querySelectorAll('#loadingSteps .progress-step').forEach((li) => {
      const n = Number(li.dataset.step);
      li.classList.toggle('done', n < stepNumber);
      li.classList.toggle('active', n === stepNumber);
    });
  }

  /**
   * 오류 화면 렌더링
   */
  function renderError(title, message) {
    const titleEl = document.getElementById('errorTitle');
    const msgEl = document.getElementById('errorMessage');
    if (titleEl) titleEl.textContent = title || '여행지 정보를 찾지 못했습니다';
    if (msgEl) msgEl.textContent = message || '잠시 후 다시 시도하거나 다른 도시 이름으로 검색해 보세요.';
    switchView('error');
  }

  /**
   * 완성된 여행 블로그 포스트 전체 HTML 렌더링
   */
  function renderBlogPost(blog, handlers) {
    const container = document.getElementById('blogSection');
    if (!container) return;

    // 라이트박스용 전체 사진 인덱스 구축
    lightboxPhotos = [];
    const registerPhoto = (photo, caption) => {
      const idx = lightboxPhotos.length;
      lightboxPhotos.push({
        url: photo.url,
        title: caption || photo.title || blog.placeName,
        credit: photo.credit || 'Wikimedia Commons'
      });
      return idx;
    };

    const heroIdx = registerPhoto(blog.heroPhoto, `${blog.placeName} 대표 풍경`);

    const coursePillsHtml = blog.chapters
      .map(
        (ch) => `
        <a href="#${escapeHtml(ch.anchorId)}" class="course-pill">
          <span class="course-pill-num">0${ch.order}</span>
          <span>${escapeHtml(ch.title)}</span>
        </a>
      `
      )
      .join('');

    const chaptersHtml = blog.chapters
      .map((ch) => {
        const mainPhotoIdx = registerPhoto(ch.mainPhoto, `${ch.courseCode} · ${ch.title}`);
        const fallbackNextUrl = ch.subPhotos[0]?.url || blog.heroPhoto.url;

        const subPhotosHtml =
          ch.subPhotos.length > 0
            ? `
            <div class="chapter-sub-photos">
              ${ch.subPhotos
                .map((sub, sIdx) => {
                  const pIdx = registerPhoto(sub, `${ch.title} 스냅 #${sIdx + 2}`);
                  return `
                    <button type="button" class="sub-photo-btn" data-lightbox-idx="${pIdx}" aria-label="${escapeHtml(ch.title)} 추가 사진 확대">
                      <img
                        src="${escapeHtml(sub.url)}"
                        alt="${escapeHtml(ch.title)} 현장 사진 ${sIdx + 2}"
                        loading="lazy"
                        data-fallback-url="${escapeHtml(blog.heroPhoto.url)}"
                        onerror="gpHandleImgError(this, '${escapeHtml(ch.title)}')"
                      />
                    </button>
                  `;
                })
                .join('')}
            </div>
          `
            : '';

        const paragraphsHtml = ch.paragraphs
          .map((p) => `<p class="chapter-paragraph">${escapeHtml(p)}</p>`)
          .join('');

        return `
          <section class="chapter-card" id="${escapeHtml(ch.anchorId)}">
            <header class="chapter-header">
              <div class="chapter-top-meta">
                <span class="chapter-badge">${escapeHtml(ch.courseCode)}</span>
                <span class="chapter-time">${escapeHtml(ch.time)}</span>
                <span class="chapter-theme">${escapeHtml(ch.themeLabel)}</span>
              </div>
              <h2 class="chapter-title">${escapeHtml(ch.title)}</h2>
              <p class="chapter-mood">${escapeHtml(ch.mood)} · ${escapeHtml(ch.popularityLabel)}</p>
            </header>

            <figure class="chapter-photo-wrap">
              <button type="button" class="chapter-main-photo-btn" data-lightbox-idx="${mainPhotoIdx}" aria-label="${escapeHtml(ch.title)} 사진 크게 보기">
                <img
                  class="chapter-main-photo"
                  src="${escapeHtml(ch.mainPhoto.url)}"
                  alt="${escapeHtml(ch.title)} 여행 사진"
                  loading="lazy"
                  data-fallback-url="${escapeHtml(fallbackNextUrl)}"
                  onerror="gpHandleImgError(this, '${escapeHtml(ch.title)}')"
                />
                <span class="photo-zoom-hint">사진 크게 보기</span>
              </button>
              <figcaption class="chapter-photo-caption">
                <span>${escapeHtml(ch.mainPhoto.title)}</span>
                <span>출처: ${escapeHtml(ch.mainPhoto.credit)}</span>
              </figcaption>
            </figure>

            ${subPhotosHtml}

            <div class="chapter-body">
              ${paragraphsHtml}

              <blockquote class="chapter-quote">
                <span class="chapter-quote-title">TRAVELER'S NOTE</span>
                “${escapeHtml(ch.quote)}”
              </blockquote>

              <div class="chapter-tips-grid">
                <div class="tip-item">
                  <span class="tip-label">추천 방문 시간</span>
                  <span class="tip-value">${escapeHtml(ch.time)} (${escapeHtml(ch.stay)})</span>
                </div>
                <div class="tip-item">
                  <span class="tip-label">여행 테마</span>
                  <span class="tip-value">${escapeHtml(ch.themeLabel)}</span>
                </div>
                <div class="tip-item">
                  <span class="tip-label">에디터 꿀팁</span>
                  <span class="tip-value">${escapeHtml(ch.tip)}</span>
                </div>
              </div>

              <div class="chapter-links">
                <a class="chapter-ext-link" href="${escapeHtml(ch.googleMapUrl)}" target="_blank" rel="noopener noreferrer">
                  구글 지도에서 위치 보기 ↗
                </a>
                <a class="chapter-ext-link" href="${escapeHtml(ch.naverMapUrl)}" target="_blank" rel="noopener noreferrer">
                  네이버 지도로 찾기 ↗
                </a>
                <a class="chapter-ext-link" href="${escapeHtml(ch.wikiUrl)}" target="_blank" rel="noopener noreferrer">
                  백과 원문 보기 ↗
                </a>
              </div>
            </div>
          </section>
        `;
      })
      .join('');

    const galleryHtml =
      blog.galleryPhotos.length > 0
        ? `
        <section class="blog-gallery-section" aria-label="여행 사진 갤러리">
          <h2 class="blog-sub-heading">이번 ${escapeHtml(blog.placeName)} 여행에서 담아온 순간들</h2>
          <p class="blog-sub-desc">실시간 웹 검색으로 수집한 ${escapeHtml(blog.placeName)}의 실제 사진들입니다. 클릭하면 크게 볼 수 있습니다.</p>
          <div class="snap-gallery-grid">
            ${blog.galleryPhotos
              .map((photo, gIdx) => {
                const pIdx = registerPhoto(photo, photo.title || `${blog.placeName} 스냅 #${gIdx + 1}`);
                return `
                  <button type="button" class="snap-card" data-lightbox-idx="${pIdx}" aria-label="${escapeHtml(photo.title || blog.placeName)} 사진 확대">
                    <img
                      src="${escapeHtml(photo.url)}"
                      alt="${escapeHtml(photo.title || blog.placeName)}"
                      loading="lazy"
                      onerror="gpHandleImgError(this, '${escapeHtml(blog.placeName)}')"
                    />
                    <span class="snap-overlay">${escapeHtml(photo.title || blog.placeName)}</span>
                  </button>
                `;
              })
              .join('')}
          </div>
        </section>
      `
        : '';

    const summaryRowsHtml = blog.chapters
      .map(
        (ch) => `
        <tr>
          <td><strong>0${ch.order}</strong></td>
          <td><a href="#${escapeHtml(ch.anchorId)}">${escapeHtml(ch.title)}</a></td>
          <td>${escapeHtml(ch.themeLabel)}</td>
          <td>${escapeHtml(ch.time)}</td>
          <td><a href="${escapeHtml(ch.googleMapUrl)}" target="_blank" rel="noopener noreferrer">지도 열기 ↗</a></td>
        </tr>
      `
      )
      .join('');

    const isSaved = handlers.isSaved(blog.placeName);

    container.innerHTML = `
      <!-- 블로그 히어로 커버 -->
      <header class="blog-hero">
        <img
          class="blog-hero-bg"
          src="${escapeHtml(blog.heroPhoto.url)}"
          alt="${escapeHtml(blog.placeName)} 대표 여행지 전경"
          onerror="gpHandleImgError(this, '${escapeHtml(blog.placeName)}')"
        />
        <div class="blog-hero-overlay" aria-hidden="true"></div>

        <div class="blog-hero-content">
          <span class="blog-category-pill">REAL-TIME TRAVEL JOURNAL · 인기 명소 ${blog.spotCount}선</span>
          <h1 class="blog-main-title">${escapeHtml(blog.title)}</h1>
          <p class="blog-subtitle">${escapeHtml(blog.subtitle)}</p>

          <div class="blog-meta-bar">
            <div class="blog-meta-items">
              <span>${escapeHtml(blog.author)}</span>
              <span class="blog-meta-dot">•</span>
              <span>${escapeHtml(blog.date)}</span>
              <span class="blog-meta-dot">•</span>
              <span>${escapeHtml(blog.readingTime)}</span>
            </div>

            <div class="blog-action-bar">
              <button type="button" class="blog-action-btn ${isSaved ? 'active' : ''}" id="blogSaveBtn">
                ${isSaved ? '★ 스크랩 완료' : '☆ 블로그 스크랩'}
              </button>
              <button type="button" class="blog-action-btn" id="blogShareBtn">링크 복사</button>
              <button type="button" class="blog-action-btn" id="blogPrintBtn">인쇄 / PDF</button>
              <button type="button" class="blog-action-btn" data-lightbox-idx="${heroIdx}">커버 사진</button>
            </div>
          </div>
        </div>
      </header>

      <!-- 코스 타임라인 네비게이션 -->
      <nav class="course-nav-wrap" aria-label="5대 명소 여행 동선 바로가기">
        <div class="course-nav-inner">
          <span class="course-nav-label">여행 동선</span>
          ${coursePillsHtml}
        </div>
      </nav>

      <!-- 블로그 본문 영역 -->
      <div class="blog-article-container">
        <!-- 프롤로그 -->
        <section class="blog-prologue">
          <p class="prologue-label">PROLOGUE · REAL-TIME WEB RESEARCH</p>
          <h2 class="prologue-title">${escapeHtml(blog.prologue.heading)}</h2>
          ${blog.prologue.paragraphs.map((p) => `<p class="prologue-text">${escapeHtml(p)}</p>`).join('')}

          <div class="destination-facts">
            ${blog.prologue.facts
              .map(
                (f) => `
              <div class="fact-box">
                <span class="fact-label">${escapeHtml(f.label)}</span>
                <span class="fact-value">${escapeHtml(f.value)}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </section>

        <!-- 인기 명소 5곳 여행 챕터 -->
        <div class="blog-chapters">
          ${chaptersHtml}
        </div>

        <!-- 스냅 사진 갤러리 -->
        ${galleryHtml}

        <!-- 에필로그 및 일정 요약표 -->
        <section class="blog-epilogue">
          <p class="prologue-label">EPILOGUE &amp; ITINERARY SUMMARY</p>
          <h2 class="prologue-title">${escapeHtml(blog.epilogue.heading)}</h2>
          <p class="prologue-text">${escapeHtml(blog.epilogue.text)}</p>

          <div class="itinerary-table-wrap">
            <table class="itinerary-table">
              <thead>
                <tr>
                  <th>코스</th>
                  <th>인기 명소</th>
                  <th>테마</th>
                  <th>추천 시간</th>
                  <th>지도</th>
                </tr>
              </thead>
              <tbody>
                ${summaryRowsHtml}
              </tbody>
            </table>
          </div>

          <div class="epilogue-footer-actions">
            <button type="button" class="btn btn-primary" id="epilogueNewSearchBtn">다른 여행지 검색하기</button>
            <button type="button" class="btn btn-outline" id="epiloguePrintBtn">여행 일정 인쇄 / PDF</button>
          </div>
        </section>
      </div>
    `;

    // 블로그 내부 인터랙션 이벤트 연결
    container.querySelectorAll('[data-lightbox-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openLightbox(Number(btn.dataset.lightboxIdx));
      });
    });

    const saveBtn = document.getElementById('blogSaveBtn');
    if (saveBtn) {
      saveBtn.addEventListener('click', () => {
        const savedNow = handlers.onToggleSave(blog);
        saveBtn.classList.toggle('active', savedNow);
        saveBtn.textContent = savedNow ? '★ 스크랩 완료' : '☆ 블로그 스크랩';
      });
    }

    const shareBtn = document.getElementById('blogShareBtn');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => handlers.onShare(blog));
    }

    const printHandler = () => window.print();
    document.getElementById('blogPrintBtn')?.addEventListener('click', printHandler);
    document.getElementById('epiloguePrintBtn')?.addEventListener('click', printHandler);
    document.getElementById('epilogueNewSearchBtn')?.addEventListener('click', () => handlers.onGoHome());

    switchView('blog');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ========================================================================
     사진 확대 라이트박스 제어
     ======================================================================== */
  function openLightbox(index) {
    if (!lightboxPhotos.length) return;
    lightboxIndex = ((index % lightboxPhotos.length) + lightboxPhotos.length) % lightboxPhotos.length;
    updateLightboxView();
    document.getElementById('lightboxModal')?.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }

  function closeLightbox() {
    document.getElementById('lightboxModal')?.classList.add('hidden');
    document.body.style.overflow = '';
  }

  function stepLightbox(delta) {
    if (!lightboxPhotos.length) return;
    lightboxIndex = (lightboxIndex + delta + lightboxPhotos.length) % lightboxPhotos.length;
    updateLightboxView();
  }

  function updateLightboxView() {
    const item = lightboxPhotos[lightboxIndex];
    if (!item) return;
    const imgEl = document.getElementById('lightboxImage');
    const titleEl = document.getElementById('lightboxTitle');
    const creditEl = document.getElementById('lightboxCredit');
    if (imgEl) {
      imgEl.src = item.url;
      imgEl.alt = item.title;
    }
    if (titleEl) {
      titleEl.textContent = `${item.title} (${lightboxIndex + 1} / ${lightboxPhotos.length})`;
    }
    if (creditEl) {
      creditEl.textContent = `출처: ${item.credit}`;
    }
  }

  /**
   * 스크랩 목록 드로어 렌더링
   */
  function renderSavedList(savedBlogs, onOpenPlace, onRemovePlace) {
    const badge = document.getElementById('savedCountBadge');
    if (badge) badge.textContent = String(savedBlogs.length);

    const body = document.getElementById('savedListBody');
    if (!body) return;

    if (!savedBlogs.length) {
      body.innerHTML = `
        <div class="saved-empty">
          아직 스크랩한 여행 블로그가 없습니다.<br />
          마음에 드는 여행 블로그에서 <strong>☆ 블로그 스크랩</strong>을 눌러 저장해 보세요.
        </div>
      `;
      return;
    }

    body.innerHTML = savedBlogs
      .map(
        (item) => `
        <div class="saved-item">
          <div class="saved-item-main" data-open-place="${escapeHtml(item.placeName)}">
            <p class="saved-item-title">${escapeHtml(item.title)}</p>
            <p class="saved-item-meta">${escapeHtml(item.placeName)} · ${escapeHtml(item.date)} · 명소 ${item.spotCount}곳</p>
          </div>
          <button type="button" class="saved-remove-btn" data-remove-place="${escapeHtml(item.placeName)}" aria-label="삭제">삭제</button>
        </div>
      `
      )
      .join('');

    body.querySelectorAll('[data-open-place]').forEach((el) => {
      el.addEventListener('click', () => {
        closeSavedModal();
        onOpenPlace(el.dataset.openPlace);
      });
    });

    body.querySelectorAll('[data-remove-place]').forEach((btn) => {
      btn.addEventListener('click', () => onRemovePlace(btn.dataset.removePlace));
    });
  }

  function openSavedModal() {
    document.getElementById('savedModal')?.classList.remove('hidden');
  }

  function closeSavedModal() {
    document.getElementById('savedModal')?.classList.add('hidden');
  }

  /**
   * 전역 모달/스크롤 이벤트 초기화
   */
  function bindGlobalUiEvents() {
    document.getElementById('lightboxCloseBtn')?.addEventListener('click', closeLightbox);
    document.getElementById('lightboxBackdrop')?.addEventListener('click', closeLightbox);
    document.getElementById('lightboxPrevBtn')?.addEventListener('click', () => stepLightbox(-1));
    document.getElementById('lightboxNextBtn')?.addEventListener('click', () => stepLightbox(1));

    document.getElementById('savedCloseBtn')?.addEventListener('click', closeSavedModal);
    document.getElementById('savedBackdrop')?.addEventListener('click', closeSavedModal);

    document.addEventListener('keydown', (e) => {
      const lbOpen = !document.getElementById('lightboxModal')?.classList.contains('hidden');
      if (lbOpen) {
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') stepLightbox(-1);
        if (e.key === 'ArrowRight') stepLightbox(1);
      } else if (e.key === 'Escape') {
        closeSavedModal();
      }
    });

    // 스크롤 시 읽기 진행률 & 맨 위로 버튼 갱신
    const topBtn = document.getElementById('scrollTopBtn');
    const progressBar = document.getElementById('readingProgressBar');
    window.addEventListener(
      'scroll',
      () => {
        const scrollY = window.scrollY;
        if (topBtn) topBtn.classList.toggle('hidden', scrollY < 420);

        const blogVisible = !document.getElementById('blogSection')?.classList.contains('hidden');
        if (progressBar && blogVisible) {
          const docH = document.documentElement.scrollHeight - window.innerHeight;
          const pct = docH > 0 ? Math.min(100, Math.max(0, (scrollY / docH) * 100)) : 0;
          progressBar.style.width = `${pct}%`;
        }
      },
      { passive: true }
    );

    topBtn?.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));
  }

  GoodPlace.UI = {
    switchView,
    showToast,
    renderPopularChips,
    renderRecentSearches,
    renderFeaturedCards,
    updateLoadingProgress,
    renderError,
    renderBlogPost,
    renderSavedList,
    openSavedModal,
    closeSavedModal,
    bindGlobalUiEvents
  };
})(window);
