import { useMemo, useRef, useState } from "react"
import {
  BookOpen,
  Check,
  ChevronRight,
  Copy,
  FileUp,
  ListPlus,
  PenTool,
  Play,
  SquarePlus,
  Trash2,
  TriangleAlert,
} from "lucide-react"
import { stories } from "../stories"
import { Close, Dialog, IconButton } from "../ui/common"
import { examples, taleOf } from "./examples"
import { biggestFile, readFile } from "./format"
import type { Tale } from "./format"
import { readLines, taleFrom } from "./places"
import type { Finder, Found } from "./places"
import { all, forget } from "./shelf"

const day = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long" })
const sample = "Sevilla, 1519: Salen cinco naves\nRío de Janeiro, 1519\nCebú, 1521"

function ListStart({ find, start }: { find?: Finder; start: (tale: Tale) => void }) {
  const [title, setTitle] = useState("")
  const [text, setText] = useState("")
  const [joined, setJoined] = useState(true)
  const [picked, pick] = useState<Record<string, number>>({})
  const rows = useMemo(
    () => (find ? readLines(text).map((line) => ({ line, options: find(line.place, 5) })) : []),
    [text, find],
  )
  const stops = rows.flatMap(({ line, options }) => {
    const found: Found | undefined = options[picked[line.place] ?? 0]
    return found ? [{ ...line, found }] : []
  })
  return (
    <div className="list-start">
      <div className="list-write">
        <label>
          Título
          <input
            value={title}
            maxLength={90}
            placeholder="El viaje de…"
            onChange={(e) => setTitle(e.currentTarget.value)}
          />
        </label>
        <label>
          Un lugar por línea
          <textarea
            rows={7}
            value={text}
            placeholder={sample}
            maxLength={12000}
            onChange={(e) => setText(e.currentTarget.value)}
          />
        </label>
        <p>Después del lugar puedes poner una coma y la fecha, y dos puntos y lo que pasó.</p>
      </div>
      <div className="list-found">
        <div className="eyebrow">Tus escenas</div>
        {!rows.length && (
          <p>
            {find
              ? "Aquí verás dónde sitúa Orbe cada lugar. La fecha elige el mapa de fronteras más cercano."
              : "Cargando la lista de lugares…"}
          </p>
        )}
        <ol>
          {rows.map(({ line, options }, i) => (
            <li key={i}>
              {options.length ? <Check size={15} /> : <TriangleAlert size={15} className="unknown" />}
              <div>
                <strong>{line.place}</strong>
                {!options.length ? (
                  <small>No lo encuentro. Prueba con una ciudad cercana o ponlo tú en el mapa después.</small>
                ) : options.length === 1 ? (
                  <small>{options[0].detail}</small>
                ) : (
                  <select
                    aria-label={"Qué lugar es " + line.place}
                    value={picked[line.place] ?? 0}
                    onChange={(e) => pick({ ...picked, [line.place]: Number(e.currentTarget.value) })}
                  >
                    {options.map((o, j) => (
                      <option key={j} value={j}>
                        {o.name} · {o.detail}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {line.date && <span>{line.date}</span>}
            </li>
          ))}
        </ol>
        <label className="list-join">
          <input type="checkbox" checked={joined} onChange={(e) => setJoined(e.currentTarget.checked)} />
          Unir las paradas con una ruta
        </label>
        <button
          className="studio-main"
          disabled={!stops.length}
          onClick={() => start(taleFrom(title.trim(), stops, 1.35, joined))}
        >
          {stops.length
            ? `Crear ${stops.length} ${stops.length === 1 ? "escena" : "escenas"}`
            : "Crear la historia"}
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}

export function Library({
  find,
  close,
  blank,
  start,
  edit,
  present,
  example,
  shared,
  notify,
}: {
  find?: Finder
  close: () => void
  blank: () => void
  /** Keep this story as a new one of the visitor's and open it. */
  start: (tale: Tale) => void
  edit: (id: string) => void
  present: (id: string) => void
  example: (id: string) => void
  /** Look at a story that came in a file. */
  shared: (tale: Tale) => void
  notify: (text: string) => void
}) {
  const [listing, list] = useState(false)
  const [kept, setKept] = useState(all)
  const [doubt, ask] = useState<string>()
  const file = useRef<HTMLInputElement>(null)
  async function read(chosen?: File) {
    if (!chosen) return
    const tale = chosen.size > biggestFile ? undefined : readFile(await chosen.text())
    if (tale) shared(tale)
    else notify("Ese archivo no contiene una historia de Orbe")
  }
  return (
    <Dialog title="Crea tu historia" onClose={close} className="tale-library">
      <div className="dialog-heading">
        <h2>Crea tu historia</h2>
        <Close label="Cerrar" onClick={close} />
      </div>
      <div className="tale-shelf">
        <p className="tale-lead">
          Pon paradas, rutas, dibujos y textos sobre el globo, elige la época de cada escena y preséntala a
          pantalla completa.
        </p>
        <div className="tale-starts">
          <button aria-expanded={listing} onClick={() => list(!listing)}>
            <ListPlus size={21} />
            <strong>Con una lista de lugares</strong>
            <small>Escribe los sitios y Orbe monta las escenas.</small>
          </button>
          <button onClick={blank}>
            <SquarePlus size={21} />
            <strong>Desde cero</strong>
            <small>Un globo vacío y tus herramientas.</small>
          </button>
          <button onClick={() => file.current?.click()}>
            <FileUp size={21} />
            <strong>Abrir un archivo</strong>
            <small>Una historia guardada o que te han enviado.</small>
          </button>
          <input
            ref={file}
            type="file"
            hidden
            aria-label="Archivo de una historia"
            accept=".json,application/json"
            onChange={(e) => {
              void read(e.currentTarget.files?.[0])
              e.currentTarget.value = ""
            }}
          />
        </div>
        {listing && <ListStart find={find} start={start} />}

        {kept.length > 0 && (
          <>
            <h3 className="eyebrow">Tus historias</h3>
            <ul className="tale-list">
              {kept.map(({ id, tale, changed }) => {
                const name = tale.title || "Historia sin título"
                return (
                  <li key={id}>
                    <button className="tale-open" onClick={() => edit(id)}>
                      <strong>{name}</strong>
                      <small>
                        {tale.scenes.length} {tale.scenes.length === 1 ? "escena" : "escenas"}
                        {changed > 0 && " · " + day.format(changed)}
                      </small>
                    </button>
                    {doubt === id ? (
                      <span className="tale-doubt">
                        <button
                          onClick={() => {
                            forget(id)
                            setKept(all())
                          }}
                        >
                          Borrar para siempre
                        </button>
                        <button onClick={() => ask(undefined)}>Conservar</button>
                      </span>
                    ) : (
                      <>
                        <IconButton
                          label={"Presentar " + name}
                          tip="none"
                          className="bare"
                          onClick={() => present(id)}
                        >
                          <Play size={16} />
                        </IconButton>
                        <IconButton
                          label={"Duplicar " + name}
                          tip="none"
                          className="bare"
                          onClick={() => start(tale)}
                        >
                          <Copy size={16} />
                        </IconButton>
                        <IconButton
                          label={"Borrar " + name}
                          tip="none"
                          className="bare"
                          onClick={() => ask(id)}
                        >
                          <Trash2 size={16} />
                        </IconButton>
                      </>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="tale-note">
              Están solo en este navegador. Si borras sus datos, se pierden. Descarga un archivo de las que
              quieras conservar.
            </p>
          </>
        )}

        <h3 className="eyebrow">Ejemplos para ver y copiar</h3>
        <div className="tale-examples">
          {examples.map(({ id, use, title }) => (
            <button key={id} onClick={() => example(id)}>
              <img src={"./studio/" + id + ".webp"} alt="" decoding="async" />
              <span>
                <small>{use}</small>
                <strong>{title}</strong>
              </span>
            </button>
          ))}
        </div>
        <label className="tale-base">
          <BookOpen size={17} />
          <span>También puedes hacer tu versión de un relato de Orbe.</span>
          <select
            aria-label="Partir de un relato de Orbe"
            value=""
            onChange={(e) => {
              const book = stories.find((s) => s.id === e.currentTarget.value)
              if (book) start(taleOf(book))
            }}
          >
            <option value="" disabled>
              Elige un relato
            </option>
            {stories.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <p className="tale-note">
          <PenTool size={13} /> Las historias de los visitantes son suyas. Orbe no las recibe, no las publica
          y no las comprueba.
        </p>
      </div>
    </Dialog>
  )
}
