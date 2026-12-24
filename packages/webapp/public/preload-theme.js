// Light is the default theme; dark applies only when explicitly saved.
const paymentPortal = window.location.pathname.startsWith('/payment');
const dark = !paymentPortal && localStorage.getItem('theme') === 'dark';

document.documentElement.classList.toggle('bp6-dark', dark);
document.body.classList.toggle('bp6-dark', dark);
