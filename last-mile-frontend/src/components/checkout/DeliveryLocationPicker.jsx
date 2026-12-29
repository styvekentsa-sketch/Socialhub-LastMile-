import { divIcon } from 'leaflet'
import { Camera, Crosshair, ImageOff, LoaderCircle, MapPin, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet'
import api, { getApiErrorMessage } from '../../services/api.js'
import { DISTRICT_CENTERS, isInServiceArea, LANDMARK_MIN_LENGTH } from './deliveryLocation.js'

const TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const MAX_PHOTO_BYTES = 5 * 1024 * 1024

const pinIcon = divIcon({
  className: 'map-div-icon',
  html: `
    <span class="relative flex size-10 items-end justify-center">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="34" height="34" fill="#f59e0b" stroke="#09090b" stroke-width="1.4">
        <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z"></path>
        <circle cx="12" cy="10" r="2.6" fill="#09090b" stroke="none"></circle>
      </svg>
    </span>
  `,
  iconAnchor: [20, 38],
  iconSize: [40, 40],
})

// Recentre la carte quand le point change (GPS, changement de quartier)
function Recenter({ position }) {
  const map = useMap()
  useEffect(() => {
    map.setView(position, Math.max(map.getZoom(), 16), { animate: true })
  }, [map, position])
  return null
}

// Clic sur la carte : deplace le marqueur
function ClickToPlace({ onPlace }) {
  useMapEvents({ click: (event) => onPlace([event.latlng.lat, event.latlng.lng]) })
  return null
}

/**
 * « Localisation precise du dernier kilometre » : point exact (GPS ou marqueur ajuste),
 * repere visuel obligatoire et photo facultative du repere.
 * value : { point: [lat, lng] | null, landmark: string, photoId: string | null }
 */
export default function DeliveryLocationPicker({ district, value, onChange, t }) {
  const [gpsState, setGpsState] = useState({ status: 'idle', accuracy: null, error: '' })
  const [photo, setPhoto] = useState({ status: 'idle', previewUrl: null, error: '' })
  const fileInputRef = useRef(null)
  const center = DISTRICT_CENTERS[district] || DISTRICT_CENTERS.Akwa
  const markerPosition = value.point || center
  const landmarkLength = value.landmark.trim().length

  // Liberation de l'apercu local de la photo
  useEffect(() => () => { if (photo.previewUrl) URL.revokeObjectURL(photo.previewUrl) }, [photo.previewUrl])

  const setPoint = (point) => onChange({ ...value, point: [Number(point[0].toFixed(7)), Number(point[1].toFixed(7))] })

  const useGps = () => {
    if (!navigator.geolocation) {
      setGpsState({ status: 'error', accuracy: null, error: t('landmark.gpsUnsupported') })
      return
    }
    setGpsState({ status: 'locating', accuracy: null, error: '' })
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const point = [coords.latitude, coords.longitude]
        if (!isInServiceArea(point)) {
          setGpsState({ status: 'error', accuracy: null, error: t('landmark.outOfArea') })
          return
        }
        setPoint(point)
        setGpsState({ status: 'located', accuracy: Math.round(coords.accuracy), error: '' })
      },
      (error) => setGpsState({ status: 'error', accuracy: null, error: t(error.code === 1 ? 'landmark.gpsDenied' : 'landmark.gpsUnavailable') }),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    )
  }

  const choosePhoto = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setPhoto({ status: 'error', previewUrl: null, error: t('landmark.photoFormat') })
      return
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhoto({ status: 'error', previewUrl: null, error: t('landmark.photoTooLarge') })
      return
    }
    const previewUrl = URL.createObjectURL(file)
    setPhoto({ status: 'uploading', previewUrl, error: '' })
    try {
      const form = new FormData()
      form.append('photo', file)
      const { data } = await api.post('/api/public/landmark-photos', form)
      onChange({ ...value, photoId: data.photo_id })
      setPhoto({ status: 'ready', previewUrl, error: '' })
    } catch (error) {
      onChange({ ...value, photoId: null })
      setPhoto({ status: 'error', previewUrl: null, error: getApiErrorMessage(error, t('landmark.photoError')) })
    }
  }

  const removePhoto = () => {
    onChange({ ...value, photoId: null })
    setPhoto({ status: 'idle', previewUrl: null, error: '' })
  }

  return (
    <fieldset className="space-y-3 rounded-lg border border-zinc-200 p-3 dark:border-zinc-800 sm:p-4">
      <legend className="px-1 text-xs font-semibold text-zinc-800 dark:text-zinc-200">{t('landmark.title')}</legend>
      <p className="text-[11px] leading-relaxed text-zinc-500">{t('landmark.intro')}</p>

      {/* Point exact */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={useGps}
          disabled={gpsState.status === 'locating'}
          className="inline-flex h-10 items-center gap-2 rounded-md border border-amber-500/40 px-3 text-xs font-semibold text-amber-700 transition-colors hover:bg-amber-500/10 disabled:opacity-60 dark:text-amber-400"
        >
          {gpsState.status === 'locating' ? <LoaderCircle aria-hidden="true" size={15} className="animate-spin" /> : <Crosshair aria-hidden="true" size={15} />}
          {t(gpsState.status === 'locating' ? 'landmark.locating' : 'landmark.useGps')}
        </button>
        <span className="text-[11px] text-zinc-500" aria-live="polite">
          {gpsState.status === 'located' && t('landmark.located', { accuracy: gpsState.accuracy })}
          {gpsState.status === 'error' && <span className="text-rose-600 dark:text-rose-400">{gpsState.error}</span>}
          {gpsState.status === 'idle' && !value.point && t('landmark.mapHint')}
          {gpsState.status === 'idle' && value.point && t('landmark.pointSet')}
        </span>
      </div>

      <div className="relative h-52 overflow-hidden rounded-md border border-zinc-200 dark:border-zinc-800 sm:h-60">
        <MapContainer center={markerPosition} zoom={value.point ? 17 : 15} scrollWheelZoom={false} className="size-full" attributionControl>
          <TileLayer url={TILE_URL} attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' />
          <Recenter position={markerPosition} />
          <ClickToPlace onPlace={(point) => { if (isInServiceArea(point)) setPoint(point) }} />
          <Marker
            position={markerPosition}
            icon={pinIcon}
            draggable
            eventHandlers={{ dragend: (event) => { const { lat, lng } = event.target.getLatLng(); if (isInServiceArea([lat, lng])) setPoint([lat, lng]) } }}
          />
        </MapContainer>
        {!value.point && (
          <p className="pointer-events-none absolute inset-x-2 bottom-2 z-[500] rounded bg-zinc-950/80 px-2 py-1 text-center text-[11px] text-white">{t('landmark.districtCenter', { district })}</p>
        )}
      </div>
      {value.point && (
        <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500">
          <span className="flex items-center gap-1 font-mono"><MapPin aria-hidden="true" size={12} />{value.point[0].toFixed(5)}, {value.point[1].toFixed(5)}</span>
          <button type="button" onClick={() => { onChange({ ...value, point: null }); setGpsState({ status: 'idle', accuracy: null, error: '' }) }} className="underline underline-offset-2 hover:text-zinc-800 dark:hover:text-zinc-200">{t('landmark.resetPoint')}</button>
        </div>
      )}

      {/* Repere visuel obligatoire */}
      <label className="block">
        <span className="mb-1.5 block text-xs font-medium text-zinc-600 dark:text-zinc-400">{t('landmark.label')} <span className="text-rose-500">*</span></span>
        <textarea
          name="landmark"
          required
          minLength={LANDMARK_MIN_LENGTH}
          maxLength={255}
          rows={2}
          value={value.landmark}
          onChange={(event) => onChange({ ...value, landmark: event.target.value })}
          placeholder={t('landmark.placeholder')}
          className="form-field resize-none"
          style={{ height: 'auto', padding: '0.625rem 0.75rem' }}
        />
      </label>
      <div className="flex flex-wrap gap-1.5" aria-label={t('landmark.examplesLabel')}>
        {[t('landmark.example1'), t('landmark.example2'), t('landmark.example3')].map((example) => (
          <button key={example} type="button" onClick={() => onChange({ ...value, landmark: example })} className="rounded-full border border-zinc-200 px-2.5 py-1 text-[11px] text-zinc-600 hover:border-amber-500/50 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100">
            {example}
          </button>
        ))}
      </div>
      <p className={`text-right text-[10px] ${landmarkLength > 0 && landmarkLength < LANDMARK_MIN_LENGTH ? 'text-rose-500' : 'text-zinc-400'}`}>{landmarkLength} / 255</p>

      {/* Photo facultative du repere */}
      <div>
        <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={choosePhoto} className="hidden" aria-hidden="true" tabIndex={-1} />
        {photo.previewUrl ? (
          <div className="flex items-center gap-3 rounded-md border border-zinc-200 p-2 dark:border-zinc-800">
            <img src={photo.previewUrl} alt={t('landmark.photoAlt')} className="size-16 rounded object-cover" />
            <div className="min-w-0 flex-1 text-xs">
              <p className="font-medium text-zinc-800 dark:text-zinc-200">{t(photo.status === 'uploading' ? 'landmark.photoUploading' : 'landmark.photoReady')}</p>
              <p className="mt-0.5 text-zinc-500">{t('landmark.photoPrivacy')}</p>
            </div>
            {photo.status === 'uploading'
              ? <LoaderCircle aria-hidden="true" size={16} className="animate-spin text-amber-500" />
              : <button type="button" onClick={removePhoto} className="grid size-8 place-items-center rounded-md text-zinc-400 hover:text-rose-500" aria-label={t('landmark.photoRemove')}><Trash2 aria-hidden="true" size={15} /></button>}
          </div>
        ) : (
          <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-md border border-dashed border-zinc-300 px-3 text-xs font-medium text-zinc-600 hover:border-amber-500/60 hover:text-zinc-900 dark:border-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-100">
            <Camera aria-hidden="true" size={15} />{t('landmark.photoAdd')}
          </button>
        )}
        {photo.status === 'error' && <p className="mt-1.5 flex items-center gap-1.5 text-[11px] text-rose-600 dark:text-rose-400"><ImageOff aria-hidden="true" size={13} />{photo.error}</p>}
      </div>
    </fieldset>
  )
}
