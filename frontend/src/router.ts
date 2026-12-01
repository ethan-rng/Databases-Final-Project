import { useEffect, useState } from "react";

/** Tiny hash router: #/page or #/page/<id> (the id opens that page's detail drawer). */
export type Page = "overview" | "presentations" | "teams" | "judges" | "sponsors" | "organizers" | "reports";
const PAGES: Page[] = ["overview", "presentations", "teams", "judges", "sponsors", "organizers", "reports"];

export type Route = { page: Page; id: number | null };

export function parseHash(hash: string): Route {
  const [, page, id] = hash.replace(/^#/, "").split("/");
  return {
    page: PAGES.includes(page as Page) ? (page as Page) : "overview",
    id: id && /^\d+$/.test(id) ? Number(id) : null,
  };
}

export function navigate(page: Page, id?: number | null) {
  window.location.hash = id ? `/${page}/${id}` : `/${page}`;
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onChange = () => setRoute(parseHash(window.location.hash));
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return route;
}
