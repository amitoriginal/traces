import { Component, type ReactNode } from 'react'
import { forgetPlace } from './place'
import { switchToUpdate } from './update'

/**
 * When a screen can't be drawn, React takes the whole page away. The app also remembers for three hours where someone
 * was, so it would open on the same empty page again. This forgets that place and offers a way back. No data is touched.
 */
export class Rescue extends Component<{ children: ReactNode; /** What stands there when only a part of a screen fails. */ instead?: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error) {
    console.error('A screen could not be drawn', error)
    if (!this.props.instead) forgetPlace()
  }

  render() {
    if (!this.state.failed) return this.props.children
    return this.props.instead ?? (
      <main className="app">
        <div className="head"><h1>Traces</h1></div>
        <section className="card">
          <div className="card-head"><h2>This screen could not be shown</h2></div>
          <p>Your data is still on this device. Open Traces again to continue from the start.</p>
          {/* A newer version may be waiting that doesn't have this mistake. */}
          <button className="button main wide" onClick={switchToUpdate}>Open again</button>
        </section>
      </main>
    )
  }
}
