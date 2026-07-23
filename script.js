(() => {
  const toggle = document.querySelector('.nav-toggle');
  const navigation = document.querySelector('#main-nav');

  if (!toggle || !navigation) return;

  toggle.addEventListener('click', () => {
    const open = navigation.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  navigation.addEventListener('click', (event) => {
    if (event.target.matches('a')) {
      navigation.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
    }
  });
})();
