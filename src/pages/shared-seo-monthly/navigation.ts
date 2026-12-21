import type { NavigateFunction } from "react-router-dom";

/** Return to the page that opened the shared SEO report. */
export function returnFromSeoShare(
  navigate: NavigateFunction,
  state: LocationState,
) {
  if (state.returnTo) {
    navigate(state.returnTo);
    return;
  }
  if (state.fromApp && window.history.length > 1) {
    navigate(-1);
    return;
  }
  navigate("/");
}

export type LocationState = {
  fromApp?: boolean;
  returnTo?: string;
};
