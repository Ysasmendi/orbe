import { locale, t } from "../i18n"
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

const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "long" })
const sample = t(
  "Sevilla, 1519: Salen cinco naves\nRío de Janeiro, 1519\nCebú, 1521",
  "Seville, 1519: Five ships set sail\nRio de Janeiro, 1519\nCebu, 1521",
)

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
          {t("Título", "Title")}
          <input
            value={title}
            maxLength={90}
            placeholder={t("El viaje de…", "The journey of…")}
            onChange={(e) => setTitle(e.currentTarget.value)}
          />
        </label>
        <label>
          {t("Un lugar por línea", "One place per line")}
          <textarea
            rows={7}
            value={text}
            placeholder={sample}
            maxLength={12000}
            onChange={(e) => setText(e.currentTarget.value)}
          />
        </label>
        <p>
          {t(
            "Después del lugar puedes poner una coma y la fecha, y dos puntos y lo que pasó.",
            "After the place you can add a comma and the date, then a colon and what happened.",
          )}
        </p>
      </div>
      <div className="list-found">
        <div className="eyebrow">{t("Tus escenas", "Your scenes")}</div>
        {!rows.length && (
          <p>
            {find
              ? t(
                  "Aquí verás dónde sitúa Orbe cada lugar. La fecha elige el mapa de fronteras más cercano.",
                  "Here you will see where Orbe puts each place. The date chooses the closest map of borders.",
                )
              : t("Cargando la lista de lugares…", "Loading the list of places…")}
          </p>
        )}
        <ol>
          {rows.map(({ line, options }, i) => (
            <li key={i}>
              {options.length ? <Check size={15} /> : <TriangleAlert size={15} className="unknown" />}
              <div>
                <strong>{line.place}</strong>
                {!options.length ? (
                  <small>
                    {t(
                      "No lo encuentro. Prueba con una ciudad cercana o ponlo tú en el mapa después.",
                      "Not found. Try a nearby city, or put it on the map yourself later.",
                    )}
                  </small>
                ) : options.length === 1 ? (
                  <small>{options[0].detail}</small>
                ) : (
                  <select
                    aria-label={t("Qué lugar es ", "Which place is ") + line.place}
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
          {t("Unir las paradas con una ruta", "Join the stops with a route")}
        </label>
        <button
          className="studio-main"
          disabled={!stops.length}
          onClick={() => start(taleFrom(title.trim(), stops, 1.35, joined))}
        >
          {stops.length
            ? t(
                `Crear ${stops.length} ${stops.length === 1 ? "escena" : "escenas"}`,
                `Create ${stops.length} ${stops.length === 1 ? "scene" : "scenes"}`,
              )
            : t("Crear la historia", "Create the story")}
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
    else notify(t("Ese archivo no contiene una historia de Orbe", "That file does not contain an Orbe story"))
  }
  return (
    <Dialog title={t("Crea tu historia", "Create your own story")} onClose={close} className="tale-library">
      <div className="dialog-heading">
        <h2>{t("Crea tu historia", "Create your own story")}</h2>
        <Close label={t("Cerrar", "Close")} onClick={close} />
      </div>
      <div className="tale-shelf">
        <p className="tale-lead">
          {t(
            "Pon paradas, rutas, dibujos y textos sobre el globo, elige la época de cada escena y preséntala a pantalla completa.",
            "Put stops, routes, drawings and words on the globe, choose a period for each scene and present it full screen.",
          )}
        </p>
        <div className="tale-starts">
          <button aria-expanded={listing} onClick={() => list(!listing)}>
            <ListPlus size={21} />
            <strong>{t("Con una lista de lugares", "From a list of places")}</strong>
            <small>
              {t(
                "Escribe los sitios y Orbe monta las escenas.",
                "Write the places and Orbe builds the scenes.",
              )}
            </small>
          </button>
          <button onClick={blank}>
            <SquarePlus size={21} />
            <strong>{t("Desde cero", "From scratch")}</strong>
            <small>{t("Un globo vacío y tus herramientas.", "An empty globe and your tools.")}</small>
          </button>
          <button onClick={() => file.current?.click()}>
            <FileUp size={21} />
            <strong>{t("Abrir un archivo", "Open a file")}</strong>
            <small>
              {t("Una historia guardada o que te han enviado.", "A story you saved or somebody sent you.")}
            </small>
          </button>
          <input
            ref={file}
            type="file"
            hidden
            aria-label={t("Archivo de una historia", "Story file")}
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
            <h3 className="eyebrow">{t("Tus historias", "Your stories")}</h3>
            <ul className="tale-list">
              {kept.map(({ id, tale, changed }) => {
                const name = tale.title || t("Historia sin título", "Untitled story")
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
                          {t("Borrar para siempre", "Delete for good")}
                        </button>
                        <button onClick={() => ask(undefined)}>{t("Conservar", "Keep")}</button>
                      </span>
                    ) : (
                      <>
                        <IconButton
                          label={t("Presentar ", "Present ") + name}
                          tip="none"
                          className="bare"
                          onClick={() => present(id)}
                        >
                          <Play size={16} />
                        </IconButton>
                        <IconButton
                          label={t("Duplicar ", "Duplicate ") + name}
                          tip="none"
                          className="bare"
                          onClick={() => start(tale)}
                        >
                          <Copy size={16} />
                        </IconButton>
                        <IconButton
                          label={t("Borrar ", "Delete ") + name}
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
              {t(
                "Están solo en este navegador. Si borras sus datos, se pierden. Descarga un archivo de las que quieras conservar.",
                "They exist only in this browser. If you clear its data, they are lost. Download a file of any you want to keep.",
              )}
            </p>
          </>
        )}

        <h3 className="eyebrow">{t("Ejemplos para ver y copiar", "Examples to watch and copy")}</h3>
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
          <span>
            {t(
              "También puedes hacer tu versión de un relato de Orbe.",
              "You can also make your own version of an Orbe story.",
            )}
          </span>
          <select
            aria-label={t("Partir de un relato de Orbe", "Start from an Orbe story")}
            value=""
            onChange={(e) => {
              const book = stories.find((s) => s.id === e.currentTarget.value)
              if (book) start(taleOf(book))
            }}
          >
            <option value="" disabled>
              {t("Elige un relato", "Choose a story")}
            </option>
            {stories.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </select>
        </label>
        <p className="tale-note">
          <PenTool size={13} />{" "}
          {t(
            "Las historias de los visitantes son suyas. Orbe no las recibe, no las publica y no las comprueba.",
            "Visitors’ stories are their own. Orbe does not receive, publish or check them.",
          )}
        </p>
      </div>
    </Dialog>
  )
}
