// Marks <html data-hidden> while the tab is hidden so CSS can pause animations. Import once.
const sync = () => document.documentElement.toggleAttribute('data-hidden', document.hidden)
document.addEventListener('visibilitychange', sync)
sync()
