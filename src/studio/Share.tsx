import { locale, t } from "../i18n"
import { useEffect, useState } from "react"
import { FileDown, Link2, Send } from "lucide-react"
import { Close, Dialog } from "../ui/common"
import { fileName, writeFile, writeLink } from "./format"
import type { Tale } from "./format"

const count = new Intl.NumberFormat(locale)
/** Beyond this many characters, warn before sending the link. */
const long = 4000

export function Share({
  tale,
  close,
  copyText,
  notify,
}: {
  tale: Tale
  close: () => void
  copyText: (text: string, message: string) => Promise<void>
  notify: (text: string) => void
}) {
  const [address, setAddress] = useState("")
  useEffect(() => {
    let current = true
    void writeLink(tale).then((hash) => {
      if (!current) return
      // The page only exists in a build. It adds a preview to the link.
      const page = import.meta.env.DEV
        ? hash
        : hash.replace("#historia/", t("./historia.html#", "./historia-en.html#"))
      setAddress(new URL(page, location.href.split("#")[0]).href)
    })
    return () => {
      current = false
    }
  }, [tale])
  function download() {
    const link = document.createElement("a")
    link.href = URL.createObjectURL(new Blob([writeFile(tale)], { type: "application/json" }))
    link.download = fileName(tale)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
    notify(t("Archivo descargado", "File downloaded"))
  }
  return (
    <Dialog title={t("Compartir la historia", "Share the story")} onClose={close} className="tale-share">
      <div className="dialog-heading">
        <h2>{t("Compartir la historia", "Share the story")}</h2>
        <Close label={t("Cerrar", "Close")} onClick={close} />
      </div>
      <div className="share-body">
        <section>
          <h3>{t("Con un enlace", "With a link")}</h3>
          <p>
            {t(
              "La historia entera viaja dentro del enlace. Quien lo tenga puede verla y hacer su copia. Si luego la cambias, tendrás que enviar un enlace nuevo.",
              "The whole story travels inside the link. Anyone who has it can watch the story and make a copy. If you change it later, you will have to send a new link.",
            )}
          </p>
          <input
            readOnly
            aria-label={t("Enlace de la historia", "Link to the story")}
            value={address}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="show-actions">
            <button
              className="studio-main"
              disabled={!address}
              onClick={() =>
                void copyText(address, t("Enlace de la historia copiado", "Link to the story copied"))
              }
            >
              <Link2 size={16} /> {t("Copiar el enlace", "Copy the link")}
            </button>
            {typeof navigator.share === "function" && (
              <button
                className="studio-second"
                disabled={!address}
                onClick={() =>
                  void navigator
                    .share({ title: tale.title || t("Una historia", "A story"), url: address })
                    .catch(() => {})
                }
              >
                <Send size={15} /> {t("Enviar", "Send")}
              </button>
            )}
          </div>
          {address.length > long && (
            <p className="share-long" role="note">
              {t("Este enlace es largo, de", "This is a long link, with")} {count.format(address.length)}{" "}
              {t(
                "caracteres. Alguna aplicación podría cortarlo. Pruébalo antes o envía el archivo.",
                "characters. Some apps may cut it short. Try it first or send the file.",
              )}
            </p>
          )}
        </section>
        <section>
          <h3>{t("Con un archivo", "With a file")}</h3>
          <p>
            {t(
              "Sirve también como copia de seguridad. Se abre desde «Crea tu historia», en «Abrir un archivo».",
              "It also works as a backup. Open it from “Create your own story”, with “Open a file”.",
            )}
          </p>
          <button className="studio-second" onClick={download}>
            <FileDown size={16} /> {t("Descargar el archivo", "Download the file")}
          </button>
        </section>
        <p className="tale-note">
          {t(
            "Orbe no guarda ni revisa lo que envías. Quien la abra verá el aviso «Historia de un visitante, sin comprobar por Orbe».",
            "Orbe neither stores nor reviews what you send. Whoever opens it will see the notice “A visitor’s story, not checked by Orbe”.",
          )}
        </p>
      </div>
    </Dialog>
  )
}
