// The bee leads through the four places the hives travel to. Without this file the places stand under each other.
addEventListener("DOMContentLoaded", () => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
  const MOTION = "(prefers-reduced-motion: no-preference)";
  const one = (selector) => document.querySelector(selector);
  const fields = gsap.utils.toArray(".field");

  document.fonts.ready.then(() => gsap.matchMedia().add(
    { motion: MOTION, wide: `${MOTION} and (min-width: 800px) and (min-aspect-ratio: 11/10)` },
    ({ conditions: { motion, wide } }) => {
      if (!motion) return;

      gsap.to(".hero__word", { yPercent: wide ? 9 : 14, ease: "none",
        scrollTrigger: { trigger: ".hero", start: "top top", end: "bottom top", scrub: true } });

      if (!wide) {
        fields.forEach((field) => gsap.timeline({ defaults: { ease: "none" },
          scrollTrigger: { trigger: field, start: "top bottom", end: "bottom top", scrub: true } })
          .fromTo(field.querySelector(".field__bee"), { x: "-75vw", rotation: 8 }, { x: "75vw", rotation: -8 }));
        return;
      }

      const year = one(".year"), bee = one(".year__bee");
      year.classList.add("is-staged");
      const vw = (part) => () => innerWidth * part / 100;
      const vh = (part) => () => innerHeight * part / 100;
      const STOPS = [5, 37, 34, 66]; // where the bee rests in each place, in vw
      const MONTHS = [0, 1, 2, 4];    // April, May, June, August on the ruler
      const HOLD = 0.45, LAG = 9;
      const photos = fields.map((field) => field.querySelector(".field__photo"));
      const words = fields.map((field) => field.querySelector(".field__word"));
      const starts = [0];

      const tl = gsap.timeline({ defaults: { duration: 1, ease: "sine.inOut" }, scrollTrigger: {
        trigger: year, start: "top top", end: () => "+=" + innerHeight * 4.4, pin: true, scrub: 0.4, invalidateOnRefresh: true } });
      tl.set(bee, { x: vw(STOPS[0]), y: 0 }, 0).to({}, { duration: HOLD }, 0);
      for (let i = 1; i < fields.length; i++) {
        const at = tl.duration();
        tl.to(".year__track", { x: vw(-100 * i) }, at)
          .to(bee, { x: vw(STOPS[i]) }, at)
          .to(bee, { y: vh(-42), duration: 0.5, ease: "sine.out" }, at)
          .to(bee, { y: 0, duration: 0.5, ease: "sine.in" }, at + 0.5)
          .to(bee, { rotation: -16, duration: 0.25 }, at)
          .to(bee, { rotation: 14, duration: 0.45 }, at + 0.35)
          .to(bee, { rotation: 0, duration: 0.2 }, at + 0.8)
          .to(".ruler__dot", { xPercent: 100 * MONTHS[i] }, at);
        // the photograph lags behind its place, the word runs ahead of it
        [i - 1, i].forEach((k) => {
          tl.fromTo(photos[k], { x: vw((i - 1 - k) * LAG) }, { x: vw((i - k) * LAG), immediateRender: false }, at)
            .fromTo(words[k], { x: vw((k - i + 1) * 22) }, { x: vw((k - i) * 22), immediateRender: false }, at);
        });
        starts[i] = at + 1 + HOLD / 2;
        tl.to({}, { duration: HOLD }, at + 1);
      }

      const go = (index) => {
        const { start, end } = tl.scrollTrigger;
        scrollTo({ top: start + (starts[index] / tl.duration()) * (end - start) });
      };
      const jump = (event) => {
        const link = event.target.closest('a[href^="#"]');
        const index = link ? fields.findIndex((field) => "#" + field.id === link.hash) : -1;
        if (index < 0) return;
        event.preventDefault();
        go(index);
      };
      const reveal = ({ target }) => {
        if (target.matches(":focus-visible")) go(fields.indexOf(target.closest(".field")));
      };
      document.addEventListener("click", jump);
      one(".year__track").addEventListener("focusin", reveal);
      return () => {
        document.removeEventListener("click", jump);
        one(".year__track").removeEventListener("focusin", reveal);
        year.classList.remove("is-staged");
      };
    }));
});
