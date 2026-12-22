import { useEffect, useMemo, useRef, useState } from "react"
import { countryAt } from "../atlas"
import type { Position } from "../geo"
import { collection, epochByYear, groupKeys, snapshot } from "../layers"
import type { Discovery, Group, Overlay, Snapshot } from "../layers"

export function useLayers(notify: (message: string) => void) {
  const [visible, setVisible] = useState<Group[]>([])
  const [catalogues, setCatalogues] = useState<Partial<Record<Group, Discovery[]>>>({})
  const [selected, select] = useState<Discovery>()
  const [year, setYear] = useState<number>()
  const [compare, setCompare] = useState(false)
  const [spot, setSpot] = useState<Position>()
  const [past, setPast] = useState<Snapshot>()
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [browse, setBrowse] = useState<Group>()
  const epoch = year !== undefined ? epochByYear.get(year) : undefined
  const historic = year && past?.year === year ? past : undefined
  const pending = useRef(new Set<Group>())

  function switchLayer(key: Group, on: boolean) {
    setVisible((keys) => (on ? (keys.includes(key) ? keys : [...keys, key]) : keys.filter((k) => k !== key)))
    if (!on) {
      if (selected?.group === key) select(undefined)
      return
    }
    if (!catalogues[key] && !pending.current.has(key)) {
      pending.current.add(key)
      collection(key)
        .then((items) => setCatalogues((old) => ({ ...old, [key]: items })))
        .catch(() => {
          setVisible((keys) => keys.filter((v) => v !== key))
          setBrowse((v) => (v === key ? undefined : v))
          notify("No se pudo cargar la capa. Inténtalo otra vez.")
        })
        .finally(() => pending.current.delete(key))
    }
  }

  useEffect(() => {
    if (!year) return
    let disposed = false
    setError(false)
    snapshot(year)
      .then((v) => {
        if (!disposed) setPast(v)
      })
      .catch(() => {
        if (!disposed) setError(true)
      })
    return () => {
      disposed = true
    }
  }, [year, retry])

  const overlay: Overlay = useMemo(() => {
    const keys = visible.filter((k) => k !== "fault")
    const points = keys.flatMap((k) => catalogues[k] ?? [])
    // Interleave layer priorities, so that one dense catalogue never hides
    // all the symbols of the next one at the scale of a continent.
    if (keys.length > 1) {
      points.length = 0
      const max = Math.max(...keys.map((k) => catalogues[k]?.length ?? 0))
      for (let i = 0; i < max; i++) {
        for (const k of keys) {
          const item = catalogues[k]?.[i]
          if (item) points.push(item)
        }
      }
    }
    return {
      points,
      faults: visible.includes("fault") ? (catalogues.fault ?? []) : [],
      selected,
      epoch,
      snapshot: historic,
      compare,
      territory: spot && historic ? countryAt(historic.areas, spot) : undefined,
    }
  }, [visible, catalogues, epoch, historic, compare, selected, spot])

  function showGroup(key?: Group) {
    if (key) switchLayer(key, true)
    setBrowse(key)
  }
  function exitTime() {
    setYear(undefined)
    setSpot(undefined)
    setError(false)
  }
  function reset() {
    exitTime()
    select(undefined)
    setBrowse(undefined)
  }
  return {
    visible,
    catalogues,
    selected,
    select,
    browse,
    showGroup,
    switchLayer,
    epoch,
    compare,
    setCompare,
    setSpot,
    spot,
    overlay,
    setYear,
    error,
    retry: () => setRetry((n) => n + 1),
    exitTime,
    reset,
    clear: () => {
      setVisible([])
      select(undefined)
      setBrowse(undefined)
    },
    loading: groupKeys.some((k) => visible.includes(k) && !catalogues[k]),
  }
}
export type LayerState = ReturnType<typeof useLayers>
