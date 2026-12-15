const assessment = document.querySelector("#assessment");
const status = document.querySelector("#save-status");
const storageKey = "intuitive-trade-risk-assessment";

try {
  const saved = JSON.parse(localStorage.getItem(storageKey));
  if (saved) {
    for (const field of ["subject", "decision", "rationale"]) {
      if (typeof saved[field] === "string") assessment.elements.namedItem(field).value = saved[field];
    }
    status.textContent = "Saved assessment loaded.";
  }
} catch {
  status.textContent = "The saved assessment could not be loaded.";
}

assessment.addEventListener("input", () => {
  status.textContent = "";
});

assessment.addEventListener("submit", event => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(assessment));
  data.subject = data.subject.trim();
  data.rationale = data.rationale.trim();
  if (!data.subject || !data.rationale) {
    status.textContent = "Enter a subject and your rationale.";
    return;
  }
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
    status.textContent = "Assessment saved in this browser.";
  } catch {
    status.textContent = "Could not save the assessment in this browser.";
  }
});
