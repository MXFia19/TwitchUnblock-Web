import { useEffect, useState } from 'react'

export type Async<T> =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; data: T }

/** Carga una promesa al montar e ignora la respuesta si el componente ya se fue.
 *  `load` debe ser estable (una función de módulo o useCallback), o se recarga
 *  en cada render. Con `null` espera (sigue en «loading»). */
export function useAsync<T>(load: (() => Promise<T>) | null): Async<T> {
  const [state, setState] = useState<Async<T>>({ status: 'loading' })
  useEffect(() => {
    if (!load) return
    let isCurrent = true
    load()
      .then((data) => isCurrent && setState({ status: 'ready', data }))
      .catch(() => isCurrent && setState({ status: 'error' }))
    return () => { isCurrent = false }
  }, [load])
  return state
}
