/**
 * Points every card's hover light at the pointer: sets --mx/--my on the `.surface` under it.
 * One passive listener for the whole page, at most once per frame.
 */
export function trackCardLight() {
  let pending: PointerEvent | null = null;
  window.addEventListener(
    "pointermove",
    (event) => {
      if (event.pointerType !== "mouse") return;
      if (!pending) requestAnimationFrame(update);
      pending = event;
    },
    { passive: true },
  );
  function update() {
    const event = pending;
    pending = null;
    if (!event || !(event.target instanceof Element)) return;
    const card = event.target.closest<HTMLElement>(".surface");
    if (!card) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty("--mx", `${event.clientX - box.left}px`);
    card.style.setProperty("--my", `${event.clientY - box.top}px`);
  }
}
