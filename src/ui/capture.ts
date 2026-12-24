/** Record what the visitor hears into a file, on the device. */
export function capture({ stream, close }: { stream: MediaStream; close: () => void }) {
  const chunks: Blob[] = []
  let recorder: MediaRecorder
  try {
    const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/ogg"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    )
    recorder = new MediaRecorder(stream, { mimeType: type, audioBitsPerSecond: 160000 })
  } catch (error) {
    close()
    throw error
  }
  recorder.ondataavailable = (e) => chunks.push(e.data)
  recorder.start(4000)
  return {
    finish: (name: string) =>
      new Promise<void>((resolve) => {
        recorder.onstop = () => {
          close()
          const type = recorder.mimeType.split(";")[0]
          const link = document.createElement("a")
          link.href = URL.createObjectURL(new Blob(chunks, { type }))
          link.download = name + (type === "audio/mp4" ? ".m4a" : type === "audio/ogg" ? ".ogg" : ".webm")
          link.click()
          setTimeout(() => URL.revokeObjectURL(link.href), 60000)
          resolve()
        }
        recorder.stop()
      }),
  }
}
