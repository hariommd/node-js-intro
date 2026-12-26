// Keep ARIA invalid state, error references, and polite live announcements
// synced with CSS :user-invalid (plus a fallback where :user-invalid is absent).

const linkError = (el: HTMLElement, shown: boolean) => {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute("aria-describedby") || "")
    .split(/\s+/)
    .filter((id) => id && id !== errorId);
  if (shown) ids.push(errorId);
  if (ids.length > 0) {
    el.setAttribute("aria-describedby", ids.join(" "));
  } else {
    el.removeAttribute("aria-describedby");
  }
};

export const initFormAriaSync = (): (() => void) => {
  if (typeof document === "undefined") {
    return () => {};
  }

  const supportsUserInvalid =
    typeof CSS !== "undefined" && CSS.supports("selector(:user-invalid)");
  const dirtyState = new WeakMap<
    Element,
    { hasInteracted: boolean; hasBlurred: boolean }
  >();
  const flagged = new WeakSet<Element>();
  const announced = new WeakSet<Element>();

  const announcer = document.createElement("div");
  announcer.setAttribute("aria-live", "polite");
  announcer.className = "visually-hidden";
  document.body.append(announcer);

  let announceTimer: number | undefined;
  let announcedField: Element | null = null;

  const spokenText = (node: Node): string => {
    const copy = node.cloneNode(true) as HTMLElement;
    copy.querySelectorAll?.('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll?.('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute("aria-label")}: `);
    });
    return (copy.textContent || "").replace(/\s+/g, " ").trim();
  };

  const announceError = (el: HTMLInputElement) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const errorNode = document.getElementById(errorId);
    if (!errorNode) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : "";
    window.clearTimeout(announceTimer);
    announcer.textContent = "";
    announcedField = el;
    announceTimer = window.setTimeout(() => {
      announcer.textContent = label + spokenText(errorNode);
    }, 500);
  };

  const isField = (target: EventTarget | null): target is HTMLInputElement =>
    target instanceof HTMLElement &&
    target.matches("input, select, textarea");

  const syncAria = (el: HTMLInputElement, announce = false) => {
    let invalid = false;

    if (supportsUserInvalid) {
      invalid = el.matches(":user-invalid");
    } else {
      const state = dirtyState.get(el);
      if (state && (state.hasBlurred || state.hasInteracted)) {
        invalid = !el.validity.valid;
        el.classList.toggle("user-invalid-fallback", invalid);
        el.classList.toggle("user-valid-fallback", !invalid);
      }
    }

    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute("aria-invalid", "true");
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute("aria-invalid") !== "true") {
      el.setAttribute("aria-invalid", "false");
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        window.clearTimeout(announceTimer);
        announcer.textContent = "";
      }
    }
  };

  const onBlur = (e: Event) => {
    if (!isField(e.target)) return;
    if (!supportsUserInvalid) {
      const prev = dirtyState.get(e.target) || {
        hasInteracted: false,
        hasBlurred: false,
      };
      dirtyState.set(e.target, { ...prev, hasBlurred: true });
    }
    syncAria(e.target, true);
  };

  const onInput = (e: Event) => {
    if (!isField(e.target)) return;
    if (!supportsUserInvalid) {
      const prev = dirtyState.get(e.target) || {
        hasInteracted: false,
        hasBlurred: false,
      };
      dirtyState.set(e.target, { ...prev, hasInteracted: true });
    }
    if (e.target.hasAttribute("aria-invalid")) {
      syncAria(e.target);
    }
  };

  const onChange = (e: Event) => {
    if (!isField(e.target)) return;
    if (!supportsUserInvalid) {
      const prev = dirtyState.get(e.target) || {
        hasInteracted: false,
        hasBlurred: false,
      };
      dirtyState.set(e.target, { ...prev, hasInteracted: true });
    }
    syncAria(e.target, true);
  };

  const onInvalid = (e: Event) => {
    if (!isField(e.target)) return;
    if (!supportsUserInvalid) {
      dirtyState.set(e.target, { hasInteracted: true, hasBlurred: true });
    }
    announced.add(e.target);
    syncAria(e.target);
  };

  const onReset = (e: Event) => {
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    window.setTimeout(() => {
      for (const el of Array.from(form.elements)) {
        if (isField(el)) {
          dirtyState.delete(el);
          el.classList.remove("user-invalid-fallback", "user-valid-fallback");
          syncAria(el);
        }
      }
    });
  };

  document.addEventListener("blur", onBlur, true);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange, true);
  document.addEventListener("invalid", onInvalid, true);
  document.addEventListener("reset", onReset, true);

  return () => {
    window.clearTimeout(announceTimer);
    document.removeEventListener("blur", onBlur, true);
    document.removeEventListener("input", onInput);
    document.removeEventListener("change", onChange, true);
    document.removeEventListener("invalid", onInvalid, true);
    document.removeEventListener("reset", onReset, true);
    announcer.remove();
  };
};
