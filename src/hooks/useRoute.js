import { useEffect, useState } from 'react'

const read = (routes) => {
  const name = window.location.hash.slice(1)
  return routes.includes(name) ? name : routes[0]
}

/** Plain #name routing, so the app works on any static host without rewrites. */
export function useRoute(routes) {
  const [route, setRoute] = useState(() => read(routes))
  useEffect(() => {
    const onChange = () => {
      setRoute(read(routes))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [routes])
  return route
}
