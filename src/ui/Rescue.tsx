import { Component, type ReactNode } from 'react'
import { forgetPlace } from './place'

/**
 * When a screen can't be drawn, React takes the whole page away. The app also remembers for three hours where someone
 * was, so it would open on the same empty page again. This forgets that place and offers a way back. No data is touched.
 */
export class Rescue extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.error('A screen could not be drawn', error)
    forgetPlace()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <main className="app">
        <div className="head"><h1>Traces</h1></div>
        <section className="card">
          <h2>This screen could not be shown</h2>
          <p>Your data is still on this device. Open Traces again to continue from the start.</p>
          <button className="button main wide" onClick={() => location.reload()}>Open again</button>
        </section>
      </main>
    )
  }
}
