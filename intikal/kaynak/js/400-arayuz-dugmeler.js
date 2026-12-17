$('bMenu').onclick = () => $('ovMenu').classList.add('open');
$('mKapat').onclick = () => $('ovMenu').classList.remove('open');
$('ovMenu').addEventListener('click', e => {
  if (e.target.id === 'ovMenu' || e.target.closest('[data-k]')) $('ovMenu').classList.remove('open');
});
