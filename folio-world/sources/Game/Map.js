import { clamp } from 'three/src/math/MathUtils.js'
import { Game } from './Game.js'

const SVG_NS = 'http://www.w3.org/2000/svg'

export class Map
{
    constructor()
    {
        this.game = Game.getInstance()
        this.initiated = false
        this.destinationId = 'landing'
        this.modal = this.game.modals.items.get('map')
        this.element = this.modal.element.querySelector('.js-map-container')

        this.setTrigger()
        this.setInputs()

        this.modal.events.on('open', () =>
        {
            if(!this.initiated)
                this.init()

            this.texture.update()
            this.updateRoute()
        })
    }

    init()
    {
        this.initiated = true
        this.setLocations()
        this.setPlayer()
        this.setTexture()
        this.setRouteOverlay()
        this.refreshDestination()

        this.game.ticker.events.on('tick', () => this.update(), 14)
    }

    setLocations()
    {
        this.locations = {}
        this.locations.items = [
            { id: 'landing', name: 'Praça do Diagnóstico', respawnName: 'landing', offset: { x: 0.02, y: 0 } },
            { id: 'projects', name: 'Módulos de Inglês', respawnName: 'projects', offset: { x: 0, y: -0.02 } },
            { id: 'lab', name: 'Listening', respawnName: 'lab', offset: { x: -0.03, y: 0 } },
            { id: 'career', name: 'Pronúncia', respawnName: 'career', offset: { x: 0, y: -0.06 } },
            { id: 'circuit', name: 'Digitação', respawnName: 'circuit', offset: { x: -0.08, y: -0.05 } },
            { id: 'bridge', name: 'Escrita', respawnName: 'bridge', offset: { x: 0.01, y: -0.02 } },
            { id: 'cookie', name: 'Vocabulário', respawnName: 'cookie', offset: { x: -0.02, y: -0.01 } },
            { id: 'altar', name: 'Praça de Revisão', respawnName: 'altar', offset: { x: 0, y: -0.05 } },
            { id: 'achievements', name: 'Progresso', respawnName: 'achievements', offset: { x: 0, y: -0.01 } },
            { id: 'bowling', name: 'Compreensão', respawnName: 'bowling', offset: { x: -0.08, y: 0.03 } },
            { id: 'timeMachine', name: 'Desafio Rápido', respawnName: 'timeMachine', offset: { x: 0, y: 0 } },
            { id: 'social', name: 'English Club', respawnName: 'social', offset: { x: -0.01, y: -0.04 } },
        ]

        for(const item of this.locations.items)
        {
            const respawn = this.game.respawns.getByName(item.respawnName)
            if(!respawn)
                continue

            const mapPosition = this.worldToMap(respawn.position)
            const element = document.createElement('button')
            element.type = 'button'
            element.className = 'location'
            element.dataset.stationId = item.id
            element.setAttribute('aria-label', `Definir destino: ${item.name}`)
            element.innerHTML = `
                <span class="pin"></span>
                <span class="name-container"><span class="name">${item.name}</span></span>
            `
            element.style.left = `${(mapPosition.x + item.offset.x) * 100}%`
            element.style.top = `${(mapPosition.y + item.offset.y) * 100}%`
            element.style.zIndex = String(Math.round(mapPosition.y * 1000))
            this.element.append(element)
            item.element = element

            element.addEventListener('click', () =>
            {
                this.setDestination(item.id, true)
                this.game.modals.close()
            })
        }
    }

    setPlayer()
    {
        this.player = {}
        this.player.element = this.element.querySelector('.js-player')
        this.player.roundedPosition = { x: 0, y: 0 }
    }

    setTexture()
    {
        this.texture = {}
        this.texture.element = this.element.querySelector('.js-texture')
        this.texture.previousUrl = null

        this.texture.element.addEventListener('load', () =>
        {
            this.texture.element.classList.add('is-visible')
        })

        this.texture.update = () =>
        {
            const url = this.game.dayCycles.intervalEvents.get('night').inInterval ? 'ui/map/map-night.webp' : 'ui/map/map-day.webp'
            if(url !== this.texture.previousUrl)
            {
                this.texture.element.classList.remove('is-visible')
                this.texture.previousUrl = url
                this.texture.element.src = url
            }
        }
    }

    setRouteOverlay()
    {
        this.routeSvg = document.createElementNS(SVG_NS, 'svg')
        this.routeSvg.classList.add('learning-map-route')
        this.routeSvg.setAttribute('viewBox', '0 0 1000 1000')
        this.routeSvg.setAttribute('preserveAspectRatio', 'none')
        this.routeSvg.setAttribute('aria-hidden', 'true')

        this.routeLine = document.createElementNS(SVG_NS, 'path')
        this.routeLine.classList.add('learning-map-route__line')
        this.routeSvg.append(this.routeLine)

        this.routeArrow = document.createElementNS(SVG_NS, 'polygon')
        this.routeArrow.classList.add('learning-map-route__arrow')
        this.routeSvg.append(this.routeArrow)

        this.element.insertBefore(this.routeSvg, this.player.element)

        this.legend = document.createElement('div')
        this.legend.className = 'learning-map-legend'
        this.legend.innerHTML = '<span class="learning-map-legend__destination"></span><span>Próximo destino</span><span class="learning-map-legend__route"></span><span>Trajeto</span>'
        this.element.append(this.legend)
    }

