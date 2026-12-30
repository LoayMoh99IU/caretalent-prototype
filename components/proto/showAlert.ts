// Errors sit at the top of a form that's longer than a phone screen, so bring the reader to them.
export function showAlert(e: HTMLElement | null) {
  if (!e) return;
  e.focus({ preventScroll: true });
  const header = document.querySelector("header.ct-top")?.getBoundingClientRect().height ?? 0;
  window.scrollTo(0, window.scrollY + e.getBoundingClientRect().top - header - 16);
}
