'use client';

import {
  AdvancedMarker,
  InfoWindow,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { MapPin, Trash2 } from 'lucide-react';
import { getAqiMeta } from '@/lib/aqi';
import type { AqiPointEstimate, LatLngPoint } from '@/lib/geo';
import type { LangCode } from '@/lib/weather-data';

export interface PinColorSet {
  bg: string;
  text: string;
  border: string;
  dot: string;
}

interface ClickedPointMarkerProps {
  position: LatLngPoint;
  estimate: AqiPointEstimate;
  colors: PinColorSet;
  lang: LangCode;
  isOpen: boolean;
  onToggleOpen: () => void;
  onCloseInfo: () => void;
  onClearPin: () => void;
}

export function ClickedPointMarker({
  position,
  estimate,
  colors,
  lang,
  isOpen,
  onToggleOpen,
  onCloseInfo,
  onClearPin,
}: ClickedPointMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const meta = getAqiMeta(estimate.aqi);
  const displayValue = estimate.isExact ? `${estimate.aqi}` : `~${estimate.aqi}`;
  const coordLabel = `${position.lat.toFixed(4)}, ${position.lng.toFixed(4)}`;

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        title={
          lang === 'mn'
            ? `Сонгосон цэг · Бохирдол ${displayValue}`
            : `Selected Point · Air Pollution ${displayValue}`
        }
        zIndex={70}
        onClick={onToggleOpen}
      >
        <div className="relative flex flex-col items-center cursor-pointer select-none">
          <div
            style={{
              backgroundColor: colors.bg,
              color: colors.text,
              borderColor: '#ffffff',
            }}
            className="flex items-center gap-1 rounded-full border-2 px-2.5 py-1 text-xs font-bold shadow-lg ring-2 ring-slate-900/20 whitespace-nowrap"
          >
            <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">{displayValue}</span>
          </div>
          <span
            className="w-2.5 h-2.5 rounded-full border-2 border-white shadow -mt-1"
            style={{ backgroundColor: colors.bg }}
            aria-hidden="true"
          />
        </div>
      </AdvancedMarker>

      {isOpen && marker && (
        <InfoWindow
          anchor={marker}
          onCloseClick={onCloseInfo}
          headerDisabled
        >
          <div className="min-w-[230px] max-w-[265px] p-1 text-slate-900 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-bold leading-snug text-slate-900">
                  {lang === 'mn' ? 'Сонгосон цэг' : 'Selected Point'}
                </p>
                <p className="text-[10px] text-slate-500 tabular-nums">
                  {coordLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={onCloseInfo}
                aria-label={lang === 'mn' ? 'Хаах' : 'Close'}
                className="text-slate-400 hover:text-slate-700 text-xs font-bold px-1 cursor-pointer shrink-0"
              >
                ×
              </button>
            </div>

            {estimate.isFarFromStations ? (
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-2 text-[11px] text-amber-900 leading-relaxed">
                {lang === 'mn'
                  ? `Энэ цэгийн ойр орчимд хэмжих станц байхгүй байна. Хамгийн ойр станц: ${estimate.nearest.station.nameMn} (${estimate.nearest.distanceKm.toFixed(1)} км).`
                  : `No monitoring station nearby. Nearest station: ${estimate.nearest.station.nameEn} (${estimate.nearest.distanceKm.toFixed(1)} km).`}
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-slate-200">
                  <div>
                    <span className="text-[10px] text-slate-500 block">
                      {estimate.isExact
                        ? lang === 'mn'
                          ? 'Станцын бодит утга'
                          : 'Station reading'
                        : lang === 'mn'
                          ? 'Тооцоолсон бохирдол'
                          : 'Estimated pollution'}
                    </span>
                    <div className="flex items-baseline gap-1.5">
                      <span
                        className={`text-xl font-extrabold tabular-nums leading-tight ${meta.textClass}`}
                      >
                        {displayValue}
                      </span>
                      <span className="text-xs font-semibold text-slate-700">
                        {lang === 'mn' ? meta.labelMn : meta.labelEn}
                      </span>
                    </div>
                  </div>
                  <span
                    className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/10"
                    style={{ backgroundColor: colors.bg }}
                    aria-hidden="true"
                  />
                </div>

                <div className="space-y-1 pt-1.5 border-t border-slate-200 text-[10px] text-slate-600">
                  <p className="font-semibold text-slate-700">
                    {estimate.isExact
                      ? lang === 'mn'
                        ? 'Ашигласан станц:'
                        : 'Station:'
                      : lang === 'mn'
                        ? 'Тооцоололд ашигласан ойр станцууд:'
                        : 'Nearby stations used:'}
                  </p>
                  {estimate.contributors.map((item) => (
                    <div
                      key={item.station.id}
                      className="flex items-center justify-between gap-2 tabular-nums"
                    >
                      <span className="truncate">
                        {lang === 'mn'
                          ? item.station.nameMn
                          : item.station.nameEn}{' '}
                        ({item.distanceKm.toFixed(1)}
                        {lang === 'mn' ? ' км' : ' km'})
                      </span>
                      <span className="font-bold text-slate-800 shrink-0">
                        {item.station.aqi}
                      </span>
                    </div>
                  ))}
                </div>

                <p className="text-[10px] text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                  {lang === 'mn' ? meta.advisoryMn : meta.advisoryEn}
                </p>
              </>
            )}

            <button
              type="button"
              onClick={onClearPin}
              className="w-full flex items-center justify-center gap-1.5 pt-1.5 border-t border-slate-200 text-[11px] font-semibold text-slate-600 hover:text-red-600 cursor-pointer transition-colors"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>{lang === 'mn' ? 'Цэгийг арилгах' : 'Remove pin'}</span>
            </button>
          </div>
        </InfoWindow>
      )}
    </>
  );
}
