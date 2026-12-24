import { Suspense, lazy } from "react"
import type { ComponentType } from "react"

/** A part of the interface that downloads when it is first opened, so that
 * the globe does not wait for it. */
export function later<P extends object>(load: () => Promise<ComponentType<P>>) {
  const Part = lazy(() => load().then((part) => ({ default: part }))) as unknown as ComponentType<P>
  return function Later(props: P) {
    return (
      <Suspense fallback={null}>
        <Part {...props} />
      </Suspense>
    )
  }
}
