import { useEffect, useState } from "react";

const routes = [
  "landing",
  "register",
  "login",
  "dashboard",
  "example",
  "directions",
  "example-directions",
  "goals",
  "example-goals",
];

export function getRoute() {
  const route = window.location.hash.slice(1);
  return routes.includes(route) ? route : "landing";
}

export function useHashRoute() {
  const [route, setRoute] = useState(getRoute);

  useEffect(() => {
    function update() {
      setRoute(getRoute());
      window.scrollTo(0, 0);
    }
    window.addEventListener("hashchange", update);
    return () => window.removeEventListener("hashchange", update);
  }, []);

  function navigate(nextRoute) {
    setRoute(nextRoute);
    window.location.hash = nextRoute;
  }

  return { route, navigate };
}
