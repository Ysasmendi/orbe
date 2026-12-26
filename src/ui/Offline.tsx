import { Check, Download, MapPinned, Share, Smartphone, Trash2, Wifi, WifiOff, X } from "lucide-react"
import { useEffect } from "react"
import type { Position } from "../geo"
import { number, t } from "../i18n"
import { MAX_AREAS, packs } from "../offline/packs"
import {
  dropArea,
  dropPack,
  install,
  keepArea,
  keepPack,
  openUpdate,
  readSizes,
  stopDownload,
  useOffline,
} from "../offline/store"
import { Close, Dialog, IconButton } from "./common"
import "./offline.css"

export type HerePlace = Position & { name: string; range: number }

const megabytes = (bytes: number) => number(Math.max(1, Math.round(bytes / 1e6))) + " MB"
const apple =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)

function Progress({
  done,
  total,
  label,
  preparing,
}: {
  done: number
  total: number
  label: string
  preparing?: boolean
}) {
  if (preparing)
    return <p role="status">{t("Activando el modo sin conexión…", "Preparing offline access…")}</p>
  const share = Math.min(1, done / Math.max(1, total))
  return (
    <div
      className="pack-progress"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(share * 100)}
    >
      <i style={{ transform: `scaleX(${share})` }} />
    </div>
  )
}