    setDestination(stationId, notifyParent = false)
    {
        if(typeof stationId !== 'string' || !stationId)
            return

        // The parent app can choose the first destination before the map is opened.
        // Validate against the same station registry used by the world bridge.
        const stationExists = this.locations?.items
            ? this.locations.items.some((item) => item.id === stationId)
            : [ 'landing', 'projects', 'lab', 'career', 'circuit', 'bridge', 'cookie', 'altar', 'achievements', 'bowling', 'timeMachine', 'social' ].includes(stationId)

        if(!stationExists)
            return

        this.destinationId = stationId

        // Keep the 3D direction arrow in sync when the destination is picked from the map.
        if(this.game.learningStations?.destinationId !== stationId)
            this.game.learningStations?.setDestination(stationId, false)

        if(this.initiated)
        {
            this.refreshDestination()
            this.updateRoute()
        }

        if(notifyParent && window.parent !== window)
        {
            window.parent.postMessage(
                { source: 'folio-world', type: 'destination-change', stationId },
                window.location.origin
            )
        }
    }

    refreshDestination()
    {
        if(!this.locations)
            return

        for(const item of this.locations.items)
            item.element?.classList.toggle('is-destination', item.id === this.destinationId)

        this.updateRoute()
    }

    setTrigger()
    {
        const element = this.game.domElement.querySelector('.js-map-trigger')
        element.addEventListener('click', () => this.game.modals.open('map'))
        element.addEventListener('keydown', (event) => event.preventDefault())
    }

    setInputs()
    {
        this.game.inputs.addActions([
            { name: 'map', categories: [ 'modal', 'menu', 'wandering' ], keys: [ 'Keyboard.m', 'Keyboard.KeyM' ] },
        ])
        this.game.inputs.events.on('map', (action) =>
        {
            if(action.active)
            {
                if(!this.modal.isOpen)
                    this.game.modals.open('map')
                else
                    this.game.modals.close()
            }
        })
    }

    worldToMap(coordinates)
    {
        let x = coordinates.x
        let y = typeof coordinates.z !== 'undefined' ? coordinates.z : coordinates.y
        x = clamp(x / this.game.terrain.size + 0.5, 0, 1)
        y = clamp(y / this.game.terrain.size + 0.5, 0, 1)
        return { x, y }
    }

    updateRoute()
    {
        if(!this.initiated || !this.routeLine || !this.player?.element)
            return

        const destination = this.locations.items.find((item) => item.id === this.destinationId)
        const respawn = destination ? this.game.respawns.getByName(destination.respawnName) : null
        if(!respawn)
        {
            this.routeLine.setAttribute('d', '')
            this.routeArrow.setAttribute('points', '')
            return
        }

        const from = this.worldToMap(this.game.player.position)
        const to = this.worldToMap(respawn.position)
        const x1 = from.x * 1000
        const y1 = from.y * 1000
        const x2 = to.x * 1000
        const y2 = to.y * 1000
        this.routeLine.setAttribute('d', `M ${x1} ${y1} L ${x2} ${y2}`)

        const angle = Math.atan2(y2 - y1, x2 - x1)
        const length = 17
        const wing = 8
        const bx = x2 - Math.cos(angle) * length
        const by = y2 - Math.sin(angle) * length
        const leftX = bx + Math.cos(angle + Math.PI / 2) * wing
        const leftY = by + Math.sin(angle + Math.PI / 2) * wing
        const rightX = bx + Math.cos(angle - Math.PI / 2) * wing
        const rightY = by + Math.sin(angle - Math.PI / 2) * wing
        this.routeArrow.setAttribute('points', `${x2},${y2} ${leftX},${leftY} ${rightX},${rightY}`)
    }

    update()
    {
        if(!this.modal.isOpen)
            return

        const playerRoundedX = Math.round(this.game.player.position.x)
        const playerRoundedY = Math.round(this.game.player.position.z)

        if(playerRoundedX !== this.player.roundedPosition.x || playerRoundedY !== this.player.roundedPosition.y)
        {
            this.player.roundedPosition.x = playerRoundedX
            this.player.roundedPosition.y = playerRoundedY

            const playerCoordinates = this.worldToMap(this.player.roundedPosition)
            const x = Math.round(playerCoordinates.x * 1000) / 10
            const y = Math.round(playerCoordinates.y * 1000) / 10
            this.player.element.style.left = `${x}%`
            this.player.element.style.top = `${y}%`
            this.player.element.style.transform = `rotate(${-this.game.physicalVehicle.yRotation}rad)`
        }

        this.updateRoute()
    }
}
