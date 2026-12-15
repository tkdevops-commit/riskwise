import { mountTradeSearch } from "./tradeSearch.js";

function loadStylesheet(source) {
  return new Promise((resolve, reject) => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = source;
    link.addEventListener("load", resolve, { once: true });
    link.addEventListener("error", reject, { once: true });
    document.head.append(link);
  });
}

export async function openTradeWorkspace(url, takeIntroGlobe, hideIntro) {
  const request = new URL(url);
  request.searchParams.set("layout", "natural-size");
  const response = await fetch(request);
  if (!response.ok) throw new Error("Could not load the globe workspace");
  const page = new DOMParser().parseFromString(await response.text(), "text/html");
  const stylesheet = page.querySelector("[data-workspace-style]");
  if (!stylesheet) throw new Error("The globe workspace stylesheet is missing");
  await loadStylesheet(new URL(stylesheet.getAttribute("href"), response.url));

  const workspace = document.createElement("div");
  workspace.className = "inline-workspace preparing";
  for (const node of page.querySelectorAll("body > header, body > main")) {
    workspace.append(document.importNode(node, true));
  }
  for (const element of workspace.querySelectorAll("[href], [src]")) {
    const attribute = element.hasAttribute("href") ? "href" : "src";
    element.setAttribute(attribute, new URL(element.getAttribute(attribute), response.url));
  }
  document.body.append(workspace);
  try {
    await mountTradeSearch(workspace, url, {
      takeIntroGlobe() {
        const view = takeIntroGlobe();
        const { height } = view.renderer.domElement.getBoundingClientRect();
        workspace.style.setProperty("--live-globe-height", `${height}px`);
        return view;
      },
    });
  } catch (error) {
    workspace.remove();
    throw error;
  }

  history.pushState(null, "", url);
  document.title = page.title;
  hideIntro();
  workspace.classList.remove("preparing");
  window.addEventListener("resize", () => workspace.style.removeProperty("--live-globe-height"), { once: true });
  window.addEventListener("popstate", () => window.location.reload(), { once: true });
}
