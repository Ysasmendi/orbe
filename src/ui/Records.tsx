import { useEffect, useRef, useState } from "react"
import {
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Clock3,
  ExternalLink,
  History,
  MapPin,
  PencilLine,
  Plane,
} from "lucide-react"
import { t } from "../i18n"
import { yearLabel } from "../epochs"
import { closestEpoch } from "../layers"
import type { Border } from "../atlas"
import { fetchBook } from "../records"
import type { RecordEntry, Stop } from "../records"

export function useRecord(pair: string) {
  const [book, setBook] = useState<Record<string, RecordEntry>>()
  const [failed, setFailed] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => {
    let mounted = true
    fetchBook("chronicles")
      .then((data) => {
        if (mounted) setBook(data)
      })
      .catch(() => {
        if (mounted) setFailed(true)
      })
    return () => {
      mounted = false
    }
  }, [revision])
  return {
    record: book?.[pair],
    failed,
    retry: () => {
      setFailed(false)
      setRevision((n) => n + 1)
    },
  }
}

export type BorderActions = {
  event?: number
  fly: (stop?: Stop) => void
  film?: () => void
  trace?: () => void
  time: (year: number) => void
}
export function Records({ border, time, fly, film, trace, event }: { border: Border } & BorderActions) {
  const { record, failed, retry } = useRecord(border.pair)
  const target = useRef<HTMLLIElement>(null)
  useEffect(() => {
    if (!event || !record) return
    const frame = requestAnimationFrame(() => target.current?.scrollIntoView({ block: "start" }))
    return () => cancelAnimationFrame(frame)
  }, [record, event])
  return (
    <>
      <button className="takeoff" onClick={() => fly()}>
        <Plane size={16} />
        Recorrer frontera
        <ChevronRight size={17} />
      </button>
      {film && (
        <button className="trace-start" onClick={film}>
          <Clapperboard size={16} /> {t("Ver el documental", "Watch the documentary")}
        </button>
      )}
      {trace && (
        <button className="trace-start" onClick={trace}>
          <PencilLine size={16} />
          Trázala tú
          <ChevronRight size={17} />
        </button>
      )}
      <details className="chronicle" key={border.pair + (event ?? "")} open={event ? true : undefined}>
        <summary>
          <History size={17} />
          Historia de la frontera{record && <b>{record.events.length}</b>}
          <ChevronDown size={16} />
        </summary>
        {record ? (
          <ol>
            {record.events.map(([when, entry]) => {
              const epoch = closestEpoch(parseInt(when, 10))
              const document = record.documents?.[when]
              const place = record.places?.[when]
              const selected = parseInt(when, 10) === event
              return (
                <li key={when} ref={selected ? target : null} aria-current={selected ? "true" : undefined}>
                  <div className="event-date">
                    <strong>{when}</strong>
                    {epoch && (
                      <button
                        title={"Ver mapa de " + yearLabel(epoch.year)}
                        aria-label={"Ver mapa de " + yearLabel(epoch.year) + " para " + when}
                        onClick={() => time(epoch.year)}
                      >
                        <Clock3 size={12} />
                        {yearLabel(epoch.year)}
                        <ChevronRight size={12} />
                      </button>
                    )}
                  </div>
                  <p>{entry}</p>
                  {place && (
                    <button
                      className="stop-jump"
                      aria-label={"Volar a " + place.name}
                      onClick={() => fly(place)}
                    >
                      <MapPin size={13} />
                      {place.name}
                      <ChevronRight size={12} />
                    </button>
                  )}
                  {document && (
                    <a
                      target="_blank"
                      rel="noopener noreferrer"
                      className="layer-link event-doc"
                      href={document[1]}
                    >
                      {document[0]}
                      <ExternalLink size={12} />
                    </a>
                  )}
                </li>
              )
            })}
          </ol>
        ) : failed ? (
          <button className="layer-link" onClick={retry}>
            Reintentar carga del archivo
          </button>
        ) : (
          <p>Cargando la cronología…</p>
        )}
        {record?.reference && (
          <a target="_blank" rel="noopener noreferrer" className="layer-link" href={record.reference}>
            Lectura complementaria
            <ExternalLink size={13} />
          </a>
        )}
      </details>
    </>
  )
}
