// for the previous page, which sw.js may still show once on a slow network: it opens the new one
try {
  if (!sessionStorage.getItem('tu_upgraded')) {
    sessionStorage.setItem('tu_upgraded', '1')
    fetch('/').then(() => location.reload(), () => {})
  }
} catch {}
