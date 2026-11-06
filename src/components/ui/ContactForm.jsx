import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap, SplitText, prefersReducedMotion } from "../../lib/motion.js";
import { profile } from "../../data/portfolio.js";

const TOPICS = ["Full-time role", "Freelance project", "Just saying hi"];
const MAX = 1000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const EMPTY = { name: "", email: "", topic: TOPICS[0], message: "" };

const validate = ({ name, email, message }) => {
  const e = {};
  if (name.trim().length < 2) e.name = "What should I call you?";
  if (!EMAIL_RE.test(email.trim())) e.email = "That email doesn't look right.";
  if (message.trim().length < 10) e.message = "A few more words, please (10+ characters).";
  return e;
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// With an endpoint (e.g. Formspree) the message is POSTed. Without one, the
// visitor's mail app opens with everything filled in. That has to happen inside
// the click, before any await, or browsers block it.
const mailtoHref = ({ name, email, topic, message }) => {
  const subject = `${topic}: hello from ${name}`;
  const body = `${message}\n\n— ${name} (${email})`;
  return `mailto:${profile.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
};

async function post(data) {
  const res = await fetch(profile.formEndpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(data),
  });
  if (!res.ok) throw new Error(`Form endpoint answered ${res.status}`);
}

export default function ContactForm() {
  const [values, setValues] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle"); // idle | sending | sent | failed
  const [via, setVia] = useState("post"); // post | mailto

  const root = useRef(null);
  const btn = useRef(null);
  const magnet = useRef(null);
  const pill = useRef(null);
  const success = useRef(null);
  const reduce = useRef(false);
  const placed = useRef(false);

  const q = (sel) => root.current.querySelectorAll(sel);
  const speed = (tl) => (reduce.current ? tl.timeScale(40) : tl);

  // ── Entrance: the card rises, fields stagger in, underlines draw across ──
  useLayoutEffect(() => {
    reduce.current = prefersReducedMotion();
    const ctx = gsap.context(() => {
      gsap.set(success.current, { autoAlpha: 0 });
      if (reduce.current) return;
      gsap
        .timeline({ scrollTrigger: { trigger: root.current, start: "top 82%", once: true } })
        .from(root.current, { y: 70, autoAlpha: 0, rotateX: 8, duration: 1, ease: "power3.out" })
        .from(".cf-step", { y: 26, autoAlpha: 0, stagger: 0.09, duration: 0.7, ease: "power3.out" }, "-=0.6")
        .from(".cf-line", { scaleX: 0, transformOrigin: "0% 50%", stagger: 0.09, duration: 0.8, ease: "expo.out" }, "<0.1")
        .from(".cf-submit", { scale: 0.6, autoAlpha: 0, duration: 0.6, ease: "back.out(2)" }, "-=0.5");
    }, root);
    return () => ctx.revert();
  }, []);

  // ── Topic pill glides to the chosen chip (and follows it when chips wrap) ──
  useLayoutEffect(() => {
    const place = (animate) => {
      const chip = root.current?.querySelector(`[data-topic="${values.topic}"]`);
      if (!chip) return;
      const to = { x: chip.offsetLeft, y: chip.offsetTop, width: chip.offsetWidth, height: chip.offsetHeight };
      animate && !reduce.current
        ? gsap.to(pill.current, { ...to, duration: 0.55, ease: "elastic.out(1, 0.75)" })
        : gsap.set(pill.current, to);
    };
    place(placed.current);
    placed.current = true;
    const onResize = () => place(false);
    window.addEventListener("resize", onResize);
    document.fonts?.ready.then(onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [values.topic]);

  // ── Magnetic submit button ──
  // The pull moves a wrapper, so it never fights the button's own scale/width tweens.
  useEffect(() => {
    if (reduce.current || !window.matchMedia("(pointer: fine)").matches) return;
    const el = magnet.current;
    const xTo = gsap.quickTo(el, "x", { duration: 0.5, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.5, ease: "power3.out" });
    const move = (e) => {
      if (btn.current.disabled) return;
      const r = el.getBoundingClientRect();
      xTo((e.clientX - (r.left + r.width / 2)) * 0.3);
      yTo((e.clientY - (r.top + r.height / 2)) * 0.4);
    };
    const leave = () => { xTo(0); yTo(0); };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      gsap.killTweensOf(el);
    };
  }, []);

  // ── Errors drop in under their field ──
  useEffect(() => {
    const shown = [...q(".cf-error")].filter((el) => el.textContent);
    if (shown.length) gsap.fromTo(shown, { y: -8, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.35, stagger: 0.05, ease: "power2.out" });
  }, [errors]);

  // ── Field focus: accent underline sweeps in from the left, out to the right ──
  const onFocus = (e) => {
    const fill = e.currentTarget.parentElement.querySelector(".cf-line__fill");
    gsap.fromTo(fill, { scaleX: 0, transformOrigin: "0% 50%" }, { scaleX: 1, duration: reduce.current ? 0 : 0.6, ease: "expo.out" });
  };
  const onBlur = (e) => {
    const fill = e.currentTarget.parentElement.querySelector(".cf-line__fill");
    gsap.to(fill, { scaleX: 0, transformOrigin: "100% 50%", duration: reduce.current ? 0 : 0.5, ease: "power3.inOut" });
  };

  const update = (key) => (e) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors(({ [key]: _, ...rest }) => rest);
  };

  const shake = (els) =>
    gsap.fromTo(els, { x: 0 }, { keyframes: { x: [-10, 9, -6, 4, -2, 0] }, duration: reduce.current ? 0 : 0.5, ease: "power1.out" });

  // ── Submit: button morphs into a paper plane, the plane takes off, the form folds away ──
  const onSubmit = async (e) => {
    e.preventDefault();
    if (status === "sending") return;

    const found = validate(values);
    setErrors(found);
    const bad = Object.keys(found);
    if (bad.length) {
      shake(bad.map((k) => root.current.querySelector(`[data-field="${k}"]`)));
      root.current.querySelector(`#cf-${bad[0]}`)?.focus();
      return;
    }

    const usePost = Boolean(profile.formEndpoint);
    if (!usePost) window.location.href = mailtoHref(values);
    setVia(usePost ? "post" : "mailto");
    setStatus("sending");

    const b = btn.current;
    gsap.to(magnet.current, { x: 0, y: 0, duration: 0.4, ease: "power3.out" });
    const charge = speed(gsap.timeline())
      .to(b.querySelector(".cf-submit__label"), { yPercent: -130, autoAlpha: 0, duration: 0.3, ease: "power2.in" })
      .to(b, { width: b.offsetHeight, duration: 0.45, ease: "power3.inOut" }, "<0.1")
      .fromTo(b.querySelector(".cf-plane"), { scale: 0, rotate: -45, autoAlpha: 0 }, { scale: 1, rotate: 0, autoAlpha: 1, duration: 0.45, ease: "back.out(2.4)" })
      .to(b.querySelector(".cf-plane"), { y: -3, yoyo: true, repeat: -1, duration: 0.35, ease: "sine.inOut" });

    try {
      await Promise.all([usePost ? post(values) : Promise.resolve(), wait(reduce.current ? 0 : 1100)]);
    } catch {
      charge.kill();
      setStatus("failed");
      await speed(gsap.timeline())
        .to(b.querySelector(".cf-plane"), { autoAlpha: 0, scale: 0, duration: 0.25 })
        .to(b, { width: "auto", clearProps: "width", duration: 0.01 })
        .to(b.querySelector(".cf-submit__label"), { yPercent: 0, autoAlpha: 1, duration: 0.3 });
      shake(b);
      return;
    }

    charge.kill();
    const flight = speed(gsap.timeline());
    flight
      .to(b.querySelector(".cf-plane"), { x: 260, y: -220, rotate: -18, scale: 0.4, autoAlpha: 0, duration: 0.9, ease: "power2.in" })
      .to(b, { scale: 0, autoAlpha: 0, duration: 0.3, ease: "power2.in" }, 0.25)
      .to(q(".cf-step"), { y: -24, autoAlpha: 0, stagger: { each: 0.05, from: "end" }, duration: 0.4, ease: "power2.in" }, 0.1);
    await flight;

    setStatus("sent");
    showSuccess();
  };

  const showSuccess = () => {
    const s = success.current;
    const title = s.querySelector("h3");
    const split = SplitText.create(title, { type: "chars,words", aria: "auto" });
    // Focus once React has dropped `inert` from the panel (next frame at the latest).
    requestAnimationFrame(() => s.querySelector("button")?.focus({ preventScroll: true }));
    const tl = speed(gsap.timeline({ onComplete: () => split.revert() }));
    tl.set(s, { autoAlpha: 1 })
      .fromTo(s.querySelector(".cf-check circle"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.7, ease: "power2.inOut" })
      .fromTo(s.querySelector(".cf-check path"), { drawSVG: "0%" }, { drawSVG: "100%", duration: 0.45, ease: "power3.out" }, "-=0.15")
      .from(s.querySelector(".cf-check"), { scale: 0.6, duration: 0.9, ease: "elastic.out(1, 0.5)" }, 0)
      .from(split.chars, { yPercent: 110, autoAlpha: 0, rotate: 8, stagger: 0.025, duration: 0.6, ease: "back.out(1.8)" }, 0.35)
      .from(s.querySelectorAll(".cf-success__fade"), { y: 14, autoAlpha: 0, stagger: 0.1, duration: 0.5, ease: "power2.out" }, "-=0.35");
  };

  // ── Reset: success folds out, fields drop back in ──
  const reset = async () => {
    await speed(gsap.timeline()).to(success.current, { autoAlpha: 0, y: -16, duration: 0.35, ease: "power2.in" });
    gsap.set(success.current, { y: 0 });
    setValues(EMPTY);
    setErrors({});
    setStatus("idle");
    const b = btn.current;
    gsap.set(b, { clearProps: "width,scale,opacity,visibility" });
    gsap.set(b.querySelector(".cf-plane"), { clearProps: "all", autoAlpha: 0 });
    gsap.set(b.querySelector(".cf-submit__label"), { clearProps: "all" });
    speed(gsap.timeline())
      .fromTo(q(".cf-step"), { y: 24, autoAlpha: 0 }, { y: 0, autoAlpha: 1, stagger: 0.07, duration: 0.5, ease: "power3.out" })
      .fromTo(b, { scale: 0.6, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: 0.5, ease: "back.out(2)" }, "-=0.3");
    root.current.querySelector("#cf-name")?.focus({ preventScroll: true });
  };

  const left = MAX - values.message.length;
  const sent = status === "sent";

  return (
    <form ref={root} className={`cf ${sent ? "is-sent" : ""}`} onSubmit={onSubmit} noValidate aria-label="Contact form">
      <div className="cf__body" aria-hidden={sent} inert={sent ? "" : undefined}>
        <p className="cf-step mono cf__kicker">Send a message</p>

        <div className="cf-step cf-field" data-field="name">
          <input id="cf-name" name="name" autoComplete="name" placeholder=" " value={values.name}
            onChange={update("name")} onFocus={onFocus} onBlur={onBlur}
            aria-invalid={!!errors.name} aria-describedby="cf-name-err" />
          <label htmlFor="cf-name">Your name</label>
          <span className="cf-line"><span className="cf-line__fill" /></span>
          <p id="cf-name-err" className="cf-error" aria-live="polite">{errors.name}</p>
        </div>

        <div className="cf-step cf-field" data-field="email">
          <input id="cf-email" name="email" type="email" autoComplete="email" placeholder=" " value={values.email}
            onChange={update("email")} onFocus={onFocus} onBlur={onBlur}
            aria-invalid={!!errors.email} aria-describedby="cf-email-err" />
          <label htmlFor="cf-email">Email</label>
          <span className="cf-line"><span className="cf-line__fill" /></span>
          <p id="cf-email-err" className="cf-error" aria-live="polite">{errors.email}</p>
        </div>

        <fieldset className="cf-step cf-topics">
          <legend className="mono">I'm reaching out about</legend>
          <div className="cf-topics__row">
            <span ref={pill} className="cf-topics__pill" aria-hidden="true" />
            {TOPICS.map((t) => (
              <label key={t} data-topic={t} className={values.topic === t ? "is-on" : ""}>
                <input type="radio" name="topic" value={t} checked={values.topic === t} onChange={update("topic")} />
                {t}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="cf-step cf-field cf-field--area" data-field="message">
          <textarea id="cf-message" name="message" rows={4} maxLength={MAX} placeholder=" " value={values.message}
            onChange={update("message")} onFocus={onFocus} onBlur={onBlur}
            aria-invalid={!!errors.message} aria-describedby="cf-message-err cf-count" />
          <label htmlFor="cf-message">What are you building?</label>
          <span className="cf-line"><span className="cf-line__fill" /></span>
          <div className="cf-field__foot">
            <p id="cf-message-err" className="cf-error" aria-live="polite">{errors.message}</p>
            <span id="cf-count" className={`cf-count mono ${left < 100 ? "is-low" : ""}`}>{left}</span>
          </div>
        </div>

        <div className="cf-step cf__foot">
          <span ref={magnet} className="cf-magnet">
          <button ref={btn} type="submit" className="btn cf-submit" disabled={status === "sending"}>
            <span className="cf-submit__label">Send message <span aria-hidden="true">→</span></span>
            <svg className="cf-plane" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 11.5 21 3l-6.5 18-3.2-7.3L3 11.5Z" />
              <path d="m11.3 13.7 4-4" />
            </svg>
          </button>
          </span>
          <p className="cf__status" role="status">
            {status === "sending" && "Sending…"}
            {status === "failed" && <>Couldn't send that. Email me at <a href={`mailto:${profile.email}`}>{profile.email}</a>.</>}
          </p>
        </div>
      </div>

      <div ref={success} className="cf-success" aria-hidden={!sent} inert={sent ? undefined : ""}>
        <svg className="cf-check" viewBox="0 0 64 64" aria-hidden="true">
          <circle cx="32" cy="32" r="28" />
          <path d="M20 33.5 28.5 42 45 23" />
        </svg>
        <h3>{via === "mailto" ? "Almost there." : "Message sent."}</h3>
        <p className="cf-success__fade muted">
          {via === "mailto"
            ? "Your mail app should have opened with the message ready. Just hit send there."
            : `Thanks, ${values.name.trim().split(" ")[0] || "friend"}. I'll reply within a day or two.`}
        </p>
        <button type="button" className="btn btn--ghost cf-success__fade" onClick={reset}>Write another</button>
      </div>
    </form>
  );
}
