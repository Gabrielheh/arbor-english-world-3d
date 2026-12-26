import './threejs-override.js'
import { Game } from './Game/Game.js'
import consoleLog from './data/consoleLog.js'

if(import.meta.env.VITE_LOG)
    console.log(...consoleLog)

// State is kept even while the 3D world is still loading its models.
window.__arborWorldState = window.__arborWorldState || {
    destination: 'landing',
    lessonMode: false,
}

window.addEventListener('message', (event) =>
{
    if(event.source !== window.parent || event.origin !== window.location.origin)
        return

    const data = event.data
    if(!data || data.source !== 'arbor-app')
        return

    if(data.type === 'set-destination' && typeof data.stationId === 'string')
        window.__arborWorldState.destination = data.stationId

    if(data.type === 'lesson-state')
        window.__arborWorldState.lessonMode = Boolean(data.active)

    if(window.game?.learningStations)
        window.game.learningStations.handleBridgeMessage(data)
})

// The parent React app uses this reference only for safe same-origin integration.
window.game = new Game()
