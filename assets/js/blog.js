/* Topic filters and search for the blog listing.
   The listing pages themselves are the article index: on first use this reads
   every [data-article] card from the pages linked in the pagination, so adding
   an article needs no separate list here. */
(function () {
  const toolbar = document.getElementById('toolbar');
  if (!toolbar) return;

  const buttons = Array.from(toolbar.querySelectorAll('[data-topic]'));
  const input = document.getElementById('blog-search');
  const browse = document.querySelectorAll('[data-browse]'); // the normal, paged view
  const results = document.getElementById('results');
  const grid = document.getElementById('results-grid');
  const count = document.getElementById('results-count');
  const service = document.getElementById('results-service');
  const pages = Array.from(document.querySelectorAll('.pagination [data-page]'), a => a.getAttribute('href'));

  const services = {
    'medical-gas': ['medical-gas-systems.html', 'Our medical gas systems'],
    'biomedical': ['services.html#biomedical', 'Our biomedical engineering services'],
    'ict': ['healthcare-ict.html', 'Our healthcare ICT products'],
    'infrastructure': ['services.html#infrastructure', 'Our healthcare infrastructure services']
  };

  let topic = 'all';
  let index; // promise of every article card, newest first

  function asCard(source) {
    const card = source.cloneNode(true);
    card.classList.remove('is-featured');
    const heading = card.querySelector('.post-title');
    const h3 = document.createElement('h3');
    h3.className = heading.className;
    h3.append(...heading.childNodes);
    heading.replaceWith(h3);
    const img = card.querySelector('img');
    img.setAttribute('loading', 'lazy');
    img.removeAttribute('fetchpriority');
    return card;
  }

  function loadIndex() {
    if (!index) {
      index = Promise.all(pages.map(url => fetch(url).then(r => {
        if (!r.ok) throw new Error(url);
        return r.text();
      }))).then(texts => texts.flatMap(text =>
        Array.from(new DOMParser().parseFromString(text, 'text/html').querySelectorAll('[data-article]'), asCard)
      ));
      index.catch(() => { index = undefined; }); // allow a retry
    }
    return index;
  }

  function syncUrl() {
    const params = new URLSearchParams();
    if (topic !== 'all') params.set('topic', topic);
    if (input.value.trim()) params.set('q', input.value.trim());
    const query = params.toString();
    history.replaceState(null, '', location.pathname + (query ? '?' + query : ''));
  }

  function showResults(on) {
    browse.forEach(el => { el.hidden = on; });
    results.hidden = !on;
  }

  async function apply() {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.topic === topic)));
    syncUrl();
    if (topic === 'all' && !input.value.trim()) { showResults(false); return; }

    let cards;
    try {
      cards = await loadIndex();
    } catch (e) {
      showResults(true);
      grid.replaceChildren();
      service.hidden = true;
      count.textContent = 'Search is unavailable right now. Please use the page numbers to browse.';
      document.querySelector('.pagination').closest('[data-browse]').hidden = false;
      return;
    }

    // read the controls again: they may have changed while pages were loading
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (topic === 'all' && !words.length) { showResults(false); return; }

    const found = cards.filter(card => {
      if (topic !== 'all' && card.dataset.category !== topic) return false;
      const text = card.querySelector('.post-body').textContent.toLowerCase();
      return words.every(word => text.includes(word));
    });

    showResults(true);
    grid.replaceChildren(...found);
    count.textContent = found.length
      ? found.length + (found.length === 1 ? ' article' : ' articles')
      : 'No articles match. Try a different word or topic.';
    service.hidden = !services[topic];
    if (services[topic]) {
      service.href = services[topic][0];
      service.textContent = services[topic][1] + ' →';
    }
  }

  buttons.forEach(b => b.addEventListener('click', () => { topic = b.dataset.topic; apply(); }));
  let timer;
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(apply, 200); });
  toolbar.addEventListener('submit', e => { e.preventDefault(); apply(); });

  toolbar.hidden = false; // controls only appear when they can work
  const params = new URLSearchParams(location.search);
  if (services[params.get('topic')]) topic = params.get('topic');
  input.value = params.get('q') || '';
  if (topic !== 'all' || input.value) apply();
})();
