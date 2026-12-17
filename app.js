let data = { titles: [], counts: [], readme: [] };
let filtered = [];
let currentPage = 1;
const pageSize = 12;

const $ = (selector) => document.querySelector(selector);
const grid = $('#titleGrid');

async function init() {
  if (window.DHCI_DATA && Array.isArray(window.DHCI_DATA.titles)) {
    data = window.DHCI_DATA;
  } else {
    try {
      const response = await fetch('./data.json?v=11');
      data = await response.json();
    } catch (error) {
      grid.innerHTML = '<p class="reading-note">The local dataset could not be loaded.</p>';
      return;
    }
  }

  populateFilters();
  buildThemeChart();
  filtered = [...data.titles];
  render();
  bindEvents();
}

function populateFilters() {
  const themes = [...new Set(data.titles.map((item) => item['Main theme']))].sort();
  const types = [...new Set(data.titles.map((item) => item['Title type']))].sort();
  $('#themeFilter').insertAdjacentHTML('beforeend', themes.map((theme) => `<option>${escapeHtml(theme)}</option>`).join(''));
  $('#typeFilter').insertAdjacentHTML('beforeend', types.map((type) => `<option>${escapeHtml(type)}</option>`).join(''));
}

function buildThemeChart() {
  const totals = ['Everyday life','Fear, mystery and memory','Love','Identity','Religion','Violence','Politics and law','Family','Comedy']
    .map((theme) => ({ theme, total: data.titles.filter((item) => item['Main theme'] === theme).length }))
    .sort((a, b) => b.total - a.total);
  const max = Math.max(...totals.map((item) => item.total));
  const colors = ['#c84a35','#65735a','#a66b4a','#8a6d78','#9b8a57','#5d756f','#b04f3d','#777a60','#a97a63'];
  $('#themeChart').innerHTML = totals.map((item, index) => `
    <div class="theme-bar">
      <label>${escapeHtml(item.theme)}</label>
      <div class="bar-track"><i style="--width:${(item.total / max) * 100}%; --bar-color:${colors[index]}"></i></div>
      <strong>${item.total}</strong>
    </div>`).join('');
}

function bindEvents() {
  ['searchInput','periodFilter','themeFilter','typeFilter'].forEach((id) => {
    $(`#${id}`).addEventListener(id === 'searchInput' ? 'input' : 'change', applyFilters);
  });
  $('#clearFilters').addEventListener('click', () => {
    $('#searchInput').value = '';
    $('#periodFilter').value = '';
    $('#themeFilter').value = '';
    $('#typeFilter').value = '';
    applyFilters();
  });
  $('#prevPage').addEventListener('click', () => changePage(currentPage - 1));
  $('#nextPage').addEventListener('click', () => changePage(currentPage + 1));
  $('#methodButton').addEventListener('click', () => $('#method').scrollIntoView({ behavior: 'smooth' }));
  $('#closeDialog').addEventListener('click', () => $('#recordDialog').close());
  const navLinks = [...document.querySelectorAll('.nav-link')];
  const navSections = navLinks.map((link) => document.querySelector(link.hash)).filter(Boolean);
  const updateActiveNav = () => {
    const marker = window.innerHeight * 0.3;
    const currentSection = navSections
      .filter((section) => section.getBoundingClientRect().top <= marker)
      .pop();
    navLinks.forEach((link) => {
      const active = Boolean(currentSection && link.hash === `#${currentSection.id}`);
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
  };
  window.addEventListener('scroll', updateActiveNav, { passive: true });
  window.addEventListener('resize', updateActiveNav);
  updateActiveNav();
  document.querySelectorAll('.period-row').forEach((row) => row.addEventListener('click', () => {
    $('#periodFilter').value = row.dataset.period;
    applyFilters();
    $('#corpus').scrollIntoView({ behavior: 'smooth' });
  }));
}

function applyFilters() {
  const query = $('#searchInput').value.trim().toLowerCase();
  const period = $('#periodFilter').value;
  const theme = $('#themeFilter').value;
  const type = $('#typeFilter').value;
  filtered = data.titles.filter((item) => {
    const haystack = [item['Malayalam-script title'],item['Film title (standardised English letters)'],item['English translation'],item['Main theme'],item['Reading note']].join(' ').toLowerCase();
    return (!query || haystack.includes(query)) && (!period || item.Period === period) && (!theme || item['Main theme'] === theme) && (!type || item['Title type'] === type);
  });
  currentPage = 1;
  render();
}

function render() {
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const start = (currentPage - 1) * pageSize;
  const visible = filtered.slice(start, start + pageSize);
  $('#resultCount').textContent = filtered.length;
  grid.innerHTML = visible.length ? visible.map((item) => {
    const title = item['Film title (standardised English letters)'];
    return `<button class="title-card" data-title="${escapeAttribute(title)}">
      <span class="card-meta"><span>${escapeHtml(item.Period)}</span><span>${escapeHtml(item['Release year'])}</span></span>
      <span class="card-script" lang="ml">${escapeHtml(item['Malayalam-script title'])}</span>
      <span class="card-standard">${escapeHtml(title)}</span>
      <span class="card-gloss">${escapeHtml(item['English translation'])}</span>
      <span class="card-footer"><span>${escapeHtml(item['Main theme'])}</span><span>${escapeHtml(item['Title type'])}</span></span>
    </button>`;
  }).join('') : '<p class="reading-note">No titles match these filters.</p>';

  grid.querySelectorAll('.title-card').forEach((card) => card.addEventListener('click', () => openRecord(card.dataset.title)));
  $('#prevPage').disabled = currentPage === 1;
  $('#nextPage').disabled = currentPage === totalPages;
  $('#pageNumbers').innerHTML = Array.from({ length: totalPages }, (_, index) => `<button class="${index + 1 === currentPage ? 'active' : ''}" data-page="${index + 1}">${String(index + 1).padStart(2,'0')}</button>`).join('');
  $('#pageNumbers').querySelectorAll('button').forEach((button) => button.addEventListener('click', () => changePage(Number(button.dataset.page))));
}

function changePage(page) {
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  if (page < 1 || page > totalPages) return;
  currentPage = page;
  render();
  $('#corpus').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function openRecord(title) {
  const item = data.titles.find((record) => record['Film title (standardised English letters)'] === title);
  if (!item) return;
  $('#dialogContent').innerHTML = `<div class="dialog-body">
    <div class="dialog-script" lang="ml">${escapeHtml(item['Malayalam-script title'])}</div>
    <div class="dialog-info">
      <p class="eyebrow">${escapeHtml(item['Period'])} · ${escapeHtml(item['Release year'])}</p>
      <h3>${escapeHtml(item['English translation'])}</h3>
      <div class="dialog-meta">
        <span>Standard</span><strong>${escapeHtml(title)}</strong>
        <span>Theme</span><strong>${escapeHtml(item['Main theme'])}</strong>
        <span>Title type</span><strong>${escapeHtml(item['Title type'])}</strong>
      </div>
      <p class="reading-note">${escapeHtml(item['Reading note'])}</p>
      <a class="source-link" href="${escapeAttribute(item.Source)}" target="_blank" rel="noopener noreferrer">View English Wikipedia source →</a>
    </div>
  </div>`;
  $('#recordDialog').showModal();
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>'"]/g, (char) => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', "'":'&#39;', '"':'&quot;' }[char]));
}
function escapeAttribute(value) { return escapeHtml(value); }

init();
