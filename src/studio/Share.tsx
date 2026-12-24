import { useEffect, useState } from "react"
import { FileDown, Link2, Send } from "lucide-react"
import { Close, Dialog } from "../ui/common"
import { fileName, writeFile, writeLink } from "./format"
import type { Tale } from "./format"

const count = new Intl.NumberFormat("es-ES")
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
      const page = import.meta.env.DEV ? hash : hash.replace("#historia/", "./historia.html#")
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
    notify("Archivo descargado")
  }
  return (
    <Dialog title="Compartir la historia" onClose={close} className="tale-share">
      <div className="dialog-heading">
        <h2>Compartir la historia</h2>
        <Close label="Cerrar" onClick={close} />
      </div>
      <div className="share-body">
        <section>
          <h3>Con un enlace</h3>
          <p>
            La historia entera viaja dentro del enlace. Quien lo tenga puede verla y hacer su copia. Si luego
            la cambias, tendrás que enviar un enlace nuevo.
          </p>
          <input
            readOnly
            aria-label="Enlace de la historia"
            value={address}
            onFocus={(e) => e.currentTarget.select()}
          />
          <div className="show-actions">
            <button
              className="studio-main"
              disabled={!address}
              onClick={() => void copyText(address, "Enlace de la historia copiado")}
            >
              <Link2 size={16} /> Copiar el enlace
            </button>
            {typeof navigator.share === "function" && (
              <button
                className="studio-second"
                disabled={!address}
                onClick={() =>
                  void navigator.share({ title: tale.title || "Una historia", url: address }).catch(() => {})
                }
              >
                <Send size={15} /> Enviar
              </button>
            )}
          </div>
          {address.length > long && (
            <p className="share-long" role="note">
              Este enlace es largo, de {count.format(address.length)} caracteres. Alguna aplicación podría
              cortarlo. Pruébalo antes o envía el archivo.
            </p>
          )}
        </section>
        <section>
          <h3>Con un archivo</h3>
          <p>Sirve también como copia de seguridad. Se abre desde «Crear», en «Abrir un archivo».</p>
          <button className="studio-second" onClick={download}>
            <FileDown size={16} /> Descargar el archivo
          </button>
        </section>
        <p className="tale-note">
          Orbe no guarda ni revisa lo que envías. Quien la abra verá el aviso «Historia de un visitante, sin
          comprobar por Orbe».
        </p>
      </div>
    </Dialog>
  )
}
