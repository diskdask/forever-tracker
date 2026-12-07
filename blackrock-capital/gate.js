(() => {
  const PASSPHRASE = "thisisnotascam";
  const STORAGE_KEY = "blackrock-capital-unlocked";
  const gate = document.getElementById("access-gate");
  const brief = document.getElementById("brief");
  const form = document.getElementById("gate-form");
  const input = document.getElementById("passphrase");
  const error = document.getElementById("gate-error");
  const normalize = (value) => value.trim().toLocaleLowerCase();

  function unlock() {
    gate.hidden = true;
    brief.hidden = false;
  }

  try {
    if (sessionStorage.getItem(STORAGE_KEY) === "1") unlock();
  } catch {
    // The form still works if browser storage is unavailable.
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (normalize(input.value) === normalize(PASSPHRASE)) {
      try {
        sessionStorage.setItem(STORAGE_KEY, "1");
      } catch {
        // Keep the page usable when browser storage is unavailable.
      }
      error.hidden = true;
      unlock();
      window.scrollTo(0, 0);
      return;
    }

    error.hidden = false;
    input.value = "";
    input.focus();
  });
})();
