import * as THREE from 'three/webgpu'
import { Game } from './Game.js'
import { InteractivePoints } from './InteractivePoints.js'

const STATIONS = [
    { id: 'landing', respawn: 'landing', label: 'TESTE INICIAL' },
    { id: 'projects', respawn: 'projects', label: 'MÓDULOS DE INGLÊS' },
    { id: 'lab', respawn: 'lab', label: 'LISTENING' },
    { id: 'career', respawn: 'career', label: 'PRONÚNCIA' },
    { id: 'circuit', respawn: 'circuit', label: 'DIGITAÇÃO' },
    { id: 'bridge', respawn: 'bridge', label: 'ESCRITA' },
    { id: 'cookie', respawn: 'cookie', label: 'VOCABULÁRIO' },
    { id: 'altar', respawn: 'altar', label: 'REVISÃO GERAL' },
    { id: 'achievements', respawn: 'achievements', label: 'PROGRESSO' },
    { id: 'bowling', respawn: 'bowling', label: 'COMPREENSÃO' },
    { id: 'timeMachine', respawn: 'timeMachine', label: 'DESAFIO RÁPIDO' },
    { id: 'social', respawn: 'social', label: 'ENGLISH CLUB' },
]

export class LearningStations
{
    constructor()
    {
        this.game = Game.getInstance()
        this.destinationId = window.__arborWorldState?.destination || 'landing'
        this.lessonMode = Boolean(window.__arborWorldState?.lessonMode)
        this.stations = new Map(STATIONS.map((station) => [station.id, station]))

        // Keep the 3D scenery, but replace unrelated portfolio interactions with study stations.
        for(const item of this.game.interactivePoints.items)
            item.recoveryState = InteractivePoints.STATE_HIDDEN

        this.createStations()
        this.createDirectionArrow()
        this.setDestination(this.destinationId)
        this.game.audio.setLessonMode(this.lessonMode)

        this.update = this.update.bind(this)
        this.game.ticker.events.on('tick', this.update, 13)

        if(window.parent !== window)
        {
            window.parent.postMessage({ source: 'folio-world', type: 'world-ready' }, window.location.origin)
        }
    }

    createStations()
    {
        for(const station of STATIONS)
        {
            const respawn = this.game.respawns.getByName(station.respawn)
            if(!respawn)
            {
                console.warn(`[Arbor World] Respawn not found for station: ${station.id}`)
                continue
            }

            const position = respawn.position.clone()
            position.y = 4

            this.game.interactivePoints.create(
                position,
                station.label,
                InteractivePoints.ALIGN_LEFT,
                InteractivePoints.STATE_CONCEALED,
                () => this.openStation(station.id),
                () => this.game.inputs.interactiveButtons.addItems(['interact']),
                () => this.game.inputs.interactiveButtons.removeItems(['interact']),
                () => this.game.inputs.interactiveButtons.removeItems(['interact'])
            )
        }
    }

    createDirectionArrow()
    {
        this.arrowElement = document.createElement('div')
        this.arrowElement.className = 'learning-guide-arrow'
        this.arrowElement.setAttribute('aria-hidden', 'true')
        this.arrowElement.innerHTML = '<span>➤</span>'
        this.arrowElement.style.display = 'none'
        this.game.domElement.append(this.arrowElement)
    }

    openStation(stationId)
    {
        const station = this.stations.get(stationId)
        if(!station)
            return

        this.destinationId = stationId
        window.parent.postMessage(
            { source: 'folio-world', type: 'station-open', stationId },
            window.location.origin
        )
    }

    handleBridgeMessage(data)
    {
        if(data.type === 'set-destination' && typeof data.stationId === 'string')
            this.setDestination(data.stationId)

        if(data.type === 'lesson-state')
        {
            this.lessonMode = Boolean(data.active)
            this.game.audio.setLessonMode(this.lessonMode)
        }
    }

    setDestination(stationId, syncMap = true)
    {
        if(!this.stations.has(stationId))
            return

        this.destinationId = stationId
        if(syncMap)
            this.game.map?.setDestination(stationId)
    }

    update()
    {
        const station = this.stations.get(this.destinationId)
        if(!station || !this.arrowElement)
        {
            this.arrowElement.style.display = 'none'
            return
        }

        const respawn = this.game.respawns.getByName(station.respawn)
        if(!respawn || !this.game.view?.camera || !this.game.player?.position)
        {
            this.arrowElement.style.display = 'none'
            return
        }

        const distance = Math.hypot(
            respawn.position.x - this.game.player.position.x,
            respawn.position.z - this.game.player.position.z
        )

        // The station's own floating label is clearer when the player is already nearby.
        if(distance < 8)
        {
            this.arrowElement.style.display = 'none'
            return
        }

        const target = new THREE.Vector3(respawn.position.x, respawn.position.y + 5, respawn.position.z)
        const projected = target.project(this.game.view.camera)
        const bounds = this.game.domElement.getBoundingClientRect()
        const centerX = bounds.width / 2
        const centerY = bounds.height / 2

        let dx = projected.x * centerX
        let dy = -projected.y * centerY
        if(projected.z > 1)
        {
            dx *= -1
            dy *= -1
        }

        const maxX = Math.max(34, centerX - 42)
        const maxY = Math.max(34, centerY - 42)
        const scale = Math.min(maxX / Math.abs(dx || 0.0001), maxY / Math.abs(dy || 0.0001), 1)
        const x = Math.max(34, Math.min(bounds.width - 34, centerX + dx * scale))
        const y = Math.max(34, Math.min(bounds.height - 34, centerY + dy * scale))
        const angle = Math.atan2(dy, dx) * 180 / Math.PI

        this.arrowElement.style.display = 'grid'
        this.arrowElement.style.left = `${x}px`
        this.arrowElement.style.top = `${y}px`
        this.arrowElement.style.transform = `translate(-50%, -50%) rotate(${angle}deg)`
    }
}
