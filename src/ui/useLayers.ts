import { useEffect, useMemo, useRef, useState } from "react"
import { t } from "../i18n"
import type { Scene } from "../stories/model"
import { countryAt } from "../atlas"
import type { Position } from "../geo"
import { collection, groupKeys, peek, snapshot } from "../layers"
import type { Discovery, Epoch, Group, Overlay, Snapshot } from "../layers"

export function useLayers(notify: (message: string) => void) {
  const [visible, setVisible] = useState<Group[]>([])
  const [catalogues, setCatalogues] = useState<Partial<Record<Group, Discovery[]>>>({})
  const [selected, select] = useState<Discovery>()
  const [scene, setScene] = useState<Scene>()
  const [epoch, setEpoch] = useState<Epoch>()
  const [compare, setCompare] = useState(false)
  const [spot, setSpot] = useState<Position>()
  const [past, setPast] = useState<Snapshot>()
  const [error, setError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [browse, setBrowse] = useState<Group>()
  // A map that is already here shows at once, without an empty globe between.
  const historic = !epoch?.year
    ? undefined
    : past?.year === epoch.year && past.regional === epoch.regional
      ? past
      : peek(epoch)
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
          notify(
            t(
              "No se pudo cargar la capa. Inténtalo otra vez.",
              "The layer could not be loaded. Please try again.",
            ),
          )
        })
        .finally(() => pending.current.delete(key))
    }
  }

  useEffect(() => {
    if (!epoch?.year) return
    const request = new AbortController()
    setError(false)
    snapshot(epoch, request.signal)
      .then((v) => {
        if (!request.signal.aborted) setPast(v)
      })
      .catch(() => {
        if (!request.signal.aborted) setError(true)
      })
    return () => request.abort()
  }, [epoch, retry])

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
      scene,
      epoch,
      snapshot: historic,
      compare,
      territory: spot && historic ? countryAt(historic.areas, spot) : undefined,
    }
  }, [visible, catalogues, scene, epoch, historic, compare, selected, spot])

  function showGroup(key?: Group) {
    if (key) switchLayer(key, true)
    setBrowse(key)
  }
  function exitTime() {
    setScene(undefined)
    setEpoch(undefined)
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
    scene,
    setScene,
    epoch,
    compare,
    setCompare,
    setSpot,
    spot,
    overlay,
    setEpoch,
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