export function OfflinePanel({
  close,
  here,
  natural,
  onlineDetail,
  go,
}: {
  close: () => void
  here?: HerePlace
  natural: boolean
  onlineDetail: boolean
  go: (place: Position & { span: number }) => void
}) {
  const state = useOffline()
  const { sizes, jobs, kept, areas, online } = state
  useEffect(() => void readSizes(), [])
  const radius = here ? Math.round(Math.min(300, Math.max(15, here.range * 0.8)) / 5) * 5 : 0
  const near = !!here && here.range < 1200
  const areaJob = jobs.area
  return (
    <Dialog title={t("Orbe sin conexión", "Orbe offline")} onClose={close} className="offline-dialog">
      <div className="dialog-heading">
        <div>
          <h2>{t("Llévate Orbe", "Take Orbe with you")}</h2>
          <p className="offline-status">
            {online ? <Wifi size={15} /> : <WifiOff size={15} />}
            {online
              ? t("Con conexión", "Online")
              : t("Sin conexión. Funciona con lo guardado.", "Offline. Running on what is stored.")}
            {!!state.used && t(` · ${megabytes(state.used)} guardados`, ` · ${megabytes(state.used)} stored`)}
          </p>
        </div>
        <Close onClick={close} />
      </div>
      <div className="offline-body">
        {state.update && (
          <section className="offline-card offline-update">
            <p>{t("Hay una versión nueva de Orbe.", "There is a new version of Orbe.")}</p>
            <button className="offline-action" onClick={openUpdate}>
              {t("Abrir la nueva", "Open it")}
            </button>
          </section>
        )}
        {!state.installed && (
          <section className="offline-card">
            <Smartphone size={21} />
            <div>
              <h3>{t("En la pantalla de inicio", "On the home screen")}</h3>
              {state.canInstall ? (
                <p>
                  {t(
                    "Orbe se abre a pantalla completa, como una aplicación más.",
                    "Orbe opens in full screen, like any other app.",
                  )}
                </p>
              ) : apple ? (
                <p>
                  {t("En Safari, pulsa Compartir", "In Safari, select Share")} <Share size={14} />{" "}
                  {t("y después «Añadir a pantalla de inicio».", "and then “Add to Home Screen”.")}
                </p>
              ) : (
                <p>
                  {t(
                    "Abre el menú del navegador y busca «Instalar» o «Añadir a pantalla de inicio».",
                    "Open the browser menu and look for “Install” or “Add to Home screen”.",
                  )}
                </p>
              )}
            </div>
            {state.canInstall && (
              <button className="offline-action" onClick={() => void install()}>
                {t("Instalar", "Install")}
              </button>
            )}
          </section>
        )}
        {state.supported ? (
          <>
            {packs.map(({ id, title, line }) => {
              const job = jobs[id]
              const stored = kept.includes(id)
              return (
                <section className="offline-card" key={id} aria-label={title}>
                  {stored ? <Check size={21} className="kept" /> : <Download size={21} />}
                  <div>
                    <h3>
                      {title}
                      {sizes && <small>{megabytes(sizes[id])}</small>}
                    </h3>
                    <p>{line}</p>
                    {job && <Progress {...job} label={t(`Descargando: ${title}`, `Downloading: ${title}`)} />}
                  </div>
                  {job ? (
                    <IconButton
                      className="bare"
                      tip="none"
                      label={t(`Detener la descarga de ${title}`, `Stop downloading ${title}`)}
                      onClick={() => stopDownload(id)}
                    >
                      <X />
                    </IconButton>
                  ) : stored ? (
                    <IconButton
                      className="bare"
                      tip="none"
                      label={t(`Borrar ${title}`, `Delete ${title}`)}
                      onClick={() => void dropPack(id)}
                    >
                      <Trash2 />
                    </IconButton>
                  ) : (
                    <button
                      className="offline-action"
                      aria-label={t(`Descargar ${title}`, `Download ${title}`)}
                      disabled={!online}
                      onClick={() => void keepPack(id)}
                    >
                      {t("Descargar", "Download")}
                    </button>
                  )}
                </section>
              )
            })}
            <section className="offline-card" aria-label={t("Guardar una zona", "Keep an area")}>
              <MapPinned size={21} />
              <div>
                <h3>{near ? here.name : t("Una zona con todo su detalle", "An area in full detail")}</h3>
                <p>
                  {!onlineDetail
                    ? t(
                        "Activa «Detalle en línea» en los ajustes del mapa para guardar zonas.",
                        "Turn on “Online detail” in the map settings to keep areas.",
                      )
                    : near
                      ? t(
                          `Relieve, suelo e imágenes de satélite a unos ${radius} km a la redonda.`,
                          `Relief, ground cover and satellite images for about ${radius} km around.`,
                        )
                      : t(
                          "Acércate a un lugar en el globo y vuelve aquí para guardarlo.",
                          "Move closer to a place on the globe and come back here to keep it.",
                        )}
                </p>
                {areaJob && <Progress {...areaJob} label={t("Guardando la zona", "Keeping the area")} />}
              </div>
              {areaJob ? (
                <IconButton
                  className="bare"
                  tip="none"
                  label={t("Detener", "Stop")}
                  onClick={() => stopDownload("area")}
                >
                  <X />
                </IconButton>
              ) : (
                near && (
                  <button
                    className="offline-action"
                    aria-label={t(`Guardar ${here.name}`, `Keep ${here.name}`)}
                    disabled={!online || !onlineDetail || areas.length >= MAX_AREAS}
                    onClick={() => void keepArea(here.name, here, radius, natural)}
                  >
                    {t("Guardar", "Keep")}
                  </button>
                )
              )}
            </section>
            {areas.length > 0 && (
              <ul className="offline-areas">
                {areas.map((area) => (
                  <li key={area.name + area.lat + area.lon}>
                    <button onClick={() => go({ ...area, span: area.radius })}>
                      <strong>{area.name}</strong>
                      <small>{t(`${area.radius} km a la redonda`, `${area.radius} km around`)}</small>
                    </button>
                    <IconButton
                      className="bare"
                      tip="none"
                      label={t(`Borrar ${area.name}`, `Delete ${area.name}`)}
                      onClick={() => void dropArea(area)}
                    >
                      <Trash2 />
                    </IconButton>
                  </li>
                ))}
              </ul>
            )}
            {state.problem && (
              <p className="offline-problem" role="alert">
                {state.problem}
              </p>
            )}
            <p className="offline-note">
              {t(
                "Lo que ya has visitado se guarda por sí solo. Las descargas ocupan espacio en este dispositivo y no salen de él.",
                "Whatever you have visited is kept by itself. Downloads take up space on this device and never leave it.",
              )}
            </p>
          </>
        ) : (
          <p className="offline-note">
            {t(
              "Este navegador no permite guardar Orbe. Prueba en una ventana normal, no privada.",
              "This browser cannot store Orbe. Try a normal window instead of a private one.",
            )}
          </p>
        )}
      </div>
    </Dialog>
  )
}
